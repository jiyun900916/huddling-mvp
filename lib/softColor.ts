import type { CSSProperties } from "react";

// 🖍 형광펜 톤 (D384 · 사용자: "하이라이터 같은 느낌으로", "색이 많으면 눈이 피곤해"): 어떤 색이든 색감은 두고 밝고 옅게.
// 저장된 색은 그대로, 보일 때만 바꿔요. 사람 눈에 같은 밝기로 보이도록 OKLCH에서 밝기를 맞춰요 (노랑만 튀거나 남색만 무겁지 않게)
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** 색을 밝기 · 색감으로 (OKLab) */
function split(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1, 7), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => lin(v / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A, B];
}
/** 밝기 · 색감을 다시 색으로 */
function join(light: number, p: number, q: number) {
  const [L, M, S] = [light + 0.3963377774 * p + 0.2158037573 * q, light - 0.1055613458 * p - 0.0638541728 * q, light - 0.0894841775 * p - 1.291485548 * q].map((v) => v ** 3);
  const out = [4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S, -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S];
  return `#${out.map((v) => Math.round(gam(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, "0")).join("")}`;
}

function tone(hex: string, light: number, chroma: number) {
  const [, A, B] = split(hex);
  const c = Math.hypot(A, B) || 1;
  // 같은 밝기 · 채도여도 눈에는 다르게 보여서 색마다 조금씩 맞춰요 (D385 · 사용자: "하늘 좀더 옅게, 노랑 연두를 좀더 진하게")
  const near = (deg: number, n: number) => (c < 0.02 ? 0 : Math.max(0, (A * Math.cos((deg * Math.PI) / 180) + B * Math.sin((deg * Math.PI) / 180)) / c) ** n); // 그 색에 가까울수록 1
  const k = (c < 0.02 ? c : chroma * (1 + near(118, 4) * 0.55 - near(58, 6) * 0.25 - near(208, 6) * 0.25)) / c;
  light += near(102, 4) * Math.min(0.04, (1 - light) * 0.35); // 노랑은 어두우면 탁해 보여서 더 밝게
  const [p, q] = [A * k, B * k];
  return join(light, p, q);
}

/** 칠한 막대. 폰은 막대가 짧고 가늘어 반 단계 또렷하게 (D386 · 사용자: "모바일에서는 1번 pc에서는 2번") */
export const softFill = (hex: string) => tone(hex, 0.964, 0.0315);
export const softFillPhone = (hex: string) => tone(hex, 0.9525, 0.041);
/** 막대 바탕: style에 fillVars, className에 FILL. 화면 너비에 따라 저절로 바뀌어요 */
export const fillVars = (hex: string) => ({ "--fill": softFill(hex), "--fill-phone": softFillPhone(hex) }) as CSSProperties;
export const FILL = "bg-[color:var(--fill)] max-sm:bg-[color:var(--fill-phone)]";
/** 계획 막대 바탕: 한 단계 더 옅게 */
export const softPlan = (hex: string) => tone(hex, 0.975, 0.022);
/** 대문의 가는 막대: 작아서 달력보다 한 단계 짙게 */
export const softBar = (hex: string) => tone(hex, 0.85, 0.085);
/** 계획 막대의 점선 */
export const softDash = (hex: string) => tone(hex, 0.8, 0.09);
/** 고른 막대 · 고른 색 테두리: 막대보다 반 톤만 짙게 (사용자: "한톤말고 반톤"). 옅은 만큼 고른 막대는 굵은 글씨로도 알려요 */
export const softEdge = (hex: string) => tone(hex, 0.87, 0.085);

/** 고른 색 둘레 선: 그 색을 이어 가되 연하고 맑게 (D386 · 사용자: "선택한 색상의 연장선으로", "탁하지 않았으면해", "더깨끗하게 그리고 너무진해").
 *  색을 고르는 곳은 모두 이걸 써요 (D395 · 사용자: "색상 선택 기본으로 다 동일하게").
 *  진한 색은 그 색에서 반 단계 옅게("진한색일때 반단계 옅게"), 옅은 색은 반 단계 짙게. 노랑은 조금 더 밝게 (짙으면 올리브 · 갈색이 돼요) */
export function pickRing(hex: string) {
  if (!/^#[0-9a-f]{6}/i.test(hex)) return "var(--color-gray-400)";
  const [l, a, b] = split(hex), c = Math.hypot(a, b);
  if (l <= 0.8) return join(l + (1 - l) * 0.25, a, b); // 딥그린 · 선셋처럼 진한 색
  if (c < 0.01) return join(0.78, a, b);
  const deg = (Math.atan2(b, a) * 180) / Math.PI, yellow = Math.max(0, Math.cos(((deg - 95) * Math.PI) / 180)) ** 8;
  // 노랑 · 크림은 색감을 덜 올려요. 세게 올리면 크림 테두리가 주황처럼 보여요 (D395 · 사용자)
  // 크림보다 또렷한 노랑(rich)은 밝고 맑게. 크림처럼 낮추면 올리브처럼 탁해요
  const rich = yellow * Math.min(1, Math.max(0, (c - 0.035) / 0.02));
  const to = ((deg - Math.max(0, deg - 95) * rich) * Math.PI) / 180, k = Math.min(0.105 + 0.02 * yellow, c * (4.5 - (3 - 1.1 * rich) * yellow));
  return join(Math.min(0.81 + 0.06 * yellow + 0.03 * rich, l - 0.03), Math.cos(to) * k, Math.sin(to) * k);
}
/** 값이 토큰일 때 (프로필 바탕): 옅은 색 규칙을 CSS로 */
export const pickRingOf = (token: string, yellow = false) => `oklch(from var(${token}) ${yellow ? 0.87 : 0.81} min(0.105, c * ${yellow ? 1.5 : 4.5}) h)`;
/** 색 단추: style에 pickVar, className에 PICK_RING (네모 · 동그라미) */
export const pickVar = (hex: string) => ({ "--pick": pickRing(hex) }) as CSSProperties;
export const PICK_RING = "ring-[1.5px] ring-offset-2 ring-[color:var(--pick)]";
