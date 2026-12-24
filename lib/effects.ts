// ✨ 보드 효과 (2026-12-25 사용자 · 보드 채우기 2단계): 바깥쪽 그림자 · 안쪽 그림자 · 레이어 흐림 · 배경 흐림
// - 값은 보드 칸 단위 (화면에 그릴 때 scale을 곱해요)
// - 바깥쪽 그림자 = CSS drop-shadow: 사진 · 스티커 · 도형 모양 그대로 따라가요 (퍼짐은 도형만)
// - 안쪽 그림자 = 도형은 SVG 필터(모양 그대로) · 나머지는 칸 안쪽 그림자
// - 배경 흐림 = 뒤에 있는 것을 흐리게 (면이 반투명일 때 보여요 · 유리 같은 효과)
export type Shadow = { x: number; y: number; blur: number; spread: number; color: string; alpha: number };
// 4단계 (2026-12-25): 노이즈 = 고운 알갱이 (모든 것) · 텍스처 = 가장자리를 거칠게 (도형) · 유리 = 뒤 흐림 + 흰 빛 + 가장자리 반사 (도형)
export type Noise = { amount: number; size: number }; // amount 0~100 · size 1~10 (클수록 굵은 알갱이)
export type Texture = { size: number; strength: number }; // size 1~10 (클수록 크게 굽이침) · strength 1~40 (보드 칸)
export type Glass = { blur: number; light: number; tint: number }; // blur 보드 칸 · light 가장자리 빛 0~100 · tint 흰빛 0~100
export type Effects = { drop?: Shadow; inner?: Shadow; blur?: number; backdrop?: number; noise?: Noise; texture?: Texture; glass?: Glass };
export const START_NOISE: Noise = { amount: 40, size: 2 };
export const START_TEXTURE: Texture = { size: 4, strength: 8 };
export const START_GLASS: Glass = { blur: 12, light: 70, tint: 20 };

/** 노이즈 그림 (SVG 필터) — 회색 알갱이를 오버레이로 섞어요 (원래 색은 그대로, 결만 생겨요). 도형 안 · 다른 칸 위에 깔아요 */
export const noiseFreq = (n: Noise) => 1.6 / Math.max(1, n.size);
export const NOISE_MATRIX = "0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1";
export function noiseUrl(n: Noise): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="${noiseFreq(n)}" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="${NOISE_MATRIX}"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export const START_SHADOW: Shadow = { x: 0, y: 4, blur: 8, spread: 0, color: "#000000", alpha: 25 };
export const START_INNER: Shadow = { x: 0, y: 2, blur: 6, spread: 0, color: "#000000", alpha: 25 };

export const shadowRgba = (s: Shadow) => {
  const n = parseInt(s.color.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(100, s.alpha)) / 100})`;
};

/** 바깥 칸에 거는 CSS filter (바깥쪽 그림자 + 레이어 흐림) */
export function fxFilter(fx: Effects | undefined, scale: number, shape: boolean): string | undefined {
  if (!fx) return undefined;
  const out: string[] = [];
  if (fx.blur) out.push(`blur(${fx.blur * scale}px)`);
  // 도형은 퍼짐까지 SVG 필터로 그려요 (ShapeArt) — 여기선 도형이 아닐 때만
  if (fx.drop && !shape) out.push(`drop-shadow(${fx.drop.x * scale}px ${fx.drop.y * scale}px ${fx.drop.blur * scale}px ${shadowRgba(fx.drop)})`);
  return out.length ? out.join(" ") : undefined;
}

export const hasFx = (fx?: Effects) => !!fx && !!(fx.drop || fx.inner || fx.blur || fx.backdrop || fx.noise || fx.texture || fx.glass);
/** 뒤 흐림 정도: 배경 흐림 · 유리 중 큰 것 */
export const backBlur = (fx?: Effects) => Math.max(fx?.backdrop ?? 0, fx?.glass?.blur ?? 0);
