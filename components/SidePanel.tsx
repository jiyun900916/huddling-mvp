"use client";

// 🎛 꾸미기 패널 (2026-12-25 사용자: "위쪽 여백 비효율 → 오른쪽 패널", "폰은 엣지 패널 + 손잡이", "세로 · 가로 따로")
// - 붙이기(docked): PC(1024px 이상) · 폰 가로(640px 이상 + 가로 방향) → 보드 오른쪽에 붙어서 보드를 밀어요
// - 엣지 패널: 폰 세로 · 태블릿 세로 → 오른쪽 끝 손잡이를 누르거나 왼쪽으로 끌면 나와서 보드를 덮어요
//   여는 순간 고른 것이 왼쪽 보이는 곳으로 옮겨 와요 (Board의 onOpen)
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Icon, { type IconName } from "./Icon";
import { CAPTION } from "./ui";

const DOCK_QUERY = "(min-width: 1024px), (orientation: landscape) and (min-width: 640px)";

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

export type PanelTab = { key: string; label: string; icon: IconName; body?: React.ReactNode; badge?: number };

/** PC · 폰 가로: 보드 오른쪽에 붙는 패널 + 맨 오른쪽 아이콘 줄(레일). 탭을 누르면 패널 내용이 바뀌어요 (Repick-UX 꾸러미 · 피그마 오른쪽 패널처럼)
 *  - 고른 게 생기면 꾸미기 탭으로 펼쳐지고, 없어지면 아이콘만 남아 보드가 넓어져요 (2026-12-27 시안)
 *  - 켜진 아이콘을 다시 누르면 접혀요 · 레이어는 직접 접을 때까지 열려 있어요 */
export function DockPanel({ tabs }: { tabs: PanelTab[] }) {
  const first = tabs[0].key;
  const has = !!tabs[0].body;
  const [on, setOn] = useState(first);
  const [open, setOpen] = useState(has);
  const pressed = useRef(false);
  const onRef = useRef(on);
  useEffect(() => { onRef.current = on; }, [on]);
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
        if (has) setOn(first);
        setOpen((was) => has || (was && onRef.current !== first));
      }, has ? 0 : 150);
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
  }, [has, first]);
  const tab = tabs.find((t) => t.key === on) ?? tabs[0];
  return (
    // 높이는 보드 창에 맞춰요 (안이 길면 패널 안에서만 스크롤) — 겉 칸은 폭만 차지하고, 안은 그 칸을 꽉 채워요
    <div data-side-panel className={`relative shrink-0 ${open ? "w-80 lg:w-[22rem] 2xl:w-[24rem]" : "w-16"}`}>
      <div className="absolute inset-0 flex overflow-hidden rounded-xl bg-surface ring-1 ring-subtle">
        {open && <aside
          data-prop-bar
          id="dock-panel"
          role="tabpanel"
          aria-label={tab.key === tabs[0].key ? "꾸미기 패널" : `${tab.label} 패널`}
          className="flex min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4"
        >
          <h2 className="mb-3 text-sm font-semibold text-primary">{tab.label}</h2>
          {tab.body ?? <p className={`m-auto text-center ${CAPTION}`}>고르면 여기서 꾸며요</p>}
        </aside>}
        <div role="tablist" aria-label="패널" aria-orientation="vertical" className={`flex shrink-0 flex-col items-center gap-1 py-2 ${open ? "w-14 border-l border-subtle" : "w-full"}`}>
          {tabs.map((t) => {
            const now = t.key === tab.key;
            const sel = now && open;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={sel}
                aria-expanded={sel}
                aria-controls={open ? "dock-panel" : undefined}
                title={sel ? `${t.label} 접기` : `${t.label} 펼치기`}
                onClick={() => {
                  setOn(t.key);
                  setOpen(!sel);
                }}
                onKeyDown={(e) => {
                  const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
                  if (!d) return;
                  e.preventDefault();
                  const n = tabs[(tabs.indexOf(t) + d + tabs.length) % tabs.length];
                  setOn(n.key);
                  (e.currentTarget.parentElement?.querySelectorAll("[role=tab]")[tabs.indexOf(n)] as HTMLElement | undefined)?.focus();
                }}
                tabIndex={now ? 0 : -1}
                className={`relative flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-lg text-xs outline-none focus-visible:ring-2 focus-visible:ring-focus ${sel ? "bg-selected font-semibold text-selected" : "text-secondary hover:bg-hover"}`}
              >
                <Icon name={t.icon} />
                {t.label}
                {t.badge ? <span className="absolute right-1 top-1 rounded-full bg-press px-1 text-[10px] leading-4 text-secondary" aria-label={`숨김 ${t.badge}`}>{t.badge}</span> : null}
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
