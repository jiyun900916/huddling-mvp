// 📐 보드 자리 계산 (slices S42 ~ S44 · decisions D74): 지우개 · 올가미 · 도형이 같이 써요
import type { Curve, InkItem, ShapeItem, ShapeKind } from "./types";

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
export function boxHit(b: Turned, x: number, y: number): boolean {
  const r = (-(b.rotate ?? 0) * Math.PI) / 180;
  const dx = x - (b.x + b.w / 2);
  const dy = y - (b.y + b.h / 2);
  return Math.abs(dx * Math.cos(r) - dy * Math.sin(r)) <= b.w / 2 && Math.abs(dx * Math.sin(r) + dy * Math.cos(r)) <= b.h / 2;
}

export function inkHit(it: InkItem, x: number, y: number, reach: number): boolean {
  // 누른 자리를 돌리기 · 크기 바꾸기 전 그림 안 자리로 되돌려요
  const r = (-it.rotate * Math.PI) / 180;
  const dx = x - (it.x + it.w / 2);
  const dy = y - (it.y + it.h / 2);
  const k = it.vw / (it.w || 1);
  const px = (dx * Math.cos(r) - dy * Math.sin(r)) * k * (it.flipX ? -1 : 1) + it.vw / 2;
  const py = (dx * Math.sin(r) + dy * Math.cos(r)) * k * (it.flipY ? -1 : 1) + it.vh / 2;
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
  if (tap && (kind === "polygon" || kind === "star" || kind === "diamond")) return { x: x0 - 80, y: y0 - 80, w: 160, h: 160, rotate: 0 };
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

// ---------- 〰️ 휘는 글자 (S48 · D78) ----------
const n1 = (v: number) => Math.round(v * 10) / 10;

/** 글이 앉는 선 (칸 w×h 안의 SVG path). 글자가 칸 밖으로 안 나가게 글 크기만큼 띄워요 */
export function curveLine(c: Curve, w: number, h: number, size: number): string {
  const up = Math.min(size * 0.85, h * 0.6); // 선 위에 설 글자 키
  /** 둥근 활: 높이 s만큼 볼록. 양 끝 글자가 기운 만큼 안쪽에서 시작해요 */
  const bow = (s: number, lean: number) => {
    const half = w / 2;
    if (s >= half) return { x: 0, r: [half, s] }; // 반원보다 높으면 길쭉한 타원
    const pad = Math.min(lean * ((2 * half * s) / (half * half + s * s)), w / 4);
    const b = half - pad;
    const r = (b * b + s * s) / (2 * s);
    return { x: pad, r: s < b ? [r, r] : [b, s] };
  };
  if (c.kind === "arch") {
    const { x, r } = bow(Math.max(h - up - size * 0.2, 1), up);
    const y = n1(h - size * 0.2);
    return `M${n1(x)} ${y}A${n1(r[0])} ${n1(r[1])} 0 0 1 ${n1(w - x)} ${y}`;
  }
  if (c.kind === "dip") {
    const low = size * 0.25; // 글자 아래 꼬리
    const { x, r } = bow(Math.max(h - up - low, 1), low);
    return `M${n1(x)} ${n1(up)}A${n1(r[0])} ${n1(r[1])} 0 0 0 ${n1(w - x)} ${n1(up)}`;
  }
  if (c.kind === "wave") {
    const mid = (h + up) / 2;
    const a = Math.max(h - up, 2); // 굽이 크기
    return `M0 ${n1(mid)}Q${n1(w / 4)} ${n1(mid - a)} ${n1(w / 2)} ${n1(mid)}T${n1(w)} ${n1(mid)}`;
  }
  if (c.kind === "circle") {
    const rx = n1(Math.max(w / 2 - up, 4));
    const ry = n1(Math.max(h / 2 - up, 4));
    // 맨 아래에서 시계 방향으로 한 바퀴 → 가운데(50%)가 맨 위
    return `M${n1(w / 2)} ${n1(h / 2 + ry)}A${rx} ${ry} 0 0 1 ${n1(w / 2)} ${n1(h / 2 - ry)}A${rx} ${ry} 0 0 1 ${n1(w / 2)} ${n1(h / 2 + ry)}`;
  }
  const p = (c.pts ?? [0, 500, 1000, 500]).map((v, i) => n1((v / 1000) * (i % 2 ? h : w)));
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) d += `Q${p[i]} ${p[i + 1]} ${n1((p[i] + p[i + 2]) / 2)} ${n1((p[i + 1] + p[i + 3]) / 2)}`;
  return `${d}L${p[p.length - 2]} ${p[p.length - 1]}`;
}

/** 손으로 그은 선 → 떨림을 펴고 칸 + 선으로. 너무 짧으면 null. 오른쪽에서 왼쪽으로 그어도 글은 바로 읽혀요 */
export function drawnCurve(raw: number[], size: number): (Box & { curve: Curve }) | null {
  const pts: Pt[] = [];
  for (let i = 0; i < raw.length; i += 2) pts.push([raw[i], raw[i + 1]]);
  const far = [0];
  for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = far[far.length - 1];
  if (len < 60) return null;
  // 같은 간격으로 다시 찍고, 이웃끼리 평균 내서 매끈하게
  const n = Math.max(4, Math.min(48, Math.round(len / 28)));
  let line: Pt[] = [];
  for (let k = 0, i = 1; k <= n; k++) {
    const want = (len * k) / n;
    while (i < pts.length - 1 && far[i] < want) i++;
    const t = (want - far[i - 1]) / (far[i] - far[i - 1] || 1);
    line.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t]);
  }
  for (let round = 0; round < 3; round++) {
    const was = line;
    line = was.map((p, i) => (i === 0 || i === was.length - 1 ? p : [(was[i - 1][0] + 2 * p[0] + was[i + 1][0]) / 4, (was[i - 1][1] + 2 * p[1] + was[i + 1][1]) / 4]));
  }
  if (line[line.length - 1][0] - line[0][0] < -len * 0.25) line.reverse();
  const xs = line.map((p) => p[0]);
  const ys = line.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys) - size; // 위로 글자가 설 자리
  const w = Math.max(Math.max(...xs) - x, 24);
  const h = Math.max(Math.max(...ys) + size * 0.3 - y, 24);
  return { x, y, w, h, curve: { kind: "draw", pts: line.flatMap(([px, py]) => [Math.round(((px - x) / w) * 1000), Math.round(((py - y) / h) * 1000)]) } };
}
