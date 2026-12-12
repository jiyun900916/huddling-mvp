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
const contrast = (a: string, b: string) => {
  const [x, y] = [light(a), light(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/** 그 바탕색에서 글씨가 안 보이면 검정·흰색 중 잘 보이는 쪽으로 [가정] D73 */
export function readableOn(bg: string, ink: string): string {
  const b = cleanHex(bg);
  const i = cleanHex(ink);
  if (!b || !i || contrast(b, i) >= 2.5) return ink;
  return contrast(b, "#171717") >= contrast(b, "#FFFFFF") ? "#171717" : "#FFFFFF";
}
