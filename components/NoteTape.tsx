"use client";
// 🎀 노트 꾸미기 (D294): 시안 · 최종본 노트 사진 위 테이프의 모양 · 색
// - 모양: 가운데 한 줄(기본) · 양쪽 모서리 · 마스킹(끝이 톱니) · 없음
// - 색: 연노랑(기본) · 연분홍 · 하늘 · 민트 · 반투명 흰색 — 다 옅은 색이라 사진을 가리지 않아요
// 노트(StageViews)와 [노트 꾸미기] 창 미리 보기가 같이 써요.

import type React from "react";
import type { Pick } from "@/lib/types";

export type TapeShape = "center" | "corners" | "washi" | "none";
export type TapeColor = "yellow" | "pink" | "sky" | "mint" | "white";

export const TAPE_SHAPES: { id: TapeShape; label: string }[] = [
  { id: "center", label: "가운데" },
  { id: "corners", label: "양쪽 모서리" },
  { id: "washi", label: "마스킹" },
  { id: "none", label: "없음" },
];

export const TAPE_COLORS: { id: TapeColor; label: string; cls: string }[] = [
  { id: "yellow", label: "연노랑", cls: "bg-amber-200/70" },
  { id: "pink", label: "연분홍", cls: "bg-rose-200/70" },
  { id: "sky", label: "하늘", cls: "bg-sky-200/70" },
  { id: "mint", label: "민트", cls: "bg-emerald-200/70" },
  { id: "white", label: "반투명 흰색", cls: "bg-white/70 ring-1 ring-black/5" },
];

export const tapeShapeOf = (p: Pick): TapeShape => (p.noTape ? "none" : (p.tapeShape ?? "center"));
export const tapeColorOf = (p: Pick): TapeColor => p.tapeColor ?? "yellow";
/** 다시 붙일 때 쓸 모양 (뗀 뒤에도 마지막 모양을 기억해요) */
export const lastShapeOf = (p: Pick): Exclude<TapeShape, "none"> => p.tapeShape ?? "center";

const colorCls = (c: TapeColor) => TAPE_COLORS.find((x) => x.id === c)?.cls ?? TAPE_COLORS[0].cls;
/** 마스킹 테이프: 양 끝을 톱니처럼 깊게 뜯고, 흰 사선 줄무늬를 넣어 작게 보여도 가운데 한 줄과 구별돼요 */
const WASHI: React.CSSProperties = {
  clipPath: "polygon(0 0,100% 0,90% 25%,100% 50%,90% 75%,100% 100%,0 100%,10% 75%,0 50%,10% 25%)",
  backgroundImage: "repeating-linear-gradient(-45deg, rgba(255,255,255,0.55) 0 3px, transparent 3px 7px)",
};

/** 테이프 조각들 — 부모(사진 칸)가 relative여야 해요. onRemove를 주면 조각을 눌러 뗄 수 있어요 (마우스를 올리면 ×) */
export function TapePieces({ shape, color, onRemove }: { shape: Exclude<TapeShape, "none">; color: TapeColor; onRemove?: () => void }) {
  const c = `${colorCls(color)} shadow-sm`;
  const piece = (place: string, style?: React.CSSProperties, key?: string) =>
    onRemove ? (
      <button
        key={key}
        type="button"
        aria-label="테이프 떼기"
        title="테이프 떼기"
        onClick={onRemove}
        style={style}
        className={`group/tape absolute z-10 cursor-pointer before:absolute before:-inset-x-1 before:-inset-y-3 before:content-[''] ${place} ${c}`}
      >
        <span aria-hidden className="absolute -top-2 -right-2 flex h-4 w-4 items-center justify-center rounded-full bg-neutral-800 text-[10px] leading-none text-white opacity-0 transition-opacity group-focus-visible/tape:opacity-100 [@media(hover:hover)]:group-hover/tape:opacity-100">
          ×
        </span>
      </button>
    ) : (
      <span key={key} aria-hidden style={style} className={`pointer-events-none absolute z-10 ${place} ${c}`} />
    );
  if (shape === "corners")
    return (
      <>
        {piece("top-0 left-0 h-4 w-[min(3rem,40%)] -translate-x-1/3 translate-y-0.5 -rotate-[35deg]", undefined, "l")}
        {piece("top-0 right-0 h-4 w-[min(3rem,40%)] translate-x-1/3 translate-y-0.5 rotate-[35deg]", undefined, "r")}
      </>
    );
  return piece("top-0 left-1/2 h-5 w-16 -translate-x-1/2 -translate-y-1/2 -rotate-2", shape === "washi" ? WASHI : undefined);
}
