// 🔐 Supabase 로그인은 서버에서만 불러요 (D218 · D375). app/api/auth/* 안에서만 써요.
// 로그인 열쇠(토큰)는 화면 코드가 읽을 수 없는 쿠키(httpOnly)에만 둬요.
import { createClient, type Session, type SupabaseClient, type User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { LoginWay, Me } from "./login";
import { SUPABASE_KEY, SUPABASE_URL } from "./supabaseKey";

const AT = "rp-at"; // 로그인 열쇠 (1시간 안팎)
const RT = "rp-rt"; // 다시 받는 열쇠 (30일)
const PK = "rp-pkce"; // 메일 · Google에서 돌아올 때 "내가 부탁한 것"인지 맞춰 보는 값 (1시간)
const jarOpts = (maxAge: number) => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge });
const quiet = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

const plain = () => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: quiet });

/** 메일 보내기 · Google로 가기: 확인값(PKCE)을 쿠키에 잠깐 둬요 */
export async function flowClient(): Promise<SupabaseClient> {
  const jar = await cookies();
  // 도구가 같은 값을 세 칸(-flow-… · -flows · 기본)에 적어요. 쿠키는 하나라 기본 칸만 받아요
  const mine = (k: string) => k.endsWith("-code-verifier") && !/-flows?-/.test(k);
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      ...quiet,
      persistSession: true,
      flowType: "pkce",
      storage: {
        getItem: (k) => (mine(k) ? (jar.get(PK)?.value ?? null) : null),
        setItem: (k, v) => void (mine(k) && jar.set(PK, v, jarOpts(3600))),
        removeItem: (k) => void (mine(k) && jar.delete(PK)),
      },
    },
  });
}

/** 메일 버튼의 확인 번호를 로그인 열쇠로 (D389) */
export const confirmMail = (token_hash: string, type: "signup" | "recovery") => plain().auth.verifyOtp({ token_hash, type });

export async function keepSession(s: Session): Promise<void> {
  const jar = await cookies();
  jar.set(AT, s.access_token, jarOpts(Math.max(60, s.expires_in ?? 3600)));
  jar.set(RT, s.refresh_token, jarOpts(60 * 60 * 24 * 30));
}

/** 지금 비밀번호가 맞는지 다시 로그인해 봐요 (D390). 맞으면 새 열쇠를 가진 창구를 돌려줘요 */
export async function proveIt(email: string, password: string) {
  const db = plain();
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  return { db, session: data.session, error };
}

/** 로그아웃: 쿠키를 지우고 Supabase에도 "이 열쇠는 끝"이라고 알려요. 다른 기기의 로그인은 그대로예요 */
export async function dropSession(): Promise<void> {
  const jar = await cookies();
  const at = jar.get(AT)?.value;
  for (const k of [AT, RT, PK]) jar.delete(k);
  if (at) await plain().auth.admin.signOut(at, "local").catch(() => {});
}

/** 지금 부탁한 사람. 열쇠가 지났으면 새로 받아요. 서버가 매번 Supabase에 확인해요 */
export async function whoAsks(): Promise<{ user: User; db: SupabaseClient } | null> {
  const jar = await cookies();
  const at = jar.get(AT)?.value;
  const rt = jar.get(RT)?.value;
  if (!at && !rt) return null;
  const db = plain();
  if (at && rt) {
    const { data } = await db.auth.setSession({ access_token: at, refresh_token: rt });
    if (data.user && data.session) {
      if (data.session.access_token !== at) await keepSession(data.session);
      return { user: data.user, db };
    }
  }
  if (!rt) return null;
  const { data } = await db.auth.refreshSession({ refresh_token: rt });
  if (!data.session || !data.user) return null;
  await keepSession(data.session);
  return { user: data.user, db };
}

export const meOf = (u: User): Me => ({
  email: u.email ?? "",
  ways: [...new Set((u.identities ?? []).map((i) => i.provider))].filter((p): p is LoginWay => p === "google" || p === "kakao" || p === "email"),
  agreed: !!u.user_metadata?.agreed_at,
  news: u.user_metadata?.news === true,
});

/** Supabase에서 켜 둔 방법만 버튼으로 보여요 */
export async function openWays(): Promise<LoginWay[]> {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY }, next: { revalidate: 60 }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error("settings");
  const on = ((await r.json()) as { external?: Record<string, boolean> }).external ?? {};
  return (["google", "kakao", "email"] as const).filter((w) => on[w]);
}

/** 다른 사이트에서 몰래 보낸 부탁 막기 */
export function fromUs(req: Request): boolean {
  try {
    return new URL(req.headers.get("origin") ?? "").host === req.headers.get("host");
  } catch {
    return false;
  }
}
