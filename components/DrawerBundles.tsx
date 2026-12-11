"use client";

// 📔 묶음 보기 (slices S34)
// 드로어마다 스크랩북 한 권처럼: 표지 한 장 + 뒤에 종이가 쌓인 모양 + 이름·색·픽 수
// - 표지: 직접 고른 픽(coverPickId) → 없거나 지운 픽이면 자동 표지
//   자동 표지는 드로어마다 [▢ 최근 1장](기본) / [▦ 최근 4장 모음] 중 골라요 (묶음 [⋯])
// - 누르면 드로어 화면(S6)
// - 마우스 올리면 미리보기 카드 (D33): 드로어마다 [📝 사진 메모](기본) / [📄 내 설명] 중 골라요.
//   폰은 마우스가 없어서 이름 아래 "N장 · ○일 전" + [⋯] 메뉴 맨 위에 같은 내용

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { pickLabel, useObjectUrl } from "./PickTile";
import { setDrawerCoverStyle, setDrawerHoverShows, setDrawerNote } from "@/lib/store";
import { NOTE_MAX, type Drawer, type Pick } from "@/lib/types";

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
        drawer.note ? (
          <p className="line-clamp-4 whitespace-pre-line">📄 {drawer.note}</p>
        ) : (
          <p className={muted}>아직 설명이 없어요 · [⋯]에서 써요</p>
        )
      ) : memos.length ? (
        memos.map((p) => (
          <p key={p.id} className="truncate">
            📝 {p.memo}
          </p>
        ))
      ) : (
        <p className={muted}>{picks.length ? "아직 남긴 메모가 없어요" : "아직 픽이 없어요"}</p>
      )}
      {picks.length > 0 && (
        <p className={`mt-1 ${muted}`}>
          {picks.length}장{last && ` · 마지막 픽 ${last}`}
        </p>
      )}
    </>
  );
}

/** 📄 설명 쓰기 창 */
function NoteEditor({ drawer, onClose }: { drawer: Drawer; onClose: () => void }) {
  const [text, setText] = useState(drawer.note ?? "");
  const save = () => {
    void setDrawerNote(drawer.id, text);
    onClose();
  };
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-4 sm:items-center"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal aria-label={`${drawer.name} 설명`} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        <p className="mb-1 flex items-center gap-1.5 font-semibold">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: drawer.color }} aria-hidden />
          {drawer.name} 설명
        </p>
        <p className="mb-3 text-xs text-neutral-500">프로젝트 목적, 마감, 원하는 느낌 같은 걸 적어 두세요</p>
        <textarea
          autoFocus
          value={text}
          maxLength={NOTE_MAX}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && save()}
          rows={4}
          placeholder="예: OO 공모전 포스터 — 숫자를 크게 쓰는 레이아웃, 12/20 마감"
          className="w-full resize-none rounded-xl border border-neutral-300 px-3 py-2 text-base outline-none focus:border-neutral-900 sm:text-sm"
        />
        <div className="mt-3 flex items-center gap-2">
          <span className="text-xs text-neutral-400">
            {text.length}/{NOTE_MAX}
          </span>
          <button type="button" onClick={onClose} className="ml-auto rounded-lg px-4 py-2 text-sm text-neutral-600 hover:bg-neutral-100">
            취소
          </button>
          <button
            type="button"
            onClick={save}
            className="rounded-lg bg-neutral-900 px-5 py-2 text-sm font-medium text-white hover:bg-neutral-700"
          >
            저장
          </button>
        </div>
      </div>
    </div>
  );
}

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
  const [editing, setEditing] = useState(false);
  const shows = drawer.hoverShows === "note" ? "note" : "memos";
  const itemCls =
    "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm outline-none hover:bg-neutral-100 focus:bg-neutral-100";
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
            {/* 마우스 올리면 미리보기 (D33) — 폰(마우스 없음)에서는 안 나와요 */}
            <span
              data-preview
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col bg-neutral-900/85 py-2.5 pl-4 pr-3 text-xs leading-relaxed text-white opacity-0 transition-opacity group-hover/bundle:opacity-100 group-focus-within/bundle:opacity-100 [@media(hover:none)]:hidden"
            >
              <Preview drawer={drawer} picks={picks} dark />
            </span>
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
        {/* 폰: 마우스가 없으니 한 줄 요약을 늘 */}
        {picks.length > 0 && (
          <span className="mt-0.5 block truncate px-0.5 pl-5 text-xs text-neutral-400 [@media(hover:hover)]:hidden">
            {picks.length}장 · {ago(drawer.lastUsedAt ?? picks[0]?.createdAt)}
            {shows === "note" && drawer.note ? " · 📄" : ""}
          </span>
        )}
      </Link>

      <button
        type="button"
        aria-label="묶음 메뉴"
        aria-haspopup="menu"
        onClick={() => setMenu((v) => !v)}
        className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-base leading-none text-neutral-700 shadow-sm hover:bg-white sm:opacity-0 sm:group-hover/bundle:opacity-100 sm:focus-visible:opacity-100"
      >
        ⋯
      </button>
      {menu && (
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
              ["memos", "📝 사진 메모"],
              ["note", "📄 내 설명"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              role="menuitemradio"
              aria-checked={shows === v}
              onClick={() => {
                setMenu(false);
                void setDrawerHoverShows(drawer.id, v);
              }}
              className={itemCls}
            >
              {label}
              {shows === v && <span aria-hidden>✓</span>}
            </button>
          ))}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenu(false);
              setEditing(true);
            }}
            className={`${itemCls} text-neutral-600`}
          >
            {drawer.note ? "✏️ 설명 고치기" : "✏️ 설명 쓰기"}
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
                      setMenu(false);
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
                <p className="px-3 pb-1.5 pt-1 text-xs text-neutral-400">📌 지금은 직접 고른 표지예요. 위를 고르면 풀려요.</p>
              )}
            </>
          )}
        </div>
      )}
      {editing && <NoteEditor drawer={drawer} onClose={() => setEditing(false)} />}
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
