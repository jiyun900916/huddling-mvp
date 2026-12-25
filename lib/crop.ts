// ✂️ 사진 자르기 (2026-12-25 사용자: "딱 잘라서 없어지는 게 아니라 원본은 있되 보이는 부분이 크랍 상자 안에 있는 부분")
// - 원본은 그대로. 사진 칸(item x · y · w · h)이 크롭 상자예요
// - crop = 원본에서 보이는 범위 (원본 너비 · 높이를 1로 본 비율). 없으면 가운데를 칸 비율대로 꽉 채워요(지금까지와 같아요)
// - 칸 비율과 crop 비율이 조금 달라도 찌그러지지 않게, 칸을 덮도록(cover) 맞춰요
// - 클리핑 마스크(도형 + 사진, D161)와는 따로예요
import type { PickCrop } from "./types";

export type Rect = { x: number; y: number; w: number; h: number };

const FULL = 0.999;
/** 원본을 다 보여 주면 자르지 않은 것 */
export const isFull = (c?: PickCrop) => !c || (c.w >= FULL && c.h >= FULL);

/** 자르지 않은 사진이 칸 비율(aspect = w/h)로 보일 때의 범위: 가운데를 꽉 채워요. ratio = 원본 가로 ÷ 세로 */
export function centerCrop(ratio: number, aspect: number): PickCrop {
  if (aspect >= ratio) {
    const h = ratio / aspect;
    return { x: 0, y: (1 - h) / 2, w: 1, h };
  }
  const w = aspect / ratio;
  return { x: (1 - w) / 2, y: 0, w, h: 1 };
}

/** 칸 안에서 원본 사진을 놓는 자리 (칸 너비 · 높이에 대한 %) */
export function cropStyle(c: PickCrop, ratio: number, aspect: number) {
  const imgW = Math.max(1 / c.w, ratio / (aspect * c.h)); // 칸 너비의 몇 배
  const imgH = (imgW * aspect) / ratio; // 칸 높이의 몇 배
  return {
    width: `${imgW * 100}%`,
    height: `${imgH * 100}%`,
    left: `${(0.5 - (c.x + c.w / 2) * imgW) * 100}%`,
    top: `${(0.5 - (c.y + c.h / 2) * imgH) * 100}%`,
  };
}

/** 보드 위에서 원본 사진 전체가 차지하는 자리 (자르기 화면의 흐린 사진) */
export function imageRect(box: Rect, c: PickCrop, ratio: number): Rect {
  const aspect = box.w / box.h;
  const imgW = Math.max(1 / c.w, ratio / (aspect * c.h)) * box.w;
  const imgH = imgW / ratio;
  return { x: box.x + box.w / 2 - (c.x + c.w / 2) * imgW, y: box.y + box.h / 2 - (c.y + c.h / 2) * imgH, w: imgW, h: imgH };
}

/** 크롭 상자(box)가 원본 자리(img)의 어디인지 */
export function cropOf(img: Rect, box: Rect): PickCrop | undefined {
  const c = { x: (box.x - img.x) / img.w, y: (box.y - img.y) / img.h, w: box.w / img.w, h: box.h / img.h };
  return isFull(c) ? undefined : c;
}

export const MIN_BOX = 16; // 크롭 상자 가장 작은 변 (보드 칸)

/** 모서리 · 변 끌기: edge = [-1 | 0 | 1, -1 | 0 | 1] (왼쪽/위 · 그대로 · 오른쪽/아래). 원본 바깥으로는 못 나가요 */
export function dragEdge(box: Rect, img: Rect, edge: [number, number], dx: number, dy: number, keep?: number): Rect {
  let { x, y, w, h } = box;
  const r = x + w;
  const b = y + h;
  if (edge[0] < 0) x = Math.min(r - MIN_BOX, Math.max(img.x, x + dx));
  if (edge[0] > 0) w = Math.max(MIN_BOX, Math.min(img.x + img.w - x, w + dx));
  if (edge[0] < 0) w = r - x;
  if (edge[1] < 0) y = Math.min(b - MIN_BOX, Math.max(img.y, y + dy));
  if (edge[1] > 0) h = Math.max(MIN_BOX, Math.min(img.y + img.h - y, h + dy));
  if (edge[1] < 0) h = b - y;
  // Shift: 처음 비율 그대로 (모서리에서만)
  if (keep && edge[0] && edge[1]) {
    if (w / h > keep) w = h * keep;
    else h = w / keep;
    if (edge[0] < 0) x = r - w;
    if (edge[1] < 0) y = b - h;
  }
  return { x, y, w, h };
}

/** 상자 안을 끌면 사진이 움직여요 (상자는 그대로, 원본이 상자를 늘 덮게) */
export function dragImage(img: Rect, box: Rect, dx: number, dy: number): Rect {
  return {
    ...img,
    x: Math.min(box.x, Math.max(box.x + box.w - img.w, img.x + dx)),
    y: Math.min(box.y, Math.max(box.y + box.h - img.h, img.y + dy)),
  };
}
