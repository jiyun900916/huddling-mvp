"use client";

// 🔎 홈 [상태 ▾] 거르기: 고른 진행 상태의 프로젝트만 보여요 (여러 개 고를 수 있어요)
// - 프로젝트가 있는 상태만 먼저 보여 주고, 나머지는 [프로젝트 없는 상태 보기]에 접어 둬요 (순서 · 색은 보드와 같아요)
// - 아무것도 안 고르면 = 모든 상태 (전체 · 미지정 묶음도 보여요)

import Icon from "./Icon";
import { useEffect, useRef, useState } from "react";
import { GROUPS, StateIcon, stateName, stateTextColor } from "./WorkState";
import { ToolArrow } from "./ToolSelect";
import type { Drawer, WorkState } from "@/lib/types";

export type StatusKey = WorkState | "none";
export const statusOf = (d: Drawer): StatusKey => d.status ?? "none";
// 🔎 찾을 곳 (D128): "all" · 프로젝트 id
/** 찾을 곳에 든 프로젝트 id. 전체면 null · 없는 곳이면 빈 묶음 */
export function scopeIds(scope: string, drawers: Drawer[]): Set<string> | null {
  if (scope === "all") return null;
  return new Set(drawers.some((d) => d.id === scope) ? [scope] : []);
}
/** 찾을 곳 이름: 프로젝트 이름 · 전체면 undefined */
export const scopeName = (scope: string, drawers: Drawer[]) => drawers.find((d) => d.id === scope)?.name;

export default function StatusFilter({ drawers, on, onChange }: { drawers: Drawer[]; on: StatusKey[]; onChange: (next: StatusKey[]) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // 메뉴(240px)가 화면 왼쪽 밖으로 나가면 버튼 왼쪽에 맞춰 오른쪽으로 펼쳐요 (창이 좁을 때 잘림 막기)
  const [toRight, setToRight] = useState(false);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const count = (k: StatusKey) => drawers.filter((d) => statusOf(d) === k).length;
  const [more, setMore] = useState(false); // 프로젝트 없는 상태 펼치기
  const order: StatusKey[] = ["none", ...GROUPS.flatMap(([, keys]) => keys)];
  const used = order.filter((k) => count(k) > 0 || on.includes(k));
  const rest = order.filter((k) => !used.includes(k));
  const row = (k: StatusKey) => {
    const n = count(k);
    return (
      <label key={k} className="flex h-9 cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 hover:bg-neutral-100">
        <input
          type="checkbox"
          checked={on.includes(k)}
          onChange={(e) => onChange(e.target.checked ? [...on, k] : on.filter((x) => x !== k))}
          className="h-4 w-4 shrink-0 accent-ink"
        />
        <StateIcon state={k} size={16} />
        <span className="flex-1" style={{ color: stateTextColor(k) }}>{k === "none" ? "상태 없음" : stateName(k)}</span>
        <span className={`text-xs ${n ? "text-neutral-500" : "text-neutral-300"}`}>{n}</span>
      </label>
    );
  };
  const label = !on.length ? "모든 상태" : on.length === 1 ? (on[0] === "none" ? "상태 없음" : stateName(on[0])) : `${on[0] === "none" ? "상태 없음" : stateName(on[0])} 외 ${on.length - 1}`;

  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`상태 필터: ${label}`}
        onClick={() => {
          const r = box.current?.getBoundingClientRect();
          setToRight(!!r && r.right - 240 < 8);
          setOpen(!open);
        }}
        className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium ${
          open || on.length ? "border-[#F5B91F] bg-[#FFF8E6] text-neutral-900" : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400"
        }`}
      >
        {on.length === 1 && <StateIcon state={on[0]} size={14} />}
        <span className="max-w-32 truncate" style={on.length === 1 ? { color: stateTextColor(on[0]) } : undefined}>{on.length ? label : "상태"}</span>
        {on.length > 0 && <span className="sr-only"> 필터 적용 중</span>}
        <ToolArrow up={open} />
      </button>
      {/* ✕ 상태 필터 해제: 메뉴를 열지 않고 바로 모든 상태로 (D240) */}
      {on.length > 0 && !open && (
        <button
          type="button"
          aria-label="상태 필터 해제"
          title="상태 필터 해제"
          onClick={() => onChange([])}
          className="absolute -right-2 -top-2 grid h-5 w-5 place-items-center rounded-full bg-neutral-700 text-[10px] text-white ring-2 ring-white hover:bg-ink"
        >
          <Icon name="close" />
        </button>
      )}
      {open && (
        <div role="group" aria-label="보고 싶은 상태" className={`absolute top-full z-50 mt-1.5 w-60 max-w-[calc(100vw-1rem)] rounded-2xl border border-neutral-200 bg-white p-1.5 text-sm shadow-xl max-sm:left-0 max-sm:right-auto ${toRight ? "left-0" : "right-0"}`}>
          <button
            type="button"
            onClick={() => onChange([])}
            aria-pressed={!on.length}
            className={`flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left hover:bg-neutral-100 ${!on.length ? "font-semibold" : ""}`}
          >
            <span className="flex-1">모든 상태</span>
            <span className="text-xs text-neutral-500">{drawers.length}</span>
          </button>
          <div className="my-1 h-px bg-neutral-100" />
          {/* 지금 프로젝트가 있는 상태만 먼저 (보드의 상태 순서 · 색 그대로) */}
          <div className="max-h-[min(26rem,calc(100dvh-12rem))] overflow-y-auto">
            {used.map(row)}
            {!used.length && <p className="px-2.5 py-2 text-xs text-neutral-500">아직 상태를 정한 프로젝트가 없어요</p>}
            {rest.length > 0 && (
              <>
                <div className="my-1 h-px bg-neutral-100" />
                <button
                  type="button"
                  aria-expanded={more}
                  onClick={() => setMore(!more)}
                  className="flex h-9 w-full items-center gap-2 rounded-[10px] px-2.5 text-left text-xs text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800"
                >
                  <span className="flex-1">프로젝트 없는 상태 보기</span>
                  <ToolArrow up={more} />
                </button>
                {more && rest.map(row)}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
