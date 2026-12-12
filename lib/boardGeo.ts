// 📐 보드 자리 계산 (slices S42 ~ S44 · decisions D74): 지우개 · 올가미 · 도형이 같이 써요
import type { InkItem, ShapeItem, ShapeKind } from "./types";

type Box = { x: number; y: number; w: number; h: number };
type Turned = Box & { rotate?: number };
type Pt = readonly [number, number];

export const LINE_H = 24; // 선 · 화살표 칸의 높이 (보드 칸)

/** 돌린 칸이 실제로 차지하는 네모 */
export function hullOf(b: Turned): Box {
  if (!b.rotate) return { x: b.x, y: b.y, w: b.w, h: b.h };
  const r = (b.rotate * Math.PI) / 180;
  const c = Math.abs(Math.cos(r));
  const s = Math.abs(Math.sin(r));
  const w = b.w * c + b.h * s;
  const h = b.w * s + b.h * c;
  return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h };
}

function toSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/** 🧽 (x, y) 둘레 reach 안에 이 펜 선이 지나가나요? */
export function inkHit(it: InkItem, x: number, y: number, reach: number): boolean {
  // 누른 자리를 돌리기 · 크기 바꾸기 전 그림 안 자리로 되돌려요
  const r = (-it.rotate * Math.PI) / 180;
  const dx = x - (it.x + it.w / 2);
  const dy = y - (it.y + it.h / 2);
  const k = it.vw / (it.w || 1);
  const px = (dx * Math.cos(r) - dy * Math.sin(r)) * k + it.vw / 2;
  const py = (dx * Math.sin(r) + dy * Math.cos(r)) * k + it.vh / 2;
  const near = reach * k + (it.size * (it.brush === "highlighter" ? 2.5 : it.brush === "brushpen" ? 1.4 : 1)) / 2;
  const p = it.pts;
  if (p.length < 4) return Math.hypot(px - p[0], py - p[1]) <= near;
  for (let i = 0; i < p.length - 2; i += 2) if (toSegment(px, py, p[i], p[i + 1], p[i + 2], p[i + 3]) <= near) return true;
  return false;
}

/** 점이 둘러싼 선(x, y, x, y, …) 안에 있나요? */
export function inLasso(poly: number[], [x, y]: Pt): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [poly[i], poly[i + 1], poly[j], poly[j + 1]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export const isLine = (kind: ShapeKind) => kind === "line" || kind === "arrow";

/** ◇ 끈 자리 → 도형 칸. 선은 "가로로 누운 칸 + 돌리기"로 담아요. snap = Shift (정사각형 · 15°씩) */
export function shapeBox(kind: ShapeKind, x0: number, y0: number, x1: number, y1: number, snap: boolean): Box & { rotate: number } {
  let dx = x1 - x0;
  let dy = y1 - y0;
  const tap = Math.hypot(dx, dy) < 8; // 그냥 눌렀으면 처음 크기
  if (isLine(kind)) {
    if (tap) [dx, dy] = [200, 0];
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (snap) deg = Math.round(deg / 15) * 15;
    const len = Math.max(Math.hypot(dx, dy), LINE_H);
    const r = (deg * Math.PI) / 180;
    const cx = tap ? x0 : x0 + (Math.cos(r) * len) / 2;
    const cy = tap ? y0 : y0 + (Math.sin(r) * len) / 2;
    return { x: cx - len / 2, y: cy - LINE_H / 2, w: len, h: LINE_H, rotate: Math.round(deg * 10) / 10 };
  }
  if (tap) return { x: x0 - 100, y: y0 - 70, w: 200, h: 140, rotate: 0 };
  if (snap) {
    const m = Math.max(Math.abs(dx), Math.abs(dy));
    dx = dx < 0 ? -m : m;
    dy = dy < 0 ? -m : m;
  }
  const w = Math.max(Math.abs(dx), 24);
  const h = Math.max(Math.abs(dy), 24);
  return { x: dx < 0 ? x0 - w : x0, y: dy < 0 ? y0 - h : y0, w, h, rotate: 0 };
}

/** 선 길이를 바꿔도 시작점은 그대로 */
export function stretchLine(it: Pick<ShapeItem, "x" | "y" | "w" | "h" | "rotate">, w: number): Pick<ShapeItem, "x" | "y" | "w"> {
  const r = (it.rotate * Math.PI) / 180;
  const grow = (w - it.w) / 2;
  return { w, x: it.x + grow * Math.cos(r) - grow, y: it.y + grow * Math.sin(r) };
}
