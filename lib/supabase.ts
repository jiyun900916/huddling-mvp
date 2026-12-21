// 🔐 Supabase는 서버에서만 불러요 (D218 · 서버에 두고 관리하는 다섯 가지)
// ① 비밀 키: 주소 · 키는 서버 환경 변수에만 (.env.local · Vercel). 화면 코드는 이 파일을 쓰지 않아요.
// ② 외부 서비스 호출 · ③ 데이터 읽기·쓰기 · ④ 권한 판정: app/api/auth/* · app/api/cloud/* 안에서만.
// 로그인 열쇠(토큰)는 화면 코드가 읽을 수 없는 쿠키(httpOnly)에만 둬요.
import { createClient, type Session, type SupabaseClient, type User } from "@supabase/supabase-js";
import { cookies } from "next/headers";

const URL_ = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";

/** 키가 아직 없으면 로그인 기능을 숨기고, 리픽은 지금처럼 체험으로만 돌아가요 */
export const cloudReady = () => !!(URL_ && KEY);

const AT = "rp-at"; // 로그인 열쇠 (짧게 · 1시간 안팎)
const RT = "rp-rt"; // 다시 받는 열쇠 (30일)
const PK = "rp-pkce"; // 로그인 중에만 쓰는 확인값 (10분)
const jarOpts = (maxAge: number) => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge });
const quiet = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

/** 로그인 과정용 연결: 확인값(PKCE)을 쿠키에 잠깐 둬요 */
export async function flowClient(): Promise<SupabaseClient> {
  const jar = await cookies();
  const mine = (k: string) => k.endsWith("-code-verifier");
  return createClient(URL_, KEY, {
    auth: {
      ...quiet,
      persistSession: true,
      flowType: "pkce",
      storage: {
        getItem: (k) => (mine(k) ? (jar.get(PK)?.value ?? null) : null),
        setItem: (k, v) => {
          if (mine(k)) jar.set(PK, v, jarOpts(600));
        },
        removeItem: (k) => {
          if (mine(k)) jar.delete(PK);
        },
      },
    },
  });
}

export async function keepSession(s: Session): Promise<void> {
  const jar = await cookies();
  jar.set(AT, s.access_token, jarOpts(Math.max(60, s.expires_in ?? 3600)));
  jar.set(RT, s.refresh_token, jarOpts(60 * 60 * 24 * 30));
}

export async function dropSession(): Promise<string | undefined> {
  const jar = await cookies();
  const at = jar.get(AT)?.value;
  jar.delete(AT);
  jar.delete(RT);
  jar.delete(PK);
  return at;
}

/** 로그아웃: Supabase에도 '이 열쇠는 끝'이라고 알려요 */
export async function signOutEverywhere(): Promise<void> {
  const at = await dropSession();
  if (at && cloudReady()) await createClient(URL_, KEY, { auth: quiet }).auth.admin.signOut(at, "local").catch(() => {});
}

export type Asker = { db: SupabaseClient; user: User; workspaceId: string };

/**
 * ④ 권한 판정: 쿠키의 열쇠로 '누가' 부탁했는지 확인하고, 그 사람 권한으로만 DB를 쓰는 연결을 돌려줘요 (RLS 그대로 적용).
 * 열쇠가 지났으면 다시 받는 열쇠로 새로 받아요. 확인이 안 되면 null.
 */
export async function whoAsks(): Promise<Asker | null> {
  if (!cloudReady()) return null;
  const jar = await cookies();
  let at = jar.get(AT)?.value;
  const rt = jar.get(RT)?.value;
  const plain = createClient(URL_, KEY, { auth: quiet });
  let user: User | null = at ? (await plain.auth.getUser(at)).data.user : null;
  if (!user && rt) {
    const { data } = await plain.auth.refreshSession({ refresh_token: rt });
    if (data.session && data.user) {
      await keepSession(data.session);
      at = data.session.access_token;
      user = data.user;
    }
  }
  if (!user || !at) return null;
  const db = createClient(URL_, KEY, { auth: quiet, global: { headers: { Authorization: `Bearer ${at}` } } });
  // 지금은 개인 작업 공간 하나 (팀은 추후: 여기서 고른 공간의 구성원인지 확인)
  const { data: ws } = await db.from("workspaces").select("id").eq("owner_id", user.id).eq("kind", "personal").maybeSingle();
  if (!ws) return null;
  return { db, user, workspaceId: ws.id as string };
}

/** 다른 사이트에서 몰래 보낸 부탁 막기: 보낸 곳이 우리 주소인지 */
export function fromUs(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.method === "GET";
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

/** 로그인 뒤 돌아올 주소 (우리 주소만) */
export const siteOf = (req: Request) => new URL(req.url).origin;
