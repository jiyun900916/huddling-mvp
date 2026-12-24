"use client";

// 🎨 면 · 선 (slices S53 · decisions D83): 도형과 이어진 펜 선이 같이 써요. 색을 따로 고르고, 각각 [색 없음]으로 없애요
import { useState } from "react";
import NoteColors from "./NoteColors";
import GradientEditor from "./GradientEditor";
import { gradientCss, startGradient, type Gradient } from "@/lib/gradient";
import type { ImageFill } from "@/lib/adjust";
import type { Pick } from "@/lib/types";
import ImageFillEditor from "./ImageFillEditor";

export type Paint = { color: string; fillColor?: string; fill?: boolean; noLine?: boolean; gradient?: Gradient; imageFill?: ImageFill };

export default function PaintBar({
  value,
  fillColor,
  base,
  tabIndex,
  onChange,
  grad,
  photos,
  onLive,
  onUpload,
  boxRatio = 1,
}: {
  onUpload?: (f: File) => void; // 🖼 컴퓨터에서 올려 바로 채우기
  boxRatio?: number; // 도형 칸 너비 ÷ 높이 (미리보기 칸 모양)
  grad?: boolean; // 🌈 면에 그라데이션을 쓸 수 있나요 (도형)
  photos?: Pick[]; // 🖼 이미지 채우기에 고를 사진 (이 보드의 자료) — 있으면 [이미지]가 생겨요
  onLive?: (patch: Partial<Paint>) => void; // 막대를 끄는 동안 보드에만 보여 주기 (놓을 때 onChange 한 번)
  value: Paint;
  fillColor: string | null; // 지금 보이는 면 색 (없으면 null)
  base: [string, string][];
  tabIndex?: number;
  onChange: (patch: Partial<Paint>) => void;
}) {
  const [tab, setTab] = useState<"line" | "fill">("line");
  const line = value.noLine ? null : value.color;
  const now = tab === "line" ? line : fillColor;
  const noFill = { fillColor: undefined, fill: undefined, gradient: undefined, imageFill: undefined };
  const mode = value.imageFill && photos ? "image" : value.gradient ? "grad" : "solid";
  const g = grad && tab === "fill" && mode === "grad" ? value.gradient : undefined;
  const on = (c?: string) => (fillColor === null ? { fillColor: c ?? "#D9D9D9" } : {}); // 면이 꺼져 있었으면 켜요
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
      style={isLine ? { borderColor: c ?? "#d4d4d4" } : { background: !isLine && grad && value.gradient && c !== null ? gradientCss(value.gradient) : (c ?? "#fff") }}
      aria-hidden
    >
      {c === null && <span className="absolute left-1/2 top-[-4px] h-6 w-px origin-center rotate-45 bg-red-400" />}
    </span>
  );
  return (
    <div className="flex basis-full flex-wrap items-center gap-1 max-sm:justify-center" role="group" aria-label="면 · 선 색">
      <div className="flex items-center rounded-lg bg-neutral-100 p-0.5" role="group" aria-label="면 · 선 선택">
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
            title={`${label} 색${c === null ? " · 지금 없어요, 색을 고르면 생겨요" : ""}`}
            onClick={() => setTab(t)}
            className={`flex h-7 items-center gap-1 rounded-md px-2 text-xs ${tab === t ? "bg-white font-semibold text-neutral-900 shadow-sm" : "text-neutral-600"}`}
          >
            {swatch(c, t === "line")} {label}
          </button>
        ))}
      </div>
      {grad && tab === "fill" && (
        <div className="flex items-center rounded-lg bg-neutral-100 p-0.5" role="group" aria-label="면 채우기 종류">
          {(
            [
              ["solid", "단색"],
              ["grad", "그라데이션"],
              ...(photos ? ([["image", "이미지"]] as const) : []),
            ] as const
          ).map(([k, n]) => (
            <button
              key={k}
              type="button"
              tabIndex={tabIndex}
              aria-pressed={mode === k}
              onClick={() => {
                if (k === "solid") return onChange({ gradient: undefined, imageFill: undefined });
                if (k === "grad") {
                  const gradient = value.gradient ?? startGradient(fillColor);
                  return onChange({ gradient, imageFill: undefined, ...on(gradient.stops[0].color) });
                }
                const first = photos?.[0];
                onChange({ imageFill: value.imageFill ?? { pickId: first?.id ?? "", fit: "fill" }, ...on() }); // 사진이 없으면 빈 칸 → 업로드
              }}
              className={`h-7 rounded-md px-2 text-xs disabled:opacity-40 ${mode === k ? "bg-white font-semibold text-neutral-900 shadow-sm" : "text-neutral-600"}`}
            >
              {n}
            </button>
          ))}
        </div>
      )}
      {grad && tab === "fill" && mode === "image" && value.imageFill && photos ? (
        <div className="basis-full pt-1">
          <ImageFillEditor value={value.imageFill} photos={photos} boxRatio={boxRatio} onUpload={onUpload} tabIndex={tabIndex} onChange={(imageFill) => onChange({ imageFill })} onLive={(imageFill) => onLive?.({ imageFill })} />
        </div>
      ) : g ? (
        <div className="basis-full pt-1">
          <GradientEditor value={g} tabIndex={tabIndex} onChange={(gradient) => onChange({ gradient, ...(fillColor === null ? { fillColor: gradient.stops[0]?.color } : {}) })} />
        </div>
      ) : (
      <NoteColors
        ink
        size="h-6 w-6"
        base={base}
        value={now}
        what={(n) => `${tab === "line" ? "선" : "면"} 색 ${n}`}
        tabIndex={tabIndex}
        onNone={() => now !== null && off()}
        onPick={(c) => onChange(tab === "line" ? { color: c, noLine: undefined } : { fillColor: c, gradient: undefined, imageFill: undefined })}
      />
      )}
    </div>
  );
}
