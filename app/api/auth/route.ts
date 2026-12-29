// 🔑 로그인 창구 (D375). GET = 지금 누구인지 · 켜 둔 방법, POST { act, email, password, news } = 가입 · 로그인 · 비밀번호 · 로그아웃
// 비밀번호는 Supabase에 넘기기만 하고 적어 두지 않아요. 가입한 주소인지는 답에 드러내지 않아요.
import type { AuthError } from "@supabase/supabase-js";
import { isGoodPassword } from "@/lib/email";
import { LOGIN_OPEN, type AuthFail } from "@/lib/login";
import { dropSession, flowClient, fromUs, keepSession, meOf, openWays, proveIt, whoAsks } from "@/lib/supabase";
import { isEmail } from "@/lib/types";

const no = (why: AuthFail, status = 400) => Response.json({ why }, { status });
const yes = () => Response.json({ ok: true });

export async function GET() {
  if (!LOGIN_OPEN) return new Response(null, { status: 404 });
  try {
    const [who, ways] = await Promise.all([whoAsks(), openWays()]);
    return Response.json({ me: who ? meOf(who.user) : null, ways }, { headers: { "cache-control": "private, no-store" } });
  } catch {
    return no("fail", 502);
  }
}

const reason = (e: AuthError): AuthFail =>
  e.status === 429 ? "many"
  : e.code === "invalid_credentials" ? "wrong"
  : e.code === "email_not_confirmed" ? "confirm"
  : e.code === "weak_password" ? "weak"
  : e.code === "same_password" ? "same"
  : e.code === "email_address_not_authorized" || e.code === "email_address_invalid" ? "mail" // 메일 서비스를 연결하기 전에는 팀 주소로만 가요
  : "fail";

export async function POST(req: Request) {
  if (!LOGIN_OPEN) return new Response(null, { status: 404 });
  if (!fromUs(req)) return no("fail", 403);
  const text = await req.text();
  if (text.length > 2000) return no("fail", 413);
  let body: { act?: unknown; email?: unknown; password?: unknown; next?: unknown; news?: unknown };
  try { body = JSON.parse(text) ?? {}; } catch { return no("fail"); }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const goodEmail = email.length <= 254 && isEmail(email);
  const back = `${new URL(req.url).origin}/api/auth/callback`;
  const news = () => ({ news: body.news === true, news_at: new Date().toISOString() }); // 소식 받기를 정한 때도 남겨요
  const agreed = () => ({ agreed_at: new Date().toISOString(), ...news() });

  try {
    switch (body.act) {
      case "signup": {
        if (!goodEmail) return no("fail");
        if (!isGoodPassword(password)) return no("weak");
        const { error } = await (await flowClient()).auth.signUp({ email, password, options: { emailRedirectTo: back, data: agreed() } });
        if (!error) return yes();
        const why = reason(error);
        if (error.code === "user_already_exists") return yes(); // 이미 가입한 주소라고 알려 주지 않아요
        return no(why, why === "many" ? 429 : why === "fail" ? 502 : 400);
      }
      case "resend": {
        if (!goodEmail) return no("fail");
        const { error } = await (await flowClient()).auth.resend({ type: "signup", email, options: { emailRedirectTo: back } });
        return error && ["many", "mail"].includes(reason(error)) ? no(reason(error), reason(error) === "many" ? 429 : 400) : yes();
      }
      case "signin": {
        if (!goodEmail || !password) return no("wrong", 401);
        const { data, error } = await (await flowClient()).auth.signInWithPassword({ email, password });
        if (error || !data.session) return no(error ? reason(error) : "fail", error?.status === 429 ? 429 : 401);
        await keepSession(data.session);
        return yes();
      }
      case "forgot": {
        if (!goodEmail) return no("fail");
        const { error } = await (await flowClient()).auth.resetPasswordForEmail(email, { redirectTo: back });
        if (error) return no(reason(error), error.status === 429 ? 429 : reason(error) === "fail" ? 502 : 400);
        return yes();
      }
      case "reset": {
        if (!isGoodPassword(password)) return no("weak");
        const who = await whoAsks();
        if (!who) return no("out", 401);
        const { error } = await who.db.auth.updateUser({ password });
        if (error) return no(reason(error));
        return yes();
      }
      case "agree": {
        const who = await whoAsks();
        if (!who) return no("out", 401);
        const { error } = await who.db.auth.updateUser({ data: agreed() });
        return error ? no(reason(error)) : yes();
      }
      case "news": {
        const who = await whoAsks();
        if (!who) return no("out", 401);
        const { error } = await who.db.auth.updateUser({ data: news() });
        return error ? no(reason(error)) : yes();
      }
      case "change": { // 지금 비밀번호를 확인하고 바꿔요 (D390)
        const next = typeof body.next === "string" ? body.next : "";
        if (!isGoodPassword(next)) return no("weak");
        const who = await whoAsks();
        if (!who?.user.email) return no("out", 401);
        const me = await proveIt(who.user.email, password);
        if (me.error || !me.session) return no(me.error ? reason(me.error) : "fail", me.error?.status === 429 ? 429 : 400);
        const { error } = await me.db.auth.updateUser({ password: next });
        if (error) { await me.db.auth.signOut({ scope: "local" }).catch(() => {}); return no(reason(error)); }
        await dropSession(); // 예전 열쇠는 끝내고 새 열쇠로
        await keepSession(me.session);
        return yes();
      }
      case "leave": { // 회원 탈퇴 (D390): 본인 계정만 지우는 delete_me()를 불러요
        const who = await whoAsks();
        if (!who) return no("out", 401);
        if (meOf(who.user).ways.includes("email")) {
          const me = await proveIt(who.user.email ?? "", password);
          if (me.error || !me.session) return no(me.error ? reason(me.error) : "fail", me.error?.status === 429 ? 429 : 400);
          await me.db.auth.signOut({ scope: "local" }).catch(() => {});
        }
        const { error } = await who.db.rpc("delete_me");
        if (error) return no("fail", 502);
        await dropSession();
        return yes();
      }
      case "logout":
        await dropSession();
        return yes();
      default:
        return no("fail");
    }
  } catch {
    return no("fail", 502);
  }
}
