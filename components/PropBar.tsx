"use client";

// 📐 모양 막대 (slices S49 · decisions D79): 위치 · 크기 · 회전 · 뒤집기 · 투명도 · 모서리를 숫자로
// 여러 개를 골랐는데 값이 다르면 "혼합됨" — 숫자를 쓰면 모두 그 값이 돼요
import { useState } from "react";
import { LINE_H, isLine } from "@/lib/boardGeo";
import Icon from "./Icon";
import type { BoardItem } from "@/lib/types";

export type PropField = "x" | "y" | "w" | "h" | "rotate" | "opacity" | "radius";

export const hasRadius = (it: BoardItem) => it.type === "pick" || (it.type === "text" && it.bg !== null) || (it.type === "shape" && it.kind === "rect");
const radiusOf = (it: BoardItem) => it.radius ?? (it.type === "text" ? 2 : 6);
const isFlat = (it: BoardItem) => it.type === "shape" && isLine(it.kind); // 선은 높이가 없어요

export default function PropBar({
  items,
  onSet,
  onQuarter,
  onFlip,
  align,
  children,
}: {
  items: BoardItem[];
  onSet: (field: PropField, n: number) => void;
  onQuarter: () => void; // 90° 돌리기
  onFlip: (axis: "x" | "y") => void;
  align?: React.ReactNode; // 하나만 골랐을 때 정렬 (D85)
  children?: React.ReactNode; // 그룹 단추 (D80)
}) {
  const [open, setOpen] = useState(false); // 폰: 눌러야 펼쳐요
  /** 모두 같으면 그 값, 다르면 null(혼합됨) */
  const same = (of: (it: BoardItem) => number, list = items) => {
    const v = Math.round(of(list[0]));
    return list.every((it) => Math.round(of(it)) === v) ? v : null;
  };
  const frames = items.some((it) => it.type === "frame");
  const rounds = items.filter(hasRadius);
  const btn = "flex h-8 w-7 items-center justify-center rounded-md text-neutral-700 hover:bg-neutral-100";
  const icon = (d: string) => (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
  return (
    <div data-prop-bar role="toolbar" aria-label="모양 막대" className="flex min-w-0 flex-wrap items-center gap-1">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="h-8 rounded-lg border border-neutral-200 px-2.5 text-xs sm:hidden">
        <Icon name="size" /> 위치 · 크기 {open ? "접기" : "펼치기"}
      </button>
      <div className={`${open ? "flex" : "hidden"} min-w-0 flex-wrap items-center gap-1 sm:flex`}>
        <Num label="가로 위치" face="X" value={same((it) => it.x)} onSet={(n) => onSet("x", n)} />
        <Num label="세로 위치" face="Y" value={same((it) => it.y)} onSet={(n) => onSet("y", n)} />
        <Num label="너비" face="W" value={same((it) => it.w)} onSet={(n) => onSet("w", n)} />
        {!items.every(isFlat) && <Num label="높이" face="H" value={same((it) => (isFlat(it) ? LINE_H : it.h))} onSet={(n) => onSet("h", n)} />}
        {!frames && (
          <>
            <Num label="회전" face="∠" unit="°" value={same((it) => it.rotate)} onSet={(n) => onSet("rotate", n)} />
            <button type="button" className={btn} aria-label="90° 돌리기" title="90° 돌리기" onClick={onQuarter}>
              {icon("M19 12a7 7 0 1 1-2.5-5.4M17 3v4h-4")}
            </button>
            <button type="button" className={btn} aria-label="좌우 뒤집기" title="좌우 뒤집기 (Shift+H)" onClick={() => onFlip("x")}>
              {icon("M12 3v18M9 7L3 17h6zM15 7l6 10h-6z")}
            </button>
            <button type="button" className={btn} aria-label="위아래 뒤집기" title="위아래 뒤집기 (Shift+V)" onClick={() => onFlip("y")}>
              {icon("M3 12h18M7 9l10-6v6zM7 15l10 6v-6z")}
            </button>
          </>
        )}
        <Num label="투명도" face="◐" unit="%" value={same((it) => it.opacity ?? 100)} onSet={(n) => onSet("opacity", n)} />
        {rounds.length > 0 && <Num label="모서리 둥글기" face="◜" value={same(radiusOf, rounds)} onSet={(n) => onSet("radius", n)} />}
        {align}
      </div>
      {children}
    </div>
  );
}

/** 숫자 칸: Enter · 다른 곳 누르기 = 적용 · ↑↓ = 1씩 (Shift 10씩) · Esc = 그만두기 */
export function Num({ label, face, unit = "", value, onSet, decimal, tabIndex, slim }: { label: string; face: string; unit?: string; value: number | null; onSet: (n: number) => void; decimal?: boolean; tabIndex?: number; slim?: boolean }) {
  const read = (s: string | null) => (decimal ? Math.round(parseFloat(s ?? "") * 10) / 10 : parseInt(s ?? "", 10)); // decimal = 0.1까지
  const [text, setText] = useState<string | null>(null);
  const done = () => {
    const n = read(text);
    if (Number.isFinite(n) && n !== value) onSet(n);
    setText(null);
  };
  return (
    <label title={label} className={`flex items-center rounded-lg bg-neutral-100 ${slim ? "h-7" : "h-8 gap-1 pl-2 pr-1"} text-xs text-neutral-500 ring-sky-500 focus-within:ring-1`}>
      {!slim && <span aria-hidden>{face}</span>}
      <input
        aria-label={label}
        inputMode={decimal ? "decimal" : "numeric"}
        tabIndex={tabIndex}
        value={text ?? (value === null ? "혼합됨" : `${value}${unit}`)}
        placeholder={value === null ? "혼합됨" : undefined}
        onFocus={(e) => {
          setText(value === null ? "" : String(value));
          const el = e.currentTarget;
          requestAnimationFrame(() => el.select());
        }}
        onChange={(e) => setText(e.target.value.replace(decimal ? /[^\d.]/g : /[^\d-]/g, "").slice(0, 5))}
        onBlur={done}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter") e.currentTarget.blur();
          else if (e.key === "Escape") setText(value === null ? "" : String(value));
          else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && value !== null) {
            e.preventDefault();
            const n = (read(text) || 0) + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1);
            setText(String(n));
            onSet(n);
          }
        }}
        className={`w-10 ${slim ? "text-center" : ""} bg-transparent tabular-nums text-neutral-900 outline-none max-sm:text-base ${value === null ? "max-sm:w-12 sm:text-xs" : "text-sm"}`}
      />
    </label>
  );
}
