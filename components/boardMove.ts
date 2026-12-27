"use client";
// 🗂 보드 사이로 옮기기 (2026-12-27 사용자): Ctrl+C · Ctrl+X · Ctrl+V · 보드로 보내기, 그리고 Ctrl+Z로 양쪽 보드를 함께 되돌리기
import { useSyncExternalStore } from "react";
import { applyPatch, patchOf, type Patch } from "@/lib/boards";
import { editBoard, putBackBoard, removeBoard } from "@/lib/store";
import type { BoardItem, MoreBoard } from "@/lib/types";

// ---------- 복사해 둔 것 ----------
export type Clip = { id: string; drawerId: string; from: string; items: BoardItem[]; cut: boolean };
let clip: Clip | null = null;
const ears = new Set<() => void>();
export const getClip = () => clip;
export function setClip(next: Clip | null) {
  clip = next;
  ears.forEach((f) => f());
}
const listen = (f: () => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};
export const useClip = () => useSyncExternalStore(listen, getClip, () => null);
/** 시스템 복사 칸에 같이 적는 표시: 붙여 넣을 때 마지막으로 복사한 게 보드 것인지 알아봐요 */
export const CLIP_TYPE = "application/x-repick-board";

// ---------- 두 보드에 걸친 되돌리기 ----------
/** 한 번 옮긴 일에서 상대 보드 쪽: back = 되돌릴 때 · again = 다시 할 때 */
export type Side = { drawerId: string; key: string; back: Patch; again: Patch; made?: boolean; gone?: { board: MoreBoard; at: number } | null };
/** 기록에 넣은 이전 모습(배열)에 상대 보드 쪽 일을 달아 둬요 */
export const sides = new WeakMap<BoardItem[], Side>();

type Memory = { past: BoardItem[][]; future: BoardItem[][]; last: BoardItem[] };
/** 보드마다 되돌리기 기록: 탭을 오가도 남아요 (새로고침하면 비워져요) */
export const memory = new Map<string, Memory>();

/** 탭을 바꿔도 이어지는 것: 편집 중이었나 · 지금 화면의 칸 */
export const desks = new Map<string, { edit: boolean; items: BoardItem[] }>();

const BOARDS = "repick:boards";
export const boardsChanged = () => window.dispatchEvent(new Event(BOARDS));
export const onBoardsChange = (f: () => void) => {
  window.addEventListener(BOARDS, f);
  return () => window.removeEventListener(BOARDS, f);
};

/** 상대 보드를 되돌려요 / 다시 해요. 넣을 보드가 없어져서 못 하면 false (그러면 이쪽도 그대로 둬요 — 잃지 않게) */
export async function applySide(s: Side, way: "back" | "again", here?: { key: string; before: BoardItem[]; after: BoardItem[] }): Promise<boolean> {
  if (way === "again" && s.gone) {
    if (!(await putBackBoard(s.drawerId, s.gone))) return false;
    s.gone = null;
  }
  const patch = s[way];
  const r = await editBoard(s.key, (items) => applyPatch(items, patch));
  if (!r && patch.put.length) return false;
  if (way === "back" && s.made && r && !r.after.length) s.gone = await removeBoard(s.key);
  memory.delete(s.key);
  if (way === "again" && r && here) linkSides(s.drawerId, here, { key: s.key, ...r }, s.made); // 다시 한 일도 양쪽에서 되돌릴 수 있게
  boardsChanged();
  return true;
}

/** 안 열린 보드가 바뀐 것을 양쪽 기록에. here = 이쪽 보드의 앞뒤, there = 상대 보드의 앞뒤 */
export function linkSides(drawerId: string, here: { key: string; before: BoardItem[]; after: BoardItem[] }, there: { key: string; before: BoardItem[]; after: BoardItem[] }, made = false) {
  sides.set(here.before, { drawerId, key: there.key, back: patchOf(there.after, there.before), again: patchOf(there.before, there.after), made });
  if (made) return;
  const m = memory.get(there.key);
  sides.set(there.before, { drawerId, key: here.key, back: patchOf(here.after, here.before), again: patchOf(here.before, here.after) });
  memory.set(there.key, { past: [...(m?.past ?? []), there.before].slice(-50), future: [], last: there.after });
}
