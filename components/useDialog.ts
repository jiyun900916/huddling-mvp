"use client";
// ⌨️ 창(dialog)의 키보드 초점 한 벌 (D332 · WCAG 2.4.3)
// - 열리면 창 안으로 · Tab은 창 안에서만 돌고 · 닫히면 연 버튼으로 돌아가요
// - Esc · 바깥 누르기는 창마다 이미 있어서 여기서는 다루지 않아요
// 쓰는 법: const box = useDialog<HTMLDivElement>();  <div ref={box} role="dialog" aria-modal="true" …>
import { useEffect, useRef, useState } from "react";

const CAN = 'a[href],button:not([disabled]),input:not([disabled]):not([hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const seen = (el: HTMLElement) => el.getClientRects().length > 0;

export function useDialog<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  // 처음 그릴 때 적어 둬요: autoFocus 칸이 초점을 가져가기 전이라 연 버튼이 남아 있어요
  const [before] = useState(() => (typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null)));
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    if (!box.contains(document.activeElement)) {
      box.tabIndex = -1;
      box.style.outline = "none"; // 창 전체에 초점 테두리는 그리지 않아요
      box.focus({ preventScroll: true });
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const all = [...box.querySelectorAll<HTMLElement>(CAN)].filter(seen);
      if (!all.length) return e.preventDefault();
      const at = document.activeElement;
      const edge = e.shiftKey ? all[0] : all[all.length - 1];
      if (at !== edge && at !== box) return;
      if (at === box && !e.shiftKey) return;
      e.preventDefault();
      (e.shiftKey ? all[all.length - 1] : all[0]).focus();
    };
    box.addEventListener("keydown", onKey);
    return () => {
      box.removeEventListener("keydown", onKey);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, [before]);
  return ref;
}
