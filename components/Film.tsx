// 🎞️ 필름 모양 (decisions D34): 드로어 = 필름통, 사진 = 필름 칸
// - FilmCan: 드로어 색 작은 필름통 아이콘 (제목 앞 점 대신)
// - FilmStrip: 진한 필름 — 연회색 띠 + 위아래 흰 구멍 (줄 보기 두 줄)
// - FilmEdge: 은은한 필름 — 바탕 없이 위아래 점선 구멍만 (펼친 모습 · 드로어 화면)

import type { ReactNode } from "react";

export function FilmCan({ color, size = "sm" }: { color: string; size?: "sm" | "md" }) {
  const box = size === "md" ? "h-5 w-4" : "h-4 w-3";
  return (
    <span aria-hidden className={`relative mt-0.5 inline-block shrink-0 rounded-[3px] ${box}`} style={{ background: color }}>
      {/* 뚜껑 */}
      <span className="absolute -top-[3px] left-[2px] right-[2px] h-[3px] rounded-t-[1px] bg-neutral-500" />
      {/* 필름이 나오는 입구 */}
      <span className="absolute right-[-3px] top-1/2 h-[45%] w-[3px] -translate-y-1/2 rounded-r-[1px] bg-neutral-300" />
    </span>
  );
}

// 구멍 줄: 폰은 작게, 넓은 화면은 조금 크게
const holes =
  "pointer-events-none absolute inset-x-2 h-1 [background-image:repeating-linear-gradient(90deg,white_0_5px,transparent_5px_10px)] sm:h-[5px] sm:[background-image:repeating-linear-gradient(90deg,white_0_7px,transparent_7px_14px)]";

export function FilmStrip({ children }: { children: ReactNode }) {
  return (
    <div className="relative rounded-lg bg-neutral-100 px-1.5 py-3 ring-1 ring-neutral-200 sm:px-2 sm:py-3.5 [&_.rounded-lg]:rounded-[4px]">
      <span aria-hidden className={`${holes} top-1 sm:top-[5px]`} />
      {children}
      <span aria-hidden className={`${holes} bottom-1 sm:bottom-[5px]`} />
    </div>
  );
}

const edge =
  "pointer-events-none absolute inset-x-0 h-[3px] [background-image:repeating-linear-gradient(90deg,var(--color-neutral-300)_0_6px,transparent_6px_12px)]";

export function FilmEdge({ children }: { children: ReactNode }) {
  return (
    <div className="relative py-3 [&_.rounded-lg]:rounded-[4px]">
      <span aria-hidden className={`${edge} top-0`} />
      {children}
      <span aria-hidden className={`${edge} bottom-0`} />
    </div>
  );
}
