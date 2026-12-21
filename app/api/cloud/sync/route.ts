// 🔄 동기화 (D218 · ③ 데이터 읽기·쓰기는 서버에서)
// POST { push: PushRow[], since: { 표: 시간 } } → { results, rows, more }
// 올리기를 먼저 하고, 그다음 바뀐 것을 받아요. 모두 부탁한 사람 권한(RLS)으로만.
import { fromUs, whoAsks } from "@/lib/supabase";
import { pullSince, pushRow } from "@/lib/cloud/server";
import { PULL_PAGE, PUSH_MAX_BYTES, PUSH_MAX_ROWS, TABLES, type PushResult, type PushRow, type Table } from "@/lib/cloud/shape";

export async function POST(req: Request) {
  if (!fromUs(req)) return Response.json({ error: "잘못된 요청이에요" }, { status: 403 });
  const text = await req.text();
  if (text.length > PUSH_MAX_BYTES + 100_000) return Response.json({ error: "한 번에 너무 많아요" }, { status: 413 });
  const who = await whoAsks();
  if (!who) return Response.json({ error: "로그인이 필요해요" }, { status: 401 });
  let body: { push?: PushRow[]; since?: Partial<Record<Table, string>> };
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "잘못된 요청이에요" }, { status: 400 });
  }
  const push = Array.isArray(body.push) ? body.push.slice(0, PUSH_MAX_ROWS) : [];
  const order = (r: PushRow) => TABLES.indexOf(r.table);
  const results: PushResult[] = [];
  for (const row of [...push].sort((a, b) => order(a) - order(b))) results.push(await pushRow(who, row));
  const since: Partial<Record<Table, string>> = {};
  for (const t of TABLES) if (typeof body.since?.[t] === "string") since[t] = body.since[t];
  try {
    const { rows, more } = await pullSince(who, since, PULL_PAGE);
    return Response.json({ results, rows, more }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ results, rows: [], more: false, error: "받지 못했어요" }, { status: 502 });
  }
}
