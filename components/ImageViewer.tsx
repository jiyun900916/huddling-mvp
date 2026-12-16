"use client";

// 크게 보기 창 (slices S7 · decisions D25)
// 화면 폭에 맞춰 보여 주고, 긴 캡처는 위부터 보이며 아래로 넘겨 봐요. Esc / [닫기] / 바깥 누르기로 닫혀요.
// 🔍 메모 (S5 · D32): pick을 주면 내가 남긴 메모를 보여 줘요
// - 기본은 그림 바로 밑 (2줄, 누르면 펼침). 넓은 화면(768px 이상)은 [⇥ 옆에 보기] / [⤓ 아래 보기], 고른 자리는 기억
// - 폰은 늘 아래 · [📝 고치기] (없으면 [📝 메모 남기기])

import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { useEditMemo } from "./PickMenu";
import { useObjectUrl } from "./useObjectUrl";
import { backFor, useClearTone } from "./useClearTone";
import { getViewerMemoSide, setViewerMemoSide, type MemoSide } from "@/lib/store";
import type { Pick } from "@/lib/types";
import { OriginLine } from "./UsageGuide";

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
  const src = useObjectUrl(blob);
  const back = backFor(useClearTone(blob)); // 투명한 검은 로고도 까만 화면에서 보이게
  const [more, setMore] = useState(false);
  const [side, setSide] = useState<MemoSide>("bottom");
  const [expanded, setExpanded] = useState(false);
  const wide = useWide();
  const editMemo = useEditMemo();
  const scrollRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const atSide = !!pick && wide && side === "side";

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
  const scrollMore = () => scrollRef.current?.scrollBy({ top: window.innerHeight * 0.8, behavior: "smooth" });
  // 메모 카드: 그림 바로 밑(폭도 그림과 같게) 또는 그림 바로 옆에 붙어 있어요.
  // 아래일 때 긴 캡처면 화면 아래에 붙어서 따라와요 (sticky)
  const memoCard = pick && (
    <section
      aria-label="메모"
      className={`rounded-xl bg-neutral-900/95 px-4 py-3 text-white shadow-lg ring-1 ring-white/15 backdrop-blur ${
        atSide ? "sticky top-0 flex w-72 shrink-0 flex-col gap-3" : "sticky bottom-0 mt-2 flex w-0 min-w-full flex-wrap items-start gap-2"
      }`}
    >
      {memo ? (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={atSide ? undefined : expanded}
          disabled={atSide}
          className={`min-w-[10rem] flex-1 text-left text-[15px] leading-relaxed whitespace-pre-wrap break-words ${
            atSide || expanded ? "" : "line-clamp-2"
          }`}
        >
          <Icon name="memo" /> {memo}
        </button>
      ) : (
        <p className="min-w-[10rem] flex-1 py-1 text-sm text-white/60">아직 메모가 없어요</p>
      )}
      {pick.origin && (
        <div className={atSide ? "" : "order-last w-full"}>
          <OriginLine origin={pick.origin} dark />
        </div>
      )}
      <div className="flex shrink-0 flex-wrap items-center gap-1">
        <button type="button" onClick={() => editMemo(pick)} className={`${btn} bg-white/10`}>
          {memo ? <><Icon name="memo" />{" 고치기"}</> : <><Icon name="memo" />{" 메모 남기기"}</>}
        </button>
        {/* 옆/아래 바꾸기는 넓은 화면에서만 (폰은 늘 아래) */}
        {wide && (
          <button type="button" onClick={() => chooseSide(atSide ? "bottom" : "side")} className={`${btn} text-white/80`}>
            {atSide ? "⤓ 아래 보기" : "⇥ 옆에 보기"}
          </button>
        )}
        {/* 아래 카드일 땐 '더 있음'을 카드 안에 (가리지 않게) */}
        {more && !atSide && (
          <button type="button" onClick={scrollMore} className={`${btn} text-white/80`}>
            ↓ 더 있음
          </button>
        )}
      </div>
    </section>
  );

  const closeOnEmpty = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/90" role="dialog" aria-modal="true" aria-label="크게 보기">
      <div
        ref={scrollRef}
        onScroll={checkMore}
        onMouseDown={closeOnEmpty}
        className="h-full overflow-y-auto px-2 py-14 sm:px-8"
      >
        <div
          onMouseDown={closeOnEmpty}
          className={`mx-auto flex w-fit max-w-full ${atSide ? "items-start gap-4" : "flex-col"}`}
        >
          {src && (
            // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
            <img
              src={src}
              alt={alt}
              onLoad={checkMore}
              style={{ background: back }}
              className={`h-auto w-auto rounded-md ${atSide ? "max-w-[calc(100vw-26rem)]" : "max-w-full"}`}
            />
          )}
          {memoCard}
        </div>
      </div>

      {more && (atSide || !pick) && (
        <button
          type="button"
          onClick={scrollMore}
          className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-white/90 px-4 py-2 text-sm text-neutral-900 shadow"
        >
          ↓ 더 있음
        </button>
      )}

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
