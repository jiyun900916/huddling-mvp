// 🎞️ 필름 모양 (decisions D34): 드로어 = 필름통, 사진 = 필름 칸
// - FilmCanister: 두 줄 왼쪽 큰 필름통 = 프로젝트 이름표 (D35), 모든 드로어 같은 크기
// - FilmCan: 드로어 색 작은 필름통 아이콘 (드로어 화면 제목 앞)
// - FilmStrip: 진한 필름 — 연회색 띠 + 위아래 흰 구멍 (줄 보기 두 줄)
// - FilmEdge: 은은한 필름 — 바탕 없이 위아래 점선 구멍만 (펼친 모습 · 드로어 화면)

import Link from "next/link";
import type { ReactNode } from "react";

/** 두 줄 왼쪽 큰 필름통 (D34·D35) — 모든 드로어가 같은 크기
 *  넓은 화면: 흰 이름표 카드에 대표 사진 · 이름 · 기간 · 주체 · 설명, [✏️]로 정보 적기
 *  폰: 좁게 세로 이름
 *  href가 있으면 필름통 어디를 눌러도 드로어 화면 (D62) · 없으면 폰에서 onTap */
export function FilmCanister({
  name,
  color,
  none,
  href,
  photo,
  info,
  sub,
  onEdit,
  onTap,
}: {
  name: string;
  color: string;
  none?: boolean; // 볼 자료가 없으면 무채색 (D113)
  href?: string;
  photo?: ReactNode;
  info?: ReactNode;
  sub?: string;
  onEdit?: () => void;
  onTap?: () => void;
}) {
  const cap = "pointer-events-none absolute inset-x-1 h-2 rounded-[3px] bg-neutral-700 sm:inset-x-2 sm:h-2.5";
  return (
    <div
      className={`group/can relative z-[1] flex w-9 shrink-0 flex-col rounded-xl shadow-sm sm:w-40 ${
        href ? "transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0" : ""
      }`}
      style={{ background: none ? "#c4c4c4" : color, filter: none ? "grayscale(1)" : undefined }}
    >
      <span aria-hidden className={`${cap} -top-0.5 ${none ? "opacity-40" : ""}`} />
      <span aria-hidden className={`${cap} -bottom-0.5 ${none ? "opacity-40" : ""}`} />

      {/* 폰: 세로 이름 (href가 있으면 아래 통 전체 링크가 받아요) */}
      {href ? (
        <span aria-hidden className="flex flex-1 items-center justify-center py-4 sm:hidden">
          <span className="max-h-full overflow-hidden rounded-[4px] bg-white px-0.5 py-1.5 text-[11px] font-semibold leading-tight text-neutral-800 [writing-mode:vertical-rl]">
            {name}
          </span>
        </span>
      ) : (
        <button
          type="button"
          onClick={onTap}
          disabled={!onTap}
          aria-label={onTap ? `${name} 프로젝트 정보` : name}
          className="flex flex-1 items-center justify-center py-4 outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 sm:hidden"
        >
          <span className="max-h-full overflow-hidden rounded-[4px] bg-white px-0.5 py-1.5 text-[11px] font-semibold leading-tight text-neutral-800 [writing-mode:vertical-rl]">
            {name}
          </span>
        </button>
      )}

      {/* 넓은 화면: 이름표 카드 */}
      <div className="hidden min-h-0 flex-1 flex-col justify-center px-2 py-5 sm:flex">
      <div
        className={`relative flex max-h-full min-h-0 flex-col overflow-hidden rounded-lg bg-white p-2 text-[11px] leading-snug text-neutral-700 ${
          info || photo ? "" : "items-center text-center" /* 이름만 있으면 가운데 한 줄 */
        }`}
      >
        {photo && <div className="mb-1.5 shrink-0 overflow-hidden rounded-[4px]">{photo}</div>}
        <p className="line-clamp-2 shrink-0 text-[13px] font-semibold leading-tight text-neutral-900">{name}</p>
        {sub && <p className="shrink-0 text-neutral-400">{sub}</p>}
        {info && <div className="mt-1 flex min-h-0 flex-col gap-0.5 overflow-hidden">{info}</div>}
      </div>
      </div>
      {/* 🎞️ 필름통 전체 = 드로어 링크 (D62) — 색 통 · 뚜껑 · 이름표 어디를 눌러도 */}
      {href && (
        <Link
          href={href}
          aria-label={`${name} 프로젝트 열기`}
          title={`${name} 프로젝트 열기`}
          className="absolute -inset-y-1 inset-x-0 z-[1] rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
        />
      )}
      {/* ✏️ 연필: 마우스를 올릴 때만, 필름통 위쪽 */}
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`${name} 프로젝트 정보 ${info || photo ? "고치기" : "적기"}`}
          title={info || photo ? "정보 고치기" : "정보 적기"}
          className="absolute right-1.5 top-3 z-[2] hidden h-7 w-7 items-center justify-center rounded-full bg-white text-xs shadow ring-1 ring-neutral-200 opacity-0 transition-opacity group-hover/can:opacity-100 focus-visible:opacity-100 sm:flex"
        >
          ✏️
        </button>
      )}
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

/** ready = false면 사진 자리가 아직이라 점선을 숨겨요 (빈 점선만 보이지 않게) */
export function FilmEdge({ ready = true, children }: { ready?: boolean; children: ReactNode }) {
  return (
    <div className="relative py-3 [&_.rounded-lg]:rounded-[4px]">
      {ready && <span aria-hidden className={`${edge} top-0`} />}
      {children}
      {ready && <span aria-hidden className={`${edge} bottom-0`} />}
    </div>
  );
}
