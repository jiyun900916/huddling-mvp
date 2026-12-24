"use client";
import { loadStep } from "./progress";
import { BTN_SUB, PAGE } from "./ui";

// 📚 드로어별 보기 (slices S5 · decisions D8 · D32)
// 맨 위 📚 전체, 그 아래 드로어마다: 이름·색·픽 수 + 📌 고정 + [전체 보기 →] + 옆으로 미는 두 줄
// - 줄 높이 160px · 간격 8px, 폰은 100px (D8). 한 쪽씩 채워요: 쪽마다 윗줄 왼→오른쪽, 그다음 아랫줄 (줄 양 끝 맞춤)
// - 옆으로는 20장까지. 더 있으면 줄 끝에 [전체 보기 →] 카드 (📚 전체는 [전체 펼치기])
// - 스크롤 바는 숨기고 쪽수 점(5쪽 넘으면 "2 / 8") · 더 있는 쪽 가장자리 흐리게 · 화살표는 마우스를 올렸을 때만
// - 보던 자리는 이 탭을 쓰는 동안 기억해요 (드로어 화면에 갔다 와도 그 자리)
// - 드로어 순서: 📌 고정 먼저, 나머지는 최근에 픽한 순 (homeDrawerOrder). 바로가기 칩·📔 묶음 보기도 같은 순서
// - 썸네일 한 번 누르면 열기 (S3 · D26): 링크는 새 탭, 캡처는 크게 보기

import SampleHideDialog from "./SampleHideDialog";
import { tourJustStarted, useTourReset } from "./tourReset";
import { useHiddenSamples } from "./useHiddenSamples";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Icon, { IconText } from "./Icon";
import { TIP_LG } from "./look";
import ImageViewer from "./ImageViewer";
import Loading from "./Loading";
import { ToolIcon, ToolWord } from "./ToolSelect";
import { CAN_GRAY, FilmCanister, FilmEdge, FilmStrip } from "./Film";
import { IntroAgainButton } from "./FilmIntro";
import { LabelPhoto, ProjectInfoEditor, canInfoOf, canShow, labelPhotoOf } from "./ProjectInfo";
import NoneYet from "./NoneYet";
import { PinButton, ShelfCount, StageFilter, keepStage, shelfTool, type ShelfData } from "./ShelfParts";
import { RemoteDrawers } from "./Remote";
import PickTile from "./PickTile";
import WholeDialog, { PeriodTool } from "./WholeDialog";
import { picksIn, type Period } from "@/lib/period";
import { useSelecting } from "./Selecting";
import DrawerBundles from "./DrawerBundles";
import StatusFilter, { statusOf, type StatusKey } from "./StatusFilter";
import { useRatios } from "./useRatios";
import {
  getHomeView,
  getMemoShelves,
  getWholeColor,
  getWholePeriod,
  saveWhole,
  getShelfStages,
  setShelfStage,
  type ShelfStage,
  getOpenShelves,
  homeDrawerOrder,
  setHomeView,
  setShelfOpen,
  setMemoShelf,
  type HomeView,
} from "@/lib/store";
import type { Drawer, Pick } from "@/lib/types";
import { SampleBadge, shownName } from "./UsageGuide";
import MoveMenu from "./MoveMenu";

const GAP = 8; // D8
const SHELF_MAX = 20; // 옆으로 보여 주는 최대 장수 (D32)
const MIN_RATIO = 0.6; // 아주 긴 세로 캡처도 폭이 높이의 0.6배보다 좁아지지 않게
const MAX_RATIO = 3;
const DOTS_MAX = 5; // 이보다 쪽이 많으면 "2 / 8"

// 보던 자리 (이 탭을 쓰는 동안만, 새로고침하면 처음부터)
const savedScroll = new Map<string, number>();

/** 폰(640px 미만)은 줄 높이 100px, 그 밖은 160px (D8) */
function useRowHeight() {
  const [h, setH] = useState(() => (window.matchMedia("(min-width: 640px)").matches ? 160 : 100));
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)");
    const on = () => setH(mq.matches ? 160 : 100);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return h;
}

type Item = { kind: "pick"; pick: Pick } | { kind: "end" };
type Cell = { item: Item; width: number };

/**
 * 한 쪽씩 채워요 (D32): 보이는 한 화면(쪽) 안에서 윗줄을 왼→오른쪽으로 채우고, 다음 아랫줄, 그다음 쪽.
 * 줄마다 양 끝을 쪽 폭에 맞춰요 (마지막 줄은 그대로). 넣었을 때 쪽 폭에 더 가까워지면 그 줄에 넣어요.
 */
function packPages(items: Item[], natW: (it: Item) => number, pageW: number): Cell[][][] {
  const rows: Cell[][] = [];
  let row: Cell[] = [];
  let sum = 0;
  const fit = (r: Cell[], total: number) => {
    const avail = pageW - GAP * (r.length - 1);
    let used = 0;
    return r.map((c, i) => {
      const w = i === r.length - 1 ? avail - used : Math.round((c.width / total) * avail);
      used += w;
      return { ...c, width: w };
    });
  };
  for (const item of items) {
    const w = natW(item);
    const next = sum + (row.length ? GAP : 0) + w;
    if (row.length && next - pageW > pageW - sum) {
      rows.push(fit(row, sum - GAP * (row.length - 1)));
      row = [];
      sum = 0;
    }
    sum += (row.length ? GAP : 0) + w;
    row.push({ item, width: w });
  }
  if (row.length) rows.push(sum > pageW ? fit(row, sum - GAP * (row.length - 1)) : row);
  const pages: Cell[][][] = [];
  for (let i = 0; i < rows.length; i += 2) pages.push(rows.slice(i, i + 2));
  return pages;
}

function Shelf({
  open,
  onToggle,
  highlightId,
  onView,
  showMemo,
  onToggleMemo,
  ...data
}: ShelfData & {
  showMemo: boolean;
  onToggleMemo: (id: string, on: boolean) => void;
  open: boolean;
  onToggle: (id: string, open: boolean) => void;
  highlightId?: string | null;
  onView: (p: Pick) => void;
}) {
  const { id, name, icon, drawer, picks, stage } = data;
  const [editing, setEditing] = useState(false); // ✏️ 프로젝트 정보 적기
  const photo = drawer && canShow(drawer, "photo") ? labelPhotoOf(drawer, picks) : null;
  const h = useRowHeight();
  const kept = useMemo(() => keepStage(picks, stage), [picks, stage]);
  const none = kept.length === 0; // 비어 있다가 처음 담으면 칸이 새로 생겨서 폭을 다시 재요
  const shown = useMemo(() => (open ? kept : kept.slice(0, SHELF_MAX)), [kept, open]);
  const ratioOf = useRatios(shown);
  const more = kept.length - SHELF_MAX; // 옆줄에 다 못 담은 장수
  const endCard = !open && more > 0;
  const natW = (it: Item) =>
    it.kind === "end" ? Math.round(h * 0.9) : Math.round(Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratioOf(it.pick))) * h);
  const [pageW, setPageW] = useState(0); // 한 쪽 폭 = 보이는 폭
  const items: Item[] = shown.map((pick) => ({ kind: "pick", pick }) as Item);
  if (endCard) items.push({ kind: "end" });
  const pageList = pageW > 0 ? packPages(items, natW, pageW) : [];
  const stride = pageW + GAP; // 한 쪽 넘기는 거리

  // 옆으로 민 자리 → 쪽수 점 · 화살표 · 흐린 가장자리
  const scrollRef = useRef<HTMLDivElement>(null);
  const touched = useRef(false); // 사용자가 직접 밀었는지 (그 전에는 기억한 자리로 되돌려요)
  const [pos, setPos] = useState({ left: 0, max: 0, view: 1 });
  const measure = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setPageW(el.clientWidth);
    setPos({ left: el.scrollLeft, max: el.scrollWidth - el.clientWidth, view: el.clientWidth || 1 });
  }, []);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (!touched.current) el.scrollLeft = savedScroll.get(id) ?? 0; // 보던 자리로
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [id, pageList.length, open, none, measure]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (touched.current) savedScroll.set(id, el.scrollLeft);
    measure();
  };
  const touch = () => {
    touched.current = true;
  };

  const canister = (
          <FilmCanister
            name={name}
            none={none}
            color={drawer?.color ?? data.whole?.color ?? CAN_GRAY}
            own={drawer?.colorOwn || !!data.whole?.color}
            href={drawer ? `/drawer/${id}` : undefined}
            sub={drawer ? undefined : `자료 ${kept.length}개`}
            photo={photo ? <LabelPhoto blob={photo} className="aspect-[4/3]" /> : undefined}
            info={drawer ? canInfoOf(drawer, picks.length) : undefined}
            onEdit={drawer ? () => setEditing(true) : data.whole?.onEdit}
            editLabel={data.whole && "기간 · 색 수정"}
          />
  );
  const canLeft = pos.left > 2;
  const canRight = pos.left < pos.max - 2;
  const pages = pageList.length;
  const page = !canRight && pages > 1 ? pages - 1 : Math.min(Math.max(0, pages - 1), Math.round(pos.left / stride));
  const go = (left: number) => {
    touch();
    scrollRef.current?.scrollTo({ left, behavior: "smooth" });
  };
  const goPage = (i: number) => go(Math.min(pos.max, Math.max(0, i) * stride));
  const step = (dir: 1 | -1) => goPage(page + dir);

  const empty = picks.length === 0;
  const endCls =
    "flex shrink-0 flex-col items-center justify-center rounded-lg bg-neutral-200/80 text-xs text-neutral-600 hover:bg-neutral-300/80";
  // ‹ › 점 양옆 (D230): 점과 같은 회색으로 작게, 마우스를 올리면 진하게 · 끝에서는 흐리게 · 폰(마우스 없음)은 밀어서 넘겨서 안 그려요
  const pageArrow =
    "flex h-6 w-8 items-center justify-center rounded text-base leading-none text-neutral-400 enabled:hover:text-neutral-900 disabled:opacity-30 [@media(hover:none)]:hidden"

  return (
    <section id={`shelf-${id}`} className="group/head w-full scroll-mt-4" aria-label={`${name} 프로젝트`}>
      <header className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <div className="flex min-w-0 items-center gap-2">
          {drawer ? (
            <>
              <Link href={`/drawer/${id}`} className="flex min-w-0 items-center gap-1 rounded hover:underline focus-visible:outline-2">
                <h2 aria-label={name} className="min-w-0 truncate font-semibold">{shownName(drawer)}</h2>
                <ShelfCount total={picks.length} kept={kept.length} stage={stage} />
              </Link>
              {drawer.sample && <SampleBadge />}
              {/* 🎞️ ② 예시 줄에만: 처음 안내 다시 보기 (2026-12-24 사용자 "다시 보고 싶을 수도") */}
              {drawer.sample && <IntroAgainButton drawerId={id} name={name} />}
              <PinButton drawer={drawer} />
              {/* ✏️ 펼치면 필름통이 숨으니 연필을 이름 옆에 (D137) */}
              {open && !none && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  aria-label={`${name} 프로젝트 정보 수정`}
                  title="정보 수정"
                  className="-ml-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                >
                  <Icon name="edit" />
                </button>
              )}
            </>
          ) : (
            <>
              {icon && <Icon name={icon} />}
              <h2 className="shrink-0 font-semibold">{name}</h2>
              <ShelfCount total={picks.length} kept={kept.length} stage={stage} />
              {/* 🗓️ 폰과 펼친 줄에는 필름통 연필이 없어서 이름 옆에 (D140) */}
              {data.whole && <PeriodTool {...data.whole} pencil={open && !none ? "grid" : "grid sm:hidden"} />}
            </>
          )}
        </div>

        {/* 드로어마다 똑같이, 늘 같은 자리: 메모 보기 · 필터 · 펼치기 · 전체 보기 (D32 · D118, 늘 최근순).
            빈 프로젝트는 흐리게(누를 수 없게). 폰에서 좁으면 아랫줄로 내려가요 */}
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-0.5">
          <button
            type="button"
            aria-pressed={showMemo}
            aria-label={showMemo ? `${name} 메모 숨기기` : `${name} 사진에 메모 보이기`}
            onClick={() => onToggleMemo(id, !showMemo)}
            disabled={empty}
            className={shelfTool(showMemo)}
          >
            <ToolIcon name={showMemo ? "메모 숨기기" : "메모"} />
            <ToolWord on={showMemo}>{showMemo ? "메모 숨기기" : "메모 보기"}</ToolWord>
          </button>
          <StageFilter {...data} />
          <button type="button" aria-label={`${name} ${open ? "접기" : "펼치기"}`} onClick={() => onToggle(id, !open)} aria-expanded={open} disabled={empty} className={shelfTool(open)}>
            <ToolIcon name={open ? "접기" : "펼치기"} />
            <ToolWord on={open}>{open ? "접기" : "펼치기"}</ToolWord>
          </button>
          {drawer && (
            <Link href={`/drawer/${id}`} aria-label={`${name} 전체 보기`} className={shelfTool()}>
              <ToolIcon name="전체 보기" />
              <ToolWord on>전체 보기</ToolWord>
            </Link>
          )}
        </div>
      </header>

      {none ? (
        // 없을 때도 필름통은 그대로 두고 무채색으로 (D113)
        <div className="flex items-stretch" style={{ minHeight: h * 2 + GAP + (h >= 160 ? 28 : 24) }}>
          {canister}
          <FilmStrip attached>
            <div className="flex h-full flex-col items-center justify-center gap-3 px-3 py-3 text-center text-sm text-neutral-500">
              <NoneYet stage={data.stage} drawerId={data.drawer?.id} into={data.into} onAllTime={data.whole?.period ? data.whole.onClear : undefined} />
            </div>
          </FilmStrip>
        </div>
      ) : open ? (
        // 펼침: 그 자리에서 아래로 전부 — 은은한 필름 (D34)
        <FilmEdge>
        <div className="flex flex-wrap gap-2">
          {shown.map((pick) => (
            <PickTile
              key={pick.id}
              pick={pick}
              highlight={pick.id === highlightId}
              onView={onView}
              mode="box"
              showMemo={showMemo}
              style={{ position: "relative", width: natW({ kind: "pick", pick }), height: h }}
            />
          ))}
        </div>
        </FilmEdge>
      ) : (
        <>
          {/* 두 줄 = 진한 필름: 연회색 띠 + 위아래 흰 구멍 (D34) */}
          {/* 왼쪽 큰 필름통 + 이어져 나오는 필름 (사용자 그림, D34) */}
          {/* 필름통은 모든 드로어가 같은 크기 (두 줄 높이) — 사용자 요청 */}
          <div className="flex items-stretch" style={{ minHeight: h * 2 + GAP + (h >= 160 ? 28 : 24) }}>
          {canister}
          <FilmStrip attached>
          <div className="group/shelf relative">
            <div
              ref={scrollRef}
              onScroll={onScroll}
              onPointerDown={touch}
              onWheel={touch}
              onTouchStart={touch}
              onKeyDown={touch}
              className="flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              style={edgeFade(canLeft, canRight)}
            >
              {pageList.map((rows, i) => (
                <div key={i} className="flex shrink-0 snap-start flex-col gap-2" style={{ width: pageW }}>
                  {rows.map((row, j) => (
                    <div key={j} className="flex gap-2" style={{ height: h }}>
                      {row.map(({ item, width }) =>
                        item.kind === "pick" ? (
                          <PickTile
                            key={item.pick.id}
                            pick={item.pick}
                            highlight={item.pick.id === highlightId}
                            onView={onView}
                            mode="box"
                            showMemo={showMemo}
                            style={{ position: "relative", width, height: h }}
                          />
                        ) : (
                          <button
                            key="end"
                            type="button"
                            onClick={() => onToggle(id, true)}
                            className={endCls}
                            style={{ width }}
                          >
                            <span className="text-neutral-500">＋{more}장</span>
                            펼치기 ▾
                          </button>
                        ),
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {/* 옆에 더 있는 쪽 가장자리는 위 edgeFade로 그림 자체가 서서히 사라져요 (색 띠를 덮지 않아요 — 사용자) */}

          </div>
          </FilmStrip>
          </div>

          {/* 쪽수: ‹ 점 › (D230 · 사용자) — 점을 누르면 그 쪽으로, 많으면 숫자. 화살표는 PC만 (폰은 점만), 끝에서는 흐리게 */}
          {pages > 1 && (
            <div className="mt-1 flex items-center justify-center" role="group" aria-label={`${name} 쪽`}>
              <button type="button" aria-label={`${name} 앞으로`} disabled={!canLeft} onClick={() => step(-1)} className={pageArrow}>
                ‹
              </button>
              {pages <= DOTS_MAX ? (
                Array.from({ length: pages }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`${i + 1}쪽`}
                    aria-current={i === page ? "true" : undefined}
                    onClick={() => goPage(i)}
                    className="flex h-6 w-6 items-center justify-center"
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${i === page ? "bg-neutral-800" : "bg-neutral-300"}`} />
                  </button>
                ))
              ) : (
                <p className="px-1 text-center text-xs tabular-nums text-neutral-500">
                  {page + 1} / {pages}
                </p>
              )}
              <button type="button" aria-label={`${name} 옆으로 더 보기`} disabled={!canRight} onClick={() => step(1)} className={pageArrow}>
                ›
              </button>
            </div>
          )}
        </>
      )}
      {drawer && editing && <ProjectInfoEditor drawer={drawer} picks={picks} onClose={() => setEditing(false)} />}
    </section>
  );
}

/** 🎁 예시 미리보기 자료 수 ⓘ (D242 · 사용자: "물으면 보여주고" · "호버가 아니라 클릭했을 때"): 누르면 말풍선 · 다시 누르거나 바깥을 누르면 닫혀요 */
function CountTip({ n }: { n: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return (
    <span ref={ref} className="inline-flex sm:relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-describedby="sample-count-tip"
        className="-my-2 flex h-10 items-center gap-1 rounded px-1 text-sm text-neutral-500 hover:text-neutral-800"
      >
        자료 {n}개 <Icon name="info" className="text-neutral-500" />
      </button>
      <span
        id="sample-count-tip"
        role="tooltip"
        className={`${TIP_LG} absolute top-full z-30 mt-1 max-sm:inset-x-0 sm:left-0 sm:w-max sm:max-w-[18rem] text-[13px] leading-relaxed ${open ? "block" : "hidden"}`}
      >
        지금 보이는 예시에 든 이미지 · 링크 · 문서 수예요.
        <br />
        숨긴 예시와 메모 · 보드 · 일정은 세지 않아요.
      </span>
    </span>
  );
}

export default function DrawerShelves({
  picks,
  drawers: rawDrawers,
  highlightId,
  add,
  preview: previewAsked,
  only,
}: {
  only?: string; // 🎞️ 이 프로젝트 줄 하나만 (대문 "선택된 예시" 칸 · SampleBrowse) — 제목 · 칩 · 숨김 없이
  add?: ReactNode; // ＋ 새 프로젝트 만들기 (홈)
  preview?: boolean; // 내 프로젝트가 없을 때: 제목을 "예시 프로젝트 미리보기"로 (D242 · 사용자)
  picks: Pick[];
  drawers: Drawer[];
  highlightId?: string | null;
}) {
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [viewing, setViewing] = useState<Pick | null>(null);
  const [hidden, changeHidden] = useHiddenSamples(); // 🎁 예시 숨기기 · 보이기 (D235)
  const [hideAsk, setHideAsk] = useState<"show" | null>(null);
  const [view, setView] = useState<HomeView | null>(null); // null = 아직 불러오는 중 (깜빡임 방지)
  const [stages, setStages] = useState<Record<string, ShelfStage>>({}); // 🏷️ 드로어마다 종류 (D56)
  const [memoIds, setMemoIds] = useState<string[]>([]); // 📝 메모를 켜 둔 드로어
  // 🎁 예시 프로젝트는 내 것 뒤에 모아요 (D232 · 사용자 검토표: "처음 왔는데 이미 내 자료가 있는 것처럼 보여")
  const allDrawers = useMemo(() => {
    const all = homeDrawerOrder(rawDrawers);
    return [...all.filter((d) => !d.sample), ...all.filter((d) => d.sample)];
  }, [rawDrawers]);
  // ➜ [표지로 정하기 › 홈에서 보기] (D181): ?card=프로젝트 → 묶음 보기에서 그 카드로 가서 잠깐 표시
  useEffect(() => {
    if (view !== "bundles" || !allDrawers.length) return;
    const id = new URLSearchParams(window.location.search).get("card");
    if (!id) return;
    const t = setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-drawer-id="${CSS.escape(id)}"]`);
      window.history.replaceState(null, "", "/");
      if (!el) return;
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      el.dataset.flash = "1";
      setTimeout(() => delete el.dataset.flash, 2200);
    }, 300);
    return () => clearTimeout(t);
  }, [view, allDrawers.length]);
  const [statusOn, setStatusOn] = useState<StatusKey[]>([]); // 🔎 [상태 ▾] 거르기 (비면 모든 상태)
  // 🧭 따라 하기 시작: 상태 거르기를 풀고 줄 보기로 (고른 보기는 그대로 기억해요, D239)
  useTourReset(() => {
    setStatusOn([]);
    setView("shelves");
  });
  const drawers = useMemo(() => (statusOn.length ? allDrawers.filter((d) => statusOn.includes(statusOf(d))) : allDrawers), [allDrawers, statusOn]);

  const [period, setPeriod] = useState<Period | null>(null); // 🗓️ 전체에서 볼 기간 (D140)
  const [wholeColor, setWholeColor] = useState<string | null>(null);
  useEffect(() => {
    getOpenShelves().then(setOpenIds);
    getShelfStages().then(setStages);
    getMemoShelves().then(setMemoIds);
    getWholePeriod().then(setPeriod);
    getWholeColor().then(setWholeColor);
    loadStep(getHomeView(), "home-view") // ⏳ 회색 화면이 기다리는 읽기 (D280)
      .then((v) => setView(tourJustStarted() ? "shelves" : v))
      .catch(() => setView("shelves"));
  }, []);

  const selecting = useSelecting();
  const [editingWhole, setEditingWhole] = useState(false);
  const changeWhole = useCallback((p: Period | null, color: string | null) => {
    setPeriod(p);
    setWholeColor(color);
    savedScroll.delete("all");
    void saveWhole({ period: p, color });
  }, []);
  const choose = (v: HomeView) => {
    selecting.stop();
    setView(v);
    void setHomeView(v);
  };

  const toggle = useCallback((id: string, open: boolean) => {
    setOpenIds((prev) => (open ? [...new Set([...prev, id])] : prev.filter((x) => x !== id)));
    void setShelfOpen(id, open);
  }, []);

  const changeStage = useCallback((id: string, stage: ShelfStage) => {
    setStages((prev) => ({ ...prev, [id]: stage }));
    savedScroll.delete(id); // 종류를 바꾸면 첫 쪽부터
    void setShelfStage(id, stage);
  }, []);

  const toggleMemo = useCallback((id: string, on: boolean) => {
    setMemoIds((prev) => (on ? [...new Set([...prev, id])] : prev.filter((x) => x !== id)));
    void setMemoShelf(id, on);
  }, []);

  // 🎁 예시에만 있는 자료는 [전체]에도 세지도 않아요 (D234) — 예시 묶음에서만 보여요
  const ownPicks = useMemo(() => {
    const sampleIds = new Set(allDrawers.filter((d) => d.sample).map((d) => d.id));
    return picks.filter((p) => !(p.drawerIds.length > 0 && p.drawerIds.every((id) => sampleIds.has(id))));
  }, [picks, allDrawers]);

  // 두 보기가 같은 목록을 그려요 (D122): 📚 전체 · 프로젝트마다 · 📂 어느 프로젝트에도 없는 자료 (D27 · D97)
  const shelves = useMemo<ShelfData[]>(() => {
    const live = new Set(drawers.map((d) => d.id));
    const loose = picks.filter((p) => !p.drawerIds.some((d) => live.has(d)));
    const filtering = statusOn.length > 0;
    return [
      // D245 (사용자 점검): 내 프로젝트가 하나뿐이고 미지정 자료도 없으면 [전체]는 그 프로젝트와 똑같아서 빼요
      ...(filtering || (!ownPicks.length && drawers.every((d) => d.sample)) || (drawers.filter((d) => !d.sample).length === 1 && !loose.length) ? [] : [{ id: "all", name: "전체", icon: "all" as const, into: drawers, picks: period ? picksIn(ownPicks, drawers, period) : ownPicks, whole: { period, color: wholeColor, onEdit: () => setEditingWhole(true), onClear: () => changeWhole(null, wholeColor) } }]),
      ...drawers.map((d) => ({ id: d.id, name: d.name, drawer: d, picks: picks.filter((p) => p.drawerIds.includes(d.id)) })),
      ...(loose.length && !filtering ? [{ id: "none", name: "미지정", icon: "folder" as const, into: drawers, picks: loose }] : []),
    ].map((s) => ({ ...s, stage: stages[s.id] ?? "all", onStage: changeStage }));
  }, [picks, ownPicks, drawers, stages, changeStage, period, wholeColor, changeWhole, statusOn.length]);

  if (view === null) return <Loading shape="home" />;

  // 🔢 숫자는 내 것만 세요 (D232 · D234 1안 — 예시는 [예시 표시 설정]으로만)
  const mineDrawers = drawers.filter((d) => !d.sample).length;
  const sampleDrawers = drawers.length - mineDrawers;
  const minePicks = ownPicks.length;
  const sampleList = drawers.filter((d) => d.sample);
  const isHidden = (d?: Drawer | null) => !!d?.sample && hidden.ids.includes(d.id);
  const anyHidden = sampleList.some((d) => hidden.ids.includes(d.id)) || hidden.band;
  const firstSample = shelves.find((x) => x.drawer?.sample && !isHidden(x.drawer))?.id;
  const hasPicks = picks.length > 0; // 자료가 하나도 없으면 상태 · 보기 · 보내기를 숨겨요 (쓸 게 없어서)
  // 🎁 예시 미리보기 (D242 · 사용자): 내 것이 하나도 없으면 아래 목록은 예시 미리보기예요
  // - 제목 "예시 프로젝트 미리보기 | 자료 N개" + 설명 한 줄 · 눈 아이콘 없이
  // - [예시 표시 설정]은 위 둘러보기 칸과 같은 일이라, [자료 복사·이동]은 옮길 곳이 없어서 숨겨요
  // - 보고 있는 예시가 하나도 없으면 제목 칸까지 통째로 숨겨요
  const preview = !!previewAsked && minePicks === 0;
  const shownSamples = sampleList.filter((d) => !isHidden(d));
  const shownSamplePicks = picks.filter((p) => p.drawerIds.some((id) => shownSamples.some((d) => d.id === id))).length;
  if (preview && !shownSamples.length) return null;
  if (only) {
    const one = shelves.find((x) => x.id === only);
    if (!one) return null;
    return (
      <>
        <Shelf {...one} showMemo={memoIds.includes(one.id)} onToggleMemo={toggleMemo} open={openIds.includes(one.id)} onToggle={toggle} highlightId={highlightId} onView={setViewing} />
        {viewing?.image && <ImageViewer blob={viewing.image} alt={viewing.memo || "캡처"} pick={picks.find((p) => p.id === viewing.id) ?? viewing} pool={picks} onClose={() => setViewing(null)} />}
      </>
    );
  }

  // 🧱 줄 보기 / 📔 묶음 보기 (S34) — 고른 보기는 기억해요
  const switcher = (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
      {/* 글자 우선순위 (D234 · 사용자): 제목(18 굵게 · 진하게) > 전체 자료(14 중간 · 조금 연하게) > 숫자(14 보통 · 보조) > 예시 보기(13 보통 · 보조) */}
      {preview ? (
        <div className="relative flex min-w-0 flex-col gap-1">{/* relative: 폰에선 ⓘ 말풍선이 이 칸 폭에 맞춰 펼쳐져요 */}
          <div className="flex flex-wrap items-center">
            <h2 className="text-lg font-bold text-neutral-900">예시 프로젝트 미리보기</h2>
            <span aria-hidden className="mx-4 h-3.5 w-px bg-neutral-200" />
            <CountTip n={shownSamplePicks} />
          </div>
          <p className="text-[13px] text-neutral-500">예시는 내 프로젝트 수에 들어가지 않아요. 마음껏 눌러 보세요.</p>
        </div>
      ) : (
      <div className="flex min-w-0 flex-wrap items-center">
        <h2 className="flex items-baseline gap-1.5 text-lg font-bold text-neutral-900">
          내 프로젝트<span className="text-sm font-normal text-neutral-500">{statusOn.length ? `${drawers.length} / ${allDrawers.length}` : mineDrawers}</span>
        </h2>
        {/* 전체 자료: 묶음 보기에선 카드 대신 이 버튼으로 (누르면 줄 보기의 [전체]로 가요) · 바탕 없이, 마우스를 올리면 연한 회색 */}
        {(
          <>
            <span aria-hidden className="mx-4 h-3.5 w-px bg-neutral-200" />
            <button
              type="button"
              onClick={() => {
                choose("shelves");
                setTimeout(() => document.getElementById("shelf-all")?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
              }}
              className="-mx-2 h-8 shrink-0 rounded-lg px-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
            >
              내 자료 <span className="font-normal text-neutral-500">{minePicks}</span>
            </button>
          </>
        )}
      </div>
      )}
      {/* 🎁 예시 숨기기 · 보이기 (D235): [예시 모두 지우기]와 달리 지우지 않고 홈에서만 안 보이게 · 골라서 또는 모두 */}
      {sampleDrawers > 0 && !preview && (
        <button
          type="button"
          onClick={() => setHideAsk("show")}
          className="ml-6 flex shrink-0 items-center gap-1 rounded px-1 text-[13px] text-neutral-500 hover:text-neutral-900"
        >
          <Icon name={anyHidden ? "eyeOff" : "eye"} /> 예시 표시 설정
        </button>
      )}
      {hideAsk && (
        <SampleHideDialog
          samples={sampleList}
          hidden={hidden}
          onChange={(h) => {
            const more = h.ids.length < hidden.ids.length || (hidden.band && !h.band);
            void changeHidden(h);
            if (more) {
              choose("shelves");
              setTimeout(() => document.getElementById("samples-mine")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
            }
          }}
          onClose={() => setHideAsk(null)}
        />
      )}
      {editingWhole && <WholeDialog now={period} nowColor={wholeColor} picks={picks} drawers={drawers} onSave={changeWhole} onClose={() => setEditingWhole(false)} />}
      {/* 오른쪽: 상태 · 보기 | 담기 · 새 프로젝트 (폰은 두 줄로 나눠요) */}
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2 max-sm:w-full max-sm:justify-between">
        <div className="flex items-center gap-2">
          {hasPicks && allDrawers.length > 0 && <StatusFilter drawers={allDrawers} on={statusOn} onChange={setStatusOn} />}
          {hasPicks && <div className="flex items-center gap-0.5 rounded-lg bg-neutral-100 p-1" role="group" aria-label="보기 바꾸기">
            {(
              [
                ["shelves", "[:rows:] 줄 보기"],
                ["bundles", "[:book:] 묶음 보기"],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => choose(v)}
                className={`h-7 rounded-md px-3 text-sm ${view === v ? "bg-white font-semibold text-neutral-900 shadow-sm" : "text-neutral-600 hover:text-neutral-900"}`}
              >
                <IconText>{label}</IconText>
              </button>
            ))}
          </div>}
        </div>
        {hasPicks && !preview && <span aria-hidden className="mx-1 h-6 w-px bg-neutral-200 max-sm:hidden" />}
        <div className="flex items-center gap-2 max-sm:flex-wrap max-sm:gap-1.5">
          {/* ＋ 자료 추가하기 (D216): 홈에서도 바로 이미지 · 문서 · 링크 · 캡처를 올리고, 넣을 프로젝트를 골라요 */}
          {hasPicks && !preview && drawers.some((d) => !d.deletedAt) && <MoveMenu />}
          {/* [프로젝트에 담기]는 [＋ 추가하기 ⌄ → 다른 프로젝트에서 가져오기]로 합쳤어요 (D223) */}
          {add}
        </div>
      </div>
    </div>
  );

  // 🔎 고른 상태의 프로젝트가 하나도 없을 때
  const noneFound = statusOn.length > 0 && drawers.length === 0 && (
    <div role="status" className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-neutral-300 px-4 py-12 text-center">
      <p className="font-medium text-neutral-800">고른 상태의 프로젝트가 없어요</p>
      <button type="button" onClick={() => setStatusOn([])} className={BTN_SUB}>
        모든 상태 보기
      </button>
    </div>
  );

  // 예시를 모두 숨겨서 보이는 게 없으면, 할 일을 알려요 (D235) — 줄 보기 · 묶음 보기 같게 (D239)
  const allHiddenNote = shelves.length > 0 && shelves.every((x) => isHidden(x.drawer)) && (
    <p className="rounded-xl border border-dashed border-neutral-300 px-5 py-10 text-center text-sm text-neutral-500">
      예시를 모두 숨겼어요. [＋ 새 프로젝트]로 내 프로젝트를 만들거나, 위의 [예시 표시 설정]에서 다시 보이게 할 수 있어요.
    </p>
  );
  if (view === "bundles") {
    return (
      <div className={`flex ${PAGE} flex-col gap-10`}>
        {/* 제목 줄과 카드 사이: 뒷종이가 위로 10px쯤 올라와서 40px을 둬요 (보이는 틈 약 30px) */}
        {switcher}
        {noneFound}
        {allHiddenNote}
        <DrawerBundles
          shelves={shelves.filter((x) => x.id !== "all" && !isHidden(x.drawer))} // [전체]는 제목 줄 [내 자료] 버튼으로 · 숨긴 예시는 빼요 (D239)
          onOpen={(id) => {
            // 전체 · 미지정은 프로젝트 화면이 없어서 줄 보기의 그 자리로 가요
            choose("shelves");
            setTimeout(() => document.getElementById(`shelf-${id}`)?.scrollIntoView({ block: "start" }), 100);
          }}
        />
      </div>
    );
  }

  const chipDrawers = drawers.filter((d) => !isHidden(d));
  return (
    <div className={`flex ${PAGE} flex-col gap-8`}>
      <div className="-mb-4 flex flex-col gap-3">
        {switcher}
        {noneFound}
        {/* 드로어 바로가기 칩: 누르면 그 드로어로 내려가요 */}
        {chipDrawers.length >= 2 && !preview && ( // 덜어내기 (V4): 미리보기일 땐 위 둘러보기 카드가 같은 일을 해요
          <nav
            aria-label="프로젝트 바로가기"
            className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {chipDrawers.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() =>
                  document.getElementById(`shelf-${d.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
                className="flex shrink-0 items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-1 text-sm text-neutral-700 hover:bg-neutral-100"
              >
                <span className="h-2 w-2 rounded-full ring-1 ring-inset ring-black/10" style={{ background: d.color }} aria-hidden />
                {d.pinnedAt && <span aria-hidden><Icon name="pin" /></span>}
                {d.name}
              </button>
            ))}
          </nav>
        )}
      </div>
      {allHiddenNote}
      {shelves.filter((x) => !isHidden(x.drawer)).map((s) => (
        <Fragment key={s.id}>
        {s.id === firstSample && !preview && ( // 미리보기 제목이 이미 "예시"라 겹쳐요
          <div id="samples-mine" className="-mb-4 flex scroll-mt-20 items-center gap-3 pt-2">
            <h2 className="text-base font-bold text-neutral-500">체험 중인 예시</h2>
            <span className="text-sm text-neutral-500">둘러보기용이에요 · 지워도 괜찮아요</span>
            <span aria-hidden className="h-px flex-1 bg-neutral-200" />
          </div>
        )}
        <Shelf
          key={`${s.id}-${s.stage}${s.whole?.period ? `-${s.whole.period.from}-${s.whole.period.to}` : ""}`} // 종류를 바꾸면 새로 그려서 첫 쪽부터
          {...s}
          showMemo={memoIds.includes(s.id)}
          onToggleMemo={toggleMemo}
          open={openIds.includes(s.id)}
          onToggle={toggle}
          highlightId={highlightId}
          onView={setViewing}
        />
        </Fragment>
      ))}
      <RemoteDrawers drawers={drawers} />
      {viewing?.image && (
        <ImageViewer
          blob={viewing.image}
          alt={viewing.memo || "캡처"}
          pick={picks.find((p) => p.id === viewing.id) ?? viewing}
          pool={picks}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

// ↔ 옆에 더 있는 쪽 가장자리: 회색 띠를 덮지 않고 그림이 바탕 속으로 서서히 사라져요 (D230 · 사용자: "경계가 도드라져 보여")
function edgeFade(left: boolean, right: boolean) {
  if (!left && !right) return undefined;
  const W = 20; // 얇게 (사용자: "너무 안쪽부터 쭉") · 부드럽게 휘는 곡선으로 사라져요 ("자연스럽게")
  const ease = [0.06, 0.3, 0.62, 0.86, 0.97, 1]; // 끝 → 안쪽
  const side = (at: (px: number) => string) => ease.map((a, i) => `rgb(0 0 0 / ${a}) ${at((W * i) / (ease.length - 1))}`).join(", ");
  const stops = [
    left ? side((px) => `${px}px`) : "#000 0",
    right ? side((px) => `calc(100% - ${px}px)`).split(", ").reverse().join(", ") : "#000 100%",
  ].join(", ");
  const m = `linear-gradient(to right, ${stops})`;
  return { WebkitMaskImage: m, maskImage: m };
}
