"use client";
// 🔍 보드 오른쪽 위 확대 줄 (D373): − 24%▾ ＋ ⛶. 자주 쓰는 [전체 보기]만 밖에, 나머지는 숫자를 누르면 나와요
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";

export type ZoomTo = "all" | "fill" | "picked" | "full";

export default function ZoomBar({ percent, min, max, picked, onStep, onTo }: { percent: number; min: boolean; max: boolean; picked: boolean; onStep: (dir: 1 | -1) => void; onTo: (to: ZoomTo) => void }) {
  const [spot, setSpot] = useState<{ top: number; right: number } | null>(null); // 열린 메뉴 자리. 아래 도구 막대보다 위에 떠야 해서 화면에 바로 붙여요
  const open = !!spot;
  const setOpen = (on: boolean) => {
    const r = root.current?.getBoundingClientRect();
    setSpot(on && r ? { top: r.bottom + 6, right: document.documentElement.clientWidth - r.right } : null);
  };
  const root = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>("button:not(:disabled)")?.focus({ preventScroll: true });
    const away = (e: Event) => !(e.target instanceof Node && (root.current?.contains(e.target) || list.current?.contains(e.target))) && setSpot(null);
    const gone = () => setSpot(null);
    window.addEventListener("pointerdown", away, true);
    window.addEventListener("scroll", gone, { passive: true });
    window.addEventListener("resize", gone);
    return () => {
      window.removeEventListener("pointerdown", away, true);
      window.removeEventListener("scroll", gone);
      window.removeEventListener("resize", gone);
    };
  }, [open]);
  const shut = () => {
    setOpen(false);
    face.current?.focus({ preventScroll: true });
  };
  const keys = (e: React.KeyboardEvent) => {
    if (!open) return;
    e.stopPropagation();
    if (e.key === "Escape") return shut();
    if (e.key === "Tab") return setOpen(false);
    const all = [...(list.current?.querySelectorAll<HTMLElement>("button:not(:disabled)") ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    all[(to + all.length) % all.length]?.focus();
  };
  const round = "grid h-7 w-7 place-items-center rounded-full outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus";
  const rows: [ZoomTo, string, string, string][] = [
    ["all", "전체 보기", "Shift 1", "보드에 놓인 것이 모두 보여요"],
    ["fill", "화면에 맞추기", "", "빈 곳 없이 크게 봐요"],
    ["picked", "고른 것에 맞추기", "Shift 2", picked ? "고른 것을 크게 봐요" : "먼저 보드에서 하나를 골라요"],
    ["full", "100%", "Ctrl 0", "100% 크기로 봐요"],
  ];
  return (
    <div ref={root} role="group" aria-label="확대 · 축소" onKeyDown={keys} onPointerDown={(e) => e.stopPropagation()} style={{ zIndex: 100002 }} className="touch-row absolute right-2 top-2 flex items-center rounded-full bg-surface text-xs text-secondary shadow ring-1 ring-subtle">
      <button type="button" aria-label="축소" title={min ? "가장 작은 크기예요" : "축소 (Ctrl+↓ · Ctrl+휠)"} disabled={min} onClick={() => onStep(-1)} className={round}>−</button>
      <button ref={face} type="button" aria-haspopup="menu" aria-expanded={open} aria-label={`${percent}% · 크기 고르기`} title="크기 고르기" onClick={() => setOpen(!open)} className="flex h-7 min-w-11 items-center justify-center gap-0.5 rounded-full px-1 tabular-nums outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus">
        {percent}%<Icon name="down" />
      </button>
      <button type="button" aria-label="확대" title={max ? "가장 큰 크기예요" : "확대 (Ctrl+↑ · Ctrl+휠)"} disabled={max} onClick={() => onStep(1)} className={round}>＋</button>
      {/* 자료가 화면 밖으로 나가도 바로 돌아오게 (사용성 평가 U-12) */}
      <button type="button" aria-label="전체 보기" title="전체 보기 · 처음 화면으로 (Shift+1)" onClick={() => { setOpen(false); onTo("all"); }} className={round}><Icon name="focus" /></button>
      {/* 폰은 두 칸씩: 짧은 화면에서도 다 보이게 */}
      {spot && createPortal(
        <div ref={list} role="menu" aria-label="크기 고르기" style={spot} className="fixed z-50 w-52 rounded-xl bg-surface p-1.5 max-sm:grid max-sm:w-[17rem] max-sm:grid-cols-2 shadow-lg ring-1 ring-subtle">
          {rows.map(([to, name, key, hint]) => (
            <button key={to} type="button" role="menuitem" title={hint} disabled={to === "picked" && !picked} onClick={() => { shut(); onTo(to); }} className="quiet flex h-9 w-full items-center justify-between rounded-lg px-2.5 text-sm text-primary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-11">
              {name}
              {key && <span className="text-xs text-tertiary pointer-coarse:hidden">{key}</span>}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}
