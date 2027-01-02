"use client";

// 크게 보기 창 (slices S7 · decisions D25 → D199 새 배치)
// - 그림과 설명을 한 묶음으로 화면 가운데에. 설명 자리는 그림 비율로 정해요(가로 2:1 이상 · 폰 → 아래, 나머지 → 오른쪽).
//   직접 [우측 배치] / [하단 배치]를 고르면 그걸 기억해요. [설명 숨기기]로 그림만 크게.
// - 그림 아래 도구: [−] 배율 [+] · [화면 맞춤] · [원본 크기]. 그림을 누르면 원본 ↔ 화면 맞춤, 휠 · 끌기로 확대 · 이동.
//   마우스를 2.5초 안 움직이면 도구 · 화살표가 숨어요.
// - 이전 · 다음: 화면 좌우 ‹ › · 키보드 ← → · "3 / 12". 순서는 지금 화면에 보이는 자료 순서(검색 · 필터 결과 그대로).
// - Esc · ✕ · 바깥 누르기로 닫혀요. 닫아도 뒤 화면 스크롤 자리는 그대로.

import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { showUndo } from "./Undo";
import { sharePick, shareText } from "@/lib/share";
import { useRouter } from "next/navigation";
import { useEditMemo, useEditSource } from "./PickMenu";
import { useObjectUrl } from "./useObjectUrl";
import { backFor, useClearTone } from "./useClearTone";
import {
  listDrawers,
  getViewerMemoSide,
  setViewerMemoSide,
  type MemoSide,
} from "@/lib/store";
import type { Pick } from "@/lib/types";
import { siteNameOf } from "@/lib/url";
import { UsageLink } from "./UsageGuide";

const PANEL = 300; // 설명 패널 넓이
const GAP = 24; // 그림 ↔ 패널
const TOOL = 56; // 그림 아래 도구 줄
const STAGE: Record<string, string> = {
  ref: "레퍼런스",
  confirm: "시안",
  final: "최종본",
  doc: "문서",
};

function useViewport() {
  const read = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [vp, setVp] = useState(read);
  useEffect(() => {
    const on = () => setVp(read());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return vp;
}

export default function ImageViewer({
  blob,
  alt,
  onClose,
  pick,
  pool,
}: {
  blob: Blob;
  alt: string;
  onClose: () => void;
  pick?: Pick; // 있으면 설명 패널을 보여 줘요 (픽하기 창 미리보기에는 없음)
  pool?: Pick[]; // 이전 · 다음으로 넘길 수 있는 자료들 (화면에 보이는 순서로 골라 써요)
}) {
  // ── 이전 · 다음: 화면에 보이는 자료 순서 (열 때 한 번 읽어요)
  const [order] = useState<string[]>(() => {
    if (!pick || !pool) return [];
    const has = new Map(
      pool.filter((p) => p.image && !p.deletedAt).map((p) => [p.id, p]),
    );
    const ids: string[] = [];
    document.querySelectorAll<HTMLElement>("[data-pick-id]").forEach((el) => {
      const id = el.dataset.pickId!;
      if (has.has(id) && !ids.includes(id)) ids.push(id);
    });
    if (!ids.includes(pick.id)) ids.unshift(pick.id);
    return ids;
  });
  const [curId, setCurId] = useState(pick?.id ?? "");
  const cur =
    (pick && curId !== pick.id ? pool?.find((p) => p.id === curId) : pick) ??
    pick;
  const idx = order.indexOf(curId);
  const curBlob = cur && cur.id !== pick?.id && cur.image ? cur.image : blob;

  const [tryKey, setTryKey] = useState(0);
  const src = useObjectUrl(curBlob);
  const back = backFor(useClearTone(curBlob)); // 투명한 검은 로고도 까만 화면에서 보이게
  const [failed, setFailed] = useState(false);
  const [nat, setNat] = useState<{ w: number; h: number } | null>(
    cur?.width && cur?.height ? { w: cur.width, h: cur.height } : null,
  );
  const [loaded, setLoaded] = useState(false);

  const vp = useViewport();
  const wide = vp.w >= 768;
  // 🪟 자세히 보기 (2026-12-25 시안 기록/대문-시안/자료추가/상세-시안.png): PC 왼쪽 메뉴가 있으면 메뉴는 두고 밝은 앱 화면으로
  //    위 위치 줄(‹ 돌아가기 / 프로젝트 / 구분) · 가운데 큰 그림 · 오른쪽 정보 칸. 폰 · 보드 화면은 예전처럼 어두운 전체 화면
  const [navOn] = useState(() => typeof document !== "undefined" && document.body.dataset.nav === "on");
  const light = !!pick && navOn && vp.w >= 1024;
  const SIDE = light ? 240 : 0; // 왼쪽 메뉴 넓이
  const TOP = light ? 72 : 0; // 위치 줄
  const PAD = light ? 32 : wide ? 40 : 12;
  const [drawerName, setDrawerName] = useState("");
  const [side, setSide] = useState<MemoSide>("auto");
  const [hidePanel, setHidePanel] = useState(false);
  const editMemo = useEditMemo();
  const editSource = useEditSource();
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [panelH, setPanelH] = useState(150);

  useEffect(() => {
    if (pick) void getViewerMemoSide().then((s) => setSide(s));
  }, [pick]);
  useEffect(() => {
    if (!light || !pick) return;
    const id = /^\/drawer\/([^/?#]+)/.exec(window.location.pathname)?.[1] ?? pick.drawerIds[0];
    void listDrawers().then((ds) => setDrawerName((ds.find((d) => d.id === id)?.name ?? "").replace(/^예시\s*·\s*/, "")));
  }, [light, pick]);

  // 뒤 화면이 같이 스크롤되지 않게 (닫으면 그 자리 그대로)
  useEffect(() => {
    const el = document.documentElement;
    const was = el.style.overflow;
    el.style.overflow = "hidden";
    return () => {
      el.style.overflow = was;
    };
  }, []);

  // 설명 자리: 직접 고른 게 없으면 그림 비율로
  const ratio = nat ? nat.w / nat.h : 1;
  const place: "side" | "bottom" = light
    ? "side"
    : !wide
    ? "bottom"
    : side === "auto"
      ? ratio >= 2
        ? "bottom"
        : "side"
      : side;
  const showPanel = !!pick && !hidePanel;
  const atSide = showPanel && place === "side";

  // 그림이 쓸 수 있는 넓이 · 높이
  const areaW = Math.max(
    120,
    vp.w -
      SIDE -
      PAD * 2 -
      (atSide ? PANEL + GAP : 0) -
      (wide && order.length > 1 ? 96 : 0),
  );
  const areaH = Math.max(
    120,
    vp.h - TOP - PAD * 2 - TOOL - (showPanel && !atSide ? panelH + 12 : 0),
  );

  // ── 배율: fit(화면 맞춤) 또는 직접 고른 배율
  const tall =
    !!nat &&
    nat.h > nat.w * 2.5 &&
    nat.h * Math.min(1, areaW / nat.w) > areaH * 1.6; // 아주 긴 세로 캡처는 가로에 맞춰 내려 봐요
  const fitScale = nat
    ? Math.min(1, areaW / nat.w, tall ? Infinity : areaH / nat.h)
    : 1;
  const [zoom, setZoom] = useState<number | null>(null); // null = 화면 맞춤
  const scale = zoom ?? fitScale;
  const dispW = nat ? nat.w * scale : 0;
  const dispH = nat ? nat.h * scale : 0;
  const boxW = nat ? Math.min(dispW, areaW) : Math.min(areaW, 480);
  const boxH = nat ? Math.min(dispH, areaH) : Math.min(areaH, 360);
  const [off, setOff] = useState({ x: 0, y: 0 }); // 확대했을 때 보이는 곳 (왼쪽 위 기준)
  const clamp = useCallback(
    (
      o: { x: number; y: number },
      w = dispW,
      h = dispH,
      bw = boxW,
      bh = boxH,
    ) => ({
      x: Math.max(0, Math.min(o.x, w - bw)),
      y: Math.max(0, Math.min(o.y, h - bh)),
    }),
    [dispW, dispH, boxW, boxH],
  );
  const view = clamp(off);
  const canPan = dispW > boxW + 1 || dispH > boxH + 1;

  /** 배율 바꾸기 — (cx, cy) 자리를 그대로 두고 (상자 기준 좌표) */
  const zoomTo = (next: number | null, cx = boxW / 2, cy = boxH / 2) => {
    if (!nat) return;
    const s1 = scale;
    const s2 = next === null ? fitScale : Math.max(0.05, Math.min(8, next));
    const px = (view.x + cx) / s1,
      py = (view.y + cy) / s1;
    const w2 = nat.w * s2,
      h2 = nat.h * s2;
    const bw2 = Math.min(w2, areaW),
      bh2 = Math.min(h2, areaH);
    setZoom(next === null ? null : s2);
    setOff(
      clamp(
        {
          x: px * s2 - cx * (bw2 / boxW),
          y: next === null && tall ? 0 : py * s2 - cy * (bh2 / boxH),
        },
        w2,
        h2,
        bw2,
        bh2,
      ),
    );
  };
  const step = (dir: 1 | -1) => {
    const stops = [0.1, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.5, 2, 3, 4, 6, 8];
    const now = scale;
    const nx =
      dir > 0
        ? (stops.find((s) => s > now + 0.001) ?? 8)
        : ([...stops].reverse().find((s) => s < now - 0.001) ?? 0.1);
    zoomTo(nx);
  };
  // Ctrl = 1%씩, Ctrl + Shift = 10%씩 (10의 배수로 맞춰요: 42 → 50 → 60)
  const nudge = (dir: 1 | -1, big: boolean, cx?: number, cy?: number) => {
    const now = Math.round(scale * 100);
    const n = big
      ? dir > 0
        ? Math.floor(now / 10) * 10 + 10
        : Math.ceil(now / 10) * 10 - 10
      : now + dir;
    zoomTo(Math.max(10, Math.min(800, n)) / 100, cx, cy);
  };

  // ── 자료 바꾸기 (이전 · 다음)
  const go = useCallback(
    (d: 1 | -1) => {
      const ni = idx + d;
      if (ni < 0 || ni >= order.length) return;
      const next = pool?.find((p) => p.id === order[ni]);
      setCurId(order[ni]);
      setNat(
        next?.width && next?.height ? { w: next.width, h: next.height } : null,
      );
      setLoaded(false);
      setFailed(false);
      setZoom(null);
      setOff({ x: 0, y: 0 });
    },
    [idx, order, pool],
  );

  // ── 도구 자동 숨김 (마우스를 2.5초 안 움직이면)
  const [idle, setIdle] = useState(false);
  const idleT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wake = useCallback(() => {
    setIdle(false);
    clearTimeout(idleT.current);
    idleT.current = setTimeout(() => setIdle(true), 2500);
  }, []);
  useEffect(() => {
    void Promise.resolve().then(wake);
    return () => clearTimeout(idleT.current);
  }, [wake]);

  // ── 키보드: Esc 닫기 · ← → 넘기기 · + − 배율 · 0 화면 맞춤 · 1 원본 크기
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  const onKeyNow = (e: KeyboardEvent) => {
    if (document.querySelector("[data-over-viewer]")) return; // 위에 메모 고치기 창이 떠 있으면 그 창이 먼저
    const t = e.target as HTMLElement | null;
    if (
      t &&
      (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)
    )
      return;
    if (e.key === "Escape") {
      e.stopImmediatePropagation();
      onClose();
    } else if (e.key === "ArrowRight") go(1);
    else if (e.key === "ArrowLeft") go(-1);
    else if (
      (e.key === "ArrowUp" || e.key === "ArrowDown") &&
      (e.ctrlKey || e.metaKey)
    ) {
      e.preventDefault();
      nudge(e.key === "ArrowUp" ? 1 : -1, e.shiftKey);
    } else if (e.key === "+" || e.key === "=" || e.key === "ArrowUp") {
      e.preventDefault();
      step(1);
    } else if (e.key === "-" || e.key === "ArrowDown") {
      e.preventDefault();
      step(-1);
    } else if (e.key === "0") zoomTo(null);
    else if (e.key === "1") zoomTo(1);
    else return;
    wake();
  };
  useEffect(() => {
    keyRef.current = onKeyNow;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", onKey, true);
    closeRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  // 패널 높이 (아래 배치일 때 그림 자리를 계산하려고)
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setPanelH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [showPanel, atSide, curId]);

  // ── 끌어서 이동 · 누르면 원본 ↔ 화면 맞춤
  const drag = useRef<{
    x: number;
    y: number;
    ox: number;
    oy: number;
    moved: boolean;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      ox: view.x,
      oy: view.y,
      moved: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    wake();
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 4) {
      d.moved = true;
      setDragging(true);
    }
    if (d.moved && canPan) setOff(clamp({ x: d.ox - dx, y: d.oy - dy }));
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (!d || d.moved || !nat) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (zoom === null && fitScale < 0.999)
      zoomTo(1, e.clientX - r.left, e.clientY - r.top);
    else zoomTo(null);
  };
  // 휠 (D199-2): 창 어디서든 휠 = 확대 · 축소 (마우스 자리를 가운데로). Ctrl + 휠 · ↑↓ = 1%씩, Ctrl + Shift = 10%씩. 이동은 끌어서. 설명 패널 위에선 그 글만 스크롤
  const boxRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const wheelRef = useRef<(e: WheelEvent) => void>(() => {});
  const wheelAcc = useRef(0);
  const onWheelNow = (e: WheelEvent) => {
    if (
      (e.target as HTMLElement | null)?.closest?.('section[aria-label="설명"]')
    )
      return;
    e.preventDefault();
    wake();
    if (!nat) return;
    const r = boxRef.current!.getBoundingClientRect();
    const cx = Math.max(0, Math.min(r.width, e.clientX - r.left));
    const cy = Math.max(0, Math.min(r.height, e.clientY - r.top));
    const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (e.ctrlKey || e.metaKey) {
      // 휠 한 칸(약 100)마다 한 번. 트랙패드처럼 잘게 오는 건 모아서
      wheelAcc.current += d;
      const unit = Math.abs(e.deltaY) >= 50 ? Math.abs(d) : 40;
      while (Math.abs(wheelAcc.current) >= unit) {
        const dir = wheelAcc.current < 0 ? 1 : -1;
        wheelAcc.current += dir * unit;
        nudge(dir, e.shiftKey, cx, cy);
      }
      return;
    }
    zoomTo(
      scale *
        Math.exp(
          -(Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) *
            0.0015,
        ),
      cx,
      cy,
    );
  };
  useEffect(() => {
    wheelRef.current = onWheelNow;
  });
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const on = (e: WheelEvent) => wheelRef.current(e);
    el.addEventListener("wheel", on, { passive: false });
    return () => el.removeEventListener("wheel", on);
  }, []);

  const chooseSide = (s: "side" | "bottom") => {
    setSide(s);
    void setViewerMemoSide(s);
  };

  const memo = cur?.memo ?? "";
  const kicker = cur
    ? [STAGE[cur.stage ?? "ref"] ?? "", cur.topic ?? ""]
        .filter(Boolean)
        .join(" · ")
    : "";
  const hasInfo = !!(memo || cur?.origin);
  const tbtn = light
    ? "inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-3 text-sm whitespace-nowrap text-secondary hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus"
    : "on-dark inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-sm whitespace-nowrap font-medium text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white";
  const pbtn = light
    ? "inline-flex min-h-10 items-center justify-start gap-2 rounded-lg px-2 text-[14px] text-primary hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus"
    : "on-dark inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-[14px] font-medium text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white";
  // 밝은 화면 색 (어두운 화면 색과 짝)
  const sub = light ? "text-tertiary" : "text-[#AAB4C3]";
  const line = light ? "border-default" : "border-[#343B46]";

  // ── 설명 패널
  const router = useRouter();
  // 보드에서 보기: 지금 보는 프로젝트에 든 자료면 그 프로젝트, 아니면 첫 프로젝트 · 이미 보드에서 열었으면 안 보여요
  const here = typeof window === "undefined" ? undefined : /^\/drawer\/([^/?#]+)/.exec(window.location.pathname)?.[1];
  const onBoardNow = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("view") === "board";
  const boardOf = !cur || onBoardNow ? undefined : here && cur.drawerIds.includes(here) ? here : cur.drawerIds[0];
  const row = showPanel && !atSide && wide; // 아래 배치는 낮고 넓게 한 줄로 (그림 자리를 덜 먹게)
  const panel = cur && showPanel && (
    <section
      ref={panelRef}
      aria-label="설명"
      style={
        atSide
          ? { width: PANEL, maxHeight: areaH + TOOL }
          : { width: Math.max(boxW, wide ? 420 : 0) || undefined }
      }
      className={`flex shrink-0 overflow-y-auto ${light ? "self-stretch border-l border-default bg-white pl-7 text-primary" : "rounded-2xl bg-[#1B2029] p-5 text-[#E2E8F0] shadow-2xl ring-1 ring-white/10"} ${atSide ? "flex-col" : "max-w-full"} ${row ? "flex-row items-start gap-6" : "flex-col"}`}
    >
      <div className={row ? "min-w-0 flex-1" : ""}>
        {light && (
          <>
            <p className="text-xl font-bold text-primary">{kicker || "자료"}</p>
            <p className="mt-1 text-caption text-tertiary">{new Date(cur.stampAt ?? cur.createdAt).toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
            <p className="mt-6 mb-2 text-caption font-bold text-secondary">메모</p>
          </>
        )}
        {kicker && !light && <p className={`text-caption ${sub}`}>{kicker}</p>}
        {memo ? (
          <p
            className={`text-[14px] leading-[1.6] break-words whitespace-pre-wrap ${kicker && !light ? "mt-2" : ""} ${atSide ? "" : "line-clamp-3 hover:line-clamp-none"}`}
          >
            {memo}
          </p>
        ) : (
          !cur.origin && (
            <p className={`text-caption ${sub}`}>
              {kicker && !light ? "" : "아직 메모가 없어요"}
            </p>
          )
        )}
      </div>
      {(cur.origin || cur.sourceUrl || nat) && (
        <div
          className={`flex flex-col gap-1 text-caption ${sub} ${row ? `shrink-0 border-l ${line} pl-6` : hasInfo || kicker ? `mt-4 border-t ${line} pt-4` : ""}`}
        >
          {/* 🔗 원본 링크 (D405): 새 탭으로 */}
          {cur.sourceUrl && (
            <p className="flex min-w-0 items-center">
              <span className="mr-2 shrink-0 opacity-70">링크</span>
              <a
                href={cur.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={cur.sourceUrl}
                className={`tap inline-flex min-h-6 min-w-0 items-center gap-1 underline underline-offset-2 focus-visible:outline-2 ${light ? "text-link focus-visible:outline-focus" : "on-dark text-white focus-visible:outline-white"}`}
              >
                <span className="truncate">{siteNameOf(cur.sourceUrl)}</span>
                <Icon name="external" />
                <span className="sr-only"> 새 탭으로 열기</span>
              </a>
            </p>
          )}
          {cur.origin && (
            <>
              <p>
                <span className="mr-2 opacity-70">출처</span>
                <span className={light ? "text-primary" : "text-[#E2E8F0]"}>{cur.origin.name}</span>
              </p>
              <p>
                <span className="mr-2 opacity-70">용도</span>체험 ·
                학습용
              </p>
              <UsageLink className={`inline-flex w-fit items-center gap-1 ${light ? "text-primary hover:text-link" : "text-[#E2E8F0] hover:text-white"}`}>
                이용 범위 보기 <Icon name="next" />
              </UsageLink>
            </>
          )}
          {nat && loaded && (
            <p>
              <span className="mr-2 opacity-70">원본</span>
              {nat.w.toLocaleString()} × {nat.h.toLocaleString()}
            </p>
          )}
        </div>
      )}
      <div
        className={
          row
            ? `flex shrink-0 flex-col items-stretch gap-0.5 border-l ${line} pl-4`
            : light
              ? "mt-6 flex flex-col items-stretch gap-0.5 border-t border-default pt-4"
              : `mt-4 flex flex-wrap items-center gap-1 border-t ${line} pt-3`
        }
      >
        <button
          type="button"
          onClick={() => editMemo(cur)}
          className={`${pbtn} ${row ? "justify-start" : ""}`}
        >
          <Icon name="memo" /> {memo ? "메모 수정" : "메모 남기기"}
        </button>
        <button
          type="button"
          onClick={() => editSource(cur)}
          className={`${pbtn} ${row ? "justify-start" : ""}`}
        >
          <Icon name="link" /> {cur.sourceUrl ? "링크 수정" : "원본 링크 달기"}
        </button>
        {/* 🗺️ 찾은 자료 → 바로 비교 (2026-12-24 흐름도 개선 5): 보드에는 프로젝트 자료가 다 놓여 있어요 → 그 칸으로 가서 반짝 */}
        {boardOf && (
          <button
            type="button"
            onClick={() => {
              onClose();
              router.push(`/drawer/${boardOf}?view=board&item=${encodeURIComponent(cur.id)}`);
            }}
            className={`${pbtn} ${row ? "justify-start" : ""}`}
          >
            <Icon name="board" /> 보드에서 보기
          </button>
        )}
        {/* 💬 공유 (2026-12-25 요청): 폰 공유 창 → 카톡 · PC 사진은 복사 → Ctrl+V · 문서는 내려받기 */}
        <button
          type="button"
          onClick={() => void sharePick(cur).then((r) => { const t = shareText(r); if (t) showUndo(t, () => {}, ""); })}
          className={`${pbtn} ${row ? "justify-start" : ""}`}
        >
          <Icon name="share" /> 공유
        </button>
        {wide && !light && (
          <button
            type="button"
            onClick={() => chooseSide(atSide ? "bottom" : "side")}
            className={`${pbtn} ${row ? "justify-start" : ""}`}
          >
            <Icon name={atSide ? "layoutBottom" : "layoutSide"} />{" "}
            {atSide ? "하단 배치" : "우측 배치"}
          </button>
        )}
        <button
          type="button"
          onClick={() => setHidePanel(true)}
          className={`${pbtn} ${row ? "justify-start" : ""}`}
        >
          <Icon name="eyeOff" /> 설명 숨기기
        </button>
      </div>
    </section>
  );

  const closeOnEmpty = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };
  const toolsHidden = idle && !dragging;
  const fade = `transition-opacity duration-300 ${toolsHidden ? "pointer-events-none opacity-0" : "opacity-100"}`;
  const pct = Math.round(scale * 100);

  return (
    <div
      ref={rootRef}
      className={light ? "fixed inset-y-0 right-0 z-[60] flex flex-col bg-white" : "fixed inset-0 z-[60] bg-black/90"}
      style={light ? { left: SIDE } : undefined}
      role="dialog"
      aria-modal="true"
      aria-label="크게 보기"
      onMouseMove={wake}
      onMouseDown={closeOnEmpty}
    >
      {/* 📍 위치 줄: ‹ 돌아가기 / 프로젝트 / 구분 (밝은 화면) */}
      {light && (
        <div className="flex shrink-0 items-center gap-2.5 px-8 text-sm text-secondary" style={{ height: TOP }}>
          <button type="button" onClick={onClose} className="-ml-2 inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-secondary hover:bg-hover">
            <Icon name="prev" /> 돌아가기
          </button>
          {drawerName && (
            <>
              <span aria-hidden className="text-faint">/</span>
              <button type="button" onClick={onClose} className="truncate hover:text-primary hover:underline">
                {drawerName}
              </button>
            </>
          )}
          {cur && (
            <>
              <span aria-hidden className="text-faint">/</span>
              <span className="font-semibold text-primary">{STAGE[cur.stage ?? "ref"]}</span>
            </>
          )}
        </div>
      )}
      {/* 그림 + 설명 한 묶음, 화면 가운데 */}
      <div
        onMouseDown={light ? undefined : closeOnEmpty}
        className={light ? "flex min-h-0 w-full flex-1 items-stretch" : "flex h-full w-full items-center justify-center"}
        style={{ padding: light ? `0 ${PAD}px ${PAD}px` : PAD }}
      >
        <div
          onMouseDown={light ? undefined : closeOnEmpty}
          className={light ? "flex w-full flex-row items-stretch" : `flex max-h-full max-w-full ${atSide ? "flex-row items-start" : "flex-col items-center"}`}
          style={{ gap: light ? 28 : atSide ? GAP : 12 }}
        >
          <div className={light ? "relative flex min-w-0 flex-1 flex-col items-center justify-center rounded-2xl bg-[#f5f5f4] py-4" : "flex flex-col items-center"}>
            <div
              ref={boxRef}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              style={{
                width: boxW,
                height: boxH,
                background: loaded && !light ? back : undefined,
                cursor: !nat
                  ? "default"
                  : dragging
                    ? "grabbing"
                    : canPan
                      ? "grab"
                      : fitScale < 0.999
                        ? "zoom-in"
                        : "default",
              }}
              className="relative touch-none overflow-hidden rounded-lg select-none"
            >
              {!loaded && !failed && (
                <div className="absolute inset-0 grid place-items-center rounded-lg bg-white/5">
                  <span
                    aria-label="불러오는 중"
                    className="h-8 w-8 animate-spin rounded-full border-2 border-white/25 border-t-white"
                  />
                </div>
              )}
              {failed && (
                <div className="absolute inset-0 grid place-items-center rounded-lg bg-white/5 p-4 text-center text-sm text-white/80">
                  <div className="flex flex-col items-center gap-3">
                    <p>그림을 불러오지 못했어요</p>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => {
                        setFailed(false);
                        setTryKey((k) => k + 1);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 font-medium text-primary"
                    >
                      <Icon name="retry" /> 다시 시도
                    </button>
                  </div>
                </div>
              )}
              {src && !failed && (
                // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
                <img
                  key={`${curId}-${tryKey}`}
                  src={src}
                  alt={cur?.memo || alt}
                  draggable={false}
                  onLoad={(e) => {
                    const im = e.currentTarget;
                    setNat({ w: im.naturalWidth, h: im.naturalHeight });
                    setLoaded(true);
                  }}
                  onError={() => setFailed(true)}
                  style={{
                    position: "absolute",
                    left: -view.x,
                    top: -view.y,
                    width: dispW || "100%",
                    height: dispH || "auto",
                    maxWidth: "none",
                    opacity: loaded ? 1 : 0,
                  }}
                />
              )}
            </div>
            {/* 그림 아래 가운데 도구 (그림을 가리지 않게 바깥에) */}
            <div
              className={`mt-3 flex h-11 items-center gap-0.5 rounded-full px-1.5 ${light ? "bg-white shadow-md ring-1 ring-subtle" : "bg-[#1B2029]/95 shadow-lg ring-1 ring-white/10"} ${fade}`}
              role="toolbar"
              aria-label="배율"
            >
              {!wide && order.length > 1 && (
                <button
                  type="button"
                  aria-label="이전 자료"
                  onClick={() => go(-1)}
                  disabled={idx <= 0} title={idx <= 0 ? "첫 자료예요" : undefined}
                  className={`${tbtn} w-9 px-0`}
                >
                  <Icon name="prev" />
                </button>
              )}
              <button
                type="button"
                aria-label="축소"
                title="축소 (− · ↓ · 휠) · Ctrl = 1% · Ctrl+Shift = 10%"
                onClick={() => step(-1)}
                disabled={!nat || scale <= 0.1}
                className={`${tbtn} w-9 px-0`}
              >
                <Icon name="minus" />
              </button>
              <span
                className={`w-14 text-center text-sm tabular-nums ${light ? "text-secondary" : "text-white/90"}`}
                aria-live="polite"
              >
                {pct}%
              </span>
              <button
                type="button"
                aria-label="확대"
                title="확대 (+ · ↑ · 휠) · Ctrl = 1% · Ctrl+Shift = 10%"
                onClick={() => step(1)}
                disabled={!nat || scale >= 8}
                className={`${tbtn} w-9 px-0`}
              >
                <Icon name="plus" />
              </button>
              <span className={`mx-1 h-5 w-px ${light ? "bg-gray-200" : "bg-white/15"}`} />
              <button
                type="button"
                onClick={() => zoomTo(null)}
                aria-pressed={zoom === null}
                aria-label="화면 맞춤"
                className={`${tbtn} ${zoom === null ? (light ? "bg-selected text-selected" : "bg-white/15") : ""}`}
                title="화면 맞춤 (0)"
              >
                <Icon name="focus" />{" "}
                <span className="hidden sm:inline">화면 </span>맞춤
              </button>
              <button
                type="button"
                onClick={() => zoomTo(1)}
                aria-pressed={zoom === 1}
                aria-label="원본 크기"
                className={`${tbtn} ${zoom === 1 ? (light ? "bg-selected text-selected" : "bg-white/15") : ""}`}
                title="원본 크기 (1)"
              >
                1:1<span className="hidden sm:inline"> 원본 크기</span>
              </button>
              {pick && hidePanel && (
                <>
                  <span className={`mx-1 h-5 w-px ${light ? "bg-gray-200" : "bg-white/15"}`} />
                  <button
                    type="button"
                    onClick={() => setHidePanel(false)}
                    className={tbtn}
                  >
                    <Icon name="eye" /> 설명 보기
                  </button>
                </>
              )}
              {!wide && order.length > 1 && (
                <button
                  type="button"
                  aria-label="다음 자료"
                  onClick={() => go(1)}
                  disabled={idx >= order.length - 1} title={idx >= order.length - 1 ? "마지막 자료예요" : undefined}
                  className={`${tbtn} w-9 px-0`}
                >
                  <Icon name="next" />
                </button>
              )}
            </div>
          </div>
          {panel}
        </div>
      </div>

      {/* 이전 · 다음 */}
      {order.length > 1 && wide && (
        <>
          <button
            type="button"
            aria-label="이전 자료"
            onClick={() => go(-1)}
            disabled={idx <= 0} title={idx <= 0 ? "첫 자료예요" : undefined}
            className={`absolute top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full text-xl ${light ? "bg-white text-secondary shadow-md ring-1 ring-subtle hover:text-link" : "on-dark bg-[#1B2029]/90 text-white ring-1 ring-white/10 hover:bg-[#262d39]"} ${fade}`}
            style={{ left: light ? PAD + 16 : undefined }}
          >
            <Icon name="prev" />
          </button>
          <button
            type="button"
            aria-label="다음 자료"
            onClick={() => go(1)}
            disabled={idx >= order.length - 1} title={idx >= order.length - 1 ? "마지막 자료예요" : undefined}
            className={`absolute top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full text-xl ${light ? "bg-white text-secondary shadow-md ring-1 ring-subtle hover:text-link" : "on-dark right-3 bg-[#1B2029]/90 text-white ring-1 ring-white/10 hover:bg-[#262d39] sm:right-5"} ${fade}`}
            style={{ right: light ? PAD + (atSide ? PANEL + 28 : 0) + 16 : undefined }}
          >
            <Icon name="next" />
          </button>
        </>
      )}
      {order.length > 1 && (
        <span
          className={`absolute rounded-full px-3 py-1.5 text-sm tabular-nums ${light ? "bg-white/90 text-secondary ring-1 ring-subtle" : "top-4 left-4 bg-[#1B2029]/90 text-white ring-1 ring-white/10"} ${fade}`}
          style={light ? { top: TOP + 16, left: PAD + 16 } : undefined}
        >
          {idx + 1} / {order.length}
        </span>
      )}

      <button
        ref={closeRef}
        type="button"
        aria-label="닫기"
        title="닫기 (Esc)"
        onClick={onClose}
        className={light ? "absolute top-4 right-6 grid h-10 w-10 place-items-center rounded-lg text-lg text-secondary hover:bg-hover hover:text-primary focus-visible:outline-2 focus-visible:outline-focus" : "absolute top-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-[#1B2029]/90 text-lg text-white ring-1 ring-white/15 hover:bg-[#262d39] focus-visible:outline-2 focus-visible:outline-white"}
      >
        <Icon name="close" />
      </button>
    </div>
  );
}
