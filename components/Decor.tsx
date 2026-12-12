"use client";

// ✍️ 꾸미기 (slices S25b ① · decisions D28 · D39)
// - DecorButton: 보드 위 막대의 [＋ 꾸미기] → [글] 탭: 포스트잇 6색 · 글상자 ([스티커]는 ②에서)
// - TextBar: 글을 고르면 보드 위 막대 자리에 뜨는 글 막대 — 글꼴 · 두께 · 크기 · 색 · 정렬 · 포스트잇 색

import { useEffect, useRef, useState } from "react";
import {
  FONTS,
  FONT_GROUPS,
  NOTE_COLORS,
  SIZE_MAX,
  SIZE_MIN,
  SIZE_PRESETS,
  TEXT_COLORS,
  fontOf,
  nearestWeight,
} from "@/lib/fonts";
import type { FontId, TextItem, TextStyle } from "@/lib/types";

export function DecorButton({ onAdd }: { onAdd: (bg: string | null, list?: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (e.target instanceof Node && boxRef.current?.contains(e.target) && !(e instanceof KeyboardEvent)) return;
      setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  const add = (bg: string | null, list?: boolean) => {
    setOpen(false);
    onAdd(bg, list);
  };

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex h-9 items-center gap-1 rounded-full bg-neutral-900 px-3 text-sm font-medium text-white hover:bg-neutral-700"
      >
        ＋ 꾸미기
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="꾸미기"
          className="absolute left-0 top-11 z-40 flex w-64 flex-col gap-3 rounded-2xl bg-white p-3 shadow-lg ring-1 ring-neutral-200"
        >
          <div className="flex gap-1 text-sm" role="tablist">
            <span role="tab" aria-selected className="rounded-full bg-neutral-900 px-3 py-1 text-white">
              글
            </span>
            <span role="tab" aria-selected={false} aria-disabled className="rounded-full px-3 py-1 text-neutral-400" title="곧 생겨요">
              스티커 · 테이프 (곧)
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            <p className="text-xs text-neutral-500">포스트잇</p>
            <div className="grid grid-cols-6 gap-1.5">
              {NOTE_COLORS.map(([c, name]) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => add(c)}
                  aria-label={`${name} 포스트잇 넣기`}
                  title={name}
                  className="aspect-square rounded-md shadow-sm ring-1 ring-black/5 hover:scale-110 focus-visible:outline-2 focus-visible:outline-neutral-900"
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => add(NOTE_COLORS[0][0], true)}
            className="flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm text-neutral-800 shadow-sm ring-1 ring-black/5 hover:brightness-95"
            style={{ background: NOTE_COLORS[0][0] }}
          >
            ☑ 투두 떡메모지
          </button>
          <button
            type="button"
            onClick={() => add(null)}
            className="flex h-10 items-center justify-center rounded-lg border border-dashed border-neutral-300 text-sm text-neutral-700 hover:bg-neutral-50"
          >
            <span className="font-semibold">T</span>&nbsp;글상자 넣기
          </button>
        </div>
      )}
    </div>
  );
}

const sel =
  "h-8 rounded-lg border border-neutral-200 bg-white px-2 text-sm text-neutral-800 focus-visible:outline-2 focus-visible:outline-neutral-900";
const iconBtn = (on: boolean) =>
  `flex h-8 w-8 items-center justify-center rounded-lg text-sm ${on ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"}`;

function AlignIcon({ align }: { align: TextStyle["align"] }) {
  const x = (w: number) => (align === "left" ? 2 : align === "right" ? 18 - w : 10 - w / 2);
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden className="h-4 w-4">
      {[14, 9, 12].map((w, i) => (
        <rect key={i} x={x(w)} y={4 + i * 5} width={w} height="2" rx="1" fill="currentColor" />
      ))}
    </svg>
  );
}

export function TextBar({
  item,
  onStyle,
  onBg,
}: {
  item: TextItem;
  onStyle: (patch: Partial<TextStyle>) => void;
  onBg: (bg: string | null) => void;
}) {
  const font = fontOf(item.font);
  const [sizeText, setSizeText] = useState(String(item.size));
  const [lastSize, setLastSize] = useState(item.size);
  if (lastSize !== item.size) {
    // 다른 글을 고르거나 A−/A+를 누르면 숫자 칸도 따라가요
    setLastSize(item.size);
    setSizeText(String(item.size));
  }
  const setSize = (n: number) => onStyle({ size: Math.min(Math.max(Math.round(n), SIZE_MIN), SIZE_MAX) });
  const preset = SIZE_PRESETS.find(([n]) => n === item.size);

  return (
    <div role="toolbar" aria-label="글 막대" className="flex min-w-0 flex-wrap items-center gap-1.5">
      <select
        aria-label="글꼴"
        value={item.font}
        onChange={(e) => {
          const id = e.target.value as FontId;
          onStyle({ font: id, weight: nearestWeight(id, item.weight) });
        }}
        className={sel}
      >
        {FONT_GROUPS.map((g) => (
          <optgroup key={g} label={g}>
            {FONTS.filter((f) => f.group === g).map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <select
        aria-label="두께"
        value={item.weight}
        onChange={(e) => onStyle({ weight: Number(e.target.value) })}
        disabled={font.weights.length === 1}
        className={`${sel} disabled:text-neutral-400`}
      >
        {font.weights.map(([w, label]) => (
          <option key={w} value={w}>
            {label}
          </option>
        ))}
      </select>

      <div className="flex items-center rounded-lg border border-neutral-200">
        <button type="button" aria-label="글씨 작게" onClick={() => setSize(item.size - (item.size > 40 ? 4 : 2))} className="h-8 w-7 text-sm text-neutral-700 hover:bg-neutral-100">
          A−
        </button>
        <input
          aria-label="글씨 크기"
          inputMode="numeric"
          value={sizeText}
          onChange={(e) => setSizeText(e.target.value.replace(/\D/g, "").slice(0, 3))}
          onBlur={() => (sizeText ? setSize(Number(sizeText)) : setSizeText(String(item.size)))}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          className="h-8 w-10 border-x border-neutral-200 text-center text-sm outline-none focus-visible:bg-neutral-50"
        />
        <button type="button" aria-label="글씨 크게" onClick={() => setSize(item.size + (item.size >= 40 ? 4 : 2))} className="h-8 w-7 text-sm text-neutral-700 hover:bg-neutral-100">
          A+
        </button>
      </div>
      <select aria-label="크기 바로 고르기" value={preset ? preset[0] : ""} onChange={(e) => setSize(Number(e.target.value))} className={sel}>
        {!preset && <option value="">크기</option>}
        {SIZE_PRESETS.map(([n, label]) => (
          <option key={n} value={n}>
            {label}
          </option>
        ))}
      </select>

      <div className="flex items-center gap-1" role="group" aria-label="글자 색">
        {TEXT_COLORS.map(([c, name]) => (
          <button
            key={c}
            type="button"
            aria-label={`글자 ${name}`}
            aria-pressed={item.color === c}
            onClick={() => onStyle({ color: c })}
            className={`h-6 w-6 rounded-full ring-offset-1 ${item.color === c ? "ring-2 ring-neutral-900" : "ring-1 ring-black/10"}`}
            style={{ background: c }}
          />
        ))}
      </div>

      <div className="flex items-center" role="group" aria-label="정렬">
        {(
          [
            ["left", "왼쪽 정렬"],
            ["center", "가운데 정렬"],
            ["right", "오른쪽 정렬"],
          ] as const
        ).map(([a, label]) => (
          <button key={a} type="button" aria-label={label} aria-pressed={item.align === a} onClick={() => onStyle({ align: a })} className={iconBtn(item.align === a)}>
            <AlignIcon align={a} />
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1" role="group" aria-label="배경">
        <button
          type="button"
          aria-label="배경 없음 (글상자)"
          aria-pressed={item.bg === null}
          title="배경 없음"
          onClick={() => onBg(null)}
          className={`relative h-6 w-6 overflow-hidden rounded-md bg-white ${item.bg === null ? "ring-2 ring-neutral-900" : "ring-1 ring-black/10"}`}
        >
          <span className="absolute left-1/2 top-[-2px] h-[30px] w-px origin-center rotate-45 bg-red-400" aria-hidden />
        </button>
        {NOTE_COLORS.map(([c, name]) => (
          <button
            key={c}
            type="button"
            aria-label={`포스트잇 ${name}`}
            aria-pressed={item.bg === c}
            onClick={() => onBg(c)}
            className={`h-6 w-6 rounded-md ${item.bg === c ? "ring-2 ring-neutral-900" : "ring-1 ring-black/10"}`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}
