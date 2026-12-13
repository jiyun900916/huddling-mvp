// 👆 폰에서 꾹 누르기 (D120) — 폰은 마우스가 없어서 [⋮] 대신 카드를 꾹 눌러 메뉴를 열어요
// 안드로이드는 꾹 누르기가 우클릭으로 오지만 아이폰은 안 와서, 손가락을 0.5초 대고 있으면 직접 열어요.
import type { TouchEvent } from "react";

const HOLD = 500;
const now = { timer: 0, x: 0, y: 0, fired: false }; // 손가락은 한 번에 하나만 봐요

export function holdHandlers(open: (at: { x: number; y: number }) => void) {
  const stop = () => window.clearTimeout(now.timer);
  return {
    "data-hold": true, // 아이폰의 글자 고르기 · 링크 미리보기가 끼어들지 않게 (globals.css)
    onTouchStart: (e: TouchEvent) => {
      stop();
      now.fired = false;
      // 글 쓰는 칸 · 열린 메뉴 · 꾹 누르기를 따로 쓰는 곳(가린 문서 · 고르는 중)은 건드리지 않아요
      if (e.touches.length !== 1 || (e.target as Element).closest("input, textarea, [role=menu], [data-no-hold]")) return;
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
