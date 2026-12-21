// 🙋 지금 누가 로그인했나 (D218). 화면은 이 답만 보고 계정 저장소를 골라요
import { cloudReady, whoAsks } from "@/lib/supabase";
import type { Me } from "@/lib/cloud/shape";

export async function GET() {
  if (!cloudReady()) return Response.json({ configured: false } satisfies Me);
  const who = await whoAsks();
  if (!who) return Response.json({ configured: true, user: null } satisfies Me);
  return Response.json({ configured: true, user: { id: who.user.id, email: who.user.email ?? "" }, workspaceId: who.workspaceId } satisfies Me, { headers: { "cache-control": "no-store" } });
}
