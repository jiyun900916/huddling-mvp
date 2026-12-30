// ◇ 클리핑 마스크 (decisions D161): 사진을 도형 모양대로 잘라 보여요. 원본은 그대로예요
// 자리 = 도형 칸의 가운데에서 잰 값이라, 도형을 키우거나 돌리면 사진도 같이 따라가요
import type { PickItem, PickMask, ShapeItem } from "./types";

type Spot = Pick<PickMask, "dx" | "dy" | "k" | "ratio">;
const R = Math.PI / 180;
const turn = (x: number, y: number, deg: number): [number, number] => [x * Math.cos(deg * R) - y * Math.sin(deg * R), x * Math.sin(deg * R) + y * Math.cos(deg * R)];
const r2 = (v: number) => Math.round(v * 100) / 100;
const norm = (deg: number) => r2((((deg + 180) % 360) + 360) % 360 - 180);
const sign = (flip?: boolean) => (flip ? -1 : 1);

export const ZOOM = { min: 0.2, max: 4 };
/** 사진의 크기: k = 1이면 도형 칸을 꼭 채워요 */
export const photoSize = (m: Spot, w: number, h: number) => {
  const pw = Math.max(w, h * m.ratio) * m.k;
  return { w: pw, h: pw / m.ratio };
};

/** 사진 + 도형 → 마스크. 보이던 자리 그대로 */
export function makeMask(pick: PickItem, shape: ShapeItem): PickItem {
  const { x, y, w, h, rotate, z, opacity, flipX, flipY, group, kind, color, size, dash, fill, fillColor, gradient, imageFill, noLine, sides, ratio: inner, lean, corners, radius, loops } = shape;
  const [sx, sy] = [sign(flipX), sign(flipY)];
  const [dx, dy] = turn(pick.x + pick.w / 2 - (x + w / 2), pick.y + pick.h / 2 - (y + h / 2), -rotate);
  const ratio = pick.w / pick.h;
  const mask: PickMask = {
    shape: { kind, color, size, dash, fill, fillColor, gradient, imageFill, noLine, sides, ratio: inner, lean, corners, radius, loops },
    dx: (dx * sx) / w,
    dy: (dy * sy) / h,
    k: pick.w / Math.max(w, h * ratio),
    ratio,
    rotate: norm((pick.rotate - rotate) * sx * sy) || undefined,
    flipX: !!pick.flipX !== !!flipX || undefined,
    flipY: !!pick.flipY !== !!flipY || undefined,
    opacity: pick.opacity,
  };
  return { ...pick, x, y, w, h, rotate, opacity, flipX, flipY, z: Math.max(z, pick.z), group: pick.group === group ? group : undefined, mark: undefined, mask };
}

/** 🖼 무드보드가 맞춰 놓은 틀인가요? (둥근 네모 · 선 없음 · 사진을 옮기지 않음). 내가 도형으로 자른 것은 아니에요 (D397) */
export const isMoodMask = (m?: PickMask) => !!m && m.shape.kind === "rect" && !!m.shape.noLine && !m.shape.size && m.shape.color === "#000000" && m.k === 1 && !m.dx && !m.dy;
/** 무드보드에서 풀기: 틀만 벗기고 자리는 그대로 */
export const outOfMood = (it: PickItem): PickItem => ({ ...it, mask: undefined, opacity: it.mask?.opacity ?? it.opacity });

/** 마스크 → 사진 + 도형 */
export function unMask(it: PickItem, shapeId: string, z: number): [PickItem, ShapeItem] | null {
  const m = it.mask;
  if (!m) return null;
  const [sx, sy] = [sign(it.flipX), sign(it.flipY)];
  const p = photoSize(m, it.w, it.h);
  const [dx, dy] = turn(m.dx * it.w * sx, m.dy * it.h * sy, it.rotate);
  const cx = it.x + it.w / 2 + dx;
  const cy = it.y + it.h / 2 + dy;
  return [
    {
      ...it,
      mask: undefined,
      x: Math.round(cx - p.w / 2),
      y: Math.round(cy - p.h / 2),
      w: Math.round(p.w),
      h: Math.round(p.h),
      rotate: norm(it.rotate + (m.rotate ?? 0) * sx * sy),
      flipX: !!it.flipX !== !!m.flipX || undefined,
      flipY: !!it.flipY !== !!m.flipY || undefined,
      opacity: m.opacity,
    },
    { ...m.shape, id: shapeId, type: "shape", x: it.x, y: it.y, w: it.w, h: it.h, rotate: it.rotate, flipX: it.flipX, flipY: it.flipY, opacity: it.opacity, z, group: it.group },
  ];
}

/** 화면에서 끈 만큼 → 사진 자리 (돌리기 · 뒤집기를 되돌려서) */
export function movePhoto(it: PickItem, m: PickMask, sx: number, sy: number): PickMask {
  const [x, y] = turn(sx, sy, -it.rotate);
  const lim = (v: number) => Math.min(Math.max(v, -3), 3); // 너무 멀리 가면 못 찾아요
  return { ...m, dx: lim(m.dx + (x * sign(it.flipX)) / it.w), dy: lim(m.dy + (y * sign(it.flipY)) / it.h) };
}

/**
 * 흐린 원본의 모서리를 끌어 사진 크기 바꾸기 (피그마 자르기처럼)
 * - 사진 비율은 늘 그대로, 반대쪽 모서리가 제자리에 있어요
 * - center = true(Alt)면 가운데를 기준으로 커지고 작아져요
 * corner: 끄는 모서리 (-1 왼쪽/위, 1 오른쪽/아래), sx · sy: 화면에서 끈 만큼(보드 단위)
 */
export function scalePhoto(it: PickItem, m: PickMask, corner: [number, number], sx: number, sy: number, center: boolean): PickMask {
  const [lx, ly] = turn(sx, sy, -it.rotate);
  const [x, y] = [lx * sign(it.flipX), ly * sign(it.flipY)];
  const { w, h } = it;
  const p = photoSize(m, w, h);
  const c = { x: w / 2 + m.dx * w, y: h / 2 + m.dy * h };
  const [cx, cy] = corner;
  const pin = center ? c : { x: c.x - (cx * p.w) / 2, y: c.y - (cy * p.h) / 2 }; // 움직이지 않는 자리
  const tip = { x: c.x + (cx * p.w) / 2 + x, y: c.y + (cy * p.h) / 2 + y }; // 끌고 있는 모서리
  const half = center ? 2 : 1;
  // 가로 · 세로로 끈 것 중 더 큰 쪽을 따라요 (비율은 그대로)
  const nw = Math.max(cx * (tip.x - pin.x) * half, cy * (tip.y - pin.y) * half * m.ratio, 8);
  const base = Math.max(w, h * m.ratio);
  const k = Math.min(Math.max(nw / base, ZOOM.min), ZOOM.max);
  const q = photoSize({ ...m, k }, w, h);
  const nc = center ? c : { x: pin.x + (cx * q.w) / 2, y: pin.y + (cy * q.h) / 2 };
  const lim = (v: number) => Math.min(Math.max(v, -3), 3);
  return { ...m, k: Math.round(k * 1000) / 1000, dx: lim((nc.x - w / 2) / w), dy: lim((nc.y - h / 2) / h) };
}

/** 마스크한 사진을 도형처럼 보기 (막대가 도형과 같은 칸을 써요) */
export const asShape = (it: PickItem): ShapeItem | null =>
  it.mask ? { ...it.mask.shape, id: it.id, type: "shape", x: it.x, y: it.y, w: it.w, h: it.h, rotate: it.rotate, z: it.z, opacity: it.opacity, flipX: it.flipX, flipY: it.flipY, group: it.group } : null;

const BOX_KEYS = new Set(["x", "y", "w", "h", "rotate", "z", "opacity", "flipX", "flipY", "hidden", "group"]);
/** 도형에게 줄 값을 마스크한 사진에: 자리 · 크기는 칸에, 모양 · 색은 도형에 */
export function patchMask(it: PickItem, patch: object): PickItem {
  const all = Object.entries(patch);
  return {
    ...it,
    ...Object.fromEntries(all.filter(([k]) => BOX_KEYS.has(k))),
    mask: it.mask && { ...it.mask, shape: { ...it.mask.shape, ...Object.fromEntries(all.filter(([k]) => !BOX_KEYS.has(k))) } },
  };
}
