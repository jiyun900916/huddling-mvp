// ✏️ 손 그림 → 반듯하게 (slices S53 · decisions D83)
type Pt = [number, number];
const pairs = (p: number[]): Pt[] => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lengthOf = (p: Pt[]) => p.reduce((t, q, i) => (i ? t + dist(p[i - 1], q) : 0), 0);
const boxOf = (p: Pt[]) => {
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};

/** 처음과 끝이 이어졌나요? 이어졌으면 첫 점으로 닫은 점 목록, 아니면 null */
export function closeUp(raw: number[]): number[] | null {
  const p = pairs(raw);
  if (p.length < 6) return null;
  const len = lengthOf(p);
  const b = boxOf(p);
  if (len < 80 || Math.min(b.w, b.h) < 16) return null; // 작은 글씨 · 왔다 갔다 한 선은 그대로
  if (dist(p[0], p[p.length - 1]) > Math.min(Math.max(14, len * 0.08), 40)) return null;
  return [...raw, raw[0], raw[1]];
}

const off = (q: Pt, a: Pt, b: Pt) => {
  const len = dist(a, b);
  return len < 0.01 ? dist(q, a) : Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / len;
};
/** 꺾인 자리만 남기기 */
function corners(p: Pt[], eps: number): Pt[] {
  if (p.length < 3) return p;
  let at = 0;
  let far = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const d = off(p[i], p[0], p[p.length - 1]);
    if (d > far) [far, at] = [d, i];
  }
  return far <= eps ? [p[0], p[p.length - 1]] : [...corners(p.slice(0, at + 1), eps).slice(0, -1), ...corners(p.slice(at), eps)];
}

/** 곧은 선: 붓펜도 굵기가 고르게 촘촘히 찍어요 */
export function straight(a: Pt, b: Pt): number[] {
  const n = Math.max(2, Math.round(dist(a, b) / 12));
  return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]).flat();
}

export type Neat =
  | { kind: "line" | "curve"; pts: number[] }
  | { kind: "poly"; pts: number[] } // 꼭짓점 (끝 = 처음)
  | { kind: "rect" | "ellipse"; pts: number[]; box: { x: number; y: number; w: number; h: number } };

/** 꾹 누르고 있을 때: 닫힌 그림 = 동그라미 · 네모 · 다각형, 열린 그림 = 곧은 선 (많이 휘었으면 매끈한 곡선) */
export function neaten(raw: number[]): Neat | null {
  const p = pairs(raw);
  if (p.length < 2 || lengthOf(p) < 24) return null;
  const closed = closeUp(raw);
  if (closed) {
    const ring = pairs(closed);
    const box = boxOf(ring);
    const [cx, cy, rx, ry] = [box.x + box.w / 2, box.y + box.h / 2, box.w / 2, box.h / 2];
    const miss = ring.reduce((t, [x, y]) => t + Math.abs(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 - 1), 0) / ring.length;
    if (miss < 0.2)
      return { kind: "ellipse", box, pts: Array.from({ length: 49 }, (_, i) => [cx + rx * Math.cos((i / 24) * Math.PI), cy + ry * Math.sin((i / 24) * Math.PI)]).flat() };
    const area = Math.abs(ring.reduce((t, [x, y], i) => (i ? t + ring[i - 1][0] * y - x * ring[i - 1][1] : 0), 0)) / 2;
    if (area / (box.w * box.h) > 0.82) {
      const { x, y, w, h } = box;
      return { kind: "rect", box, pts: [x, y, x + w, y, x + w, y + h, x, y + h, x, y] };
    }
    // 가장 먼 점에서 반으로 나눠 꼭짓점을 찾아요
    const eps = Math.hypot(box.w, box.h) * 0.07;
    let far = 0;
    ring.forEach((q, i) => dist(q, ring[0]) > dist(ring[far], ring[0]) && (far = i));
    let c = [...corners(ring.slice(0, far + 1), eps).slice(0, -1), ...corners(ring.slice(far), eps)].slice(0, -1);
    // 변 가운데에서 그리기 시작했으면 시작점은 꼭짓점이 아니에요
    c = c.filter((q, i) => c.length <= 3 || off(q, c[(i + c.length - 1) % c.length], c[(i + 1) % c.length]) > eps * 0.8);
    if (c.length >= 3 && c.length <= 10) return { kind: "poly", pts: [...c, c[0]].flat() };
    return null;
  }
  const [a, b] = [p[0], p[p.length - 1]];
  const bend = Math.max(...p.map((q) => off(q, a, b)));
  if (bend <= dist(a, b) * 0.18) return { kind: "line", pts: straight(a, b) };
  let q = p;
  for (let k = 0; k < 12; k++) {
    const was = q;
    q = was.map((v, i) => (i === 0 || i === was.length - 1 ? v : [(was[i - 1][0] + 2 * v[0] + was[i + 1][0]) / 4, (was[i - 1][1] + 2 * v[1] + was[i + 1][1]) / 4]));
  }
  return { kind: "curve", pts: q.flat() };
}
