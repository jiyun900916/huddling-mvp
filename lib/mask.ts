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
  const { x, y, w, h, rotate, z, opacity, flipX, flipY, group, kind, color, size, dash, fill, fillColor, noLine, sides, ratio: inner, lean, corners, radius, loops } = shape;
  const [sx, sy] = [sign(flipX), sign(flipY)];
  const [dx, dy] = turn(pick.x + pick.w / 2 - (x + w / 2), pick.y + pick.h / 2 - (y + h / 2), -rotate);
  const ratio = pick.w / pick.h;
  const mask: PickMask = {
    shape: { kind, color, size, dash, fill, fillColor, noLine, sides, ratio: inner, lean, corners, radius, loops },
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
