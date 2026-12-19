"use client";

// 진행 상태 한 벌 (D157): 프로젝트와 할 일이 같은 이름 · 아이콘 · 색을 써요. 모양과 색은 사용자 아이콘 표
// - 이름과 차례는 lib/types.ts의 WORK_STATES, 여기는 그리기와 고르는 목록만

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { WORK_STATES, type WorkState } from "@/lib/types";

type Shown = WorkState | "none" | "urgent"; // none = 상태 없음 · urgent = 우선순위 긴급
/** 흰 바탕 색 · 검은 바탕 색 · 동그란 칸 색. 뜻이 같은 상태끼리 같은 색 (사용자 수정안) · 단, 하는 중 4개는 각각 다른 색 */
type Tone = [string, string, string];
const GRAY: Tone = ["#738093", "#ADB7C6", "bg-neutral-100 text-[#566172]"]; // 준비 · 멈춤
const AMBER: Tone = ["#AB650C", "#EDB65F", "bg-[#fbf2e3] text-[#84500b]"]; // 기다리는 중
const LOOK: Record<Shown, Tone> = {
  none: [GRAY[0], GRAY[1], "border border-dashed border-neutral-300 text-[#566172] hover:border-neutral-500"],
  todo: GRAY,
  // 하는 중 4개는 가장 자주 써서 하나씩 다른 색 (사용자 요청 2026-12-17). 회색 · 주황 · 초록 · 빨강과 겹치지 않게
  doing: ["#2563EB", "#7FA8FF", "bg-[#e8effd] text-[#1d4fbf]"], // 진행 중: 파랑
  fixing: ["#9333EA", "#C79BFF", "bg-[#f4ebfd] text-[#7425bd]"], // 수정 중: 보라
  wrap: ["#0A85A0", "#4FD3EC", "bg-[#e3f5f9] text-[#076a80]"], // 마무리 중: 하늘청록
  review: ["#D6286F", "#FF86B6", "bg-[#fdebf2] text-[#b01c5a]"], // 검토 중: 분홍
  reply: AMBER,
  fix: ["#E2401B", "#FF8A66", "bg-[#fdece7] text-[#b53214]"], // 수정 필요: 빨강에 가까운 주황 (사용자 요청)
  hold: AMBER,
  done: ["#078467", "#50CBA5", "bg-[#e6f5f0] text-[#066650]"],
  part: GRAY,
  closed: GRAY,
  urgent: ["#D2374B", "#FF7C89", "bg-[#fdecee] text-[#b02a3c]"],
};
export const stateName = (s: WorkState) => WORK_STATES.find(([k]) => k === s)?.[1] ?? "";
export const stateColor = (s: Shown) => (LOOK[s] ?? LOOK.todo)[0];
/** 상태 글씨 색: 아이콘과 같은 색 (검은 바탕이면 밝은 색) */
export const stateTextColor = (s: Shown, dark?: boolean) => (LOOK[s] ?? LOOK.todo)[dark ? 1 : 0];
export const statePill = (s: Shown) => (LOOK[s] ?? LOOK.todo)[2];

const O = "M8 1.2a6.8 6.8 0 1 0 0 13.6A6.8 6.8 0 0 0 8 1.2z";
const THREE = "M2.8 1.5h2.4a1.3 1.3 0 0 1 1.3 1.3v2.4a1.3 1.3 0 0 1-1.3 1.3H2.8a1.3 1.3 0 0 1-1.3-1.3V2.8a1.3 1.3 0 0 1 1.3-1.3zM2.8 9.5h2.4a1.3 1.3 0 0 1 1.3 1.3v2.4a1.3 1.3 0 0 1-1.3 1.3H2.8a1.3 1.3 0 0 1-1.3-1.3v-2.4a1.3 1.3 0 0 1 1.3-1.3zM10.8 9.5h2.4a1.3 1.3 0 0 1 1.3 1.3v2.4a1.3 1.3 0 0 1-1.3 1.3h-2.4a1.3 1.3 0 0 1-1.3-1.3v-2.4a1.3 1.3 0 0 1 1.3-1.3z";
const LINES: Partial<Record<Shown, string>> = {
  none: `${O}M3.2 12.8 12.8 3.2`,
  doing: "M1.3 14.7 2.2 10.4 10.5 2.1A2.4 2.4 0 0 1 13.9 5.5L5.6 13.8ZM2.2 10.4l3.4 3.4M9.1 3.5l3.4 3.4",
  hold: `${O}M4.8 8h6.4`,
  review: "M6.8 1.4a5.4 5.4 0 1 0 0 10.8 5.4 5.4 0 0 0 0-10.8zM10.7 10.7l3.9 3.9",
  reply: "M3.4 2h9.2a1.9 1.9 0 0 1 1.9 1.9v5.9a1.9 1.9 0 0 1-1.9 1.9H7.2l-3 2.7v-2.7h-.8a1.9 1.9 0 0 1-1.9-1.9V3.9A1.9 1.9 0 0 1 3.4 2zM5.1 6.9h.01M8 6.9h.01M10.9 6.9h.01",
  fix: "M8 1.8 15 14.2H1zM8 6.3v3.5M8 12v.01",
  fixing: "M8 2.3H3.6A1.6 1.6 0 0 0 2 3.9v8.5A1.6 1.6 0 0 0 3.6 14h8.5a1.6 1.6 0 0 0 1.6-1.6V8M12.5 1.5l2 2-6 6-2.6.6.6-2.6z",
  wrap: THREE,
  part: THREE,
  done: `${O}M4.8 8.2l2.1 2.1L11.2 5.8`,
  closed: O,
  urgent: `${O}M8 4.4v4.3M8 11.4v.01`,
};
/** 시작 전: 점 열여섯 개를 둥글게. 위 · 오른쪽 · 아래 · 왼쪽 점만 길쭉해요 */
const RING = Array.from({ length: 16 }, (_, i) => [8 + 6.5 * Math.sin((i * Math.PI) / 8), 8 - 6.5 * Math.cos((i * Math.PI) / 8)].map((v) => Math.round(v * 100) / 100));

/** 상태 아이콘 하나. 검은 바탕 위에서는 dark */
export function StateIcon({ state, size = 14, dark, className = "" }: { state: Shown; size?: number; dark?: boolean; className?: string }) {
  const c = (LOOK[state] ?? LOOK.todo)[dark ? 1 : 0];
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke={c} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden data-state-icon={state} className={`shrink-0 ${className}`}>
      {LINES[state] ? <path d={LINES[state]} /> : RING.map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx={i % 8 === 4 ? 1.3 : 0.7} ry={i % 8 === 0 ? 1.3 : 0.7} fill={c} stroke="none" />)}
      {state === "wrap" && <path d="M12 .9c.3 2 1.1 2.8 3.1 3.1-2 .3-2.8 1.1-3.1 3.1-.3-2-1.1-2.8-3.1-3.1 2-.3 2.8-1.1 3.1-3.1z" fill={c} stroke="none" />}
      {state === "closed" && <circle cx="8" cy="8" r="3.2" fill={c} stroke="none" />}
    </svg>
  );
}

/** 고르는 목록의 묶음. 이름만으로 헷갈리는 둘은 한 줄 설명 */
/** 상태 묶음 (보드 · 프로젝트 상태 고르기와 홈 [상태] 거르기가 같은 목록을 써요) */
export const GROUPS: [string, WorkState[]][] = [
  ["준비", ["todo"]],
  ["하는 중", ["doing", "fixing", "wrap", "review"]],
  ["기다리는 중", ["reply", "fix", "hold"]],
  ["끝", ["done", "part", "closed"]],
];
const MORE: Partial<Record<WorkState, string>> = { part: "나중에 이어서", closed: "여기서 끝" };

/** 상태 고르기: 누르면 아이콘이 있는 목록이 열려요. onNone이 있으면 "상태 없음"도 (프로젝트만) */
export function StateMenu({ state, label, className = "", children, onPick, onNone }: { state: WorkState | null; label: string; className?: string; children?: ReactNode; onPick: (s: WorkState) => void; onNone?: () => void }) {
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // 열리면 화면 안에 다 들어오게 자리를 잡고, 지금 상태에 초점을 둬요
  useEffect(() => {
    if (!at) return;
    const list = listRef.current;
    const box = btnRef.current?.getBoundingClientRect();
    if (!list || !box) return;
    const h = list.offsetHeight;
    list.style.left = `${Math.max(8, Math.min(box.left, document.documentElement.clientWidth - list.offsetWidth - 8))}px`;
    list.style.top = `${box.bottom + 4 + h <= window.innerHeight - 8 ? box.bottom + 4 : Math.max(8, window.innerHeight - h - 8)}px`;
    (list.querySelector<HTMLElement>('[aria-checked="true"]') ?? list.querySelector("button"))?.focus({ preventScroll: true });
    const close = () => setAt(null);
    window.addEventListener("scroll", close);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
    };
  }, [at]);
  const shut = () => {
    setAt(null);
    btnRef.current?.focus({ preventScroll: true });
  };

  const row = (k: WorkState | null, name: string) => (
    <button
      key={k ?? "none"}
      type="button"
      role="menuitemradio"
      aria-label={name}
      aria-checked={k === state}
      onClick={() => {
        shut();
        if (k === state) return;
        if (k) onPick(k);
        else onNone?.();
      }}
      className={`flex h-8 w-full shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-left text-sm outline-none hover:bg-neutral-100 focus-visible:bg-neutral-100 max-sm:h-9 ${k === state ? "bg-neutral-100 font-medium" : ""}`}
    >
      <StateIcon state={k ?? "none"} size={18} /> <span style={{ color: stateTextColor(k ?? "none") }}>{name}</span>
      {k && MORE[k] && <span className="ml-auto text-xs font-normal text-neutral-500">{MORE[k]}</span>}
    </button>
  );

  return (
    <>
      <button ref={btnRef} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={!!at} onClick={() => setAt({ left: 0, top: 0 })} className={className}>
        <StateIcon state={state ?? "none"} /> <span style={{ color: stateTextColor(state ?? "none") }}>{state ? stateName(state) : "상태 없음"}</span>
        {children}
      </button>
      {at &&
        createPortal(
          <div
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                shut();
              }
              if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
              e.preventDefault();
              const all = [...(listRef.current?.querySelectorAll("button") ?? [])];
              const i = all.indexOf(document.activeElement as HTMLButtonElement);
              all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
            }}
          >
            <span aria-hidden className="fixed inset-0 z-[80]" onClick={() => setAt(null)} />
            <div ref={listRef} role="menu" aria-label="진행 상태" className="fixed z-[81] flex max-h-[calc(100dvh-1rem)] w-56 flex-col overflow-y-auto rounded-xl border border-neutral-200 bg-white p-1 text-neutral-800 shadow-lg" style={at}>
              {GROUPS.map(([name, keys], i) => (
                <div key={name} role="group" aria-label={name} className={i ? "mt-1 border-t border-neutral-100 pt-1" : ""}>
                  <p aria-hidden className="px-2.5 py-0.5 text-[11px] text-neutral-500">{name}</p>
                  {!i && onNone && row(null, "상태 없음")}
                  {keys.map((k) => row(k, stateName(k)))}
                </div>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
