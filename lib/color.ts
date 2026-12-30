// 🎨 색 셈 (slices S39 · decisions D73): HEX ↔ RGB ↔ 색상·채도·밝기
export type Rgb = [number, number, number];
export type Hsv = { h: number; s: number; v: number }; // h 0~360 · s, v 0~100

const clamp = (n: number, max: number) => Math.min(Math.max(n, 0), max);

/** "#abc" · "abc" · "#aabbcc" → "#AABBCC". 색이 아니면 null */
export function cleanHex(text: string): string | null {
  const t = text.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(t)) return `#${[...t].map((c) => c + c).join("")}`.toUpperCase();
  return /^[0-9a-f]{6}$/i.test(t) ? `#${t}`.toUpperCase() : null;
}

/** 💧 색 + 불투명도 (D82): "#RRGGBBAA"로 담아요. 100%면 그냥 "#RRGGBB" */
export function splitAlpha(color: string): { hex: string; alpha: number } {
  const m = /^(#[0-9a-f]{6})([0-9a-f]{2})$/i.exec(color);
  return m ? { hex: m[1], alpha: Math.round((parseInt(m[2], 16) / 255) * 100) } : { hex: color, alpha: 100 };
}
export function withAlpha(hex: string, alpha: number): string {
  const a = clamp(Math.round(alpha), 100);
  return a === 100 ? hex : `${hex}${Math.round((a / 100) * 255).toString(16).padStart(2, "0")}`;
}

export const hexToRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
export const rgbToHex = (rgb: Rgb): string =>
  `#${rgb.map((n) => clamp(Math.round(n), 255).toString(16).padStart(2, "0")).join("")}`.toUpperCase();

export function rgbToHsv([r, g, b]: Rgb): Hsv {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return { h: h * 60, s: max ? (d / max) * 100 : 0, v: (max / 255) * 100 };
}

export function hsvToRgb({ h, s, v }: Hsv): Rgb {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    const val = v / 100;
    return Math.round(255 * (val - val * (s / 100) * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return [f(5), f(3), f(1)];
}

const light = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map((n) => {
    const c = n / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [light(a), light(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/** 그 바탕색에서 글씨가 안 보이면 검정·흰색 중 잘 보이는 쪽으로 [가정] D73 */
export function readableOn(bg: string, ink: string): string {
  const back = splitAlpha(bg);
  const front = splitAlpha(ink);
  const raw = cleanHex(back.hex);
  const i = cleanHex(front.hex);
  if (!raw || !i) return ink;
  // 비치는 바탕은 보드 색(#FAFAFA)과 섞여 보여요 (D82)
  const b = rgbToHex(hexToRgb(raw).map((n) => (n * back.alpha + 250 * (100 - back.alpha)) / 100) as Rgb);
  if (contrast(b, i) >= 2.5) return ink;
  return withAlpha(contrast(b, "#171717") >= contrast(b, "#FFFFFF") ? "#171717" : "#FFFFFF", front.alpha);
}

/** 필름통 이름 색: 주황은 검정보다 흰 글씨가 잘 보여요 (D395 · 사용자). 흰 글씨 대비가 3:1보다 낮은 옅은 주황 · 살구는 어두운 글씨 그대로 */
export function canInk(bg: string): string {
  const raw = cleanHex(bg);
  if (raw) {
    const { h, s } = rgbToHsv(hexToRgb(raw));
    if (h >= 12 && h <= 42 && s >= 55 && contrast(raw, "#FFFFFF") >= 3) return "#FFFFFF";
  }
  return readableOn(bg, "#262626");
}
