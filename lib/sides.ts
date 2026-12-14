// 🧽 한 변만 지우기 (decisions D166): 도형의 변을 하나씩 찾고, 지우면 나머지를 이어진 선으로 남겨요
import { toWorld } from "./faces";
import { loopsOf, type Pt } from "./shapePath";
import type { ShapeItem, ShapeLoop } from "./types";

export interface Side {
  item: ShapeItem;
  loop: number; // 몇 번째 선. -1 = 나눌 변이 없어요 (선 · 동그라미: 통째로)
  from: number;
  count: number;
  line: Pt[]; // 보드 자리
}

const ptsOf = (l: ShapeLoop, w: number, h: number): Pt[] => Array.from({ length: l.p.length / 2 }, (_, i) => [l.p[i * 2] * w, l.p[i * 2 + 1] * h]);

export function sidesOfShape(it: ShapeItem): Side[] {
  const whole = (line: Pt[]): Side[] => [{ item: it, loop: -1, from: 0, count: 0, line: line.map((p) => toWorld(it, p)) }];
  if (it.kind === "line" || it.kind === "arrow") return whole([[0, it.h / 2], [it.w, it.h / 2]]);
  if (it.kind === "ellipse") {
    const [a, b] = [(it.w - it.size) / 2, (it.h - it.size) / 2];
    return whole(Array.from({ length: 65 }, (_, i): Pt => [it.w / 2 + Math.cos((i / 32) * Math.PI) * a, it.h / 2 + Math.sin((i / 32) * Math.PI) * b]));
  }
  return loopsOf(it, it.w, it.h).flatMap((l, loop) => {
    const pts = ptsOf(l, it.w, it.h);
    const n = pts.length;
    const segs = l.open ? n - 1 : n;
    const corner = (i: number) => !l.ends || l.ends.includes(i) || (!!l.open && (i === 0 || i === n - 1));
    const at = Array.from({ length: n }, (_, i) => i).filter(corner);
    if (!at.length) at.push(0); // 꼭짓점이 없는 곡선은 한 바퀴가 한 변
    const starts = l.open ? at.filter((i) => i < segs) : at;
    return starts.map((from, k): Side => {
      const to = k + 1 < at.length ? at[k + 1] : l.open ? segs : at[0] + n;
      const count = to - from;
      return { item: it, loop, from, count, line: Array.from({ length: count + 1 }, (_, i) => toWorld(it, pts[(from + i) % n])) };
    });
  });
}

const gap = ([x, y]: Pt, a: Pt, b: Pt) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
};
/** 이 자리에서 선까지 거리 */
export const lineGap = (line: Pt[], at: Pt) => line.reduce((m, p, i) => (i ? Math.min(m, gap(at, line[i - 1], p)) : m), Infinity);

const r5 = (v: number) => Math.round(v * 1e5) / 1e5;
const r2 = (v: number) => Math.round(v * 100) / 100;

/** 그 변만 뺀 도형. 남는 선이 없으면 null */
export function cutSide({ item: it, loop, from, count }: Side): ShapeItem | null {
  if (loop < 0) return null;
  const left = loopsOf(it, it.w, it.h).flatMap((l, i): (ShapeLoop & { pts: Pt[] })[] => {
    const pts = ptsOf(l, it.w, it.h);
    const n = pts.length;
    if (i !== loop) return [{ ...l, pts }];
    const part = (ids: number[]) => (ids.length > 1 ? [{ ...l, open: true, pts: ids.map((k) => pts[k % n]), r: l.r && ids.map((k) => l.r![k % n]), ends: l.ends && ids.flatMap((k, j) => (l.ends!.includes(k % n) ? [j] : [])) }] : []);
    const run = (a: number, b: number) => Array.from({ length: Math.max(b - a + 1, 0) }, (_, k) => a + k);
    return l.open ? [...part(run(0, from)), ...part(run(from + count, n - 1))] : part(run(from + count, from + n));
  });
  if (!left.length) return null;
  // 남은 선에 맞춰 칸을 줄여요 (너무 얇으면 잡기 어려워서 8칸은 남겨요). 돌린 도형도 제자리
  const xs = left.flatMap((l) => l.pts.map((p) => p[0]));
  const ys = left.flatMap((l) => l.pts.map((p) => p[1]));
  const fit = (v: number[]) => {
    const [lo, hi] = [Math.min(...v), Math.max(...v)];
    const size = Math.max(hi - lo, 8);
    return [(lo + hi - size) / 2, size];
  };
  const [x, w] = fit(xs);
  const [y, h] = fit(ys);
  const [cx, cy] = toWorld(it, [x + w / 2, y + h / 2]);
  return {
    ...it,
    kind: "free",
    sides: undefined, ratio: undefined, lean: undefined, corners: undefined, radius: undefined, fill: undefined, fillColor: undefined, noLine: undefined,
    loops: left.map(({ pts, ...l }) => ({ ...l, p: pts.flatMap(([px, py]) => [r5((px - x) / w), r5((py - y) / h)]) })),
    x: r2(cx - w / 2), y: r2(cy - h / 2), w: r2(w), h: r2(h),
  };
}
