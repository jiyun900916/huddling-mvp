// 🗂 한 프로젝트에 보드 여러 개 (2026-12-27 사용자): 최대 5개 · 골라서 다른 보드로 옮기기 · 복사 · 잘라내기
// 저장: 첫 보드는 예전 그대로(Board.items), 더한 보드는 같은 기록의 more 칸. 그래서 쓰던 보드 · 백업이 그대로예요.
// 자료 원본은 하나예요 — 보드에는 자리 · 크기만 놓여요.
import type { Board, BoardItem } from "./types";

export const BOARD_MAX = 5;
export const FIRST_NAME = "전체 보드";

/** 보드 하나를 가리키는 말: 첫 보드 = 프로젝트 id, 더한 보드 = 프로젝트 id#보드 id */
export const boardKey = (drawerId: string, sub?: string | null) => (sub ? `${drawerId}#${sub}` : drawerId);
export const splitKey = (key: string): [string, string | undefined] => {
  const [drawerId, sub] = key.split("#");
  return [drawerId, sub || undefined];
};

export type BoardTab = { key: string; name: string; items: BoardItem[] };
export const tabsOf = (b: Board): BoardTab[] => [
  { key: b.drawerId, name: b.name || FIRST_NAME, items: b.items },
  ...(b.more ?? []).map((m) => ({ key: boardKey(b.drawerId, m.id), name: m.name, items: m.items })),
];

/** 새로 만드는 보드 이름: 보드 2 → 보드 3 → … */
export function nextName(taken: string[]): string {
  for (let i = 2; ; i++) if (!taken.includes(`보드 ${i}`)) return `보드 ${i}`;
}

/** 겹치지 않는 이름: 로고 → 로고 2 → … */
export function freeName(want: string, taken: string[]): string {
  const base = want.trim().slice(0, 20) || "보드";
  if (!taken.includes(base)) return base;
  for (let i = 2; ; i++) if (!taken.includes(`${base} ${i}`)) return `${base} ${i}`;
}

const isPick = (it: BoardItem): it is Extract<BoardItem, { type: "pick" }> => it.type === "pick";
const own = (it: BoardItem) => isPick(it) && it.id === it.pickId;

/** 고른 칸 + 그 사이 연결선 + 찍힌 도장 */
export function packOf(items: BoardItem[], ids: string[]): BoardItem[] {
  const on = new Set(ids);
  // ⌗ 구역은 안에 든 것도 같이 (끌어 옮길 때와 같아요)
  for (const f of items)
    if (f.type === "frame" && on.has(f.id))
      for (const it of items) if (it.type !== "link" && it.type !== "frame" && !it.hidden && it.x + it.w / 2 >= f.x && it.x + it.w / 2 <= f.x + f.w && it.y + it.h / 2 >= f.y && it.y + it.h / 2 <= f.y + f.h) on.add(it.id);
  for (const it of items) if (it.type === "sticker" && it.pin && on.has(it.pin)) on.add(it.id);
  return items.filter((it) => (it.type === "link" ? on.has(it.from) && on.has(it.to) : on.has(it.id) && !it.hidden));
}

export const boxOf = (list: BoardItem[]) => {
  const b = list.filter((it) => it.type !== "link");
  if (!b.length) return { x: 0, y: 0, w: 0, h: 0 };
  const x = Math.min(...b.map((it) => it.x));
  const y = Math.min(...b.map((it) => it.y));
  return { x, y, w: Math.max(...b.map((it) => it.x + it.w)) - x, h: Math.max(...b.map((it) => it.y + it.h)) - y };
};
const hits = (a: { x: number; y: number; w: number; h: number }, list: BoardItem[]) =>
  list.some((it) => it.type !== "link" && !it.hidden && it.x < a.x + a.w && it.x + it.w > a.x && it.y < a.y + a.h && it.y + it.h > a.y);

/** 꾸러미를 보드에 놓아요. 모양 · 간격은 그대로, at이 있으면 그 자리(보는 곳 가운데)에, 없으면 원래 자리 · 겹치면 맨 아래에.
 *  first = 첫 보드: 빠져 있던 원본 자료가 돌아오면 새로 만들지 않고 그 칸을 다시 보여요 */
export function putPack(base: BoardItem[], pack: BoardItem[], first: boolean, at?: { x: number; y: number }): { items: BoardItem[]; ids: string[] } {
  const box = boxOf(pack);
  const seen = base.filter((it) => !it.hidden && it.type !== "link");
  let dx = 0;
  let dy = 0;
  if (at) {
    dx = at.x - (box.x + box.w / 2);
    dy = at.y - (box.y + box.h / 2);
    // 같은 자리에 또 붙이면 조금씩 비켜서 (밑에 깔려 안 보이지 않게)
    for (let i = 0; i < 40 && pack.some((p) => p.type !== "link" && seen.some((it) => Math.abs(it.x - p.x - dx) < 2 && Math.abs(it.y - p.y - dy) < 2)); i++) {
      dx += 40;
      dy += 40;
    }
  } else if (!seen.length) {
    dx = 40 - box.x;
    dy = 40 - box.y;
  } else if (hits(box, seen)) {
    const all = boxOf(seen);
    dx = all.x - box.x;
    dy = all.y + all.h + 60 - box.y;
  }
  dx = Math.round(dx);
  dy = Math.round(dy);
  const shown = new Set(seen.filter(own).map((it) => it.id));
  const idOf = new Map<string, string>();
  for (const it of pack) {
    const back = first && isPick(it) && !shown.has(it.pickId) && ![...idOf.values()].includes(it.pickId);
    idOf.set(it.id, back ? it.pickId : crypto.randomUUID());
  }
  const groups = new Map<string, string>();
  const top = Math.max(0, ...base.map((it) => it.z));
  const low = Math.min(...pack.map((it) => it.z));
  const made = pack.map((it): BoardItem => {
    const id = idOf.get(it.id)!;
    if (it.type === "link") return { ...it, id, from: idOf.get(it.from)!, to: idOf.get(it.to)! };
    if (it.group && !groups.has(it.group)) groups.set(it.group, crypto.randomUUID());
    return { ...it, id, x: it.x + dx, y: it.y + dy, z: it.z - low + top + 1, ...(it.group ? { group: groups.get(it.group) } : {}), ...(it.type === "sticker" && it.pin ? { pin: idOf.get(it.pin) ?? it.pin } : {}) };
  });
  const ids = made.map((it) => it.id);
  const now = new Set(ids);
  return { items: [...base.filter((it) => !now.has(it.id)), ...made], ids: made.filter((it) => it.type !== "link").map((it) => it.id) };
}

/** 보드에서 빼요. 첫 보드의 원본 자료는 지우면 다시 놓여서 숨겨요 (D89) */
export function takeOut(items: BoardItem[], ids: string[], first: boolean): BoardItem[] {
  const out = new Set(ids);
  return items.flatMap((it): BoardItem[] => {
    if (it.type === "link") return out.has(it.id) || out.has(it.from) || out.has(it.to) ? [] : [it];
    if (!out.has(it.id)) return [it];
    return first && own(it) ? [{ ...it, hidden: true }] : [];
  });
}

/** from → to 로 바뀐 것만. 다른 보드를 되돌릴 때 그사이 고친 나머지는 그대로 둬요 */
export type Patch = { drop: string[]; put: BoardItem[] };
export function patchOf(from: BoardItem[], to: BoardItem[]): Patch {
  const was = new Map(from.map((it) => [it.id, it]));
  const now = new Set(to.map((it) => it.id));
  return { drop: from.filter((it) => !now.has(it.id)).map((it) => it.id), put: to.filter((it) => JSON.stringify(was.get(it.id)) !== JSON.stringify(it)) };
}
export function applyPatch(items: BoardItem[], p: Patch): BoardItem[] {
  const drop = new Set(p.drop);
  const put = new Map(p.put.map((it) => [it.id, it]));
  const kept = items.filter((it) => !drop.has(it.id)).map((it) => {
    const next = put.get(it.id);
    put.delete(it.id);
    return next ?? it;
  });
  return [...kept, ...put.values()];
}

/** 백업 합치기: 양쪽의 더한 보드를 모두 남겨요. 같은 보드면 나중에 고친 것 (5개가 넘어도 지우지 않아요) */
export function joinMore(a: Board["more"], b: Board["more"]): Board["more"] {
  const out = [...(a ?? [])];
  for (const m of b ?? []) {
    const i = out.findIndex((x) => x.id === m.id);
    if (i < 0) out.push(m);
    else if (m.updatedAt > out[i].updatedAt) out[i] = m;
  }
  return out.length ? out : undefined;
}

/** 보드 개수 (D397): 비어 있는 첫 보드는 빼고, 더한 보드는 넣어서. 백업을 내려받을 때와 불러올 때 같은 수가 보이게 */
export const countBoards = (list: Pick<Board, "items" | "more">[]) => list.reduce((n, b) => n + (b.items?.length ? 1 : 0) + (b.more?.length ?? 0), 0);
