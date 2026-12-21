"use client";
// 🎀 노트 꾸미기 창 (D294): 자료 메뉴(⋮) › 검토 › [노트 꾸미기]
// 테이프 모양 · (마스킹이면) 무늬 · 색을 고르면 바로 노트에 반영돼요 (미리 보기도 같이 바뀜). [완료]로 닫아요.

import { useEffect, useState } from "react";
import type { Pick } from "@/lib/types";
import { setPickTapeStyle } from "@/lib/store";
import { BTN_MAIN } from "./ui";
import { TAPE_COLORS, TAPE_PATTERNS, TAPE_SHAPES, TapePieces, lastShapeOf, tapeColorOf, tapePatternOf, tapeShapeOf, type TapeColor, type TapePattern, type TapeShape } from "./NoteTape";

/** 미리 보기용 작은 사진 칸 (노트 종이 위 회색 사진) */
function Mini({ shape, color, pattern, size = "sm" }: { shape: TapeShape; color: TapeColor; pattern: TapePattern; size?: "sm" | "lg" }) {
  return (
    <span className={`flex items-center justify-center rounded-lg bg-[#fbfaf6] ${size === "lg" ? "h-32 w-full" : "h-14 w-full"}`}>
      <span className={`relative block rounded-[3px] bg-neutral-300 ${size === "lg" ? "h-20 w-28" : "h-8 w-12 scale-[0.7]"}`}>
        {shape !== "none" && <TapePieces shape={shape} color={color} pattern={pattern} compact={size === "sm"} />}
      </span>
    </span>
  );
}

export default function NoteDecorDialog({ pick, onClose }: { pick: Pick; onClose: () => void }) {
  const [shape, setShape] = useState<TapeShape>(tapeShapeOf(pick));
  const [color, setColor] = useState<TapeColor>(tapeColorOf(pick));
  const [pattern, setPattern] = useState<TapePattern>(tapePatternOf(pick));
  const save = (s: TapeShape, c: TapeColor, pt: TapePattern = pattern) => {
    setShape(s);
    setColor(c);
    setPattern(pt);
    void setPickTapeStyle(pick.id, { shape: s, color: c, pattern: pt });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const shown = shape === "none" ? lastShapeOf(pick) : shape;
  return (
    <div className="dim-in fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/25 p-4 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="노트 꾸미기"
        onClick={(e) => e.stopPropagation()}
        className="rise-in flex w-full max-w-sm flex-col gap-4 rounded-2xl bg-white p-5 shadow-xl"
      >
        <h2 className="text-base font-semibold">노트 꾸미기</h2>
        <Mini shape={shape} color={color} pattern={pattern} size="lg" />

        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-medium text-neutral-500">테이프 모양</h3>
          <div role="radiogroup" aria-label="테이프 모양" className="grid grid-cols-4 gap-2">
            {TAPE_SHAPES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={shape === s.id}
                onClick={() => save(s.id, color)}
                className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 pb-2 text-xs ${shape === s.id ? "border-ink bg-neutral-50 font-medium text-neutral-900" : "border-neutral-200 text-neutral-600 hover:border-neutral-400 hover:bg-neutral-50"}`}
              >
                <Mini shape={s.id} color={color} pattern={pattern} />
                {s.label}
              </button>
            ))}
          </div>
        </section>

        {shape === "washi" && (
          <section className="flex flex-col gap-2">
            <h3 className="text-xs font-medium text-neutral-500">마스킹 무늬</h3>
            <div role="radiogroup" aria-label="마스킹 무늬" className="grid grid-cols-2 gap-2">
              {TAPE_PATTERNS.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  role="radio"
                  aria-checked={pattern === pt.id}
                  onClick={() => save("washi", color, pt.id)}
                  className={`flex min-h-11 items-center gap-3 rounded-lg border px-3 py-1.5 text-xs ${pattern === pt.id ? "border-ink bg-neutral-50 font-medium text-neutral-900" : "border-neutral-200 text-neutral-600 hover:border-neutral-400 hover:bg-neutral-50"}`}
                >
                  <span className="relative block h-0 w-16 shrink-0">
                    <TapePieces shape="washi" color={color} pattern={pt.id} />
                  </span>
                  {pt.label}
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-medium text-neutral-500">색</h3>
          <div role="radiogroup" aria-label="테이프 색" className="flex gap-1">
            {TAPE_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={color === c.id}
                aria-label={c.label}
                title={c.label}
                onClick={() => save(shape === "none" ? shown : shape, c.id)}
                className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-neutral-100"
              >
                <span className={`block h-7 w-7 rounded-full ${c.cls} ${color === c.id ? "outline-2 outline-offset-2 outline-ink" : ""}`} />
              </button>
            ))}
          </div>
          <p className="text-xs text-neutral-500">고르면 바로 노트에 반영돼요. 사진 위 테이프를 눌러 떼고, 뗀 자리를 눌러 다시 붙일 수도 있어요.</p>
        </section>

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className={BTN_MAIN}>
            완료
          </button>
        </div>
      </div>
    </div>
  );
}
