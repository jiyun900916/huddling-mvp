// 👆 버튼 횟수 모으기 (D333). POST { screen, device, me, taps: { 이름: 횟수 } } → Supabase tap_counts에 더해요.
// 정해 둔 이름과 숫자만 받아요. 주소(IP) · 사용자 번호 · 자료 내용은 받지도 저장하지도 않아요.

import { CLARITY_ID } from "@/lib/record";
import { TAP_SCREENS, tapName } from "@/lib/tapNames";

// 공개해도 되는 값이에요 (publishable key). 이 키로는 횟수 더하기만 되고 읽지는 못해요.
const URL_ = "https://xyblefkwckvaekxzwqat.supabase.co";
const KEY = "sb_publishable_tiDsrPDiId_h2VwoLoaHGg_84rO-4Z5";

const MAX_NAMES = 40;
const MAX_EACH = 50;

/** 소개 페이지(정적 HTML)는 설정 값을 못 읽어서 여기서 물어봐요 */
export async function GET() {
  return Response.json({ clarity: CLARITY_ID });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return new Response(null, { status: 403 });

  let body: { screen?: unknown; device?: unknown; me?: unknown; taps?: unknown };
  try {
    const text = await request.text();
    if (text.length > 4000) return new Response(null, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  const screen = TAP_SCREENS.find((s) => s === body?.screen);
  const device = body?.device === "폰" || body?.device === "PC" ? body.device : null;
  if (!screen || !device || !body.taps || typeof body.taps !== "object") return new Response(null, { status: 400 });

  const taps: Record<string, number> = {};
  for (const [label, n] of Object.entries(body.taps).slice(0, MAX_NAMES)) {
    if (!Number.isInteger(n) || (n as number) < 1) continue;
    const name = tapName(label);
    taps[name] = Math.min(MAX_EACH, (taps[name] ?? 0) + (n as number));
  }
  if (!Object.keys(taps).length) return new Response(null, { status: 204 });

  try {
    const res = await fetch(`${URL_}/rest/v1/rpc/count_taps`, {
      method: "POST",
      headers: { apikey: KEY, "content-type": "application/json" },
      body: JSON.stringify({ p_screen: screen, p_device: device, p_taps: taps, p_who: body.me === true ? "만든 사람" : "사용자" }),
      signal: AbortSignal.timeout(5000),
    });
    return new Response(null, { status: res.ok ? 204 : 502 });
  } catch {
    return new Response(null, { status: 502 });
  }
}
