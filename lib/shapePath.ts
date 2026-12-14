// ◇ 도형의 꼭짓점과 둥근 모서리 (decisions D160): 그림 · 마스크 · 면 나누기가 같이 써요
import type { ShapeItem, ShapeKind } from "./types";

type Pt = [number, number];
export type ShapeForm = Pick<ShapeItem, "kind" | "sides" | "ratio" | "lean" | "corners" | "radius">;

export const SIDES = { min: 3, max: 60 };
export const DEFAULT_RATIO = 38; // 별의 안쪽 크기 % (다섯 꼭짓점일 때 흔히 보는 별)
/** 처음 값: 사다리꼴 = 윗변 길이 %, 평행사변형 = 기울기 % */
export const leanOf = (s: Pick<ShapeForm, "kind" | "lean">) => s.lean ?? (s.kind === "trapezoid" ? 60 : 25);
export const LEAN_RANGE = { trapezoid: [0, 200], parallelogram: [-90, 90] } as const;
export const sidesOf = (s: Pick<ShapeForm, "kind" | "sides">) => s.sides ?? 5; // 다각형도 오각형부터: 3이면 삼각형과 헷갈려요 (D160)
export const radiusOfShape = (s: Pick<ShapeForm, "kind" | "radius">) => s.radius ?? (s.kind === "rect" ? 6 : 0);
/** 모서리가 있는 도형 (둥글게 할 수 있어요) */
export const hasCorners = (kind: ShapeKind) => kind !== "ellipse" && kind !== "line" && kind !== "arrow";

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

/** 꼭짓점을 이은 길. 모서리마다 반지름만큼 둥글려요. 변이 짧으면 서로 겹치지 않게 줄여요 */
export function roundPath(pts: Pt[], radii: number[], dx = 0, dy = 0): string {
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
    return { p, u, v, tan, cut: tan > 1e-3 && tan < 1e3 ? (radii[i] ?? 0) / tan : 0, sweep: u[0] * v[1] - u[1] * v[0] < 0 ? 1 : 0 };
  });
  const fit = len.map((l, i) => Math.min(1, l / (corner[i].cut + corner[(i + 1) % n].cut || 1)));
  return `${corner
    .map(({ p, u, v, tan, cut: want, sweep }, i) => {
      const cut = want * Math.min(fit[i], fit[(i + n - 1) % n]);
      const at = (q: Pt, d: number) => `${n2(p[0] + q[0] * d + dx)} ${n2(p[1] + q[1] * d + dy)}`;
      const go = i ? "L" : "M";
      if (cut < 0.01) return `${go}${at(u, 0)}`;
      const r = n2(cut * tan);
      return `${go}${at(u, cut)}A${r} ${r} 0 0 ${sweep} ${at(v, cut)}`;
    })
    .join("")}Z`;
}

/** 도형의 길 (동그라미도). inset = 선 굵기의 반만큼 안쪽 */
export function shapePath(s: ShapeForm, w: number, h: number, inset = 0): string {
  const iw = Math.max(w - inset * 2, 1);
  const ih = Math.max(h - inset * 2, 1);
  if (s.kind === "ellipse") {
    const [rx, ry] = [n2(iw / 2), n2(ih / 2)];
    return `M${n2(inset)} ${n2(h / 2)}A${rx} ${ry} 0 1 1 ${n2(w - inset)} ${n2(h / 2)}A${rx} ${ry} 0 1 1 ${n2(inset)} ${n2(h / 2)}Z`;
  }
  const pts = pointsOf(s, iw, ih);
  const all = radiusOfShape(s);
  return roundPath(pts, pts.map((_, i) => (s.kind === "rect" && s.corners ? s.corners[i] : all)), inset, inset);
}
