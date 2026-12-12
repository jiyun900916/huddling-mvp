"use client";

// ✍️ 꾸미기 (slices S25b ① · decisions D28 · D39)
// - DecorButton: 보드 위 막대의 [＋ 꾸미기] → [글] [스티커] [테이프] [최근] (② 2026-12-12)
// - LineBar: 화살표·🐷·밑줄 선 모양 (D40) · 펜 고르기는 도구 막대 ToolDock으로 옮김 (D41)
// - TextBar: 글을 고르면 보드 위 막대 자리에 뜨는 글 막대 — 글꼴 · 두께 · 크기 · 색 · 정렬 · 포스트잇 색

import { useEffect, useRef, useState } from "react";
import {
  FONTS,
  FONT_GROUPS,
  FONT_LANGS,
  TEXT_ROLES,
  SIZE_MAX,
  SIZE_MIN,
  SIZE_PRESETS,
  TEXT_COLORS,
  fontOf,
  nearestWeight,
} from "@/lib/fonts";
import type { DecorPreset, FontId, LineStyle, LinkItem, StickerItem, TextItem, TextRole, TextStyle } from "@/lib/types";
import {
  INK_COLORS,
  MARK_COLORS,
  STICKERS,
  STICKER_GROUPS,
  StickerArt,
  TAPE_COLORS,
  TAPE_PATTERNS,
  stickerOf,
  tapeStyle,
} from "./Stickers";

import NoteColors from "./NoteColors";

type Tab = "text" | "sticker" | "tape" | "recent";
const TABS: [Tab, string][] = [
  ["text", "글"],
  ["sticker", "스티커"],
  ["tape", "테이프"],
  ["recent", "최근"],
];

const tile =
  "flex items-center justify-center rounded-lg hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-neutral-900";

/** 꾸미기 상자 칸 하나의 미리보기 (스티커 · 테이프 · 최근에 같이 써요) */
function PresetTile({ p, onAdd }: { p: DecorPreset; onAdd: (p: DecorPreset) => void }) {
  if (p.kind === "sticker") {
    const s = stickerOf(p.name);
    return (
      <button type="button" onClick={() => onAdd(p)} aria-label={`${s.label} 붙이기`} title={s.label} className={`${tile} h-11 p-1.5`}>
        <StickerArt name={p.name} />
      </button>
    );
  }
  if (p.kind === "tape") {
    const name = `${TAPE_COLORS.find(([c]) => c === p.color)?.[1] ?? ""} ${TAPE_PATTERNS.find(([x]) => x === p.pattern)?.[1] ?? ""} 테이프`;
    return (
      <button type="button" onClick={() => onAdd(p)} aria-label={`${name} 붙이기`} title={name} className={`${tile} h-11 px-1`}>
        <span className="block h-4 w-full" style={tapeStyle(p.pattern, p.color, 0.5, 16)} />
      </button>
    );
  }
  return null;
}

export function DecorButton({ onAdd, recent }: { onAdd: (p: DecorPreset) => void; recent: DecorPreset[] }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("text");
  const [lined, setLined] = useState(false); // 🗒️ 줄 메모지 (D72)
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (e.target instanceof Node && boxRef.current?.contains(e.target) && !(e instanceof KeyboardEvent)) return;
      if (e.target instanceof Element && e.target.closest("[data-color-maker]")) return; // 🎨 색 만들기 창 (D73)
      setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  const add = (p: DecorPreset) => {
    setOpen(false);
    onAdd(p);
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
          className="absolute left-0 top-11 z-40 flex w-[min(20rem,calc(100vw-2rem))] max-sm:-left-20 flex-col gap-3 rounded-2xl bg-white p-3 shadow-lg ring-1 ring-neutral-200"
        >
          <div className="flex gap-1 text-sm" role="tablist">
            {TABS.map(([t, label]) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`rounded-full px-3 py-1 ${tab === t ? "bg-neutral-900 text-white" : "text-neutral-600 hover:bg-neutral-100"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "text" && (
            <>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-neutral-500">포스트잇</p>
                  <PaperPick lined={lined} onLined={setLined} />
                </div>
                <div className="flex flex-wrap gap-1">
                  <NoteColors stack value={null} size="h-7 w-7" what={(n) => `${n} 포스트잇 넣기`} onPick={(c) => add({ kind: "text", bg: c, lined })} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => add({ kind: "text", bg: null })}
                className="flex h-10 items-center justify-center rounded-lg border border-dashed border-neutral-300 text-sm text-neutral-700 hover:bg-neutral-50"
              >
                <span className="font-semibold">T</span>&nbsp;글상자 넣기
              </button>
            </>
          )}

          {tab === "sticker" && (
            <div className="flex max-h-[min(22rem,60vh)] flex-col gap-2 overflow-y-auto">
              {STICKER_GROUPS.map((g) => (
                <div key={g} className="flex flex-col gap-1">
                  <p className="text-xs text-neutral-500">{g}</p>
                  <div className="grid grid-cols-6 gap-0.5">
                    {STICKERS.filter((s) => s.group === g).map((s) => (
                      <PresetTile key={s.name} p={{ kind: "sticker", name: s.name }} onAdd={add} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "tape" && (
            <div className="flex flex-col gap-2">
              {TAPE_PATTERNS.map(([pattern, label]) => (
                <div key={pattern} className="flex flex-col gap-1">
                  <p className="text-xs text-neutral-500">{label}</p>
                  <div className="grid grid-cols-5 gap-1">
                    {TAPE_COLORS.map(([color]) => (
                      <PresetTile key={color} p={{ kind: "tape", pattern, color }} onAdd={add} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "recent" &&
            (recent.length ? (
              <div className="grid grid-cols-6 gap-0.5">
                {recent.map((p, i) => (
                  <PresetTile key={i} p={p} onAdd={add} />
                ))}
              </div>
            ) : (
              <p className="py-4 text-center text-xs text-neutral-500">붙인 스티커·테이프가 여기 모여요</p>
            ))}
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

/** 🗒️ 종이 고르기 (D72): 일반 · 줄 메모지 */
export function PaperPick({ lined, onLined, tabIndex }: { lined: boolean; onLined: (on: boolean) => void; tabIndex?: number }) {
  return (
    <div className="flex items-center rounded-lg bg-neutral-100 p-0.5" role="group" aria-label="포스트잇 종이">
      {[false, true].map((v) => (
        <button
          key={String(v)}
          type="button"
          tabIndex={tabIndex}
          aria-pressed={lined === v}
          aria-label={v ? "줄 메모지" : "일반 메모지"}
          title={v ? "줄 메모지" : "일반 메모지"}
          onClick={() => onLined(v)}
          className={`flex h-7 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs ${lined === v ? "bg-white font-semibold text-neutral-900 shadow-sm" : "text-neutral-600"}`}
        >
          <svg viewBox="0 0 14 14" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
            <rect x="1.5" y="1.5" width="11" height="11" rx="1.5" />
            {v && <path d="M4 5h6M4 7.5h6M4 10h6" />}
          </svg>
          {v ? "줄" : "일반"}
        </button>
      ))}
    </div>
  );
}

export function TextBar({
  item,
  onBoxes,
  onLined,
  onStyle,
  onBg,
  onRole,
  ownDrawer,
  onScope,
}: {
  item: TextItem;
  onBoxes: () => void; // ☑ 지금 줄에 체크박스 넣기·빼기 (D72)
  onLined: (on: boolean) => void; // 🗒️ 일반 · 줄 메모지 (D72)
  onStyle: (patch: Partial<TextStyle>) => void;
  onBg: (bg: string | null) => void;
  onRole: (role: TextRole | null) => void; // 🅰️ 글 역할 (D48)
  ownDrawer: boolean; // 역할 스타일을 이 드로어만 따로 쓰는 중
  onScope: (drawer: boolean) => void;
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
      <button
        type="button"
        onClick={onBoxes}
        title="지금 줄에 체크박스 넣기 · 빼기 (줄 맨 앞에 [] 를 써도 돼요)"
        className="h-8 whitespace-nowrap rounded-lg border border-neutral-200 px-2 text-sm text-neutral-800 hover:bg-neutral-100"
      >
        ☑ 체크박스
      </button>
      {item.bg !== null && <PaperPick lined={!!item.lined} onLined={onLined} />}
      {/* 🅰️ 역할: 고르면 그 역할 스타일로. 역할 글의 글꼴·두께·크기·색을 바꾸면 같은 역할 글이 모두 바뀌어요 (D48) */}
      <select
        aria-label="글 역할"
        title="역할을 고르면 그 스타일로 보여요. 역할 글을 고치면 같은 역할 글이 모두 바뀌어요"
        value={item.role ?? ""}
        onChange={(e) => onRole((e.target.value || null) as TextRole | null)}
        className={`${sel} ${item.role ? "border-sky-400 bg-sky-50 font-medium text-sky-800" : ""}`}
      >
        <option value="">역할 없음</option>
        {TEXT_ROLES.map(([r, label, hint]) => (
          <option key={r} value={r}>
            {label} — {hint}
          </option>
        ))}
      </select>
      {item.role && (
        <button
          type="button"
          onClick={() => onScope(!ownDrawer)}
          title={ownDrawer ? "이 프로젝트만 따로 쓰는 중 · 누르면 모든 프로젝트 공통으로 돌아가요" : "모든 프로젝트 공통 · 누르면 이 프로젝트만 따로 정해요"}
          className={`h-8 rounded-lg border px-2 text-xs ${ownDrawer ? "border-amber-300 bg-amber-50 text-amber-800" : "border-neutral-200 text-neutral-600 hover:bg-neutral-100"}`}
        >
          {ownDrawer ? "📁 이 프로젝트만" : "🌐 공통"}
        </button>
      )}
      <select
        aria-label="글꼴"
        value={item.font}
        onChange={(e) => {
          const id = e.target.value as FontId;
          onStyle({ font: id, weight: nearestWeight(id, item.weight) });
        }}
        className={sel}
      >
        {FONT_LANGS.flatMap((l) =>
          FONT_GROUPS.map((g) => (
            <optgroup key={`${l}-${g}`} label={`${l} · ${g}`}>
              {FONTS.filter((f) => f.group === g && (f.lang ?? "한글") === l).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </optgroup>
          )),
        )}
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

      <div className="flex min-w-0 flex-wrap items-center gap-1" role="group" aria-label="배경">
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
        <NoteColors value={item.bg} size="h-6 w-6" what={(n) => `포스트잇 ${n}`} onPick={onBg} />
      </div>
    </div>
  );
}

function ColorDots({ colors, value, onPick, label }: { colors: [string, string][]; value: string; onPick: (c: string) => void; label: string }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      {colors.map(([c, name]) => (
        <button
          key={c}
          type="button"
          aria-label={`${label} ${name}`}
          aria-pressed={value === c}
          onClick={() => onPick(c)}
          className={`h-6 w-6 rounded-full ring-offset-1 ${value === c ? "ring-2 ring-neutral-900" : "ring-1 ring-black/10"}`}
          style={{ background: c }}
        />
      ))}
    </div>
  );
}

const seg = (on: boolean) =>
  `h-8 rounded-lg px-2.5 text-sm ${on ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"}`;

/** 화살표 · 🐷 · 밑줄을 고르면 뜨는 선 막대 (D40): 선 모양 · 색 */
export type LinkPatch = { shape?: LinkItem["shape"]; ends?: LinkItem["ends"]; dash?: boolean; color?: string };

/** 🔗 연결선 막대 (D43): 곡선·직선 · 화살표 · 점선 · 색 · 글 · 지우기 */
export function LinkBar({ item, onChange, onLabel, onDelete }: { item: LinkItem; onChange: (patch: LinkPatch) => void; onLabel: () => void; onDelete: () => void }) {
  const shape = item.shape ?? "curve";
  const ends = item.ends ?? "end";
  return (
    <div role="toolbar" aria-label="연결선 막대" className="flex min-w-0 flex-wrap items-center gap-1.5">
      <div className="flex items-center rounded-lg border border-neutral-200 p-0.5" role="group" aria-label="선 모양">
        {(
          [
            ["curve", "곡선"],
            ["straight", "직선"],
          ] as const
        ).map(([v, label]) => (
          <button key={v} type="button" aria-pressed={shape === v} onClick={() => onChange({ shape: v })} className={seg(shape === v)}>
            {label}
          </button>
        ))}
      </div>
      <div className="flex items-center rounded-lg border border-neutral-200 p-0.5" role="group" aria-label="화살표">
        {(
          [
            ["none", "—", "화살표 없음"],
            ["end", "→", "한쪽 화살표"],
            ["both", "↔", "양쪽 화살표"],
          ] as const
        ).map(([v, label, name]) => (
          <button key={v} type="button" aria-label={name} title={name} aria-pressed={ends === v} onClick={() => onChange({ ends: v })} className={seg(ends === v)}>
            {label}
          </button>
        ))}
      </div>
      <button type="button" aria-pressed={!!item.dash} onClick={() => onChange({ dash: !item.dash })} className={`rounded-lg border border-neutral-200 ${seg(!!item.dash)}`}>
        점선
      </button>
      <ColorDots colors={INK_COLORS} value={item.color ?? INK_COLORS[0][0]} onPick={(color) => onChange({ color })} label="선 색" />
      <button type="button" onClick={onLabel} className="rounded-lg border border-neutral-200 px-2 py-1 text-xs hover:bg-neutral-100">
        ✍️ 글
      </button>
      <button type="button" onClick={onDelete} aria-label="연결선 지우기" className="rounded-lg border border-neutral-200 px-2 py-1 text-xs hover:bg-red-50">
        🗑️
      </button>
    </div>
  );
}

export function LineBar({ item, onChange }: { item: StickerItem; onChange: (patch: { line?: LineStyle; color?: string }) => void }) {
  const mark = item.name === "mark";
  const line = item.line ?? "pen";
  const colors = mark ? MARK_COLORS : INK_COLORS;
  const styles: [LineStyle, string][] = [
    ["pen", mark ? "형광펜" : "펜"],
    ["pencil", "색연필"],
    ["marker", "보드마카"],
  ];
  return (
    <div role="toolbar" aria-label={`${stickerOf(item.name).label} 선 막대`} className="flex min-w-0 flex-wrap items-center gap-1.5">
      <div className="flex items-center rounded-lg border border-neutral-200 p-0.5" role="group" aria-label="선 모양">
        {styles.map(([l, label]) => (
          <button key={l} type="button" aria-pressed={line === l} onClick={() => onChange({ line: l })} className={seg(line === l)}>
            {label}
          </button>
        ))}
      </div>
      <ColorDots colors={colors} value={item.color ?? colors[0][0]} onPick={(color) => onChange({ color })} label="선 색" />
    </div>
  );
}
