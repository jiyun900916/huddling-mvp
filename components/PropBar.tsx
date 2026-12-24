"use client";

// 📐 모양 막대 (slices S49 · decisions D79): 위치 · 크기 · 회전 · 뒤집기 · 투명도 · 모서리를 숫자로
// 여러 개를 골랐는데 값이 다르면 "혼합됨" — 숫자를 쓰면 모두 그 값이 돼요
import { BLEND_MODES, type BlendMode } from "@/lib/gradient";
import type { Effects } from "@/lib/effects";
import EffectsPanel from "./EffectsPanel";
import { useState } from "react";
import { linkTarget, projectOf } from "@/lib/textLinks";
import LinkInput from "./LinkInput";
import { LINE_H, isLine } from "@/lib/boardGeo";
import Icon from "./Icon";
import { DEFAULT_RATIO, hasCorners, leanOf, radiusOfShape, sidesOf } from "@/lib/shapePath";
import type { BoardItem, ShapeItem, ShapeKind } from "@/lib/types";
import { Num, SideNum } from "./Num";

/** corners = 네 모서리 따로 켜기(1) · 끄기(0), c0 ~ c3 = 왼위부터 시계 방향 */
export type PropField = "x" | "y" | "w" | "h" | "rotate" | "opacity" | "radius" | "sides" | "ratio" | "lean" | "corners" | "c0" | "c1" | "c2" | "c3";

export const hasRadius = (it: BoardItem) => it.type === "pick" || (it.type === "text" && it.bg !== null) || (it.type === "shape" && hasCorners(it.kind));
export const radiusOf = (it: BoardItem) => (it.type === "shape" ? radiusOfShape(it) : (it.radius ?? (it.type === "text" ? 2 : 6)));
const isRect = (it: BoardItem): it is ShapeItem => it.type === "shape" && it.kind === "rect";
const isFlat = (it: BoardItem) => it.type === "shape" && isLine(it.kind); // 선은 높이가 없어요
let keepOpen = true; // 위치 · 크기 펼침 (고를 때마다 새로 그려져도 기억)

export default function PropBar({
  items,
  onSet,
  onQuarter,
  onFlip,
  align,
  quick,
  children,
  onHref,
  askLink = 0,
  onBlend,
  onFx,
}: {
  onFx?: (fx: Effects | undefined) => void; // ✨ 그림자 · 흐림 (2026-12-25)
  onBlend?: (b: BlendMode | undefined) => void; // 🎚 블렌드 모드 (2026-12-25)
  onHref?: (href: string | null) => void; // 🔗 객체 링크 걸기 · 빼기 (null)
  askLink?: number; // Ctrl+K를 누를 때마다 1씩 — 링크 칸을 열어요
  items: BoardItem[];
  onSet: (field: PropField, n: number) => void;
  onQuarter: () => void; // 90° 돌리기
  onFlip: (axis: "x" | "y") => void;
  align?: React.ReactNode; // 하나만 골랐을 때 정렬 (D85)
  quick?: React.ReactNode; // 복제 · 앞뒤 순서 (D209): 좌표보다 먼저 보여요
  children?: React.ReactNode; // 그룹 단추 (D80)
}) {
  // 위치 · 크기 숫자는 처음부터 펼쳐 둬요 (사용자 2026-12-24: 도형 · 사진 · 글 등 고르는 모든 것에 보이게)
  // 접으면 그 뒤로 고르는 것도 접힌 채로 — 이 창을 닫기 전까지 기억해요
  const [open, setOpenNow] = useState(keepOpen);
  // 🔗 객체 링크 칸
  const href = items.length === 1 ? items[0].href : undefined;
  const [linking, setLinking] = useState(false);
  const [seen, setSeen] = useState(askLink); // 고를 때 이미 있던 Ctrl+K는 안 열어요
  if (askLink !== seen) {
    // Ctrl+K: 링크 칸 열기 (걸려 있으면 주소 고치기)
    setSeen(askLink);
    if (onHref) {
      setOpenNow(true);
      setLinking(true);
    }
  }
  const setOpen = (v: boolean) => {
    keepOpen = v;
    setOpenNow(v);
  };
  /** 모두 같으면 그 값, 다르면 null(혼합됨) */
  const same = (of: (it: BoardItem) => number, list = items) => {
    const v = Math.round(of(list[0]));
    return list.every((it) => Math.round(of(it)) === v) ? v : null;
  };
  const frames = items.some((it) => it.type === "frame");
  const rounds = items.filter(hasRadius);
  // ◇ 도형마다 다른 칸 (D160): 고른 것이 모두 그 모양일 때
  const allOf = (kind: ShapeKind) => items.every((it) => it.type === "shape" && it.kind === kind);
  const asShape = (of: (it: ShapeItem) => number) => same((it) => (it.type === "shape" ? of(it) : 0));
  const rects = items.every(isRect);
  const split = rects && items.some((it) => isRect(it) && it.corners);
  const corner = (i: number) => same((it) => (isRect(it) && it.corners ? it.corners[i] : radiusOf(it)));
  const btn = "flex h-8 w-7 items-center justify-center rounded-md text-neutral-700 hover:bg-neutral-100";
  const icon = (d: string) => (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
  return (
    <div data-prop-bar role="toolbar" aria-label="모양 막대" className="flex min-w-0 flex-wrap items-center gap-1">
      {/* 처음 쓰는 사람에게 더 중요한 것부터: 정렬 · 복제 · 앞뒤 순서 → 좌표는 접어 둬요 (D209) */}
      {align}
      {quick}
      {children}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-8 items-center gap-1 rounded-lg border border-neutral-200 px-2.5 text-xs text-neutral-700 hover:bg-neutral-100">
        <Icon name="size" /> 위치 · 크기 {open ? "▴" : "▾"}
      </button>
      <div className={`${open ? "flex" : "hidden"} min-w-0 basis-full flex-wrap items-center gap-1`}>
        <Num label="가로 위치" face="X" value={same((it) => it.x)} onSet={(n) => onSet("x", n)} />
        <Num label="세로 위치" face="Y" value={same((it) => it.y)} onSet={(n) => onSet("y", n)} />
        <Num label="너비" face="W" value={same((it) => it.w)} onSet={(n) => onSet("w", n)} />
        {!items.every(isFlat) && <Num label="높이" face="H" value={same((it) => (isFlat(it) ? LINE_H : it.h))} onSet={(n) => onSet("h", n)} />}
        {!frames && (
          <>
            <Num label="회전" face="∠" unit="°" value={same((it) => it.rotate)} onSet={(n) => onSet("rotate", n)} />
            <button type="button" className={btn} aria-label="90° 돌리기" title="90° 돌리기" onClick={onQuarter}>
              {icon("M19 12a7 7 0 1 1-2.5-5.4M17 3v4h-4")}
            </button>
            <button type="button" className={btn} aria-label="좌우 뒤집기" title="좌우 뒤집기 (Shift+H)" onClick={() => onFlip("x")}>
              {icon("M12 3v18M9 7L3 17h6zM15 7l6 10h-6z")}
            </button>
            <button type="button" className={btn} aria-label="위아래 뒤집기" title="위아래 뒤집기 (Shift+V)" onClick={() => onFlip("y")}>
              {icon("M3 12h18M7 9l10-6v6zM7 15l10 6v-6z")}
            </button>
          </>
        )}
        <Num label="투명도" face="◐" unit="%" value={same((it) => it.opacity ?? 100)} onSet={(n) => onSet("opacity", n)} />
        {onFx && <EffectsPanel items={items} onFx={onFx} />}
        {onBlend && (() => {
          const now = items.every((it) => (it.blend ?? "normal") === (items[0].blend ?? "normal")) ? (items[0].blend ?? "normal") : "";
          return (
            <label className="flex items-center gap-1" title="블렌드 모드 · 아래에 있는 것과 섞이는 방식">
              <Icon name="drop" />
              <span className="sr-only">블렌드 모드</span>
              <select
                aria-label="블렌드 모드"
                value={now}
                onChange={(e) => onBlend(e.target.value === "normal" ? undefined : (e.target.value as BlendMode))}
                className="h-7 rounded-md bg-neutral-100 px-1.5 text-xs text-neutral-800 outline-none focus-visible:ring-2 focus-visible:ring-ink pointer-coarse:h-11"
              >
                {now === "" && <option value="">여러 가지</option>}
                {BLEND_MODES.map(([k, n]) => (
                  <option key={k} value={k}>{n}</option>
                ))}
              </select>
            </label>
          );
        })()}
        {onHref && (
          <span className="relative">
            <button
              type="button"
              className={`${btn} ${href || linking ? "bg-neutral-100" : ""} pointer-coarse:h-11 pointer-coarse:w-11`}
              aria-label={href ? `링크 해제 · ${projectOf(href) ? "프로젝트 링크" : href}` : "링크 걸기"}
              aria-expanded={href ? undefined : linking}
              title={href ? `링크 해제 · ${projectOf(href) ? "프로젝트 링크" : href} (고치기: Ctrl+K)` : "링크 걸기 (Ctrl+K)"}
              onClick={() => (href ? (onHref(null), setLinking(false)) : setLinking(!linking))}
            >
              <Icon name={href ? "unlink" : "link"} />
            </button>
            {linking && (
              <span role="dialog" aria-label="링크 걸기" className="absolute right-0 top-full z-30 mt-1 flex items-start gap-1 rounded-xl bg-white p-1.5 shadow-lg ring-1 ring-neutral-200">
                <LinkInput
                  value={href}
                  onCancel={() => setLinking(false)}
                  onApply={(h) => {
                    onHref(h);
                    setLinking(false);
                  }}
                />
                {href && (
                  <>
                    <a href={href} {...linkTarget(href)} aria-label="링크 열기" title="링크 열기" className={`${btn} pointer-coarse:h-11 pointer-coarse:w-11`}>
                      {icon("M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5")}
                    </a>
                    <button type="button" aria-label="링크 해제" title="링크 해제" onClick={() => (onHref(null), setLinking(false))} className={`${btn} pointer-coarse:h-11 pointer-coarse:w-11`}>
                      <Icon name="unlink" />
                    </button>
                  </>
                )}
              </span>
            )}
          </span>
        )}
        {(allOf("polygon") || allOf("star")) && <SideNum kind={allOf("star") ? "star" : "polygon"} value={asShape(sidesOf)} onSet={(n) => onSet("sides", n)} />}
        {allOf("star") && <Num label="안쪽 크기 (작을수록 뾰족해요)" face="뾰족" unit="%" value={asShape((s) => s.ratio ?? DEFAULT_RATIO)} onSet={(n) => onSet("ratio", n)} />}
        {allOf("trapezoid") && <Num label="윗변 길이 (100% = 아랫변과 같아요)" face="윗변" unit="%" value={asShape(leanOf)} onSet={(n) => onSet("lean", n)} />}
        {allOf("parallelogram") && <Num label="기울기 (−는 반대쪽)" face="기울기" unit="%" value={asShape(leanOf)} onSet={(n) => onSet("lean", n)} />}
        {split ? (
          (["왼쪽 위", "오른쪽 위", "오른쪽 아래", "왼쪽 아래"] as const).map((where, i) => (
            <Num key={where} label={`${where} 모서리 둥글기`} face={"◜◝◞◟"[i]} narrow value={corner(i)} onSet={(n) => onSet(`c${i}` as PropField, n)} />
          ))
        ) : rounds.length > 0 && <Num label="모서리 둥글기" face="◜" value={same(radiusOf, rounds)} onSet={(n) => onSet("radius", n)} />}
        {rects && (
          <button type="button" className={`${btn} ${split ? "bg-neutral-200" : ""}`} aria-pressed={split} aria-label="네 모서리 따로" title={split ? "네 모서리 같이" : "네 모서리 따로"} onClick={() => onSet("corners", split ? 0 : 1)}>
            {icon("M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3")}
          </button>
        )}
      </div>
    </div>
  );
}
