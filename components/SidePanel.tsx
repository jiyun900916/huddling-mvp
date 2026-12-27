"use client";

// 🎛 꾸미기 패널 (2026-12-25 사용자: "위쪽 여백 비효율 → 오른쪽 패널", "폰은 엣지 패널 + 손잡이", "세로 · 가로 따로")
// - 붙이기(docked): PC(1024px 이상) · 폰 가로(640px 이상 + 가로 방향) → 보드 오른쪽에 붙어서 보드를 밀어요
// - 엣지 패널: 폰 세로 · 태블릿 세로 → 오른쪽 끝 손잡이를 누르거나 왼쪽으로 끌면 나와서 보드를 덮어요
//   여는 순간 고른 것이 왼쪽 보이는 곳으로 옮겨 와요 (Board의 onOpen)
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Icon, { type IconName } from "./Icon";
import { CAPTION } from "./ui";

const DOCK_QUERY = "(min-width: 1024px), (orientation: landscape) and (min-width: 640px)";

/** 패널을 보드 옆에 붙일 수 있는 화면인지 (PC · 폰 가로) */
export function useDocked() {
  return useSyncExternalStore(
    (on) => {
      const m = window.matchMedia(DOCK_QUERY);
      m.addEventListener("change", on);
      return () => m.removeEventListener("change", on);
    },
    () => window.matchMedia(DOCK_QUERY).matches,
    () => true,
  );
}

/** 엣지 패널 폭 (px) — 보드가 120px 이상 보이게 (고른 것을 배율 그대로 옆에 보여 주려고, 2026-12-25), 240~352 */
export const edgeWidth = (boardW: number) => Math.min(352, Math.max(240, boardW - 120), Math.round(boardW * 0.85));

export type PanelTab = { key: string; label: string; icon: IconName; body?: React.ReactNode; badge?: number };

/** PC · 폰 가로: 보드 오른쪽에 붙는 패널 + 맨 오른쪽 아이콘 줄(레일). 탭을 누르면 패널 내용이 바뀌어요 (Repick-UX 꾸러미 · 피그마 오른쪽 패널처럼)
 *  - 고른 게 생기면 꾸미기 탭으로 돌아와요 */
export function DockPanel({ tabs }: { tabs: PanelTab[] }) {
  const [on, setOn] = useState(tabs[0].key);
  const has = !!tabs[0].body;
  const [had, setHad] = useState(has);
  if (has !== had) {
    setHad(has);
    if (has) setOn(tabs[0].key);
  }
  const tab = tabs.find((t) => t.key === on) ?? tabs[0];
  return (
    // 높이는 보드 창에 맞춰요 (안이 길면 패널 안에서만 스크롤) — 겉 칸은 폭만 차지하고, 안은 그 칸을 꽉 채워요
    <div data-side-panel className="relative w-80 shrink-0 lg:w-[22rem] 2xl:w-[24rem]">
      <div className="absolute inset-0 flex overflow-hidden rounded-xl bg-white ring-1 ring-neutral-200">
        <aside
          data-prop-bar
          id="dock-panel"
          role="tabpanel"
          aria-label={tab.key === tabs[0].key ? "꾸미기 패널" : `${tab.label} 패널`}
          className="flex min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4"
        >
          <h2 className="mb-3 text-sm font-semibold text-neutral-900">{tab.label}</h2>
          {tab.body ?? <p className={`m-auto text-center ${CAPTION}`}>고르면 여기서 꾸며요</p>}
        </aside>
        <div role="tablist" aria-label="패널" aria-orientation="vertical" className="flex w-14 shrink-0 flex-col items-center gap-1 border-l border-neutral-100 py-2">
          {tabs.map((t) => {
            const sel = t.key === tab.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={sel}
                aria-controls="dock-panel"
                onClick={() => setOn(t.key)}
                onKeyDown={(e) => {
                  const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
                  if (!d) return;
                  e.preventDefault();
                  const n = tabs[(tabs.indexOf(t) + d + tabs.length) % tabs.length];
                  setOn(n.key);
                  (e.currentTarget.parentElement?.querySelectorAll("[role=tab]")[tabs.indexOf(n)] as HTMLElement | undefined)?.focus();
                }}
                tabIndex={sel ? 0 : -1}
                className={`relative flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-ink ${sel ? "bg-ink/10 font-semibold text-ink" : "text-neutral-500 hover:bg-neutral-100"}`}
              >
                <Icon name={t.icon} />
                {t.label}
                {t.badge ? <span className="absolute right-1 top-1 rounded-full bg-neutral-200 px-1 text-[10px] leading-4 text-neutral-700" aria-label={`숨김 ${t.badge}`}>{t.badge}</span> : null}
              </button>
            );
          })}
        </div>
      </div>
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
        className={`pointer-events-auto absolute inset-y-0 right-0 transition-transform duration-200 ease-out motion-reduce:transition-none`}
      >
        {/* 손잡이: 곤색 탭 + 세로 줄 두 개 + 방향 화살표. 누르는 영역은 44px 이상 */}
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
          className={`absolute right-full top-1/2 flex h-16 w-7 -translate-y-1/2 touch-none flex-col items-center justify-center gap-1 rounded-l-xl bg-ink text-white shadow-lg after:absolute after:-inset-x-3 after:-inset-y-1 ${nudge && !open ? "animate-[edge-nudge_0.8s_ease-in-out_2] motion-reduce:animate-none" : ""}`}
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
