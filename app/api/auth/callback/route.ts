// 🔑 로그인 링크 · 구글에서 돌아오는 곳 (D218): 받은 번호를 열쇠로 바꿔 쿠키에 두고 홈으로
import { NextResponse } from "next/server";
import { cloudReady, flowClient, keepSession, siteOf } from "@/lib/supabase";

export async function GET(req: Request) {
  const home = siteOf(req);
  const code = new URL(req.url).searchParams.get("code");
  if (!cloudReady() || !code) return NextResponse.redirect(`${home}/?login=fail`, 302);
  const sb = await flowClient();
  const { data, error } = await sb.auth.exchangeCodeForSession(code);
  if (error || !data.session) return NextResponse.redirect(`${home}/?login=${/verifier/i.test(error?.message ?? "") ? "other-browser" : "fail"}`, 302);
  await keepSession(data.session);
  return NextResponse.redirect(`${home}/?login=ok`, 302);
}
