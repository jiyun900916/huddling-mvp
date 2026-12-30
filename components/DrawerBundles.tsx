"use client";

// 📔 묶음 보기 (slices S34)
// 드로어마다 스크랩북 한 권처럼: 표지 한 장 + 뒤에 종이가 쌓인 모양
// - 종류 필터 · 장수 · 고정 · 상태 · 기간은 줄 보기와 같은 값, 같은 버튼이에요 (D122, ShelfParts)
// - 표지: 직접 고른 픽(coverPickId) → 없거나 지운 픽이면 자동 표지
//   자동 표지는 드로어마다 [▢ 최근 1장](기본) / [▦ 최근 4장 모음] 중 골라요 (묶음 [⋮])
//   사진 한 장 표지는 보이는 위치를 [위 · 가운데 · 아래] 또는 끌어서 맞춰요 (D172)
//   🖼 홈 카드에만 보이는 썸네일을 따로 올릴 수 있어요 (D173). 프로젝트 자료에는 안 들어가요
// - 누르면 드로어 화면(S6)
// - 마우스 올리면 미리보기 카드 (D33): 드로어마다 [📝 사진 메모](기본) / [📄 내 설명] 중 골라요.
//   폰은 마우스가 없어서 이름 아래 "N장 · ○일 전" + 꾹 눌러 여는 메뉴 맨 위에 같은 내용

import Link from "next/link";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { CAN_GRAY, CAN_NONE, spotColor } from "./Film";
import Icon, { IconText } from "./Icon";
import { BTN_MAIN } from "./ui";
import { holdHandlers } from "./hold";
import { pickLabel } from "./PickTile";
import NoneYet from "./NoneYet";
import { PeriodTool } from "./WholeDialog";
import { PinButton, ShelfCount, StageFilter, keepStage, type ShelfData } from "./ShelfParts";
import { useObjectUrl } from "./useObjectUrl";
import { setDrawerCardPhoto, setDrawerCover, setDrawerCoverPos, setDrawerCoverStyle, setDrawerHoverShows } from "@/lib/store";
import { isImageFile, prepareImage } from "@/lib/image";
import { PickThumb, ProjectInfoEditor, ProjectInfoLines, canLineOf, ownerLabel, periodLabel } from "./ProjectInfo";
import CloseX from "./CloseX";
import type { Drawer, Pick } from "@/lib/types";
import { placesOf, useCoverFit } from "@/lib/coverFit";
import { SampleBadge, shownName } from "./UsageGuide";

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
  const muted = dark ? "text-white/60" : "text-tertiary";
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
          자료 {picks.length}개{last && ` · 마지막 ${last}`}
        </p>
      )}
    </>
  );
}

type CoverPos = { x: number; y: number };
/** 위 · 가운데 · 아래 (D172) */

/** 표지로 보여 줄 픽들 (picks는 최근 것부터). 4장 모음은 픽이 2개 이상일 때만 */
function coverOf(drawer: Drawer | undefined, picks: Pick[]): { picks: Pick[]; chosen: boolean } {
  const chosen = drawer?.coverPickId ? picks.find((p) => p.id === drawer.coverPickId) : undefined;
  if (chosen) return { picks: [chosen], chosen: true };
  if ((!drawer || drawer.coverStyle === "grid") && picks.length >= 2) return { picks: picks.slice(0, 4), chosen: false };
  return { picks: picks.slice(0, 1), chosen: false };
}

/** 표지 한 칸 */
function CoverCell({ pick, color, big, className = "", pos }: { pick: Pick; color: string; big: boolean; className?: string; pos?: CoverPos | null }) {
  const src = useObjectUrl(pick.thumb);
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
    <img src={src} alt="" draggable={false} data-cover-img style={pos ? { objectPosition: `${pos.x}% ${pos.y}%` } : undefined} className={`h-full w-full min-h-0 object-cover ${className}`} />
  ) : (
    <span className={`flex h-full min-h-0 flex-col items-center justify-center gap-1 bg-muted p-2 text-center ${className}`}>
      <span className={`${big ? "text-3xl" : "text-lg"} font-semibold`} style={{ color }}>
        {pick.siteName.slice(0, 1).toUpperCase()}
      </span>
      {big && <span className="line-clamp-2 text-xs text-tertiary">{pickLabel(pick)}</span>}
    </span>
  );
}

/** 표지 모양: 뒤에 쌓인 종이 두 장 + 사진 + 책등 색 띠 */
function Cover({ drawer, picks, color, own, pos }: { drawer?: Drawer; picks: Pick[]; color: string; own?: boolean; pos?: CoverPos }) {
  const cover = coverOf(drawer, picks).picks;
  const card = useObjectUrl(drawer?.cardPhoto ?? null);
  const n = cover.length;
  const at = pos ?? drawer?.coverPos;
  return (
    <span className="relative block aspect-[4/3]">
      {picks.length > 1 && (
        <span aria-hidden className="absolute inset-0 translate-x-[6.5px] translate-y-1 rotate-[5deg] rounded-xl border border-default" style={{ background: `${color}55` }} />
      )}
      {picks.length > 2 && (
        <span aria-hidden className="absolute inset-0 -translate-x-[4.5px] translate-y-1 -rotate-[3deg] rounded-xl border border-default bg-white shadow-sm" />
      )}
      <span className="absolute inset-0 overflow-hidden rounded-xl border border-default bg-muted shadow-sm transition group-hover/bundle:-translate-y-0.5 group-hover/bundle:shadow-md">
        {card ? (
          // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
          <img src={card} alt="" draggable={false} data-cover-img data-card-photo style={at ? { objectPosition: `${at.x}% ${at.y}%` } : undefined} className="h-full w-full min-h-0 object-cover" />
        ) : n === 1 ? (
          <CoverCell pick={cover[0]} color={color} big pos={at} />
        ) : (
          // ▦ 4장 모음: 2장은 반반, 3장은 왼쪽 큰 칸 + 오른쪽 두 칸, 4장은 2×2
          <span className="grid h-full grid-cols-2 grid-rows-2 gap-0.5 bg-white" data-cover="grid">
            {cover.map((p, i) => (
              <CoverCell key={p.id} pick={p} color={color} big={false} className={n === 2 || (n === 3 && i === 0) ? "row-span-2" : ""} />
            ))}
          </span>
        )}
        {/* 마우스 올리면 미리보기 (D33) — 폰(마우스 없음)에서는 안 나와요 */}
        {drawer && !pos && (
          <span
            data-preview
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col bg-inverse/85 py-2.5 pl-4 pr-3 text-xs leading-relaxed text-white opacity-0 transition-opacity group-hover/bundle:opacity-100 group-focus-within/bundle:opacity-100 [@media(hover:none)]:hidden"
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
  const [adjust, setAdjust] = useState<CoverPos | null>(null); // ✋ 끌어서 맞추는 중 (D172)
  const cardInput = useRef<HTMLInputElement>(null); // 🖼 메뉴가 닫혀도 남아 있게 여기 둬요 (D173)
  const [choosingCard, setChoosingCard] = useState(false);
  const linkCls = "block w-full rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-focus";
  const cover = <Cover drawer={drawer} picks={kept} color={color} own={!!whole?.color} pos={adjust ?? undefined} />;
  const filter = (
    <span className="-mr-1 ml-auto">
      <StageFilter {...data} />
    </span>
  );

  return (
    // 📂 가져오기 목록을 펼치면 한 줄을 다 써요 (좁은 칸에서는 고르기 어려워요)
    <li className="group/head min-w-0 rounded-2xl transition-shadow has-[section]:col-span-full data-[flash]:shadow-[0_0_0_4px_#fff,0_0_0_7px_var(--color-brand-500)]" data-drawer-id={drawer?.id}>
      <div className="group/bundle relative" {...(drawer && holdHandlers(() => setMenu(true)))}>
        {!kept.length ? (
          <div data-no-hold className="flex aspect-[4/3] min-h-fit flex-col items-center justify-center gap-3 rounded-xl border border-default bg-muted p-3 text-center text-sm text-tertiary has-[section]:aspect-auto">
            <NoneYet stage={data.stage} drawerId={data.drawer?.id} into={data.into} onAllTime={data.whole?.period ? data.whole.onClear : undefined} />
          </div>
        ) : drawer && adjust ? (
          <div data-no-hold className="relative">
            {cover}
            <CoverAdjust
              pos={adjust}
              onMove={setAdjust}
              onCancel={() => setAdjust(null)}
              onDone={() => {
                void setDrawerCoverPos(drawer.id, adjust.x === 50 && adjust.y === 50 ? null : adjust);
                setAdjust(null);
              }}
            />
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
        {drawer && !adjust && (
          <button
            type="button"
            aria-label={`${name} 묶음 메뉴`}
            aria-haspopup="menu"
            onClick={() => setMenu((v) => !v)}
            className="hover-dots absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-base leading-none text-secondary shadow-sm hover:bg-white"
          >
            ⋮
          </button>
        )}
        {drawer && menu && <BundleMenu drawer={drawer} picks={picks} onClose={() => setMenu(false)} onEdit={() => setEditing(true)} onAdjust={setAdjust} onCard={() => setChoosingCard(true)} />}
        {drawer && choosingCard && <CardChooser drawer={drawer} picks={picks} onUpload={() => cardInput.current?.click()} onClose={() => setChoosingCard(false)} />}
        {drawer && (
          <input
            ref={cardInput}
            type="file"
            accept="image/*"
            hidden
            aria-label="홈 카드 썸네일 선택"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!isImageFile(f)) return;
              const { thumb } = await prepareImage(f);
              await setDrawerCardPhoto(drawer.id, thumb);
            }}
          />
        )}
      </div>

      {/* 뒷종이가 표지 아래로 14px쯤 내려와서 28px을 둬요 (보이는 틈 약 14px) */}
      <div className="relative mt-7 flex min-w-0 items-center gap-x-1.5 px-0.5 max-sm:flex-wrap">
        {drawer ? (
          <>
            <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: color }} aria-hidden />
            <Link href={`/drawer/${id}`} aria-label={name} className="min-w-0 truncate rounded text-sm leading-6 font-semibold hover:underline focus-visible:outline-2">
              {shownName(drawer)}
            </Link>
            {drawer.sample && <SampleBadge />}
          </>
        ) : (
          <span className="shrink-0 text-sm font-semibold">
            {icon && <Icon name={icon} />} {name}
          </span>
        )}
        <ShelfCount total={picks.length} kept={kept.length} stage={stage} />
        {data.whole && <PeriodTool {...data.whole} pencil="grid" />}
        {drawer ? (
          <>
            <PinButton drawer={drawer} />
            {/* 거르기(▽)는 이름 줄 끝에, 마우스를 올렸을 때만 (폰 · 거르는 중엔 늘) */}
            <span className={`absolute right-0 top-1/2 flex h-6 -translate-y-1/2 items-center bg-page pl-1 ${stage === "all" ? "opacity-0 transition-opacity group-hover/head:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100" : ""}`}>
              <StageFilter {...data} />
            </span>
          </>
        ) : (
          filter
        )}
      </div>
      {drawer && (
        // 한 줄: ● 상태 · 자료 N개 …… 기간. 거르기(▽)는 마우스를 올렸을 때만 (폰 · 거르는 중엔 늘)
        <div className="mt-1.5 px-0.5">{canLineOf(drawer, picks.length)}</div>
      )}
      {drawer && editing && <ProjectInfoEditor drawer={drawer} picks={picks} onClose={() => setEditing(false)} />}
    </li>
  );
}

/** 묶음 [⋮]: 미리보기에 보일 것 · 프로젝트 정보 · 표지 */
function BundleMenu({ drawer, picks, onClose, onEdit, onAdjust, onCard }: { drawer: Drawer; picks: Pick[]; onClose: () => void; onEdit: () => void; onAdjust: (at: CoverPos) => void; onCard: () => void }) {
  const { chosen: picked, picks: one } = coverOf(drawer, picks);
  const card = !!drawer.cardPhoto;
  const chosen = picked || card;
  const single = card || (one.length === 1 && !!one[0].thumb); // 사진 한 장 표지일 때만 위치를 맞춰요
  const at = drawer.coverPos ?? null;
  const face = useObjectUrl(drawer.cardPhoto ?? one[0]?.thumb ?? null);
  const fit = useCoverFit(face); // 가로로 넓은 사진은 왼쪽 · 가운데 · 오른쪽
  const places = placesOf(fit);
  const preset = places.find(([, p]) => p.x === (at?.x ?? 50) && p.y === (at?.y ?? 50));
  const style = drawer.coverStyle === "grid" ? "grid" : "single";
  const shows = drawer.hoverShows === "note" ? "note" : "memos";
  const itemCls = "flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm outline-none hover:bg-hover focus:bg-muted";
  const menuRef = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(onClose);

  // 폰에서는 카드보다 메뉴가 넓어서 화면 왼쪽 밖으로 나가요 → 화면 안으로 밀어 넣어요 (D239)
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    const r = menuRef.current?.getBoundingClientRect();
    if (!r) return;
    const room = 8;
    const by = r.left < room ? room - r.left : r.right > innerWidth - room ? innerWidth - room - r.right : 0;
    if (by) setShift(by);
  }, []);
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
      style={shift ? { transform: `translateX(${shift}px)` } : undefined}
      className="absolute right-2 top-11 z-30 w-60 max-w-[calc(100vw-1rem)] rounded-menu border border-default bg-surface p-1 shadow-md max-lg:after:pointer-events-none max-lg:after:absolute max-lg:after:inset-x-0 max-lg:after:top-full max-lg:after:h-24 max-lg:after:content-['']"
    >
      {/* 폰: 마우스 올림 대신 여기 맨 위에 */}
      <div className="border-b border-subtle px-3 pb-2 pt-1.5 text-xs leading-relaxed text-secondary [@media(hover:hover)]:hidden">
        <Preview drawer={drawer} picks={picks} dark={false} />
      </div>
      <p className="px-3 pb-1 pt-1.5 text-xs text-tertiary">미리보기에 보일 것</p>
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
        className={`${itemCls} text-secondary`}
      >
        <Icon name="info" /> 프로젝트 정보
      </button>
      {(picks.length >= 2 || chosen) && (
        <>
          <p className="mt-1 border-t border-subtle px-3 pb-1 pt-2 text-xs text-tertiary">표지</p>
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
            <p className="px-3 pb-1.5 pt-1 text-xs text-tertiary"><Icon name="pin" /> 지금은 {card ? "올린 썸네일" : "직접 고른 표지"}예요. 위를 고르면 풀려요.</p>
          )}
        </>
      )}
      {/* 🖼 홈 카드 썸네일 (D173): 프로젝트 자료에는 안 들어가요 */}
      <div className={picks.length >= 2 || chosen ? "" : "mt-1 border-t border-subtle pt-1"}>
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            onCard();
            onClose();
          }}
          className={itemCls}
        >
          <span>🖼 썸네일 바꾸기</span>
        </button>
      </div>
      {/* ↕ 보이는 위치 (D172 · D386): 사진 한 장 표지이고 움직일 곳이 있을 때 */}
      {single && fit && (
        <>
          <p className="mt-1 border-t border-subtle px-3 pb-1 pt-2 text-xs text-tertiary">보이는 위치</p>
          <div role="group" aria-label="보이는 위치" className="flex gap-1 px-2 pb-1">
            {places.map(([label, p]) => {
              const on = preset?.[0] === label;
              return (
                <button
                  key={label}
                  type="button"
                  role="menuitemradio"
                  aria-checked={on}
                  onClick={() => {
                    onClose();
                    void setDrawerCoverPos(drawer.id, p.x === 50 && p.y === 50 ? null : p);
                  }}
                  className={`flex-1 rounded-lg border px-2 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-focus ${on ? "border-selected bg-selected text-selected" : "border-default text-primary hover:bg-hover"}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onAdjust(at ?? { x: 50, y: 50 });
            }}
            className={itemCls}
          >
            <span>✋ 직접 끌어서 맞추기</span>
            {!preset && <span aria-hidden>✓</span>}
          </button>
        </>
      )}
    </div>
  );
}

/** 🖼 홈 카드 썸네일 고르기 (D173): 이 프로젝트 사진에서 고르거나, 새 이미지를 올려요 (새 이미지는 프로젝트 자료에 안 들어가요) */
function CardChooser({ drawer, picks, onUpload, onClose }: { drawer: Drawer; picks: Pick[]; onUpload: () => void; onClose: () => void }) {
  const photos = picks.filter((p) => p.thumb);
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const btn = "rounded-lg border border-default px-3 py-2 text-sm font-medium text-primary hover:bg-hover";
  return (
    <div data-no-hold className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 text-left sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="홈 카드 썸네일" className="relative flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-sheet bg-white text-sm text-primary shadow-xl sm:rounded-2xl">
        <div className="border-b border-subtle px-4 pb-3 pt-4">
          <CloseX onClose={onClose} className="absolute right-3 top-3" />
          <h2 className="pr-10 text-base font-semibold">홈 카드 썸네일</h2>
          <p className="mt-1 text-tertiary">홈 카드에 보일 그림을 골라요. 새로 올린 이미지는 홈 카드에만 보이고, 프로젝트 자료에는 안 들어가요.</p>
        </div>
        {/* section은 안 써요: 카드 칸(li)이 section을 보면 한 줄을 다 써요 */}
        <div className="flex flex-col gap-4 overflow-y-auto px-4 py-4">
          <CardFrame key={`${drawer.cardPhoto ? "card" : drawer.coverPickId ?? "auto"}`} drawer={drawer} picks={picks} />
          <div>
            <p className="mb-2 text-xs font-medium text-tertiary">🆕 새로 만든 이미지</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpload();
                  onClose();
                }}
                className={btn}
              >
                <Icon name="folder" /> {drawer.cardPhoto ? "다른 이미지 올리기" : "이미지 올리기"}
              </button>
              {drawer.cardPhoto && (
                <button
                  type="button"
                  onClick={() => {
                    void setDrawerCardPhoto(drawer.id, null);
                    onClose();
                  }}
                  className={btn}
                >
                  ↺ 올린 이미지 삭제
                </button>
              )}
            </div>
          </div>
          {photos.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium text-tertiary">
                <Icon name="image" /> 이 프로젝트 사진에서 선택
              </p>
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6" role="group" aria-label="프로젝트 사진">
                {photos.map((p) => (
                  <PickThumb
                    key={p.id}
                    pick={p}
                    on={!drawer.cardPhoto && drawer.coverPickId === p.id}
                    onClick={() => void setDrawerCover(drawer.id, p.id)} // 창은 그대로: 위 미리보기에서 바로 위치를 맞춰요
                  />
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="flex justify-end border-t border-subtle px-4 py-3">
          <button type="button" onClick={onClose} className={BTN_MAIN}>
            완료
          </button>
        </div>
      </div>
    </div>
  );
}

const FRAME = { w: 240, h: 180 }; // 홈 카드 실제 크기 (4칸일 때)

/**
 * 🖼 썸네일 창 미리보기 (D179): 실제 카드 크기 창 + 바깥은 흐리게 전체 이미지.
 * 이미지를 끌면(손가락도) 창에 보이는 곳이 바뀌고, 손을 떼면 바로 저장해요. 화살표 키로도 움직여요.
 */
function CardFrame({ drawer, picks }: { drawer: Drawer; picks: Pick[] }) {
  const { picks: cover } = coverOf(drawer, picks);
  const one = drawer.cardPhoto ? null : cover.length === 1 ? cover[0] : null;
  const src = useObjectUrl(drawer.cardPhoto ?? one?.thumb ?? null);
  const [pos, setPos] = useState<CoverPos>(drawer.coverPos ?? { x: 50, y: 50 });
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const clamp = (v: number) => Math.min(100, Math.max(0, Math.round(v * 10) / 10));
  const save = (p: CoverPos) => void setDrawerCoverPos(drawer.id, p.x === 50 && p.y === 50 ? null : p);

  if (!src) {
    return (
      <p className="rounded-xl border border-default bg-white px-3 py-3 text-xs text-tertiary">
        {cover.length > 1 ? "지금은 최근 4장 모음 표지예요. 사진 한 장을 고르거나 이미지를 올리면 여기서 보이는 위치를 맞출 수 있어요." : "사진이 있는 표지일 때 여기서 보이는 위치를 맞춰요."}
      </p>
    );
  }
  // 창을 꽉 채우는 크기 (object-cover와 같아요) · 넘치는 만큼만 움직여요
  const k = size ? Math.max(FRAME.w / size.w, FRAME.h / size.h) : 1;
  const iw = size ? size.w * k : FRAME.w, ih = size ? size.h * k : FRAME.h;
  const ox = iw - FRAME.w, oy = ih - FRAME.h;
  const at = { left: (-ox * pos.x) / 100, top: (-oy * pos.y) / 100, width: iw, height: ih, maxWidth: "none" } as const;
  const still = ox < 1 && oy < 1;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-tertiary">✋ 카드에 보이는 곳 · 끌어서 맞춰요</p>
        <button
          type="button"
          onClick={() => {
            setPos({ x: 50, y: 50 });
            save({ x: 50, y: 50 });
          }}
          disabled={pos.x === 50 && pos.y === 50} title={pos.x === 50 && pos.y === 50 ? "이미 가운데예요" : undefined}
          className="h-7 rounded-lg px-2 text-xs font-medium text-secondary hover:bg-hover"
        >
          가운데로
        </button>
      </div>
      <div
        tabIndex={0}
        role="application"
        aria-label="카드에 보이는 곳 맞추기 — 끌거나 화살표 키로 움직여요"
        data-card-frame
        className={`relative h-[240px] touch-none select-none overflow-hidden rounded-xl bg-muted outline-none focus-visible:ring-2 focus-visible:ring-focus ${still ? "" : "cursor-grab active:cursor-grabbing"}`}
        onPointerDown={(e) => {
          if (still) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          // 이미지를 오른쪽 · 아래로 끌면 왼쪽 · 위쪽이 보여요 → 위치 숫자는 작아져요
          setPos({ x: ox > 0 ? clamp(d.x - ((e.clientX - d.px) / ox) * 100) : d.x, y: oy > 0 ? clamp(d.y - ((e.clientY - d.py) / oy) * 100) : d.y });
        }}
        onPointerUp={() => {
          if (!drag.current) return;
          drag.current = null;
          save(pos);
        }}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={(e) => {
          const step = { ArrowUp: [0, 5], ArrowDown: [0, -5], ArrowLeft: [5, 0], ArrowRight: [-5, 0] }[e.key];
          if (!step || still) return;
          e.preventDefault();
          const p = { x: clamp(pos.x + step[0]), y: clamp(pos.y + step[1]) };
          setPos(p);
          save(p);
        }}
      >
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width: FRAME.w, height: FRAME.h }}>
          {/* 바깥: 잘려서 안 보이는 부분은 흐리게 */}
          {/* eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요 */}
          <img src={src} alt="" draggable={false} onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} className="pointer-events-none absolute opacity-30" style={at} />
          {/* 창: 홈 카드에 실제로 보이는 곳 */}
          <div className="absolute inset-0 overflow-hidden rounded-xl shadow-[0_0_0_2px_#fff,0_0_0_3px_rgba(0,0,0,0.25)]">
            {/* eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요 */}
            <img src={src} alt="" draggable={false} className="pointer-events-none absolute" style={at} />
          </div>
        </div>
        <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-inverse/75 px-2.5 py-1 text-xs text-white">
          {still ? "이미지가 카드에 꼭 맞아요" : "흰 테두리 안이 홈 카드에 보여요"}
        </span>
      </div>
    </div>
  );
}

/** ✋ 표지 위에서 사진을 끌어 보이는 곳을 맞춰요 (D172). 완료하면 저장, 취소 · Esc는 그대로 */
function CoverAdjust({ pos, onMove, onDone, onCancel }: { pos: CoverPos; onMove: (p: CoverPos) => void; onDone: () => void; onCancel: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number; ox: number; oy: number } | null>(null);
  const cancel = useEffectEvent(onCancel);
  const clamp = (v: number) => Math.min(100, Math.max(0, v));

  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** 사진이 칸보다 얼마나 넘치는지 (px): 넘치는 만큼만 움직일 수 있어요 */
  const room = () => {
    const img = box.current?.parentElement?.querySelector<HTMLImageElement>("[data-cover-img]");
    if (!img?.naturalWidth) return { ox: 0, oy: 0 };
    const W = img.clientWidth, H = img.clientHeight;
    const k = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    return { ox: img.naturalWidth * k - W, oy: img.naturalHeight * k - H };
  };

  return (
    <div
      ref={box}
      tabIndex={0}
      role="application"
      aria-label="표지 위치 맞추기 — 끌거나 화살표 키로 움직여요"
      className="absolute inset-0 z-20 cursor-grab touch-none select-none rounded-xl outline-none ring-2 ring-strong active:cursor-grabbing"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y, ...room() };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        // 사진을 아래로 끌면 위쪽이 보여요 → 위치 숫자는 작아져요
        onMove({
          x: d.ox > 0 ? clamp(d.x - ((e.clientX - d.px) / d.ox) * 100) : d.x,
          y: d.oy > 0 ? clamp(d.y - ((e.clientY - d.py) / d.oy) * 100) : d.y,
        });
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return; // 취소 · 완료 단추의 Enter는 단추가 받아요
        const step = { ArrowUp: [0, 5], ArrowDown: [0, -5], ArrowLeft: [5, 0], ArrowRight: [-5, 0] }[e.key];
        if (step) {
          e.preventDefault();
          onMove({ x: clamp(pos.x + step[0]), y: clamp(pos.y + step[1]) });
        } else if (e.key === "Enter") onDone();
      }}
    >
      <span className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap rounded-full bg-inverse/80 px-2.5 py-1 text-xs text-white">
        ✋ 사진을 끌어서 맞춰요
      </span>
      <div className="absolute inset-x-2 bottom-2 flex justify-end gap-1.5" onPointerDown={(e) => e.stopPropagation()}>
        <button type="button" onClick={onCancel} className="rounded-lg bg-white/95 px-3 py-1.5 text-sm font-medium text-primary shadow-sm hover:bg-white">
          취소
        </button>
        <button type="button" onClick={onDone} className="tap rounded-lg bg-action px-3 h-8 pointer-coarse:h-9 text-sm font-medium text-on-action shadow-sm hover:bg-action-hover">
          완료
        </button>
      </div>
    </div>
  );
}

export default function DrawerBundles({ shelves, onOpen }: { shelves: ShelfData[]; onOpen: (id: string) => void }) {
  return (
    // 카드 240×180 · 뒷종이 왼쪽 10px · 오른쪽 14px → 카드 사이 48px이면 눈에 보이는 틈 24px (4칸 = 1104px)
    <ul className="grid w-full grid-cols-[repeat(auto-fill,minmax(min(200px,calc(50%_-_1.5rem)),240px))] gap-x-12 gap-y-10 max-sm:grid-cols-2" aria-label="프로젝트 묶음">
      {shelves.map((s) => (
        <Bundle key={s.id} {...s} onOpen={onOpen} />
      ))}
    </ul>
  );
}
