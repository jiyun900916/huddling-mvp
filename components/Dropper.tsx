"use client";

// 💧 리픽 스포이드 (2026-12-27 사용자: "색을 바꾸거나 넣을 수 있는 공간에 그라데이션 다 포함해서 스포이드")
// - 가운데가 뚫린 고리로 찍을 자리를 둘러싸요. 고리 위쪽 반 = 지금 찍는 색 · 아래쪽 반 = 현재 색. 누르면 색과 "어느 사진의 어디"인지 같이 돌려줘요. 폰 · 사파리에서도 돼요
// - 보드가 없는 화면(메모지 꾸미기 등)에서는 브라우저 스포이드(PC 크롬 · 엣지)를 써요. 그것도 없으면 버튼을 숨겨요
// - 키보드: 화살표로 옮기고(Shift = 크게) Enter로 고르고 Esc로 그만둬요
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";
import { colorName } from "@/lib/colorNames";
import { rgbToHex, type Rgb } from "@/lib/color";
import type { ColorSpot } from "@/lib/types";

/** on = 누른 사진 칸과 원본 사진에서의 자리(0~1). 색을 바꿔 보는 중인 사진이어도 알려 줘요 */
export type Drop = { hex: string; spot?: ColorSpot; on?: { id: string; x: number; y: number } };
/** 화면 자리의 색 */
export type Look = Drop & { from?: string };
export type DropSource = { look: (x: number, y: number) => Look | null; area: () => DOMRect | null; ready?: () => void };

let source: DropSource | null = null;
let asking: ((d: Drop | null) => void) | null = null;
let before: string | null = null; // 바꾸기 전 색: 고리 아래쪽 반에 보여요
const subs = new Set<() => void>();
const tell = () => subs.forEach((s) => s());
const listen = (s: () => void) => {
  subs.add(s);
  return () => void subs.delete(s);
};
/** 보드가 자기 사진을 읽는 법을 알려 줘요 */
export function setDropSource(s: DropSource) {
  source = s;
  tell();
  return () => {
    if (source === s) source = null;
    tell();
  };
}
type Native = { open: () => Promise<{ sRGBHex: string }> };
const native = () => (typeof window === "undefined" ? undefined : (window as unknown as { EyeDropper?: new () => Native }).EyeDropper);
export const useCanDrop = () => useSyncExternalStore(listen, () => !!source || !!native(), () => false);

const toHex = (css: string): string | null => {
  const m = css.match(/^rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+))?\)$/);
  if (!m || (m[4] !== undefined && Number(m[4]) < 0.5)) return null;
  return rgbToHex([m[1], m[2], m[3]].map((n) => Math.round(Number(n))) as Rgb);
};
/** 사진이 아닌 곳: 눈에 보이는 글자 뒤 바탕 · 스티커 그림의 색 */
export function colorUnder(x: number, y: number): string | null {
  for (const el of document.elementsFromPoint(x, y)) {
    if (el.closest("[data-dropper]")) continue;
    const s = getComputedStyle(el);
    if (el instanceof SVGGeometryElement) {
      const hex = toHex(s.fill) ?? toHex(s.stroke);
      if (hex) return hex;
      continue;
    }
    const hex = toHex(s.backgroundColor);
    if (hex) return hex;
  }
  return null;
}

/** 색 하나 뽑기. 그만두면 null */
export async function startDrop(was?: string | null): Promise<Drop | null> {
  if (source) {
    asking?.(null);
    before = was && /^#[0-9a-f]{6}/i.test(was) ? was.slice(0, 7) : null;
    return new Promise((done) => {
      asking = (d) => {
        asking = null;
        tell();
        done(d);
      };
      tell();
    });
  }
  const D = native();
  if (!D) return null;
  try {
    const { sRGBHex } = await new D().open();
    return { hex: /^#[0-9a-f]{6}/i.test(sRGBHex) ? sRGBHex.slice(0, 7).toUpperCase() : (toHex(sRGBHex) ?? "#000000") };
  } catch {
    return null; // Esc로 그만뒀어요
  }
}

/** 💧 스포이드 버튼. label이 있으면 글자도 같이 */
export function DropButton({ onDrop, was: old, label, what = "색", tabIndex, className = "" }: { onDrop: (d: Drop) => void; was?: string | null; label?: string; what?: string; tabIndex?: number; className?: string }) {
  const can = useCanDrop();
  if (!can) return null;
  return (
    <button
      type="button"
      tabIndex={tabIndex}
      aria-label={`스포이드로 ${what} 뽑기`}
      title="스포이드"
      onClick={(e) => {
        const b = e.currentTarget;
        const was = document.activeElement as HTMLElement | null;
        void startDrop(old).then((d) => {
          if (d) onDrop(d);
          requestAnimationFrame(() => (was?.isConnected && was !== document.body ? was : b).focus({ preventScroll: true }));
        });
      }}
      className={className}
    >
      <Icon name="drop" />
      {label && <span>{label}</span>}
    </button>
  );
}

/** 고리 판: 스포이드를 켠 동안만 화면 위에 떠요 (보드가 한 번 그려요) */
export function DropLayer() {
  const on = useSyncExternalStore(listen, () => !!asking, () => false);
  return on ? createPortal(<Lens />, document.body) : null;
}
const RING = 112; // 고리 지름
const BAND = 18; // 띠 두께
const LIFT = 72; // 손가락으로 끄는 동안 고리를 손끝 위로 올려요 (찍을 자리가 손에 가리지 않게)
function Lens() {
  const [at, setAt] = useState<{ x: number; y: number; look: Look | null }>(() => {
    const r = source?.area();
    const [x, y] = r ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 2];
    return { x, y, look: null };
  });
  const pos = useRef(at);
  useEffect(() => {
    const see = (x: number, y: number) => {
      const next = { x, y, look: source?.look(x, y) ?? null };
      pos.current = next;
      setAt(next);
    };
    // 사진을 다 읽으면 한 번 더 봐요
    let want = false; // 사진을 읽는 중에 눌렀으면, 다 읽고 바로 그 색으로
    if (source)
      source.ready = () => {
        see(pos.current.x, pos.current.y);
        if (want && pos.current.look) end(true);
      };
    requestAnimationFrame(() => see(pos.current.x, pos.current.y));
    const end = (take: boolean) => {
      const l = take ? pos.current.look : null;
      if (take && !l) return;
      asking?.(l ? { hex: l.hex, spot: l.spot, on: l.on } : null);
    };
    const eat = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    let finger: number | null = null;
    let from = { x: 0, y: 0 };
    let lifted = false; // 톡 누르면 그 자리 · 끌면 손끝 위
    const point = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10) lifted = true;
      see(e.clientX, lifted ? Math.max(1, e.clientY - LIFT) : e.clientY);
    };
    const down = (e: PointerEvent) => {
      eat(e);
      if (e.button) return end(false); // 오른쪽 단추 = 그만두기
      if (finger !== null) return;
      finger = e.pointerId;
      want = false;
      from = { x: e.clientX, y: e.clientY };
      lifted = false;
      see(e.clientX, e.clientY);
    };
    const move = (e: PointerEvent) => {
      eat(e);
      if (e.pointerType === "mouse" || e.pointerId === finger) point(e);
    };
    const up = (e: PointerEvent) => {
      eat(e);
      if (e.pointerId !== finger) return;
      finger = null;
      point(e);
      // 뒤따라오는 click이 아래 버튼을 누르지 않게 잠깐 뒤에
      window.setTimeout(() => (pos.current.look ? end(true) : (want = true)), 0);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Tab") return end(false);
      eat(e);
      const d = e.shiftKey ? 20 : 2;
      const m = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
      if (m) see(Math.min(innerWidth - 1, Math.max(0, pos.current.x + m[0])), Math.min(innerHeight - 1, Math.max(0, pos.current.y + m[1])));
      else if (e.key === "Enter" || e.key === " ") end(true);
      else if (e.key === "Escape") end(false);
    };
    // 휠: 보드 확대 · 이동은 그대로 돼요
    const wheel = (e: WheelEvent) => {
      if (!e.isTrusted) return;
      eat(e);
      const under = document.elementsFromPoint(e.clientX, e.clientY).find((el) => !el.closest("[data-dropper]"));
      under?.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, deltaX: e.deltaX, deltaY: e.deltaY, deltaMode: e.deltaMode, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }));
      requestAnimationFrame(() => see(e.clientX, e.clientY));
    };
    const all: [string, (e: never) => void][] = [["pointerdown", down], ["pointermove", move], ["pointerup", up], ["keydown", key], ["wheel", wheel], ["mousedown", eat], ["mouseup", eat], ["click", eat], ["contextmenu", eat], ["touchstart", eat], ["touchend", eat]];
    for (const [k, f] of all) window.addEventListener(k, f as EventListener, { capture: true, passive: false });
    return () => {
      for (const [k, f] of all) window.removeEventListener(k, f as EventListener, { capture: true });
    };
  }, []);
  const { x, y, look } = at;
  const now = look?.hex ?? "#FFFFFF";
  const below = y - RING / 2 - 44 < 0; // 위가 모자라면 이름을 고리 아래에
  const hole = `radial-gradient(closest-side, transparent ${RING / 2 - BAND - 0.5}px, #000 ${RING / 2 - BAND + 0.5}px)`;
  return (
    <div data-dropper className="fixed inset-0 z-[200] cursor-none touch-none select-none" style={{ visibility: "visible" }}>
      {/* 색 창이 사진을 가리지 않게 스포이드를 쓰는 동안만 숨겨요 */}
      <style>{`[data-color-maker],[data-color-pick]{visibility:hidden}`}</style>
      <div className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2" style={{ left: x, top: y, width: RING, height: RING }} aria-hidden>
        <span className="absolute inset-0" style={{ background: `linear-gradient(${now} 50%, ${before ?? now} 50%)`, borderRadius: "50%", maskImage: hole, WebkitMaskImage: hole }} />
        {/* 어떤 사진 위에서도 보이게: 띠 안팎에 흰 선 + 옅은 그림자 */}
        <span className="absolute -inset-0.5 rounded-full border-2 border-white shadow-[0_2px_10px_rgb(0_0_0/0.35)]" />
        <span className="absolute rounded-full border-2 border-white shadow-[inset_0_0_4px_rgb(0_0_0/0.3)]" style={{ inset: BAND - 2 }} />
        <span className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.6)]" />
      </div>
      <div className="pointer-events-none absolute -translate-x-1/2" style={{ left: Math.min(innerWidth - 90, Math.max(90, x)), top: below ? y + RING / 2 + 10 : y - RING / 2 - 38 }}>
        <span role="status" className="whitespace-nowrap rounded-lg bg-inverse px-2.5 py-1 text-xs font-medium text-white">
          {look ? `${look.hex} · ${look.from ?? colorName(look.hex)}` : "색이 있는 곳에 대 보세요"}
        </span>
      </div>
    </div>
  );
}
