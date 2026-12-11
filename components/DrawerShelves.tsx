"use client";

// 📚 드로어별 보기 (slices S5 · decisions D8)
// 맨 위 📚 전체, 그 아래 드로어마다: 이름·색·픽 수 + 썸네일 두 줄 + [더보기 ▾] / [접기 ▴]
// - 줄 높이 160px · 간격 8px, 폰은 100px (D8). 썸네일은 원래 비율대로 가로 폭이 달라요.
// - 펼침·접힘은 이 브라우저에 기억해요 (새로고침 뒤에도 그대로)
// - 썸네일 한 번 누르면 열기 (S3 · D26): 링크는 새 탭, 캡처는 크게 보기. 최근 픽이 맨 앞이라 [보러 가기]로 온 픽은 늘 보여요
// - 드로어 순서는 만든 순서예요 [가정]. 드로어 이름을 누르면 드로어 화면(S6)으로 가요.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import ImageViewer from "./ImageViewer";
import PickTile from "./PickTile";
import DrawerBundles from "./DrawerBundles";
import { getHomeView, getOpenShelves, setHomeView, setShelfOpen, type HomeView } from "@/lib/store";
import type { Drawer, Pick } from "@/lib/types";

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
        {color ? (
          // 드로어 이름을 누르면 드로어 화면으로 (S6)
          <Link
            href={`/drawer/${id}`}
            className="flex min-w-0 items-center gap-1 rounded hover:underline focus-visible:outline-2"
          >
            <h2 className="min-w-0 truncate font-semibold">{name}</h2>
            <span className="shrink-0 text-sm text-neutral-400">{picks.length}</span>
            <span className="shrink-0 text-neutral-400" aria-hidden>
              ›
            </span>
          </Link>
        ) : (
          <>
            <h2 className="min-w-0 truncate font-semibold">{name}</h2>
            <span className="shrink-0 text-sm text-neutral-400">{picks.length}</span>
          </>
        )}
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
              <PickTile key={p.id} pick={p} highlight={p.id === highlightId} onView={onView} mode="row" />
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
  const [view, setView] = useState<HomeView | null>(null); // null = 아직 불러오는 중 (깜빡임 방지)

  useEffect(() => {
    getOpenShelves().then(setOpenIds);
    getHomeView()
      .then(setView)
      .catch(() => setView("shelves"));
  }, []);

  const choose = (v: HomeView) => {
    setView(v);
    void setHomeView(v);
  };

  const toggle = useCallback((id: string, open: boolean) => {
    setOpenIds((prev) => (open ? [...new Set([...prev, id])] : prev.filter((x) => x !== id)));
    void setShelfOpen(id, open);
  }, []);

  const byDrawer = new Map<string, Pick[]>();
  for (const p of picks) for (const id of p.drawerIds) byDrawer.set(id, [...(byDrawer.get(id) ?? []), p]);

  if (view === null) return null;

  // 🧱 줄 보기 / 📔 묶음 보기 (S34) — 고른 보기는 기억해요
  const switcher = (
    <div className="flex items-center justify-end gap-1" role="group" aria-label="보기 바꾸기">
      {(
        [
          ["shelves", "🧱 줄 보기"],
          ["bundles", "📔 묶음 보기"],
        ] as const
      ).map(([v, label]) => (
        <button
          key={v}
          type="button"
          aria-pressed={view === v}
          onClick={() => choose(v)}
          className={`rounded-full px-3 py-1.5 text-sm ${
            view === v ? "bg-neutral-900 text-white" : "text-neutral-600 hover:bg-neutral-100"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  if (view === "bundles") {
    return (
      <div className="flex w-full max-w-5xl flex-col gap-5">
        {switcher}
        <DrawerBundles picks={picks} drawers={drawers} />
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-5xl flex-col gap-8">
      <div className="-mb-4">{switcher}</div>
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
