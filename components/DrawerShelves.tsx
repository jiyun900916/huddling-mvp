"use client";

// 📚 드로어별 보기 (slices S5 · decisions D8 · D32)
// 맨 위 📚 전체, 그 아래 드로어마다: 이름·색·픽 수 + 📌 고정 + [전체 보기 →] + 옆으로 미는 두 줄
// - 줄 높이 160px · 간격 8px, 폰은 100px (D8). 한 쪽씩 채워요: 쪽마다 윗줄 왼→오른쪽, 그다음 아랫줄 (줄 양 끝 맞춤)
// - 옆으로는 20장까지. 더 있으면 줄 끝에 [전체 보기 →] 카드 (📚 전체는 [전체 펼치기])
// - 스크롤 바는 숨기고 쪽수 점(5쪽 넘으면 "2 / 8") · 더 있는 쪽 가장자리 흐리게 · 화살표는 마우스를 올렸을 때만
// - 보던 자리는 이 탭을 쓰는 동안 기억해요 (드로어 화면에 갔다 와도 그 자리)
// - 드로어 순서: 📌 고정 먼저, 나머지는 최근에 픽한 순 (homeDrawerOrder). 바로가기 칩·📔 묶음 보기도 같은 순서
// - 썸네일 한 번 누르면 열기 (S3 · D26): 링크는 새 탭, 캡처는 크게 보기

import { isDoc } from "./DocFile";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import ImageViewer from "./ImageViewer";
import { addFiles } from "./addFiles";
import { usePickInfo } from "./PickMenu";
import { FilmCanister, FilmEdge, FilmStrip } from "./Film";
import { LabelPhoto, ProjectInfoEditor, periodLabel, StatusPill, labelPhotoOf } from "./ProjectInfo";
import { RemoteDrawers } from "./Remote";
import PickTile from "./PickTile";
import { SelectButton, useSelecting } from "./Selecting";
import DrawerBundles from "./DrawerBundles";
import { useRatios } from "./useRatios";
import {
  getHomeView,
  getMemoShelves,
  getShelfSorts,
  getShelfStages,
  setShelfStage,
  type ShelfStage,
  getOpenShelves,
  homeDrawerOrder,
  setDrawerPinned,
  setHomeView,
  setShelfOpen,
  setMemoShelf,
  setShelfSort,
  type HomeView,
  type PickSort,
} from "@/lib/store";
import { PICK_STAGES, type Drawer, type Pick, type PickStage } from "@/lib/types";

const GAP = 8; // D8
const SHELF_MAX = 20; // 옆으로 보여 주는 최대 장수 (D32)
const MIN_RATIO = 0.6; // 아주 긴 세로 캡처도 폭이 높이의 0.6배보다 좁아지지 않게
const MAX_RATIO = 3;
const DOTS_MAX = 5; // 이보다 쪽이 많으면 "2 / 8"

// 📚 전체 정렬 (D32). 가나다순은 메모 → 제목 → 사이트 이름
const SORTS: [PickSort, string][] = [
  ["recent", "최근순"],
  ["oldest", "오래된순"],
  ["name", "가나다순"],
];
// 🏷️ 종류 고르기 (D56)
const STAGES: [ShelfStage, string][] = [["all", "전체"], ...PICK_STAGES.map(([k, icon, name]) => [k, `${icon} ${name}`] as [ShelfStage, string]), ["doc", "📄 문서"]];
/** 받침이 있으면 "이", 없으면 "가" (최종본이 · 레퍼런스가) */
const josa = (w: string) => {
  const c = w.charCodeAt(w.length - 1) - 0xac00;
  return c >= 0 && c < 11172 && c % 28 !== 0 ? "이" : "가";
};
const nameOf = (p: Pick) => (p.memo || p.title || p.siteName || "캡처").trim();
function sortPicks(picks: Pick[], sort: PickSort) {
  if (sort === "recent") return picks; // 원래 최근 것부터
  if (sort === "oldest") return [...picks].reverse();
  return [...picks].sort((a, b) => nameOf(a).localeCompare(nameOf(b), "ko", { numeric: true }));
}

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
  id,
  name,
  color,
  icon = "📚",
  pinned,
  picks,
  open,
  onToggle,
  highlightId,
  onView,
  showMemo,
  onToggleMemo,
  sort,
  onSort,
  stage,
  onStage,
  drawer,
}: {
  drawer?: Drawer; // 없으면 📚 전체
  showMemo: boolean;
  onToggleMemo: (id: string, on: boolean) => void;
  sort: PickSort;
  onSort: (id: string, sort: PickSort) => void;
  stage: ShelfStage;
  onStage: (id: string, stage: ShelfStage) => void;
  id: string;
  name: string;
  color?: string; // 없으면 📚 전체 · 📂 미지정
  icon?: string;
  pinned?: boolean;
  picks: Pick[];
  open: boolean;
  onToggle: (id: string, open: boolean) => void;
  highlightId?: string | null;
  onView: (p: Pick) => void;
}) {
  const isAll = !color;
  const [editing, setEditing] = useState(false); // ✏️ 프로젝트 정보 적기
  const photo = drawer ? labelPhotoOf(drawer, picks) : null;
  const h = useRowHeight();
  const kept = useMemo(
    () => (stage === "all" ? picks : stage === "doc" ? picks.filter(isDoc) : picks.filter((p) => !isDoc(p) && (p.stage ?? "ref") === stage)),
    [picks, stage],
  );
  const sorted = useMemo(() => sortPicks(kept, sort), [kept, sort]);
  const stageName = STAGES.find(([k]) => k === stage)?.[1] ?? "";
  const shown = useMemo(() => (open ? sorted : sorted.slice(0, SHELF_MAX)), [sorted, open]);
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
  }, [id, pageList.length, open, measure]);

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
            none={kept.length === 0}
            color={color ?? "#737373"}
            href={drawer ? `/drawer/${id}` : undefined}
            sub={drawer ? undefined : `${kept.length}장`}
            photo={photo ? <LabelPhoto blob={photo} className="aspect-[4/3]" /> : undefined}
            info={drawer && (drawer.status || periodLabel(drawer)) ? <CanisterInfo drawer={drawer} /> : undefined}
            onEdit={drawer ? () => setEditing(true) : undefined}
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
  // 조용하게 (D32): 평소엔 연한 회색, 드로어에 마우스를 올리면 조금 진하게,
  // 기본값에서 바꿔 둔 것(📝 켜짐 · 최근순 아닌 정렬 · 펼침)만 늘 진하게
  const tool = (on = false) =>
    `shrink-0 rounded-full px-2.5 py-1 text-sm transition-colors disabled:opacity-40 has-[:disabled]:opacity-40 ${
      on
        ? "bg-neutral-100 font-medium text-neutral-900"
        : "text-neutral-400 group-hover/head:text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:text-neutral-900 disabled:hover:bg-transparent"
    }`;
  const endCls =
    "flex shrink-0 flex-col items-center justify-center rounded-lg bg-neutral-200/80 text-xs text-neutral-600 hover:bg-neutral-300/80";
  const arrowCls =
    "absolute top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-lg shadow-md opacity-0 transition-opacity group-hover/shelf:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:hidden";

  return (
    <section id={`shelf-${id}`} className="group/head w-full scroll-mt-4" aria-label={`${name} 프로젝트`}>
      <header className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <div className="flex min-w-0 items-center gap-2">
          {!color && <span aria-hidden>{icon}</span>}
          {isAll ? (
            <>
              <h2 className="shrink-0 font-semibold">{name}</h2>
              <span className="shrink-0 text-sm text-neutral-400">
                {picks.length}
                {stage !== "all" && <span className="text-neutral-600"> · {stageName.split(" ")[1]} {kept.length}</span>}
              </span>
            </>
          ) : (
            <Link
              href={`/drawer/${id}`}
              className="flex min-w-0 items-center gap-1 rounded hover:underline focus-visible:outline-2"
            >
              <h2 className="min-w-0 truncate font-semibold">{name}</h2>
              <span className="shrink-0 text-sm text-neutral-400">
                {picks.length}
                {stage !== "all" && <span className="text-neutral-600"> · {stageName.split(" ")[1]} {kept.length}</span>}
              </span>
            </Link>
          )}
          {!isAll && (
            <button
              type="button"
              aria-pressed={!!pinned}
              aria-label={pinned ? `${name} 고정 풀기` : `${name} 맨 위에 고정`}
              title={pinned ? "고정 풀기" : "맨 위에 고정"}
              onClick={() => void setDrawerPinned(id, !pinned)}
              className={`shrink-0 rounded-full px-1.5 py-0.5 text-sm hover:bg-neutral-100 ${
                pinned ? "" : "opacity-30 grayscale hover:opacity-70"
              }`}
            >
              📌
            </button>
          )}
        </div>

        {/* 드로어마다 똑같이, 늘 같은 자리: 📝 메모 · 정렬 · 펼치기 · 전체 보기 (D32).
            빈 프로젝트는 흐리게(누를 수 없게). 폰에서 좁으면 아랫줄로 내려가요 */}
        <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-0.5">
              <button
                type="button"
                aria-pressed={showMemo}
                aria-label={showMemo ? `${name} 메모 숨기기` : `${name} 사진에 메모 보이기`}
                title={showMemo ? "메모 숨기기" : "사진에 메모 보이기"}
                onClick={() => onToggleMemo(id, !showMemo)}
                disabled={empty}
                className={tool(showMemo)}
              >
                📝<span className="hidden sm:inline"> 메모</span>
              </button>
              <label className={`relative ${tool(stage !== "all")} px-0 py-0`}>
                <span className="sr-only">{name} 종류</span>
                <select
                  value={stage}
                  onChange={(e) => onStage(id, e.target.value as ShelfStage)}
                  disabled={empty}
                  className="cursor-pointer appearance-none rounded-full bg-transparent py-1 pl-3 pr-6 [color:inherit] outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
                >
                  {STAGES.map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px]" aria-hidden>
                  ▾
                </span>
              </label>
              <label className={`relative ${tool(sort !== "recent")} px-0 py-0`}>
                <span className="sr-only">{name} 정렬</span>
                <select
                  value={sort}
                  onChange={(e) => onSort(id, e.target.value as PickSort)}
                  disabled={empty}
                  className="cursor-pointer appearance-none rounded-full bg-transparent py-1 pl-3 pr-6 [color:inherit] outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
                >
                  {SORTS.map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px]" aria-hidden>
                  ▾
                </span>
              </label>
              <button
                type="button"
                onClick={() => onToggle(id, !open)}
                aria-expanded={open}
                disabled={empty}
                className={tool(open)}
              >
                {open ? "접기 ▴" : "펼치기 ▾"}
              </button>
            {!isAll && (
              <Link href={`/drawer/${id}`} className={tool()}>
                전체 보기 →
              </Link>
            )}
        </div>
      </header>

      {kept.length === 0 ? (
        // 없을 때도 필름통은 그대로 두고 무채색으로 (D113)
        <div className="flex items-stretch" style={{ minHeight: h * 2 + GAP + (h >= 160 ? 28 : 24) }}>
          {canister}
          <FilmStrip attached>
            <div className="flex h-full flex-col items-center justify-center gap-3 px-3 text-center text-sm text-neutral-500">
              {picks.length === 0 ? (
                "아직 비어 있어요"
              ) : (
                <span>
                  {isAll ? "아직" : "이 프로젝트엔"} {stageName}
                  {josa(stageName)} 없어요{isAll ? " (홈 아래 🎁 예시로 미리 볼 수도 있어요)" : ""}
                </span>
              )}
              {drawer && <AddHere drawerId={id} stage={stage === "all" ? "ref" : stage} what={stage === "all" ? "자료" : stageName.split(" ")[1]} />}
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
                            <span className="text-neutral-400">＋{more}장</span>
                            펼치기 ▾
                          </button>
                        ),
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>

            {/* 옆에 더 있는 쪽 가장자리를 흐리게 */}
            {canLeft && (
              <span
                className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-neutral-100 to-transparent"
                aria-hidden
              />
            )}
            {canRight && (
              <span
                className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-neutral-100 to-transparent"
                aria-hidden
              />
            )}

            {/* 화살표: 마우스를 올렸을 때만 (폰은 없음). 처음엔 ›만, 끝에선 ‹만 */}
            {canLeft && (
              <button type="button" aria-label={`${name} 앞으로`} onClick={() => step(-1)} className={`${arrowCls} left-1`}>
                ‹
              </button>
            )}
            {canRight && (
              <button
                type="button"
                aria-label={`${name} 옆으로 더 보기`}
                onClick={() => step(1)}
                className={`${arrowCls} right-1`}
              >
                ›
              </button>
            )}
          </div>
          </FilmStrip>
          </div>

          {/* 쪽수: 점(누르면 그 쪽으로), 많으면 숫자 */}
          {pages > 1 &&
            (pages <= DOTS_MAX ? (
              <div className="mt-1 flex justify-center" role="group" aria-label={`${name} 쪽`}>
                {Array.from({ length: pages }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`${i + 1}쪽`}
                    aria-current={i === page ? "true" : undefined}
                    onClick={() => goPage(i)}
                    className="flex h-6 w-6 items-center justify-center"
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${i === page ? "bg-neutral-800" : "bg-neutral-300"}`}
                    />
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-center text-xs tabular-nums text-neutral-400">
                {page + 1} / {pages}
              </p>
            ))}
        </>
      )}
      {drawer && editing && <ProjectInfoEditor drawer={drawer} picks={picks} onClose={() => setEditing(false)} />}
    </section>
  );
}

export default function DrawerShelves({
  picks,
  drawers: rawDrawers,
  highlightId,
}: {
  picks: Pick[];
  drawers: Drawer[];
  highlightId?: string | null;
}) {
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [viewing, setViewing] = useState<Pick | null>(null);
  const [view, setView] = useState<HomeView | null>(null); // null = 아직 불러오는 중 (깜빡임 방지)
  const [sorts, setSorts] = useState<Record<string, PickSort>>({}); // 드로어마다 정렬
  const [stages, setStages] = useState<Record<string, ShelfStage>>({}); // 🏷️ 드로어마다 종류 (D56)
  const [memoIds, setMemoIds] = useState<string[]>([]); // 📝 메모를 켜 둔 드로어
  const drawers = useMemo(() => homeDrawerOrder(rawDrawers), [rawDrawers]);

  useEffect(() => {
    getOpenShelves().then(setOpenIds);
    getShelfSorts().then(setSorts);
    getShelfStages().then(setStages);
    getMemoShelves().then(setMemoIds);
    getHomeView()
      .then(setView)
      .catch(() => setView("shelves"));
  }, []);

  const selecting = useSelecting();
  const choose = (v: HomeView) => {
    selecting.stop();
    setView(v);
    void setHomeView(v);
  };

  const toggle = useCallback((id: string, open: boolean) => {
    setOpenIds((prev) => (open ? [...new Set([...prev, id])] : prev.filter((x) => x !== id)));
    void setShelfOpen(id, open);
  }, []);

  const changeSort = useCallback((id: string, sort: PickSort) => {
    setSorts((prev) => ({ ...prev, [id]: sort }));
    savedScroll.delete(id); // 정렬을 바꾸면 첫 쪽부터
    void setShelfSort(id, sort);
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

  // 드로어마다 같은 도구 (정렬을 바꾸면 key가 바뀌어 새로 그려서 첫 쪽부터)
  const shelfProps = (id: string) => {
    const sort = sorts[id] ?? "recent";
    const stage = stages[id] ?? "all";
    return {
      key: `${id}-${sort}-${stage}`,
      id,
      sort,
      onSort: changeSort,
      stage,
      onStage: changeStage,
      showMemo: memoIds.includes(id),
      onToggleMemo: toggleMemo,
      open: openIds.includes(id),
      onToggle: toggle,
      highlightId,
      onView: setViewing,
    };
  };

  const byDrawer = new Map<string, Pick[]>();
  for (const p of picks) for (const id of p.drawerIds) byDrawer.set(id, [...(byDrawer.get(id) ?? []), p]);

  if (view === null) return null;

  // 🧱 줄 보기 / 📔 묶음 보기 (S34) — 고른 보기는 기억해요
  const switcher = (
    <div className="flex items-center justify-end gap-1">
      {view === "shelves" && <SelectButton className="mr-auto" />}
      <div className="flex items-center gap-1" role="group" aria-label="보기 바꾸기">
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
            view === v
              ? "bg-neutral-100 font-medium text-neutral-900"
              : "text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
          }`}
        >
          {label}
        </button>
      ))}
      </div>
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
      <div className="-mb-4 flex flex-col gap-3">
        {switcher}
        {/* 드로어 바로가기 칩: 누르면 그 드로어로 내려가요 */}
        {drawers.length >= 2 && (
          <nav
            aria-label="프로젝트 바로가기"
            className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {drawers.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() =>
                  document.getElementById(`shelf-${d.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
                className="flex shrink-0 items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1 text-sm text-neutral-700 hover:bg-neutral-100"
              >
                <span className="h-2 w-2 rounded-full" style={{ background: d.color }} aria-hidden />
                {d.pinnedAt && <span aria-hidden>📌</span>}
                {d.name}
              </button>
            ))}
          </nav>
        )}
      </div>
      {(() => {
        const { key, ...rest } = shelfProps("all");
        return <Shelf key={key} {...rest} name="전체" picks={picks} />;
      })()}
      {drawers.map((d) => {
        const { key, ...rest } = shelfProps(d.id);
        return (
          <Shelf
            key={key}
            {...rest}
            drawer={d}
            name={d.name}
            color={d.color}
            pinned={!!d.pinnedAt}
            picks={byDrawer.get(d.id) ?? []}
          />
        );
      })}
      {/* 📂 어느 프로젝트에도 없는 자료 (D27 · D97) */}
      {(() => {
        const live = new Set(drawers.map((d) => d.id));
        const loose = picks.filter((p) => !p.drawerIds.some((d) => live.has(d)));
        const { key, ...rest } = shelfProps("none");
        return loose.length > 0 && <Shelf key={key} {...rest} name="미지정" icon="📂" picks={loose} />;
      })()}
      <RemoteDrawers drawers={drawers} />
      {viewing?.image && (
        <ImageViewer
          blob={viewing.image}
          alt={viewing.memo || "캡처"}
          pick={picks.find((p) => p.id === viewing.id) ?? viewing}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

/** ＋ 문서 추가하기: 빈 줄에서 바로 파일 고르기 (D114) */
function AddHere({ drawerId, stage, what }: { drawerId: string; stage: PickStage | "doc"; what: string }) {
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const openInfo = usePickInfo();
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => ref.current?.click()}
        className="rounded-full bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-50"
      >
        {busy ? "담는 중…" : `＋ ${what} 추가하기`}
      </button>
      <input
        ref={ref}
        type="file"
        multiple
        accept={stage === "doc" ? undefined : "image/*"}
        aria-label={`${what} 파일 고르기`}
        className="hidden"
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (!files.length) return;
          setBusy(true);
          const first = await addFiles(files, { drawerId, stage });
          setBusy(false);
          if (first && stage !== "ref") openInfo(first); // 시안 · 최종본은 어떤 작업인지 골라요
        }}
      />
    </>
  );
}

/** 🎞️ 필름통 이름표: 상태 · 기간만 (D63) — 협업 · 담당자 · 설명은 드로어 화면에서 */
function CanisterInfo({ drawer }: { drawer: Drawer }) {
  const period = periodLabel(drawer);
  return (
    <>
      {drawer.status && <StatusPill status={drawer.status} className="mb-0.5" />}
      {period && <p className="truncate text-neutral-500">🗓️ {period}</p>}
    </>
  );
}
