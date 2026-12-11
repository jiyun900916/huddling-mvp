"use client";

// 크게 보기 창 (slices S7 · decisions D25)
// 화면 폭에 맞춰 보여 주고, 긴 캡처는 위부터 보이며 아래로 넘겨 봐요. Esc / [닫기] / 바깥 누르기로 닫혀요.
// 🔍 메모 (S5 · D32): pick을 주면 내가 남긴 메모를 보여 줘요
// - 기본은 아래 (2줄, 누르면 펼침). 넓은 화면(768px 이상)은 [⇥ 옆에 보기] / [⤓ 아래 보기], 고른 자리는 기억
// - 폰은 늘 아래 · [📝 고치기] (없으면 [📝 메모 남기기])

import { useEffect, useRef, useState } from "react";
import { useEditMemo } from "./PickMenu";
import { getViewerMemoSide, setViewerMemoSide, type MemoSide } from "@/lib/store";
import type { Pick } from "@/lib/types";

function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia("(min-width: 768px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const on = () => setWide(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

export default function ImageViewer({
  blob,
  alt,
  onClose,
  pick,
}: {
  blob: Blob;
  alt: string;
  onClose: () => void;
  pick?: Pick; // 있으면 메모 칸을 보여 줘요 (픽하기 창 미리보기에는 없음)
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [side, setSide] = useState<MemoSide>("bottom");
  const [expanded, setExpanded] = useState(false);
  const wide = useWide();
  const editMemo = useEditMemo();
  const scrollRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const atSide = !!pick && wide && side === "side";

  useEffect(() => {
    const url = URL.createObjectURL(blob);
    queueMicrotask(() => setSrc(url));
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  useEffect(() => {
    if (pick) getViewerMemoSide().then(setSide);
  }, [pick]);

  // Esc는 이 창만 닫아요 (뒤에 있는 픽하기 창은 그대로). 위에 메모 고치기 창이 떠 있으면 그 창이 먼저
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("[data-over-viewer]")) return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    closeRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  function checkMore() {
    const el = scrollRef.current;
    if (el) setMore(el.scrollTop + el.clientHeight < el.scrollHeight - 8);
  }

  // 메모 자리가 바뀌면 보이는 넓이가 달라져요
  useEffect(() => {
    checkMore();
  }, [atSide, expanded]);

  const chooseSide = (s: MemoSide) => {
    setSide(s);
    void setViewerMemoSide(s);
  };

  const memo = pick?.memo ?? "";
  const btn = "rounded-full px-3 py-1.5 text-sm hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white";
  const memoPanel = pick && (
    <section
      aria-label="메모"
      className={
        atSide
          ? "flex w-80 shrink-0 flex-col gap-3 overflow-y-auto border-l border-white/10 bg-neutral-900 px-5 pb-5 pt-16 text-white"
          : "shrink-0 border-t border-white/10 bg-neutral-900/95 px-4 py-3 text-white sm:px-8"
      }
    >
      <div className={atSide ? "flex flex-col gap-3" : "mx-auto flex max-w-3xl items-start gap-3"}>
        {memo ? (
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            aria-expanded={atSide ? undefined : expanded}
            disabled={atSide}
            className={`min-w-0 flex-1 text-left text-[15px] leading-relaxed whitespace-pre-wrap break-words ${
              atSide || expanded ? "" : "line-clamp-2"
            }`}
          >
            📝 {memo}
          </button>
        ) : (
          <p className="min-w-0 flex-1 text-sm text-white/60">아직 메모가 없어요</p>
        )}
        <div className={`flex shrink-0 items-center gap-1 ${atSide ? "flex-wrap" : ""}`}>
          <button type="button" onClick={() => editMemo(pick)} className={`${btn} bg-white/10`}>
            {memo ? "📝 고치기" : "📝 메모 남기기"}
          </button>
          {/* 옆/아래 바꾸기는 넓은 화면에서만 (폰은 늘 아래) */}
          {wide && (
            <button
              type="button"
              onClick={() => chooseSide(atSide ? "bottom" : "side")}
              className={`${btn} text-white/80`}
            >
              {atSide ? "⤓ 아래 보기" : "⇥ 옆에 보기"}
            </button>
          )}
        </div>
      </div>
    </section>
  );

  return (
    <div
      className={`fixed inset-0 z-[60] flex bg-black/90 ${atSide ? "flex-row" : "flex-col"}`}
      role="dialog"
      aria-modal="true"
      aria-label="크게 보기"
    >
      <div className="relative min-h-0 min-w-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={checkMore}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="h-full overflow-y-auto px-2 py-14 sm:px-8"
        >
          {src && (
            // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
            <img src={src} alt={alt} onLoad={checkMore} className="mx-auto h-auto w-auto max-w-full rounded-md" />
          )}
        </div>

        {more && (
          <button
            type="button"
            onClick={() => scrollRef.current?.scrollBy({ top: window.innerHeight * 0.8, behavior: "smooth" })}
            className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-white/90 px-4 py-2 text-sm text-neutral-900 shadow"
          >
            ↓ 더 있음
          </button>
        )}
      </div>

      {memoPanel}

      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        className="absolute right-3 top-3 rounded-full bg-white/90 px-4 py-2 text-sm font-medium text-neutral-900 hover:bg-white"
      >
        닫기 ✕
      </button>
    </div>
  );
}
