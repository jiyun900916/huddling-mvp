// 📌 꽂힌 것이 따라다니기 (decisions D86 말풍선 · D90 도장)
// 자리를 "칸 가운데에서 폭 · 높이의 몇 배"로 재서, 칸을 옮기고 · 키우고 · 돌려도 같은 곳에 붙어 있어요

import type { BoardItem, StickerItem } from "./types";

type Place = Pick<BoardItem, "x" | "y" | "w" | "h" | "rotate">;

const turn = (x: number, y: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)] as const;
};

/** 보드 자리 → 칸 안 자리 (-0.5 ~ 0.5면 칸 안) */
export function toInside(x: number, y: number, it: Place): readonly [number, number] {
  const [dx, dy] = turn(x - it.x - it.w / 2, y - it.y - it.h / 2, -it.rotate);
  return [dx / (it.w || 1), dy / (it.h || 1)];
}

/** 칸 안 자리 → 보드 자리 */
export function toBoardSpot(fx: number, fy: number, it: Place): readonly [number, number] {
  const [dx, dy] = turn(fx * it.w, fy * it.h, it.rotate);
  return [it.x + it.w / 2 + dx, it.y + it.h / 2 + dy];
}

/**
 * 보드가 prev → next로 바뀔 때 도장(pin)을 찍힌 칸에 맞춰요 (D90).
 * - 칸이 움직였는데 도장은 그대로면 같이 옮기고, 칸이 앞으로 오면 도장도 앞으로
 * - 칸을 지우면 도장도 지우고, 숨기면 같이 숨겨요
 * 바뀔 게 없으면 받은 목록 그대로
 */
export function follow(prev: BoardItem[], next: BoardItem[]): BoardItem[] {
  if (!next.some((s) => s.type === "sticker" && s.pin)) return next;
  const was = new Map(prev.map((s) => [s.id, s]));
  const now = new Map(next.map((s) => [s.id, s]));
  let changed = false;
  const out = next.flatMap((s): BoardItem[] => {
    if (s.type !== "sticker" || !s.pin) return [s];
    const a = was.get(s.pin);
    const b = now.get(s.pin);
    const old = was.get(s.id);
    if (!a || !old || a === b) return [s];
    if (!b) {
      changed = true;
      return [];
    }
    const patch: Partial<StickerItem> = {};
    const still = old.x === s.x && old.y === s.y && old.rotate === s.rotate && old.w === s.w && old.h === s.h;
    if (still && (a.x !== b.x || a.y !== b.y || a.w !== b.w || a.h !== b.h || a.rotate !== b.rotate)) {
      const [fx, fy] = toInside(s.x + s.w / 2, s.y + s.h / 2, a);
      const [cx, cy] = toBoardSpot(fx, fy, b);
      patch.x = cx - s.w / 2;
      patch.y = cy - s.h / 2;
      patch.rotate = s.rotate + b.rotate - a.rotate;
    }
    if (b.z > a.z && b.z > s.z) patch.z = b.z; // 같은 높이면 나중에 놓인 도장이 위에 보여요
    if (!!a.hidden !== !!b.hidden && !!s.hidden === !!old.hidden) patch.hidden = b.hidden;
    if (!Object.keys(patch).length) return [s];
    changed = true;
    return [{ ...s, ...patch }];
  });
  return changed ? out : next;
}
