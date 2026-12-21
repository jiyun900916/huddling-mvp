// 🖼️ 사진 · 파일 주고받기 허락 (D218 · ④ 권한 판정은 서버에서)
// POST { put: [{ path }], get: [path] } → 서버가 '이 사람 작업 공간의 파일인지' 확인한 뒤, 잠깐만 쓸 수 있는 주소를 줘요.
// 파일 자체는 크기 때문에 그 주소로 저장소와 바로 주고받아요 (서버를 거치면 4.5MB 넘는 파일을 못 보내요 [가정]).
import { fromUs, whoAsks } from "@/lib/supabase";

const BUCKET = "vault";
const MAX = 60;

export async function POST(req: Request) {
  if (!fromUs(req)) return Response.json({ error: "잘못된 요청이에요" }, { status: 403 });
  const who = await whoAsks();
  if (!who) return Response.json({ error: "로그인이 필요해요" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { put?: { path?: unknown }[]; get?: unknown[] } | null;
  const mine = (p: unknown): p is string => typeof p === "string" && p.length < 300 && p.startsWith(`${who.workspaceId}/`) && !p.includes("..");
  const put = (body?.put ?? []).map((x) => x?.path).filter(mine).slice(0, MAX);
  const get = (body?.get ?? []).filter(mine).slice(0, MAX);
  const store = who.db.storage.from(BUCKET);
  const uploads = await Promise.all(
    put.map(async (path) => {
      const { data } = await store.createSignedUploadUrl(path, { upsert: true });
      return data ? { path, url: data.signedUrl } : { path, url: null };
    }),
  );
  const { data: links } = get.length ? await store.createSignedUrls(get, 60 * 30) : { data: [] };
  return Response.json({ uploads, downloads: (links ?? []).map((l) => ({ path: l.path, url: l.signedUrl ?? null })) }, { headers: { "cache-control": "no-store" } });
}
