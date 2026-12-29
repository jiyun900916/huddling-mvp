// 🔑 화면에서 쓰는 로그인 창구 (D375). Supabase는 서버(/api/auth)만 불러요. 화면은 열쇠(토큰)를 보지 못해요

/** 로그인을 열었어요 (2026-12-30, D392). 급히 닫을 때: Vercel 환경 변수 NEXT_PUBLIC_LOGIN_OPEN=0 을 넣고 다시 배포 */
export const LOGIN_OPEN = process.env.NEXT_PUBLIC_LOGIN_OPEN !== "0";

export type LoginWay = "google" | "kakao" | "email";
export type Me = { email: string; ways: LoginWay[]; agreed: boolean; news: boolean };
export type AuthInfo = { me: Me | null; ways: LoginWay[] };
/** 서버가 돌려주는 까닭. wrong 틀림 · many 너무 자주 · confirm 메일 확인 전 · weak 약한 비밀번호 · same 전과 같은 비밀번호 · out 로그인 풀림 · mail 메일을 못 보냄 · fail 그 밖 */
export type AuthFail = "wrong" | "many" | "confirm" | "weak" | "same" | "out" | "mail" | "fail";
export type AuthAct = "signup" | "resend" | "signin" | "forgot" | "reset" | "agree" | "news" | "logout" | "change" | "leave";

export async function authInfo(): Promise<AuthInfo> {
  const r = await fetch("/api/auth", { cache: "no-store" });
  if (!r.ok) throw new Error("auth");
  return r.json() as Promise<AuthInfo>;
}

// 로그인하고 하던 곳으로 (D376). 이 탭에만 적어 두고 한 번 쓰면 지워요
const BACK = "repick-login-back";
export const keepBack = () => { try { sessionStorage.setItem(BACK, window.location.pathname + window.location.search); } catch {} };
export const dropBack = () => { try { sessionStorage.removeItem(BACK); } catch {} };
export function takeBack(): string {
  try {
    const to = sessionStorage.getItem(BACK);
    if (to && /^\/(?![/\\])/.test(to) && !to.startsWith("/login")) return to; // 우리 주소만
  } catch {}
  return "/profile";
}

/** 잘 되면 null, 안 되면 까닭 */
export async function auth(act: AuthAct, more: { email?: string; password?: string; next?: string; news?: boolean } = {}): Promise<AuthFail | null> {
  try {
    const r = await fetch("/api/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ act, ...more }) });
    if (r.ok) return null;
    return ((await r.json()) as { why?: AuthFail }).why ?? "fail";
  } catch {
    return "fail";
  }
}
