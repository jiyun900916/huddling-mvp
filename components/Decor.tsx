"use client";

// ✍️ 꾸미기 (slices S25b ① · decisions D28 · D39)
// - DecorPanel: 도구 막대의 [스티커] → [스티커] [테이프] [최근] (D39 ② · D74)
// - LineBar: 화살표·🐷·밑줄 선 모양 (D40) · 펜 고르기는 도구 막대 ToolDock으로 옮김 (D41)
// - TextBar: 글을 누르면 글 바로 위에 뜨는 막대 — 색 · 글꼴 · 크기 · 굵게 · 취소선 · 체크박스 · 정렬 · 배경 · 역할 (D77)

import { LINK_BLUE, hasLinks, linkLook } from "@/lib/textLinks";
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
import { getTextSizes, setTextSizes } from "@/lib/store";
import type { CurveKind, DecorPreset, FontId, Kit, LineStyle, LinkItem, StickerItem, TextItem, TextRole, TextStyle } from "@/lib/types";
import CloseX from "./CloseX";
import Icon from "./Icon";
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

import type { ListAct } from "@/lib/noteText";
import { isMine, useMyThings, type MyId } from "@/lib/myThings";
import { CURVES } from "./CurveText";
import { AddMine, KitTab, MineTab, SavedStickers } from "./Kits";
import NoteColors from "./NoteColors";
import { readableOn } from "@/lib/color";

type Tab = "sticker" | "mine" | "kit" | "tape" | "recent";
const TABS: [Tab, string][] = [
  ["sticker", "스티커"],
  ["mine", "내 것"],
  ["kit", "묶음"],
  ["tape", "테이프"],
  ["recent", "최근"],
];

const tile =
  "flex items-center justify-center rounded-lg hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-neutral-900";

const isBig = (g: string) => g !== "회의용" && g !== "일상용"; // 글씨가 든 큰 스티커 (D101)

/** 꾸미기 상자 칸 하나의 미리보기 (스티커 · 테이프 · 최근에 같이 써요) */
function PresetTile({ p, onAdd, wide }: { p: DecorPreset; onAdd: (p: DecorPreset) => void; wide?: boolean }) {
  if (p.kind === "sticker") {
    const s = stickerOf(p.name);
    return (
      <button type="button" onClick={() => onAdd(p)} aria-label={`${s.label} 붙이기`} title={s.label} className={`${tile} ${wide ? "h-20 p-1" : "h-11 p-1.5"}`}>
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

/** 🏷️ 스티커 상자 (D74): 도구 막대 [스티커]를 누르면 떠요 */
export function DecorPanel({ onAdd: add, onKit, onFont, onClose, recent: used, start }: { onClose: () => void; onAdd: (p: DecorPreset) => void; onKit: (k: Kit) => void; onFont: (id: MyId) => void; recent: DecorPreset[]; start?: Tab }) {
  const [tab, setTab] = useState<Tab>(start ?? "sticker");
  const things = useMyThings();
  const recent = used.filter((p) => p.kind !== "sticker" || !isMine(p.name) || things.some((t) => t.id === p.name && !t.gone)); // 뺀 스티커는 안 보여요
  return (
        <div
          data-dock-panel
          role="dialog"
          aria-label="스티커 · 묶음 · 테이프"
          className="flex w-[min(21rem,calc(100vw-1.5rem))] flex-col gap-3 rounded-2xl bg-white p-3 shadow-lg ring-1 ring-neutral-200"
        >
          <div className="flex gap-1 text-sm" role="tablist">
            {TABS.map(([t, label]) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`whitespace-nowrap rounded-full px-2.5 py-1 ${tab === t ? "bg-ink text-white" : "text-neutral-600 hover:bg-neutral-100"}`}
              >
                {label}
              </button>
            ))}
            <CloseX onClose={onClose} className="ml-auto" />
          </div>

          {tab === "sticker" && (
            <div className="flex max-h-[min(20rem,45vh)] max-sm:max-h-[min(20rem,38dvh)] flex-col gap-2 overflow-y-auto">
              <SavedStickers onKit={onKit} />
              {STICKER_GROUPS.map((g) => (
                <div key={g} className="flex flex-col gap-1">
                  <p className="text-xs text-neutral-500">
                    {g}
                    {g === "회사 생활" && <span className="text-neutral-500"> · 붙이고 글씨를 누르면 고쳐요</span>}
                  </p>
                  <div className={`grid ${isBig(g) ? "grid-cols-3 gap-1" : "grid-cols-6 gap-0.5"}`}>
                    {STICKERS.filter((s) => s.group === g).map((s) => (
                      <PresetTile key={s.name} p={{ kind: "sticker", name: s.name }} onAdd={add} wide={isBig(g)} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === "mine" && <MineTab onSticker={(name) => add({ kind: "sticker", name })} onFont={onFont} />}
          {tab === "kit" && <KitTab onKit={onKit} />}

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
  );
}

const sel =
  "h-8 rounded-lg border border-neutral-200 bg-white px-2 text-sm text-neutral-800 focus-visible:outline-2 focus-visible:outline-neutral-900";
const iconBtn = (on: boolean) =>
  `flex h-8 w-8 items-center justify-center rounded-lg text-sm ${on ? "bg-ink text-white" : "text-neutral-700 hover:bg-neutral-100"}`;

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

/** ☑ 목록 · 들여쓰기 단추 (D96): [하는 일, 이름, 마우스를 올리면] */
export const LIST_ACTS: [ListAct, string, string][] = [
  ["box", "체크박스", "체크박스 (줄 맨 앞에서 ㅁ + 스페이스 · 어디서든 /ㅁ)"],
  ["dot", "글머리 점", "글머리 점 (줄 맨 앞에서 - + 스페이스)"],
  ["num", "번호 목록", "번호 목록 (줄 맨 앞에서 1. + 스페이스)"],
  ["out", "내어쓰기", "내어쓰기 (Shift + Tab)"],
  ["in", "들여쓰기", "들여쓰기 (Tab)"],
];
const LIST_DRAW: Record<ListAct, string> = {
  box: "M6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11A2.5 2.5 0 0 1 6.5 4zM8 12l3 3 5-6",
  dot: "M10 6h10M10 12h10M10 18h10M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  num: "M11 6h9M11 12h9M11 18h9M4 4.5l1.5-.7V8.5M3.8 15.8c.4-1 2.5-1 2.5.4 0 1-2.5 2-2.5 3.3h2.7",
  in: "M4 5h16M12 10h8M12 14h8M4 19h16M4 9l3.5 3L4 15",
  out: "M4 5h16M12 10h8M12 14h8M4 19h16M7.5 9L4 12l3.5 3",
};
export function ListIcon({ act }: { act: ListAct }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={act === "dot" ? 2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={LIST_DRAW[act]} />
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

type Pop = "color" | "font" | "size" | "align" | "curve" | "bg" | "role" | "link";
const POP_W: Record<Pop, number> = { color: 284, font: 224, size: 176, align: 190, curve: 168, bg: 284, role: 232, link: 284 };

/** ✍️ 글 막대 (D39 · D77): 글을 누르면 글 바로 위에 떠요. 자리는 Board의 FloatBar가 잡아요 */
export function TextBar({
  item,
  onList,
  onLined,
  onStyle,
  onStrike,
  onCurve,
  onBg,
  onRole,
  ownDrawer,
  onScope,
  onLinkLook,
}: {
  onLinkLook: (patch: Pick<TextItem, "linkColor" | "linkLine">) => void; // 🔗 링크 글자 색 · 밑줄
  item: TextItem;
  onList: (act: ListAct) => void; // ☑ · • · 1. · 들여쓰기 (D72 · D96)
  onLined: (on: boolean) => void; // 🗒️ 일반 · 줄 메모지 (D72)
  onStyle: (patch: Partial<TextStyle>) => void;
  onStrike: (on: boolean) => void;
  onCurve: (kind: CurveKind | null) => void; // 〰️ 휘기 (D78). null = 곧게
  onBg: (bg: string | null) => void;
  onRole: (role: TextRole | null) => void; // 🅰️ 글 역할 (D48)
  ownDrawer: boolean; // 역할 스타일을 이 드로어만 따로 쓰는 중
  onScope: (drawer: boolean) => void;
}) {
  const font = fontOf(item.font);
  const myFonts = useMyThings().filter((t) => t.kind === "font" && (!t.gone || t.id === item.font)); // 쓰는 중인 글꼴은 빼도 보여요
  const [pop, setPop] = useState<{ id: Pop; left: number; up: boolean } | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [sizes, setSizes] = useState<number[]>(() => SIZE_PRESETS.map(([n]) => n));
  useEffect(() => {
    getTextSizes()
      .then((s) => s && setSizes(s))
      .catch(() => {});
  }, []);
  const curves: [CurveKind | null, string, string][] = [[null, "곧게", "M3 12h18"], ...CURVES];
  if (item.curve?.kind === "draw") curves.push(["draw", "그은 선", "M3 16c5 2 5-9 10-7s3 6 8 1"]);
  const clamp = (n: number) => Math.min(Math.max(Math.round(n), SIZE_MIN), SIZE_MAX);
  const named = sizes.indexOf(item.size);
  const bold = nearestWeight(item.font, item.weight) >= 600;
  const canBold = font.weights.some(([w]) => w >= 600) && font.weights.some(([w]) => w < 600);

  // 막대 밖을 누르면 펼친 칸을 닫아요
  useEffect(() => {
    if (!pop) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (barRef.current?.contains(t) || t?.closest?.("[data-color-maker]")) return;
      setPop(null);
    };
    window.addEventListener("pointerdown", down, true);
    return () => window.removeEventListener("pointerdown", down, true);
  }, [pop]);

  const toggle = (id: Pop) => (e: React.MouseEvent<HTMLButtonElement>) => {
    const bar = barRef.current!;
    const r = bar.getBoundingClientRect();
    // 위에 자리가 있으면 위로 펼쳐요 (아래로 펼치면 쓰던 글을 가려요)
    const left = Math.max(0, Math.min(e.currentTarget.offsetLeft, bar.offsetWidth - POP_W[id]));
    setPop(pop?.id === id ? null : { id, left, up: r.top > 290 });
  };
  const btn = (on: boolean) =>
    `flex h-8 shrink-0 items-center justify-center gap-1 rounded-lg px-1.5 text-sm ${on ? "bg-ink text-white" : "text-neutral-800 hover:bg-neutral-100"}`;
  const opener = (id: Pop, label: string, face: React.ReactNode, cls = "") => (
    <button type="button" aria-label={label} title={label} aria-haspopup="true" aria-expanded={pop?.id === id} onClick={toggle(id)} className={`${btn(false)} ${pop?.id === id ? "bg-neutral-100" : ""} ${cls}`}>
      {face}
      <span className="text-[9px] text-neutral-500" aria-hidden>
        ▾
      </span>
    </button>
  );
  const line = <span className="mx-0.5 h-5 w-px shrink-0 bg-neutral-200" aria-hidden />;

  return (
    <div
      ref={barRef}
      role="toolbar"
      aria-label="글 막대"
      onKeyDown={(e) => {
        if (e.key === "Escape" && pop) {
          e.stopPropagation();
          setPop(null);
        }
      }}
      className="relative flex flex-wrap items-center gap-0.5 rounded-xl bg-white p-1 shadow-lg ring-1 ring-neutral-200"
    >
      {opener(
        "color",
        "글자 색",
        <span className="flex h-6 w-5 flex-col items-center justify-center" aria-hidden>
          <span className="font-serif text-base leading-[1.1]">T</span>
          <span className="h-1 w-full rounded-full ring-1 ring-black/15" style={{ background: item.color }} />
        </span>,
      )}
      {opener("font", "글꼴 · 두께", <span className="max-w-24 truncate">{font.label}</span>)}
      {opener("size", "글자 크기", <span className="whitespace-nowrap tabular-nums">{named >= 0 ? SIZE_PRESETS[named][1] : item.size}</span>)}
      {line}
      <button
        type="button"
        aria-label="굵게"
        title={canBold ? "굵게" : "이 글꼴은 두께가 하나예요"}
        aria-pressed={bold}
        disabled={!canBold}
        onClick={() => {
          setPop(null);
          onStyle({ weight: nearestWeight(item.font, bold ? 400 : 700) });
        }}
        className={`${btn(bold)} w-8 font-bold disabled:opacity-30`}
      >
        B
      </button>
      <button type="button" aria-label="취소선" title="취소선" aria-pressed={!!item.strike} onClick={() => onStrike(!item.strike)} className={`${btn(!!item.strike)} w-8 line-through`}>
        S
      </button>
      {line}
      {LIST_ACTS.slice(0, 3).map(([act, label, hint]) => (
        <button key={act} type="button" aria-label={label} title={hint} disabled={!!item.curve} onClick={() => onList(act)} className={`${btn(false)} w-8 disabled:opacity-30`}>
          <ListIcon act={act} />
        </button>
      ))}
      {opener("align", "정렬 · 들여쓰기", <AlignIcon align={item.align} />)}
      {opener(
        "curve",
        "휘는 글자",
        <svg viewBox="0 0 24 24" className={`h-5 w-5 ${item.curve ? "text-sky-600" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M8.5 5h7M12 5v7M3 19c4-5 14-5 18 0" />
        </svg>,
      )}
      {line}
      {opener(
        "bg",
        "배경",
        <span
          className="flex h-5 w-5 items-center justify-center rounded border border-neutral-500 font-serif text-xs leading-none"
          style={item.bg && item.bg !== "none" ? { background: item.bg, color: readableOn(item.bg, "#171717") } : undefined}
          aria-hidden
        >
          T
        </span>,
      )}
      {hasLinks(item) &&
        opener(
          "link",
          "링크 모양 · 색 · 밑줄",
          <span className="flex h-6 w-5 flex-col items-center justify-center text-sm" aria-hidden>
            <span className="leading-[1.1]" style={linkLook(item)}>
              ab
            </span>
          </span>,
        )}
      {opener(
        "role",
        "글 역할",
        <span className={`whitespace-nowrap ${item.role ? "font-medium text-sky-700" : ""}`}>{TEXT_ROLES.find(([r]) => r === item.role)?.[1] ?? "역할"}</span>,
      )}

      {pop && (
        <div
          data-text-pop
          className={`absolute z-10 flex flex-col gap-2 rounded-xl bg-white p-2 text-sm shadow-lg ring-1 ring-neutral-200 ${pop.up ? "bottom-full mb-1.5" : "top-full mt-1.5"}`}
          style={{ left: pop.left, width: POP_W[pop.id] }}
        >
          {pop.id === "color" && (
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="글자 색">
              <NoteColors ink grid size="h-6 w-6" base={TEXT_COLORS} value={item.color} what={(n) => `글자 ${n}`} onPick={(color) => onStyle({ color })} />
            </div>
          )}

          {pop.id === "link" && (
            <>
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="링크 글자 색">
                <button
                  type="button"
                  aria-pressed={item.linkColor === null}
                  title="글 색 그대로"
                  onClick={() => onLinkLook({ linkColor: null })}
                  className={`h-6 rounded-md px-1.5 text-xs ring-1 pointer-coarse:h-11 ${item.linkColor === null ? "bg-ink text-white ring-ink" : "text-neutral-700 ring-neutral-200 hover:bg-neutral-100"}`}
                >
                  글 색 그대로
                </button>
                <NoteColors ink grid size="h-6 w-6" base={[[LINK_BLUE, "링크 파랑"], ...TEXT_COLORS.filter(([c]) => c !== LINK_BLUE)]} value={item.linkColor === null ? "" : (item.linkColor ?? LINK_BLUE)} what={(n) => `링크 ${n}`} onPick={(c) => onLinkLook({ linkColor: c })} />
              </div>
              <button
                type="button"
                aria-pressed={item.linkLine !== false}
                onClick={() => onLinkLook({ linkLine: item.linkLine === false ? undefined : false })}
                className={`flex h-8 items-center justify-between rounded-lg px-2 text-sm pointer-coarse:h-11 ${item.linkLine !== false ? "bg-neutral-100 text-neutral-900" : "text-neutral-600 hover:bg-neutral-100"}`}
              >
                <span className="underline underline-offset-2">밑줄</span>
                <span className="text-xs text-neutral-500">{item.linkLine !== false ? "켜짐" : "꺼짐"}</span>
              </button>
            </>
          )}

          {pop.id === "font" && (
            <>
              <select
                aria-label="글꼴"
                value={item.font}
                onChange={(e) => {
                  const id = e.target.value as FontId;
                  onStyle({ font: id, weight: nearestWeight(id, item.weight) });
                }}
                className={sel}
              >
                {myFonts.length > 0 && (
                  <optgroup label="내 글꼴">
                    {myFonts.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </optgroup>
                )}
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
              <select aria-label="두께" value={item.weight} onChange={(e) => onStyle({ weight: Number(e.target.value) })} disabled={font.weights.length === 1} className={`${sel} disabled:text-neutral-400`}>
                {font.weights.map(([w, label]) => (
                  <option key={w} value={w}>
                    {label}
                  </option>
                ))}
              </select>
              <AddMine
                label="＋ 내 글꼴 추가"
                accept=".ttf,.otf,.woff,.woff2"
                onAdded={(t) => t.kind === "font" && onStyle({ font: t.id, weight: 400 })}
                className="h-8 rounded-lg px-2 text-left text-xs text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
              />
            </>
          )}

          {pop.id === "size" && (
            <>
              <ul className="flex flex-col" aria-label="크기 선택">
                {SIZE_PRESETS.map(([, label], i) => (
                  <li key={label} className="flex items-center gap-1 rounded-lg hover:bg-neutral-50">
                    <button
                      type="button"
                      aria-label={`크기 ${label}`}
                      aria-pressed={named === i}
                      onClick={() => {
                        onStyle({ size: sizes[i] });
                        setPop(null);
                      }}
                      className="flex h-9 min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span className="w-4 shrink-0 text-center text-xs" aria-hidden>
                        {named === i ? "✓" : ""}
                      </span>
                      <span style={{ fontSize: 12 + i * 2.5 }}>{label}</span>
                    </button>
                    {/* 이름마다 내 값으로: 바꾸면 이 이름의 크기가 바뀌고, 지금 글에도 바로 써요 (D77) */}
                    <NumberBox
                      label={`${label} 크기 값`}
                      value={sizes[i]}
                      onSet={(n) => {
                        const next = sizes.map((s, j) => (j === i ? clamp(n) : s));
                        setSizes(next);
                        void setTextSizes(next);
                        onStyle({ size: clamp(n) });
                      }}
                    />
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between border-t border-neutral-100 pl-6 pt-2 text-xs text-neutral-500">
                이 글만
                <NumberBox label="이 글 크기" value={item.size} onSet={(n) => onStyle({ size: clamp(n) })} strong />
              </div>
            </>
          )}

          {pop.id === "align" && (
            <div className="flex items-center justify-between" role="group" aria-label="정렬">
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
              {LIST_ACTS.slice(3).map(([act, label, hint]) => (
                <button key={act} type="button" aria-label={label} title={hint} disabled={!!item.curve} onClick={() => onList(act)} className={`${iconBtn(false)} disabled:opacity-30`}>
                  <ListIcon act={act} />
                </button>
              ))}
            </div>
          )}

          {pop.id === "curve" && (
            <ul className="flex flex-col" aria-label="휘는 글자">
              {curves.map(([k, label, d]) => {
                const on = (item.curve?.kind ?? null) === k;
                return (
                  <li key={label}>
                    <button type="button" aria-pressed={on} onClick={() => !on && onCurve(k)} className="flex h-9 w-full items-center gap-2 rounded-lg px-1 text-left hover:bg-neutral-100">
                      <span className="w-4 text-center text-xs" aria-hidden>
                        {on ? "✓" : ""}
                      </span>
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                        <path d={d} />
                      </svg>
                      {label}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {pop.id === "bg" && (
            <>
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="배경">
                <button
                  type="button"
                  aria-label="글상자 (종이 없음)"
                  aria-pressed={item.bg === null}
                  title="글상자 (종이 없음)"
                  onClick={() => onBg(null)}
                  className={`flex h-6 w-6 items-center justify-center rounded-md bg-white font-serif text-sm ${item.bg === null ? "ring-2 ring-neutral-900" : "ring-1 ring-black/10"}`}
                >
                  T
                </button>
                <NoteColors grid onNone={item.bg === null ? undefined : () => onBg("none")} value={item.bg} size="h-6 w-6" what={(n) => `포스트잇 ${n}`} onPick={onBg} />
              </div>
              {item.bg !== null && <PaperPick lined={!!item.lined} onLined={onLined} />}
            </>
          )}

          {/* 🅰️ 역할: 고르면 그 역할 스타일로. 역할 글을 고치면 같은 역할 글이 모두 바뀌어요 (D48) */}
          {pop.id === "role" && (
            <>
              <ul className="flex flex-col" aria-label="글 역할">
                {([[null, "역할 없음", ""], ...TEXT_ROLES] as [TextRole | null, string, string][]).map(([r, label, hint]) => (
                  <li key={label}>
                    <button type="button" aria-pressed={(item.role ?? null) === r} onClick={() => onRole(r)} className="flex h-8 w-full items-center gap-2 rounded-lg px-1 text-left hover:bg-neutral-100">
                      <span className="w-4 text-center text-xs" aria-hidden>
                        {(item.role ?? null) === r ? "✓" : ""}
                      </span>
                      <span className="whitespace-nowrap">{label}</span>
                      <span className="truncate text-xs text-neutral-500">{hint}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {item.role && (
                <button
                  type="button"
                  onClick={() => onScope(!ownDrawer)}
                  title={ownDrawer ? "이 프로젝트만 따로 쓰는 중 · 누르면 모든 프로젝트 공통으로 돌아가요" : "모든 프로젝트 공통 · 누르면 이 프로젝트만 따로 정해요"}
                  className={`h-8 rounded-lg border px-2 text-xs ${ownDrawer ? "border-amber-300 bg-amber-50 text-amber-800" : "border-neutral-200 text-neutral-600 hover:bg-neutral-100"}`}
                >
                  {ownDrawer ? <><Icon name="folder" />{" 이 프로젝트만"}</> : <><Icon name="globe" />{" 공통"}</>}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** 숫자 칸: Enter나 다른 곳을 누르면 써요 */
function NumberBox({ label, value, onSet, strong = false }: { label: string; value: number; onSet: (n: number) => void; strong?: boolean }) {
  const [text, setText] = useState<string | null>(null);
  const done = () => {
    if (text && Number(text) !== value) onSet(Number(text));
    setText(null);
  };
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      value={text ?? value}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setText(e.target.value.replace(/\D/g, "").slice(0, 3))}
      onBlur={done}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setText(null);
      }}
      className={`h-7 w-12 shrink-0 rounded-md border text-center text-sm tabular-nums outline-none focus:border-neutral-500 max-sm:text-base ${strong ? "border-neutral-300 text-neutral-900" : "border-transparent text-neutral-500 hover:border-neutral-200"}`}
    />
  );
}

/** 선 색 (D76): 기본색 + 내 팔레트 + [＋] 색 만들기 */
function LineColors({ colors, value, onPick }: { colors: [string, string][]; value: string; onPick: (c: string) => void }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1" role="group" aria-label="선 색">
      <NoteColors ink size="h-6 w-6" base={colors} value={value} what={(n) => `선 색 ${n}`} onPick={onPick} />
    </div>
  );
}

const seg = (on: boolean) =>
  `h-8 rounded-lg px-2.5 text-sm ${on ? "bg-ink text-white" : "text-neutral-700 hover:bg-neutral-100"}`;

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
            ["elbow", "꺾은선"],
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
      <LineColors colors={INK_COLORS} value={item.color ?? INK_COLORS[0][0]} onPick={(color) => onChange({ color })} />
      <button type="button" onClick={onLabel} className="rounded-lg border border-neutral-200 px-2 py-1 text-xs hover:bg-neutral-100">
        <Icon name="write" /> 글
      </button>
      <button type="button" onClick={onDelete} aria-label="연결선 삭제" className="rounded-lg border border-neutral-200 px-2 py-1 text-xs hover:bg-neutral-100">
        <Icon name="trash" />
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
      <LineColors colors={colors} value={item.color ?? colors[0][0]} onPick={(color) => onChange({ color })} />
    </div>
  );
}
