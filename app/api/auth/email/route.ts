// ✉️ 이메일로 로그인 링크 보내기 (D218 · ② 외부 서비스 호출은 서버에서)
// POST { email } → Supabase가 링크 메일을 보내요. 링크를 누르면 /api/auth/callback 으로 돌아와요.
import { cloudReady, flowClient, fromUs, siteOf } from "@/lib/supabase";
import { isEmail } from "@/lib/types";

export async function POST(req: Request) {
  if (!cloudReady()) return Response.json({ error: "준비 중이에요" }, { status: 503 });
  if (!fromUs(req)) return Response.json({ error: "잘못된 요청이에요" }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || email.length > 254 || !isEmail(email)) return Response.json({ error: "이메일 주소를 확인해 주세요" }, { status: 400 });
  const sb = await flowClient();
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: `${siteOf(req)}/api/auth/callback`, shouldCreateUser: true } });
  if (error) {
    const many = error.status === 429 || /rate|limit|seconds/i.test(error.message);
    return Response.json({ error: many ? "잠시 뒤에 다시 보내 주세요 (메일을 너무 자주 보냈어요)" : "메일을 보내지 못했어요. 잠시 뒤에 다시 해 주세요" }, { status: many ? 429 : 502 });
  }
  return Response.json({ ok: true });
}
