"use client";

// 진행 상태 한 벌 (D157): 프로젝트와 할 일이 같은 이름 · 아이콘 · 색을 써요. 모양과 색은 사용자 아이콘 표
// - 이름과 차례는 lib/types.ts의 WORK_STATES, 여기는 그리기와 고르는 목록만

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { WORK_STATES, type WorkState } from "@/lib/types";
import { BADGE } from "./ui";

export type Shown = WorkState | "none" | "urgent"; // none = 상태 없음 · urgent = 우선순위 긴급
/** [글씨 · 아이콘 색, 검은 바탕 색, 배지 색]. 값의 원본은 app/tokens.css의 상태 색 (D332 · 상태 배지 최종안)
 *  규격에 있는 8가지: 시작 전 · 진행 중 · 보류 · 완료 · 수정 필요 · 미완성 · 긴급 · 제외
 *  앱에만 있는 상태: 수정 중 · 마무리 중 · 검토 중은 [파생] 색, 피드백 대기 = 보류 색, 미완성 마무리 = 제외 색 */
type Tone = [string, string, string];
const LOOK: Record<Shown, Tone> = {
  none: ["var(--text-color-secondary)", "#ADB7C6", "bg-muted text-secondary"],
  todo: ["var(--color-state-todo)", "#ADB7C6", "bg-state-todo-bg text-state-todo"],
  doing: ["var(--color-state-doing)", "#7FA8FF", "bg-state-doing-bg text-state-doing"],
  fixing: ["var(--color-state-fixing)", "#C79BFF", "bg-state-fixing-bg text-state-fixing"],
  wrap: ["var(--color-state-wrap)", "#4FD3EC", "bg-state-wrap-bg text-state-wrap"],
  review: ["var(--color-state-review)", "#FF86B6", "bg-state-review-bg text-state-review"],
  reply: ["var(--color-state-hold)", "#EDB65F", "bg-state-hold-bg text-state-hold"],
  hold: ["var(--color-state-hold)", "#EDB65F", "bg-state-hold-bg text-state-hold"],
  fix: ["var(--color-state-fix)", "#FF8A66", "bg-state-fix-bg text-state-fix"],
  done: ["var(--color-state-done)", "#50CBA5", "bg-state-done-bg text-state-done"],
  part: ["var(--color-state-part)", "#C9B2FF", "bg-state-part-bg text-state-part"],
  closed: ["var(--color-state-excluded)", "#ADB7C6", "bg-state-excluded-bg text-state-excluded"],
  urgent: ["var(--color-state-urgent)", "#FF7C89", "bg-state-urgent-bg text-state-urgent"],
};
export const stateName = (s: WorkState) => WORK_STATES.find(([k]) => k === s)?.[1] ?? "";
export const stateColor = (s: Shown) => (LOOK[s] ?? LOOK.todo)[0];
/** 상태 글씨 색: 아이콘과 같은 색 (검은 바탕이면 밝은 색) */
export const stateTextColor = (s: Shown, dark?: boolean) => (LOOK[s] ?? LOOK.todo)[dark ? 1 : 0];
/** 진행 막대 칸 색: 배지 글자색보다 맑고 옅게 (D384) */
export const stateBar = (s: Shown) => (s === "none" ? "var(--background-color-press)" : `var(--color-state-${KEY[s] ?? s}-bar)`);
/** 색 배지 밖의 맑은 아이콘 색. 달력 칸의 개수도 이 색 (D385 · 사용자: "숫자 색상 아이콘 따라가는걸로") */
export const stateIcon = (s: Shown) => `var(--color-state-${KEY[s] ?? s}-icon)`;
export const statePill = (s: Shown) => (LOOK[s] ?? LOOK.todo)[2];

const KEY: Partial<Record<Shown, string>> = { reply: "hold", closed: "excluded" }; // 색을 같이 쓰는 상태
const O = "M8 1.2a6.8 6.8 0 1 0 0 13.6A6.8 6.8 0 0 0 8 1.2z";
const THREE = "M2.8 1.5h2.4a1.3 1.3 0 0 1 1.3 1.3v2.4a1.3 1.3 0 0 1-1.3 1.3H2.8a1.3 1.3 0 0 1-1.3-1.3V2.8a1.3 1.3 0 0 1 1.3-1.3zM2.8 9.5h2.4a1.3 1.3 0 0 1 1.3 1.3v2.4a1.3 1.3 0 0 1-1.3 1.3H2.8a1.3 1.3 0 0 1-1.3-1.3v-2.4a1.3 1.3 0 0 1 1.3-1.3zM10.8 9.5h2.4a1.3 1.3 0 0 1 1.3 1.3v2.4a1.3 1.3 0 0 1-1.3 1.3h-2.4a1.3 1.3 0 0 1-1.3-1.3v-2.4a1.3 1.3 0 0 1 1.3-1.3z";
const LINES: Partial<Record<Shown, string>> = {
  todo: "M8 14.6V7.6M8 9.2C8 6 5.8 4.2 1.9 4.2 1.9 7.6 4.2 9.2 8 9.2zM8 7.4C8 4.2 10.2 2 14.1 2c0 3.6-2.3 5.4-6.1 5.4z", // 새싹 (2026-12-27 사용자: 점 3개는 아이콘처럼 안 보여요)
  doing: O, // 반쯤 찬 원 (2026-12-27 사용자: 연필이면 이름표 고치기 연필과 겹쳐 보여요). 연필은 고치기에만 써요
  hold: `${O}M3.2 12.8 12.8 3.2`, // 원 안 대각선
  review: "M6.8 1.4a5.4 5.4 0 1 0 0 10.8 5.4 5.4 0 0 0 0-10.8zM10.7 10.7l3.9 3.9",
  reply: "M3.4 2h9.2a1.9 1.9 0 0 1 1.9 1.9v5.9a1.9 1.9 0 0 1-1.9 1.9H7.2l-3 2.7v-2.7h-.8a1.9 1.9 0 0 1-1.9-1.9V3.9A1.9 1.9 0 0 1 3.4 2zM5.1 6.9h.01M8 6.9h.01M10.9 6.9h.01",
  fix: "M8 1.8 15 14.2H1zM8 6.3v3.5M8 12v.01",
  fixing: "M4.7 14 1.8 11.1c-.7-.7-.7-1.7 0-2.3l6.4-6.4c.7-.7 1.7-.7 2.3 0l3.7 3.7c.7.7.7 1.7 0 2.3L8.7 14M14.7 14H4.7M3.3 7.3l6 6", // 지우개 (2026-12-27 사용자: 연필 → 렌치 → 지우개). 렌치는 기록/시안-20261227/수정중-아이콘.png
  wrap: THREE,
  part: THREE,
  done: `${O}M4.8 8.2l2.1 2.1L11.2 5.8`,
  closed: O,
  urgent: `${O}M8 4.4v4.3M8 11.4v.01`,
};
/** 상태 없음: 점 열여섯 개를 둥글게. 위 · 오른쪽 · 아래 · 왼쪽 점만 길쭉해요 */
const RING = Array.from({ length: 16 }, (_, i) => [8 + 6.5 * Math.sin((i * Math.PI) / 8), 8 - 6.5 * Math.cos((i * Math.PI) / 8)].map((v) => Math.round(v * 100) / 100));

/** 상태 아이콘 하나. 검은 바탕 위에서는 dark · 색 배지 밖이면 bright (맑은 색 + 옆 이름은 보통 글자색 · D384) */
export function StateIcon({ state, size = 16, dark, bright, className = "" }: { state: Shown; size?: number; dark?: boolean; bright?: boolean; className?: string }) {
  const c = bright && state !== "none" ? stateIcon(state) : (LOOK[state] ?? LOOK.todo)[dark ? 1 : 0];
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" style={{ stroke: c }} strokeWidth={Math.max(1.4, 24 / size)} strokeLinecap="round" strokeLinejoin="round" aria-hidden data-state-icon={state} className={`shrink-0 ${className}`}>
      {LINES[state] ? <path d={LINES[state]} /> : RING.map(([x, y], i) => <ellipse key={i} cx={x} cy={y} rx={i % 8 === 4 ? 1.3 : 0.7} ry={i % 8 === 0 ? 1.3 : 0.7} style={{ fill: c }} stroke="none" />)}
      {state === "wrap" && <path d="M12 .9c.3 2 1.1 2.8 3.1 3.1-2 .3-2.8 1.1-3.1 3.1-.3-2-1.1-2.8-3.1-3.1 2-.3 2.8-1.1 3.1-3.1z" style={{ fill: c }} stroke="none" />}
      {state === "doing" && <path d="M8 4.2a3.8 3.8 0 0 1 0 7.6z" style={{ fill: c }} stroke="none" />}
      {state === "closed" && <circle cx="8" cy="8" r="3.2" style={{ fill: c }} stroke="none" />}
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
export function StateMenu({ state, label, className = "", children, face, disabled, onPick, onNone }: { state: WorkState | null; label: string; className?: string; children?: ReactNode; face?: ReactNode /* 아이콘 + 이름 대신 보일 것 */; disabled?: boolean; onPick: (s: WorkState) => void; onNone?: () => void }) {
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
      className={`flex h-8 w-full shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-left text-sm outline-none hover:bg-hover focus-visible:bg-muted max-sm:h-9 ${k === state ? "bg-muted font-medium" : ""}`}
    >
      <StateIcon state={k ?? "none"} size={18} bright /> <span className="text-primary">{name}</span>
      {k && MORE[k] && <span className="ml-auto text-xs font-normal text-tertiary">{MORE[k]}</span>}
    </button>
  );

  return (
    <>
      <button ref={btnRef} type="button" disabled={disabled} aria-label={label} aria-haspopup="menu" aria-expanded={!!at} onClick={() => setAt({ left: 0, top: 0 })} className={className}>
        {face ?? (
          <>
            <StateIcon state={state ?? "none"} /> <span style={{ color: stateTextColor(state ?? "none") }}>{state ? stateName(state) : "상태 없음"}</span>
          </>
        )}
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
            <div ref={listRef} role="menu" aria-label="진행 상태" className="fixed z-[81] flex max-h-[calc(100dvh-1rem)] w-56 flex-col overflow-y-auto rounded-menu border border-default bg-surface p-1 text-primary shadow-md" style={at}>
              {GROUPS.map(([name, keys], i) => (
                <div key={name} role="group" aria-label={name} className={i ? "mt-1 border-t border-subtle pt-1" : ""}>
                  <p aria-hidden className="px-2.5 py-0.5 text-xs text-tertiary">{name}</p>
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

/** 상태 배지: 색 + 아이콘 + 이름 (D332). 이름을 숨겨야 하는 좁은 곳은 nameless — 화면 읽기 프로그램에는 이름이 남아요 */
export function StateBadge({ state, size = "md", nameless, label }: { state: Shown; size?: keyof typeof BADGE; nameless?: boolean; label?: string }) {
  const name = label ?? (state === "none" ? "상태 없음" : state === "urgent" ? "긴급" : stateName(state));
  return (
    <span className={`${BADGE[size]} ${statePill(state)}`} title={nameless ? name : undefined}>
      <StateIcon state={state} size={size === "sm" ? 14 : 16} />
      <span className={nameless ? "sr-only" : undefined}>{name}</span>
    </span>
  );
}
