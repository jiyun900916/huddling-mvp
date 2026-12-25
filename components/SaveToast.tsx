"use client";

// 저장 알림 (slices S1b · decisions D31-1)
// "OO 공모전에 픽했어요 [보러 가기]" — 3초 뒤 저절로 사라져요. 마우스를 올리면 기다려 줘요.

import { useEffect, useState } from "react";

export interface SavedNotice {
  key: string; // 알림마다 달라요 (같은 알림이 연달아 와도 3초를 새로 세요)
  pickId: string;
  drawerId: string;
  drawerName: string;
}

const SHOW_MS = 3000;

export default function SaveToast({
  notice,
  onGo,
  onDone,
}: {
  notice: SavedNotice;
  onGo: (notice: SavedNotice) => void;
  onDone: () => void;
}) {
  const [hover, setHover] = useState(false);

  useEffect(() => {
    if (hover) return;
    const t = setTimeout(onDone, SHOW_MS);
    return () => clearTimeout(t);
  }, [notice.key, hover, onDone]);

  return (
    <div
      role="status"
      aria-live="polite"
      // 마우스를 올렸을 때만 기다려 줘요. 폰은 마지막으로 누른 자리가 '올린 것'처럼 남아서 알림이 안 사라질 수 있어요
      onPointerEnter={(e) => e.pointerType === "mouse" && matchMedia("(hover: hover)").matches && setHover(true)}
      onPointerLeave={() => setHover(false)}
      data-toast
      data-lift className="fixed inset-x-0 bottom-5 z-40 mx-auto flex w-[calc(100%-2rem)] max-w-md items-center justify-between gap-3 rounded-2xl bg-neutral-900 px-4 py-3 text-sm text-white shadow-lg"
    >
      <span className="min-w-0 truncate">
        <b className="font-semibold">{notice.drawerName}</b>에 담았어요
      </span>
      <button
        type="button"
        onClick={() => onGo(notice)}
        className="shrink-0 rounded-lg bg-white/15 px-3 py-1.5 font-medium hover:bg-white/25"
      >
        보러 가기
      </button>
    </div>
  );
}
