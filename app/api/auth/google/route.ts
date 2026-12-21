// 🔵 구글로 계속 (D218): 서버가 Supabase에 구글 로그인 주소를 받아 그리로 보내요
import { NextResponse } from "next/server";
import { cloudReady, flowClient, siteOf } from "@/lib/supabase";

// Supabase에서 구글이 켜져 있는지 먼저 물어봐요 (꺼져 있으면 영어 오류 화면 대신 안내로)
async function googleOn() {
  try {
    const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key ?? "" }, cache: "no-store" });
    if (!r.ok) return true; // 모르면 막지 않아요
    const j = (await r.json()) as { external?: { google?: boolean } };
    return j.external?.google === true;
  } catch {
    return true;
  }
}

export async function GET(req: Request) {
  if (!cloudReady()) return NextResponse.redirect(`${siteOf(req)}/?login=off`, 302);
  if (!(await googleOn())) return NextResponse.redirect(`${siteOf(req)}/?login=google-off`, 302);
  const sb = await flowClient();
  const { data, error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${siteOf(req)}/api/auth/callback`, skipBrowserRedirect: true } });
  if (error || !data.url) return NextResponse.redirect(`${siteOf(req)}/?login=fail`, 302);
  return NextResponse.redirect(data.url, 302);
}
