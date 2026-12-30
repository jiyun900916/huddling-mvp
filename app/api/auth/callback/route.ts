// 🔁 메일 링크 · Google · 카카오에서 돌아오는 곳 (D375): 받은 번호를 로그인 열쇠로 바꿔 쿠키에 둬요
import { NextResponse } from "next/server";
import { LOGIN_OPEN } from "@/lib/login";
import { confirmMail, flowClient, keepSession, meOf } from "@/lib/supabase";

export async function GET(req: Request) {
  if (!LOGIN_OPEN) return new Response(null, { status: 404 });
  const { origin, searchParams } = new URL(req.url);
  const to = (path: string) => NextResponse.redirect(`${origin}${path}`, 302);
  // 메일 버튼 (D389): 한 번만 쓰는 확인 번호라 어느 기기 · 브라우저에서 눌러도 돼요
  const hash = searchParams.get("token_hash"), type = searchParams.get("type");
  if (hash && (type === "signup" || type === "recovery")) {
    if (req.method === "HEAD") return new Response(null); // 메일 앱이 미리 살펴볼 때 번호를 써 버리지 않게
    const again = type === "recovery" ? "/login?step=expired" : "/login?step=login&oops=used";
    try {
      const { data, error } = await confirmMail(hash, type);
      if (error) return to(error.status && error.status < 500 && error.status !== 429 ? again : "/login?step=login&oops=1");
      if (!data.session) return to(again);
      await keepSession(data.session);
      return to(type === "recovery" ? "/login?step=reset" : meOf(data.session.user).agreed ? "/login?step=joined" : "/login?step=agree");
    } catch {
      return to("/login?step=login&oops=1");
    }
  }
  const code = searchParams.get("code");
  if (!code) return to(searchParams.get("error_code") === "otp_expired" ? "/login?step=expired" : "/login?step=login&oops=1");
  try {
    const { data, error } = await (await flowClient()).auth.exchangeCodeForSession(code);
    // 메일을 부탁한 브라우저가 아닌 곳에서 열면 맞춰 볼 값이 없어요. 주소 확인은 이미 끝났으니 로그인으로
    if (error || !data.session) return to("/login?step=login&oops=other");
    await keepSession(data.session);
    const kind = (data as { redirectType?: string | null }).redirectType;
    if (kind === "PASSWORD_RECOVERY" || kind === "recovery") return to("/login?step=reset");
    return to(meOf(data.session.user).agreed ? "/login?step=end" : "/login?step=agree");
  } catch {
    return to("/login?step=login&oops=1");
  }
}
