// 🔀 세 갈래 합치기 (D218 · docs/11_login-sync.md "합치는 규칙")
// base = 마지막으로 맞춘 내용 · mine = 이 기기 · theirs = 서버(다른 기기). 아무것도 잃지 않는 게 목표예요.

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
type Obj = { [k: string]: Json };

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const withIds = (v: unknown): v is (Obj & { id: string })[] => Array.isArray(v) && v.length > 0 && v.every((x) => isObj(x) && typeof x.id === "string");

/** 열쇠 순서와 상관없이 같은 내용이면 같은 글자 (비교 · 기준본 저장용) */
export function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (isObj(v)) return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(",")}}`;
  return JSON.stringify(v ?? null);
}
const same = (a: unknown, b: unknown) => stable(a) === stable(b);

const TIME_KEYS = new Set(["updatedAt", "lastUsedAt", "openedAt", "seenAt", "at"]);

export type Clash = { path: string; mine: Json; theirs: Json };

/**
 * 칸마다: 한쪽만 바꿨으면 그쪽 · 둘 다 같은 값이면 그 값 · id 있는 목록(수정 요청 · 보드 칸)은 줄마다 ·
 * 둘 다 다르게 바꿨으면 서버 것을 두고 clashes에 내 것을 적어요 (부르는 쪽이 '충돌 사본'을 만들어요)
 */
export function merge3(base: Json | undefined, mine: Json, theirs: Json, path = ""): { value: Json; clashes: Clash[] } {
  if (same(mine, theirs)) return { value: mine, clashes: [] };
  if (base !== undefined && same(mine, base)) return { value: theirs, clashes: [] };
  if (base !== undefined && same(theirs, base)) return { value: mine, clashes: [] };
  if (isObj(mine) && isObj(theirs)) {
    const b = isObj(base) ? base : undefined;
    const out: Obj = {};
    const clashes: Clash[] = [];
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      const r = merge3(b?.[k], mine[k] ?? null, theirs[k] ?? null, `${path}.${k}`);
      if (r.value !== null || k in mine || k in theirs) out[k] = r.value;
      clashes.push(...r.clashes);
    }
    return { value: out, clashes };
  }
  // 시간 칸은 다투지 않고 나중 시간을 써요
  const key = path.slice(path.lastIndexOf(".") + 1);
  if (TIME_KEYS.has(key) && (typeof mine === "string" || typeof theirs === "string")) return { value: String(mine ?? "") > String(theirs ?? "") ? mine : theirs, clashes: [] };
  if ((withIds(mine) || withIds(theirs)) && Array.isArray(mine) && Array.isArray(theirs)) return mergeList(Array.isArray(base) ? base : [], mine, theirs, path);
  return { value: theirs, clashes: [{ path, mine, theirs }] };
}

/** id 있는 목록: 양쪽에서 더한 줄은 모두 · 한쪽이 지운 줄은 다른 쪽이 안 고쳤을 때만 지워요 · 순서는 서버 것 기준 */
function mergeList(base: Json[], mine: Json[], theirs: Json[], path: string): { value: Json; clashes: Clash[] } {
  const id = (x: Json) => (isObj(x) && typeof x.id === "string" ? x.id : stable(x));
  const B = new Map(base.map((x) => [id(x), x]));
  const M = new Map(mine.map((x) => [id(x), x]));
  const T = new Map(theirs.map((x) => [id(x), x]));
  const order = [...theirs.map(id), ...mine.map(id).filter((k) => !T.has(k))];
  const out: Json[] = [];
  const clashes: Clash[] = [];
  for (const k of order) {
    const b = B.get(k);
    const m = M.get(k);
    const t = T.get(k);
    if (m !== undefined && t !== undefined) {
      const r = merge3(b, m, t, `${path}[${k}]`);
      out.push(r.value);
      clashes.push(...r.clashes);
    } else if (t !== undefined) {
      // 내가 지웠어요: 서버가 그 뒤에 고쳤으면 살려요
      if (b === undefined || !same(t, b)) out.push(t);
    } else if (m !== undefined) {
      // 서버에서 지웠어요: 내가 고쳤으면 살려요
      if (b === undefined || !same(m, b)) out.push(m);
    }
  }
  return { value: out, clashes };
}

/** 지움 vs 고침 = 고친 쪽을 살려요 */
export function keepEdited(base: Json | undefined, mine: Obj, theirs: Obj, merged: Obj): Obj {
  const strip = (o: Json | undefined) => (isObj(o) ? { ...o, deletedAt: null, updatedAt: null } : o);
  const mineEdited = base === undefined || !same(strip(mine), strip(base));
  const theirsEdited = base === undefined || !same(strip(theirs), strip(base));
  if (merged.deletedAt && ((!mine.deletedAt && mineEdited) || (!theirs.deletedAt && theirsEdited))) return { ...merged, deletedAt: null };
  return merged;
}
