"use client";
// 버튼 아래에 뜨는 작은 메뉴 (보드 탭 ⋮ · 보드로 보내기). 막대 안에서 잘리지 않게 화면에 바로 띄우고, 화면 밖으로 안 나가게 놓아요
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const POP_ITEM = "flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm text-primary outline-none enabled:hover:bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus pointer-coarse:min-h-11";

export default function Pop({ by, label, onClose, children }: { by: HTMLElement; label: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState({ left: 0, top: 0, ready: false });
  const shut = useRef(onClose);
  useEffect(() => {
    shut.current = onClose;
  });
  useLayoutEffect(() => {
    const b = by.getBoundingClientRect();
    const m = box.current!.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const top = b.bottom + 6 + m.height > window.innerHeight - 10 ? Math.max(10, b.top - 6 - m.height) : b.bottom + 6;
    setAt({ left: Math.max(10, Math.min(b.left, vw - m.width - 10)), top, ready: true });
  }, [by]);
  useEffect(() => {
    if (!at.ready) return;
    const el = box.current!;
    el.querySelector<HTMLElement>("button:not([disabled])")?.focus({ preventScroll: true });
    const out = (e: Event) => {
      if (e.target instanceof Node && (el.contains(e.target) || by.contains(e.target))) return;
      shut.current();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        shut.current();
        by.focus({ preventScroll: true });
      } else if (e.key === "Tab") shut.current();
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        const all = [...el.querySelectorAll<HTMLElement>("button:not([disabled])")];
        const i = all.indexOf(document.activeElement as HTMLElement);
        all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
      }
    };
    window.addEventListener("pointerdown", out, true);
    window.addEventListener("resize", out);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("pointerdown", out, true);
      window.removeEventListener("resize", out);
      window.removeEventListener("keydown", key, true);
    };
  }, [at.ready, by]);
  return createPortal(
    <div ref={box} role="menu" aria-label={label} data-prop-bar style={{ left: at.left, top: at.top, visibility: at.ready ? "visible" : "hidden" }} className="fixed z-50 max-h-[calc(100dvh-20px)] w-60 overflow-y-auto rounded-xl bg-white p-1.5 shadow-lg ring-1 ring-subtle">
      {children}
    </div>,
    document.body,
  );
}
