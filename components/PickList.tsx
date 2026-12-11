"use client";

// 픽을 이미지 카드로 보여 줘요 (slices S1·S2·S7). 드로어별 보기는 S5에서.
// - 캡처 픽은 한 번 누르면 크게 보기 (S7 · D25). 링크 픽 열기는 S3에서 붙여요.
// - 썸네일이 없으면(사이트가 막았거나 아직 불러오는 중) 사이트 이름 카드로 보여요.

import { useEffect, useState } from "react";
import ImageViewer from "./ImageViewer";
import type { Drawer, Pick } from "@/lib/types";

function Thumb({ pick }: { pick: Pick }) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!pick.thumb) return;
    const url = URL.createObjectURL(pick.thumb);
    queueMicrotask(() => setSrc(url));
    return () => URL.revokeObjectURL(url);
  }, [pick.thumb]);

  if (pick.thumb && src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
      <img
        src={src}
        alt={pick.title || pick.memo || pick.siteName}
        className={`h-full w-full object-cover ${pick.kind === "image" ? "object-top" : ""}`}
      />
    );
  }

  const loading = !pick.previewAt;
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-neutral-100 p-3 text-center">
      <span className="text-3xl font-semibold text-neutral-300" aria-hidden>
        {pick.siteName.slice(0, 1).toUpperCase()}
      </span>
      <span className="line-clamp-1 text-xs text-neutral-400">
        {loading ? "이미지 불러오는 중…" : pick.siteName}
      </span>
    </div>
  );
}

function dateLabel(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

export default function PickList({
  picks,
  drawers,
}: {
  picks: Pick[];
  drawers: Drawer[];
}) {
  const byId = new Map(drawers.map((d) => [d.id, d]));
  const [viewing, setViewing] = useState<Pick | null>(null);

  return (
    <>
      <ul
        className="grid w-full max-w-4xl grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
        aria-label="내 픽"
      >
        {picks.map((p) => (
          <li
            key={p.id}
            className="min-w-0 overflow-hidden rounded-xl border border-neutral-200 bg-white"
          >
            {p.kind === "image" && p.image ? (
              <button
                type="button"
                onClick={() => setViewing(p)}
                aria-label="캡처 크게 보기"
                className="block aspect-[4/3] w-full overflow-hidden bg-neutral-100"
              >
                <Thumb pick={p} />
              </button>
            ) : (
              <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-100">
                <Thumb pick={p} />
              </div>
            )}
            <div className="px-3 py-2">
              <p
                className="line-clamp-2 text-sm font-medium leading-snug"
                title={p.title || p.url}
              >
                {p.kind === "image"
                  ? `캡처 · ${dateLabel(p.createdAt)}`
                  : p.title || p.siteName}
              </p>
              <div className="mt-1 flex min-w-0 items-center justify-between gap-2">
                <span className="min-w-0 truncate text-xs text-neutral-500">
                  {p.siteName}
                </span>
                <span className="flex shrink-0 gap-1">
                  {p.drawerIds.map((id) => {
                    const d = byId.get(id);
                    return d ? (
                      <span
                        key={id}
                        className="flex max-w-24 items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] text-neutral-600"
                      >
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: d.color }}
                          aria-hidden
                        />
                        <span className="truncate">{d.name}</span>
                      </span>
                    ) : null;
                  })}
                </span>
              </div>
              {p.memo && (
                <p className="mt-1 line-clamp-2 text-xs text-neutral-700">
                  📝 {p.memo}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      {viewing?.image && (
        <ImageViewer
          blob={viewing.image}
          alt={viewing.memo || "캡처"}
          onClose={() => setViewing(null)}
        />
      )}
    </>
  );
}
