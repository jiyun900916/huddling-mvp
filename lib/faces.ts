// ◇ 면 나누기 (decisions D165): 겹친 도형을 선을 따라 조각내요. 조각끼리 합치고, 칠하고, 따로 떼요
// 1) 모든 선을 만나는 곳에서 자르고 2) 선을 따라 돌며 면을 찾고 3) 면마다 맨 위 도형의 색을 줘요
import { splitAlpha, withAlpha } from "./color";
import { fillOf } from "./shapeFill";
import { cornersIn, flatShape, type Pt } from "./shapePath";
import type { ShapeItem, ShapeLoop } from "./types";

const NEAR = 0.2; // 이만큼 가까우면 같은 점 (보드 칸)
export const MAX_FACED = 8; // 한 번에 나눌 수 있는 도형 수

interface Edge {
  a: number;
  b: number;
  face: number; // 왼쪽에 있는 면. -1 = 바깥
  twin: number;
}
export interface Face {
  owner: ShapeItem; // 맨 위 도형: 선 모양을 물려받아요
  srcs: string[];
  fill: string | null;
  area: number;
}
export interface Plan {
  pts: Pt[];
  edges: Edge[];
  faces: Face[];
  ends: Set<Pt>; // 원래 도형에서 변이 나뉘던 점 (D166)
}
/** 두 면 사이의 선 (a < b) */
export interface Wall {
  a: number;
  b: number;
  lines: Pt[][];
}

/** 칸 안의 자리 → 보드 자리 (뒤집기 · 돌리기) */
export function toWorld(it: Pick<ShapeItem, "x" | "y" | "w" | "h" | "rotate" | "flipX" | "flipY">, [x, y]: Pt): Pt {
  const r = (it.rotate * Math.PI) / 180;
  const dx = (x - it.w / 2) * (it.flipX ? -1 : 1);
  const dy = (y - it.h / 2) * (it.flipY ? -1 : 1);
  return [it.x + it.w / 2 + dx * Math.cos(r) - dy * Math.sin(r), it.y + it.h / 2 + dx * Math.sin(r) + dy * Math.cos(r)];
}

const areaOf = (ring: Pt[]) => ring.reduce((s, p, i) => s + p[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * p[1], 0) / 2;
/** 점이 고리들 안에 있나요? (홀수 번 만나면 안, 구멍은 바깥) */
export const insideRings = (rings: Pt[][], [x, y]: Pt) => {
  let on = false;
  for (const r of rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [a, b] = [r[i], r[j]];
      if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) on = !on;
    }
  return on;
};

/** 면 안쪽의 한 점: 가로로 잘라 가장 넓은 곳의 가운데 */
function spotIn(rings: Pt[][]): Pt {
  const ys = rings.flat().map((p) => p[1]);
  const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
  let best: Pt = [0, 0];
  let wide = -1;
  for (let k = 1; k < 12; k++) {
    const y = lo + ((hi - lo) * (k + 0.137)) / 12.31;
    const xs = rings
      .flatMap((r) => r.flatMap((a, i) => {
        const b = r[(i + 1) % r.length];
        return a[1] > y !== b[1] > y ? [((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]] : [];
      }))
      .sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2)
      if (xs[i + 1] - xs[i] > wide) {
        wide = xs[i + 1] - xs[i];
        best = [(xs[i] + xs[i + 1]) / 2, y];
      }
  }
  return best;
}

/** 아래 색 위에 비치는 색을 겹친 색 */
function over(top: string, under: string | null): string {
  if (!under) return top;
  const [t, u] = [splitAlpha(top), splitAlpha(under)];
  const [ta, ua] = [t.alpha / 100, u.alpha / 100];
  const a = ta + ua * (1 - ta);
  if (ta >= 1 || a <= 0) return top;
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const mix = [0, 1, 2].map((i) => Math.round((ch(t.hex, i) * ta + ch(u.hex, i) * ua * (1 - ta)) / a).toString(16).padStart(2, "0"));
  return withAlpha(`#${mix.join("")}`, Math.round(a * 100));
}

/** 꼭짓점에서 다음 선: 온 길에서 시계 방향으로 가장 먼저 만나는 선 (면이 늘 왼쪽에 있게) */
function tracer(pts: Pt[], edges: Edge[], use: number[]) {
  const out = new Map<number, number[]>();
  const dir = (e: Edge) => Math.atan2(pts[e.b][1] - pts[e.a][1], pts[e.b][0] - pts[e.a][0]);
  for (const i of use) out.set(edges[i].a, [...(out.get(edges[i].a) ?? []), i]);
  const next = (i: number) => {
    const back = dir(edges[i]) + Math.PI;
    let best = -1;
    let least = Infinity;
    for (const j of out.get(edges[i].b) ?? []) {
      let t = (back - dir(edges[j])) % (Math.PI * 2);
      if (t <= 1e-9) t += Math.PI * 2;
      if (t < least) [least, best] = [t, j];
    }
    return best;
  };
  const seen = new Set<number>();
  const rings: number[][] = [];
  for (const s of use) {
    if (seen.has(s)) continue;
    const ring: number[] = [];
    for (let i = s; i >= 0 && !seen.has(i); i = next(i)) {
      seen.add(i);
      ring.push(i);
    }
    rings.push(ring);
  }
  return rings;
}

/** 겹친 도형 → 면들 */
export function planFaces(shapes: ShapeItem[]): Plan {
  const list = [...shapes].sort((a, b) => a.z - b.z);
  const outlines = list.map((s) => flatShape(s, s.w, s.h).map((r) => r.map((p) => toWorld(s, p))));
  // 1) 선분을 만나는 곳마다 잘라요
  const segs = outlines.flatMap((rings, o) => rings.flatMap((r) => r.map((p, i) => ({ p, q: r[(i + 1) % r.length], o, cut: [] as number[] }))));
  const along = (s: (typeof segs)[number], [x, y]: Pt) => {
    const [dx, dy] = [s.q[0] - s.p[0], s.q[1] - s.p[1]];
    const t = ((x - s.p[0]) * dx + (y - s.p[1]) * dy) / (dx * dx + dy * dy || 1);
    return t > 0 && t < 1 && Math.hypot(s.p[0] + dx * t - x, s.p[1] + dy * t - y) < NEAR ? t : null;
  };
  for (let i = 0; i < segs.length; i++)
    for (let j = i + 1; j < segs.length; j++) {
      const [s, u] = [segs[i], segs[j]];
      if (s.o === u.o) continue;
      if (Math.max(s.p[0], s.q[0]) < Math.min(u.p[0], u.q[0]) - NEAR || Math.max(u.p[0], u.q[0]) < Math.min(s.p[0], s.q[0]) - NEAR) continue;
      if (Math.max(s.p[1], s.q[1]) < Math.min(u.p[1], u.q[1]) - NEAR || Math.max(u.p[1], u.q[1]) < Math.min(s.p[1], s.q[1]) - NEAR) continue;
      for (const [on, by] of [[s, u], [u, s]] as const)
        for (const e of [by.p, by.q]) {
          const t = along(on, e);
          if (t !== null) on.cut.push(t);
        }
      const [ax, ay, bx, by] = [s.q[0] - s.p[0], s.q[1] - s.p[1], u.q[0] - u.p[0], u.q[1] - u.p[1]];
      const d = ax * by - ay * bx;
      if (Math.abs(d) < 1e-9) continue;
      const [cx, cy] = [u.p[0] - s.p[0], u.p[1] - s.p[1]];
      const t = (cx * by - cy * bx) / d;
      const k = (cx * ay - cy * ax) / d;
      if (t >= 0 && t <= 1 && k >= 0 && k <= 1) {
        s.cut.push(t);
        u.cut.push(k);
      }
    }
  // 가까운 점은 하나로
  const pts: Pt[] = [];
  const cells = new Map<string, number[]>();
  const pointAt = (p: Pt): number => {
    const [gx, gy] = [Math.floor(p[0] / NEAR), Math.floor(p[1] / NEAR)];
    for (let x = gx - 1; x <= gx + 1; x++) for (let y = gy - 1; y <= gy + 1; y++) for (const i of cells.get(`${x},${y}`) ?? []) if (Math.hypot(pts[i][0] - p[0], pts[i][1] - p[1]) < NEAR) return i;
    const key = `${gx},${gy}`;
    cells.set(key, [...(cells.get(key) ?? []), pts.length]);
    return pts.push(p) - 1;
  };
  const edges: Edge[] = [];
  const have = new Set<string>();
  for (const s of segs) {
    const stops = [0, ...s.cut.sort((a, b) => a - b), 1].map((t) => pointAt([s.p[0] + (s.q[0] - s.p[0]) * t, s.p[1] + (s.q[1] - s.p[1]) * t]));
    for (let i = 0; i + 1 < stops.length; i++) {
      const [a, b] = [stops[i], stops[i + 1]];
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (a === b || have.has(key)) continue;
      have.add(key);
      const at = edges.length;
      edges.push({ a, b, face: -1, twin: at + 1 }, { a: b, b: a, face: -1, twin: at });
    }
  }
  const ends = new Set(list.flatMap((s) => cornersIn(s, s.w, s.h).map((p) => pts[pointAt(toWorld(s, p))])));
  // 2) 한 덩어리로 이어진 선끼리 (따로 떨어져 안에 든 도형은 구멍이 돼요)
  const lump = pts.map((_, i) => i);
  const root = (i: number): number => (lump[i] === i ? i : (lump[i] = root(lump[i])));
  for (const e of edges) lump[root(e.a)] = root(e.b);
  const rings = tracer(pts, edges, edges.map((_, i) => i)).map((ids) => {
    const ring = ids.map((i) => pts[edges[i].a]);
    return { ids, ring, area: areaOf(ring), lump: root(edges[ids[0]].a), holes: [] as Pt[][] };
  });
  const solid = rings.filter((r) => r.area > 1e-6);
  for (const r of rings) {
    if (r.area > 1e-6) continue;
    const home = solid.filter((s) => s.lump !== r.lump && insideRings([s.ring], r.ring[0])).sort((a, b) => a.area - b.area)[0];
    if (!home) continue;
    home.holes.push(r.ring);
    r.ids.forEach((i) => (edges[i].face = solid.indexOf(home)));
  }
  solid.forEach((r, f) => r.ids.forEach((i) => (edges[i].face = f)));
  // 3) 어느 도형에 들어 있는 면인가요?
  const raw = solid.map((r): Face | null => {
    const at = spotIn([r.ring, ...r.holes]);
    const inside = list.filter((_, i) => insideRings(outlines[i], at));
    if (!inside.length) return null; // 도형들 사이의 빈 곳
    return {
      owner: inside[inside.length - 1],
      srcs: inside.map((s) => s.id),
      fill: inside.reduce<string | null>((under, s) => ((c) => (c ? over(c, under) : under))(fillOf(s)), null),
      area: r.area + r.holes.reduce((s, h) => s + areaOf(h), 0),
    };
  });
  // 실처럼 가는 면은 가장 길게 닿은 이웃에 붙여요
  const go = raw.map((f, i) => {
    const mine = edges.filter((e) => e.face === i);
    const len = (e: Edge) => Math.hypot(pts[e.a][0] - pts[e.b][0], pts[e.a][1] - pts[e.b][1]);
    if (solid[i].area > Math.max(2, mine.reduce((s, e) => s + len(e), 0) * 0.25)) return f ? i : -1;
    const by = new Map<number, number>();
    for (const e of mine) by.set(edges[e.twin].face, (by.get(edges[e.twin].face) ?? 0) + len(e));
    return [...by].sort((a, b) => b[1] - a[1])[0]?.[0] ?? -1;
  });
  const end = (i: number, left = 9): number => (i < 0 || go[i] === i || !left ? (i >= 0 && go[i] === i ? i : -1) : end(go[i], left - 1));
  const keep = raw.flatMap((f, i) => (f && go[i] === i ? [i] : []));
  return { pts, edges: edges.map((e) => ({ ...e, face: keep.indexOf(end(e.face)) })), faces: keep.map((i) => raw[i]!), ends };
}

/** 점을 이은 것에서 같은 자리 · 곧은 길 위의 점을 빼요 */
function tidyLine(line: Pt[], open: boolean): Pt[] {
  const far = line.filter((p, i) => i === 0 || Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) > 1e-6);
  return far.filter((p, i) => {
    if (open && (i === 0 || i === far.length - 1)) return true;
    const a = far[(i + far.length - 1) % far.length];
    const b = far[(i + 1) % far.length];
    const cross = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]);
    const dot = (p[0] - a[0]) * (b[0] - p[0]) + (p[1] - a[1]) * (b[1] - p[1]);
    return dot <= 0 || Math.abs(cross) / dot > 0.004;
  });
}

/** 합친 뒤의 테두리 (구멍이 있으면 여러 줄). of[면] = 묶음 번호 */
export function outlineOf(plan: Plan, of: number[], g: number): Pt[][] {
  const team = (f: number) => (f < 0 ? -1 : of[f]);
  const use = plan.edges.flatMap((e, i) => (team(e.face) === g && team(plan.edges[e.twin].face) !== g ? [i] : []));
  return tracer(plan.pts, plan.edges, use)
    .map((ids) => tidyLine(ids.map((i) => plan.pts[plan.edges[i].a]), false))
    .filter((r) => r.length > 2);
}

/** 지울 수 있는 선: 두 묶음 사이 */
export function wallsOf(plan: Plan, of: number[]): Wall[] {
  const by = new Map<string, Edge[]>();
  for (const e of plan.edges) {
    const t = plan.edges[e.twin].face;
    if (e.face < 0 || t < 0 || of[e.face] >= of[t]) continue;
    const key = `${of[e.face]}-${of[t]}`;
    by.set(key, [...(by.get(key) ?? []), e]);
  }
  return [...by].map(([key, list]) => {
    const [a, b] = key.split("-").map(Number);
    const from = new Map(list.map((e) => [e.a, e]));
    const ends = new Set(list.map((e) => e.b));
    const lines: Pt[][] = [];
    const left = new Set(list);
    for (const s of [...list.filter((e) => !ends.has(e.a)), ...list]) {
      if (!left.has(s)) continue;
      const line = [plan.pts[s.a]];
      for (let e: Edge | undefined = s; e && left.has(e); e = from.get(e.b)) {
        left.delete(e);
        line.push(plan.pts[e.b]);
      }
      lines.push(line);
    }
    return { a, b, lines };
  });
}

const r5 = (v: number) => Math.round(v * 1e5) / 1e5;
const BEND = Math.cos((25 * Math.PI) / 180); // 두 도형이 만나 이만큼 꺾인 곳도 변이 나뉘어요
const endsOf = (r: Pt[], ends: Set<Pt>) =>
  r.flatMap((p, i) => {
    const [a, b] = [r[(i + r.length - 1) % r.length], r[(i + 1) % r.length]];
    const [u, v] = [[p[0] - a[0], p[1] - a[1]], [b[0] - p[0], b[1] - p[1]]];
    return ends.has(p) || u[0] * v[0] + u[1] * v[1] < BEND * Math.hypot(...u) * Math.hypot(...v) ? [i] : [];
  });
/** 보드 자리의 테두리 → 도형 조각. 칸은 정수라 옮겨도 이웃과 안 어긋나요 */
export function pieceOf(rings: Pt[][], style: ShapeItem, fill: string | null, id: string, z: number, ends: Set<Pt>): ShapeItem {
  const xs = rings.flat().map((p) => p[0]);
  const ys = rings.flat().map((p) => p[1]);
  const [x, y] = [Math.floor(Math.min(...xs)), Math.floor(Math.min(...ys))];
  const [w, h] = [Math.max(Math.ceil(Math.max(...xs)) - x, 1), Math.max(Math.ceil(Math.max(...ys)) - y, 1)];
  const loops: ShapeLoop[] = rings.map((r) => ({ p: r.flatMap(([px, py]) => [r5((px - x) / w), r5((py - y) / h)]), ends: endsOf(r, ends) }));
  const { color, size, dash, noLine, opacity } = style;
  return { id, type: "shape", kind: "free", loops, color, size, dash, noLine, opacity, fillColor: fill ?? undefined, x, y, w, h, rotate: 0, z };
}
