"use client";

// 🧰 보드 도구 막대 (slices S25f · decisions D41) — 화면 아래 가운데에 떠 있어요
// - ▷ 선택(V, 길게 누르면 ✋ 손바닥) · ✏️ 펜(P) · □ 포스트잇(N) · T 글상자(T) · ✕ 숨기기
// - 평소엔 지금 도구 아이콘 하나만. PC는 마우스를 올리면, 폰은 누르면 샤라락 펼쳐져요

import { useEffect, useRef, useState } from "react";
import { NOTE_COLORS } from "@/lib/fonts";
import type { PenStyle } from "@/lib/types";
import { BRUSHES, PEN_SIZES, colorsOf } from "./Stickers";

export type Tool = "select" | "hand" | "pen" | "note" | "text" | "frame" | "link";
export type NoteChoice = { bg: string; list?: boolean };

const LONG_PRESS = 450; // ms

function Icon({ name }: { name: Tool | "hide" | "regions" }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      {name === "select" && <path d="M5 3.5 L19 10.5 L12.5 12.5 L10 19.5 Z" {...p} />}
      {name === "hand" && (
        <path
          d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11M11 10.5V5a1.5 1.5 0 0 1 3 0v5.5M14 10.5V6.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-.5a5.5 5.5 0 0 1-4.6-2.5L4.6 13.8a1.5 1.5 0 0 1 2.4-1.8L8 13.5"
          {...p}
        />
      )}
      {name === "pen" && <path d="M15.5 4.5l4 4L9 19H5v-4L15.5 4.5zM13.5 6.5l4 4" {...p} />}
      {name === "note" && <rect x="4.5" y="4.5" width="15" height="15" rx="2.5" {...p} />}
      {name === "text" && <path d="M6 6h12M12 6v13M9.5 19h5" {...p} />}
      {name === "hide" && <path d="M7 7l10 10M17 7L7 17" {...p} />}
      {name === "frame" && <path d="M8 4v16M16 4v16M4 8h16M4 16h16" {...p} />}
      {name === "link" && (
        <>
          <circle cx="5.5" cy="18.5" r="2" {...p} />
          <path d="M7.5 17C9 10 13 7 19 6.5M15.5 4.5L19 6.5l-2.3 3.2" {...p} />
        </>
      )}
      {name === "regions" && (
        <>
          <rect x="3.5" y="4.5" width="7" height="6" rx="1.5" {...p} />
          <rect x="13.5" y="4.5" width="7" height="6" rx="1.5" {...p} />
          <rect x="3.5" y="13.5" width="17" height="6" rx="1.5" {...p} />
        </>
      )}
    </svg>
  );
}

const LABEL: Record<Tool, string> = {
  select: "선택 (V) · 길게 누르면 손바닥",
  hand: "손바닥 (H · 스페이스바) · 끌어서 화면 옮기기",
  pen: "펜 (P · 또 누르면 다음 펜)",
  note: "포스트잇 (M) · 보드를 누른 자리에",
  text: "글상자 (T) · 보드를 누른 자리에",
  frame: "구역 (F) · 끌어서 네모를 그리고 이름 붙이기",
  link: "연결선 (L) · 레퍼런스에서 레퍼런스로 끌어요",
};

export type RegionLink = { id: string; name: string; frame: boolean; x: number; y: number; w: number; h: number };

export default function ToolDock({
  regions,
  onRegion,
  onOverview,
  open,
  onOpen: setOpen,
  tool,
  onTool,
  pen,
  onPen,
  note,
  onNote,
  hidden,
  onHidden,
}: {
  regions: RegionLink[];
  onRegion: (r: RegionLink) => void;
  onOverview: () => void;
  open: boolean;
  onOpen: (o: boolean) => void;
  tool: Tool;
  onTool: (t: Tool) => void;
  pen: PenStyle;
  onPen: (p: PenStyle) => void;
  note: NoteChoice;
  onNote: (n: NoteChoice) => void;
  hidden: boolean;
  onHidden: (h: boolean) => void;
}) {
  const pointerType = useRef("mouse");
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  const [listOpen, setListOpen] = useState(false); // 🔭 구역 목록
  const rootRef = useRef<HTMLDivElement>(null);

  // 목록 바깥을 누르거나 Esc면 닫아요
  useEffect(() => {
    if (!listOpen) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (!(e instanceof KeyboardEvent) && e.target instanceof Node && rootRef.current?.contains(e.target)) return;
      setListOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [listOpen]);

  const slot: Tool = tool === "hand" ? "hand" : "select";
  const slots: (Tool | "hide")[] = [slot, "pen", "note", "text", "frame", "link", "hide"];
  const current: Tool = tool;

  if (hidden) {
    return (
      <div className="fixed inset-x-0 bottom-4 z-30 mx-auto max-sm:bottom-20 w-fit">
        <button
          type="button"
          onClick={() => onHidden(false)}
          aria-label="도구 막대 다시 보기"
          title="도구 막대 다시 보기"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-neutral-700 shadow-lg ring-1 ring-neutral-200 hover:text-neutral-900"
        >
          <Icon name={current} />
        </button>
      </div>
    );
  }

  const pick = (t: Tool | "hide") => {
    if (t === "hide") {
      setOpen(false);
      onHidden(true);
      return;
    }
    // 폰: 접혀 있으면 먼저 펼쳐요
    if (pointerType.current !== "mouse" && !open) {
      setOpen(true);
      return;
    }
    onTool(t);
    // 펜·포스트잇은 고를 게 더 있어서 폰에서는 펼친 채로 둬요
    if (pointerType.current !== "mouse" && t !== "pen" && t !== "note") setOpen(false);
  };

  const showOptions = open && !listOpen && (tool === "pen" || tool === "note");
  const colors = colorsOf(pen.brush);

  return (
    <div
      ref={rootRef}
      className="fixed inset-x-0 bottom-4 z-30 mx-auto max-sm:bottom-20 flex w-fit max-w-[calc(100vw-1.5rem)] flex-col items-center gap-2"
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
      onPointerDown={(e) => (pointerType.current = e.pointerType)}
    >
      {/* 🔭 구역 목록 (D42) */}
      {listOpen && (
        <div role="menu" aria-label="구역 목록" className="flex max-h-[50vh] w-64 flex-col overflow-y-auto rounded-2xl bg-white p-1.5 text-sm shadow-lg ring-1 ring-neutral-200">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setListOpen(false);
              onOverview();
            }}
            className="flex items-center justify-between rounded-lg px-3 py-2 text-left font-medium hover:bg-neutral-100"
          >
            🔭 전체 보기 <span className="text-xs font-normal text-neutral-400">Shift+1</span>
          </button>
          {regions.length > 0 && <p className="px-3 pb-1 pt-2 text-xs text-neutral-500">구역 {regions.length}개</p>}
          {regions.map((r) => (
            <button
              key={r.id}
              type="button"
              role="menuitem"
              onClick={() => {
                setListOpen(false);
                onRegion(r);
              }}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-neutral-100"
            >
              <span className="w-4 shrink-0 text-neutral-400" aria-hidden>
                {r.frame ? "⌗" : "◦"}
              </span>
              <span className="min-w-0 truncate">{r.name}</span>
            </button>
          ))}
          {regions.length === 0 && <p className="px-3 py-3 text-xs text-neutral-500">보드에 아직 놓인 게 없어요</p>}
        </div>
      )}

      {/* 펜 · 포스트잇 고르기 (위로 펼쳐져요) */}
      <div
        className={`flex max-w-[calc(100vw-1.5rem)] flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-white p-2 shadow-lg ring-1 ring-neutral-200 transition-all duration-200 ${
          showOptions ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"
        }`}
        aria-hidden={!showOptions}
        role="toolbar"
        aria-label={tool === "note" ? "포스트잇 고르기" : "펜 고르기"}
      >
        {tool === "note" ? (
          <>
            {NOTE_COLORS.map(([c, name]) => (
              <button
                key={c}
                type="button"
                tabIndex={showOptions ? 0 : -1}
                aria-label={`${name} 포스트잇`}
                aria-pressed={!note.list && note.bg === c}
                onClick={() => onNote({ bg: c })}
                className={`h-7 w-7 rounded-md ${!note.list && note.bg === c ? "ring-2 ring-neutral-900 ring-offset-1" : "ring-1 ring-black/10"}`}
                style={{ background: c }}
              />
            ))}
            <button
              type="button"
              tabIndex={showOptions ? 0 : -1}
              aria-pressed={!!note.list}
              onClick={() => onNote({ bg: NOTE_COLORS[0][0], list: true })}
              className={`h-7 whitespace-nowrap rounded-md px-2 text-xs text-neutral-800 ${note.list ? "ring-2 ring-neutral-900 ring-offset-1" : "ring-1 ring-black/10"}`}
              style={{ background: NOTE_COLORS[0][0] }}
            >
              ☑ 떡메모지
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center rounded-lg bg-neutral-100 p-0.5" role="group" aria-label="펜">
              {BRUSHES.map(([b, label]) => (
                <button
                  key={b}
                  type="button"
                  tabIndex={showOptions ? 0 : -1}
                  aria-pressed={pen.brush === b}
                  onClick={() => onPen({ ...pen, brush: b, color: colorsOf(b).some(([c]) => c === pen.color) ? pen.color : colorsOf(b)[0][0] })}
                  className={`h-7 whitespace-nowrap rounded-md px-2 text-xs ${pen.brush === b ? "bg-white font-semibold text-neutral-900 shadow-sm" : "text-neutral-600"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center" role="group" aria-label="굵기">
              {PEN_SIZES.map(([n, label]) => (
                <button
                  key={n}
                  type="button"
                  tabIndex={showOptions ? 0 : -1}
                  aria-label={`굵기 ${label}`}
                  title={label}
                  aria-pressed={pen.size === n}
                  onClick={() => onPen({ ...pen, size: n })}
                  className={`flex h-7 w-7 items-center justify-center rounded-md ${pen.size === n ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"}`}
                >
                  <span className="rounded-full bg-current" style={{ width: 3 + n / 2, height: 3 + n / 2 }} aria-hidden />
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1" role="group" aria-label="펜 색">
              {colors.map(([c, name]) => (
                <button
                  key={c}
                  type="button"
                  tabIndex={showOptions ? 0 : -1}
                  aria-label={`펜 색 ${name}`}
                  aria-pressed={pen.color === c}
                  onClick={() => onPen({ ...pen, color: c })}
                  className={`h-6 w-6 rounded-full ${pen.color === c ? "ring-2 ring-neutral-900 ring-offset-1" : "ring-1 ring-black/10"}`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* 도구 줄: 지금 도구 하나 → 펼치면 여섯 개 · 옆에 🔭 구역 목록 */}
      <div className="flex items-center gap-2">
      <div role="toolbar" aria-label="보드 도구" className="flex items-center rounded-full bg-white p-1 shadow-lg ring-1 ring-neutral-200">
        {slots.map((t, i) => {
          const on = t === current;
          const shown = open || on;
          return (
            <div
              key={t === "hand" ? "select" : t}
              className="overflow-hidden transition-all duration-200 ease-out"
              style={{ width: shown ? 40 : 0, opacity: shown ? 1 : 0, transitionDelay: open ? `${i * 30}ms` : "0ms" }}
            >
              <button
                type="button"
                tabIndex={shown ? 0 : -1}
                aria-label={t === "hide" ? "도구 막대 숨기기" : LABEL[t]}
                title={t === "hide" ? "도구 막대 숨기기" : LABEL[t]}
                aria-pressed={t === "hide" ? undefined : on}
                onPointerDown={() => {
                  if (t !== "select" && t !== "hand") return;
                  // ▷ 길게 누르면 ✋ 손바닥 (사용자)
                  longPressed.current = false;
                  pressTimer.current = setTimeout(() => {
                    longPressed.current = true;
                    onTool("hand");
                  }, LONG_PRESS);
                }}
                onPointerUp={() => pressTimer.current && clearTimeout(pressTimer.current)}
                onPointerLeave={() => pressTimer.current && clearTimeout(pressTimer.current)}
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => {
                  if (longPressed.current) {
                    longPressed.current = false;
                    return;
                  }
                  pick(t === "hand" ? "select" : t);
                }}
                className={`relative flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                  on ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"
                }`}
              >
                <Icon name={t} />
                {t === "pen" && (
                  <span className="absolute bottom-1.5 right-1.5 h-2 w-2 rounded-full ring-1 ring-white" style={{ background: pen.color }} aria-hidden />
                )}
                {t === "note" && (
                  <span className="absolute bottom-1.5 right-1.5 h-2 w-2 rounded-sm ring-1 ring-black/10" style={{ background: note.bg }} aria-hidden />
                )}
              </button>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        aria-label="구역 목록 · 전체 보기"
        title="구역 목록 · 전체 보기 (Shift+1)"
        aria-expanded={listOpen}
        onClick={() => setListOpen((o) => !o)}
        className={`flex h-12 w-12 items-center justify-center rounded-full shadow-lg ring-1 ring-neutral-200 ${listOpen ? "bg-neutral-900 text-white" : "bg-white text-neutral-700 hover:text-neutral-900"}`}
      >
        <Icon name="regions" />
      </button>
      </div>
    </div>
  );
}
