"use client";

// ━ 획 설정 (slices S51 · decisions D81): 실선 · 파선 · 점선 + 두께 막대 + 숫자 (펜 · 형광펜 · 도형이 같이 써요)
import { useState } from "react";
import type { Dash } from "@/lib/types";
import { Num } from "./Num";

export const MAX_STROKE = 60;
const DASHES: [Dash | undefined, string, string | undefined][] = [
  [undefined, "실선", undefined],
  ["dash", "파선", "6 5"],
  ["dot", "점선", "0.1 4.5"],
];
// 가는 쪽을 넓게: 막대 0~100 ↔ 두께 0.5~60
const toSlide = (n: number) => Math.sqrt((Math.max(n, 0.5) - 0.5) / (MAX_STROKE - 0.5)) * 100;
const fromSlide = (v: number) => {
  const n = 0.5 + (v / 100) ** 2 * (MAX_STROKE - 0.5);
  return n < 10 ? Math.round(n * 10) / 10 : Math.round(n);
};

export default function StrokeBar({
  size,
  dash,
  noDash,
  tabIndex,
  onChange,
  wrap,
}: {
  wrap?: boolean; // 좁은 꾸미기 패널에서 두 줄로
  size: number;
  dash?: Dash;
  noDash?: boolean; // 🖌️ 붓펜은 굵기가 변하는 선이라 끊지 않아요
  tabIndex?: number;
  onChange: (patch: { size?: number; dash?: Dash }) => void;
}) {
  const [slide, setSlide] = useState<number | null>(null); // 끄는 중 (놓을 때 한 번만 적용 = 되돌리기 한 번)
  const shown = slide === null ? Math.round(size * 10) / 10 : fromSlide(slide);
  const drop = () => {
    if (slide !== null && fromSlide(slide) !== size) onChange({ size: fromSlide(slide) });
    setSlide(null);
  };
  return (
    <div className={`flex items-center gap-1.5 max-sm:flex-wrap max-sm:justify-center ${wrap ? "flex-wrap" : ""}`} role="group" aria-label="획 설정">
      {!noDash && (
        <div className="flex items-center rounded-lg bg-muted p-0.5" role="group" aria-label="선 모양">
          {DASHES.map(([d, label, look]) => (
            <button
              key={label}
              type="button"
              tabIndex={tabIndex}
              aria-label={label}
              title={label}
              aria-pressed={dash === d}
              onClick={() => onChange({ dash: d })}
              className={`flex h-7 w-8 items-center justify-center rounded-md ${dash === d ? "bg-white shadow-sm" : ""}`}
            >
              <svg viewBox="0 0 22 6" className="h-1.5 w-[22px]" fill="none" stroke="#262626" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                <path d="M2 3H20" strokeDasharray={look} />
              </svg>
            </button>
          ))}
        </div>
      )}
      <input
        type="range"
        min={0}
        max={100}
        step={0.5}
        tabIndex={tabIndex}
        aria-label="두께"
        aria-valuetext={String(shown)}
        title="두께"
        value={slide ?? toSlide(size)}
        onChange={(e) => setSlide(Number(e.target.value))}
        onPointerUp={(e) => {
          drop();
          e.currentTarget.blur(); // 단축키가 바로 다시 먹게
        }}
        onKeyUp={drop}
        onBlur={drop}
        className="h-7 w-24 cursor-pointer accent-blue-600"
      />
      <Num label="두께 숫자" face="━" decimal tabIndex={tabIndex} value={shown} onSet={(n) => onChange({ size: Math.min(Math.max(n, 0.5), MAX_STROKE) })} />
    </div>
  );
}
