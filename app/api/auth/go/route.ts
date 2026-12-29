// 🔵 Google · 카카오로 가기 (D375): /api/auth/go?way=google. 끝나면 callback으로 돌아와요
import { NextResponse } from "next/server";
import { LOGIN_OPEN } from "@/lib/login";
import { flowClient, openWays } from "@/lib/supabase";

export async function GET(req: Request) {
  if (!LOGIN_OPEN) return new Response(null, { status: 404 });
  const { origin, searchParams } = new URL(req.url);
  const way = searchParams.get("way");
  const fail = NextResponse.redirect(`${origin}/login?step=login&oops=1`, 302);
  if (way !== "google" && way !== "kakao") return fail;
  try {
    if (!(await openWays()).includes(way)) return fail;
    const { data } = await (await flowClient()).auth.signInWithOAuth({ provider: way, options: { redirectTo: `${origin}/api/auth/callback`, skipBrowserRedirect: true } });
    return data.url ? NextResponse.redirect(data.url, 302) : fail;
  } catch {
    return fail;
  }
}
