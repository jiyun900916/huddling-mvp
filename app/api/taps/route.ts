// 👆 버튼 횟수 모으기 (D333). POST { screen, device, taps: { 이름: 횟수 } } → Supabase tap_counts에 더해요.
// people = 오늘 처음 누른 버튼, steps · today = 어디까지 왔는지 (D358). 이름 앞에 "사람 · " "단계 · " "오늘 · "을 붙여 같은 표에 +1 해요.
// from = 어느 홍보 링크로 왔는지 (D399). "유입 · 채널 이름"으로 +1 해요.
// 정해 둔 이름과 숫자만 받아요. 주소(IP) · 사용자 번호 · 자료 내용은 받지도 저장하지도 않아요.

import { CHANNEL_NAMES } from "@/lib/channels";
import { CLARITY_ID } from "@/lib/record";
import { STEPS } from "@/lib/steps";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabaseKey";
import { TAP_SCREENS, tapName } from "@/lib/tapNames";

const MAX_NAMES = 40;
const MAX_EACH = 50;

/** 소개 페이지(정적 HTML)는 설정 값을 못 읽어서 여기서 물어봐요 */
export async function GET() {
  return Response.json({ clarity: CLARITY_ID });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return new Response(null, { status: 403 });

  let body: { screen?: unknown; device?: unknown; taps?: unknown; people?: unknown; steps?: unknown; today?: unknown; from?: unknown };
  try {
    const text = await request.text();
    if (text.length > 4000) return new Response(null, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  const screen = TAP_SCREENS.find((s) => s === body?.screen);
  const device = body?.device === "폰" || body?.device === "PC" ? body.device : null;
  if (!screen || !device) return new Response(null, { status: 400 });

  const taps: Record<string, number> = {};
  for (const [label, n] of Object.entries(body.taps && typeof body.taps === "object" ? body.taps : {}).slice(0, MAX_NAMES)) {
    if (!Number.isInteger(n) || (n as number) < 1) continue;
    const name = tapName(label);
    taps[name] = Math.min(MAX_EACH, (taps[name] ?? 0) + (n as number));
  }
  const list = (v: unknown) => (Array.isArray(v) ? v.slice(0, MAX_NAMES).filter((x) => typeof x === "string") : []);
  for (const label of list(body.people)) taps[`사람 · ${tapName(label)}`] = 1;
  for (const s of STEPS) {
    if (list(body.steps).includes(s)) taps[`단계 · ${s}`] = 1;
    if (body.today === s) taps[`오늘 · ${s}`] = 1;
  }
  const from = CHANNEL_NAMES.find((c) => c === body.from);
  if (from) taps[`유입 · ${from}`] = 1;
  const all = Object.entries(taps);
  if (!all.length) return new Response(null, { status: 204 });
  const parts = Array.from({ length: Math.ceil(all.length / MAX_NAMES) }, (_, i) => Object.fromEntries(all.slice(i * MAX_NAMES, (i + 1) * MAX_NAMES)));

  try {
    const sent = await Promise.all(parts.map((p_taps) => fetch(`${SUPABASE_URL}/rest/v1/rpc/count_taps`, {
      method: "POST",
      headers: { apikey: SUPABASE_KEY, "content-type": "application/json" },
      body: JSON.stringify({ p_screen: screen, p_device: device, p_taps }),
      signal: AbortSignal.timeout(5000),
    })));
    return new Response(null, { status: sent.every((r) => r.ok) ? 204 : 502 });
  } catch {
    return new Response(null, { status: 502 });
  }
}
