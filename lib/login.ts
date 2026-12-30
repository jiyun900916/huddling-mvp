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
  const info = (await r.json()) as AuthInfo;
  setSigned(!!info.me);
  return info;
}

// 이 브라우저가 로그인해 있는지 (D393). "1" · "0"만 적어요: 메뉴가 [로그인] · [내 프로필]을 바로 고르는 데만 쓰고, 권한은 늘 서버가 확인해요
const SIGNED = "repick-signed";
const SIGNED_EVENT = "repick:signed";
function setSigned(on: boolean) {
  try {
    if (localStorage.getItem(SIGNED) === (on ? "1" : "0")) return;
    localStorage.setItem(SIGNED, on ? "1" : "0");
  } catch {}
  window.dispatchEvent(new Event(SIGNED_EVENT));
}
export const readSigned = (): string | null => { try { return localStorage.getItem(SIGNED); } catch { return null; } };
export function onSigned(run: () => void): () => void {
  window.addEventListener(SIGNED_EVENT, run);
  window.addEventListener("storage", run); // 다른 탭에서 로그인 · 로그아웃했을 때
  return () => { window.removeEventListener(SIGNED_EVENT, run); window.removeEventListener("storage", run); };
}

// 로그인하고 하던 곳으로 (D376). 이 탭에만 적어 두고 한 번 쓰면 지워요
const BACK = "repick-login-back";
/** ✏️ 지금 편집 중인 보드의 프로젝트 (D397). 로그인하러 가면 적어 두고, 돌아오면 편집 그대로 이어요 */
/** 하려던 일 (D397): 로그인하고 오면 · 예시로 체험하러 가면 그 기능을 바로 열어요. ids = 그 칸들 */
export type GoOn = { do: "cut" | "mood" | "system" | "extract" | "pack" | "update" | "fx"; ids?: string[]; try?: boolean };
type EditAt = { id: string; sel: string[]; go?: GoOn }; // sel = 고르던 칸
export const editNow: { at: EditAt | null } = { at: null };
const EDIT_BACK = "repick:edit-back";
/** 다음에 그 프로젝트의 보드를 열면 편집으로 열고 하려던 일까지 이어요 */
export const setEditBack = (at: EditAt) => { try { sessionStorage.setItem(EDIT_BACK, JSON.stringify(at)); } catch {} };
/** 로그인하러 가기 직전: 돌아올 곳과 하려던 일을 같이 적어요 */
export const keepGoing = (go?: GoOn) => { keepBack(); if (editNow.at && go) setEditBack({ ...editNow.at, go }); };
export function takeEdit(drawerId: string): EditAt | null {
  try {
    const was = JSON.parse(sessionStorage.getItem(EDIT_BACK) ?? "null") as EditAt | null;
    if (was?.id !== drawerId) return null;
    sessionStorage.removeItem(EDIT_BACK);
    return was;
  } catch {
    return null;
  }
}
export const keepBack = () => { try { if (editNow.at) sessionStorage.setItem(EDIT_BACK, JSON.stringify(editNow.at)); else sessionStorage.removeItem(EDIT_BACK); sessionStorage.setItem(BACK, window.location.pathname + window.location.search); } catch {} };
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
    if (r.ok) {
      if (act === "signin") setSigned(true);
      else if (act === "logout" || act === "leave") setSigned(false);
      return null;
    }
    return ((await r.json()) as { why?: AuthFail }).why ?? "fail";
  } catch {
    return "fail";
  }
}
