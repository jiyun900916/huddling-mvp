"use client";

// 크게 보기 창 (slices S7 · decisions D25)
// 화면 폭에 맞춰 보여 주고, 긴 캡처는 위부터 보이며 아래로 넘겨 봐요. Esc / [닫기] / 바깥 누르기로 닫혀요.

import { useEffect, useRef, useState } from "react";

export default function ImageViewer({ blob, alt, onClose }: { blob: Blob; alt: string; onClose: () => void }) {
  const [src, setSrc] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const url = URL.createObjectURL(blob);
    queueMicrotask(() => setSrc(url));
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  // Esc는 이 창만 닫아요 (뒤에 있는 픽하기 창은 그대로)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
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

  return (
    <div className="fixed inset-0 z-[60] bg-black/90" role="dialog" aria-modal="true" aria-label="크게 보기">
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

      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        className="absolute right-3 top-3 rounded-full bg-white/90 px-4 py-2 text-sm font-medium text-neutral-900 hover:bg-white"
      >
        닫기 ✕
      </button>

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
  );
}
