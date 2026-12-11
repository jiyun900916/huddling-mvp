"use client";

// 썸네일 한 칸 (slices S5 · S6) — 홈 드로어별 보기와 드로어 화면이 같이 써요.
// 한 번 누르면 열기 (S3 · D26): 링크는 새 탭, 캡처는 크게 보기. 마우스를 올리면 제목이 보여요.
// - mode "row": 줄 높이만 정해 두고 가로는 원래 비율대로 (S5 두 줄 보기)
// - mode "box": 줄 맞춤 계산이 정한 자리·크기에 꽉 채워요 (S6)
// - 구석 [⋯]와 우클릭은 같은 메뉴예요 (S31 · D26). PC는 마우스를 올리면 보이고, 폰은 늘 보여요

import { useEffect, useState, type CSSProperties } from "react";
import { PickMenuButton, menuHandlers, usePickMenu } from "./PickMenu";
import { markOpened } from "@/lib/store";
import type { Pick } from "@/lib/types";

export function useObjectUrl(blob: Blob | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    queueMicrotask(() => setUrl(u));
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return blob ? url : null;
}

export const pickLabel = (p: Pick) => (p.kind === "image" ? p.memo || "캡처" : p.title || p.siteName);
const captionOf = (p: Pick) => (p.kind === "link" && p.memo ? `${pickLabel(p)} · 📝 ${p.memo}` : pickLabel(p));

export default function PickTile({
  pick,
  highlight,
  onView,
  mode,
  style,
}: {
  pick: Pick;
  highlight?: boolean;
  onView: (p: Pick) => void;
  mode: "row" | "box";
  style?: CSSProperties;
}) {
  const src = useObjectUrl(pick.thumb);
  const openMenu = usePickMenu();
  const inner = src ? (
    // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
    <img
      src={src}
      alt=""
      className={mode === "row" ? "block h-full w-auto max-w-none" : "block h-full w-full object-cover"}
    />
  ) : (
    <span
      className={`flex h-full flex-col items-center justify-center gap-1 bg-neutral-100 p-2 text-center ${
        mode === "row" ? "w-[133px] sm:w-[213px]" : "w-full"
      }`}
    >
      <span className="text-2xl font-semibold text-neutral-300">{pick.siteName.slice(0, 1).toUpperCase()}</span>
      <span className="line-clamp-2 text-[11px] text-neutral-500">{pick.previewAt ? pickLabel(pick) : "불러오는 중…"}</span>
    </span>
  );
  const wrapCls = `group/tile rounded-lg ${
    mode === "row" ? "relative h-[100px] shrink-0 sm:h-[160px]" : "absolute"
  } ${highlight ? "ring-4 ring-amber-300" : ""}`;
  const cls = `relative block h-full ${mode === "box" ? "w-full" : ""} overflow-hidden rounded-lg bg-neutral-100 outline-none focus-visible:ring-2 focus-visible:ring-neutral-900`;
  const caption = (
    <span className="pointer-events-none absolute inset-x-0 bottom-0 hidden truncate bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-4 text-left text-[11px] text-white group-hover/tile:block group-focus-visible/tile:block">
      {captionOf(pick)}
    </span>
  );

  const opener =
    pick.kind === "image" ? (
      <button
      type="button"
      onClick={() => {
        onView(pick);
        void markOpened(pick.id);
      }}
      aria-label={`캡처 크게 보기${pick.memo ? `: ${pick.memo}` : ""}`}
      className={cls}
    >
      {inner}
      {caption}
    </button>
  ) : (
    <a
      href={pick.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => void markOpened(pick.id)}
      title={pick.url}
      aria-label={`${pickLabel(pick)} — 새 탭으로 열기`}
      className={cls}
    >
      {inner}
      {caption}
    </a>
  );

  return (
    <div data-pick-id={pick.id} className={wrapCls} style={style} {...menuHandlers(openMenu, pick)}>
      {opener}
      <PickMenuButton
        pick={pick}
        className="absolute right-1 top-1 h-7 w-7 text-sm sm:opacity-0 sm:group-hover/tile:opacity-100 sm:focus-visible:opacity-100 sm:group-focus-within/tile:opacity-100"
      />
    </div>
  );
}
