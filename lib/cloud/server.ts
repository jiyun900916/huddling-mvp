// ☁️ 서버 쪽 표 다루기 (D218) — app/api/cloud/* 만 써요. 모든 읽기·쓰기는 부탁한 사람의 권한(RLS)으로만.
import type { Asker } from "@/lib/supabase";
import type { Files, PushResult, PushRow, ServerRow, Table } from "./shape";
import { ROW_MAX_BYTES, TABLES } from "./shape";
import type { Json } from "./merge";

type Raw = Record<string, unknown>;

const keyCol = (t: Table) => (t === "boards" ? "project_id" : t === "user_settings" ? "key" : "id");
const scopeCol = (t: Table) => (t === "user_settings" ? "user_id" : "workspace_id");
const scopeOf = (a: Asker, t: Table) => (t === "user_settings" ? a.user.id : a.workspaceId);
const COLS: Record<Table, string> = {
  projects: "id, data, settings, files, rev, deleted_at, updated_at, updated_by",
  items: "id, data, files, rev, deleted_at, updated_at, updated_by",
  boards: "project_id, data, rev, deleted_at, updated_at, updated_by",
  assets: "id, data, files, rev, deleted_at, updated_at, updated_by",
  user_settings: "key, value, rev, updated_at, updated_by",
};

export function toServerRow(t: Table, r: Raw, links?: string[]): ServerRow {
  return {
    table: t,
    id: String(r[keyCol(t)]),
    rev: Number(r.rev),
    data: (t === "user_settings" ? r.value : r.data) as Json,
    files: (r.files ?? {}) as Files,
    ...(t === "projects" ? { settings: (r.settings ?? {}) as Json } : {}),
    ...(t === "items" ? { links: links ?? [] } : {}),
    deleted: !!r.deleted_at,
    updatedAt: String(r.updated_at),
    updatedBy: (r.updated_by as string | null) ?? null,
  };
}

async function linksOf(a: Asker, ids: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await a.db.from("project_items").select("project_id, item_id").eq("workspace_id", a.workspaceId).in("item_id", ids.slice(i, i + 200));
    for (const l of data ?? []) out.get(l.item_id as string)?.push(l.project_id as string);
  }
  return out;
}

export async function readRow(a: Asker, t: Table, id: string): Promise<ServerRow | null> {
  const { data } = await a.db.from(t).select(COLS[t]).eq(scopeCol(t), scopeOf(a, t)).eq(keyCol(t), id).maybeSingle();
  if (!data) return null;
  const links = t === "items" ? (await linksOf(a, [id])).get(id) : undefined;
  return toServerRow(t, data as unknown as Raw, links);
}

/** 바뀐 것만 받기: 표마다 since 뒤에 바뀐 줄 */
export async function pullSince(a: Asker, since: Partial<Record<Table, string>>, page: number): Promise<{ rows: ServerRow[]; more: boolean }> {
  const rows: ServerRow[] = [];
  let more = false;
  for (const t of TABLES) {
    let q = a.db.from(t).select(COLS[t]).eq(scopeCol(t), scopeOf(a, t)).order("updated_at", { ascending: true }).limit(page);
    if (since[t]) q = q.gt("updated_at", since[t]!);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    const list = (data ?? []) as unknown as Raw[];
    if (list.length >= page) more = true;
    const links = t === "items" ? await linksOf(a, list.map((r) => String(r.id))) : undefined;
    for (const r of list) rows.push(toServerRow(t, r, links?.get(String(r.id))));
  }
  return { rows, more };
}

const okPath = (a: Asker, f: Files | undefined) => Object.values(f ?? {}).every((x) => typeof x?.path === "string" && x.path.startsWith(`${a.workspaceId}/`) && !x.path.includes(".."));

/** 한 줄 올리기: 내가 아는 번호(base)와 서버 번호가 같을 때만 고쳐요. 다르면 서버 것을 돌려줘요 (충돌) */
export async function pushRow(a: Asker, row: PushRow): Promise<PushResult> {
  const t = row.table;
  const fail = (why: string): PushResult => ({ table: t, id: row.id, ok: false, clash: null, why });
  if (!TABLES.includes(t) || typeof row.id !== "string" || !row.id || row.id.length > (t === "user_settings" ? 80 : 64)) return fail("bad");
  if (JSON.stringify([row.data, row.settings ?? null]).length > ROW_MAX_BYTES) return fail("too big");
  if (!okPath(a, row.files)) return fail("bad file");
  const set: Raw = t === "user_settings" ? { value: row.data } : { data: row.data, deleted_at: row.deleted ? new Date().toISOString() : null };
  if (t === "projects") set.settings = row.settings ?? {};
  if (t !== "boards" && t !== "user_settings") set.files = row.files ?? {};
  const keys: Raw = { [scopeCol(t)]: scopeOf(a, t), [keyCol(t)]: row.id };

  let saved: Raw | null = null;
  if (row.base === null) {
    const { data, error } = await a.db.from(t).insert({ ...keys, ...set }).select("rev, updated_at").maybeSingle();
    if (error && error.code !== "23505") return fail(error.message);
    saved = (data as Raw | null) ?? null;
  } else {
    const { data, error } = await a.db.from(t).update(set).match(keys).eq("rev", row.base).select("rev, updated_at");
    if (error) return fail(error.message);
    saved = ((data ?? []) as Raw[])[0] ?? null;
  }
  if (!saved) {
    const now = await readRow(a, t, row.id);
    if (!now && row.base !== null) return pushRow(a, { ...row, base: null }); // 서버에 없어졌어요 → 새로
    return { table: t, id: row.id, ok: false, clash: now };
  }
  if (t === "items") await setLinks(a, row.id, row.links ?? []);
  return { table: t, id: row.id, ok: true, rev: Number(saved.rev), updatedAt: String(saved.updated_at) };
}

/** 자료가 들어 있는 프로젝트 (D27): 서버에 있는 프로젝트만 이어요 */
async function setLinks(a: Asker, itemId: string, want: string[]) {
  const ws = a.workspaceId;
  const { data: real } = want.length ? await a.db.from("projects").select("id").eq("workspace_id", ws).in("id", want) : { data: [] };
  const keep = (real ?? []).map((p) => p.id as string);
  const { data: had } = await a.db.from("project_items").select("project_id").eq("workspace_id", ws).eq("item_id", itemId);
  const gone = (had ?? []).map((l) => l.project_id as string).filter((p) => !keep.includes(p));
  if (gone.length) await a.db.from("project_items").delete().eq("workspace_id", ws).eq("item_id", itemId).in("project_id", gone);
  const add = keep.filter((p) => !(had ?? []).some((l) => l.project_id === p));
  if (add.length) await a.db.from("project_items").upsert(add.map((p) => ({ workspace_id: ws, project_id: p, item_id: itemId })), { ignoreDuplicates: true });
}
