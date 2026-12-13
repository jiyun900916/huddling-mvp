"use client";

// 📔 묶음 보기 (slices S34)
// 드로어마다 스크랩북 한 권처럼: 표지 한 장 + 뒤에 종이가 쌓인 모양
// - 종류 필터 · 장수 · 고정 · 상태 · 기간은 줄 보기와 같은 값, 같은 버튼이에요 (D122, ShelfParts)
// - 표지: 직접 고른 픽(coverPickId) → 없거나 지운 픽이면 자동 표지
//   자동 표지는 드로어마다 [▢ 최근 1장](기본) / [▦ 최근 4장 모음] 중 골라요 (묶음 [⋮])
// - 누르면 드로어 화면(S6)
// - 마우스 올리면 미리보기 카드 (D33): 드로어마다 [📝 사진 메모](기본) / [📄 내 설명] 중 골라요.
//   폰은 마우스가 없어서 이름 아래 "N장 · ○일 전" + 꾹 눌러 여는 메뉴 맨 위에 같은 내용

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { CAN_GRAY, CAN_NONE, spotColor } from "./Film";
import Icon, { IconText } from "./Icon";
import { holdHandlers } from "./hold";
import { pickLabel } from "./PickTile";
import NoneYet from "./NoneYet";
import { PeriodTool } from "./WholeDialog";
import { PinButton, ShelfCount, StageFilter, keepStage, type ShelfData } from "./ShelfParts";
import { useObjectUrl } from "./useObjectUrl";
import { setDrawerCoverStyle, setDrawerHoverShows } from "@/lib/store";
import { ProjectInfoEditor, ProjectInfoLines, canInfoOf, ownerLabel, periodLabel } from "./ProjectInfo";
import type { Drawer, Pick } from "@/lib/types";

/** "방금" · "5분 전" · "3시간 전" · "3일 전" · "2달 전" */
function ago(iso?: string | null): string {
  if (!iso) return "";
  const min = Math.max(0, (Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "방금";
  if (min < 60) return `${Math.floor(min)}분 전`;
  if (min < 60 * 24) return `${Math.floor(min / 60)}시간 전`;
  if (min < 60 * 24 * 30) return `${Math.floor(min / 60 / 24)}일 전`;
  if (min < 60 * 24 * 365) return `${Math.floor(min / 60 / 24 / 30)}달 전`;
  return `${Math.floor(min / 60 / 24 / 365)}년 전`;
}

/** 미리보기 내용: 사진 메모 3개 또는 내 설명 */
function Preview({ drawer, picks, dark }: { drawer: Drawer; picks: Pick[]; dark: boolean }) {
  const memos = picks.filter((p) => p.memo.trim()).slice(0, 3);
  const showNote = drawer.hoverShows === "note";
  const muted = dark ? "text-white/60" : "text-neutral-400";
  const last = ago(drawer.lastUsedAt ?? picks[0]?.createdAt);
  return (
    <>
      {showNote ? (
        drawer.note || periodLabel(drawer) || ownerLabel(drawer) ? (
          <ProjectInfoLines drawer={drawer} noteLines={3} dark={dark} />
        ) : (
          <p className={muted}>아직 설명이 없어요 · [⋮]에서 써요</p>
        )
      ) : memos.length ? (
        memos.map((p) => (
          <p key={p.id} className="truncate">
            <Icon name="memo" /> {p.memo}
          </p>
        ))
      ) : (
        <p className={muted}>{picks.length ? "아직 남긴 메모가 없어요" : "아직 비어 있어요"}</p>
      )}
      {picks.length > 0 && (
        <p className={`mt-1 ${muted}`}>
          {picks.length}장{last && ` · 마지막 ${last}`}
        </p>
      )}
    </>
  );
}

/** 표지로 보여 줄 픽들 (picks는 최근 것부터). 4장 모음은 픽이 2개 이상일 때만 */
function coverOf(drawer: Drawer | undefined, picks: Pick[]): { picks: Pick[]; chosen: boolean } {
  const chosen = drawer?.coverPickId ? picks.find((p) => p.id === drawer.coverPickId) : undefined;
  if (chosen) return { picks: [chosen], chosen: true };
  if ((!drawer || drawer.coverStyle === "grid") && picks.length >= 2) return { picks: picks.slice(0, 4), chosen: false };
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

/** 표지 모양: 뒤에 쌓인 종이 두 장 + 사진 + 책등 색 띠 */
function Cover({ drawer, picks, color, own }: { drawer?: Drawer; picks: Pick[]; color: string; own?: boolean }) {
  const cover = coverOf(drawer, picks).picks;
  const n = cover.length;
  return (
    <span className="relative block aspect-[4/3]">
      {picks.length > 1 && (
        <span aria-hidden className="absolute inset-0 translate-x-2 translate-y-1 rotate-[5deg] rounded-xl border border-neutral-200" style={{ background: `${color}55` }} />
      )}
      {picks.length > 2 && (
        <span aria-hidden className="absolute inset-0 -translate-x-1.5 translate-y-1 -rotate-[3deg] rounded-xl border border-neutral-300 bg-white shadow-sm" />
      )}
      <span className="absolute inset-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100 shadow-sm transition group-hover/bundle:-translate-y-0.5 group-hover/bundle:shadow-md">
        {n === 1 ? (
          <CoverCell pick={cover[0]} color={color} big />
        ) : (
          // ▦ 4장 모음: 2장은 반반, 3장은 왼쪽 큰 칸 + 오른쪽 두 칸, 4장은 2×2
          <span className="grid h-full grid-cols-2 grid-rows-2 gap-0.5 bg-white" data-cover="grid">
            {cover.map((p, i) => (
              <CoverCell key={p.id} pick={p} color={color} big={false} className={n === 2 || (n === 3 && i === 0) ? "row-span-2" : ""} />
            ))}
          </span>
        )}
        {/* 마우스 올리면 미리보기 (D33) — 폰(마우스 없음)에서는 안 나와요 */}
        {drawer && (
          <span
            data-preview
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col bg-neutral-900/85 py-2.5 pl-4 pr-3 text-xs leading-relaxed text-white opacity-0 transition-opacity group-hover/bundle:opacity-100 group-focus-within/bundle:opacity-100 [@media(hover:none)]:hidden"
          >
            <Preview drawer={drawer} picks={picks} dark />
          </span>
        )}
        {/* 책등처럼 드로어 색 띠 */}
        <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: spotColor(color, own || drawer?.colorOwn) }} />
      </span>
    </span>
  );
}

function Bundle({ onOpen, ...data }: ShelfData & { onOpen: (id: string) => void }) {
  const { id, name, icon, drawer, picks, stage, whole } = data;
  const kept = keepStage(picks, stage);
  const color = !kept.length ? CAN_NONE : (drawer?.color ?? whole?.color ?? CAN_GRAY); // 볼 자료가 없으면 무채색 (D113)
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState(false);
  const linkCls = "block w-full rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-neutral-900";
  const cover = <Cover drawer={drawer} picks={kept} color={color} own={!!whole?.color} />;
  const filter = (
    <span className="-mr-1 ml-auto">
      <StageFilter {...data} />
    </span>
  );

  return (
    // 📂 가져오기 목록을 펼치면 한 줄을 다 써요 (좁은 칸에서는 고르기 어려워요)
    <li className="group/head min-w-0 has-[section]:col-span-full" data-drawer-id={drawer?.id}>
      <div className="group/bundle relative" {...(drawer && holdHandlers(() => setMenu(true)))}>
        {!kept.length ? (
          <div data-no-hold className="flex aspect-[4/3] min-h-fit flex-col items-center justify-center gap-3 rounded-xl border border-neutral-200 bg-neutral-100 p-3 text-center text-sm text-neutral-500 has-[section]:aspect-auto">
            <NoneYet stage={data.stage} drawerId={data.drawer?.id} into={data.into} onAllTime={data.whole?.period ? data.whole.onClear : undefined} />
          </div>
        ) : drawer ? (
          <Link href={`/drawer/${id}`} aria-label={`${name} 프로젝트 열기`} className={linkCls}>
            {cover}
          </Link>
        ) : (
          <button type="button" onClick={() => onOpen(id)} aria-label={`${name} 줄 보기로 열기`} title="줄 보기로 열기" className={linkCls}>
            {cover}
          </button>
        )}
        {drawer && (
          <button
            type="button"
            aria-label="묶음 메뉴"
            aria-haspopup="menu"
            onClick={() => setMenu((v) => !v)}
            className="hover-dots absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-base leading-none text-neutral-700 shadow-sm hover:bg-white"
          >
            ⋮
          </button>
        )}
        {drawer && menu && <BundleMenu drawer={drawer} picks={picks} onClose={() => setMenu(false)} onEdit={() => setEditing(true)} />}
      </div>

      <div className="mt-2.5 flex min-w-0 items-center gap-x-1.5 px-0.5 max-sm:flex-wrap">
        {drawer ? (
          <>
            <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: color }} aria-hidden />
            <Link href={`/drawer/${id}`} className="min-w-0 truncate rounded text-sm font-semibold hover:underline focus-visible:outline-2">
              {name}
            </Link>
          </>
        ) : (
          <span className="shrink-0 text-sm font-semibold">
            {icon && <Icon name={icon} />} {name}
          </span>
        )}
        <ShelfCount total={picks.length} kept={kept.length} stage={stage} />
        {data.whole && <PeriodTool {...data.whole} pencil="grid" />}
        {drawer ? <PinButton drawer={drawer} /> : filter}
      </div>
      {drawer && (
        <div className="flex items-start gap-x-1.5 px-0.5 text-[11px] text-neutral-700">
          <div className="min-w-0 flex-1 pt-1">{canInfoOf(drawer, picks.length)}</div>
          {filter}
        </div>
      )}
      {drawer && editing && <ProjectInfoEditor drawer={drawer} picks={picks} onClose={() => setEditing(false)} />}
    </li>
  );
}

/** 묶음 [⋮]: 미리보기에 보일 것 · 프로젝트 정보 · 표지 */
function BundleMenu({ drawer, picks, onClose, onEdit }: { drawer: Drawer; picks: Pick[]; onClose: () => void; onEdit: () => void }) {
  const { chosen } = coverOf(drawer, picks);
  const style = drawer.coverStyle === "grid" ? "grid" : "single";
  const shows = drawer.hoverShows === "note" ? "note" : "memos";
  const itemCls = "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm outline-none hover:bg-neutral-100 focus:bg-neutral-100";
  const menuRef = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(onClose);

  useEffect(() => {
    menuRef.current?.querySelector("button")?.focus();
    const onAway = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !menuRef.current?.contains(e.target as Node)) close();
    };
    window.addEventListener("mousedown", onAway);
    window.addEventListener("keydown", onAway);
    return () => {
      window.removeEventListener("mousedown", onAway);
      window.removeEventListener("keydown", onAway);
    };
  }, []);

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="묶음 메뉴"
      className="absolute right-2 top-11 z-30 w-60 rounded-xl border border-neutral-200 bg-white p-1 shadow-lg"
    >
      {/* 폰: 마우스 올림 대신 여기 맨 위에 */}
      <div className="border-b border-neutral-100 px-3 pb-2 pt-1.5 text-xs leading-relaxed text-neutral-700 [@media(hover:hover)]:hidden">
        <Preview drawer={drawer} picks={picks} dark={false} />
      </div>
      <p className="px-3 pb-1 pt-1.5 text-xs text-neutral-400">미리보기에 보일 것</p>
      {(
        [
          ["memos", "[:memo:] 사진 메모"],
          ["note", "[:doc:] 내 설명"],
        ] as const
      ).map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="menuitemradio"
          aria-checked={shows === v}
          onClick={() => {
            onClose();
            void setDrawerHoverShows(drawer.id, v);
          }}
          className={itemCls}
        >
          <span><IconText>{label}</IconText></span>
          {shows === v && <span aria-hidden>✓</span>}
        </button>
      ))}
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onClose();
          onEdit();
        }}
        className={`${itemCls} text-neutral-600`}
      >
        <Icon name="info" /> 프로젝트 정보
      </button>
      {(picks.length >= 2 || chosen) && (
        <>
          <p className="mt-1 border-t border-neutral-100 px-3 pb-1 pt-2 text-xs text-neutral-400">표지</p>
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
                  onClose();
                  void setDrawerCoverStyle(drawer.id, v);
                }}
                className={itemCls}
              >
                {label}
                {on && <span aria-hidden>✓</span>}
              </button>
            );
          })}
          {chosen && (
            <p className="px-3 pb-1.5 pt-1 text-xs text-neutral-400"><Icon name="pin" /> 지금은 직접 고른 표지예요. 위를 고르면 풀려요.</p>
          )}
        </>
      )}
    </div>
  );
}

export default function DrawerBundles({ shelves, onOpen }: { shelves: ShelfData[]; onOpen: (id: string) => void }) {
  return (
    <ul className="grid w-full grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 lg:grid-cols-4" aria-label="프로젝트 묶음">
      {shelves.map((s) => (
        <Bundle key={s.id} {...s} onOpen={onOpen} />
      ))}
    </ul>
  );
}
