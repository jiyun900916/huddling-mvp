"use client";

// 📔 묶음 보기 (slices S34)
// 드로어마다 스크랩북 한 권처럼: 표지 한 장 + 뒤에 종이가 쌓인 모양 + 이름·색·픽 수
// - 표지: 직접 고른 픽(coverPickId) → 없거나 지운 픽이면 자동 표지
//   자동 표지는 드로어마다 [▢ 최근 1장](기본) / [▦ 최근 4장 모음] 중 골라요 (묶음 [⋯])
// - 누르면 드로어 화면(S6)

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { pickLabel, useObjectUrl } from "./PickTile";
import { setDrawerCoverStyle } from "@/lib/store";
import type { Drawer, Pick } from "@/lib/types";

/** 표지로 보여 줄 픽들 (picks는 최근 것부터). 4장 모음은 픽이 2개 이상일 때만 */
export function coverOf(drawer: Drawer, picks: Pick[]): { picks: Pick[]; chosen: boolean } {
  const chosen = drawer.coverPickId ? picks.find((p) => p.id === drawer.coverPickId) : undefined;
  if (chosen) return { picks: [chosen], chosen: true };
  if (drawer.coverStyle === "grid" && picks.length >= 2) return { picks: picks.slice(0, 4), chosen: false };
  return { picks: picks.slice(0, 1), chosen: false };
}

/** 표지 한 칸 */
function CoverCell({ pick, color, big, className = "" }: { pick: Pick; color: string; big: boolean; className?: string }) {
  const src = useObjectUrl(pick.thumb);
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
    <img src={src} alt="" className={`h-full w-full min-h-0 object-cover ${className}`} />
  ) : (
    <span className={`flex h-full min-h-0 flex-col items-center justify-center gap-1 bg-neutral-100 p-2 text-center ${className}`}>
      <span className={`${big ? "text-3xl" : "text-lg"} font-semibold`} style={{ color }}>
        {pick.siteName.slice(0, 1).toUpperCase()}
      </span>
      {big && <span className="line-clamp-2 text-xs text-neutral-500">{pickLabel(pick)}</span>}
    </span>
  );
}

function Bundle({ drawer, picks }: { drawer: Drawer; picks: Pick[] }) {
  const cover = coverOf(drawer, picks);
  const { chosen } = cover;
  const n = cover.picks.length;
  const style = drawer.coverStyle === "grid" ? "grid" : "single";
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
            {n === 0 ? (
              <span className="flex h-full flex-col items-center justify-center gap-1 p-3 text-center">
                <span className="text-3xl">📔</span>
                <span className="text-xs text-neutral-500">아직 픽이 없어요</span>
              </span>
            ) : n === 1 ? (
              <CoverCell pick={cover.picks[0]} color={drawer.color} big />
            ) : (
              // ▦ 4장 모음: 2장은 반반, 3장은 왼쪽 큰 칸 + 오른쪽 두 칸, 4장은 2×2
              <span className="grid h-full grid-cols-2 grid-rows-2 gap-0.5 bg-white" data-cover="grid">
                {cover.picks.map((p, i) => (
                  <CoverCell
                    key={p.id}
                    pick={p}
                    color={drawer.color}
                    big={false}
                    className={n === 2 || (n === 3 && i === 0) ? "row-span-2" : ""}
                  />
                ))}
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

      {(picks.length >= 2 || chosen) && (
        <>
          <button
            type="button"
            aria-label="묶음 메뉴"
            aria-haspopup="menu"
            onClick={() => setMenu((v) => !v)}
            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-base leading-none text-neutral-700 shadow-sm hover:bg-white sm:opacity-0 sm:group-hover/bundle:opacity-100 sm:focus-visible:opacity-100"
          >
            ⋯
          </button>
          {menu && (
            <div
              ref={menuRef}
              role="menu"
              aria-label="표지 모양"
              className="absolute right-2 top-11 z-30 w-52 rounded-xl border border-neutral-200 bg-white p-1 shadow-lg"
            >
              <p className="px-3 pb-1 pt-1.5 text-xs text-neutral-400">표지</p>
              {(
                [
                  ["single", "▢ 최근 1장"],
                  ["grid", "▦ 최근 4장 모음"],
                ] as const
              ).map(([v, label]) => {
                const on = !chosen && style === v;
                return (
                  <button
                    key={v}
                    type="button"
                    role="menuitemradio"
                    aria-checked={on}
                    onClick={() => {
                      setMenu(false);
                      void setDrawerCoverStyle(drawer.id, v);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm outline-none hover:bg-neutral-100 focus:bg-neutral-100"
                  >
                    {label}
                    {on && <span aria-hidden>✓</span>}
                  </button>
                );
              })}
              {chosen && (
                <p className="px-3 pb-1.5 pt-1 text-xs text-neutral-400">📌 지금은 직접 고른 표지예요. 위를 고르면 풀려요.</p>
              )}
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
