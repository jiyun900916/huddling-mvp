// 🖼 이미지 채우기 · 보정 7가지 (2026-12-25 사용자 · 보드 채우기 3단계)
// 보정은 SVG 필터 두 칸으로: 색 표(feComponentTransfer, 채널마다 33칸) + 채도(feColorMatrix)
// → 보드 · 이미지 저장 · 사파리 모두 같은 모습. 숫자는 -100 ~ 100, 0 = 그대로
export type FitMode = "fill" | "fit" | "crop" | "tile";
export const FITS: [FitMode, string][] = [
  ["fill", "채우기"],
  ["fit", "맞추기"],
  ["crop", "자르기"],
  ["tile", "타일"],
];
/** ✂ 자르기: dx · dy = 가운데에서 옮긴 만큼 (칸 너비 · 높이를 1로) · k = 확대 (1 = 꽉 채움) */
export type Crop = { dx: number; dy: number; k: number };
/** 자르기 모드에서 그림이 놓일 자리 (칸 단위) — 칸을 늘 꽉 채우게 옮길 수 있는 만큼만 */
export function cropBox(c: Crop | undefined, ratio: number, w: number, h: number) {
  const k = Math.max(1, c?.k ?? 1);
  const R = ratio || 1;
  const [bw, bh] = R > w / h ? [h * R * k, h * k] : [w * k, (w / R) * k];
  const mx = (bw - w) / 2 / w, my = (bh - h) / 2 / h;
  const dx = Math.min(mx, Math.max(-mx, c?.dx ?? 0)), dy = Math.min(my, Math.max(-my, c?.dy ?? 0));
  return { x: (w - bw) / 2 + dx * w, y: (h - bh) / 2 + dy * h, w: bw, h: bh, dx, dy };
}
/** ✂️ 크롭 상자 화면용 (2026-12-25): 원본에서 도형에 보이는 범위 (원본 너비 · 높이를 1로). R = 도형 가로 ÷ 세로 */
export function cropFrac(c: Crop | undefined, ratio: number, R: number) {
  const b = cropBox(c, ratio, R, 1);
  return { x: -b.x / b.w, y: -b.y / b.h, w: R / b.w, h: 1 / b.h };
}
/** 크롭 상자(원본 비율 좌표, 왼쪽 위 x · y와 너비 w) → 저장 값. 상자 비율은 도형 비율로 고정이에요 */
export function fracCrop(f: { x: number; y: number; w: number }, ratio: number, R: number): Crop {
  const b1 = cropBox(undefined, ratio, R, 1);
  const bw = R / f.w;
  const bh = bw / (ratio || 1);
  const k = Math.max(1, bw / b1.w);
  return { k, dx: (-f.x * bw - (R - bw) / 2) / R, dy: -f.y * bh - (1 - bh) / 2 };
}
export type AdjustKey = "exposure" | "contrast" | "saturation" | "temperature" | "tint" | "highlights" | "shadows";
export const ADJUSTS: [AdjustKey, string][] = [
  ["exposure", "노출"],
  ["contrast", "대비"],
  ["saturation", "채도"],
  ["temperature", "온도"],
  ["tint", "색조"],
  ["highlights", "하이라이트"],
  ["shadows", "그림자"],
];
export type Adjust = Partial<Record<AdjustKey, number>>;
export type ImageFill = { pickId: string; fit: FitMode; tile?: number; crop?: Crop; adjust?: Adjust }; // tile = 바둑판 한 칸 크기 % (칸 너비 기준)

export const isPlain = (a?: Adjust) => !a || ADJUSTS.every(([k]) => !a[k]);

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
/** 채널 하나(0 = 빨강 · 1 = 초록 · 2 = 파랑)의 색 표 */
export function channelTable(a: Adjust, ch: 0 | 1 | 2, n = 33): string {
  const v = (k: AdjustKey) => (a[k] ?? 0) / 100;
  const gain = 2 ** v("exposure"); // 노출 ±1 스톱
  const t = v("temperature"), g = v("tint");
  const warm = ch === 0 ? 1 + 0.18 * t : ch === 2 ? 1 - 0.18 * t : 1; // 따뜻하게 = 빨강↑ 파랑↓
  const tintK = ch === 1 ? 1 - 0.15 * g : 1 + 0.07 * g; // 색조 + = 자홍 · − = 초록
  const c = v("contrast");
  const k = c >= 0 ? 1 + c * 1.2 : 1 + c * 0.8;
  const h = v("highlights"), s = v("shadows");
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    let x = i / (n - 1);
    x = clamp01(x * gain * warm * tintK);
    x = clamp01((x - 0.5) * k + 0.5);
    x = clamp01(x + h * 1.6 * x * x * (1 - x) + s * 1.6 * x * (1 - x) * (1 - x)); // 밝은 곳 · 어두운 곳만 (끝점은 그대로)
    out.push(x.toFixed(4));
  }
  return out.join(" ");
}
export const saturateOf = (a: Adjust) => Math.max(0, 1 + (a.saturation ?? 0) / 100);
