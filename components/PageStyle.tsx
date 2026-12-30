"use client";

// 🎨 이 화면에서만 쓰는 CSS (D393). 화면을 옮겨도 앞 화면은 숨은 채 남아 있어서(Next.js 16), <style>만 두면 다음 화면에도 먹어요.
// 떠날 때 끄고, 돌아오면 다시 켜요. 서버가 그린 첫 화면부터 켜져 있어서 깜빡이지 않아요
import { useLayoutEffect, useRef } from "react";

export default function PageStyle({ css }: { css: string }) {
  const el = useRef<HTMLStyleElement>(null);
  useLayoutEffect(() => {
    const s = el.current;
    if (!s) return;
    s.media = "all";
    return () => { s.media = "not all"; };
  }, []);
  return <style ref={el}>{css}</style>;
}
