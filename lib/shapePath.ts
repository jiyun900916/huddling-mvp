// ◇ 도형의 꼭짓점과 둥근 모서리 (decisions D160): 그림 · 마스크 · 면 나누기가 같이 써요
import type { ShapeItem, ShapeKind, ShapeLoop } from "./types";

export type Pt = [number, number];
export type ShapeForm = Pick<ShapeItem, "kind" | "sides" | "ratio" | "lean" | "corners" | "radius" | "loops">;

export const SIDES = { min: 3, max: 60 };
export const DEFAULT_RATIO = 38; // 별의 안쪽 크기 % (다섯 꼭짓점일 때 흔히 보는 별)
/** 처음 값: 사다리꼴 = 윗변 길이 %, 평행사변형 = 기울기 % */
export const leanOf = (s: Pick<ShapeForm, "kind" | "lean">) => s.lean ?? (s.kind === "trapezoid" ? 60 : 25);
export const LEAN_RANGE = { trapezoid: [0, 200], parallelogram: [-90, 90] } as const;
export const sidesOf = (s: Pick<ShapeForm, "kind" | "sides">) => s.sides ?? 5; // 다각형도 오각형부터: 3이면 삼각형과 헷갈려요 (D160)
export const radiusOfShape = (s: Pick<ShapeForm, "kind" | "radius">) => s.radius ?? (s.kind === "rect" ? 6 : 0);
/** 모서리가 있는 도형 (둥글게 할 수 있어요) */
export const hasCorners = (kind: ShapeKind) => kind !== "ellipse" && kind !== "line" && kind !== "arrow" && kind !== "free";
/** 끊긴 선이라 면이 없는 도형 (D165) */
export const isOpen = (s: Pick<ShapeForm, "kind" | "loops">) => s.kind === "free" && !!s.loops?.some((l) => l.open);

/** 칸 w×h에 꽉 차는 꼭짓점들 (시계 방향, 위쪽부터). 동그라미 · 선은 없어요 */
export function pointsOf(s: ShapeForm, w: number, h: number): Pt[] {
  switch (s.kind) {
    case "rect":
      return [[0, 0], [w, 0], [w, h], [0, h]];
    case "diamond":
      return [[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]];
    case "trapezoid": {
      const t = leanOf(s) / 100;
      const top = t > 1 ? w : w * t;
      const low = t > 1 ? w / t : w;
      const up: Pt[] = top < 0.5 ? [[w / 2, 0]] : [[(w - top) / 2, 0], [(w + top) / 2, 0]];
      return [...up, [(w + low) / 2, h], [(w - low) / 2, h]];
    }
    case "parallelogram": {
      const d = (w * Math.abs(leanOf(s))) / 100;
      return leanOf(s) >= 0 ? [[d, 0], [w, 0], [w - d, h], [0, h]] : [[0, 0], [w - d, 0], [w, h], [d, h]];
    }
    case "polygon":
    case "star": {
      const n = sidesOf(s);
      const star = s.kind === "star";
      const count = star ? n * 2 : n;
      const raw = Array.from({ length: count }, (_, i): Pt => {
        const r = star && i % 2 ? (s.ratio ?? DEFAULT_RATIO) / 100 : 1;
        const a = (i / count) * Math.PI * 2 - Math.PI / 2;
        return [Math.cos(a) * r, Math.sin(a) * r];
      });
      // 칸에 꽉 차게 늘려요: 보이는 크기 = W · H
      const xs = raw.map((p) => p[0]);
      const ys = raw.map((p) => p[1]);
      const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
      const [kx, ky] = [w / (Math.max(...xs) - x0), h / (Math.max(...ys) - y0)];
      return raw.map(([x, y]) => [(x - x0) * kx, (y - y0) * ky]);
    }
    default:
      return [];
  }
}

const n2 = (v: number) => Math.round(v * 100) / 100;

type Corner = { p: Pt; u: Pt; v: Pt; cut: number; r: number; sweep: 0 | 1 };
/** 모서리마다 얼마나 깎을지. 변이 짧으면 서로 겹치지 않게 줄여요 */
function cornersOf(pts: Pt[], radii: number[]): Corner[] {
  const n = pts.length;
  const len = pts.map((p, i) => Math.hypot(pts[(i + 1) % n][0] - p[0], pts[(i + 1) % n][1] - p[1]));
  const corner = pts.map((p, i) => {
    const a = pts[(i + n - 1) % n];
    const b = pts[(i + 1) % n];
    const la = len[(i + n - 1) % n] || 1;
    const lb = len[i] || 1;
    const u: Pt = [(a[0] - p[0]) / la, (a[1] - p[1]) / la];
    const v: Pt = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
    const half = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) / 2;
    const tan = Math.tan(half);
    return { p, u, v, tan, cut: tan > 1e-3 && tan < 1e3 ? (radii[i] ?? 0) / tan : 0, sweep: (u[0] * v[1] - u[1] * v[0] < 0 ? 1 : 0) as 0 | 1 };
  });
  const fit = len.map((l, i) => Math.min(1, l / (corner[i].cut + corner[(i + 1) % n].cut || 1)));
  return corner.map(({ p, u, v, tan, cut: want, sweep }, i) => {
    const cut = want * Math.min(fit[i], fit[(i + n - 1) % n]);
    return { p, u, v, cut, r: cut * tan, sweep };
  });
}

/** 꼭짓점을 이은 길. 모서리마다 반지름만큼 둥글려요. open = 끝을 안 이어요 */
export function roundPath(pts: Pt[], radii: number[], dx = 0, dy = 0, open = false): string {
  const last = pts.length - 1;
  return `${cornersOf(pts, open ? pts.map((_, i) => (i === 0 || i === last ? 0 : (radii[i] ?? 0))) : radii)
    .map(({ p, u, v, cut, r: full, sweep }, i) => {
      const at = (q: Pt, d: number) => `${n2(p[0] + q[0] * d + dx)} ${n2(p[1] + q[1] * d + dy)}`;
      const go = i ? "L" : "M";
      if (cut < 0.01) return `${go}${at(u, 0)}`;
      const r = n2(full);
      return `${go}${at(u, cut)}A${r} ${r} 0 0 ${sweep} ${at(v, cut)}`;
    })
    .join("")}${open ? "" : "Z"}`;
}

const pairs = (p: number[], w: number, h: number): Pt[] => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2] * w, p[i * 2 + 1] * h]);
/** 꼭짓점마다 둥글기 */
const radiiOf = (s: ShapeForm, n: number) => Array.from({ length: n }, (_, i) => (s.kind === "rect" && s.corners ? s.corners[i] : radiusOfShape(s)));

/** 도형의 선을 점으로 (선 굵기의 가운데 · 칸 안의 자리). 둥근 곳은 잘게 나눠요. 선 · 화살표는 없어요 */
export function flatShape(s: ShapeForm & { size: number }, w: number, h: number): Pt[][] {
  const inset = s.size / 2;
  const iw = Math.max(w - s.size, 1);
  const ih = Math.max(h - s.size, 1);
  const steps = (r: number, sweep: number) => Math.max(2, Math.ceil((Math.abs(sweep) / (Math.PI * 2)) * Math.min(Math.max(r, 48), 160)));
  if (s.kind === "ellipse") {
    const n = steps(Math.max(iw, ih) / 2, Math.PI * 2);
    return [Array.from({ length: n }, (_, i): Pt => [w / 2 + (Math.cos((i / n) * Math.PI * 2) * iw) / 2, h / 2 + (Math.sin((i / n) * Math.PI * 2) * ih) / 2])];
  }
  if (s.kind === "free") return (s.loops ?? []).map((l) => pairs(l.p, w, h));
  const pts = pointsOf(s, iw, ih).map(([x, y]): Pt => [x + inset, y + inset]);
  if (!pts.length) return [];
  return [
    cornersOf(pts, radiiOf(s, pts.length)).flatMap(({ p, u, v, cut, r }): Pt[] => {
      if (cut < 0.01) return [p];
      const a: Pt = [p[0] + u[0] * cut, p[1] + u[1] * cut];
      const b: Pt = [p[0] + v[0] * cut, p[1] + v[1] * cut];
      const m: Pt = [u[0] + v[0], u[1] + v[1]]; // 원의 가운데는 두 변의 한가운데 방향에
      const far = Math.hypot(r, cut) / Math.hypot(...m);
      const c: Pt = [p[0] + m[0] * far, p[1] + m[1] * far];
      const from = Math.atan2(a[1] - c[1], a[0] - c[0]);
      let turn = Math.atan2(b[1] - c[1], b[0] - c[0]) - from;
      if (turn > Math.PI) turn -= Math.PI * 2;
      if (turn < -Math.PI) turn += Math.PI * 2;
      const n = steps(r, turn);
      return Array.from({ length: n + 1 }, (_, i): Pt => [c[0] + Math.cos(from + (turn * i) / n) * r, c[1] + Math.sin(from + (turn * i) / n) * r]);
    }),
  ];
}

/** 변이 나뉘는 자리들 (칸 안). 둥근 모서리는 그 한가운데, 동그라미는 없어요 */
export function cornersIn(s: ShapeForm & { size: number }, w: number, h: number): Pt[] {
  if (s.kind === "free") return (s.loops ?? []).flatMap((l) => pairs(l.p, w, h).filter((_, i) => !l.ends || l.ends.includes(i)));
  const flat = flatShape(s, w, h)[0] ?? [];
  return pointsOf(s, Math.max(w - s.size, 1), Math.max(h - s.size, 1)).map(([x, y]) =>
    flat.reduce((a, b) => (Math.hypot(b[0] - s.size / 2 - x, b[1] - s.size / 2 - y) < Math.hypot(a[0] - s.size / 2 - x, a[1] - s.size / 2 - y) ? b : a)),
  );
}

/** 한 변씩 지울 수 있는 모양으로 (D166). 둥근 모서리는 값으로 남겨요 */
export function loopsOf(s: ShapeForm & { size: number }, w: number, h: number): ShapeLoop[] {
  if (s.kind === "free") return s.loops ?? [];
  const pts = pointsOf(s, Math.max(w - s.size, 1), Math.max(h - s.size, 1));
  if (!pts.length) return [];
  const r = radiiOf(s, pts.length);
  return [{ p: pts.flatMap(([x, y]) => [(x + s.size / 2) / w, (y + s.size / 2) / h]), ...(r.some(Boolean) ? { r } : {}) }];
}

/** 도형의 길 (동그라미도). inset = 선 굵기의 반만큼 안쪽 */
export function shapePath(s: ShapeForm, w: number, h: number, inset = 0): string {
  const iw = Math.max(w - inset * 2, 1);
  const ih = Math.max(h - inset * 2, 1);
  if (s.kind === "ellipse") {
    const [rx, ry] = [n2(iw / 2), n2(ih / 2)];
    return `M${n2(inset)} ${n2(h / 2)}A${rx} ${ry} 0 1 1 ${n2(w - inset)} ${n2(h / 2)}A${rx} ${ry} 0 1 1 ${n2(inset)} ${n2(h / 2)}Z`;
  }
  if (s.kind === "free") return (s.loops ?? []).map((l) => roundPath(pairs(l.p, w, h), l.r ?? [], 0, 0, l.open)).join("");
  const pts = pointsOf(s, iw, ih);
  return roundPath(pts, radiiOf(s, pts.length), inset, inset);
}
