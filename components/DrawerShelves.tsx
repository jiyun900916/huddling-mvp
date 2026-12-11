"use client";

// 📚 드로어별 보기 (slices S5 · decisions D8)
// 맨 위 📚 전체, 그 아래 드로어마다: 이름·색·픽 수 + 썸네일 두 줄 + [더보기 ▾] / [접기 ▴]
// - 줄 높이 160px · 간격 8px, 폰은 100px (D8). 썸네일은 원래 비율대로 가로 폭이 달라요.
// - 펼침·접힘은 이 브라우저에 기억해요 (새로고침 뒤에도 그대로)
// - 썸네일 한 번 누르면 열기 (S3 · D26): 링크는 새 탭, 캡처는 크게 보기. 최근 픽이 맨 앞이라 [보러 가기]로 온 픽은 늘 보여요
// - 드로어 순서는 만든 순서예요 [가정]. 드로어 화면(S6)은 이름을 누르면 가도록 나중에 이어요.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import ImageViewer from "./ImageViewer";
import { getOpenShelves, markOpened, setShelfOpen } from "@/lib/store";
import type { Drawer, Pick } from "@/lib/types";

function useObjectUrl(blob: Blob | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    queueMicrotask(() => setUrl(u));
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return blob ? url : null;
}

const label = (p: Pick) => (p.kind === "image" ? p.memo || "캡처" : p.title || p.siteName);

function Tile({ pick, highlight, onView }: { pick: Pick; highlight: boolean; onView: (p: Pick) => void }) {
  const src = useObjectUrl(pick.thumb);
  const inner = src ? (
    // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
    <img src={src} alt="" className="block h-full w-auto max-w-none" />
  ) : (
    <span className="flex h-full w-[133px] flex-col items-center justify-center gap-1 bg-neutral-100 p-2 text-center sm:w-[213px]">
      <span className="text-2xl font-semibold text-neutral-300">{pick.siteName.slice(0, 1).toUpperCase()}</span>
      <span className="line-clamp-2 text-[11px] text-neutral-500">{pick.previewAt ? label(pick) : "불러오는 중…"}</span>
    </span>
  );
  const cls = `group/tile relative block h-[100px] shrink-0 overflow-hidden rounded-lg bg-neutral-100 outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 sm:h-[160px] ${
    highlight ? "ring-4 ring-amber-300" : ""
  }`;
  const caption = (
    <span className="pointer-events-none absolute inset-x-0 bottom-0 hidden truncate bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-4 text-left text-[11px] text-white group-hover/tile:block group-focus-visible/tile:block">
      {label(pick)}
    </span>
  );

  return pick.kind === "image" ? (
    <button
      type="button"
      data-pick-id={pick.id}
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
      data-pick-id={pick.id}
      onClick={() => void markOpened(pick.id)}
      title={pick.url}
      aria-label={`${label(pick)} — 새 탭으로 열기`}
      className={cls}
    >
      {inner}
      {caption}
    </a>
  );
}

function Shelf({
  id,
  name,
  color,
  picks,
  open,
  onToggle,
  highlightId,
  onView,
}: {
  id: string;
  name: string;
  color?: string;
  picks: Pick[];
  open: boolean;
  onToggle: (id: string, open: boolean) => void;
  highlightId?: string | null;
  onView: (p: Pick) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);

  // 두 줄을 넘는지 재요 (썸네일이 늦게 뜨거나 화면 폭이 바뀌어도 다시 재요)
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      const rowH = window.innerWidth >= 640 ? 160 : 100;
      setOverflows(el.scrollHeight > rowH * 2 + 8 + 2);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [picks.length]);

  return (
    <section className="w-full" aria-label={`${name} 드로어`}>
      <header className="mb-2 flex items-center gap-2">
        {color ? (
          <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
        ) : (
          <span aria-hidden>📚</span>
        )}
        <h2 className="min-w-0 truncate font-semibold">{name}</h2>
        <span className="shrink-0 text-sm text-neutral-400">{picks.length}</span>
      </header>

      {picks.length === 0 ? (
        <p className="text-sm text-neutral-400">아직 픽이 없어요</p>
      ) : (
        <>
          <div
            ref={boxRef}
            className={`flex flex-wrap gap-2 overflow-hidden ${open ? "" : "max-h-[208px] sm:max-h-[328px]"}`}
          >
            {picks.map((p) => (
              <Tile key={p.id} pick={p} highlight={p.id === highlightId} onView={onView} />
            ))}
          </div>
          {(overflows || open) && (
            <button
              type="button"
              onClick={() => onToggle(id, !open)}
              aria-expanded={open}
              className="mt-2 rounded-full px-3 py-1 text-sm text-neutral-600 hover:bg-neutral-100"
            >
              {open ? "접기 ▴" : "더보기 ▾"}
            </button>
          )}
        </>
      )}
    </section>
  );
}

export default function DrawerShelves({
  picks,
  drawers,
  highlightId,
}: {
  picks: Pick[];
  drawers: Drawer[];
  highlightId?: string | null;
}) {
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [viewing, setViewing] = useState<Pick | null>(null);

  useEffect(() => {
    getOpenShelves().then(setOpenIds);
  }, []);

  const toggle = useCallback((id: string, open: boolean) => {
    setOpenIds((prev) => (open ? [...new Set([...prev, id])] : prev.filter((x) => x !== id)));
    void setShelfOpen(id, open);
  }, []);

  const byDrawer = new Map<string, Pick[]>();
  for (const p of picks) for (const id of p.drawerIds) byDrawer.set(id, [...(byDrawer.get(id) ?? []), p]);

  return (
    <div className="flex w-full max-w-5xl flex-col gap-8">
      <Shelf
        id="all"
        name="전체"
        picks={picks}
        open={openIds.includes("all")}
        onToggle={toggle}
        highlightId={highlightId}
        onView={setViewing}
      />
      {drawers.map((d) => (
        <Shelf
          key={d.id}
          id={d.id}
          name={d.name}
          color={d.color}
          picks={byDrawer.get(d.id) ?? []}
          open={openIds.includes(d.id)}
          onToggle={toggle}
          highlightId={highlightId}
          onView={setViewing}
        />
      ))}
      {viewing?.image && (
        <ImageViewer blob={viewing.image} alt={viewing.memo || "캡처"} onClose={() => setViewing(null)} />
      )}
    </div>
  );
}
