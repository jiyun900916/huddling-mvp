"use client";

// 🔖 도장 (slices S60 · decisions D90) — 도구를 쥔 채 보드를 누를 때마다 콕콕
// - StampBar: 도구 막대 위에서 고르기 (결재 · 반응 · 내 도장 · 크기) · StampLayer: 누를 자리를 덮는 판 + 마우스를 따라오는 미리보기
// - 그림은 Stickers.tsx의 StickerArt를 같이 써요 (이름이 "st-"로 시작)

import { useState } from "react";
import type { StampStyle } from "@/lib/types";
import { Num } from "./PropBar";
import { INK_COLORS, STAMPS, StickerArt } from "./Stickers";

const SIZE_NAMES = ["소", "중", "대"];
export const DEFAULT_STAMP: StampStyle = { name: "st-ok", sizes: [56, 88, 136], slot: 1, text: "", color: INK_COLORS[1][0] };
const TEXT_MAX = 4; // 둥근 도장 안에 들어가는 글자 수 [가정]

/** 지금 고른 크기 (보드 칸) */
export const stampSize = (s: StampStyle) => s.sizes[s.slot];

/** 글자가 비어 있으면 아직 못 찍어요 */
export const canStamp = (s: StampStyle) => s.name !== "st-own" || !!s.text.trim();

/** 손으로 찍은 것처럼 조금씩 기울게 (-12 ~ 12도) */
export const stampTilt = () => Math.round((Math.random() - 0.5) * 24);

const MIN_SIZE = 24;
const MAX_SIZE = 400;

/** 크기 하나: 숫자 → 세로 막대(위로 = 크게) → 이름. 끄는 동안은 숫자만 바뀌고 놓을 때 정해져요 */
function SizeLine({ label, size, on, off, tabIndex, onPick, onSet }: { label: string; size: number; on: boolean; off: boolean; tabIndex: number; onPick: () => void; onSet: (n: number) => void }) {
  const [slide, setSlide] = useState<number | null>(null);
  const drop = () => {
    if (slide !== null && slide !== size) onSet(slide);
    setSlide(null);
  };
  return (
    <div className="flex w-10 flex-col items-center gap-1">
      {!off && (
        <>
          <Num slim label={`${label} 크기 숫자`} face="" tabIndex={tabIndex} value={slide ?? size} onSet={(n) => onSet(Math.min(Math.max(n, MIN_SIZE), MAX_SIZE))} />
          <input
            type="range"
            min={MIN_SIZE}
            max={MAX_SIZE}
            tabIndex={tabIndex}
            aria-label={`${label} 크기 막대`}
            aria-orientation="vertical"
            title={`${label} 크기 · 위로 올리면 커져요`}
            value={slide ?? size}
            onChange={(e) => setSlide(Number(e.target.value))}
            onPointerUp={(e) => {
              drop();
              e.currentTarget.blur(); // 단축키가 바로 다시 먹게
            }}
            onKeyUp={drop}
            onBlur={drop}
            className={`h-20 w-6 cursor-pointer touch-none ${on ? "accent-sky-500" : "accent-neutral-400"}`}
            style={{ writingMode: "vertical-lr", direction: "rtl" }}
          />
        </>
      )}
      <button
        type="button"
        tabIndex={tabIndex}
        aria-label={`${label} 크기로 찍기`}
        aria-pressed={on}
        title={`${size}`}
        onClick={onPick}
        className={`w-full rounded-md text-xs ${off ? "h-9" : "h-7"} ${on ? "bg-sky-500 font-semibold text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"}`}
      >
        {label}
      </button>
    </div>
  );
}

/** 소 · 중 · 대를 나란히. 막대를 끄면 이름만 남아요 */
function SizeBar({ value, tabIndex, onChange }: { value: StampStyle; tabIndex: number; onChange: (s: StampStyle) => void }) {
  const off = !!value.noBar;
  return (
    <div className={`flex shrink-0 flex-col justify-center gap-1 border-l border-neutral-200 pl-2 ${off ? "max-sm:flex-row max-sm:items-center max-sm:justify-between max-sm:border-l-0 max-sm:border-t max-sm:pl-0 max-sm:pt-1.5" : ""}`} role="group" aria-label="도장 크기">
      <div className="flex gap-1">
        {SIZE_NAMES.map((label, i) => (
          <SizeLine
            key={label}
            label={label}
            size={value.sizes[i]}
            on={value.slot === i}
            off={off}
            tabIndex={tabIndex}
            onPick={() => onChange({ ...value, slot: i })}
            onSet={(n) => onChange({ ...value, slot: i, sizes: value.sizes.map((s, k) => (k === i ? n : s)) as StampStyle["sizes"] })}
          />
        ))}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={!off}
        aria-label="크기 막대 보기"
        tabIndex={tabIndex}
        onClick={() => onChange({ ...value, noBar: !off })}
        className="h-6 whitespace-nowrap rounded-md px-1 text-[11px] text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
      >
        {off ? "크기 조절 켜기" : "크기 조절 끄기"}
      </button>
    </div>
  );
}

export function StampBar({ value, tabIndex, onChange }: { value: StampStyle; tabIndex: number; onChange: (s: StampStyle) => void }) {
  const own = value.name === "st-own";
  const tile = (on: boolean) => `flex h-11 w-11 items-center justify-center rounded-lg p-1 max-sm:h-10 max-sm:w-10 ${on ? "bg-sky-50 ring-2 ring-sky-500" : "hover:bg-neutral-100"}`;
  const row = (rubber: boolean) => (
    <div className="flex flex-wrap items-center gap-0.5" role="group" aria-label={rubber ? "결재 도장" : "반응 도장"}>
      {STAMPS.filter((s) => !!s.rubber === rubber).map((s) => (
        <button key={s.name} type="button" tabIndex={tabIndex} aria-label={`${s.label} 도장`} title={s.label} aria-pressed={value.name === s.name} onClick={() => onChange({ ...value, name: s.name })} className={tile(value.name === s.name)}>
          <span className="block h-full w-full">
            <StickerArt name={s.name} text={value.text.trim() || "내 글"} color={s.name === "st-own" ? value.color : undefined} />
          </span>
        </button>
      ))}
    </div>
  );
  return (
    // 📱 폰에서 크기 조절을 끄면 소 · 중 · 대가 아래 한 줄로
    <div className={`flex max-w-full items-stretch gap-2 ${value.noBar ? "max-sm:flex-col" : ""}`}>
      <div className="flex min-w-0 flex-col justify-center gap-1.5">
        {row(true)}
        {own && (
          // ✍️ 내 도장: 이름 · 회사 · 아무 말이나
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              value={value.text}
              tabIndex={tabIndex}
              maxLength={TEXT_MAX}
              placeholder={`글자 ${TEXT_MAX}자까지`}
              aria-label="내 도장 글자"
              onChange={(e) => onChange({ ...value, text: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && e.currentTarget.blur()}
              className="h-8 w-28 rounded-lg bg-neutral-100 px-2.5 text-sm outline-none focus:ring-1 focus:ring-sky-500 max-sm:text-base"
            />
            <div className="flex gap-1" role="group" aria-label="내 도장 색">
              {INK_COLORS.map(([c, label]) => (
                <button
                  key={c}
                  type="button"
                  tabIndex={tabIndex}
                  aria-label={`도장 색 ${label}`}
                  aria-pressed={value.color === c}
                  onClick={() => onChange({ ...value, color: c })}
                  className={`h-6 w-6 rounded-full ${value.color === c ? "ring-2 ring-neutral-900 ring-offset-1" : "ring-1 ring-black/10"}`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
        )}
        {row(false)}
      </div>
      <SizeBar value={value} tabIndex={tabIndex} onChange={onChange} />
    </div>
  );
}

export function StampLayer({
  style,
  scale,
  toBoard,
  onStamp,
}: {
  style: StampStyle;
  scale: number;
  toBoard: (e: React.PointerEvent) => readonly [number, number];
  onStamp: (x: number, y: number) => void;
}) {
  const [at, setAt] = useState<readonly [number, number] | null>(null); // 마우스 자리 (보드 칸)
  const ready = canStamp(style);
  const s = stampSize(style) * scale;
  return (
    <div
      className={`absolute inset-0 touch-none ${at && ready ? "cursor-none" : "cursor-pointer"}`}
      style={{ zIndex: 100000 }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        e.preventDefault();
        const [x, y] = toBoard(e);
        onStamp(x, y);
      }}
      onPointerMove={(e) => e.pointerType === "mouse" && setAt(toBoard(e))}
      onPointerLeave={() => setAt(null)}
      aria-label="누른 자리에 도장 찍기"
    >
      {at && ready && (
        <div className="pointer-events-none absolute opacity-60" style={{ left: at[0] * scale - s / 2, top: at[1] * scale - s / 2, width: s, height: s }}>
          <StickerArt name={style.name} text={style.text.trim()} color={style.name === "st-own" ? style.color : undefined} />
        </div>
      )}
    </div>
  );
}
