"use client";

// 🎛 꾸미기 패널 (2026-12-25 사용자: "위쪽 여백 비효율 → 오른쪽 패널", "폰은 엣지 패널 + 손잡이", "세로 · 가로 따로")
// - 붙이기(docked): 폭 640px 이상 = PC · 태블릿 · 폰 가로 · 펼친 폴더폰 → 보드 오른쪽에 붙어서 보드를 밀어요. 창으로 뗄 수도 있어요
// - 엣지 패널: 폰 세로 · 접은 폴더폰 → 움직이지 않는 창만. 오른쪽 끝 손잡이를 누르거나 왼쪽으로 끌면 나와서 보드를 덮어요
//   여는 순간 고른 것이 왼쪽 보이는 곳으로 옮겨 와요 (Board의 onOpen)
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { NewsTag, newsUsed } from "./NewsPanel";
import { createPortal } from "react-dom";
import CloseX from "./CloseX";
import Icon, { type IconName } from "./Icon";
import { CAPTION } from "./ui";
import { getPanelSpots, setPanelSpots, type PanelSpots } from "@/lib/store";

const DOCK_QUERY = "(min-width: 640px)"; // 폴더폰을 펼치면 세로로 들어도 넓어요 (2026-12-28 사용자)

function useMedia(query: string) {
  return useSyncExternalStore(
    (on) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", on);
      return () => m.removeEventListener("change", on);
    },
    () => window.matchMedia(query).matches,
    () => true,
  );
}
/** 패널을 보드 옆에 붙일 수 있는 화면인지 (PC · 폰 가로) */
export const useDocked = () => useMedia(DOCK_QUERY);
/** 보드 버튼을 탭 줄에 올릴 수 있는 폭인지 (노트북부터) */
export const useWide = () => useMedia("(min-width: 1024px)");
/** 손가락 화면 (폰 · 태블릿): 단추가 44px로 커져요 */
export const useTouch = () => useMedia("(pointer: coarse)");

/** 엣지 패널 폭 (px) — 보드가 120px 이상 보이게 (고른 것을 배율 그대로 옆에 보여 주려고, 2026-12-25), 240~352 */
export const edgeWidth = (boardW: number) => Math.min(352, Math.max(240, boardW - 120), Math.round(boardW * 0.85));

/** ask = 방금 연 도구라서 바로 펼쳐요 · title = 이름표보다 긴 제목 */
export type PanelTab = { key: string; label: string; title?: string; icon: IconName; body?: React.ReactNode; badge?: number; ask?: boolean; onClose?: () => void };

const FLOAT_W = 320;
const GAP = 8;
/** 창이 화면 밖으로 나가지 않게. 낮은 화면(폰 가로)에서도 안이 300px은 보여요 */
const inside = (p: { x: number; y: number }) => ({
  x: Math.round(Math.max(GAP, Math.min(p.x, innerWidth - FLOAT_W - GAP))),
  y: Math.round(Math.max(GAP, Math.min(p.y, innerHeight - 312))),
});

/** PC · 폰 가로: 보드 오른쪽에 붙는 패널 + 맨 오른쪽 아이콘 줄(레일). 탭을 누르면 패널 내용이 바뀌어요 (Repick-UX 꾸러미 · 피그마 오른쪽 패널처럼)
 *  - 고른 게 생기면 꾸미기 탭으로 펼쳐지고, 없어지면 아이콘만 남아 보드가 넓어져요 (2026-12-27 시안)
 *  - 켜진 아이콘을 다시 누르면 접혀요 · 레이어는 직접 접을 때까지 열려 있어요
 *  - 🪟 붙이기 · 떼기 (D349 사용자: "합치기도 하고 창으로 띄우기도, 일러스트 포토샵 도구들처럼"): 제목을 끌거나 단추로 창이 되고,
 *    오른쪽으로 끌어 놓거나 단추 · 아이콘으로 다시 붙어요. 자리는 기억해요 */
export function DockPanel({ tabs }: { tabs: PanelTab[] }) {
  const first = tabs[0].key;
  const [spots, setSpots] = useState<PanelSpots>({});
  const [last, setLast] = useState(""); // 맨 위에 보일 창
  const [near, setNear] = useState(false); // 끄는 창을 놓으면 붙는 자리
  const [, redraw] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const spotsRef = useRef(spots);
  const out = (key: string) => key in spots;
  const asked = tabs.find((t) => t.ask)?.key; // 방금 연 도구 (분위기 바꾸기)
  const has = !!tabs[0].body && !out(first);
  const [on, setOn] = useState(first);
  const [open, setOpen] = useState(has);
  const pressed = useRef(false);
  const onRef = useRef(on);
  useEffect(() => { onRef.current = on; }, [on]);
  const put = (next: PanelSpots, keep = true) => {
    spotsRef.current = next;
    setSpots(next);
    if (keep) void setPanelSpots(next);
  };
  useEffect(() => {
    let live = true;
    void getPanelSpots().then((v) => {
      if (!live) return;
      spotsRef.current = v;
      setSpots(v);
    }, () => {});
    const size = () => redraw((n) => n + 1); // 창 크기가 바뀌면 화면 안으로
    window.addEventListener("resize", size);
    return () => {
      live = false;
      window.removeEventListener("resize", size);
    };
  }, []);
  useEffect(() => {
    const down = () => { pressed.current = true; };
    const up = () => { pressed.current = false; };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, []);
  // 누르고 있는 동안에는 펼치거나 접지 않아요 — 끄는 중에 보드 폭이 바뀌면 놓는 자리가 흔들려요
  useEffect(() => {
    let timer = 0;
    const go = () => {
      timer = window.setTimeout(() => {
        if (asked) {
          setOn(asked);
          return setOpen(true);
        }
        if (has) setOn(first);
        setOpen((was) => has || (was && onRef.current !== first && onRef.current !== "mood"));
      }, has || asked ? 0 : 150);
    };
    if (!pressed.current) go();
    else {
      window.addEventListener("pointerup", go, { once: true });
      window.addEventListener("pointercancel", go, { once: true });
    }
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerup", go);
      window.removeEventListener("pointercancel", go);
    };
  }, [has, first, asked]);

  const detach = (key: string, at?: { x: number; y: number }) => {
    const r = root.current?.parentElement?.getBoundingClientRect(); // 보드 왼쪽 위에서 시작해요. 가운데 사진을 가리지 않게
    put({ ...spotsRef.current, [key]: inside(at ?? { x: (r?.left ?? 0) + 12, y: (r?.top ?? 80) + 56 }) });
    setLast(key);
    newsUsed("2026-12-panels");
    if (onRef.current === key) setOpen(false);
  };
  const attach = (key: string, show = true) => {
    const next = { ...spotsRef.current };
    delete next[key];
    put(next);
    if (!show) return;
    setOn(key);
    setOpen(true);
  };
  /** 제목을 끌어서: 붙어 있으면 떼고, 오른쪽 자리에 놓으면 붙여요 */
  const drag = (key: string, e: React.PointerEvent) => {
    if (e.button || (e.target as Element).closest("button")) return;
    const start = { x: e.clientX, y: e.clientY };
    const from = e.currentTarget.parentElement!.getBoundingClientRect();
    const grab = { x: Math.min(start.x - from.left, FLOAT_W - 100), y: start.y - from.top };
    let moved = false;
    let drop = false;
    setLast(key);
    const move = (v: PointerEvent) => {
      if (!moved && Math.hypot(v.clientX - start.x, v.clientY - start.y) < 8) return;
      if (!moved) document.body.style.userSelect = "none";
      moved = true;
      const r = root.current?.getBoundingClientRect();
      drop = !!r && v.clientX > r.right - 160 && v.clientY > r.top && v.clientY < r.bottom;
      setNear(drop);
      put({ ...spotsRef.current, [key]: inside({ x: v.clientX - grab.x, y: v.clientY - grab.y }) }, false);
    };
    const end = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      if (!moved) return;
      document.body.style.userSelect = "";
      setNear(false);
      if (drop) attach(key);
      else {
        void setPanelSpots(spotsRef.current);
        if (onRef.current === key) setOpen(false);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };
  const tool = "grid h-8 w-8 shrink-0 place-items-center rounded-lg text-secondary outline-none hover:bg-hover hover:text-primary focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-11 pointer-coarse:w-11";
  const head = (t: PanelTab, float: boolean) => (
    <div onPointerDown={(e) => (float || e.pointerType !== "touch") && drag(t.key, e)} title={float ? "끌어서 옮기기" : "끌면 창으로 떼어져요"} className={`-mt-1.5 mb-2 flex shrink-0 cursor-grab select-none items-center gap-1 active:cursor-grabbing ${float ? "touch-none" : ""}`}>
      <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-primary">{t.title ?? t.label}</h2>
      {!float && <NewsTag id="2026-12-panels" />}
      <button
        type="button"
        aria-label={`${t.label} ${float ? "오른쪽에 붙이기" : "창으로 떼기"}`}
        title={float ? "오른쪽에 붙이기" : "창으로 떼기"}
        onClick={() => (float ? attach(t.key) : detach(t.key))}
        onKeyDown={(e) => {
          // ⌨️ 떼어 놓은 창은 이 단추에서 화살표로 옮겨요
          const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
          if (!d || !float) return;
          e.preventDefault();
          const p = inside(spotsRef.current[t.key]);
          put({ ...spotsRef.current, [t.key]: inside({ x: p.x + d[0] * 20, y: p.y + d[1] * 20 }) });
        }}
        aria-description={float ? "화살표 키로 창을 옮겨요" : undefined}
        className={tool}
      >
        <Icon name={float ? "dock" : "float"} />
      </button>
      {(t.onClose || float) && <CloseX onClose={() => (t.onClose ? t.onClose() : attach(t.key, false))} className="pointer-coarse:h-11 pointer-coarse:w-11" />}
    </div>
  );
  const empty = <p className={`m-auto py-4 text-center ${CAPTION}`}>고르면 여기서 꾸며요</p>;
  const tab = tabs.find((t) => t.key === on && !out(t.key)) ?? tabs.find((t) => !out(t.key));
  const show = open && !!tab;
  return (
    // 높이는 보드 창에 맞춰요 (안이 길면 패널 안에서만 스크롤) — 겉 칸은 폭만 차지하고, 안은 그 칸을 꽉 채워요
    <div ref={root} data-side-panel className={`relative shrink-0 ${show ? "w-80 lg:w-[22rem] 2xl:w-[24rem]" : "w-16"}`}>
      <div className={`absolute inset-0 flex overflow-hidden rounded-xl bg-surface ${near ? "ring-2 ring-focus" : "ring-1 ring-subtle"}`}>
        {show && tab && <aside
          data-prop-bar
          id="dock-panel"
          role="tabpanel"
          aria-label={`${tab.label} 패널`}
          className="flex min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4"
        >
          {head(tab, false)}
          {tab.body ?? empty}
        </aside>}
        <div role="tablist" aria-label="패널" aria-orientation="vertical" className={`flex shrink-0 flex-col items-center gap-1 py-2 ${near ? "bg-selected" : ""} ${show ? "w-14 border-l border-subtle" : "w-full"}`}>
          {tabs.map((t) => {
            const now = t.key === tab?.key;
            const sel = now && show;
            const away = out(t.key);
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={sel}
                aria-expanded={sel}
                aria-controls={show ? "dock-panel" : undefined}
                aria-label={away ? `${t.label} (창으로 떼어 둠, 누르면 붙이기)` : undefined}
                title={away ? `${t.label} 붙이기` : sel ? `${t.label} 접기` : `${t.label} 펼치기`}
                onClick={() => {
                  if (away) return attach(t.key);
                  setOn(t.key);
                  setOpen(!sel);
                }}
                onKeyDown={(e) => {
                  const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
                  if (!d) return;
                  e.preventDefault();
                  const n = tabs[(tabs.indexOf(t) + d + tabs.length) % tabs.length];
                  if (!out(n.key)) setOn(n.key);
                  (e.currentTarget.parentElement?.querySelectorAll("[role=tab]")[tabs.indexOf(n)] as HTMLElement | undefined)?.focus();
                }}
                tabIndex={now || (!tab && t === tabs[0]) ? 0 : -1}
                className={`relative flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-lg text-xs outline-none focus-visible:ring-2 focus-visible:ring-focus ${sel ? "bg-selected font-semibold text-selected" : "text-secondary hover:bg-hover"}`}
              >
                <Icon name={away ? "float" : t.icon} />
                {t.label}
                {t.badge ? <span className="absolute right-1 top-1 rounded-full bg-press px-1 text-[10px] leading-4 text-secondary" aria-label={`숨김 ${t.badge}`}>{t.badge}</span> : null}
              </button>
            );
          })}
        </div>
      </div>
      {tabs.filter((t) => out(t.key)).map((t) => {
        const p = inside(spots[t.key]);
        return createPortal(
          <aside
            data-side-panel
            data-prop-bar
            data-float={t.key}
            role="group"
            aria-label={`${t.label} 창`}
            onPointerDown={(e) => { e.stopPropagation(); setLast(t.key); }}
            onKeyDown={(e) => e.stopPropagation()}
            style={{ left: p.x, top: p.y, width: FLOAT_W, maxHeight: `calc(100dvh - ${p.y + 12}px)`, zIndex: last === t.key ? 111 : 110 }}
            className="fixed flex flex-col overflow-y-auto overscroll-contain rounded-xl bg-surface p-4 shadow-lg ring-1 ring-black/5"
          >
            {head(t, true)}
            {t.body ?? empty}
          </aside>,
          document.body,
          t.key,
        );
      })}
    </div>
  );
}

export function EdgePanel({ open, onOpen, width, children }: { open: boolean; onOpen: (open: boolean) => void; width: number; children: React.ReactNode }) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const [nudge, setNudge] = useState(true); // 처음 나타날 때 한 번 살짝 움직여 "꺼낼 수 있어요"를 알려요
  useEffect(() => {
    const t = window.setTimeout(() => setNudge(false), 1600);
    return () => window.clearTimeout(t);
  }, []);
  // 끌기: 왼쪽으로 24px 넘게 끌면 열고, 오른쪽으로 끌면 닫아요. 조금만 움직이면 누름으로 봐요
  const down = (e: React.PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const up = (e: React.PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) < 12) return onOpen(!open);
    if (Math.abs(dx) > Math.abs(e.clientY - s.y)) onOpen(dx < 0);
  };
  return (
    <div
      data-side-panel
      className="pointer-events-none absolute inset-y-0 right-0 z-30 overflow-hidden"
      style={{ width: width + 36 }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          onOpen(false);
        }
      }}
    >
      <div
        style={{ width, transform: open ? "translateX(0)" : `translateX(${width}px)` }}
        className={`pointer-events-auto absolute inset-y-0 right-0 transition-transform duration-(--motion-panel) ease-out motion-reduce:transition-none`}
      >
        {/* 손잡이: 진한 탭 + 세로 줄 두 개 + 방향 화살표. 누르는 영역은 44px 이상 */}
        <button
          type="button"
          aria-label={open ? "꾸미기 패널 닫기" : "꾸미기 패널 열기"}
          aria-expanded={open}
          aria-controls="edge-panel"
          title={open ? "닫기 (오른쪽으로 밀기)" : "꾸미기 (왼쪽으로 끌기)"}
          onPointerDown={down}
          onPointerUp={up}
          onPointerCancel={() => (start.current = null)}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen(!open))}
          className={`absolute right-full top-1/2 flex h-16 w-7 pointer-coarse:h-20 pointer-coarse:w-11 -translate-y-1/2 touch-none flex-col items-center justify-center gap-1 rounded-l-xl bg-inverse text-white shadow-lg after:absolute after:-inset-x-3 after:-inset-y-1 ${nudge && !open ? "animate-[edge-nudge_0.8s_ease-in-out_2] motion-reduce:animate-none" : ""}`}
        >
          <svg aria-hidden viewBox="0 0 12 12" className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            <path d="M7.5 2.5 4 6l3.5 3.5" />
          </svg>
          <span aria-hidden className="flex gap-0.5">
            <span className="h-4 w-0.5 rounded-full bg-white/60" />
            <span className="h-4 w-0.5 rounded-full bg-white/60" />
          </span>
        </button>
        <aside
          id="edge-panel"
          data-prop-bar
          aria-label="꾸미기 패널"
          inert={!open}
          className="flex h-full flex-col overflow-y-auto overscroll-contain rounded-l-2xl bg-white p-4 pb-20 shadow-2xl ring-1 ring-black/5"
        >
          {children}
        </aside>
      </div>
    </div>
  );
}
