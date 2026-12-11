// 🎞️ 필름 모양 (decisions D34): 드로어 = 필름통, 사진 = 필름 칸
// - FilmCan: 드로어 색 작은 필름통 아이콘 (제목 앞 점 대신)
// - FilmStrip: 진한 필름 — 연회색 띠 + 위아래 흰 구멍 (줄 보기 두 줄)
// - FilmEdge: 은은한 필름 — 바탕 없이 위아래 점선 구멍만 (펼친 모습 · 드로어 화면)

import Link from "next/link";
import type { ReactNode } from "react";

/** 두 줄 왼쪽 큰 필름통: 드로어 색 몸통 + 위아래 어두운 뚜껑 + 흰 이름표(세로 글씨). href가 있으면 누르면 그 화면으로 */
export function FilmCanister({ name, color, href }: { name: string; color: string; href?: string }) {
  const body = (
    <>
      <span aria-hidden className="absolute inset-x-1 -top-0.5 h-2 rounded-[3px] bg-neutral-700 sm:inset-x-1.5 sm:h-2.5" />
      <span className="max-h-[calc(100%-2.5rem)] overflow-hidden rounded-[4px] bg-white px-0.5 py-1.5 text-[11px] font-semibold leading-tight text-neutral-800 [writing-mode:vertical-rl] sm:px-1 sm:py-2 sm:text-xs">
        {name}
      </span>
      <span aria-hidden className="absolute inset-x-1 -bottom-0.5 h-2 rounded-[3px] bg-neutral-700 sm:inset-x-1.5 sm:h-2.5" />
    </>
  );
  const cls =
    "relative z-[1] flex w-9 shrink-0 items-center justify-center rounded-xl shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 sm:w-14";
  return href ? (
    <Link href={href} className={`${cls} transition hover:brightness-110`} style={{ background: color }} aria-label={`${name} 드로어 열기`}>
      {body}
    </Link>
  ) : (
    <div className={cls} style={{ background: color }}>
      {body}
    </div>
  );
}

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

export function FilmStrip({ children, attached }: { children: ReactNode; attached?: boolean }) {
  return (
    <div className={`relative min-w-0 flex-1 ${attached ? "-ml-1 rounded-r-lg pl-2.5 sm:pl-3" : "rounded-lg pl-1.5 sm:pl-2"} bg-neutral-100 pr-1.5 py-3 ring-1 ring-neutral-200 sm:pr-2 sm:py-3.5 [&_.rounded-lg]:rounded-[4px]`}>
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
