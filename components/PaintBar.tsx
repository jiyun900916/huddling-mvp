"use client";

// 🎨 면 · 선 (slices S53 · decisions D83): 도형과 이어진 펜 선이 같이 써요. 색을 따로 고르고, 각각 [색 없음]으로 없애요
import { useState } from "react";
import NoteColors from "./NoteColors";

export type Paint = { color: string; fillColor?: string; fill?: boolean; noLine?: boolean };

export default function PaintBar({
  value,
  fillColor,
  base,
  tabIndex,
  onChange,
}: {
  value: Paint;
  fillColor: string | null; // 지금 보이는 면 색 (없으면 null)
  base: [string, string][];
  tabIndex?: number;
  onChange: (patch: Partial<Paint>) => void;
}) {
  const [tab, setTab] = useState<"line" | "fill">("line");
  const line = value.noLine ? null : value.color;
  const now = tab === "line" ? line : fillColor;
  const noFill = { fillColor: undefined, fill: undefined };
  // 둘 다 없애면 안 보여서 못 찾아요 → 하나를 없애면 다른 하나가 생겨요
  const off = () =>
    onChange(
      tab === "line"
        ? { noLine: true, ...(fillColor === null ? { fillColor: value.color } : {}) }
        : { ...noFill, ...(value.noLine ? { noLine: undefined } : {}) },
    );
  const swatch = (c: string | null, isLine: boolean) => (
    <span
      className={`relative h-4 w-4 overflow-hidden rounded-sm ${isLine ? "border-[3px]" : "ring-1 ring-black/15"}`}
      style={isLine ? { borderColor: c ?? "#d4d4d4" } : { background: c ?? "#fff" }}
      aria-hidden
    >
      {c === null && <span className="absolute left-1/2 top-[-4px] h-6 w-px origin-center rotate-45 bg-red-400" />}
    </span>
  );
  return (
    <div className="flex basis-full flex-wrap items-center gap-1 max-sm:justify-center" role="group" aria-label="면 · 선 색">
      <div className="flex items-center rounded-lg bg-neutral-100 p-0.5" role="group" aria-label="면 · 선 고르기">
        {(
          [
            ["line", "선", line],
            ["fill", "면", fillColor],
          ] as const
        ).map(([t, label, c]) => (
          <button
            key={t}
            type="button"
            tabIndex={tabIndex}
            aria-pressed={tab === t}
            title={`${label} 색${c === null ? " (지금 없음)" : ""}`}
            onClick={() => setTab(t)}
            className={`flex h-7 items-center gap-1 rounded-md px-2 text-xs ${tab === t ? "bg-white font-semibold text-neutral-900 shadow-sm" : "text-neutral-600"}`}
          >
            {swatch(c, t === "line")} {label}
          </button>
        ))}
      </div>
      <NoteColors
        ink
        size="h-6 w-6"
        base={base}
        value={now}
        what={(n) => `${tab === "line" ? "선" : "면"} 색 ${n}`}
        tabIndex={tabIndex}
        onNone={() => now !== null && off()}
        onPick={(c) => onChange(tab === "line" ? { color: c, noLine: undefined } : { fillColor: c })}
      />
      {now === null && <span className="text-[11px] text-neutral-500">{tab === "line" ? "선" : "면"}이 없어요 · 색을 고르면 생겨요</span>}
    </div>
  );
}
