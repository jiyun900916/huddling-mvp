"use client";
// ☑ 할 일 여러 개 고르기 (D385 · 사용자: "길게 눌러서 선택후 한번에 바꾸는것도 가능하게")
// 길게 누르거나 [여러 개 선택]을 누르면 시작해요. 고르는 동안 줄 안의 단추는 쉬고, 줄 어디를 눌러도 골라져요.
import { useEffect, useState, type MouseEvent } from "react";
import type { Row } from "@/lib/todos";
import type { DayCheck, TodoState } from "@/lib/types";
import { selectHandlers } from "./hold";
import { BTN_SUB_SM, BTN_TEXT_SM } from "./ui";
import { StateMenu } from "./WorkState";

export type TodoPicking = ReturnType<typeof useTodoPick>;

/** rows = 지금 화면에 보이는 줄 (가려진 것은 고르지 않아요) */
export function useTodoPick(rows: Row[], onState: (rows: Row[], state: TodoState) => void) {
  const [ids, setIds] = useState<string[] | null>(null);
  const on = ids !== null;
  const got = rows.filter((r) => ids?.includes(r.item.id));
  const stop = () => {
    setIds(null);
    requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-pick-start]")?.focus({ preventScroll: true }));
  };
  // Esc = 고르기만 끝내요. Delete가 고른 일정을 지우지 않게도 막아요
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      if (document.querySelector("[role=menu]") || (e.target as Element | null)?.closest?.("input, textarea, select")) return;
      if (e.key !== "Escape" && e.key !== "Delete" && e.key !== "Backspace") return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (e.key === "Escape") stop();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [on]);
  return {
    on,
    got,
    total: rows.length,
    stop,
    start: (id?: string) => setIds(id ? [id] : []),
    all: () => setIds(got.length === rows.length ? [] : rows.map((r) => r.item.id)),
    toggle: (id: string) => setIds((o) => (o?.includes(id) ? o.filter((x) => x !== id) : [...(o ?? []), id])),
    apply: (state: TodoState) => {
      onState(got, state);
      stop();
    },
  };
}

/** 줄(li)에 펴 넣어요: 길게 누르면 그 줄부터 고르기 시작 */
export function holdRow(pick: TodoPicking, id: string) {
  // 고르는 중에도 달아 둬요: 길게 누른 손을 뗄 때 오는 클릭이 방금 고른 줄을 다시 풀지 않게 막아요
  const h = selectHandlers(() => !pick.on && pick.start(id), () => {}, true);
  return { ...h, onContextMenu: (e: MouseEvent) => (e.nativeEvent as PointerEvent).pointerType === "touch" && h.onContextMenu(e) }; // 마우스 오른쪽 클릭은 브라우저 것 그대로
}
/** 고르는 동안 줄 모양 */
export const pickRow = (pick: TodoPicking, id: string) => (pick.on ? `relative rounded-lg pl-6.5 ${pick.got.some((r) => r.item.id === id) ? "bg-info" : ""}` : "relative");

/** 줄을 덮는 체크 칸 (줄의 맨 뒤에) */
export function PickMark({ pick, item }: { pick: TodoPicking; item: DayCheck }) {
  if (!pick.on) return null;
  const on = pick.got.some((r) => r.item.id === item.id);
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={`${item.text} 선택`} data-no-hold onClick={() => pick.toggle(item.id)} className="absolute inset-0 z-[1] flex cursor-pointer items-center rounded-lg pl-1 outline-none focus-visible:ring-2 focus-visible:ring-focus">
      <span aria-hidden className={`grid h-4 w-4 place-items-center rounded border ${on ? "border-selected bg-selected-strong text-on-action" : "border-control bg-surface"}`}>
        {on && (
          <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2.5 6.5 5 9l4.5-5.5" />
          </svg>
        )}
      </span>
    </button>
  );
}

/** 키보드 · 마우스로도 시작하는 단추 */
export function PickStart({ pick, className = "" }: { pick: TodoPicking; className?: string }) {
  if (pick.total < 2 && !pick.on) return null;
  return (
    <button data-pick-start type="button" aria-pressed={pick.on} onClick={() => (pick.on ? pick.stop() : pick.start())} title="할 일을 길게 눌러도 돼요" className={`rounded px-1.5 py-1 text-xs text-tertiary hover:bg-hover hover:text-secondary pointer-coarse:min-h-11 ${className}`}>
      {pick.on ? "선택 끝내기" : "여러 개 선택"}
    </button>
  );
}

/** 고르는 동안 목록 아래에 붙는 막대 (오른쪽 아래 알버튼 위로) */
export function PickBar({ pick }: { pick: TodoPicking }) {
  if (!pick.on) return null;
  const n = pick.got.length;
  return (
    <div role="group" aria-label="고른 할 일 한 번에 바꾸기" className="sticky bottom-20 z-10 mt-2 flex w-fit max-w-full flex-wrap items-center gap-1 rounded-xl bg-surface p-2 shadow-lg ring-1 ring-black/5 max-sm:bottom-24">
      <span role="status" className="px-1.5 text-sm font-semibold text-selected">{n}개 선택</span>
      <button type="button" onClick={pick.all} className={BTN_TEXT_SM}>{n === pick.total ? "모두 풀기" : "모두"}</button>
      <StateMenu state={null} label="고른 할 일 상태 바꾸기" face="상태 바꾸기" disabled={!n} onPick={pick.apply} className={BTN_SUB_SM} />
      <button type="button" onClick={pick.stop} className={BTN_TEXT_SM}>취소</button>
    </div>
  );
}
