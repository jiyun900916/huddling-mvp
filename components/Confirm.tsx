"use client";
// 👑 결정권자 · 컨펌 상태 (D226)
// - 결정권자(최종 컨펌하는 사람)는 이름 옆 왕관 아이콘
// - 컨펌 상태는 아이콘 + 색 + 짧은 말: 컨펌 전(회색) · 컨펌 중(주황) · 컨펌됨(초록)
//   색과 모양은 프로젝트 상태의 "시작 전 · 피드백 대기 · 완료"와 같아요 — 앱 전체에서 같은 뜻
// - 색만으로 알리지 않아요 (접근성): 말도 함께, 좁은 곳에선 말은 화면 읽기 프로그램만
import { useEffect, useRef, useState } from "react";
import { CONFIRM_STATES, type ConfirmState } from "@/lib/types";
import { StateIcon, stateTextColor } from "./WorkState";
import { HL } from "./look";

const AS = { wait: "todo", doing: "reply", done: "done" } as const;
export const confirmName = (s: ConfirmState) => CONFIRM_STATES.find(([k]) => k === s)?.[1] ?? "컨펌 전";

/** 왕관: 결정권자 표시 (리픽 아이콘과 같은 선 굵기) */
export function DeciderIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`inline-block h-[1.15em] w-[1.15em] shrink-0 align-[-0.2em] ${className}`}>
      <path d="M4 18h16M4.5 15 3 7l5 3.5L12 5l4 5.5L21 7l-1.5 8z" />
    </svg>
  );
}

/** 이름 옆: 👑 + 상태. onPick이 있으면 눌러서 바로 바꿔요 */
export function ConfirmChip({ state = "wait", who, onPick }: { state?: ConfirmState; who: string; onPick?: (s: ConfirmState) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", off);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", off);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);
  const face = (
    <>
      <StateIcon state={AS[state]} size={12} />
      <span style={{ color: stateTextColor(AS[state]) }}>{confirmName(state)}</span>
    </>
  );
  return (
    <span ref={box} className="relative inline-flex items-center gap-1 text-xs">
      <span title="결정권자 (최종 컨펌)" className={HL.ink}>
        <DeciderIcon />
        <span className="sr-only">결정권자</span>
      </span>
      {onPick ? (
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`${who} ${confirmName(state)} — 바꾸기`}
          onClick={() => setOpen(!open)}
          className="inline-flex min-h-6 items-center gap-1 rounded-full px-1.5 font-medium hover:bg-neutral-100"
        >
          {face}
        </button>
      ) : (
        <span className="inline-flex items-center gap-1 font-medium">{face}</span>
      )}
      {open && onPick && (
        <span role="menu" aria-label="컨펌 상태" className="absolute top-full left-0 z-30 mt-1 flex w-32 flex-col rounded-xl border border-neutral-200 bg-white p-1 shadow-lg">
          {CONFIRM_STATES.map(([k, name]) => (
            <button
              key={k}
              type="button"
              role="menuitemradio"
              aria-checked={k === state}
              onClick={() => {
                onPick(k);
                setOpen(false);
              }}
              className={`flex min-h-8 items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-neutral-100 ${k === state ? "bg-neutral-100 font-medium" : ""}`}
            >
              <StateIcon state={AS[k]} size={14} />
              <span style={{ color: stateTextColor(AS[k]) }}>{name}</span>
            </button>
          ))}
        </span>
      )}
    </span>
  );
}

/** 정보 창: 컨펌 전 · 중 · 됨 세 칸 */
// off: 결정권자가 아닐 때 — 아무것도 골라 두지 않은 모양 (누르면 결정권자로 켜져요)
export function ConfirmPick({ state = "wait", off, onPick, who }: { state?: ConfirmState; off?: boolean; onPick: (s: ConfirmState) => void; who: string }) {
  return (
    <span role="radiogroup" aria-label={off ? `${who} 컨펌 상태 — 고르면 결정권자가 돼요` : `${who} 컨펌 상태`} className="inline-flex rounded-full bg-white p-0.5 ring-1 ring-inset ring-neutral-200">
      {CONFIRM_STATES.map(([k, name]) => {
        const on = !off && k === state;
        return (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onPick(k)}
            className={`inline-flex min-h-6 items-center gap-1 rounded-full px-2 text-xs ${on ? "bg-neutral-100 font-medium" : "text-neutral-600 hover:text-neutral-900"}`}
          >
            <StateIcon state={AS[k]} size={12} />
            <span style={on ? { color: stateTextColor(AS[k]) } : undefined}>{name}</span>
          </button>
        );
      })}
    </span>
  );
}
