// 🌈 그라데이션 · 블렌드 모드 (2026-12-25 사용자: 보드 채우기 1단계)
// - 종류 4가지: 선형 · 방사형 · 각도형 · 다이아몬드
// - 중지점: 위치 % · 색 · 불투명도 % (더하기 · 빼기)
// - 보드에서는 SVG로만 그려요 (이미지로 저장할 때도 그대로 담기게 · 사파리에서도)

export type GradKind = "linear" | "radial" | "angular" | "diamond";
export interface GradStop {
  at: number; // 위치 0~100
  color: string; // #RRGGBB
  alpha: number; // 불투명도 0~100
}
export interface Gradient {
  kind: GradKind;
  angle: number; // 도. 선형 = 방향 (0 = 왼쪽 → 오른쪽 · 90 = 위 → 아래) · 각도형 = 시작 각도
  stops: GradStop[];
  // 선형: 도형 위 손잡이로 정한 시작점 · 끝점 (칸 너비 · 높이를 1로). 없으면 각도대로 칸 끝에서 끝까지
  from?: [number, number];
  to?: [number, number];
}

/** 선형 그라데이션의 시작점 · 끝점 (칸 너비 · 높이를 1로)
 * 손잡이가 없으면 각도대로 — 도형 칸 크기를 따라가요 (길쭉한 네모에서 45° = 귀퉁이에서 귀퉁이 · 사용자 2026-12-25: 정확한 각도는 안 씀) */
export function lineFrac(g: Gradient): [number, number, number, number] {
  if (g.from && g.to) return [g.from[0], g.from[1], g.to[0], g.to[1]];
  const a = (g.angle * Math.PI) / 180;
  const [c, s] = [Math.cos(a) / 2, Math.sin(a) / 2];
  return [0.5 - c, 0.5 - s, 0.5 + c, 0.5 + s];
}
export function linePoints(g: Gradient, w: number, h: number): [number, number, number, number] {
  const [a, b, c, d] = lineFrac(g);
  return [a * w, b * h, c * w, d * h];
}
/** 손잡이 두 점에서 각도 (도, 0~359) */
export const angleOf = (x1: number, y1: number, x2: number, y2: number) => ((Math.round((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI) % 360) + 360) % 360;

export const GRAD_KINDS: [GradKind, string][] = [
  ["linear", "선형"],
  ["radial", "방사형"],
  ["angular", "각도형"],
  ["diamond", "다이아몬드"],
];

/** 🎚 블렌드 모드: 아래에 있는 것과 섞이는 방식 (CSS mix-blend-mode) */
export type BlendMode = "multiply" | "screen" | "overlay" | "darken" | "lighten" | "color-dodge" | "color-burn" | "hard-light" | "soft-light" | "difference" | "exclusion" | "hue" | "saturation" | "color" | "luminosity";
export const BLEND_MODES: [BlendMode | "normal", string][] = [
  ["normal", "보통"],
  ["multiply", "곱하기"],
  ["screen", "스크린"],
  ["overlay", "오버레이"],
  ["darken", "어둡게"],
  ["lighten", "밝게"],
  ["color-dodge", "색상 닷지"],
  ["color-burn", "색상 번"],
  ["hard-light", "하드 라이트"],
  ["soft-light", "소프트 라이트"],
  ["difference", "차이"],
  ["exclusion", "제외"],
  ["hue", "색조"],
  ["saturation", "채도"],
  ["color", "색상"],
  ["luminosity", "광도"],
];

/** 처음 그라데이션: 지금 면 색 → 흰색 */
export function startGradient(from?: string | null): Gradient {
  const c = (from ?? "#4F7BC0").slice(0, 7);
  return { kind: "linear", angle: 0, stops: [{ at: 0, color: c, alpha: 100 }, { at: 100, color: "#FFFFFF", alpha: 100 }] };
}

export const sortStops = (g: Gradient) => [...g.stops].sort((a, b) => a.at - b.at);
export const rgba = (s: GradStop) => {
  const n = parseInt(s.color.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(100, s.alpha)) / 100})`;
};

/** 위치 t(0~100)의 색 — 각도형을 조각으로 그릴 때 */
export function colorAt(g: Gradient, t: number): string {
  const st = sortStops(g);
  if (!st.length) return "transparent";
  if (t <= st[0].at) return rgba(st[0]);
  for (let i = 1; i < st.length; i++) {
    const a = st[i - 1];
    const b = st[i];
    if (t <= b.at) {
      const k = b.at === a.at ? 1 : (t - a.at) / (b.at - a.at);
      const pa = parseInt(a.color.slice(1, 7), 16);
      const pb = parseInt(b.color.slice(1, 7), 16);
      const mix = (s: number) => Math.round((((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k));
      return `rgba(${mix(16)},${mix(8)},${mix(0)},${((a.alpha * (1 - k) + b.alpha * k) / 100).toFixed(3)})`;
    }
  }
  return rgba(st[st.length - 1]);
}

/** 미리보기 띠 · 색 칸용 CSS (화면에서만) */
export function gradientCss(g: Gradient, bar = false): string {
  const list = sortStops(g).map((s) => `${rgba(s)} ${s.at}%`).join(", ");
  if (bar) return `linear-gradient(90deg, ${list})`;
  if (g.kind === "radial") return `radial-gradient(closest-side, ${list})`;
  if (g.kind === "angular") return `conic-gradient(from ${g.angle + 90}deg, ${list})`;
  if (g.kind === "diamond") return `radial-gradient(closest-side, ${list})`; // 작은 색 칸에선 비슷하게만
  return `linear-gradient(${g.angle + 90}deg, ${list})`;
}

/** 뒤집기 ⇆: 중지점 위치를 반대로 */
export const flipGradient = (g: Gradient): Gradient => ({ ...g, stops: g.stops.map((s) => ({ ...s, at: 100 - s.at })) });
/** 각도를 숫자로 바꾸면 손잡이 점은 지워요 (각도대로 다시) */
export const withAngle = (g: Gradient, angle: number): Gradient => ({ ...g, angle: ((Math.round(angle) % 360) + 360) % 360, from: undefined, to: undefined });
