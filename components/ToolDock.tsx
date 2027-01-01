"use client";

// 🧰 보드 도구 막대 (slices S25f · S41 · decisions D41 · D74) — 화면 아래 가운데에 떠 있어요
// - 평소: 선택 · 손바닥 | 펜 · 지우개 · 레이저 | 도장 (D90) · 💬 말풍선 (D86) | ↶ ↷
// - ✏️ 편집: 선택▴(올가미) | 펜 · 지우개 | 포스트잇 · 글상자 · 도형▴ · 넣기▴(이미지 · 스티커 · 도장) | 구역 · 연결선 · 💬 말풍선 | ↶ ↷
// - 형광펜은 펜 종류 가운데 하나예요 (D159)
// - 평소엔 지금 도구만 보이고 PC는 마우스를 올리면, 폰은 누르면 펼쳐져요. 편집 중 PC에서는 늘 펼쳐 둬요

import { useEffect, useRef, useState } from "react";
import type { MyId } from "@/lib/myThings";
import type { DecorPreset, Kit, PenStyle, ShapeStyle } from "@/lib/types";
import LineIcon from "./Icon";
import { TIP } from "./look";
import { DecorPanel, PaperPick } from "./Decor";
import NoteColors from "./NoteColors";
import { MOUSE_ONLY, TOUCH_ONLY, shootInto } from "./camera";
import { SHAPE_GROUPS, ShapeBar, ShapeIcon } from "./Shapes";
import { SHAPE_NAMES } from "@/lib/shapeNames";
import { BRUSHES, colorsOf } from "./Stickers";
import StrokeBar from "./StrokeBar";
import { ToolArrow } from "./ToolSelect";
import ToolGuide, { TOOL_GUIDE_KEY } from "./ToolGuide";

export type Tool =
  | "select"
  | "hand"
  | "lasso"
  | "pen"
  | "eraser"
  | "laser"
  | "note"
  | "text"
  | "path"
  | "shape"
  | "frame"
  | "link"
  | "stamp"
  | "comment";
/** 편집하기를 눌러야 쓰는 도구 (D74) */
export const EDIT_TOOLS = new Set<Tool>([
  "lasso",
  "note",
  "text",
  "path",
  "shape",
  "frame",
  "link",
]);
/** 막대의 칸: 형광펜은 펜 도구 + 형광펜 붓, 스티커 · 이미지는 [넣기] 목록에서 열어요 */
export type Slot =
  | Tool
  | "marker"
  | "draw"
  | "write"
  | "insert"
  | "sticker"
  | "camera"
  | "image"
  | "hide"
  | "|";
const VIEW_SLOTS: Slot[] = [
  "select",
  "hand",
  "|",
  "pen",
  "eraser",
  "laser",
  "|",
  "stamp",
  "comment",
  "|",
];
/** 편집 도구 7묶음 (D209): 선택 · 그리기 · 글자 · 도형 · 꾸미기 · 연결 · 의견 */
const EDIT_SLOTS: Slot[] = [
  "select",
  "|",
  "draw",
  "write",
  "shape",
  "insert",
  "|",
  "link",
  "comment",
  "|",
];
/** 아이콘 아래 이름 = 묶음 이름 (처음부터 보여요) */
const GROUP_NAME: Partial<Record<Slot, string>> = {
  select: "선택",
  draw: "그리기",
  write: "글자",
  shape: "도형",
  insert: "꾸미기",
  link: "연결",
  comment: "의견",
};
/** 묶음 (D159 · D209): 옆의 ▴를 누르면 위로 열려요. [도구, 단축키] */
type Group = "select" | "draw" | "write" | "insert" | "shape";
const GROUPS: Record<Exclude<Group, "shape">, [Exclude<Slot, "|">, string][]> = {
  select: [
    ["select", "V"],
    ["lasso", "Q"],
  ],
  draw: [
    ["pen", "P"],
    ["marker", ""],
    ["eraser", "E"],
  ],
  write: [
    ["text", "T"],
    ["note", "M"],
    ["path", ""],
  ],
  insert: [
    ["camera", ""],
    ["image", ""],
    ["sticker", ""],
    ["stamp", "D"],
  ],
};
const MENU_W = 168;
export type NoteChoice = { bg: string; lined?: boolean };

const LONG_PRESS = 450; // ms

function Icon({ name }: { name: Slot | "regions" | "undo" | "redo" }) {
  const p = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
      {name === "select" && (
        <path d="M5 3.5 L19 10.5 L12.5 12.5 L10 19.5 Z" {...p} />
      )}
      {name === "hand" && (
        <path
          d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11M11 10.5V5a1.5 1.5 0 0 1 3 0v5.5M14 10.5V6.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-.5a5.5 5.5 0 0 1-4.6-2.5L4.6 13.8a1.5 1.5 0 0 1 2.4-1.8L8 13.5"
          {...p}
        />
      )}
      {name === "pen" && (
        <path d="M15.5 4.5l4 4L9 19H5v-4L15.5 4.5zM13.5 6.5l4 4" {...p} />
      )}
      {name === "note" && (
        <rect x="4.5" y="4.5" width="15" height="15" rx="2.5" {...p} />
      )}
      {name === "text" && <path d="M6 6h12M12 6v13M9.5 19h5" {...p} />}
      {name === "hide" && <path d="M7 7l10 10M17 7L7 17" {...p} />}
      {name === "path" && <path d="M3 15c3-6 6-6 9 0s6 6 9 0" {...p} />}
      {name === "marker" && (
        <path
          d="M9 14l-3 3v2h4l1.5-1.5M9 14l7.5-9.5 4 3.5-8 9L9 14zM4 21.5h16"
          {...p}
        />
      )}
      {name === "eraser" && (
        <path
          d="M8.5 19.5h11M4.6 14.4l8.8-8.8a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8l-7.9 7.9h-3l-3.9-3.9a.9.9 0 0 1 0-1.2zM9 10l6 6"
          {...p}
        />
      )}
      {name === "laser" && (
        <path
          d="M4.5 19.5l9-9M16.5 3.5v3M20.5 7.5h-3M19.8 4.2l-2 2M13.5 5l1 1M19 10.5l-1-1"
          {...p}
        />
      )}
      {name === "lasso" && (
        <path
          d="M8 16.5C5 15.7 3.5 13.5 3.5 11 3.5 7 7.3 4.5 12 4.5s8.5 2.5 8.5 6.2-3.8 6.3-8.5 6.3c-1 0-2-.1-2.8-.3M8 16.5a1.8 1.8 0 1 0-.8 2.6c1 .7.6 1.8-.7 2.4"
          {...p}
        />
      )}
      {name === "sticker" && (
        <path
          d="M20 12.5A8 8 0 1 0 12.5 20M20 12.5L12.5 20M20 12.5c-4.5-.5-8 3-7.5 7.5M9 9.5v.5M14.5 9.5v.5M8.8 13.5c.7.9 1.5 1.3 2.5 1.4"
          {...p}
        />
      )}
      {name === "camera" && (
        <path
          d="M3.5 7.5h4L9.5 5h5l2 2.5h4v12h-17zM12 10a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z"
          {...p}
        />
      )}
      {name === "image" && (
        <path
          d="M6 4.5h12A1.5 1.5 0 0 1 19.5 6v12a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V6A1.5 1.5 0 0 1 6 4.5zM4.5 16l4.5-4.5 7.5 8M14 14l2-2 3.5 3.5M14.5 8.5h.01"
          {...p}
        />
      )}
      {name === "shape" && (
        <>
          <rect x="3.5" y="3.5" width="11" height="11" rx="1.5" {...p} />
          <circle cx="15" cy="15" r="5.5" {...p} />
        </>
      )}
      {name === "undo" && (
        <path d="M8.5 5L4.5 9l4 4M4.5 9H14a5 5 0 0 1 0 10h-3" {...p} />
      )}
      {name === "redo" && (
        <path d="M15.5 5l4 4-4 4M19.5 9H10a5 5 0 0 0 0 10h3" {...p} />
      )}
      {name === "frame" && <path d="M8 4v16M16 4v16M4 8h16M4 16h16" {...p} />}
      {name === "link" && (
        <>
          <circle cx="5.5" cy="18.5" r="2" {...p} />
          <path d="M7.5 17C9 10 13 7 19 6.5M15.5 4.5L19 6.5l-2.3 3.2" {...p} />
        </>
      )}
      {name === "stamp" && (
        <path
          d="M9.8 13.5c.5-2-1.6-3.6-1.6-6a3.8 3.8 0 0 1 7.6 0c0 2.4-2.1 4-1.6 6M5 17.5v-2a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v2zM5 20.5h14"
          {...p}
        />
      )}
      {name === "comment" && (
        <path
          d="M12 4.5a7.5 7.5 0 1 1-3.6 14.1L4.5 19.5l.9-3.9A7.5 7.5 0 0 1 12 4.5zM9 11h6M9 14h3.5"
          {...p}
        />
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

/** 도움말 답에서 보드 도구 단추를 실제 모양 그대로 그릴 때 써요 (D190) */
export const ToolGlyph = Icon;

/** [짧은 이름, 마우스를 올리면 보이는 설명] */
export const LABEL: Record<Exclude<Slot, "|">, [string, string]> = {
  select: ["선택", "선택 (V) · 길게 누르면 손바닥"],
  hand: ["손바닥", "손바닥 (H · 스페이스바) · 끌어서 화면 옮기기"],
  lasso: ["올가미", "올가미 (Q) · 둘러서 여러 개 선택"],
  pen: ["펜", "펜 (P · 또 누르면 다음 펜)"],
  marker: ["형광펜", "형광펜 · 비치는 선"],
  eraser: ["지우개", "지우개 (E) · 누르거나 문질러 지우기"],
  laser: ["레이저", "레이저 (K) · 잠시 뒤 사라지는 선"],
  note: ["포스트잇", "포스트잇 (M) · 보드를 누른 자리에"],
  text: ["글상자", "글상자 (T) · 끌어서 크기 정하기 (누르면 글에 맞춰 커져요)"],
  path: ["경로 글자", "경로 글자 · 선을 그으면 글이 따라가요"],
  sticker: ["스티커", "스티커 · 내 것 · 묶음 · 테이프"],
  camera: ["카메라", "카메라 · 찍어서 보드에 추가"],
  image: ["이미지", "이미지 · 사진을 골라 보드에 추가"],
  shape: ["도형", "도형 (S) · 옆의 화살표에서 모양을 골라요"],
  frame: ["구역", "구역 (F) · 끌어서 네모를 그리고 이름 붙이기"],
  link: ["연결선", "연결선 (L) · 레퍼런스에서 레퍼런스로 끌어요"],
  stamp: ["도장", "도장 (D) · 누를 때마다 콕콕 찍기"],
  comment: ["말풍선", "말풍선 (C) · 보드를 누른 자리에 의견 남기기"],
  insert: ["꾸미기", "꾸미기 · 이미지 · 스티커 · 도장"],
  draw: ["그리기", "그리기 · 펜 · 형광펜 · 지우개"],
  write: ["글자", "글자 · 글상자 · 포스트잇 · 경로 글자"],
  hide: ["숨기기", "도구 막대 숨기기"],
};

export type RegionLink = {
  id: string;
  name: string;
  frame: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
};

/** 글자 칸에 쓰는 중인가요? (막대 · 버튼은 빼고) */
const isTyping = (el: Element | null) =>
  !!el?.matches("input:not([type=range]):not([type=file])") &&
  !!el.closest("[data-dock-options]");

export default function ToolDock({
  regions,
  here = null,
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
  openMine = 0,
  edit,
  wide,
  shape,
  onShape,
  onDecor,
  recent,
  onKit,
  onMyFont,
  onImages,
  onUndo,
  onRedo,
  talkBar,
  talkCount,
  stampBar,
  eraserBar,
}: {
  eraserBar: (tabIndex: number) => React.ReactNode; // 지우개 · 한꺼번에 지우기 (D164)
  stampBar: (tabIndex: number, fold: () => void) => React.ReactNode; // 🔖 도장 고르기 (D90)
  talkBar: (tabIndex: number) => React.ReactNode; // 💬 말풍선 목록 (D86)
  talkCount: number; // 남은 의견 수
  edit: boolean; // ✏️ 편집하기 중 (D74)
  wide: boolean; // 넓은 화면 = 편집 중 늘 펼침
  shape: ShapeStyle;
  onShape: (s: ShapeStyle) => void;
  onDecor: (p: DecorPreset) => void;
  recent: DecorPreset[];
  onKit: (k: Kit) => void; // ⭐ 묶음 꺼내기 (D99)
  onMyFont: (id: MyId) => void; // ＋ 내 글꼴로 글 쓰기 (D100)
  onImages: (files: File[]) => Promise<unknown>;
  onUndo: (() => void) | null; // null = 되돌릴 게 없어요
  onRedo: (() => void) | null;
  regions: RegionLink[];
  /** 지금 보는 구역 id · 전체 보기 중이면 "all" (7-1) */
  here?: string | null;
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
  openMine?: number; // ➜ 바뀌면 스티커 상자 [내 것]을 열어요 (D181)
}) {
  const pointerType = useRef("mouse");
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);
  // 🧰 도구 안내 판: ? 로 열고 · [편집하기]를 처음 누를 때 한 번 저절로 (사용자 "아이콘별 의미를 알려 주는 가이드")
  const [guide, setGuide] = useState(false);
  useEffect(() => {
    if (!edit) return;
    try {
      if (localStorage.getItem(TOOL_GUIDE_KEY)) return;
      localStorage.setItem(TOOL_GUIDE_KEY, "seen");
    } catch {
      return;
    }
    const t = setTimeout(() => setGuide(true), 400);
    return () => clearTimeout(t);
  }, [edit]);
  const [panel, setPanel] = useState<"" | "regions" | "sticker" | Group>(""); // 🔭 구역 목록 · 🏷️ 스티커 상자 · 묶음 목록
  const [mineFirst, setMineFirst] = useState(false);
  const [seenMine, setSeenMine] = useState(0);
  if (openMine && openMine !== seenMine) {
    // 렌더 중에 한 번만 맞춰요 (effect 안 setState 대신)
    setSeenMine(openMine);
    setMineFirst(true);
    setPanel("sticker");
  }
  useEffect(() => {
    if (openMine) setOpen(true); // 부모 상태라 effect에서
    // eslint-disable-next-line react-hooks/exhaustive-deps -- openMine가 바뀔 때만
  }, [openMine]);
  const listOpen = panel === "regions";
  const setListOpen = (o: boolean) => setPanel(o ? "regions" : "");
  const fileRef = useRef<HTMLInputElement>(null);
  const isMarker = pen.brush === "highlighter";
  // 펜 ↔ 형광펜을 오갈 때 각자 마지막에 쓰던 걸로
  const [penOf, setPenOf] = useState<{ pen: PenStyle; marker: PenStyle }>({
    pen: { brush: "pencil", size: 8, color: colorsOf("pencil")[0][0] },
    marker: {
      brush: "highlighter",
      size: 8,
      color: colorsOf("highlighter")[0][0],
    },
  });
  const grip = (brush: PenStyle["brush"]) => {
    const to = brush === "highlighter" ? "marker" : "pen";
    if ((to === "marker") === isMarker) return onPen({ ...pen, brush });
    setPenOf({ ...penOf, [isMarker ? "marker" : "pen"]: pen });
    onPen({ ...penOf[to], brush });
  };
  const [menuAt, setMenuAt] = useState(0); // 묶음 목록의 왼쪽 자리 (막대 안 px)
  const menuFrom = useRef<HTMLElement | null>(null); // 목록을 연 버튼 (Esc로 돌아갈 곳)
  const barRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // 목록 바깥을 누르거나 Esc면 닫아요
  useEffect(() => {
    if (!panel) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (
        !(e instanceof KeyboardEvent) &&
        e.target instanceof Node &&
        rootRef.current?.contains(e.target)
      )
        return;
      setPanel("");
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [panel]);

  const current: Exclude<Slot, "|"> = !edit
    ? tool === "path"
      ? "text"
      : tool === "lasso"
        ? "select"
        : tool
    : tool === "pen" || tool === "eraser"
      ? "draw"
      : tool === "text" || tool === "path" || tool === "note"
        ? "write"
        : tool === "stamp"
          ? "insert"
          : tool === "frame"
            ? "shape"
            : tool === "lasso"
              ? "select"
              : tool; // 지금 도구가 사는 칸
  // [선택] 칸은 마지막에 쓴 선택 · 올가미를 기억해요 (D159)
  const [lastSel, setLastSel] = useState<"select" | "lasso">("select");
  if ((tool === "select" || tool === "lasso") && tool !== lastSel)
    setLastSel(tool);
  // [그리기] · [글자] 칸도 마지막에 쓴 도구를 기억해요 (D209)
  const [lastDraw, setLastDraw] = useState<"pen" | "marker" | "eraser">("pen");
  const nowDraw = tool === "pen" ? (isMarker ? "marker" : "pen") : tool === "eraser" ? "eraser" : null;
  if (nowDraw && nowDraw !== lastDraw) setLastDraw(nowDraw);
  const [lastWrite, setLastWrite] = useState<"text" | "note" | "path">("text");
  if ((tool === "text" || tool === "note" || tool === "path") && tool !== lastWrite)
    setLastWrite(tool);
  /** 칸에 보일 도구: 묶음 칸은 지금 쓰는 것 */
  const faceOf = (t: Exclude<Slot, "|">): Exclude<Slot, "|"> =>
    t === "select" && edit
      ? lastSel
      : t === "draw"
        ? lastDraw
        : t === "write"
          ? lastWrite
          : t === "shape" && tool === "frame"
            ? "frame"
            : t === "insert" && tool === "stamp"
              ? "stamp"
              : t === "pen" && isMarker
                ? "marker"
                : t;
  let slots = edit ? EDIT_SLOTS : VIEW_SLOTS;
  // 막대에 없는 도구를 단축키로 쥐면(편집 중 손바닥 · 레이저) 선택 옆에 잠깐 보여요
  if (!slots.includes(current)) slots = ["select", current, ...slots.slice(1)];
  const pinned = edit && wide;
  const wideOpen = open || pinned;

  if (hidden) {
    return (
      <div className="fixed inset-x-0 bottom-4 z-30 mx-auto max-sm:bottom-20 w-fit">
        <button
          type="button"
          onClick={() => onHidden(false)}
          aria-label="도구 막대 다시 보기"
          title="도구 막대 다시 보기"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-secondary shadow-lg ring-1 ring-subtle hover:text-primary"
        >
          <Icon name={faceOf(current)} />
        </button>
      </div>
    );
  }

  const openGroup = (g: Group, el: HTMLElement, byKey: boolean) => {
    const bar = barRef.current?.getBoundingClientRect();
    const cell = (el.closest("[data-cell]") ?? el).getBoundingClientRect();
    if (bar)
      setMenuAt(
        Math.max(0, Math.min(cell.left - bar.left, bar.width - MENU_W)),
      );
    menuFrom.current = el;
    setPanel(panel === g ? "" : g);
    if (byKey)
      requestAnimationFrame(() =>
        [
          ...(rootRef.current?.querySelectorAll<HTMLElement>(
            '[data-group-menu] [aria-checked="true"], [data-group-menu] button',
          ) ?? []),
        ]
          .find((b) => b.offsetParent)
          ?.focus(),
      );
  };
  const closeGroup = () => {
    setPanel("");
    menuFrom.current?.focus();
  };

  const pick = (t: Exclude<Slot, "|">) => {
    if (t === "hide") {
      setOpen(false);
      onHidden(true);
      return;
    }
    const touch = pointerType.current !== "mouse";
    // 폰: 접혀 있으면 먼저 펼쳐요
    if (touch && !wideOpen) {
      setOpen(true);
      return;
    }
    if (t === "sticker") {
      setPanel(panel === "sticker" ? "" : "sticker");
      return;
    }
    setPanel("");
    if (t === "camera") {
      setOpen(false);
      shootInto((photo) => onImages([photo]));
      return;
    }
    if (t === "image") {
      fileRef.current?.click();
      return;
    }
    if (t === "insert" || t === "draw" || t === "write") return; // 칸이 아니라 목록으로 골라요
    // 🖍️ 형광펜 = 펜 도구 + 형광펜 붓. 펜을 고르면 펜 붓으로 돌아와요 (D209)
    if (t === "marker") {
      if (!isMarker) grip("highlighter");
      onTool("pen");
      if (touch) setOpen(true);
      return;
    }
    if (t === "pen" && isMarker && panel !== "") grip(penOf.pen.brush);
    onTool(t);
    // 펜·포스트잇·도형은 고를 게 더 있어서 폰에서는 펼친 채로 둬요
    if (touch)
      setOpen(
        t === "pen" ||
          t === "note" ||
          t === "shape" ||
          t === "text" ||
          t === "stamp",
      );
  };

  const isText = tool === "text" || tool === "path";
  const showOptions =
    open &&
    !panel &&
    (tool === "pen" ||
      tool === "note" ||
      tool === "shape" ||
      tool === "comment" ||
      tool === "stamp" ||
      tool === "eraser" ||
      isText);

  return (
    <>
    {guide && <ToolGuide edit={edit} onClose={() => setGuide(false)} />}
    <div
      ref={rootRef}
      // 고르기 줄이 안 보일 때는 그 빈 자리가 보드를 막지 않게 (D112)
      data-tool-dock
      className={`fixed inset-x-0 bottom-4 z-30 mx-auto max-sm:bottom-20 flex w-fit max-w-[calc(100vw-1.5rem)] flex-col items-center gap-2 ${showOptions || listOpen || panel ? "" : "pointer-events-none"}`}
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      // 글 쓰는 중에는 마우스가 나가도(이모지 창 · 한자 고르기) 안 접어요. 다 쓰고 다른 곳을 누르면 접혀요 (D91)
      onPointerLeave={(e) =>
        e.pointerType === "mouse" &&
        !isTyping(document.activeElement) &&
        setOpen(false)
      }
      onBlur={(e) => {
        if (
          pointerType.current === "mouse" &&
          isTyping(e.target) &&
          document.activeElement !== e.target &&
          !e.currentTarget.matches(":hover")
        )
          setOpen(false);
      }}
      onPointerDown={(e) => (pointerType.current = e.pointerType)}
    >
      {/* 🔭 구역 목록 (D42) */}
      {listOpen && (
        <div
          data-dock-panel
          role="menu"
          aria-label="전체 보기 · 구역 이동"
          className="flex max-h-[50vh] w-64 flex-col overflow-y-auto rounded-2xl bg-white p-1.5 text-sm shadow-lg ring-1 ring-subtle"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setListOpen(false);
              onOverview();
            }}
            className="flex items-center justify-between rounded-lg px-3 py-2 text-left font-medium hover:bg-hover"
          >
            <span>
              <LineIcon name="focus" /> 전체 보기
              {here === "all" && <span className="sr-only"> (지금 보는 곳)</span>}
            </span>{" "}
            <span className="text-xs font-normal text-tertiary">
              Shift+1
            </span>
          </button>
          {regions.length > 0 && (
            <p className="px-3 pb-1 pt-2 text-xs text-tertiary">
              구역 {regions.length}개
            </p>
          )}
          {regions.map((r) => (
            <button
              key={r.id}
              type="button"
              role="menuitem"
              onClick={() => {
                setListOpen(false);
                onRegion(r);
              }}
              aria-current={here === r.id ? "location" : undefined}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-hover ${here === r.id ? "bg-muted font-medium" : ""}`}
            >
              <span className="w-4 shrink-0 text-tertiary" aria-hidden>
                {r.frame ? "⌗" : "◦"}
              </span>
              <span className="min-w-0 truncate">{r.name}</span>
              {/* 지금 보는 구역 (7-1) */}
              {here === r.id && <span className="ml-auto shrink-0 text-xs text-tertiary">✓ 보는 중</span>}
            </button>
          ))}
          {regions.length === 0 && (
            <p className="px-3 py-3 text-xs text-tertiary">
              보드에 아직 놓인 게 없어요
            </p>
          )}
        </div>
      )}

      {panel === "sticker" && (
        <DecorPanel
          start={mineFirst ? "mine" : undefined}
          onClose={() => {
            setPanel("");
            setMineFirst(false);
          }}
          recent={recent}
          onKit={(k) => {
            setPanel("");
            setOpen(false);
            onKit(k);
          }}
          onFont={(id) => {
            setPanel("");
            setOpen(false);
            onMyFont(id);
          }}
          onAdd={(d) => {
            setPanel("");
            setOpen(false);
            onDecor(d);
          }}
        />
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        aria-label="보드에 넣을 사진"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          setOpen(false);
          if (files.length) void onImages(files);
        }}
      />

      {/* 펜 · 포스트잇 · 도형 고르기 (위로 펼쳐져요) */}
      <div
        data-dock-options
        className={`flex max-w-[calc(100vw-1.5rem)] flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-white p-2 shadow-lg ring-1 ring-subtle transition-all duration-200 ${
          panel || listOpen
            ? "hidden"
            : showOptions
              ? "translate-y-0 opacity-100"
              : "pointer-events-none translate-y-2 opacity-0"
        }`}
        aria-hidden={!showOptions}
        role="toolbar"
        aria-label={
          isText
            ? "글상자 선택"
            : tool === "comment"
              ? "말풍선 목록"
              : tool === "stamp"
                ? "도장 선택"
                : tool === "eraser"
                  ? "지우개 고르기"
                  : tool === "note"
                    ? "포스트잇 선택"
                    : tool === "shape"
                      ? "도형 선택"
                      : "펜 선택"
        }
      >
        {isText ? (
          // 〰️ 글상자 · 경로 글자 (D78)
          (
            [
              ["text", "T 글상자", "누르거나 끌어요"],
              ["path", "〰️ 경로 글자", "선을 그으면 글이 따라가요"],
            ] as const
          ).map(([t, label, hint]) => (
            <button
              key={t}
              type="button"
              tabIndex={showOptions ? 0 : -1}
              aria-pressed={tool === t}
              title={hint}
              onClick={() => {
                onTool(t);
                if (pointerType.current !== "mouse") setOpen(false); // 폰: 바로 그을 수 있게 접어요
              }}
              className={`h-8 whitespace-nowrap rounded-lg px-3 text-sm ${tool === t ? "bg-selected text-selected" : "text-secondary hover:bg-hover"}`}
            >
              {label}
            </button>
          ))
        ) : tool === "comment" ? (
          talkBar(showOptions ? 0 : -1)
        ) : tool === "stamp" ? (
          stampBar(showOptions ? 0 : -1, () => setOpen(false))
        ) : tool === "eraser" ? (
          eraserBar(showOptions ? 0 : -1)
        ) : tool === "note" ? (
          <>
            <PaperPick
              lined={!!note.lined}
              onLined={(lined) => onNote({ ...note, lined })}
              tabIndex={showOptions ? 0 : -1}
            />
            <NoteColors
              onNone={() => onNote({ ...note, bg: "none" })}
              value={note.bg}
              what={(n) => `${n} 포스트잇`}
              tabIndex={showOptions ? 0 : -1}
              onPick={(bg) => onNote({ ...note, bg })}
            />
          </>
        ) : tool === "shape" ? (
          <ShapeBar
            value={shape}
            tabIndex={showOptions ? 0 : -1}
            onChange={(patch) => onShape({ ...shape, ...patch })}
          />
        ) : (
          <>
            <div
              className="flex flex-wrap items-center rounded-lg bg-muted p-0.5"
              role="group"
              aria-label="펜 종류"
            >
              {BRUSHES.map(([b, label]) => (
                <button
                  key={b}
                  type="button"
                  tabIndex={showOptions ? 0 : -1}
                  aria-pressed={pen.brush === b}
                  onClick={() => grip(b)}
                  className={`h-7 whitespace-nowrap rounded-md px-2 text-xs ${pen.brush === b ? "bg-white font-semibold text-primary shadow-sm" : "text-secondary"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <StrokeBar
              size={pen.size}
              dash={pen.dash}
              noDash={pen.brush === "brushpen"}
              tabIndex={showOptions ? 0 : -1}
              onChange={(patch) => onPen({ ...pen, ...patch })}
            />
            <div
              className="flex flex-wrap items-center justify-center gap-1"
              role="group"
              aria-label={isMarker ? "형광펜 색" : "펜 색"}
            >
              <NoteColors
                ink
                size="h-6 w-6"
                base={colorsOf(pen.brush)}
                value={pen.color}
                what={(n) => `펜 색 ${n}`}
                tabIndex={showOptions ? 0 : -1}
                onPick={(color) => onPen({ ...pen, color })}
              />
            </div>
          </>
        )}
      </div>

      {/* 도구 줄: 지금 도구 하나 → 펼치면 모두 · 옆에 🔭 구역 목록 */}
      <div className="pointer-events-auto flex items-end gap-2">
        <div
          ref={barRef}
          role="toolbar"
          aria-label={edit ? "편집 도구" : "보드 도구"}
          className="relative flex flex-wrap items-center justify-center rounded-[1.6rem] bg-white p-1 shadow-lg ring-1 ring-subtle"
        >
          {(panel === "select" || panel === "draw" || panel === "write" || panel === "insert" || panel === "shape") && (
            <div
              data-dock-panel
              data-group-menu
              role="menu"
              aria-label={
                {
                  select: "선택 도구",
                  draw: "그리기 도구",
                  write: "글자 도구",
                  shape: "도형 선택",
                  insert: "꾸미기",
                }[panel]
              }
              className="absolute bottom-full z-10 mb-2 flex max-h-[60dvh] flex-col overflow-y-auto rounded-2xl bg-white p-1.5 text-sm pointer-coarse:rounded-3xl pointer-coarse:p-2 shadow-lg ring-1 ring-subtle"
              style={{ left: menuAt, width: MENU_W }}
              onKeyDown={(e) => {
                if (e.key === "Tab") return setPanel("");
                if (!["Escape", "ArrowDown", "ArrowUp"].includes(e.key)) return;
                e.preventDefault();
                e.stopPropagation(); // 보드가 움직이지 않게
                if (e.key === "Escape") return closeGroup();
                const all = [
                  ...e.currentTarget.querySelectorAll("button"),
                ].filter((b) => b.offsetParent); // 안 보이는 [카메라]는 빼요
                const at = all.indexOf(
                  document.activeElement as HTMLButtonElement,
                );
                all[
                  (at + (e.key === "ArrowDown" ? 1 : -1) + all.length) %
                    all.length
                ]?.focus();
              }}
            >
              {panel === "shape" &&
                SHAPE_GROUPS.map((list, g) => (
                  <div
                    key={g}
                    role="group"
                    className={g ? "mt-1 border-t border-subtle pt-1" : ""}
                  >
                    {list.map(([k, key]) => (
                      <button
                        key={k}
                        type="button"
                        role="menuitemradio"
                        aria-checked={shape.kind === k}
                        onClick={() => {
                          if (shape.kind !== k)
                            onShape({ ...shape, kind: k, sides: undefined });
                          pick("shape");
                          if (pointerType.current !== "mouse") setOpen(false); // 폰: 바로 그릴 수 있게 접어요
                        }}
                        className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left ${shape.kind === k ? "bg-muted font-semibold" : "hover:bg-hover"}`}
                      >
                        <ShapeIcon kind={k} />
                        {SHAPE_NAMES[k]}
                        {key && (
                          <span
                            aria-hidden
                            className="ml-auto text-xs font-normal text-tertiary max-sm:hidden"
                          >
                            {key}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                ))}
              {panel === "shape" && (
                <div role="group" className="mt-1 border-t border-subtle pt-1">
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={tool === "frame"}
                    title={LABEL.frame[1]}
                    onClick={() => pick("frame")}
                    className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left ${tool === "frame" ? "bg-muted font-semibold" : "hover:bg-hover"}`}
                  >
                    <Icon name="frame" />
                    {LABEL.frame[0]}
                    <span aria-hidden className="ml-auto text-xs font-normal text-tertiary max-sm:hidden">
                      F
                    </span>
                  </button>
                </div>
              )}
              {panel !== "shape" &&
                GROUPS[panel].map(([t, key]) => (
                  <button
                    key={t}
                    type="button"
                    role="menuitemradio"
                    aria-checked={
                      t === "marker"
                        ? tool === "pen" && isMarker
                        : t === "pen"
                          ? tool === "pen" && !isMarker
                          : tool === t
                    }
                    title={LABEL[t][1]}
                    onClick={() => pick(t)}
                    className={`flex h-10 shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-left pointer-coarse:h-12 pointer-coarse:gap-4 pointer-coarse:rounded-2xl pointer-coarse:px-4 pointer-coarse:text-base ${t === "camera" ? "not-pointer-coarse:hidden" : ""} ${t === "sticker" ? "pointer-coarse:relative pointer-coarse:mt-3 pointer-coarse:before:absolute pointer-coarse:before:inset-x-4 pointer-coarse:before:-top-1.5 pointer-coarse:before:h-px pointer-coarse:before:bg-gray-200" : ""} ${(t === "marker" ? tool === "pen" && isMarker : t === "pen" ? tool === "pen" && !isMarker : tool === t) ? "bg-muted font-semibold" : "hover:bg-hover"}`}
                  >
                    <Icon name={t} />
                    {t === "image" ? (
                      <>
                        <span className={MOUSE_ONLY}>{LABEL.image[0]}</span>
                        <span className={TOUCH_ONLY}>사진</span>
                      </>
                    ) : (
                      LABEL[t][0]
                    )}
                    {key && (
                      <span
                        aria-hidden
                        className="ml-auto text-xs font-normal text-tertiary max-sm:hidden"
                      >
                        {key}
                      </span>
                    )}
                  </button>
                ))}
            </div>
          )}
          {slots.map((t, i) => {
            if (t === "|")
              return (
                <span
                  key={`line-${i}`}
                  className={`h-8 bg-gray-200 transition-all duration-200 ${wideOpen ? "mx-0.5 w-px" : "w-0"}`}
                  aria-hidden
                />
              );
            const on = t === current;
            const shown = wideOpen || t === current;
            const face = faceOf(t);
            const group: Group | null =
              edit && (t === "select" || t === "draw" || t === "write" || t === "insert" || t === "shape")
                ? t
                : null;
            const label = t === "insert" ? LABEL.insert[1] : LABEL[face][1];
            return (
              <div
                key={t}
                data-cell
                className="flex overflow-hidden transition-all duration-200 ease-out"
                style={{
                  width: !shown ? 0 : group && wideOpen ? 62 : 44,
                  opacity: shown ? 1 : 0,
                  transitionDelay: open && !pinned ? `${i * 20}ms` : "0ms",
                }}
              >
                <button
                  type="button"
                  tabIndex={shown ? 0 : -1}
                  aria-label={label}
                  title={label}
                  aria-pressed={t === "insert" ? undefined : on}
                  aria-haspopup={t === "insert" ? "menu" : undefined}
                  aria-expanded={
                    t === "insert" ? panel === "insert" : undefined
                  }
                  onPointerDown={() => {
                    if (face !== "select") return;
                    // ▷ 길게 누르면 ✋ 손바닥 (사용자)
                    longPressed.current = false;
                    pressTimer.current = setTimeout(() => {
                      longPressed.current = true;
                      onTool("hand");
                    }, LONG_PRESS);
                  }}
                  onPointerUp={() =>
                    pressTimer.current && clearTimeout(pressTimer.current)
                  }
                  onPointerLeave={() =>
                    pressTimer.current && clearTimeout(pressTimer.current)
                  }
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={(e) => {
                    if (longPressed.current) {
                      longPressed.current = false;
                      return;
                    }
                    if (t === "insert" && wideOpen)
                      openGroup(t, e.currentTarget, e.detail === 0);
                    else pick(group ? face : t);
                  }}
                  className={`relative flex size-[min(2.75rem,44px)] shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors ${
                    on
                      ? "bg-selected text-selected"
                      : "text-secondary hover:bg-hover"
                  }`}
                >
                  {t === "shape" && tool === "shape" ? (
                    <ShapeIcon kind={shape.kind} />
                  ) : (
                    <Icon
                      name={
                        t === "insert" && face === "insert" ? "image" : face
                      }
                    />
                  )}
                  <span className="whitespace-nowrap text-[10px] leading-none sm:text-xs sm:leading-none">
                    {(edit && GROUP_NAME[t]) || LABEL[face][0]}
                  </span>
                  {t === "pen" && (
                    <span
                      className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full ring-1 ring-white"
                      style={{ background: pen.color }}
                      aria-hidden
                    />
                  )}
                  {t === "comment" && talkCount > 0 && (
                    <span
                      className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-semibold leading-none text-white"
                      aria-hidden
                    >
                      {talkCount > 99 ? "99+" : talkCount}
                    </span>
                  )}
                  {t === "note" && (
                    <span
                      className="absolute right-1.5 top-1.5 h-2 w-2 rounded-sm ring-1 ring-black/10"
                      style={{ background: note.bg }}
                      aria-hidden
                    />
                  )}
                </button>
                {group && wideOpen && (
                  <button
                    type="button"
                    aria-label={
                      {
                        select: "선택 도구 더 보기",
                        draw: "그리기 도구 목록",
                        write: "글자 도구 목록",
                        shape: "도형 목록",
                        insert: "꾸미기 목록",
                      }[group]
                    }
                    title={
                      {
                        select: "선택 · 올가미",
                        draw: "펜 · 형광펜 · 지우개",
                        write: "글상자 · 포스트잇 · 경로 글자",
                        shape: "선 · 네모 · 동그라미 · 별 … · 구역",
                        insert: "이미지 · 스티커 · 도장",
                      }[group]
                    }
                    aria-haspopup="menu"
                    aria-expanded={panel === group}
                    onClick={(e) =>
                      openGroup(group, e.currentTarget, e.detail === 0)
                    }
                    className={`flex h-[min(2.75rem,44px)] w-[18px] shrink-0 items-center justify-center rounded-lg ${panel === group ? "bg-muted text-primary" : "text-secondary hover:bg-hover"}`}
                  >
                    <ToolArrow up />
                  </button>
                )}
              </div>
            );
          })}
          {/* ↶ ↷ 는 접혀도 늘 보여요 (D74) */}
          {(
            [
              ["undo", "되돌리기 (Ctrl+Z)", onUndo],
              ["redo", "다시 하기 (Ctrl+Shift+Z)", onRedo],
            ] as const
          ).map(([name, label, run]) => (
            <button
              key={name}
              type="button"
              aria-label={label}
              title={run ? label : name === "undo" ? "되돌릴 작업이 없어요" : "다시 할 작업이 없어요"}
              disabled={!run}
              onClick={() => run?.()}
              className="quiet flex h-[min(2.75rem,44px)] w-[min(2.25rem,44px)] pointer-coarse:w-[min(2.75rem,44px)] items-center justify-center rounded-2xl text-secondary hover:bg-hover"
            >
              <Icon name={name} />
            </button>
          ))}
          <button
            type="button"
            aria-label="도구 안내"
            title="도구 안내"
            aria-expanded={guide}
            onClick={() => setGuide(!guide)}
            className={`flex h-[min(2.75rem,44px)] w-[min(2.25rem,44px)] items-center justify-center rounded-2xl hover:bg-hover ${guide ? "bg-muted text-link" : "text-tertiary hover:text-secondary"}`}
          >
            <LineIcon name="help" />
          </button>
          {wideOpen && (
            <button
              type="button"
              aria-label={LABEL.hide[1]}
              title={LABEL.hide[1]}
              onClick={() => pick("hide")}
              className="flex h-[min(2.75rem,44px)] w-[min(2rem,44px)] items-center justify-center rounded-2xl text-tertiary hover:bg-hover hover:text-secondary"
            >
              <Icon name="hide" />
            </button>
          )}
        </div>
        <button
          type="button"
          aria-label="전체 보기 · 구역 이동"
          aria-expanded={listOpen}
          onClick={() => setListOpen(!listOpen)}
          className={`group/rg relative flex size-[min(3rem,56px)] shrink-0 items-center justify-center rounded-full shadow-lg ring-1 ring-subtle ${wideOpen && !listOpen ? "max-sm:hidden" : ""} ${listOpen ? "bg-selected text-selected" : "bg-white text-secondary hover:text-primary"}`}
        >
          <Icon name="regions" />
          {/* 마우스를 올리면 무엇인지 이름표 (7-1) */}
          {!listOpen && (
            <span aria-hidden className={`pointer-events-none absolute bottom-full right-0 mb-2 hidden whitespace-nowrap ${TIP} [@media(hover:hover)]:group-hover/rg:block`}>
              전체 보기 · 구역 이동 <span className="text-tertiary">Shift+1</span>
            </span>
          )}
        </button>
      </div>
    </div>
    </>
  );
}
