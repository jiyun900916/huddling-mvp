"use client";
// 🎀 노트 꾸미기 (D294): 시안 · 최종본 노트 사진 위 테이프의 모양 · 색
// - 모양: 가운데 한 줄(기본) · 양쪽 모서리 · 마스킹(끝이 톱니, 무늬 사선 · 체크) · 없음
// - 색: 연노랑(기본) · 연분홍 · 하늘 · 민트 · 반투명 흰색 — 다 옅은 색이라 사진을 가리지 않아요
// 노트(StageViews)와 [노트 꾸미기] 창 미리 보기가 같이 써요.

import { useId, type ReactNode } from "react";
import type { Pick } from "@/lib/types";

export type TapeShape = "center" | "corners" | "washi" | "none";
export type TapeColor = "yellow" | "pink" | "sky" | "mint" | "white";
export type TapePattern = "stripe" | "check";

export const TAPE_SHAPES: { id: TapeShape; label: string }[] = [
  { id: "center", label: "가운데" },
  { id: "corners", label: "양쪽 모서리" },
  { id: "washi", label: "마스킹" },
  { id: "none", label: "없음" },
];

/** hex는 Tailwind 200 단계와 같은 색 — 마스킹 테이프(SVG)를 칠할 때 써요 */
export const TAPE_COLORS: { id: TapeColor; label: string; cls: string; hex: string }[] = [
  { id: "yellow", label: "연노랑", cls: "bg-amber-200/70", hex: "#fde68a" },
  { id: "pink", label: "연분홍", cls: "bg-rose-200/70", hex: "#fecdd3" },
  { id: "sky", label: "하늘", cls: "bg-sky-200/70", hex: "#bae6fd" },
  { id: "mint", label: "민트", cls: "bg-emerald-200/70", hex: "#a7f3d0" },
  { id: "white", label: "반투명 흰색", cls: "bg-white/70 ring-1 ring-black/5", hex: "#ffffff" },
];

/** 마스킹 테이프 무늬 (마스킹일 때만 골라요) */
export const TAPE_PATTERNS: { id: TapePattern; label: string }[] = [
  { id: "stripe", label: "사선" },
  { id: "check", label: "체크" },
];

export const tapeShapeOf = (p: Pick): TapeShape => (p.noTape ? "none" : (p.tapeShape ?? "center"));
export const tapeColorOf = (p: Pick): TapeColor => p.tapeColor ?? "yellow";
export const tapePatternOf = (p: Pick): TapePattern => p.tapePattern ?? "stripe";
/** 다시 붙일 때 쓸 모양 (뗀 뒤에도 마지막 모양을 기억해요) */
export const lastShapeOf = (p: Pick): Exclude<TapeShape, "none"> => p.tapeShape ?? "center";

/** 테이프는 모양 · 무늬 · 기울기까지 모두 SVG(벡터) 안에서 그려요.
 *  - 기울이기를 CSS rotate로 하면 브라우저가 그림을 비트맵으로 돌려서 가장자리가 계단처럼 깨졌어요.
 *    SVG 안에서 돌리면 처음부터 기울어진 선으로 그려서 PC 1배 · 폰 3배 어디서나 매끄러워요.
 *  - CSS 그라데이션 줄무늬 · clip-path도 일반 화면에서 계단이 생겨서 안 써요.
 *  (사용자 2026-12-21 "깨짐 요소가 발생하는 순간부터 허접해 보여")
 *  상자 크기와 viewBox가 같아서 무늬가 늘어나지 않아요. */
const WASHI_PATH = "M4 0H60L64 3.33 60 6.67 64 10 60 13.33 64 16.67 60 20H4L0 16.67 4 13.33 0 10 4 6.67 0 3.33Z";
function TapeArt({ w, h, d, angle, color, pattern }: { w: number; h: number; d: string; angle: number; color: TapeColor; pattern?: TapePattern }) {
  const id = useId().replace(/:/g, "");
  const hex = TAPE_COLORS.find((x) => x.id === color)?.hex ?? TAPE_COLORS[0].hex;
  const turn = `rotate(${angle} ${w / 2} ${h / 2})`;
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${w} ${h}`}
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible [filter:drop-shadow(0_1px_1px_rgb(0_0_0/0.1))]"
      shapeRendering="geometricPrecision"
    >
      {pattern && (
        <defs>
          {pattern === "stripe" ? (
            <pattern id={`w${id}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="2.6" height="6" fill="#fff" fillOpacity="0.6" />
            </pattern>
          ) : (
            <pattern id={`w${id}`} width="8" height="8" patternUnits="userSpaceOnUse" x="1" y="1">
              <rect width="8" height="3.2" fill="#fff" fillOpacity="0.42" />
              <rect width="3.2" height="8" fill="#fff" fillOpacity="0.42" />
            </pattern>
          )}
        </defs>
      )}
      <g transform={turn}>
        <path d={d} fill={hex} fillOpacity={pattern ? 0.78 : 0.72} stroke={color === "white" ? "rgb(0 0 0 / 0.1)" : "none"} strokeWidth="0.5" />
        {pattern && <path d={d} fill={`url(#w${id})`} />}
      </g>
    </svg>
  );
}
const rect = (w: number, h: number) => `M0 0H${w}V${h}H0Z`;

/** 테이프 조각들 — 부모(사진 칸)가 relative여야 해요. onRemove를 주면 조각을 눌러 뗄 수 있어요 (마우스를 올리면 ×).
 *  compact: 아주 작은 미리 보기 칸 (모서리 조각을 짧게) */
export function TapePieces({
  shape,
  color,
  pattern = "stripe",
  compact = false,
  onRemove,
}: {
  shape: Exclude<TapeShape, "none">;
  color: TapeColor;
  pattern?: TapePattern;
  compact?: boolean;
  onRemove?: () => void;
}) {
  const piece = (place: string, art: ReactNode, key?: string) =>
    onRemove ? (
      <button
        key={key}
        type="button"
        aria-label="테이프 떼기"
        title="테이프 떼기"
        onClick={onRemove}
        className={`group/tape absolute z-10 cursor-pointer before:absolute before:-inset-x-1 before:-inset-y-3 before:content-[''] ${place}`}
      >
        {art}
        <span aria-hidden className="absolute -top-2 -right-2 flex h-4 w-4 items-center justify-center rounded-full bg-neutral-800 text-[10px] leading-none text-white opacity-0 transition-opacity group-focus-visible/tape:opacity-100 [@media(hover:hover)]:group-hover/tape:opacity-100">
          ×
        </span>
      </button>
    ) : (
      <span key={key} aria-hidden className={`pointer-events-none absolute z-10 ${place}`}>
        {art}
      </span>
    );
  if (shape === "corners") {
    const w = compact ? 20 : 48;
    const box = compact ? "h-4 w-5" : "h-4 w-12";
    return (
      <>
        {piece(`top-0 left-0 ${box} -translate-x-1/3 translate-y-0.5`, <TapeArt w={w} h={16} d={rect(w, 16)} angle={-35} color={color} />, "l")}
        {piece(`top-0 right-0 ${box} translate-x-1/3 translate-y-0.5`, <TapeArt w={w} h={16} d={rect(w, 16)} angle={35} color={color} />, "r")}
      </>
    );
  }
  const washi = shape === "washi";
  return piece(
    "top-0 left-1/2 h-5 w-16 -translate-x-1/2 -translate-y-1/2",
    <TapeArt w={64} h={20} d={washi ? WASHI_PATH : rect(64, 20)} angle={-2} color={color} pattern={washi ? pattern : undefined} />,
  );
}
