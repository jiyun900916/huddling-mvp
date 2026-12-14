"use client";

// 숫자 칸 (D79) · 변의 수 칸 (D160). 다른 막대들이 같이 써요. 여기서는 다른 막대를 불러오지 않아요 (서로 부르면 화면이 안 열려요)
import { useState } from "react";
import { SIDES } from "@/lib/shapePath";

/** 숫자 칸: Enter · 다른 곳 누르기 = 적용 · ↑↓ = 1씩 (Shift 10씩) · Esc = 그만두기 */
export function Num({ label, face, unit = "", value, onSet, decimal, tabIndex, slim, narrow }: { label: string; face: string; unit?: string; value: number | null; onSet: (n: number) => void; decimal?: boolean; tabIndex?: number; slim?: boolean; narrow?: boolean }) {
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
        className={`${narrow && value !== null ? "w-7" : "w-10"} ${slim ? "text-center" : ""} bg-transparent tabular-nums text-neutral-900 outline-none max-sm:text-base ${value === null ? "max-sm:w-12 sm:text-xs" : "text-sm"}`}
      />
    </label>
  );
}

/** 변의 수 · 꼭짓점 수: − 숫자 + */
export function SideNum({ kind, value, onSet, tabIndex }: { kind: "polygon" | "star"; value: number | null; onSet: (n: number) => void; tabIndex?: number }) {
  const name = kind === "star" ? "꼭짓점 수" : "변의 수";
  const set = (n: number) => onSet(Math.min(Math.max(n, SIDES.min), SIDES.max));
  const step = (d: number, face: string, label: string) => (
    <button type="button" tabIndex={tabIndex} aria-label={`${name} ${label}`} disabled={value !== null && (d < 0 ? value <= SIDES.min : value >= SIDES.max)} onClick={() => set((value ?? SIDES.min) + d)} className="h-8 w-7 rounded-md text-base leading-none text-neutral-700 hover:bg-neutral-200 disabled:text-neutral-300 disabled:hover:bg-transparent">
      {face}
    </button>
  );
  return (
    <div className="flex items-center rounded-lg bg-neutral-100" role="group" aria-label={name}>
      {step(-1, "−", "줄이기")}
      <Num label={`${name} (${SIDES.min} ~ ${SIDES.max})`} face={kind === "star" ? "꼭짓점" : "변"} narrow value={value} onSet={set} tabIndex={tabIndex} />
      {step(1, "+", "늘리기")}
    </div>
  );
}
