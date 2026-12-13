"use client";

// ✍️ 스티커 글씨를 눌러서 고치기 (slices S65 · decisions D101)
// - PC: 누른 글씨 자리에 바로 쓰는 칸 · Tab = 다음 칸 · Enter = 끝 · Esc = 없던 일
// - 폰처럼 보드가 많이 줄어든 화면: 아래에 큰 칸들이 한꺼번에 (글씨 16px — 아이폰 확대 방지)

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { StickerItem } from "@/lib/types";
import CloseX from "./CloseX";
import { fitLines, slotInk } from "./OfficeStickers";
import { mainColor, slotsOf, stickerOf, wordsOf } from "./Stickers";

export default function StickerWords({ item, at, scale, onSpot, onDone }: { item: StickerItem; at: number; scale: number; onSpot: (at: number) => void; onDone: (words: string[] | null) => void }) {
  const slots = slotsOf(item);
  const [words, setWords] = useState(() => wordsOf(item));
  const rootRef = useRef<HTMLDivElement>(null);
  const ended = useRef(false); // Enter 뒤에 오는 blur가 한 번 더 저장하지 않게
  const s = (item.w / stickerOf(item.name).w) * scale;
  const phone = scale < 0.5;

  const end = (save: boolean) => {
    if (ended.current) return;
    ended.current = true;
    onDone(save ? words : null);
  };
  const keys = (e: React.KeyboardEvent, i: number) => {
    e.stopPropagation(); // 보드 단축키가 안 먹게
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape") end(false);
    if (e.key === "Enter") {
      e.preventDefault();
      end(true);
    }
    if (e.key === "Tab" && !phone && slots.length > 1) {
      e.preventDefault();
      onSpot((i + (e.shiftKey ? slots.length - 1 : 1)) % slots.length);
    }
  };
  const change = (i: number, v: string) => setWords(words.map((w, k) => (k === i ? [...v].slice(0, slots[i].max).join("") : w)));

  useEffect(() => {
    const el = rootRef.current?.querySelector<HTMLInputElement>(`[data-spot="${at}"]`);
    el?.focus();
    el?.select();
  }, [at, phone]);

  const field = (i: number, cls: string, style?: React.CSSProperties) => (
    <input
      key={i}
      data-spot={i}
      value={words[i] ?? ""}
      aria-label={`스티커 글${slots.length > 1 ? ` ${i + 1}` : ""}`}
      placeholder={slots[i].init || "적어 보세요"}
      onChange={(e) => change(i, e.target.value)}
      onKeyDown={(e) => keys(e, i)}
      className={cls}
      style={style}
    />
  );
  const left = (e: React.FocusEvent) => {
    if (e.relatedTarget instanceof Node && rootRef.current?.contains(e.relatedTarget)) return;
    // Tab으로 칸을 바꾸면 쓰던 칸이 사라지면서 나가요. 다음 칸에 들어간 뒤에 봐요
    requestAnimationFrame(() => {
      if (!rootRef.current?.contains(document.activeElement)) end(true);
    });
  };

  if (phone)
    return createPortal(
      <div
        ref={rootRef}
        role="dialog"
        aria-label="스티커 글 고치기"
        className="fixed inset-x-0 bottom-0 z-50 flex max-h-[60dvh] flex-col gap-2 rounded-t-2xl bg-white p-3 shadow-[0_-8px_24px_rgba(0,0,0,0.12)]"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onBlur={left}
      >
        <div className="flex shrink-0 items-center justify-between">
          <span className="px-1 text-sm font-medium">스티커 글</span>
          <button type="button" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => end(true)} className="ml-auto rounded-full bg-neutral-900 px-4 py-1.5 text-sm text-white">
            완료
          </button>
          <CloseX keep onClose={() => end(false)} className="ml-1" />
        </div>
        <div className={`grid gap-1.5 overflow-y-auto p-0.5 ${slots.length > 6 ? "grid-cols-2" : ""}`}>
          {slots.map((_, i) => field(i, "w-full min-w-0 rounded-lg border border-neutral-200 p-2 text-base outline-none focus:border-neutral-500"))}
        </div>
      </div>,
      document.body,
    );

  const slot = slots[at];
  if (!slot) return null;
  const size = Math.max(12, fitLines(slot, words[at] ?? "").size * s);
  const h = Math.max(Math.min(slot.h, slot.wrap ? 34 : slot.h) * s, size * 1.3);
  const top = slot.v === "top" ? slot.y * s : slot.v === "bottom" ? (slot.y + slot.h) * s - h : (slot.y + slot.h / 2) * s - h / 2;
  return (
    <div
      ref={rootRef}
      className="absolute z-10"
      style={{ left: slot.x * s, top, width: Math.max(slot.w * s, 48), height: h }}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onBlur={left}
    >
      {field(at, "h-full w-full rounded bg-transparent p-0 leading-none outline-none ring-2 ring-sky-500", {
        fontSize: size,
        fontWeight: slot.weight ?? 700,
        fontFamily: '"Pretendard Variable", sans-serif',
        textAlign: slot.align ?? "center",
        color: slotInk(slot, mainColor(item)),
      })}
    </div>
  );
}
