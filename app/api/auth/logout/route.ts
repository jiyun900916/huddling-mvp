// 🚪 로그아웃 (D218): 쿠키의 열쇠를 지우고 Supabase에도 끝났다고 알려요
import { fromUs, signOutEverywhere } from "@/lib/supabase";

export async function POST(req: Request) {
  if (!fromUs(req)) return Response.json({ error: "잘못된 요청이에요" }, { status: 403 });
  await signOutEverywhere();
  return Response.json({ ok: true });
}
