// 👆 폰에서 꾹 누르기 (D120) — 폰은 마우스가 없어서 [⋮] 대신 카드를 꾹 눌러 메뉴를 열어요
// 안드로이드는 꾹 누르기가 우클릭으로 오지만 아이폰은 안 와서, 손가락을 0.5초 대고 있으면 직접 열어요.
import type { MouseEvent, TouchEvent } from "react";

const HOLD = 500;
const typing = (el: Element, texts: boolean) => {
  const box = el.closest("input, textarea");
  return !!box && !(texts && box !== document.activeElement);
};
const now = { timer: 0, x: 0, y: 0, fired: false }; // 손가락은 한 번에 하나만 봐요

/** texts: 바로 고치는 글 칸 위에서도 (쓰는 중이면 빼고) · 할 일 줄 (D385) */
export function holdHandlers(open: (at: { x: number; y: number }) => void, texts = false) {
  const stop = () => window.clearTimeout(now.timer);
  return {
    "data-hold": true, // 아이폰의 글자 고르기 · 링크 미리보기가 끼어들지 않게 (globals.css)
    onTouchStart: (e: TouchEvent) => {
      stop();
      now.fired = false;
      // 글 쓰는 칸 · 열린 메뉴 · 꾹 누르기를 따로 쓰는 곳(가린 문서 · 고르는 중)은 건드리지 않아요
      if (e.touches.length !== 1 || (e.target as Element).closest("[role=menu], [data-no-hold]") || typing(e.target as Element, texts)) return;
      const { clientX: x, clientY: y } = e.touches[0];
      now.x = x;
      now.y = y;
      now.timer = window.setTimeout(() => {
        now.fired = true;
        open({ x, y });
      }, HOLD);
    },
    onTouchMove: (e: TouchEvent) => {
      const t = e.touches[0];
      if (Math.hypot(t.clientX - now.x, t.clientY - now.y) > 10) stop(); // 밀어 넘기는 중
    },
    onTouchEnd: (e: TouchEvent) => {
      stop();
      if (now.fired) e.preventDefault(); // 손을 떼도 사진이 열리지 않게
      now.fired = false;
    },
    onTouchCancel: stop,
  };
}

/** ☑ 찾은 자료: 길게 누르면 선택 시작 (2026-12-27 사용자). 손가락 · 마우스 모두. 오른쪽 클릭은 메뉴 그대로 */
export function selectHandlers(start: () => void, menu: (at: { x: number; y: number }) => void, texts = false) {
  const touch = holdHandlers(start, texts);
  const stop = () => window.clearTimeout(now.timer);
  return {
    ...touch,
    onMouseDown: (e: MouseEvent) => {
      stop();
      if (e.button !== 0 || (e.target as Element).closest("[data-no-hold], [aria-haspopup]") || (texts && typing(e.target as Element, texts))) return;
      now.x = e.clientX;
      now.y = e.clientY;
      now.timer = window.setTimeout(start, HOLD); // 덮개가 위에 생겨서, 손을 떼도 자료가 열리지 않아요
    },
    onMouseMove: (e: MouseEvent) => {
      if (Math.hypot(e.clientX - now.x, e.clientY - now.y) > 10) stop();
    },
    onMouseUp: stop,
    onMouseLeave: stop,
    onDragStart: stop,
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      if ((e.nativeEvent as PointerEvent).pointerType !== "touch") return menu({ x: e.clientX, y: e.clientY });
      // 안드로이드는 길게 누르면 이 신호가 먼저 와요
      stop();
      now.fired = true;
      start();
    },
  };
}
