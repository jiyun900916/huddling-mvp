// 🎞️ 필름 모양 (decisions D34): 드로어 = 필름통, 사진 = 필름 칸
// - FilmCanister: 두 줄 왼쪽 큰 필름통 = 프로젝트 이름표 (D35), 모든 드로어 같은 크기
// - 위아래 바 없이 둥근 사각형, 색은 차분하게 (D133)
// - FilmCan: 드로어 색 작은 아이콘 (드로어 화면 제목 앞)
// - FilmStrip: 진한 필름 — 연회색 띠 + 위아래 흰 구멍 (줄 보기 두 줄)
// - FilmEdge: 은은한 필름 — 바탕 없이 위아래 점선 구멍만 (펼친 모습 · 드로어 화면)

import Link from "next/link";
import Icon from "./Icon";
import type { ReactNode } from "react";
import { readableOn } from "@/lib/color";

/** 색이 없는 필름통 (D128): 전체 · 미지정은 밝은 회색, 볼 자료가 없으면 더 옅게 */
export const CAN_GRAY = "#8f8f8f";
export const CAN_NONE = "#c4c4c4";

/** 저절로 붙은 프로젝트 색은 흰빛을 섞어 차분하게 (D133) */
const softColor = (color: string, much: number) => `color-mix(in oklab, ${color} ${much}%, #f7f6f4)`;
/** 필름통 바탕과 글씨 색. own = 직접 고른 색 → 고른 그대로 칠하고 글씨만 잘 보이게 (D134) */
export const canLook = (color: string, own?: boolean) =>
  own ? { background: color, color: readableOn(color, "#262626") } : { background: softColor(color, 26), color: `color-mix(in oklab, ${color} 30%, #1c1c1e)` };
/** 작은 조각(제목 옆 · 묶음 책등)은 조금 더 진하게 */
export const spotColor = (color: string, own?: boolean) => (own ? color : softColor(color, 62));

/** 두 줄 왼쪽 큰 필름통 (D34·D35) — 모든 드로어가 같은 크기
 *  넓은 화면: 이름 + 프로젝트마다 고른 항목 (D133), [✏️]로 정보 적기
 *  폰: 좁게 세로 이름
 *  href가 있으면 필름통 어디를 눌러도 드로어 화면 (D62) · 없으면 폰에서 onTap */
export function FilmCanister({
  name,
  color,
  own,
  none,
  href,
  photo,
  info,
  sub,
  onEdit,
  editLabel,
  onTap,
  onOpen,
  editOn,
}: {
  name: string;
  color: string;
  own?: boolean; // 직접 고른 색 (D134)
  none?: boolean; // 볼 자료가 없으면 무채색 (D113)
  href?: string;
  photo?: ReactNode;
  info?: ReactNode;
  sub?: string;
  onEdit?: () => void;
  editLabel?: string; // 연필이 정보가 아닐 때 (전체의 기간, D140)
  onTap?: () => void;
  onOpen?: (el: HTMLElement) => void; // 링크 대신 눌러서 열기 (대문 체험)
  editOn?: boolean; // 연필 창이 열렸는지. 주면 연필이 늘 보여요 (대문 체험)
}) {
  const card = !!(photo || info); // 흰 이름표가 있는 모양
  // ✏️ 연필: 앱에서는 마우스를 올릴 때만. 흰 이름표가 있으면 이름 옆 → 이름표 · 사진 위에 걸치지 않아요 (2026-12-27 사용자: "겹치는 거 별로")
  const pen = onEdit && (
    <button
      type="button"
      onClick={onEdit}
      aria-label={editLabel ? `${name} ${editLabel}` : `${name} 프로젝트 정보 ${card ? "수정" : "적기"}`}
      title={editLabel ?? (card ? "정보 수정" : "정보 적기")}
      aria-expanded={editOn}
      data-sheet-open={editOn === undefined ? undefined : ""}
      data-pen
      className={`relative z-[2] grid size-7 shrink-0 place-items-center rounded-full text-xs text-primary outline-none transition-opacity focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus pointer-coarse:-m-2 pointer-coarse:size-11 ${card ? "-my-1 hover:bg-hover" : "bg-white shadow ring-1 ring-subtle"} ${editOn === undefined ? "opacity-0 group-hover/can:opacity-100" : ""}`}
    >
      <Icon name="edit" />
    </button>
  );
  const sideName = (
    <span className="max-h-full overflow-hidden py-2 text-xs font-semibold leading-tight tracking-[0.08em] [writing-mode:vertical-rl]">{name}</span>
  );
  return (
    <div
      data-film-can
      className={`group/can relative z-[1] flex w-9 shrink-0 flex-col rounded-xl sm:w-40 ${
        href ? "transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0" : ""
      }`}
      style={none ? { ...canLook(CAN_NONE), color: "#8a8a8a", filter: "grayscale(1)" } : canLook(color, own)}
    >

      {/* 폰: 세로 이름 (href가 있으면 아래 통 전체 링크가 받아요) */}
      {href || onOpen ? (
        <span aria-hidden className="flex flex-1 items-center justify-center py-4 sm:hidden">
          {sideName}
        </span>
      ) : (
        <button
          type="button"
          onClick={onTap}
          disabled={!onTap}
          data-still={!onTap || undefined}
          aria-label={onTap ? `${name} 프로젝트 정보` : name}
          className="flex flex-1 items-center justify-center py-4 outline-none focus-visible:ring-2 focus-visible:ring-focus sm:hidden"
        >
          {sideName}
        </button>
      )}

      {/* 넓은 화면: 이름 + 고른 항목 */}
      <div className="hidden min-h-0 flex-1 flex-col justify-center p-2.5 sm:flex">
        <CanLabel name={name} photo={photo} info={info} sub={sub} edit={pen} />
      </div>
      {onOpen && <button type="button" onClick={(e) => onOpen(e.currentTarget)} aria-label={`${name} 열기`} title={`${name} 열기`} className="absolute inset-0 z-[1] rounded-xl outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 max-sm:-inset-x-1" />}
      {/* 🎞️ 필름통 전체 = 드로어 링크 (D62) — 어디를 눌러도 */}
      {href && (
        <Link
          href={href}
          aria-label={`${name} 프로젝트 열기`}
          title={`${name} 프로젝트 열기`}
          className="absolute inset-0 z-[1] rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
        />
      )}
      {/* 이름만 있을 때 연필은 필름통 오른쪽 위 (흰 이름표가 있으면 이름 옆, CanLabel) */}
      {!card && pen && <span className="absolute right-1.5 top-1.5 hidden sm:flex">{pen}</span>}
    </div>
  );
}

/** 필름통 안의 글 (D133): 이름만이면 타이포처럼 크게, 다른 항목이 있으면 흰 카드에 */
export function CanLabel({ name, photo, info, sub, edit }: { name: string; photo?: ReactNode; info?: ReactNode; sub?: string; edit?: ReactNode }) {
  if (!photo && !info)
    return (
      <div className="flex min-h-0 flex-col gap-1 px-1 text-center">
        <p className="line-clamp-4 break-keep text-lg font-bold leading-snug tracking-tight [overflow-wrap:anywhere]">{name}</p>
        {sub && <p className="text-xs opacity-80">{sub}</p>}
      </div>
    );
  return (
    <div className="relative flex max-h-full min-h-0 flex-col overflow-hidden rounded-lg bg-white p-2 text-[11px] leading-snug text-secondary">
      {photo && <div className="mb-1.5 shrink-0 overflow-hidden rounded-[4px]">{photo}</div>}
      <div className="flex shrink-0 items-center gap-1">
        <p className="line-clamp-2 min-w-0 flex-1 text-caption font-semibold leading-tight text-primary">{name}</p>
        {edit}
      </div>
      {info && <div className="mt-1 flex min-h-0 flex-col gap-0.5 overflow-hidden">{info}</div>}
    </div>
  );
}

export function FilmCan({ color, own, size = "sm" }: { color: string; own?: boolean; size?: "sm" | "md" | "sq" }) {
  // sq: 프로젝트 제목 줄 16×16 (D240 시안)
  return <span aria-hidden className={`inline-block shrink-0 rounded-[4px] ${size === "sq" ? "h-4 w-4" : size === "md" ? "h-5 w-4" : "h-4 w-3"}`} style={{ background: spotColor(color, own) }} />;
}

// 구멍 줄: 폰은 작게, 넓은 화면은 조금 크게
const holes =
  "pointer-events-none absolute inset-x-2 h-1 [background-image:repeating-linear-gradient(90deg,white_0_5px,transparent_5px_10px)] sm:h-[5px] sm:[background-image:repeating-linear-gradient(90deg,white_0_7px,transparent_7px_14px)]";

// attached: 통(둥근 모서리 12px) 밑으로 12px 들어가 이어져요 — 모서리 뒤에 틈이 안 보이게 (사용자 2026-12-19)
export function FilmStrip({ children, attached }: { children: ReactNode; attached?: boolean }) {
  return (
    <div className={`relative min-w-0 flex-1 ${attached ? "-ml-3 rounded-r-lg pl-[18px] sm:pl-5" : "rounded-lg pl-1.5 sm:pl-2"} bg-muted pr-1.5 py-3 ring-1 ring-inset ring-subtle sm:pr-2 sm:py-3.5 [&_.rounded-lg]:rounded-[4px]`}>
      <span aria-hidden className={`${holes} top-1 sm:top-[5px] ${attached ? "left-4" : ""}`} />
      {children}
      <span aria-hidden className={`${holes} bottom-1 sm:bottom-[5px] ${attached ? "left-4" : ""}`} />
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
