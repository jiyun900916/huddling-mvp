"use client";

// 📔 묶음 보기 (slices S34)
// 드로어마다 스크랩북 한 권처럼: 표지 한 장 + 뒤에 종이가 쌓인 모양 + 이름·색·픽 수
// - 표지: 직접 고른 픽(coverPickId), 없거나 지운 픽이면 가장 최근 픽
// - 누르면 드로어 화면(S6) · 직접 고른 표지면 [⋯] → [↺ 자동 표지로 되돌리기]

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { pickLabel, useObjectUrl } from "./PickTile";
import { setDrawerCover } from "@/lib/store";
import type { Drawer, Pick } from "@/lib/types";

/** 표지로 보여 줄 픽 (picks는 최근 것부터) */
export function coverOf(drawer: Drawer, picks: Pick[]): { pick: Pick | null; chosen: boolean } {
  const chosen = drawer.coverPickId ? picks.find((p) => p.id === drawer.coverPickId) : undefined;
  return chosen ? { pick: chosen, chosen: true } : { pick: picks[0] ?? null, chosen: false };
}

function Bundle({ drawer, picks }: { drawer: Drawer; picks: Pick[] }) {
  const { pick, chosen } = coverOf(drawer, picks);
  const src = useObjectUrl(pick?.thumb);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    menuRef.current?.querySelector("button")?.focus();
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", close);
    };
  }, [menu]);

  return (
    <li className="group/bundle relative" data-drawer-id={drawer.id}>
      <Link href={`/drawer/${drawer.id}`} className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-neutral-900">
        {/* 뒤에 쌓인 종이 두 장 (스크랩북 느낌) */}
        <div className="relative aspect-[4/3]">
          {picks.length > 1 && (
            <span
              aria-hidden
              className="absolute inset-0 translate-x-2 translate-y-1 rotate-[5deg] rounded-xl border border-neutral-200"
              style={{ background: `${drawer.color}55` }}
            />
          )}
          {picks.length > 2 && (
            <span
              aria-hidden
              className="absolute inset-0 -translate-x-1.5 translate-y-1 -rotate-[3deg] rounded-xl border border-neutral-300 bg-white shadow-sm"
            />
          )}
          <span className="absolute inset-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100 shadow-sm transition group-hover/bundle:-translate-y-0.5 group-hover/bundle:shadow-md">
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
              <img src={src} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full flex-col items-center justify-center gap-1 p-3 text-center">
                <span className="text-3xl font-semibold" style={{ color: drawer.color }}>
                  {pick ? pick.siteName.slice(0, 1).toUpperCase() : "📔"}
                </span>
                <span className="line-clamp-2 text-xs text-neutral-500">{pick ? pickLabel(pick) : "아직 픽이 없어요"}</span>
              </span>
            )}
            {/* 책등처럼 드로어 색 띠 */}
            <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: drawer.color }} />
          </span>
        </div>
        <span className="mt-2.5 flex items-center gap-1.5 px-0.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: drawer.color }} aria-hidden />
          <span className="min-w-0 truncate text-sm font-semibold">{drawer.name}</span>
          <span className="shrink-0 text-sm text-neutral-400">{picks.length}</span>
          {chosen && (
            <span className="shrink-0 text-xs text-neutral-400" title="직접 고른 표지">
              📌
            </span>
          )}
        </span>
      </Link>

      {chosen && (
        <>
          <button
            type="button"
            aria-label="묶음 메뉴"
            aria-haspopup="menu"
            onClick={() => setMenu((v) => !v)}
            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-base leading-none text-neutral-700 shadow-sm hover:bg-white"
          >
            ⋯
          </button>
          {menu && (
            <div
              ref={menuRef}
              role="menu"
              className="absolute right-2 top-11 z-30 w-48 rounded-xl border border-neutral-200 bg-white p-1 shadow-lg"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenu(false);
                  void setDrawerCover(drawer.id, null);
                }}
                className="w-full rounded-lg px-3 py-2 text-left text-sm outline-none hover:bg-neutral-100 focus:bg-neutral-100"
              >
                ↺ 자동 표지로 되돌리기
              </button>
            </div>
          )}
        </>
      )}
    </li>
  );
}

export default function DrawerBundles({ picks, drawers }: { picks: Pick[]; drawers: Drawer[] }) {
  const byDrawer = new Map<string, Pick[]>();
  for (const p of picks) for (const id of p.drawerIds) byDrawer.set(id, [...(byDrawer.get(id) ?? []), p]);

  return (
    <ul className="grid w-full grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 lg:grid-cols-4" aria-label="드로어 묶음">
      {drawers.map((d) => (
        <Bundle key={d.id} drawer={d} picks={byDrawer.get(d.id) ?? []} />
      ))}
    </ul>
  );
}
