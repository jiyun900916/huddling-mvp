"use client";

// 🗺️ 보드 (slices S25a · decisions D28 · D38)
// - 넓이 1200칸 판을 화면 폭에 맞춰 줄여 보여 줘요 (폰에서도 같은 모양, 작게)
// - 아직 안 옮긴 픽은 맨 위(또는 놓인 것 아래)에 자동 줄 · 드로어에서 빠진 픽은 사라져요
// - 끌기 = 옮기기 · 그냥 떼면 열기 (D26) · 모서리 = 크기(비율 유지) · 위 동그라미 = 돌리기
// - [⋮] / 우클릭 = 앞으로·뒤로 메뉴 · 화살표로 10칸씩 · 자동 저장 · ↶↷ (Ctrl+Z / Ctrl+Shift+Z)
// ✏️ 편집하기 (S41 ~ S44 · D74): 평소엔 배치 잠금 — 끌면 화면 이동 · 누르면 열기 · 펜만. 편집하기를 누르면 아래 것이 다 돼요
// 🧽 지우개 · 레이저 · 올가미 · ◇ 도형 판은 DrawLayers.tsx
// ✍️ 꾸미기 ① (S25b · D39): 포스트잇 · 글상자. 글은 그냥 누르면 쓰기, 고르면 글 막대
// 🏷️ 꾸미기 ② (D39): 스티커 · 테이프 · 최근. ☐ 체크칸은 그냥 누르면 ☑ · 처음 꾸미면 📦 백업 권유 한 번
// ✏️ 색연필 · 보드마카 (D40): 손그림 한 획 = 한 칸 · 화살표·🐷·밑줄은 선 막대로 선 모양·색
// ☑ 여러 개 고르기 · 정렬·간격 (D45): 빈 곳 끌기 네모 · Shift+클릭 · Ctrl+A · 메뉴 → 위 막대가 정렬 막대
// 👁 숨기기 · ▤ 레이어 (D44 · D214): 레이어 목록 눈 · Ctrl+Shift+H. 🔒 잠금도 레이어 목록 자물쇠에서. 숨긴 것은 안 보이고 안 눌려요
// 🔗 연결선 (D43): 도구 막대 L 또는 고른 칸 옆 ● 점을 끌어 다른 칸에 놓기 · 칸을 옮기면 따라와요
// 🔭 전체 보기 · 구역 (D42): 보드 = 화면 높이 창 · Shift+1 전체 · 구역 누르면 확대 · ⌗ 이름 구역 (F)
// 🔖 도장 (D90): D를 누르고 콕콕 · 찍힌 칸을 따라다녀요 (lib/follow.ts)
// 💬 말풍선 (D86): C를 누르고 보드를 콕 · 편집하기를 안 눌러도 돼요 · 그림은 Talks.tsx
// 🧰 도구 막대 (D41): ▷ 선택 V · ✋ 손바닥 H/스페이스바 · ✏️ 펜 P · □ 포스트잇 M · T 글상자 · 확대·축소 (Ctrl+휠 · −/+)

import SendMenu from "./SendMenu";
import { BOARD_MAX, packOf, putPack, takeOut, type BoardTab } from "@/lib/boards";
import { CLIP_TYPE, applySide, boardsChanged, desks, getClip, linkSides, memory, setClip, sides, useClip, type Clip, type Side as Across } from "./boardMove";
import { backBlur, fxFilter, noiseUrl, shadowRgba } from "@/lib/effects";
import GradShape from "./GradHandles";
import { loadStep, usePaced } from "./progress";
import { dropReady, peekReady } from "./ready";
import { failNote } from "./failNote";
import { OPEN_MINE } from "./goThere";
import BinDialog from "./BinDialog";
import CloseX from "./CloseX";
import Icon, { IconText } from "./Icon";
import { TOUCH_ONLY } from "./camera";
import FeatureHint, { hintNote } from "./FeatureHint";
import RepickIcon from "./RepickIcon";
import { DocPreview, isDoc, openPick } from "./DocFile";
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { downloadBackup } from "./backupFile";
import { LIST_ACTS, LineBar, LinkBar, ListIcon, TextBar } from "./Decor";
import CurveText from "./CurveText";
import { EraserBar, type EraseBy, type WipeWhat } from "./EraserBar";
import { CurveLayer, EraserLayer, LaserLayer, LassoLayer, ShapeLayer } from "./DrawLayers";
import Loading from "./Loading";
import NoteColors from "./NoteColors";
import PaintBar from "./PaintBar";
import PropBar, { hasRadius, radiusOf, type PropField } from "./PropBar";
import EffectsPanel from "./EffectsPanel";
import CropLayer from "./CropLayer";
import { DockPanel, EdgePanel, edgeWidth, useDocked, useTouch } from "./SidePanel";
import { BLEND_MODES, type BlendMode } from "@/lib/gradient";
import { LEAN_RANGE, SIDES, isOpen, radiusOfShape, shapePath } from "@/lib/shapePath";
import { MAX_FACED, outlineOf, pieceOf, planFaces, wallsOf, type Plan } from "@/lib/faces";
import { cutSide, type Side } from "@/lib/sides";
import { FaceBar, FaceLayer, firstStep, joinFaces, paintFace, stackOf, type Brush, type FaceStep } from "./FaceLayer";
import { SideEraser } from "./SideEraser";
import { cropOf, cropStyle, centerCrop, imageRect, type Rect as CropRect } from "@/lib/crop";
import { ZOOM, asShape, makeMask, movePhoto, patchMask, photoSize, scalePhoto, unMask, isMoodMask, outOfMood } from "@/lib/mask";
import { DEFAULT_SHAPE, ShapeArt, ShapeBar } from "./Shapes";
import StickerWords from "./StickerWords";
import { OFFICE_COLORS, layoutOf, monthOf, officeOf } from "./OfficeStickers";
import { TableBar, TableGrips } from "./StickerTable";
import { TintBar, TintPad } from "./StickerTint";
import { BRUSHES, InkArt, INK_COLORS, LINE_STICKERS, colorsOf, StickerArt, TAPE_H, TAPE_W, STAMP_COLORS, decorLabel, isInkStamp, isStamp, stickerOf, tapeStyle, today, wordsOf, mainColor, isDated, slotsOf } from "./Stickers";
import { pickLabel } from "./PickTile";
import { useObjectUrl } from "./useObjectUrl";
import ShotDialog, { type ShotPart } from "./ShotDialog";
import { shootBoard } from "@/lib/boardShot";
import { DEFAULT_STAMP, FramePick, StampBar, StampLayer, StampWipeLayer, canStamp, stampColor, stampText, stampSize, stampTilt } from "./Stamps";
import StrokeBar, { MAX_STROKE } from "./StrokeBar";
import { TalkBar, TalkCard, TalkPins, pinAt, settle, spotOf, type TalkShow, type Talking } from "./Talks";
import { authInfo, editNow, takeEdit, type GoOn } from "@/lib/login";
import { askIfDone, askUser } from "./DoneAsk";
import ToolDock, { EDIT_TOOLS, type NoteChoice, type Tool } from "./ToolDock";
import { useRatios } from "./useRatios";
import { DEFAULT_TEXT_STYLE, NOTE_COLORS, ensureFont, fillRoles, fontOf, nearestWeight } from "@/lib/fonts";
import { LOOK_LEN, lookHashOf } from "@/lib/image";
import { TILE_H, markOf, retidy, tidyBoard, tieOf, type TidyLook, type TidyStyle } from "@/lib/tidy";
import { boxHit, drawnCurve, hullOf, inLasso, isLine, stretchLine } from "@/lib/boardGeo";
import { kitSize, layKit, packKit } from "@/lib/kits";
import { loadMyThings, useMyThings } from "@/lib/myThings";
import { KitSave } from "./Kits";
import StyleGuideFace, { type StylePhoto } from "./StyleGuideFace";
import { fontsOf, looksLogo, ownColors, photoColors, pickPhotoColors, styleImageOf, styleName } from "@/lib/styleExtract";
import { showUndo } from "./Undo";
import { stretchInk, unpackSticker } from "@/lib/unpack";
import { closeUp, neaten, straight, type Neat } from "@/lib/neat";
import { follow } from "@/lib/follow";
import { readableOn, splitAlpha } from "@/lib/color";
import { clearTone, isImageFile, prepareImage } from "@/lib/image";
import { afterTyping, applyList, boxAt, checkLine, lineOf, noWords, plainText, upgradeNotes, type ListAct } from "@/lib/noteText";
import {
  addRecentDecor,
  getBoard,
  onStoreChange,
  peekDrawer,
  getSchedule,
  setPickLookHash,
  getPenStyle,
  getStampStyle,
  addBoard,
  editBoard,
  getTextRoles,
  getDrawerTextRoles,
  setTextRoles,
  setDrawerTextRoles,
  getKits,
  getRecentDecor,
  setKits,
  getTextStyle,
  getToolbarHidden,
  markBoardBackupShown,
  saveBoard,
  saveTalks,
  getTidyPrefs,
  getBoardSpot,
  setBoardSpot,
  type BoardSpot,
  setTidyPrefs,
  type TidyPrefs,
  savePick,
  setBoardPaper,
  setPenStyle,
  setStampStyle,
  setTextStyle,
  setToolbarHidden,
  FilesBlockedError,
  StorageFullError,
  wasBoardBackupShown,
  liveBlob,
} from "@/lib/store";
import { BOARD_W, type BoardItem, type CurveKind, type Dash, type DecorPreset, type FrameItem, type InkItem, type Kit, type LineStyle, type LinkItem, type RoleStyles, type ShapeItem, type ShapeStyle, type TextRole, type PenStyle, type Pick, type Remark, type StampStyle, type StickerItem, type SystemFlow, type Talk, type TextItem, type TextLink, type TextStyle,
  type PlanTask,
  type TidyBy,
  type TidyMark,
  PickItem,
  PickMask,
  PickCrop,
  type StyleFont,
  type StyleImage,
  type StyleItem,
  type SystemPart,
} from "@/lib/types";
import { BoardDropper, ColorPick, SourceShow, type SourceAsk } from "./ColorSource";
import { fillOf } from "@/lib/shapeFill";
import SystemFace, { SYS, type UnlockPart } from "./SystemFace";
import MoodPick, { type MoodPlan } from "./MoodPick";
import CutDialog from "./CutDialog";
import { useMemberGate } from "./useMemberGate";
import { isPlain } from "@/lib/adjust";
import ZoomBar from "./ZoomBar";
import { cutBlob, useCut } from "./useCut";
import { moodBlob, useMood } from "./useMood";
import type { PickCut } from "@/lib/cut";
import type { Mood } from "@/lib/mood";
import { recolor } from "@/lib/recolor";
import type { Photo } from "@/lib/spotColor";
import SystemUpdateDialog from "./SystemUpdateDialog";
import { colorName, shownName } from "@/lib/colorNames";
import { fontsIn, pickRules, pickTone, sourcesOf } from "@/lib/systemDraft";
import { linkAt, linkLook, linkTarget, piecesOf, projectOf, safeHref, setLink, shiftLinks } from "@/lib/textLinks";
import LinkInput, { LinkLabel } from "./LinkInput";

/** 🧩 디자인 시스템 정리 규칙 (업데이트 ② · 틀로 정리): 겹치는 건 하나로 · 색은 진한 → 밝은 · 글꼴은 큰 것부터 · 로고 먼저 */
function tidySystem(p: { colors: string[]; names: string[]; fonts: StyleFont[]; rules: string[]; images: StyleImage[] }) {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const lum = (h: string) => {
    const [r, g, b] = rgb(h);
    return 0.299 * r + 0.587 * g + 0.114 * b;
  };
  const near = (a: string, b: string) => {
    const [x, y] = [rgb(a), rgb(b)];
    return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 24;
  };
  const cs: { c: string; n: string }[] = [];
  p.colors.forEach((c, i) => {
    if (!cs.some((x) => near(x.c, c))) cs.push({ c, n: shownName(p.names[i], c) });
  });
  cs.sort((a, b) => lum(a.c) - lum(b.c));
  const fk = new Set<string>();
  const fonts = p.fonts.filter((f) => {
    const k = `${f.font}-${f.weight}`;
    return fk.has(k) ? false : (fk.add(k), true);
  });
  fonts.sort((a, b) => b.size - a.size);
  const rk = new Set<string>();
  const rules = p.rules.filter((r) => {
    const k = r.replace(/[\s.·]/g, "");
    return !k || rk.has(k) ? false : (rk.add(k), true);
  });
  const ik = new Set<string>();
  const images = p.images.filter((im) => {
    const k = im.pickId ?? im.src.slice(-64);
    return ik.has(k) ? false : (ik.add(k), true);
  });
  images.sort((a, b) => Number(!!b.logo) - Number(!!a.logo));
  return { colors: cs.slice(0, 8).map((x) => x.c), names: cs.slice(0, 8).map((x) => x.n), fonts: fonts.slice(0, 4), rules: rules.slice(0, 6), images: images.slice(0, 5) };
}

const PAD = 40; // 판 가장자리 여백 (칸)
const GAP = 24; // 자동 줄 간격 (칸)
const AUTO_W = 200; // 자동으로 놓일 때 폭 (칸)
const MIN_W = 60; // 가장 작은 폭 (칸)
const MIN_TEXT = 40; // 글 상자 가장 작은 폭·높이 (칸)
const MIN_DECOR = 24; // 스티커 가장 작은 폭 · 테이프·밑줄 가장 얇은 두께 (칸)
const MIN_H = 800; // 좌표판 높이 (칸). 보이지 않는 기준일 뿐, 자료는 이 밖에도 놓여요 (D143)
const MAX_SIDE = 4000; // 한 개체의 가장 긴 변 (칸)
const ROAM = 4000; // 놓인 것에서 이만큼 더 멀리까지 돌아다닐 수 있어요 (칸, D143)
const HISTORY_MAX = 50;
/** 🔭 자동 정리처럼 화면까지 옮긴 일은, 되돌리면 보던 크기 · 자리도 돌아와요 (D397). 열쇠 = 기록에 든 보드 모습 */
type View = { z: number; x: number; y: number };
const viewsBack = new WeakMap<BoardItem[], View>();
const viewsAgain = new WeakMap<BoardItem[], View>();
const ZOOM_MIN = 0.1; // 전체 보기에서 많이 줄어들 수 있게 (D42)
const FLY_MS = 320; // 구역으로 날아가는 시간
const CLUSTER_GAP = 80; // 이만큼 가까우면 한 구역 (칸)
const MIN_FRAME = 80;
const ZOOM_MAX = 3;
const TYPING = "input, textarea, select, [contenteditable=true]";
const SAVE_DELAY = 400;

type MenuAct = "style" | "mood" | "unmood" | "cutout" | "uncut" | "photo" | "unmask" | "bin" | "original" | "unpack" | "multi" | "hide" | "open" | "edit" | "front" | "forward" | "backward" | "back" | "reset" | "turn0" | "delete" | "rename" | "zoomto" | "copy";
const ORDER: [string, MenuAct][] = [
  ["맨 앞으로", "front"],
  ["앞으로", "forward"],
  ["뒤로", "backward"],
  ["맨 뒤로", "back"],
];
const COPY: [string, MenuAct] = ["⧉ 복제하기 (Ctrl+D · Alt+끌기)", "copy"];
// 👁 숨기기 · 🔒 잠금은 레이어에서만 해요 (D214 · 피그마 · 포토샵처럼). Ctrl+Shift+H 단축키는 그대로
const MULTI: [string, MenuAct] = ["[:select:] 여러 개 선택에 추가·빼기 (Shift+클릭)", "multi"];
const STYLE: [string, MenuAct] = ["[:palette:] 스타일 추출", "style"];
const PICK_MENU: [string, MenuAct][] = [["열기", "open"], STYLE, ...ORDER, ["크기·돌리기 처음대로", "reset"], ["직접 나누기", "bin"], COPY, MULTI, ["[:trash:] 보드에서 빼기 (Delete)", "delete"]];
/** 폰: 손을 떼면 바로 화면이 바뀌는데(크게 보기 · 위쪽 막대), 뒤따라 만들어지는 마우스 누름이
    새로 그 자리에 온 것을 눌렀어요. 크게 보기는 바로 닫히고, 도형 대신 옆의 글이 골라졌어요 (D162) */
const eatAfterTouch = () => {
  const eat = (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault(); // 초점도 안 옮겨요
  };
  for (const t of ["mousedown", "click"] as const) {
    window.addEventListener(t, eat, { capture: true, once: true });
    setTimeout(() => window.removeEventListener(t, eat, true), 350);
  }
};

/** 🎨 분위기를 바꾼 사진에만: 원래 색으로 */
const unmood = (it: PickItem): [string, MenuAct][] => (it.mood ? [["[:palette:] 원래 색으로", "unmood"]] : []);

/** ✂️ 배경 지우기 (D370): 사진에만. 지운 사진은 이어서 고치거나 되살려요 */
const cutMenu = (it: PickItem, can: boolean): [string, MenuAct][] => (!can ? [] : it.cut ? [["배경 지우기 고치기", "cutout"], ["원래 배경으로", "uncut"]] : [["배경 지우기", "cutout"]]);

/** ◇ 마스크한 사진 (D161) */
const MASK_MENU: [string, MenuAct][] = [["사진 옮기기", "photo"], ["마스크 풀기", "unmask"], ...PICK_MENU.filter(([, act]) => act !== "reset")];
const num = (s?: string) => (s === undefined ? undefined : Number(s));
/** 누른 자리의 스티커 글 칸 · ☐ 칸 번호 (D101) */
const spotIn = (t: EventTarget) => {
  const on = t instanceof Element ? t.closest<SVGElement>("[data-word], [data-check]") : null;
  return { word: num(on?.dataset.word), check: num(on?.dataset.check) };
};
const TEXT_MENU: [string, MenuAct][] = [["글 수정", "edit"], STYLE, ...ORDER, ["돌리기 처음대로", "turn0"], COPY, MULTI, ["[:trash:] 삭제 (Delete)", "delete"]];
const DECOR_MENU: [string, MenuAct][] = [STYLE, ...ORDER, ["돌리기 처음대로", "turn0"], COPY, MULTI, ["[:trash:] 삭제 (Delete)", "delete"]];
/** 🎨 스타일 가이드 (D170) */
const STYLE_MENU: [string, MenuAct][] = [["[:palette:] 분위기 바꾸기", "mood"], ["이름 바꾸기", "rename"], ["⧉ 복제하기", "copy"], ...ORDER, ["[:trash:] 스타일 가이드 삭제 (자료는 남아요)", "delete"]];
const FRAME_MENU: [string, MenuAct][] = [["이름 바꾸기", "rename"], ["[:focus:] 이 구역 크게 보기", "zoomto"], COPY, MULTI, ["[:trash:] 구역 삭제 (안의 것은 남아요)", "delete"]];

type Box = { x: number; y: number; w: number; h: number };
export type Region = Box & { id: string; name: string; frame: boolean };

const inside = (it: Box, f: Box) => {
  const cx = it.x + it.w / 2;
  const cy = it.y + it.h / 2;
  return cx >= f.x && cx <= f.x + f.w && cy >= f.y && cy <= f.y + f.h;
};

const boundsOf = (list: Box[]): Box => {
  const x = Math.min(...list.map((b) => b.x));
  const y = Math.min(...list.map((b) => b.y));
  return { x, y, w: Math.max(...list.map((b) => b.x + b.w)) - x, h: Math.max(...list.map((b) => b.y + b.h)) - y };
};

type Pt = [number, number];
type LinkGeo = { d: string; mid: Pt; heads: string[] };

/** 🔗 두 칸 사이 선 모양 (보드 칸 단위). 가까운 옆면끼리 이어요 (D43) */
function linkGeo(a: Box, b: Box, shape: NonNullable<LinkItem["shape"]>, ends: "none" | "end" | "both", width: number, axis?: "x" | "y"): LinkGeo {
  const ca: Pt = [a.x + a.w / 2, a.y + a.h / 2];
  const cb: Pt = [b.x + b.w / 2, b.y + b.h / 2];
  const dx = cb[0] - ca[0];
  const dy = cb[1] - ca[1];
  const GAP = 8;
  let s: Pt, e: Pt, ds: Pt, de: Pt;
  // 꺾은선은 위아래로 떨어져 있으면 늘 위아래로 이어요 (D147)
  const apart = b.y >= a.y + a.h || a.y >= b.y + b.h;
  if (axis ? axis === "x" : shape === "elbow" ? !apart : Math.abs(dx) >= Math.abs(dy)) {
    const g = dx >= 0 ? 1 : -1;
    ds = [g, 0];
    de = [-g, 0];
    s = [g > 0 ? a.x + a.w + GAP : a.x - GAP, ca[1]];
    e = [g > 0 ? b.x - GAP : b.x + b.w + GAP, cb[1]];
  } else {
    const g = dy >= 0 ? 1 : -1;
    ds = [0, g];
    de = [0, -g];
    s = [ca[0], g > 0 ? a.y + a.h + GAP : a.y - GAP];
    e = [cb[0], g > 0 ? b.y - GAP : b.y + b.h + GAP];
  }
  if (b.w === 0 && b.h === 0) e = [b.x, b.y]; // 끄는 중 (손가락 끝)
  const k = Math.max(40, Math.hypot(e[0] - s[0], e[1] - s[1]) * 0.4);
  const c1: Pt = [s[0] + ds[0] * k, s[1] + ds[1] * k];
  const c2: Pt = [e[0] + de[0] * k, e[1] + de[1] * k];
  const curve = shape === "curve";
  const half: Pt = [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2];
  const bend: Pt[] = shape !== "elbow" ? [] : ds[0] ? [[half[0], s[1]], [half[0], e[1]]] : [[s[0], half[1]], [e[0], half[1]]];
  const d = curve ? `M${s[0]} ${s[1]}C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${e[0]} ${e[1]}` : `M${[s, ...bend, e].map((p) => p.join(" ")).join("L")}`;
  const mid: Pt = curve ? [(s[0] + 3 * c1[0] + 3 * c2[0] + e[0]) / 8, (s[1] + 3 * c1[1] + 3 * c2[1] + e[1]) / 8] : half;
  // 화살촉: 끝점에서 들어오는 방향으로
  const head = (tip: Pt, from: Pt) => {
    const L = Math.hypot(tip[0] - from[0], tip[1] - from[1]) || 1;
    const ux = (tip[0] - from[0]) / L;
    const uy = (tip[1] - from[1]) / L;
    const len = 10 + width * 2;
    const half = 5 + width;
    const bx = tip[0] - ux * len;
    const by = tip[1] - uy * len;
    return `${tip[0]},${tip[1]} ${bx - uy * half},${by + ux * half} ${bx + uy * half},${by - ux * half}`;
  };
  const heads: string[] = [];
  if (ends !== "none") heads.push(head(e, curve ? c2 : (bend[1] ?? s)));
  if (ends === "both") heads.push(head(s, curve ? c1 : (bend[0] ?? e)));
  return { d, mid, heads };
}

/** 🔭 구역 = ⌗ 이름 구역 + 가까이 모인 것끼리 자동 묶음 (D42) */
function regionsOf(items: BoardItem[], labelOf: (it: BoardItem) => string | null): Region[] {
  const frames = items.filter((it) => it.type === "frame");
  const named: Region[] = frames
    .map((f) => ({ id: f.id, name: f.type === "frame" ? f.name || "이름 없는 구역" : "", frame: true, x: f.x, y: f.y, w: f.w, h: f.h }))
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const loose = items.filter((it) => it.type !== "frame" && it.type !== "link" && !frames.some((f) => inside(it, f)));
  // (숨긴 것은 regionsOf에 넘기기 전에 빼요)
  // 가까운 것끼리 묶기 (서로 CLUSTER_GAP 안이면 같은 무리)
  const parent = loose.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  for (let i = 0; i < loose.length; i++)
    for (let j = i + 1; j < loose.length; j++) {
      const a = loose[i];
      const b = loose[j];
      const gapX = Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w));
      const gapY = Math.max(a.y - (b.y + b.h), b.y - (a.y + a.h));
      if (gapX < CLUSTER_GAP && gapY < CLUSTER_GAP) parent[root(i)] = root(j);
    }
  const groups = new Map<number, BoardItem[]>();
  loose.forEach((it, i) => groups.set(root(i), [...(groups.get(root(i)) ?? []), it]));
  const auto = [...groups.values()]
    .map((g) => ({ g, b: boundsOf(g.map(hullOf)) }))
    .sort((a, b) => a.b.y - b.b.y || a.b.x - b.b.x)
    .map(({ g, b }, n) => {
      // 이름: 첫 글 → 첫 픽 제목 → "구역 N"
      const sorted = [...g].sort((a, c) => a.y - c.y || a.x - c.x);
      const name = sorted.map(labelOf).find((t) => t) ?? `구역 ${n + 1}`;
      return { id: `auto-${sorted[0].id}`, name, frame: false, ...b };
    });
  return [...named, ...auto];
}

/** 🧹 자동 정리 모양 (D149 · D213): [모양, 모양 이름, 목적(크게), 작은 미리보기]. 목적을 먼저 보고 고르게 */
const TIDY = [
  ["grid", "그리드", "시안 비교", "grid"],
  ["tree", "트리", "프로젝트 구조 파악", "tree"],
  ["time", "타임라인", "작업 과정 보기", "time"],
  ["mind", "마인드맵", "아이디어 연결", "mind"],
  ["gallery", "갤러리", "전체 작업물 살펴보기", "gallery"],
  ["bento", "벤토", "대표 작업 돋보이게", "bento"],
  ["collage", "콜라주", "무드보드 만들기", "collage"],
  ["herring", "헤링본", "색감 · 패턴 · 분위기 탐색", "herring"],
] as const;

/** 🧹 정리 모양 작은 미리보기 (D213): 칸이 어떻게 놓이는지 그림으로 */
function TidyPeek({ how }: { how: (typeof TIDY)[number][3] }) {
  const box = (x: number, y: number, w: number, h: number, r = 0, k = 0) => <rect key={k} x={x} y={y} width={w} height={h} rx={1.5} transform={r ? `rotate(${r} ${x + w / 2} ${y + h / 2})` : undefined} />;
  const line = "stroke-gray-400";
  const parts: Record<typeof how, React.ReactNode> = {
    grid: [0, 1, 2].flatMap((c) => [0, 1].map((rw) => box(4 + c * 14, 4 + rw * 12, 11, 9, 0, c * 2 + rw))),
    tree: (
      <>
        <path d="M24 12v4M10 16h28M10 16v3M24 16v3M38 16v3" className={line} fill="none" strokeWidth={1.2} />
        {box(18, 3, 12, 8, 0, 1)}
        {[4, 18, 32].map((x, i) => box(x, 19, 12, 8, 0, i + 2))}
      </>
    ),
    time: (
      <>
        <path d="M3 22h42" className={line} fill="none" strokeWidth={1.2} />
        {[4, 15, 26, 37].map((x, i) => box(x, 9 + (i % 2) * 2, 8, 9, 0, i))}
      </>
    ),
    mind: (
      <>
        <path d="M24 15L9 7M24 15L39 7M24 15L9 24M24 15L39 24" className={line} fill="none" strokeWidth={1.2} />
        {box(18, 11, 12, 8, 0, 1)}
        {[[3, 3], [35, 3], [3, 20], [35, 20]].map(([x, y], i) => box(x, y, 10, 7, 0, i + 2))}
      </>
    ),
    gallery: [box(3, 8, 13, 14, 0, 1), box(18, 5, 12, 20, 0, 2), box(32, 8, 13, 14, 0, 3)],
    bento: [box(9, 2, 19, 17, 0, 1), box(30, 2, 9, 8, 0, 2), box(30, 11, 9, 8, 0, 3), box(9, 21, 9, 7, 0, 4), box(20, 21, 8, 7, 0, 5), box(30, 21, 9, 7, 0, 6)],
    collage: [box(4, 4, 16, 12, -8, 1), box(20, 6, 14, 18, 6, 2), box(31, 3, 13, 10, -4, 3), box(8, 17, 13, 9, 5, 4)],
    herring: [0, 1, 2, 3].map((i) => box(4 + i * 10, 6 + (i % 2) * 4, 9, 14, i % 2 ? 15 : -15, i)),
  };
  return (
    <svg viewBox="0 0 48 30" aria-hidden className="h-[30px] w-12 shrink-0 rounded-md bg-muted fill-gray-400">
      {parts[how]}
    </svg>
  );
}
const TILT_FIRST: Record<"gallery" | "herring", TidyLook> = { gallery: { tilt: 0, way: "sym" }, herring: { tilt: 15, way: "left" } };
const canTilt = (how?: TidyStyle): how is "gallery" | "herring" => how === "gallery" || how === "herring";

const PAPER = "#FAFAFA"; // 보드 처음 색
const PAPERS: [string, string][] = [
  [PAPER, "기본"],
  ["#FFFFFF", "하양"],
  ["#F6F0E4", "크림"],
  ["#E8F1FB", "하늘"],
  ["#EAF6EC", "연두"],
  ["#FBECEF", "분홍"],
  ["#262626", "먹"],
];

type Patch = Partial<Omit<TextItem, "type" | "id">> & Partial<Omit<ShapeStyle, "dash">> & { on?: boolean; line?: LineStyle; tidy?: boolean; name?: string; frame?: StickerItem["frame"] } & { shape?: LinkItem["shape"]; ends?: LinkItem["ends"]; dash?: boolean | Dash; label?: string; hidden?: boolean; flipX?: boolean; flipY?: boolean; opacity?: number; radius?: number; tints?: StickerItem["tints"] };

/** 보드에 저절로 놓이는 자료 원본. 지우면 다시 놓여서, 지우는 대신 숨겨요 (D89). Alt로 복제한 자료는 진짜로 지워요 (D88) */
const isOwn = (it?: BoardItem) => it?.type === "pick" && it.id === it.pickId;

/** ⧉ ids를 복제해요: 묶음 · 사이 연결선까지 (D88). idOf = 원래 id → 새 id */
function cloneItems(list: BoardItem[], ids: string[], by = 0): { list: BoardItem[]; idOf: Map<string, string> } {
  const withPin = (it: BoardItem) => it.type === "sticker" && !!it.pin && ids.includes(it.pin); // 🔖 찍힌 도장도 같이 (D90)
  const picked = list.filter((it) => (ids.includes(it.id) || withPin(it)) && it.type !== "link").sort((a, b) => a.z - b.z);
  const idOf = new Map(picked.map((it) => [it.id, crypto.randomUUID() as string]));
  const groups = new Map<string, string>();
  const top = Math.max(0, ...list.map((it) => it.z)) + 1;
  const copies = picked.map((it, i): BoardItem => {
    if (it.group && !groups.has(it.group)) groups.set(it.group, crypto.randomUUID());
    return { ...it, id: idOf.get(it.id)!, x: it.x + by, y: it.y + by, z: top + i, group: it.group && groups.get(it.group), ...(it.type === "sticker" && it.pin ? { pin: idOf.get(it.pin) ?? it.pin } : {}) };
  });
  const links = list.flatMap((l) =>
    l.type === "link" && idOf.has(l.from) && idOf.has(l.to) ? [{ ...l, id: crypto.randomUUID(), from: idOf.get(l.from)!, to: idOf.get(l.to)! }] : [],
  );
  return { list: [...list, ...copies, ...links], idOf };
}

/** ⌗ 구역을 다루면 안에 든 것도 같이 (D42) */
const kidsOf = (it: BoardItem | undefined, list: BoardItem[]) =>
  it?.type === "frame" ? list.filter((s) => s.type !== "frame" && s.type !== "link" && inside(s, it)) : [];

const minOf = (it: BoardItem) => (it.type === "pick" ? MIN_W : it.type === "text" ? MIN_TEXT : it.type === "frame" ? MIN_FRAME : it.type === "style" ? STYLE_MIN_W : MIN_DECOR);
const STYLE_MIN_W = 220; // 🎨 스타일 가이드 가장 좁은 폭 (HEX가 잘리지 않게) (D170)
const STYLE_W = 300;
/** 색 수에 맞춘 첫 폭: 5개는 한 줄, 6개 이상은 6열까지 (컬러칩 58 + 간격 8) */
const styleW = (n: number) => (n === 5 ? 350 : n >= 6 ? 420 : STYLE_W);

/** 칸을 지우면 그 칸에 이어진 🔗 선도 같이 지워요 (D43) */
const without = (list: BoardItem[], id: string) => list.filter((s) => s.id !== id && !(s.type === "link" && (s.from === id || s.to === id)));

/** 크기 손잡이: 비율 안 지키고 늘리는 칸 (글 · 테이프 · 형광펜 밑줄) */
const isFree = (it: BoardItem) => (it.type === "pick" && !!it.mask) || it.type === "text" || it.type === "style" || it.type === "tape" || it.type === "frame" || it.type === "shape" || (it.type === "ink" && !!it.free) || (it.type === "sticker" && !!stickerOf(it.name).free);
/** 🧩 낱개로 풀 수 있는 스티커 (D102): 이모지 · 도장 · 내 그림 · 선 그림은 빼고 */
const canUnpack = (it: BoardItem): it is StickerItem => it.type === "sticker" && !!stickerOf(it.name).slots && !isStamp(it.name);

type Drag =
  | {
      kind: "move";
      id: string;
      px: number;
      py: number;
      x: number;
      y: number;
      moved: boolean;
      kids?: { id: string; x: number; y: number }[];
      grouped?: boolean;
      base?: string[]; // Shift로 눌렀을 때 그 전에 고른 것 (안 끌고 떼면 넣기 · 빼기)
      sel?: string[]; // 같이 고른 칸들 (나 포함)
      copied?: boolean; // Alt로 복제했어요 (D88)
      word?: number; // 누른 스티커 글 칸 (D101)
      check?: number; // 누른 ☐ 칸
      held?: boolean; // 📱 길게 눌러 고른 뒤 이어서 끄는 중 — 안 끌고 떼도 열지 않아요 (D303)
    }
  | { kind: "size"; id: string; px: number; py: number; x: number; y: number; w: number; h: number; rotate: number; free: boolean; min: number; sx: number; sy: number } // sx · sy = 잡은 쪽 (-1 왼쪽 · 위, 0 가운데, 1 오른쪽 · 아래)
  | { kind: "turn"; id: string; cx: number; cy: number; from: number; rotate: number } // from = 잡은 쪽 각도
  | { kind: "round"; id: string; px: number; py: number; rotate: number; corner: number; four: [number, number, number, number]; max: number }; // ◜ 네모 둥글기 손잡이 (피그마처럼, 2026-12-22)

/** 놓인 칸 + 아직 안 놓인 픽을 줄지어 붙인 목록 */
/** 디자인 시스템 칸 아래 정리 (D286): 칸 안쪽 여백 선 사이를 높이 같은 줄로 채워요. 덜 찬 마지막 줄은 기본 높이로 가운데 */
const SYS_INSET = 48; // 디자인 시스템 칸 안쪽 양옆 여백 (D285 · sampleDrawer와 같은 값)
const SYS_GAP = 24; // 그림 사이 = 줄 사이 = 칸과 첫 줄 사이 (보드 배치 규칙 D287: 그림 사이 24)
const SYS_ROW_H = 240; // 줄 기본 높이 · 최대 320
type Spot = { x: number; y: number; w: number; h: number };
function underSystem(sys: Spot, rest: Pick[], ratioOf: (p: Pick) => number): BoardItem[] {
  const x0 = sys.x + SYS_INSET, span = sys.w - SYS_INSET * 2;
  const out: BoardItem[] = [];
  let y = sys.y + sys.h + SYS_GAP;
  let row: { p: Pick; r: number }[] = [];
  const put = (full: boolean) => {
    if (!row.length) return;
    const sumR = row.reduce((a, b) => a + b.r, 0), gaps = SYS_GAP * (row.length - 1);
    const h = full ? Math.min(320, (span - gaps) / sumR) : SYS_ROW_H;
    const used = sumR * h + gaps;
    let x = x0 + (full && h < 320 ? 0 : (span - used) / 2);
    for (const { p, r } of row) {
      const w = Math.round(r * h);
      out.push({ id: p.id, type: "pick", pickId: p.id, x: Math.round(x), y: Math.round(y), w, h: Math.round(h), rotate: 0, z: 0 });
      x += w + SYS_GAP;
    }
    y += Math.round(h) + SYS_GAP;
    row = [];
  };
  for (const p of rest) {
    const r = Math.min(3, Math.max(0.4, ratioOf(p))); // 너무 길쭉한 그림은 줄을 혼자 차지하지 않게
    row.push({ p, r });
    const sumR = row.reduce((a, b) => a + b.r, 0);
    if (sumR * SYS_ROW_H + SYS_GAP * (row.length - 1) >= span) put(true);
  }
  put(false);
  return out;
}

/**
 * 넓은 화면 (D365): 디자인 시스템 칸 옆에 두 줄, 나머지는 그 아래 전체 폭으로. 세로로 쌓지 않아서 한 화면에서 크게 보여요
 * 줄마다 높이를 맞춰 양 끝이 딱 떨어져요. 가로 ÷ 세로가 WIDE에 가깝고 줄 높이가 고른 나눔을 골라요. 자료가 적으면 null (아래로 한두 줄이면 충분해요)
 */
const WIDE = 2.6;
function besideSystem(sys: Spot, rest: Pick[], ratioOf: (p: Pick) => number, { lines = [2], way = "se" as SystemFlow } = {}): BoardItem[] | null {
  if (!rest.length) return null;
  const all = rest.map((p) => ({ p, r: Math.min(3, Math.max(0.4, ratioOf(p))) }));
  type Cell = (typeof all)[number];
  const sum = (l: Cell[]) => l.reduce((a, b) => a + b.r, 0);
  const gaps = (l: Cell[]) => SYS_GAP * (l.length - 1);
  /** 순서는 그대로, 줄마다 폭의 합이 비슷하게 k줄로 */
  const split = (l: Cell[], k: number) => {
    const rows: Cell[][] = Array.from({ length: k }, () => []);
    const total = sum(l);
    let run = 0;
    for (const c of l) {
      rows[Math.min(k - 1, Math.floor(((run + c.r / 2) / total) * k))].push(c);
      run += c.r;
    }
    return rows;
  };
  let best: { score: number; side: Cell[][]; sideW: number; low: Cell[][]; w: number } | null = null;
  const few = rest.length < 4; // 한두 장이면 한 줄
  const only = way === "e" || way === "w";
  const tall = only ? [1, 1.25, 1.5, 1.75, 2, 2.5] : [1]; // 옆만 쓸 때는 칸보다 길어져도 돼요
  for (const line of few ? [1] : lines) for (const t of tall) for (let n = few || only ? rest.length : 4; n <= rest.length; n++) {
    const side = split(all.slice(0, n), line);
    if (side.some((l) => !l.length)) continue;
    // 줄 높이 + 사이 = 칸 높이가 되는 폭
    const sideW = (sys.h * t - SYS_GAP * (line - 1) + side.reduce((a, l) => a + gaps(l) / sum(l), 0)) / side.reduce((a, l) => a + 1 / sum(l), 0);
    const w = sys.w + SYS_GAP + sideW;
    for (let k = n === rest.length ? 0 : 1; k <= 12; k++) {
      if ((n === rest.length) !== (k === 0)) break;
      const low = k ? split(all.slice(n), k) : [];
      if (low.some((l) => !l.length)) break;
      const hs = [...side.map((l) => (sideW - gaps(l)) / sum(l)), ...low.map((l) => (w - gaps(l)) / sum(l))];
      const h = sys.h * t + low.reduce((a, l) => a + SYS_GAP + (w - gaps(l)) / sum(l), 0);
      const score = Math.abs(Math.log(w / h / WIDE)) * 2 + Math.log(Math.max(...hs) / Math.min(...hs));
      if (!best || score < best.score) best = { score, side, sideW, low, w };
    }
  }
  if (!best) return null;
  const out: BoardItem[] = [];
  const put = (l: Cell[], x0: number, y: number, w: number) => {
    const h = (w - gaps(l)) / sum(l);
    let x = x0;
    for (const { p, r } of l) {
      out.push({ id: p.id, type: "pick", pickId: p.id, x: Math.round(x), y: Math.round(y), w: Math.round(x + r * h) - Math.round(x), h: Math.round(y + h) - Math.round(y), rotate: 0, z: 0 });
      x += r * h + SYS_GAP;
    }
    return y + h + SYS_GAP;
  };
  let y = sys.y;
  for (const l of best.side) y = put(l, sys.x + sys.w + SYS_GAP, y, best.sideW);
  y = sys.y + sys.h + SYS_GAP;
  for (const l of best.low) y = put(l, sys.x, y, best.w);
  // 왼쪽 · 위쪽이면 뒤집어요: 옆 자료는 칸 왼쪽으로, 남은 줄은 칸 위로
  const end = sys.x + best.w, n = best.side.flat().length, foot = Math.max(...out.map((it) => it.y + it.h));
  out.forEach((it, i) => {
    if (way.includes("w")) it.x += Math.round(i < n ? sys.x - SYS_GAP - end : sys.x + sys.w - end);
    if (way.includes("n") && i >= n) it.y += Math.round(sys.y - SYS_GAP - foot);
  });
  return out;
}

const inFrame = (f: FrameItem, it: BoardItem) => it.x >= f.x && it.y >= f.y && it.x + it.w <= f.x + f.w && it.y + it.h <= f.y + f.h;
const touches = (a: BoardItem, b: BoardItem) => a.x < b.x + b.w + SYS_GAP / 2 && b.x < a.x + a.w + SYS_GAP / 2 && a.y < b.y + b.h + SYS_GAP / 2 && b.y < a.y + a.h + SYS_GAP / 2;
/** 칸 옆으로 펼치되, 칸 밖에 놓아 둔 것과 겹치면 null (2026-12-29: 위에 디자인 시스템을 하나 더 두어도 넓게) */
function spread(sys: FrameItem, kept: BoardItem[], rest: Pick[], ratioOf: (p: Pick) => number): BoardItem[] | null {
  const others = kept.filter((it) => it.type !== "link" && it.id !== sys.id && !inFrame(sys, it));
  const base = column(sys, others);
  if (base) return besideSystem(base, rest, ratioOf, { lines: linesOf(base, sys, sys.flow), way: sys.flow });
  const made = besideSystem(sys, rest, ratioOf, { way: sys.flow });
  return made && !made.some((m) => others.some((o) => touches(m, o))) ? made : null;
}
const linesOf = (base: Spot, sys: Spot, way?: SystemFlow) => (way === "e" || way === "w" ? [2, 3, 4, 5, 6] : base.h > sys.h ? [2, 3, 4] : [2]);
/** 위 · 아래로만: 디자인 시스템 가운데에 맞춰 양옆으로 넓은 줄. 화면에 크게 보이는 폭을 골라요 */
function rowsSystem(sys: Spot, rest: Pick[], ratioOf: (p: Pick) => number, up: boolean): BoardItem[] {
  const made = [1, 1.25, 1.5, 2, 2.5].map((k) => {
    const list = underSystem({ ...sys, x: sys.x - (sys.w * (k - 1)) / 2, w: sys.w * k }, rest, ratioOf);
    const h = Math.max(...list.map((it) => it.y + it.h)) - sys.y;
    return { list, h, score: Math.abs(Math.log((sys.w * k) / h / 2)) };
  }).sort((a, b) => a.score - b.score)[0];
  const lift = made.h + SYS_GAP; // 맨 아랫줄이 칸 바로 위에
  if (up) for (const it of made.list) it.y -= Math.round(lift);
  return made.list;
}
/** 모서리만: 옆과 위아래를 비우고 디자인 시스템의 대각선 자리에 한 덩이로 */
function cornerSystem(sys: Spot, rest: Pick[], ratioOf: (p: Pick) => number, way: SystemFlow): BoardItem[] {
  const made = [1, 1.25, 1.5, 2, 2.5, 3].map((k) => {
    const list = underSystem({ ...sys, w: sys.w * k }, rest, ratioOf);
    const box = boundsOf(list);
    return { list, box, score: Math.abs(Math.log((sys.w + SYS_GAP + box.w) / (sys.h + SYS_GAP + box.h) / 2)) };
  }).sort((a, b) => a.score - b.score)[0];
  const { box } = made;
  const dx = way.includes("e") ? sys.x + sys.w + SYS_GAP - box.x : sys.x - SYS_GAP - box.w - box.x;
  const dy = way.includes("s") ? sys.y + sys.h + SYS_GAP - box.y : sys.y - SYS_GAP - box.h - box.y;
  for (const it of made.list) [it.x, it.y] = [Math.round(it.x + dx), Math.round(it.y + dy)];
  return made.list;
}
/** 이미 놓인 것들 바로 아래 자리 (새 자료가 겹치지 않게) */
const below = (sys: FrameItem, kept: BoardItem[]): Spot => ({ x: sys.x, y: sys.y, w: sys.w, h: Math.max(...kept.filter((it) => it.type !== "link").map((it) => it.y + it.h)) - sys.y });
/** 칸 위아래에 놓은 것(디자인 시스템을 하나 더 …)까지 한 기둥으로. 옆으로 퍼져 있으면 null */
function column(sys: FrameItem, others: BoardItem[]): Spot | null {
  const all = [sys, ...others];
  const x = Math.min(...all.map((o) => o.x)), y = Math.min(...all.map((o) => o.y));
  const w = Math.max(...all.map((o) => o.x + o.w)) - x, h = Math.max(...all.map((o) => o.y + o.h)) - y;
  return w <= sys.w * 1.2 && h <= sys.h * 5 ? { x, y, w, h } : null;
}
/** 예전에 세로로 쌓인 채 저장된 보드: 하나도 옮기지 않았고 그 위에 올려 둔 것도 없을 때만 넓게 다시 펼쳐요. 손댄 보드는 null */
function respread(all: BoardItem[], picks: Pick[], ratioOf: (p: Pick) => number): BoardItem[] | null {
  const sys = all.find((it): it is FrameItem => it.type === "frame" && it.name === "디자인 시스템");
  if (!sys) return null;
  const had = new Map(all.flatMap((it) => (it.type === "pick" && !inFrame(sys, it) ? [[it.pickId, it] as const] : [])));
  const placed = picks.filter((p) => had.has(p.id));
  if (!placed.length || had.size !== all.filter((it) => it.type === "pick" && !inFrame(sys, it)).length) return null;
  const stack = underSystem(sys, placed, ratioOf);
  const near = (a: number, b: number) => Math.abs(a - b) <= 1;
  if (!stack.every((s) => { const it = had.get((s as PickItem).pickId)!; return !it.rotate && !it.locked && near(s.x, it.x) && near(s.y, it.y) && near(s.w, it.w) && near(s.h, it.h); })) return null;
  const kept = all.filter((it) => it.type !== "pick" || inFrame(sys, it));
  if (kept.some((o) => o.type !== "link" && o.id !== sys.id && !inFrame(sys, o) && stack.some((s) => touches(s, o)))) return null;
  const inside = new Set(kept.map((it) => (it.type === "pick" ? it.pickId : "")));
  const made = spread(sys, kept, picks.filter((p) => !inside.has(p.id)), ratioOf);
  if (!made) return null;
  return [...kept, ...made.map((m) => { const it = had.get((m as PickItem).pickId); return it ? { ...it, x: m.x, y: m.y, w: m.w, h: m.h } : m; })];
}

function arrange(saved: BoardItem[], picks: Pick[], ratioOf: (p: Pick) => number, fill = true, wide = false): BoardItem[] {
  const ids = new Set(picks.map((p) => p.id));
  const all = saved.filter((it) => it.type !== "pick" || ids.has(it.pickId));
  if (!fill) return all; // 🗂 더한 보드: 보낸 것만 (자료가 저절로 놓이는 건 첫 보드뿐)
  const down = all.some((it) => it.type === "frame" && it.name === "디자인 시스템" && (it.flow === "n" || it.flow === "s" || it.corner)); // 위 · 아래 · 모서리를 직접 골랐어요
  const wider = wide && !down && respread(all, picks, ratioOf);
  if (wider) return wider;
  const kept = all;
  const placed = new Set(kept.map((it) => (it.type === "pick" ? it.pickId : "")));
  const rest = picks.filter((p) => !placed.has(p.id));
  if (rest.length === 0) return kept;
  let y = kept.length ? Math.max(...kept.map((it) => it.y + it.h)) + GAP * 2 : PAD;
  // 보통은 왼쪽 끝부터. 놓인 것이 모두 멀리 있으면 그 아래에 이어 놓아요 (D143)
  const minX = kept.length ? Math.min(...kept.filter((it) => it.type !== "link").map((it) => it.x)) : PAD;
  const left = Number.isFinite(minX) && (minX < 0 || minX > BOARD_W) ? minX : PAD;
  // 📐 예시 보드(맨 위 '디자인 시스템' 칸)면 그 칸 아래를 반듯하게 (사용자 2026-12-21, D286)
  //    줄마다 높이 같게 · 줄 양 끝 = 칸 안쪽 여백 선(D285의 48) · 그림 사이 · 줄 사이 · 칸과 첫 줄 사이 모두 24.
  //    묶기(작업물별)는 하지 않아요 — 묶는 방식은 [정리하기]에서 사용자가 골라요
  const sys = kept.find((it): it is FrameItem => it.type === "frame" && it.name === "디자인 시스템");
  if (sys) return [...kept, ...((wide && !down && spread(sys, kept, rest, ratioOf)) || underSystem(below(sys, kept), rest, ratioOf))];
  const cols = wide && !kept.length ? Math.ceil(Math.sqrt(rest.length * WIDE)) : 0; // 빈 보드에 처음 놓일 때: 옆으로 넓게 (D365)
  const room = Math.max(BOARD_W - PAD * 2, cols * (AUTO_W + GAP) - GAP);
  let x = left;
  let rowH = 0;
  const out = [...kept];
  for (const p of rest) {
    const w = AUTO_W;
    const h = Math.round(Math.min(Math.max(w / ratioOf(p), 110), 320));
    if (x + w > left + room) {
      x = left;
      y += rowH + GAP;
      rowH = 0;
    }
    out.push({ id: p.id, type: "pick", pickId: p.id, x, y, w, h, rotate: 0, z: 0 });
    x += w + GAP;
    rowH = Math.max(rowH, h);
  }
  return out;
}

const BAR_H = 36; // 위쪽 막대 한 줄

export default function Board({
  drawerId,
  name,
  picks,
  people,
  onView,
  boardKey, tabs, onOpen, onExport, onSnap, snapImage, tabRow,
  focus, toolSlot}: {
  boardKey?: string; // 🗂 더한 보드면 프로젝트id#보드id (없으면 첫 보드)
  tabs: BoardTab[]; // 보낼 수 있는 보드들
  snapImage?: boolean; // 📸 사진도 찍을지 (아니면 놓인 것만)
  onSnap?: (items: BoardItem[], b: Blob | null) => void; // 📸 안 보이게 펼쳐서 읽기만 할 때 (프로젝트 내보내기): 저절로 놓인 자료까지 화면 그대로 돌려줘요
  tabRow?: (paper: string) => ReactNode; // 🗂 보드 창 바로 위에 붙는 탭 줄 (브라우저 탭처럼 · 지금 탭은 보드 배경색)
  onExport: () => void; // 📤 이 보드를 파일로 (BoardDesk가 만들어요)
  onOpen: (key: string) => void; // 다른 보드 열기
  toolSlot?: HTMLElement | null; // 🗺️ PC: 보드 버튼을 탭 줄 오른쪽으로 (2026-12-27 시안)
  focus?: string; // 🔎 찾기에서 눌러 왔을 때 그 칸 · 말풍선 id (D240): 화면을 옮기고 잠깐 반짝여요
  drawerId: string;
  name: string; // 🖼️ 이미지 파일 이름에 (D95)
  people: string[]; // 💬 누구 말인지 고를 담당자 (D86)
  picks: Pick[];
  onView: (p: Pick) => void;
}) {
  const at = boardKey ?? drawerId;
  const first = at === drawerId;
  const { can: memberCan, ask: memberAsk } = useMemberGate(drawerId); // 🔑 로그인하면 열리는 기능 (D376)
  const clip = useClip();
  // 📦 프로젝트 화면이 먼저 읽어 넘겨준 보드면, 회색 화면 없이 바로 그려요 (D280)
  const [ready] = useState(() => peekReady<Awaited<ReturnType<typeof getBoard>>>(`board ${at}`));
  const [saved, setSaved] = useState<BoardItem[] | null>(() => (ready ? upgradeNotes(ready.items) : null)); // null = 불러오는 중
  const [past, setPast] = useState<BoardItem[][]>([]);
  const [future, setFuture] = useState<BoardItem[][]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [editing, setEditing] = useState<string | null>(null); // 글을 쓰는 중인 칸
  const [cellPick, setCellPick] = useState<{ id: string; at: number[] } | null>(null); // ▦ 표에서 고른 칸 (D105)
  const gridFrom = useRef<BoardItem[] | null>(null); // 표 줄을 끌기 전 모습
  const [tinting, setTinting] = useState<{ id: string; keys: string[] } | null>(null); // 🎨 조각 색을 바꾸는 중 (D109)
  const [tintMany, setTintMany] = useState(false); // 조각을 여러 개 고르기
  const [wording, setWording] = useState<{ id: string; at: number } | null>(null); // ✍️ 글씨를 고치는 중인 스티커 (D101)
  const [draft, setDraft] = useState("");
  const [draftLinks, setDraftLinks] = useState<TextLink[]>([]); // 🔗 쓰는 중인 글의 링크
  const [askLink, setAskLink] = useState(0); // 🔗 Ctrl+K로 객체 링크 칸 열기
  const [style, setStyle] = useState<TextStyle>(DEFAULT_TEXT_STYLE); // 마지막 글 모양 (D39)
  const [width, setWidth] = useState(0);
  const [recent, setRecent] = useState<DecorPreset[]>([]); // [＋ 꾸미기] → [최근]
  const [tool, setTool] = useState<Tool>("select"); // 🧰 쥐고 있는 도구 (D41)
  const [edit, setEdit] = useState(false); // ✏️ 편집하기 (D74). 꺼져 있으면 배치가 잠겨요
  const [openMine, setOpenMine] = useState(0); // ➜ 스티커 상자 [내 것] 바로 열기 (D181)
  const [shape, setShape] = useState<ShapeStyle>(DEFAULT_SHAPE);
  const [eraseBy, setEraseBy] = useState<EraseBy>("whole"); // 🧽 통째로 · 한 변만 (D166)
  const [facing, setFacing] = useState<{ ids: string[]; plan: Plan; steps: FaceStep[]; brush: Brush; back?: [number, number, number] } | null>(null); // ◇ 면 나누기 (D165). back = 들어가기 전 화면
  const twice = useRef<{ at: number; x: number; y: number; ids: string[]; on: boolean }>({ at: 0, x: 0, y: 0, ids: [], on: false }); // 고른 도형을 두 번 눌렀나요?
  const [rubbed, setRubbed] = useState<string[]>([]); // 🧽 문지르는 중인 선 (떼면 지워요)
  const [stamp, setStamp] = useState<StampStyle>(DEFAULT_STAMP); // 🔖 (D90)
  const [kitting, setKitting] = useState<{ items: BoardItem[]; left: number } | null>(null); // ⭐ 묶음 저장 창 (D99)
  const [tidying, setTidying] = useState(false); // 🧹 자동 정리 중 (D144)
  const [naming, setNaming] = useState<string[] | null>(null); // 🧹 직접 나눌 이름을 붙이는 자료 (D152)
  const [trial, setTrial] = useState<{ items: BoardItem[]; zoom: number; x: number; y: number } | null>(null); // 🧹 [적용] 누르기 전: 정리하기 전의 보드와 보던 자리 (D154)
  const [tidySet, setTidySet] = useState<string | null>(null); // 기울기 막대가 다루는 묶음 (D149)
  const [tidyPrefs, setPrefs] = useState<TidyPrefs>({});
  useEffect(() => {
    void getTidyPrefs().then(setPrefs, () => {});
  }, []);
  const tasksRef = useRef<PlanTask[]>([]);
  const looksRef = useRef(new Map<string, string>()); // 색 순서 (자료 id → 지문)
  const tiltAt = useRef(0); // 막대를 끄는 동안은 되돌리기 한 번으로
  const [photoing, setPhotoing] = useState<{ id: string; live?: PickMask } | null>(null); // ◇ 마스크 안의 사진을 옮기는 중 (D161)
  const [grip, setGrip] = useState<{ id: string; kind: "size" | "turn" } | null>(null); // 지금 크기 바꾸기 · 돌리기 중 (숫자를 보여 줘요)
  const lastTap = useRef({ id: "", at: 0 });
  const toldTwice = useRef(false);
  const [shooting, setShooting] = useState(false); // 🖼️ 이미지로 저장 창 (D95)
  const [wipe, setWipe] = useState(false); // 🔖 − 찍힌 도장 지우기 (D93)
  const [talks, setTalks] = useState<Talk[]>([]); // 💬 말풍선 (D86)
  const talksRef = useRef<Talk[]>([]); // 저장할 최신 목록
  const [talking, setTalking] = useState<Talking | null>(null); // 열린 말풍선
  const [talkWho, setTalkWho] = useState("나");
  const [talkShow, setTalkShow] = useState<TalkShow>("open");
  const endTalk = useRef(() => {}); // 떠날 때 쓰던 의견 마무리용
  const [unsaved, setUnsaved] = useState<BoardItem[] | null>(null); // 저장하지 못한 보드 (D158)
  const [hintDo, setHintDo] = useState<{ label: string; run: () => void } | null>(null); // 안내 옆 단추
  const [hint, setHint] = useState(""); // 잠깐 뜨는 안내
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fresh = useRef<string | null>(null); // 방금 만들어 아직 안 쓴 글상자 (D75)
  const blankTap = useRef(false); // 편집 중 빈 곳을 그냥 누르면 글상자
  const dragHinted = useRef(false); // 끌기 안내는 한 번만
  const tap = useRef<{ id: string | null; check?: number; x: number; y: number; moved: boolean } | null>(null); // 평소: 누름인지 끌기인지
  const press = useRef<{ timer: number; at: number }>({ timer: 0, at: 0 }); // 📱 길게 누르기 (D303)
  const [spaceHand, setSpaceHand] = useState(false); // 스페이스바를 누르는 동안 손바닥
  const [dockHidden, setDockHidden] = useState(false);
  const [note, setNote] = useState<NoteChoice>({ bg: NOTE_COLORS[0][0] });
  const [dockOpen, setDockOpen] = useState(false); // 도구 막대 펼침
  const [panning, setPanning] = useState(false);
  const [zoom, setZoom] = useState(1);
  const touch = useTouch();
  const docked = useDocked(); // 🎛 꾸미기 패널: PC · 폰 가로 = 보드 옆에 붙이기, 폰 세로 = 엣지 패널 (2026-12-25)
  const [edgeOpen, setEdgeOpen] = useState(false);
  const [boxH, setBoxH] = useState(0);
  const barRef = useRef<HTMLDivElement>(null); // 위쪽 막대 (글 · 도형을 고르면 여러 줄이 돼요)
  const [barMore, setBarMore] = useState(0); // 막대가 한 줄보다 커진 만큼 (D75)
  const [boxTop, setBoxTop] = useState(260); // 페이지 맨 위에서 보드 창까지 (창이 화면 끝에 딱 맞게) // 보드 창 높이 (화면 높이에 맞춤, D42)
  const [overview, setOverview] = useState(false); // 🔭 전체 보기 중 (구역 이름표가 떠요)
  const [renaming, setRenaming] = useState<string | null>(null); // 이름 바꾸는 중인 구역
  const [colorAsk, setColorAsk] = useState<SourceAsk | null>(null); // 🎯 색 출처 보기 · 색 뽑기
  const colorBack = useRef<{ zoom: number; ox: number; oy: number } | null>(null); // 사진을 크게 보기 전 화면
  const [moodSlot, setMoodSlot] = useState<HTMLElement | null>(null); // 분위기 바꾸기가 들어갈 자리 (오른쪽 칸 또는 떼어 놓은 창)
  const [moodAsk, setMoodAsk] = useState<string | null>(null); // 🎨 분위기 바꾸기를 연 디자인 시스템
  const [moodLive, setMoodLive] = useState<MoodPlan | null>(null); // 고르는 동안의 미리 보기
  const [colorLive, setColorLive] = useState<string | null>(null); // 동그라미를 끄는 동안의 색
  const [sysAsk, setSysAsk] = useState<string | null>(null); // 🧩 [업데이트] 창을 띄운 디자인 시스템 틀
  const [linkDraft, setLinkDraft] = useState<{ from: string; x: number; y: number } | null>(null); // 🔗 잇는 중
  const [labeling, setLabeling] = useState<string | null>(null); // 🔗 선 글 쓰는 중
  const [roles, setRoles] = useState<RoleStyles>(() => fillRoles()); // 🅰️ 공통 역할 스타일 (D48)
  const [drawerRoles, setDrawerRolesState] = useState<RoleStyles | null>(null); // 이 드로어만 따로 (없으면 공통)
  const [multi, setMulti] = useState<string[]>([]); // ☑ 여러 개 고른 칸들 (D45)
  // 📱 Shift가 없는 폰 · 태블릿: 메뉴의 [여러 개 고르기에 넣기]를 한 번 쓰면, 그다음은 누르는 것마다 넣고 빼요 (D170)
  const [adding, setAdding] = useState(false);
  const [marquee, setMarquee] = useState<{ x0: number; y0: number; x1: number; y1: number; add: boolean } | null>(null);
  const [layersOpen, setLayersOpen] = useState(false); // ▤ 레이어 목록 (D44)
  const [hoverLink, setHoverLink] = useState<string | null>(null); // 🔗 마우스가 올라간 선 (⊖ · Delete)
  const hoverTimer = useRef<number | null>(null);
  const [frameDraft, setFrameDraft] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [off, setOff] = useState({ x: 0, y: 0 }); // 확대했을 때 안쪽 판이 밀린 만큼 (px)
  // 🎛 패널 열고 닫기 (2026-12-25): 열기 전 자리 · 옮긴 자리 · 그때 배율 / 마지막으로 본 보드 칸 넓이
  const [panelBack, setPanelBack] = useState<{ from: { x: number; y: number }; to: { x: number; y: number }; zoom: number } | null>(null);
  const [seenW, setSeenW] = useState(0);
  const [keptZoom, setKeptZoom] = useState(false); // 고른 것 때문에 패널이 펼쳐져서 배율을 그대로 둔 중인지
  const [pen, setPen] = useState<PenStyle>({ brush: "pencil", size: 8, color: INK_COLORS[0][0] });
  const [paper, setPaper] = useState<string | undefined>(ready?.paper); // 🎨 보드 배경색 (D84)
  const [dots, setDots] = useState(!ready?.noDots); // 배경 도트 (D87)
  const [live, setLive] = useState<number[] | null>(null); // 지금 긋고 있는 점들 (보드 칸)
  const [neat, setNeat] = useState<Neat | null>(null); // 꾹 눌러 반듯해진 모습 (D83)
  const drawn = useRef<number[]>([]);
  const hold = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const trying = useRef(false); // 🎁 [예시로 체험하기]로 왔어요
  const [backupAsk, setBackupAsk] = useState<"" | "ask" | "busy" | "done" | "fail">(""); // 처음 꾸밀 때 한 번 (D39 ②)
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null); // 확대·밀림이 들어간 안쪽 판
  const zoomRef = useRef<(factor: number, cx: number, cy: number) => void>(() => {});
  const wheelRef = useRef<(e: WheelEvent) => boolean>(() => false);
  const fingers = useRef(new Map<number, { x: number; y: number }>()); // 빈 곳을 누른 손가락들
  const pinch = useRef<{ d: number; z: number; bx: number; by: number } | null>(null);
  const viewRef = useRef({ zoom: 1, ox: 0, oy: 0 });
  const flyAnim = useRef<number | null>(null);
  const drag = useRef<Drag | null>(null);
  const before = useRef<BoardItem[] | null>(null); // 끌기 시작 전 모습 (실행 취소용)
  const justDragged = useRef(false); // 방금 끌었거나 손으로 열었으면 뒤따르는 클릭은 무시
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<BoardItem[] | null>(null);
  const keepRef = useRef<(last: BoardItem[] | null) => void>(() => {});
  const finishRef = useRef<() => BoardItem[] | null>(() => null); // 떠날 때 쓰던 글 마무리용
  const areaRef = useRef<HTMLTextAreaElement>(null); // 지금 글을 쓰는 칸 (D72)
  const caretTo = useRef<number | null>(null); // 글을 바꾼 뒤 깜빡이는 자리
  const ratioOf = useRatios(picks);

  useEffect(() => {
    let alive = true;
    const pre = peekReady<Awaited<ReturnType<typeof getBoard>>>(`board ${at}`);
    dropReady(`board ${at}`); // 다음에 열 때는 새로 읽어요
    // ⏳ 회색 화면이 기다리는 읽기는 세요 (D280) · 내 스티커 · 글꼴도 먼저 꺼내 둬요 (D100)
    (pre ? Promise.all([pre, loadMyThings()]) : Promise.all([loadStep(getBoard(at), `board ${at}`), loadStep(loadMyThings(), "my-things")]))
      .then(([b]) => {
        if (!alive) return;
        if (!pre) setSaved(upgradeNotes(b.items));
        setPaper(b.paper);
        setDots(!b.noDots);
        talksRef.current = b.comments ?? [];
        setTalks(b.comments ?? []);
        const back = takeEdit(drawerId); // 🔑 편집하다 로그인하고 왔으면 편집 그대로 (D397)
        const mine = sessionStorage.getItem(OPEN_MINE) === "1"; // ➜ [스티커로 만들기 › 보러 가기] (D181)
        if (mine) sessionStorage.removeItem(OPEN_MINE);
        const kept = back?.sel.filter((x) => b.items.some((it) => it.id === x && !it.hidden)) ?? []; // 고르던 자료도 다시 골라 둬요
        if (back?.go) setGoOn(back.go);
        trying.current = !!back?.go?.try;
        if (kept.length === 1) setActive(kept[0]);
        else if (kept.length) setMulti(kept);
        setEdit(!!back || mine || b.items.length === 0 || !!desks.get(drawerId)?.edit); // 아직 안 꾸민 보드는 바로 편집 (D74) · 편집하다 탭을 바꿨으면 이어서
        const m = memory.get(at); // 🗂 탭을 오가도 되돌리기가 이어지게. 그사이 다른 데서 바뀌었으면 안 써요
        if (m && JSON.stringify(m.last) === JSON.stringify(b.items)) {
          setPast(m.past);
          setFuture(m.future);
        } else memory.delete(at);
        if (mine) setOpenMine(Date.now());
      })
      .catch(() => alive && setSaved([]));
    getDrawerTextRoles(drawerId)
      .then((r) => alive && setDrawerRolesState(r ? fillRoles(r) : null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [drawerId, at]);

  // 🎁 예시를 만드는 중에 보드를 열었으면, 다 만들어진 순간 한 번 더 읽어요 (D282)
  // 예시 만들기는 맨 끝에 보드(디자인 시스템 칸)를 저장해서, 먼저 연 보드는 새로고침 전까지 사진만 보였어요
  useEffect(() => {
    let alive = true;
    let building = false;
    const check = async () => {
      const d = await peekDrawer(drawerId).catch(() => undefined);
      if (!alive || !d) return;
      if (d.building) {
        building = true;
        return;
      }
      if (!building) return;
      building = false;
      if (pending.current) return; // 그사이 내가 고친 게 있으면 덮지 않아요
      const b = await getBoard(at).catch(() => null);
      if (!alive || !b?.items.length) return;
      setSaved(upgradeNotes(b.items));
      setPaper(b.paper);
      setDots(!b.noDots);
      setEdit(false); // 빈 보드라 편집으로 열렸던 것을 보기로
    };
    void check();
    const off = onStoreChange(() => void check());
    return () => {
      alive = false;
      off();
    };
  }, [drawerId, at]);

  useEffect(() => {
    getTextStyle()
      .then((st) => st && setStyle({ ...DEFAULT_TEXT_STYLE, ...st }))
      .catch(() => {});
    getTextRoles()
      .then((r) => setRoles(fillRoles(r)))
      .catch(() => {});
    getRecentDecor()
      .then(setRecent)
      .catch(() => {});
    getStampStyle()
      .then((s) => s && setStamp({ ...DEFAULT_STAMP, ...s }))
      .catch(() => {});
    getPenStyle()
      .then((p) => p && setPen(p))
      .catch(() => {});
    getToolbarHidden()
      .then(setDockHidden)
      .catch(() => {});
  }, []);

  // 화면을 떠날 때 못 한 저장을 마저 해요 (쓰던 글도 함께)
  useEffect(() => {
    const flush = () => {
      endTalk.current();
      if (saveTimer.current) clearTimeout(saveTimer.current);
      const next = finishRef.current() ?? pending.current;
      pending.current = null;
      if (next) void saveBoard(at, next).catch(() => {}); // 떠나는 중이라 안내할 화면이 없어요
      return next;
    };
    window.addEventListener("pagehide", flush); // 새로고침 · 탭 닫기
    return () => {
      window.removeEventListener("pagehide", flush);
      keepRef.current(flush());
    };
  }, [at]);
  useEffect(() => {
    keepRef.current = (last) => {
      if (past.length || future.length) memory.set(at, { past, future, last: last ?? saved ?? [] });
    };
  });

  const measureNow = useRef<() => void>(undefined);
  useLayoutEffect(() => {
    const el = boxRef.current;
    const bar = barRef.current;
    if (!el || !bar) return;
    const measure = () => {
      const more = Math.max(bar.offsetHeight - (toolSlot ? 0 : BAR_H), 0); // 버튼이 탭 줄로 가면 이 줄은 비어 있어요
      setWidth(el.clientWidth);
      setBoxH(el.clientHeight);
      setBarMore(more);
      setBoxTop(el.getBoundingClientRect().top + window.scrollY - more);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(bar);
    const page = bar.parentElement?.parentElement;
    if (page) ro.observe(page); // 프로젝트 상세 정보를 접고 펴면 보드가 그만큼 커지고 작아져요 (D158)
    measureNow.current = measure;
    measure();
    return () => ro.disconnect();
  }, [saved === null, toolSlot]); // eslint-disable-line react-hooks/exhaustive-deps

  const roomy = width >= 700; // 자료를 옆으로 넓게 놓을 만한 화면 (D365)
  const items = useMemo(() => (saved ? arrange(saved, picks, ratioOf, first, roomy) : []), [saved, picks, ratioOf, first, roomy]);
  const pickOf = useMemo(() => new Map(picks.map((p) => [p.id, p])), [picks]);
  // 🖼 이미지 채우기에 고를 사진: 이 보드의 그림 자료 (2026-12-25)
  const fillPhotos = useMemo(() => picks.filter((p) => p.thumb || p.image), [picks]);
  const liveBase = useRef<BoardItem[] | null>(null);
  const shown = useMemo(() => items.filter((it) => !it.hidden), [items]); // 👁 숨긴 것 빼고 (D44)
  const paced = usePaced(items.length, 10); // 🧩 불러오는 중엔 10개씩 나눠 그려요 — 그동안 % 가 올라요 (D280)
  // 🔭 구역 목록 (D42): 이름 구역 + 자동 묶음. 자동 묶음 이름 = 첫 글 → 첫 픽 제목
  const regions = useMemo(
    () =>
      regionsOf(shown, (it) => {
        if (it.type === "text") return plainText(it.text).trim().split("\n")[0].slice(0, 12) || null;
        if (it.type === "pick") {
          const p = pickOf.get(it.pickId);
          return p ? pickLabel(p).slice(0, 14) : null;
        }
        return null;
      }),
    [shown, pickOf],
  );
  const fit = width > 0 ? width / BOARD_W : 0; // 확대 안 했을 때 (판이 화면 폭에 딱)
  const scale = fit * zoom;
  const viewH = boxH || 400; // 보드 창 높이 = 화면 높이에 맞춘 창 (D42)
  // ✋ 넓은 대지 (D143): 종이 끝이 없어요. 놓인 것에서 상하좌우로 ROAM칸까지 가고, 자료를 멀리 놓으면 그만큼 더 넓어져요
  const spread = useMemo(() => {
    const list = shown.filter((it) => it.type !== "link").map(hullOf);
    return list.length ? boundsOf(list) : { x: 0, y: 0, w: BOARD_W, h: MIN_H };
  }, [shown]);
  const clampX = (x: number) => Math.min(width / 2 - (spread.x - ROAM) * scale, Math.max(x, width / 2 - (spread.x + spread.w + ROAM) * scale));
  const clampY = (y: number) => Math.min(viewH / 2 - (spread.y - ROAM) * scale, Math.max(y, viewH / 2 - (spread.y + spread.h + ROAM) * scale));
  // 처음 열면 놓인 것이 보이게 (D143): PC는 위아래 · 옆이 모두 들어오게, 폰은 옆만 맞추고 위부터
  const [placed, setPlaced] = useState(false);
  const [goOn, setGoOn] = useState<GoOn | null>(null); // 로그인하고 와서 이어서 할 일
  /** 처음 보기 편한 크기와 자리. [전체 보기]도 여기로 돌아와요 */
  const homeView = () => {
    const phone = width < 700;
    const pad = phone ? 12 : 48;
    const top = phone ? 80 : 72; // 위의 [레이어] · 확대 버튼 자리 (구역 이름표까지. 폰은 이름표가 버튼에 가려서 더 내려요)
    const room = boxH - top - (phone ? 84 : 100); // 아래 도구 막대 자리
    const full = room / (spread.h * fit); // 위아래가 다 보이는 크기. PC는 늘 다 보이게, 폰은 읽히는 크기로 위부터 (D364 · 2026-12-29 사용자: 노트북에서도 스크롤 없이)
    const z = Math.max(ZOOM_MIN, Math.min(1, (width - pad * 2) / (spread.w * fit), phone ? 1 : full));
    const tall = spread.h * fit * z;
    return { z, x: width / 2 - (spread.x + spread.w / 2) * fit * z, y: top + Math.max(0, (room - tall) / 2) - spread.y * fit * z + barMore };
  };
  // 🔭 보던 자리 (D372): 손으로 옮기거나 확대한 보드는 그대로 다시 열어요. 창 크기가 많이 달라졌거나 자료가 안 보이면 처음 크기로
  const [spot, setSpot] = useState<{ v?: BoardSpot } | null>(null);
  useEffect(() => {
    if (onSnap) return setSpot({}); // 내보내기용으로 찍을 때는 늘 전체
    let alive = true;
    getBoardSpot(at).then((v) => alive && setSpot({ v }), () => alive && setSpot({}));
    return () => {
      alive = false;
    };
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  const roamed = useRef(false); // 이번에 손으로 움직였어요
  useEffect(() => {
    if (placed || saved === null || !fit || !boxH || !spot) return;
    const id = requestAnimationFrame(() => {
      const v = spot.v;
      const near = (a: number, b: number) => Math.abs(a - b) <= b * 0.2; // 20% 안쪽이면 같은 화면으로 봐요 [가정]
      const [hw, hh] = v ? [width / 2 / v.scale, boxH / 2 / v.scale] : [0, 0];
      const seen = v && shown.some((it) => it.type !== "link" && it.x < v.x + hw && it.x + it.w > v.x - hw && it.y < v.y + hh && it.y + it.h > v.y - hh);
      if (v && seen && near(width, v.w) && near(boxH, v.h)) {
        setZoom(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, v.scale / fit)));
        setOff({ x: width / 2 - v.x * v.scale, y: boxH / 2 - v.y * v.scale + barMore });
        roamed.current = true;
        showHint("보던 자리로 열었어요", { label: "전체 보기", run: () => { setHint(""); goHome.current(); } });
      } else {
        const h = homeView();
        setZoom(h.z);
        setOff({ x: h.x, y: h.y });
      }
      setPlaced(true);
    });
    return () => cancelAnimationFrame(id);
  }, [placed, saved, fit, boxH, width, spread, barMore, spot]); // eslint-disable-line react-hooks/exhaustive-deps
  // 처음 열 때 위쪽 줄이 자리 잡으며 창 크기가 조금 바뀌면 다시 맞춰요 (열 때마다 같은 크기로)
  const openedAt = useRef(0);
  useEffect(() => {
    if (!placed || roamed.current || edit || overview || focus || !fit || !boxH) return;
    openedAt.current ||= Date.now();
    if (Date.now() - openedAt.current > 2000 || flyAnim.current) return;
    const id = requestAnimationFrame(() => {
      const h = homeView();
      setZoom(h.z);
      setOff({ x: h.x, y: h.y });
    });
    return () => cancelAnimationFrame(id);
  }, [placed, width, boxH, barMore]); // eslint-disable-line react-hooks/exhaustive-deps
  const goHome = useRef<() => void>(() => {});
  /** 손으로 움직인 뒤 잠깐 멈추면 기억해요 */
  useEffect(() => {
    if (!placed || onSnap || !roamed.current || !scale) return;
    const t = setTimeout(() => {
      if (!roamed.current) return;
      const r1 = (n: number) => Math.round(n * 100) / 100;
      void setBoardSpot(at, { x: r1((width / 2 - off.x) / scale), y: r1((boxH / 2 + barMore - off.y) / scale), scale: Math.round(scale * 1e4) / 1e4, w: width, h: boxH }).catch(() => {});
    }, 500);
    return () => clearTimeout(t);
  }, [placed, off, scale]); // eslint-disable-line react-hooks/exhaustive-deps
  const ox = clampX(off.x);
  const oy = clampY(off.y);
  const dockOn = edit && docked;
  const lastW = useRef({ w: 0, dock: dockOn });
  useEffect(() => {
    const was = lastW.current;
    lastW.current = { w: width, dock: dockOn };
    if (!was.w || !width || was.w === width || was.dock === dockOn) return;
    const id = requestAnimationFrame(() => setZoom((z) => Math.max(ZOOM_MIN, z * (was.w / width))));
    return () => cancelAnimationFrame(id);
  }, [width, dockOn]);
  // 막대가 커져 보드 창이 내려간 만큼 판을 올려, 보던 게 제자리에 있게 해요. 고른 것이 위로 가려지진 않게 (D75)
  // 손가락 화면은 72: 위쪽 단추(8 + 44px)에 고른 것의 × 가 안 덮이게 (2026-12-27)
  const held = barMore && active ? items.find((it) => it.id === active) : undefined;
  const lift = held && held.type !== "link" ? Math.max(0, Math.min(barMore, hullOf(held).y * scale + oy - (touch ? 72 : 40))) : barMore;
  // 🔭 지금 보는 구역 (7-1): 화면 가운데를 품은 가장 작은 구역. 전체 보기 중이면 "all"
  const here = (() => {
    if (overview) return "all";
    if (!scale) return null;
    const cx = (width / 2 - ox) / scale;
    const cy = (viewH / 2 + lift - oy) / scale;
    const hit = regions.filter((r) => cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h).sort((a, b) => a.w * a.h - b.w * b.h)[0];
    return hit?.id ?? null;
  })();
  // 바탕 점: 멀리서 보면 빽빽하지 않게 사이를 벌려요 (D143)
  let gap = 40 * scale;
  while (gap > 0 && gap < 16) gap *= 2;
  const dotted = dots && gap > 0 ? { gap, image: `radial-gradient(circle, ${readableOn(paper ?? PAPER, "#171717") === "#FFFFFF" ? "#ffffff30" : paper ? "#00000026" : "#d4d4d4"} 1px, transparent 1px)` } : undefined;
  const drawing = tool === "pen";
  const handOn = tool === "hand" || spaceHand;

  // 보드에 쓴 글꼴만 불러와요 (D39)
  const roleLooks = drawerRoles ?? roles; // 🅰️ 지금 이 드로어에 쓰는 역할 스타일 (D48)
  /** 역할 글은 역할 스타일로 보여줘요 */
  const looked = (it: TextItem): TextItem => (it.role ? { ...it, ...roleLooks[it.role] } : it);
  /** 🎨 배경색과 비슷해서 안 읽히는 글만 화면에서 밝게(어둡게). 저장된 색은 그대로 (D84) */
  const onPaper = (it: TextItem): TextItem => (paper && (it.bg === null || it.bg === "none" || splitAlpha(it.bg).alpha < 30) ? { ...it, color: readableOn(paper, it.color) } : it);
  const things = useMyThings();
  const usedFonts = [...new Set(items.flatMap((it) => (it.type === "text" ? [looked(it).font] : [])))].join(",");
  useEffect(() => {
    for (const f of usedFonts.split(",")) if (f) ensureFont(f as TextItem["font"]);
  }, [usedFonts, things]);

  const latest = useRef(items); // 사진을 담는 동안 바뀐 보드까지 (D74)
  const putTalks = useCallback(
    (next: Talk[]) => {
      talksRef.current = next;
      setTalks(next);
      void saveTalks(at, next).catch(() => setHint("의견을 저장하지 못했어요"));
    },
    [at, setHint],
  );

  /** 저장해요. 안 되면 알려 주고, 다음 저장이 되면 안내가 사라져요 (D158) */
  const saveNow = useCallback(
    (next: BoardItem[]) =>
      saveBoard(at, next).then(
        () => setUnsaved(null),
        () => setUnsaved(next),
      ),
    [at],
  );
  const scheduleSave = useCallback(
    (next: BoardItem[]) => {
      // 💬 꽂힌 칸이 움직이거나 지워지면 말풍선의 마지막 자리도 고쳐요 (D86)
      const settled = settle(talksRef.current, latest.current, next);
      if (settled !== talksRef.current) putTalks(settled);
      pending.current = next;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        pending.current = null;
        void saveNow(next);
      }, SAVE_DELAY);
    },
    [saveNow, putTalks],
  );

  /** 바뀐 모습을 확정: 실행 취소 기록에 이전 모습을 넣고 저장해요 */
  const lockTold = useRef(0);
  const commit = useCallback(
    (raw: BoardItem[], prev: BoardItem[] = items) => {
      // 🔒 잠근 칸 (D214): 어떤 길로 바뀌어도 그대로 두고, 지워도 다시 둬요. 잠금 풀기만 받아요
      let to = raw;
      const shut = prev.filter((it) => it.locked);
      if (shut.length) {
        let blocked = false;
        const byId = new Map(raw.map((it) => [it.id, it]));
        to = raw.map((it) => {
          const was = shut.find((s) => s.id === it.id);
          if (!was || !it.locked || it === was) return it;
          if (JSON.stringify(it) !== JSON.stringify(was)) blocked = true;
          return was;
        });
        for (const was of shut) {
          if (byId.has(was.id)) continue;
          blocked = true;
          const at = prev.indexOf(was);
          to.splice(Math.min(at, to.length), 0, was);
        }
        if (blocked && Date.now() - lockTold.current > 4000) {
          lockTold.current = Date.now();
          window.dispatchEvent(new CustomEvent("repick:lockHint"));
        }
      }
      const next = follow(prev, to); // 🔖 도장은 찍힌 칸을 따라가요 (D90)
      setPast((p) => [...p, prev].slice(-HISTORY_MAX));
      setFuture([]);
      setSaved(next);
      scheduleSave(next);
    },
    [items, scheduleSave],
  );

  const crossing = useRef(false); // 상대 보드를 고치는 중 (Ctrl+Z를 빨리 눌러도 한 번씩)
  /** 다른 보드와 함께 바뀐 일이면 그쪽부터 되돌려요. 못 되돌리면 이쪽도 그대로 */
  const across = useCallback((s: Across | undefined, way: "back" | "again", go: () => void, here?: { key: string; before: BoardItem[]; after: BoardItem[] }) => {
    if (!s) return go();
    if (crossing.current) return;
    crossing.current = true;
    void applySide(s, way, here)
      .catch(() => false)
      .then((ok) => {
        crossing.current = false;
        if (ok) go();
        else setHint("그 보드가 없거나 5개가 차서 되돌리지 못했어요");
      });
  }, []);
  const flyRef = useRef<(z: number, x: number, y: number) => void>(() => {});
  const undo = useCallback(() => {
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    const side = sides.get(prev);
    across(side, "back", () => {
    if (side) sides.set(items, side);
    else sides.delete(items);
    const seen = viewsBack.get(prev);
    if (seen) {
      const v = viewRef.current;
      viewsAgain.set(items, { z: v.zoom, x: v.ox, y: v.oy });
      flyRef.current(seen.z, seen.x, seen.y);
    }
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [items, ...f]);
    setSaved(prev);
    scheduleSave(prev);
    });
  }, [past, items, scheduleSave, across]);

  const undoRef = useRef(undo); // 🧹 안내의 [되돌리기]가 늘 지금 것을 되돌리게 (D144)
  useEffect(() => {
    undoRef.current = undo;
  }, [undo]);

  const redo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    const side = sides.get(next);
    across(side, "again", () => {
    if (side) sides.set(items, side);
    else sides.delete(items);
    const seen = viewsAgain.get(next);
    if (seen) flyRef.current(seen.z, seen.x, seen.y);
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, items]);
    setSaved(next);
    scheduleSave(next);
    }, { key: at, before: items, after: next });
  }, [future, items, scheduleSave, across, at]);

  // Ctrl+Z · Ctrl+Shift+Z · Ctrl+Y (글 칸·창이 열려 있으면 안 해요)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, [contenteditable=true], [role=dialog]")) return;
      const k = e.key.toLowerCase();
      if (facing && (k === "z" || k === "y")) {
        e.preventDefault(); // 면 나누는 동안엔 그 안에서만 되돌려요 (D165)
        if (k === "z" && !e.shiftKey) setFacing((f) => f && f.steps.length > 1 ? { ...f, steps: f.steps.slice(0, -1) } : f);
      } else if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((k === "z" && e.shiftKey) || k === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, facing]);

  useEffect(() => {
    latest.current = items;
  }, [items]);
  useEffect(() => {
    if (saved && !onSnap) desks.set(drawerId, { edit, items });
  }, [saved, edit, items, drawerId, onSnap]);
  useEffect(() => {
    if (!edit || onSnap) return;
    editNow.at = { id: drawerId, sel: active ? [active] : multi };
    return () => {
      editNow.at = null;
    };
  }, [edit, drawerId, onSnap, active, multi]);
  useEffect(
    () => () => {
      if (hintTimer.current) clearTimeout(hintTimer.current);
    },
    [],
  );


  // 메뉴 바깥을 누르거나 Esc면 닫아요
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (e.target instanceof Element && e.target.closest("[data-board-menu]")) return;
      setMenu(null);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [menu]);

  // 쓰는 중인 글은 지금 쓴 글(draft)도 같이 담아요 — 쓰는 도중 역할·글꼴을 바꿔도 글이 날아가지 않게
  // 🖼 [컴퓨터에서 업로드]: 자료로 저장하고 바로 그 도형에 채워요. 보드에는 숨김으로 둬요 (레이어에서 다시 켤 수 있어요)
  const uploadFill = async (f: File, shapeId: string) => {
    if (!isImageFile(f)) return showHint("사진 파일만 넣을 수 있어요");
    if ((await askIfDone(drawerId)) === "no") return;
    try {
      const img = await prepareImage(f);
      const p = await savePick({ kind: "image", ...img, drawerId });
      const now = latest.current;
      const z = Math.min(0, ...now.map((s) => s.z)) - 1;
      const hiddenPick: BoardItem = { id: p.id, type: "pick", pickId: p.id, x: 0, y: 0, w: 280, h: Math.round((280 * img.height) / Math.max(1, img.width)), rotate: 0, z, hidden: true };
      const next = now.map((s) => (s.id === shapeId && s.type === "shape" ? { ...s, imageFill: { ...(s.imageFill ?? { fit: "fill" as const }), pickId: p.id }, fillColor: s.fillColor ?? "#D9D9D9" } : s));
      commit([...next.filter((s) => s.id !== p.id), hiddenPick], now);
    } catch (e) {
      showHint(e instanceof FilesBlockedError ? e.message : e instanceof StorageFullError ? "브라우저 저장 공간이 가득 찼어요" : "이 사진은 읽지 못했어요");
    }
  };
  const update = (id: string, patch: Patch) =>
    items.map((it) =>
      it.id === id ? ({ ...it, ...(it.id === editing && it.type === "text" ? { text: draft } : {}), ...patch } as BoardItem) : it,
    );
  const topZ = () => Math.max(0, ...items.map((it) => it.z)) + 1;

  const open = (p: Pick) => {
    eatAfterTouch();
    openPick(p, onView); // 📄 서류는 새 탭 · 내려받기 (D60)
  };

  // ---------- 🔗 연결선 (D43) ----------
  /** 보드 (x, y)에 있는 맨 앞 칸 (구역·선은 빼고) */
  const itemAt = (x: number, y: number) =>
    items
      .filter((s) => !s.hidden && s.type !== "frame" && s.type !== "link" && s.type !== "shape" && x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h)
      .sort((a, b) => b.z - a.z)[0];

  const linkStart = (e: React.PointerEvent, from?: string) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const [x, y] = toBoard(e);
    const id = from ?? itemAt(x, y)?.id;
    if (!id) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 계속해요
    }
    if (editing) finishEdit();
    setLinkDraft({ from: id, x, y });
  };

  const linkMove = (e: React.PointerEvent) => {
    if (!linkDraft) return;
    e.stopPropagation();
    const [x, y] = toBoard(e);
    setLinkDraft({ ...linkDraft, x, y });
  };

  const linkEnd = (e: React.PointerEvent) => {
    const d = linkDraft;
    if (!d) return;
    e.stopPropagation();
    setLinkDraft(null);
    const [x, y] = toBoard(e);
    const to = itemAt(x, y);
    if (!to || to.id === d.from) return;
    const dup = items.some((s) => s.type === "link" && ((s.from === d.from && s.to === to.id) || (s.from === to.id && s.to === d.from)));
    if (dup) return;
    const it: BoardItem = { id: crypto.randomUUID(), type: "link", from: d.from, to: to.id, x: 0, y: 0, w: 0, h: 0, rotate: 0, z: 0 };
    commit([...items, it]);
    askBackupOnce();
    setActive(it.id);
  };

  const setLinkLabel = (id: string, label: string) => {
    setLabeling(null);
    const it = items.find((s) => s.id === id);
    const next = label.trim();
    if (it?.type === "link" && next !== (it.label ?? "")) commit(update(id, { label: next || undefined }));
  };

  // ---------- ☑ 여러 개 고르기 · 정렬·간격 (D45) ----------
  /** 고른 묶음에 id를 넣거나 빼요. 하나만 남으면 보통 고르기로 */
  /** ⧉ 같은 묶음 친구까지 (D80) */
  const withMates = (ids: string[]) => {
    const groups = new Set(items.flatMap((it) => (it.group && ids.includes(it.id) ? [it.group] : [])));
    if (!groups.size) return ids;
    return items.filter((it) => !it.hidden && (ids.includes(it.id) || (it.group && groups.has(it.group)))).map((it) => it.id);
  };

  const chosenBut = (id: string) => (multi.length ? multi : active && active !== id ? [active] : []);
  const toggleMulti = (id: string, base = chosenBut(id)) => {
    const set = withMates([id]); // ⧉ 묶음은 통째로 넣고 빼요 (D80)
    const next = base.includes(id) ? base.filter((x) => !set.includes(x)) : [...new Set([...base, ...set])];
    setMulti(next);
    setActive(next.length === 1 ? next[0] : null);
  };

  const marqueeDown = (e: React.PointerEvent) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 계속해요
    }
    const [x, y] = toBoard(e);
    setMarquee({ x0: x, y0: y, x1: x, y1: y, add: e.shiftKey });
  };

  /** 편집 전에 글 · 도형을 고르면 바로 편집으로 (D162) */
  const grab = (ids: string[], add = false) => {
    if (!ids.length) return;
    if (!edit) {
      eatAfterTouch();
      toggleEdit(true);
    }
    chooseMany(ids, add);
  };
  const marqueeUp = () => {
    const m = marquee;
    if (!m) return;
    setMarquee(null);
    const r = { x: Math.min(m.x0, m.x1), y: Math.min(m.y0, m.y1), w: Math.abs(m.x1 - m.x0), h: Math.abs(m.y1 - m.y0) };
    if (r.w < 4 && r.h < 4) {
      if (!edit) return tapDecor(decorAt(m.x0, m.y0));
      if (blankTap.current && !m.add) addBox({ x: m.x0, y: m.y0 }); // 고른 게 없었으면 글상자 (D75)
      return; // 있었으면 고른 것 풀기
    }
    // 닿은 것 고르기 (⌗ 구역은 네모 안에 다 들어와야)
    const hits = pickable
      .filter((it) => {
        const b = hullOf(it);
        return it.type === "frame"
          ? b.x >= r.x && b.y >= r.y && b.x + b.w <= r.x + r.w && b.y + b.h <= r.y + r.h
          : b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y;
      })
      .map((it) => it.id);
    grab(hits, m.add);
    if (!hits.length) chooseMany(hits, m.add);
  };
  /** 빈 곳을 눌렀을 때 그 자리를 품은 도형 · 글 (가장 작은 것 하나) */
  const decorAt = (x: number, y: number) =>
    pickable
      .filter((it) => it.type !== "pick" && it.type !== "frame")
      .map((it) => ({ id: it.id, b: hullOf(it) }))
      .filter(({ b }) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)
      .sort((p, q) => p.b.w * p.b.h - q.b.w * q.b.h)
      .slice(0, 1)
      .map(({ id }) => id);

  /** 고를 수 있는 칸 (선 · 안 보이는 것 빼고) */
  const pickable = shown.filter((it) => it.type !== "link" && !it.locked && (it.type !== "pick" || pickOf.has(it.pickId))); // 🔒 잠근 칸은 보드에서 안 골라져요 (D214)
  const chooseMany = (hits: string[], add: boolean) => {
    const ids = withMates(add ? [...new Set([...multi, ...hits])] : hits);
    setMulti(ids.length > 1 ? ids : []);
    setActive(ids.length === 1 ? ids[0] : null);
  };

  /** 올가미 (D74): 가운데가 안에 들면 골라요. ⌗ 구역은 네 귀퉁이가 다 들어와야 */
  const lassoed = (poly: number[], add: boolean) => {
    setTool("select");
    if (poly.length < 8) return;
    const hits = pickable.filter((it) =>
      it.type === "frame"
        ? ([[0, 0], [1, 0], [0, 1], [1, 1]] as const).every(([i, j]) => inLasso(poly, [it.x + it.w * i, it.y + it.h * j]))
        : inLasso(poly, [it.x + it.w / 2, it.y + it.h / 2]),
    );
    chooseMany(
      hits.map((it) => it.id),
      add,
    );
  };

  /** ◇ 도형 (D74) */
  const drawShape = (b: Box & { rotate: number }) => {
    const r1 = (v: number) => Math.round(v * 10) / 10;
    const it: ShapeItem = { id: crypto.randomUUID(), type: "shape", ...shape, x: r1(b.x), y: r1(b.y), w: r1(b.w), h: r1(b.h), rotate: b.rotate, z: topZ() };
    commit([...items, it]);
    askBackupOnce();
    setTool("select");
    setActive(it.id);
  };

  // ---------- ✏️ 편집하기 (D74) ----------
  const showHint = (t: string, act?: { label: string; run: () => void }) => {
    if (hintTimer.current) clearTimeout(hintTimer.current);
    setHint(t);
    setHintDo(act ?? null);
    hintTimer.current = setTimeout(() => setHint(""), act ? 6000 : 3500);
  };  const hintRef = useRef(showHint);
  useEffect(() => {
    hintRef.current = showHint;
  });
  useEffect(() => {
    const tell = () => hintRef.current("잠긴 칸은 그대로 뒀어요 · [레이어]에서 잠금을 풀 수 있어요");
    window.addEventListener("repick:lockHint", tell);
    return () => window.removeEventListener("repick:lockHint", tell);
  }, []);


  // ---------- 💬 말풍선 (D86) ----------
  /** 쓴 말을 남겨요. 빈 칸이면 아무것도 안 해요 → 남긴 말풍선 id */
  const sendTalk = (): string | null => {
    const text = talking?.text.trim();
    if (!talking || !text) return talking?.id ?? null;
    const list = talksRef.current;
    const swap = (of: (t: Talk) => Talk) => putTalks(list.map((t) => (t.id === talking.id ? of(t) : t)));
    if (talking.editing) {
      swap((t) => ({ ...t, remarks: t.remarks.map((r) => (r.id === talking.editing && r.text !== text ? { ...r, text, edited: true } : r)) }));
      return talking.id;
    }
    const remark = { id: crypto.randomUUID(), who: talkWho.trim() || "나", text, at: new Date().toISOString() };
    if (talking.id) {
      swap((t) => ({ ...t, remarks: [...t.remarks, remark] }));
      return talking.id;
    }
    const id = crypto.randomUUID();
    putTalks([...list, { ...talking.spot, id, remarks: [remark] }]);
    return id;
  };
  const closeTalk = () => {
    if (!talking) return;
    sendTalk(); // 쓰던 글은 그대로 남겨요 (글상자와 같아요)
    setTalking(null);
  };
  const openTalk = (t: Talk) => {
    if (editing) finishEdit();
    sendTalk();
    setActive(null);
    setMulti([]);
    setMenu(null);
    setTalking(talking?.id === t.id ? null : { id: t.id, spot: t, text: "" });
  };
  const talkDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || !scale) return;
    e.stopPropagation();
    e.preventDefault(); // 눌러서 쓰는 칸의 초점이 빠지지 않게
    const [x, y] = toBoard(e);
    if (talkShow === "none") setTalkShow("open");
    setTalking({ id: null, spot: pinAt(x, y, items), text: "" });
    setTool("select");
  };
  /** 바꾸고, 잠깐 [되돌리기]를 띄워요 */
  const changeTalks = (next: Talk[], said: string) => {
    const was = talksRef.current;
    putTalks(next);
    showHint(said, {
      label: "되돌리기",
      run: () => {
        putTalks(settle(was, latest.current, latest.current));
        setHint("");
      },
    });
  };
  /** 🗑️ 지우기 (D89). 레퍼런스 원본은 보드에서만 빠져요 = 숨기기 (자료는 모아 보기에 그대로) */
  const erase = (ids: string[]) => {
    let next = items;
    let kept = 0;
    for (const id of ids) {
      const it = next.find((s) => s.id === id);
      if (!it) continue;
      if (first && isOwn(it)) {
        kept++;
        next = next.map((s) => (s.id === id ? { ...s, hidden: true } : s));
      } else next = without(next, id);
    }
    if (next === items) return;
    const was = items;
    commit(next);
    setActive(null);
    setMulti([]);
    setHoverLink(null);
    if (kept) {
      showHint("보드에서 뺐어요 · 자료는 자료 탭에 그대로 있어요", {
        label: "되돌리기",
        run: () => {
          commit(was, latest.current);
          setHint("");
        },
      });
    }
  };
  // 지우개로 한꺼번에 지우기 (D164): 자료 · 구역 · 숨긴 것 · 자동 정리 제목은 남겨요
  const wipeable = (what: WipeWhat) => items.filter((it) => !it.hidden && !it.tidy && (what === "ink" ? it.type === "ink" : it.type !== "pick" && it.type !== "frame"));
  const wipeAll = (what: WipeWhat) => {
    const was = items;
    const gone = wipeable(what);
    const next = gone.reduce((list, it) => without(list, it.id), items);
    if (next.length === was.length) return;
    commit(next);
    showHint(`${gone.length}개를 삭제했어요`, {
      label: "되돌리기",
      run: () => {
        commit(was, latest.current);
        setHint("");
      },
    });
  };
  // 고른 것은 Delete로 지워요 (손잡이를 끈 뒤처럼 초점이 없어도)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !edit || editing || (e.key !== "Delete" && e.key !== "Backspace")) return;
      if (e.target instanceof Element && e.target.closest("input:not([type=range]), textarea, select, [contenteditable=true], [role=dialog]")) return;
      const over = document.querySelector<HTMLElement>('[data-board-type="pick"]:hover, [data-board-type="shape"]:hover')?.dataset.boardItem ?? null; // 사진은 누르면 크게 열려서, 올려만 둬도 돼요 (D163)
      const ids = multi.length > 1 ? multi : [active ?? hoverLink ?? over].filter((id) => id !== null); // 마우스를 올린 선은 고르지 않아도 지워요 (D43)
      if (!ids.length) return;
      e.preventDefault();
      erase(ids);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const liveTalk = talking?.id ? talks.find((t) => t.id === talking.id) : undefined;
  const talkAt = talking && (!talking.id || liveTalk) ? spotOf(liveTalk ?? talking.spot, items) : null;
  const postTalk = () => {
    if (!talking || !sendTalk()) return;
    // 새로 남겼으면 닫고, 답글이면 이어서 볼 수 있게 열어 둬요
    setTalking(talking.id ? { ...talking, text: "", editing: undefined } : null);
  };
  const deleteRemark = (r: Remark) => {
    if (!talking || !liveTalk) return;
    const whole = liveTalk.remarks[0].id === r.id; // 첫 말을 지우면 통째로
    setTalking(whole ? null : { ...talking, text: talking.editing ? "" : talking.text, editing: undefined });
    changeTalks(
      whole ? talks.filter((t) => t.id !== liveTalk.id) : talks.map((t) => (t.id === liveTalk.id ? { ...t, remarks: t.remarks.filter((x) => x.id !== r.id) } : t)),
      whole ? "말풍선을 삭제했어요" : "답글을 삭제했어요",
    );
  };
  const toggleDone = () => {
    if (!liveTalk) return;
    const doneAt = liveTalk.doneAt ? null : new Date().toISOString();
    closeTalk(); // 쓰던 답글부터 남기고
    changeTalks(talksRef.current.map((t) => (t.id === liveTalk.id ? { ...t, doneAt } : t)), doneAt ? "해결했어요" : "다시 열었어요");
  };
  const goTalk = (t: Talk) => {
    const p = spotOf(t, items);
    if (p.hidden) return showHint("숨긴 자료에 달린 의견이에요 · 레이어에서 자료를 켜 주세요", { label: "확인", run: () => setHint("") });
    flyTo(zoom, width / 2 - p.x * scale, viewH * 0.4 - p.y * scale);
    setTool("select");
    setDockOpen(false);
    setTalking({ id: t.id, spot: t, text: "" });
  };
  useEffect(() => {
    endTalk.current = () => void sendTalk();
  });

  const toggleEdit = (on: boolean) => {
    setMoodAsk(null);
    setTrial(null); // [편집 끝내기]를 누르면 정리한 모습 그대로 적용돼요 (D154)
    setTidySet(null);
    if (editing) finishEdit();
    setHint("");
    if (facing) endFaces(facing.steps.length > 1); // 고친 것이 있으면 적용하고 끝내요 (D165)
    setMenu(null);
    setActive(null);
    setMulti([]);
    setRenaming(null);
    setHoverLink(null);
    if (!on && EDIT_TOOLS.has(tool)) setTool("select");
    setEdit(on);
  };

  // ---------- 🖼️ 이미지로 저장 (D95) ----------
  const openShot = () => {
    toggleEdit(false); // 손잡이 · 고른 표시 없이
    chooseTool("select");
    setOverview(false);
    setShooting(true);
  };
  const shoot = async (part: ShotPart, mark: boolean): Promise<Blob> => {
    const board = canvasRef.current;
    const box = boxRef.current;
    if (!board || !box) return Promise.reject(new Error("no board"));
    let a = { x: spread.x * scale, y: spread.y * scale, w: spread.w * scale, h: spread.h * scale };
    if (part === "all") {
      // 놓인 것에 맞춰 여백만 조금 (구역 이름은 네모 위에 붙어요)
      const list = shown.filter((it) => it.type !== "link" && (it.type !== "pick" || pickOf.has(it.pickId)));
      if (list.length) {
        const tag = 32 / scale; // 이름표는 화면 크기가 늘 같아서, 폰처럼 작게 볼수록 자리를 더 차지해요
        const b = boundsOf(list.map(hullOf).map((h, i) => (list[i].type === "frame" ? { ...h, y: h.y - tag, h: h.h + tag } : h)));
        a = { x: (b.x - 48) * scale, y: (b.y - 48) * scale, w: (b.w + 96) * scale, h: (b.h + 96) * scale };
      }
    } else {
      const r = board.getBoundingClientRect();
      const v = box.getBoundingClientRect();
      a = { x: v.left - r.left, y: v.top - r.top, w: v.width, h: v.height };
    }
    const sharp = new Map(
      await Promise.all(
        shown.flatMap((it) => {
          const image = it.type === "pick" ? pickOf.get(it.pickId)?.image : null;
          // 투명한 원본은 바탕을 깐 썸네일 그대로 (흰 로고가 사라지지 않게)
          const mood = it.type === "pick" ? it.mood : undefined;
          if (image && it.type === "pick" && it.cut) return [cutBlob(image, it.cut, mood, 1600).then((b) => [it.id, b] as const, () => null)]; // ✂️ 투명한 채로
          return image ? [liveBlob(image).then(async (b) => ((await clearTone(b)) ? null : ([it.id, (mood && (await moodBlob(image, mood, { max: it.type === "pick" && it.crop ? 1600 : Math.min(1600, Math.max(600, Math.ceil(Math.max(it.w, it.h) * 2.5))) }).catch(() => null))?.blob) || b] as const)))] : [];
        }),
      ).then((all) => all.filter((v) => v !== null)),
    );
    // 보드 칸의 2배. 확대해서 좁게 찍을 땐 가로 1600은 되게 [가정]
    return shootBoard(board, a, { dense: Math.max(2 / scale, 1600 / a.w), paper: paper ?? PAPER, mark, sharp, back: dotted });
  };

  // 📸 다 놓이고 다 그려진 뒤에 한 번 (ExportProject)
  const snapNow = useEffectEvent(() => {
    if (!snapImage) return onSnap?.(items, null);
    shoot("all", true).then((b) => onSnap?.(items, b), () => onSnap?.(items, null));
  });
  const snapReady = !!onSnap && saved !== null && placed && paced >= items.length;
  useEffect(() => {
    if (!snapReady) return;
    const t = setTimeout(snapNow, 900); // 글꼴 · 썸네일이 자리 잡을 시간 [가정]
    return () => clearTimeout(t);
  }, [snapReady]);

  /** ☐ ↔ ☑ 스티커 안의 칸 (D101) */
  const tick = (it: StickerItem, at: number) => {
    const was = it.checks ?? [];
    const how = officeOf.get(it.name)?.tick;
    const on = was.includes(at);
    // 별점은 누른 별까지 모두 (마지막 별을 또 누르면 하나 줄어요) · 기분은 하나만
    const checks =
      how === "fill" ? Array.from({ length: on && was.length === at + 1 ? at : at + 1 }, (_, i) => i)
      : on ? was.filter((n) => n !== at)
      : how === "one" ? [at]
      : [...was, at];
    commit(items.map((s) => (s.id === it.id ? { ...it, checks } : s)));
  };
  /** ✍️ 스티커 글씨 고치기 (D101) */
  const startWords = (it: StickerItem, at = 0) => {
    if (!slotsOf(it)[at]) return;
    setActive(it.id);
    setMenu(null);
    setWording({ id: it.id, at });
  };
  /** ▦ 표 모양을 바꾼 스티커 (D105): 줄이 높아지면 스티커도 같이 길어져요 */
  const regrid = (it: StickerItem, patch: Partial<StickerItem>): StickerItem => {
    const next = { ...it, ...patch };
    const def = officeOf.get(it.name);
    if (!def) return next;
    const l = layoutOf(def, next);
    return { ...next, h: Math.round((l.h * it.w) / l.w) };
  };
  const setGrid = (it: StickerItem, patch: Partial<StickerItem>) => commit(items.map((s) => (s.id === it.id ? regrid(it, patch) : s)));
  /** 📅 달력의 달 바꾸기 (D106). 적은 글 · 동그라미는 그 달 것이라 비워요 */
  const turnMonth = (it: StickerItem, by: number) => {
    const m = monthOf(it.date);
    const d = by ? new Date(m.year, m.month - 1 + by, 1) : new Date();
    setCellPick(null);
    if (it.words || it.checks?.length) showHint("적어 둔 것은 비웠어요 · Ctrl+Z로 되돌려요");
    setGrid(it, { date: `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}${by ? "" : `.${String(d.getDate()).padStart(2, "0")}`}`, words: undefined, checks: undefined });
  };
  /** 🧩 낱개 도형 · 글로 풀기 (D102) */
  const unpack = (it: StickerItem) => {
    const svg = canvasRef.current?.querySelector<SVGSVGElement>(`[data-board-item="${it.id}"] svg`);
    const parts = svg ? unpackSticker(svg, it) : [];
    if (!parts.length) return showHint("이 스티커는 풀 수 없어요");
    setWording(null);
    setMenu(null);
    // 스티커가 있던 앞뒤 자리에 차례대로 끼워 넣어요
    const order = [...without(items, it.id).filter((s) => s.z <= it.z && s.type !== "link").sort((a, b) => a.z - b.z)];
    const under = new Set(order.map((s) => s.id));
    commit([...without(items, it.id).map((s) => (s.type === "link" || under.has(s.id) ? s : { ...s, z: s.z + parts.length })), ...parts.map((p, i) => ({ ...p, z: it.z + i + 1 }))]);
    setActive(null);
    setMulti(parts.map((p) => p.id));
    showHint("낱개로 풀었어요 · 도형이나 글을 하나씩 눌러 고쳐요");
  };
  const doneWords = (words: string[] | null) => {
    const it = items.find((s) => s.id === wording?.id);
    setWording(null);
    if (!words || it?.type !== "sticker" || words.join("\n") === wordsOf(it).join("\n")) return;
    commit(items.map((s) => (s.id === it.id ? { ...it, words } : s)));
  };

  /** 평소에 그냥 누르면: 자료는 열기 · ☐ 스티커는 체크 · 글은 안내 */
  const tapItem = (id: string, check?: number) => {
    const it = items.find((s) => s.id === id);
    if (it?.type === "sticker" && check !== undefined) return tick(it, check);
    if (it?.type === "pick") {
      const p = pickOf.get(it.pickId);
      if (p) open(p);
    } else if (it?.type === "sticker" && stickerOf(it.name).toggle) commit(update(it.id, { on: !it.on }));
    else if (it) tapDecor([it.id]);
  };

  /** 🖼️ 막대에서 고른 사진 → 이 프로젝트 레퍼런스로 담고 보이는 곳에 (D74) */
  const addImages = async (files: File[]) => {
    const made: { id: string; w: number; h: number }[] = [];
    let fail = "";
    if (files.some(isImageFile) && (await askIfDone(drawerId)) === "no") return false; // 🔒 완료한 프로젝트 (D132)
    for (const f of files) {
      if (!isImageFile(f)) {
        fail = "사진 파일만 넣을 수 있어요";
        continue;
      }
      try {
        const img = await prepareImage(f);
        const p = await savePick({ kind: "image", ...img, drawerId });
        const w = 280;
        made.push({ id: p.id, w, h: Math.round(Math.min(Math.max((w * img.height) / img.width, 80), 420)) });
      } catch (e) {
        fail = e instanceof FilesBlockedError ? e.message : e instanceof StorageFullError ? "브라우저 저장 공간이 가득 찼어요" : "이 사진은 읽지 못했어요";
      }
    }
    if (fail) showHint(fail);
    if (!made.length) return false;
    const ids = new Set(made.map((m) => m.id));
    const base = latest.current.filter((s) => !ids.has(s.id));
    const z = Math.max(0, ...base.map((s) => s.z)) + 1;
    const added = made.map((m, i): BoardItem => {
      const at = placeAt(m.w, m.h, base);
      return { id: m.id, type: "pick", pickId: m.id, x: at.x + i * 40, y: at.y + i * 40, w: m.w, h: m.h, rotate: 0, z: z + i };
    });
    commit([...base, ...added], latest.current);
    askBackupOnce();
    return true;
  };

  const selItems = items.filter((it) => multi.includes(it.id) && it.type !== "link" && !it.hidden);

  // ---------- ◇ 클리핑 마스크 (D161) ----------
  const maskPair = (() => {
    if (!edit || selItems.length > 2) return null;
    const isPhoto = (it: BoardItem): it is PickItem => {
      const p = it.type === "pick" && !it.mask && !it.hidden ? pickOf.get(it.pickId) : undefined;
      return !!p?.thumb && !isDoc(p);
    };
    const shape = (selItems.length === 2 ? selItems : items.filter((it) => it.id === active)).find((it): it is ShapeItem => it.type === "shape" && !isLine(it.kind) && !isOpen(it));
    if (!shape) return null;
    // 도형만 골랐으면 도형 가운데 아래에 있는 맨 앞 사진
    const [cx, cy] = [shape.x + shape.w / 2, shape.y + shape.h / 2];
    const under = (it: BoardItem) => {
      const b = hullOf(it);
      return cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h;
    };
    const pick = selItems.length === 2 ? selItems.find(isPhoto) : items.filter(isPhoto).filter(under).sort((a, b) => b.z - a.z)[0];
    return pick ? { pick, shape } : null;
  })();
  const maskSel = () => {
    if (!maskPair) return;
    const { pick, shape } = maskPair;
    const made = makeMask(pick, shape);
    commit(items.flatMap((s) => (s.id === shape.id ? [] : s.id === pick.id ? [made] : s.type === "sticker" && s.pin === shape.id ? [{ ...s, pin: pick.id }] : [s])));
    setMulti([]);
    setActive(pick.id);
  };
  const unmask = (it: PickItem) => {
    const two = unMask(it, crypto.randomUUID(), topZ());
    if (!two) return;
    setPhotoing(null);
    commit(items.flatMap((s) => (s.id === it.id ? two : [s])));
    setActive(null);
    setMulti(two.map((s) => s.id));
  };
  const startPhoto = (it: PickItem) => {
    setMenu(null);
    setMulti([]);
    setActive(it.id);
    setPhotoing({ id: it.id });
  };
  const inPhoto = edit && photoing && photoing.id === active ? photoing : null;
  /** 끄는 동안은 보이기만, 놓으면 저장 */
  const setPhoto = (it: PickItem, mask: PickMask, done: boolean) => {
    setPhotoing({ id: it.id, live: done ? undefined : mask });
    if (done) commit(items.map((s) => (s.id === it.id ? { ...it, mask } : s)));
  };

  // ---------- ✂️ 자르기 (2026-12-25): 원본은 그대로, 칸 = 크롭 상자 ----------
  const [cropping, setCropping] = useState<{ id: string; img: CropRect; box: CropRect } | null>(null);
  // 📏 고르면 위에 메뉴 줄이 생겨 보드가 70px 밀렸다 돌아왔어요 (2026-12-27): 화면이 그려지기 전에 바로 재서, 두 번 누를 때 다른 칸이 눌리지 않게
  useLayoutEffect(() => measureNow.current?.(), [active, multi, edit, facing, cropping, inPhoto]);
  const cropPick = (it?: BoardItem) => (it?.type === "pick" ? pickOf.get(it.pickId) : undefined);
  /** 자를 수 있는 사진: 마스크 · 잠금 · 돌림 · 뒤집기 · 문서는 빼요 */
  const canCrop = (it?: BoardItem): it is PickItem => {
    const p = cropPick(it);
    return !!p && it!.type === "pick" && !it!.mask && !it!.locked && !it!.rotate && !it!.flipX && !it!.flipY && !isDoc(p) && !!(p.image ?? p.thumb);
  };
  // ---------- ✂️ 배경 지우기 (D370): 원본은 그대로, 딴 모양만 저장 ----------
  const [cutting, setCutting] = useState<string | null>(null);
  const canCut = (it?: BoardItem): it is PickItem => {
    const p = cropPick(it);
    return !!p && !it!.locked && !isDoc(p) && !!(p.image ?? p.thumb);
  };
  const startCut = (it: BoardItem) => {
    if (!canCut(it)) return;
    setMenu(null);
    if (!memberCan("배경 지우기", { do: "cut", ids: [it.id] })) return;
    setCutting(it.id);
  };
  const startCrop = (it: PickItem) => {
    const ratio = ratioOf(cropPick(it)!);
    const box = { x: it.x, y: it.y, w: it.w, h: it.h };
    setMenu(null);
    setMulti([]);
    setActive(it.id);
    setCropping({ id: it.id, box, img: imageRect(box, it.crop ?? centerCrop(ratio, it.w / it.h), ratio) });
  };
  const endCrop = (save: boolean) => {
    const c = cropping;
    setCropping(null);
    if (!save || !c) return;
    const r = (n: number) => Math.round(n * 10) / 10;
    commit(update(c.id, { x: r(c.box.x), y: r(c.box.y), w: r(c.box.w), h: r(c.box.h), crop: cropOf(c.img, c.box) } as Patch));
  };
  /** 원래 사진: 원본 전체가 보이게 칸을 넓혀요 (지금 보이는 부분은 제자리) */
  const uncrop = () => {
    const c = cropping;
    if (!c) return;
    setCropping({ ...c, box: c.img });
  };

  // ---------- ◇ 면 나누기 (D165) ----------
  /** 고른 것 가운데 면이 있는 도형이 둘 이상이고, 어딘가 겹쳤나요? 같이 골라진 사진 · 글은 빼요 */
  const faceIds = (() => {
    const list = edit && !facing ? selItems.filter((it) => it.type === "shape" && !isLine(it.kind) && !isOpen(it)) : [];
    if (list.length < 2 || list.length > MAX_FACED) return null;
    const b = list.map(hullOf);
    const meet = b.some((p, i) => b.some((q, j) => j > i && p.x <= q.x + q.w && q.x <= p.x + p.w && p.y <= q.y + q.h && q.y <= p.y + p.h));
    return meet ? list.map((it) => it.id) : null;
  })();
  const startFaces = (ids: string[]) => {
    const list = items.filter((it): it is ShapeItem => it.type === "shape" && ids.includes(it.id));
    const plan = planFaces(list);
    const step = firstStep(plan);
    if (!wallsOf(plan, step.of).length) return showHint("겹친 곳이 없어요 · 도형을 겹쳐 놓고 다시 눌러 주세요");
    setHint("");
    setMenu(null);
    setActive(null);
    setMulti([]);
    setTool("select");
    const small = width < 700;
    setFacing({ ids, plan, steps: [step], brush: null, back: small ? [zoom, ox, oy] : undefined });
    if (small) fitBox(boundsOf(list.map(hullOf)), 24, 2); // 폰: 조각을 누르기 쉽게 크게
  };
  const faceNow = facing?.steps.at(-1);
  const endFaces = (apply: boolean) => {
    if (!facing || !faceNow) return;
    const { ids, plan, back } = facing;
    setFacing(null);
    if (back) flyTo(...back);
    if (!apply) return setMulti(ids);
    const { of, fill, line } = faceNow;
    const stack = stackOf(plan, faceNow);
    const teams = stack.map(({ g }) => g);
    const made = stack.map(({ g, z }) => {
      const { owner } = plan.faces[g];
      return pieceOf(outlineOf(plan, of, g), { ...owner, color: line[g] ?? owner.color, noLine: line[g] === null || undefined }, fill[g], crypto.randomUUID(), z, plan.ends);
    });
    // 도형에 이어진 선 · 찍힌 도장은 그 도형이 들어간 가장 큰 조각으로
    const heir = new Map(
      ids.flatMap((id) => {
        const f = plan.faces.map((face, i) => ({ face, i })).filter(({ face }) => face.srcs.includes(id)).sort((a, b) => Number(b.face.owner.id === id) - Number(a.face.owner.id === id) || b.face.area - a.face.area)[0];
        return f ? [[id, made[teams.indexOf(of[f.i])].id] as const] : [];
      }),
    );
    const now = (id: string) => heir.get(id) ?? id;
    commit(
      items.flatMap((it): BoardItem[] => {
        if (it.id === ids[0]) return made;
        if (ids.includes(it.id)) return [];
        if (it.type === "link") return now(it.from) === now(it.to) ? [] : [{ ...it, from: now(it.from), to: now(it.to) }];
        return [it.type === "sticker" && it.pin ? { ...it, pin: now(it.pin) } : it];
      }),
    );
    if (made.length === 1) setActive(made[0].id);
    showHint(made.length === 1 ? "하나로 합쳤어요 · Ctrl+Z로 되돌려요" : `${made.length}조각으로 나눴어요 · 하나씩 끌어서 옮겨요`);
  };
  const addStep = (step: FaceStep) => setFacing((f) => f && { ...f, steps: [...f.steps, step] });

  /** 🧽 한 변만 지우기 (D166) */
  const cutOne = (side: Side) => {
    const { item } = side;
    if (side.loop < 0 && item.kind === "ellipse") return showHint("동그라미는 변이 없어요 · [통째로]로 지워 주세요");
    const left = cutSide(side);
    commit(left ? items.map((s) => (s.id === item.id ? left : s)) : without(items, item.id));
  };

  // ---------- ⧉ 그룹 (D80) ----------
  const groupSel = () => {
    if (selItems.length < 2) return;
    const id = crypto.randomUUID();
    const ids = new Set(selItems.map((it) => it.id));
    commit(items.map((it) => (ids.has(it.id) ? { ...it, group: id } : it)));
  };
  const ungroupSel = () => {
    const ids = new Set(selItems.map((it) => it.id));
    commit(items.map((it) => (ids.has(it.id) && it.group ? { ...it, group: undefined } : it)));
  };
  const oneGroup = selItems.length > 1 && !!selItems[0].group && selItems.every((it) => it.group === selItems[0].group);

  /** 정렬할 덩어리: 묶음은 한 덩어리로 같이 움직여요. 한 묶음만 골랐으면 그 안의 것들끼리 */
  type Unit = Box & { ids: string[] };
  const unitsOfSel = (): Unit[] => {
    const by = new Map<string, BoardItem[]>();
    for (const it of selItems) {
      const key = oneGroup ? it.id : (it.group ?? it.id);
      by.set(key, [...(by.get(key) ?? []), it]);
    }
    return [...by.values()].map((list) => ({ ...boundsOf(list), ids: list.map((it) => it.id) }));
  };
  const moveUnits = (next: Map<Unit, { x?: number; y?: number }>) => {
    const by = new Map<string, { dx: number; dy: number }>();
    for (const [u, to] of next) for (const id of u.ids) by.set(id, { dx: Math.round((to.x ?? u.x) - u.x), dy: Math.round((to.y ?? u.y) - u.y) });
    commit(
      items.map((it) => {
        const d = by.get(it.id);
        return d ? { ...it, x: it.x + d.dx, y: it.y + d.dy } : it;
      }),
    );
  };

  /** 하나만 골랐을 때 기준 (D85): 구역 안이면 그 구역(겹치면 작은 쪽), 아니면 보드 */
  const homeOf = (it: BoardItem) =>
    it.type === "frame"
      ? undefined
      : items.filter((f): f is FrameItem => f.type === "frame" && !f.hidden && inside(it, f)).sort((a, b) => a.w * a.h - b.w * b.h)[0];
  const alignOne = (it: BoardItem, kind: AlignKind) => {
    // ⌗ 구역을 맞추면 안에 든 것도 같이 가요
    const ids = new Set([it.id, ...(it.type === "frame" ? items.filter((s) => s.type !== "frame" && s.type !== "link" && inside(s, it)).map((s) => s.id) : [])]);
    const b = hullOf(it); // 돌린 것도 보이는 테두리로
    const home = homeOf(it);
    let box: Box;
    if (home) box = home;
    else {
      // 대지에는 끝이 없어서, 나를 뺀 나머지가 놓인 자리에 맞춰요 (D143)
      const rest = shown.filter((s) => !ids.has(s.id) && s.type !== "link").map(hullOf);
      if (!rest.length) return;
      box = boundsOf(rest);
    }
    const dx = kind === "left" ? box.x - b.x : kind === "hcenter" ? box.x + box.w / 2 - (b.x + b.w / 2) : kind === "right" ? box.x + box.w - (b.x + b.w) : 0;
    const dy = kind === "top" ? box.y - b.y : kind === "vmiddle" ? box.y + box.h / 2 - (b.y + b.h / 2) : kind === "bottom" ? box.y + box.h - (b.y + b.h) : 0;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    commit(items.map((s) => (ids.has(s.id) ? { ...s, x: Math.round(s.x + dx), y: Math.round(s.y + dy) } : s)));
  };
  const alignSel = (kind: AlignKind) => {
    const units = unitsOfSel();
    if (units.length < 2) return;
    const b = boundsOf(units);
    const to = (u: Unit) =>
      kind === "left" ? { x: b.x }
      : kind === "hcenter" ? { x: b.x + b.w / 2 - u.w / 2 }
      : kind === "right" ? { x: b.x + b.w - u.w }
      : kind === "top" ? { y: b.y }
      : kind === "vmiddle" ? { y: b.y + b.h / 2 - u.h / 2 }
      : { y: b.y + b.h - u.h };
    moveUnits(new Map(units.map((u) => [u, to(u)])));
  };

  /** 간격: gap이 없으면 양 끝은 두고 사이를 똑같이, 있으면 그 간격으로 나란히 (D45) */
  const spreadSel = (axis: "x" | "y", gap?: number) => {
    const units = unitsOfSel().sort((a, c) => a[axis] - c[axis]);
    if (units.length < 2) return;
    const size = axis === "x" ? "w" : "h";
    const b = boundsOf(units);
    const g = gap ?? (b[size] - units.reduce((t, u) => t + u[size], 0)) / (units.length - 1);
    let cur = units[0][axis];
    const next = new Map<Unit, { x?: number; y?: number }>();
    for (const u of units) {
      next.set(u, { [axis]: cur });
      cur += u[size] + g;
    }
    moveUnits(next);
  };

  /** ▦ 균등 간격 (D79): 지금 놓인 줄 그대로, 줄마다 왼쪽부터 같은 간격으로 */
  const tidySel = (gap = 24) => {
    const units = unitsOfSel().sort((p, q) => p.y + p.h / 2 - (q.y + q.h / 2));
    if (units.length < 2) return;
    const b = boundsOf(units);
    const rows: Unit[][] = [];
    for (const u of units) {
      const row = rows[rows.length - 1];
      const r = row && boundsOf(row);
      if (r && u.y + u.h / 2 < r.y + r.h) row.push(u);
      else rows.push([u]);
    }
    const next = new Map<Unit, { x?: number; y?: number }>();
    let y = b.y;
    for (const row of rows) {
      let x = b.x;
      for (const u of row.sort((p, q) => p.x - q.x)) {
        next.set(u, { x, y });
        x += u.w + gap;
      }
      y += Math.max(...row.map((u) => u.h)) + gap;
    }
    moveUnits(next);
  };

  /**
   * 🖼 무드보드 정리 (사용자 2026-12-24): 고른 것을 반듯한 직사각형 안에 빈틈없이
   * - col(세로 흐름): 폭이 같은 기둥 n개에 위에서 아래로. 기둥 끝은 사진을 조금씩 잘라 맞춰요
   * - row(가로 흐름): 높이가 같은 줄 n개에 왼쪽에서 오른쪽으로. 줄 끝은 폭을 맞춰요
   * 사진은 둥근 네모 마스크(D161)에 넣어 원본은 그대로 — 두 번 누르면 흐린 원본을 보며 보이는 부분을 옮겨요
   * 글 · 도형은 자르지 않고 원래 비율 그대로 한 칸
   */
  const moodBase = useRef<{ ids: string; items: BoardItem[] } | null>(null);
  const moodSel = (dir: "col" | "row", n: number, gap: number, radius: number, fresh: boolean) => {
    // 설정 창에서 값을 바꿔 다시 정리할 땐 처음(정리 전) 모습에서 다시 계산해요 — 되돌리기도 한 번에
    // 범위: 2개 이상 고르면 고른 것만, 아무것도 안 고르면 보드의 사진 전체 (엑셀 정렬 · 피그마 정리처럼)
    const whole = selItems.length < 2;
    const ids = whole ? "*" : selItems.map((it) => it.id).sort().join();
    if (fresh || moodBase.current?.ids !== ids) moodBase.current = { ids, items };
    const base = moodBase.current.items;
    const fits = (it: BoardItem) => it.type !== "link" && !it.hidden && it.type !== "frame" && !it.locked && !it.rotate;
    const list = whole ? base.filter((it) => it.type === "pick" && fits(it) && pickOf.has(it.pickId)) : base.filter((it) => multi.includes(it.id) && fits(it));
    if (list.length < 2) return showHint(whole ? "정리할 자료가 2개 이상 있어야 해요" : "2개 이상 골라 주세요 (구역 · 잠긴 것 · 돌린 것은 빠져요)");
    const b = boundsOf(list.map(hullOf));
    const W = Math.max(240, Math.round(b.w));
    const ratio = (it: BoardItem) => (it.type === "pick" && it.mask ? it.mask.ratio : it.w / Math.max(1, it.h));
    const order = [...list].sort((p, q) => p.y - q.y || p.x - q.x);
    const place = new Map<string, { x: number; y: number; w: number; h: number }>();
    if (dir === "col") {
      const cols = Math.max(1, Math.min(n, order.length));
      const cw = (W - gap * (cols - 1)) / cols;
      const stacks: BoardItem[][] = Array.from({ length: cols }, () => []);
      const tall = Array(cols).fill(0);
      for (const it of order) {
        const c = tall.indexOf(Math.min(...tall));
        stacks[c].push(it);
        tall[c] += cw / ratio(it) + gap;
      }
      const goal = tall.reduce((t, v) => t + v, 0) / cols - gap;
      stacks.forEach((st, c) => {
        const fixed = st.filter((it) => it.type !== "pick").reduce((t, it) => t + cw / ratio(it), 0);
        const pics = st.filter((it) => it.type === "pick").reduce((t, it) => t + cw / ratio(it), 0);
        const room = goal - fixed - gap * (st.length - 1);
        const f = pics > 0 ? Math.max(0.6, Math.min(1.6, room / pics)) : 1;
        let y = b.y;
        for (const it of st) {
          const h = (cw / ratio(it)) * (it.type === "pick" ? f : 1);
          place.set(it.id, { x: b.x + c * (cw + gap), y, w: cw, h });
          y += h + gap;
        }
      });
    } else {
      const lines = Math.max(1, Math.min(n, order.length));
      const sum = order.reduce((t, it) => t + ratio(it), 0);
      const per = sum / lines;
      const rows: BoardItem[][] = [[]];
      let acc = 0;
      for (const it of order) {
        if (acc >= per * 0.98 && rows.length < lines) {
          rows.push([]);
          acc = 0;
        }
        rows[rows.length - 1].push(it);
        acc += ratio(it);
      }
      let y = b.y;
      for (const row of rows) {
        const rs = row.reduce((t, it) => t + ratio(it), 0);
        const h = (W - gap * (row.length - 1)) / rs;
        let x = b.x;
        for (const it of row) {
          const w = h * ratio(it);
          place.set(it.id, { x, y, w, h });
          x += w + gap;
        }
        y += h + gap;
      }
    }
    const r2 = (v: number) => Math.round(v * 10) / 10;
    // 정리한 뒤 길어지면, 바로 아래에 있던 것(가로로 겹치는 것)만 그만큼 같이 내려가요 — 겹쳐 덮지 않게
    const bottom = Math.max(...[...place.values()].map((a) => a.y + a.h));
    const under = (it: BoardItem) => !place.has(it.id) && it.type !== "link" && it.type !== "frame" && !it.locked && !it.hidden && it.y >= b.y + b.h - 4 && it.x < b.x + W && it.x + it.w > b.x;
    const top = Math.min(Infinity, ...base.filter(under).map((it) => it.y));
    const push = Math.max(0, bottom + gap - top); // 모자랄 때만, 모자란 만큼
    const below = (it: BoardItem) => push > 0 && under(it);
    commit(
      base.map((it) => {
        const at = place.get(it.id);
        if (!at) return below(it) ? { ...it, y: r2(it.y + push) } : it;
        const box = { x: r2(at.x), y: r2(at.y), w: r2(at.w), h: r2(at.h) };
        if (it.type !== "pick") return { ...it, ...box };
        const old = it.mask;
        const mask: PickMask = old
          ? { ...old, shape: { ...old.shape, radius }, k: 1, dx: 0, dy: 0 }
          : { shape: { kind: "rect", color: "#000000", size: 0, noLine: true, radius }, dx: 0, dy: 0, k: 1, ratio: it.w / Math.max(1, it.h), rotate: undefined, opacity: it.opacity };
        return { ...it, ...box, mark: undefined, mask };
      }),
      base,
    );
    askBackupOnce();
    const photos = list.every((it) => it.type === "pick" && pickOf.get(it.pickId)?.kind === "image"); // 문서 · 링크가 섞이면 "자료" (D384)
    showHint(`${photos ? `사진 ${list.length}장을` : `${whole ? "자료 " : ""}${list.length}개를`} 무드보드로 정리했어요 · Ctrl+Z로 되돌려요`);
  };

  // ---------- 📐 모양 (D79): 위치 · 크기 · 회전 · 뒤집기 · 투명도 · 모서리 ----------
  const setProps = (list: BoardItem[], of: (it: BoardItem) => Patch | null) => {
    const ids = new Set(list.map((it) => it.id));
    commit(
      items.map((s) => {
        const face = s.type === "pick" ? asShape(s) : null; // ◇ 마스크한 사진은 도형처럼 (D161)
        const patch = ids.has(s.id) ? of(face ?? s) : null;
        if (patch && face && s.type === "pick") return patchMask(s, patch);
        return patch ? ({ ...s, ...patch } as BoardItem) : s;
      }),
    );
  };
  const setProp = (list: BoardItem[], field: PropField, n: number) =>
    setProps(list, (it) => {
      if (field === "x") return { x: Math.round(n) };
      if (field === "y") return { y: Math.round(n) };
      if (field === "rotate") return it.type === "frame" ? null : { rotate: ((((n + 180) % 360) + 360) % 360) - 180 };
      if (field === "opacity") return { opacity: n >= 100 ? undefined : Math.max(n, 5) }; // 아주 안 보이면 못 찾아요
      const within = (lo: number, hi: number) => Math.min(Math.max(Math.round(n), lo), hi);
      if (field === "radius") return hasRadius(it) ? { radius: within(0, 400) } : null;
      // ◇ 도형마다 다른 값 (D160)
      if (field === "sides" || field === "ratio" || field === "lean" || field === "corners" || field[0] === "c") {
        if (it.type !== "shape") return null;
        if (field === "sides") return it.kind === "polygon" || it.kind === "star" ? { sides: within(SIDES.min, SIDES.max) } : null;
        if (field === "ratio") return it.kind === "star" ? { ratio: within(5, 100) } : null;
        if (field === "lean") return it.kind === "trapezoid" || it.kind === "parallelogram" ? { lean: within(LEAN_RANGE[it.kind][0], LEAN_RANGE[it.kind][1]) } : null;
        if (it.kind !== "rect") return null;
        const r = radiusOf(it);
        const four: [number, number, number, number] = it.corners ?? [r, r, r, r];
        if (field === "corners") return n ? { corners: four } : { corners: undefined, radius: Math.max(...four) };
        return { corners: four.map((v, i) => (i === Number(field[1]) ? within(0, 400) : v)) as typeof four };
      }
      // 너비 · 높이: 그림은 비율 그대로, 글 · 도형 · 테이프는 그것만
      const v = Math.min(Math.max(n, minOf(it)), MAX_SIDE);
      if (it.type === "shape" && isLine(it.kind)) return field === "w" ? stretchLine(it, v) : null;
      if (isFree(it)) return { [field]: v, ...(it.type === "text" ? { auto: undefined } : {}) };
      const w = Math.min(Math.max(field === "w" ? v : (v * it.w) / it.h, minOf(it)), MAX_SIDE);
      return { w: Math.round(w), h: Math.round((w * it.h) / it.w) };
    });
  const quarter = (list: BoardItem[]) => setProps(list, (it) => (it.type === "frame" ? null : { rotate: ((it.rotate + 270) % 360) - 180 }));
  const flip = (list: BoardItem[], axis: "x" | "y") =>
    setProps(list, (it) => (it.type === "frame" ? null : axis === "x" ? { flipX: !it.flipX || undefined } : { flipY: !it.flipY || undefined }));

  // ---------- 👁 숨기기 · ▤ 레이어 (D44) ----------
  const setHidden = (id: string, hide: boolean) => {
    commit(update(id, { hidden: hide || undefined }));
    if (hide) setActive(null); // 숨긴 것(또는 거기 이어진 선)을 고른 채로 두지 않아요
    setMenu(null);
  };

  /** 레이어 목록에 보일 이름 */
  const nameOf = (it: BoardItem): string => {
    if (it.type === "pick") {
      const p = pickOf.get(it.pickId);
      return p ? pickLabel(p) : "자료";
    }
    if (it.type === "text") return plainText(it.text).trim().split("\n")[0].slice(0, 24) || (it.bg ? "빈 포스트잇" : "빈 글상자");
    if (it.type === "frame") return it.name || "이름 없는 구역";
    if (it.type === "style") return it.name;
    if (it.type === "link") {
      const a = items.find((s) => s.id === it.from);
      const b = items.find((s) => s.id === it.to);
      return `${a ? nameOf(a).slice(0, 10) : "?"} → ${b ? nameOf(b).slice(0, 10) : "?"}${it.label ? ` · ${it.label}` : ""}`;
    }
    return decorLabel(it);
  };

  const iconOf = (it: BoardItem) =>
    it.type === "pick" ? <Icon name="image" /> : it.type === "text" ? it.bg ? <Icon name="memo" /> : <Icon name="text" /> : it.type === "frame" ? <Icon name="focus" /> : it.type === "style" ? <Icon name="palette" /> : it.type === "link" ? <Icon name="link" /> : it.type === "ink" ? <Icon name="confirm" /> : it.type === "shape" ? <Icon name="parts" /> : <Icon name="smile" />;

  // 선에서 ⊖ 버튼으로 옮겨 가는 동안 사라지지 않게 잠깐 기다려요
  const linkHover = (id: string | null) => {
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    if (id) setHoverLink(id);
    else hoverTimer.current = window.setTimeout(() => setHoverLink(null), 200);
  };

  /** ⌗ 구역: 끌어서 네모를 그려요. 그냥 누르면 기본 크기 (D42) */
  const frameDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 계속해요
    }
    const [x, y] = toBoard(e);
    setFrameDraft({ x0: x, y0: y, x1: x, y1: y });
  };

  const frameMove = (e: React.PointerEvent) => {
    if (!frameDraft) return;
    const [x, y] = toBoard(e);
    setFrameDraft({ ...frameDraft, x1: x, y1: y });
  };

  const frameUp = () => {
    const d = frameDraft;
    if (!d) return;
    setFrameDraft(null);
    let x = Math.min(d.x0, d.x1);
    let y = Math.min(d.y0, d.y1);
    let w = Math.abs(d.x1 - d.x0);
    let h = Math.abs(d.y1 - d.y0);
    if (tool === "text") {
      setTool("select");
      if (w < 12 && h < 12) addBox({ x: d.x0, y: d.y0 });
      else addBox({ x, y }, { w, h });
      return;
    }
    if (w < 20 && h < 20) {
      w = 480;
      h = 320;
      x = d.x0 - w / 2;
      y = d.y0 - h / 2;
    }
    w = Math.max(w, MIN_FRAME);
    h = Math.max(h, MIN_FRAME);
    const n = items.filter((s) => s.type === "frame").length + 1;
    const it: BoardItem = { id: crypto.randomUUID(), type: "frame", name: `구역 ${n}`, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), rotate: 0, z: 0 }; // 위 40칸 = 이름표 자리
    commit([...items, it]);
    askBackupOnce();
    setTool("select");
    setActive(it.id);
    setRenaming(it.id); // 바로 이름을 써요
  };

  const rename = (id: string, name: string) => {
    setRenaming(null);
    const it = items.find((s) => s.id === id);
    const next = name.trim();
    if (it?.type === "frame" && next && next !== it.name) commit(update(id, { name: next, tidy: undefined })); // 🧹 이름을 고치면 내 구역이 돼요 (D144)
    if (it?.type === "style" && next && next !== it.name) commit(update(id, { name: next.slice(0, 60), ...(it.system ? { edited: [...new Set([...(it.edited ?? []), "title" as const])] } : {}) }));
  };

  // ---------- 🎨 스타일 추출 (D170) ----------
  /** 이 보드의 사진 (대표 이미지 고르기 · 교체) */
  const stylePhotos = (): StylePhoto[] =>
    items.flatMap((it) => {
      const p = it.type === "pick" ? pickOf.get(it.pickId) : undefined;
      const blob = p && (p.image ?? p.thumb); // 썸네일은 세로로 긴 그림의 위쪽만 담아서 원본 크기로 (D170)
      return p && blob ? [{ id: p.id, label: pickLabel(p), blob, logo: looksLogo(p, pickLabel(p)), origin: p.origin }] : [];
    });
  /** 🎯 색을 찾을 사진들: 보드에 보이는 자료 사진, 위에 있는 것부터 */
  const colorPhotos = (): Photo[] =>
    items
      .flatMap((it) => {
        const p = it.type === "pick" && !it.hidden ? pickOf.get(it.pickId) : undefined;
        return p && it.type === "pick" && (p.image ?? p.thumb) && !isDoc(p) ? [{ it, pick: p, ratio: ratioOf(p) }] : [];
      })
      .sort((a, b) => b.it.z - a.it.z);
  const colorItem = items.find((s): s is StyleItem => s.type === "style" && s.id === colorAsk?.id);
  const moodItem = items.find((s): s is StyleItem => s.type === "style" && s.id === moodAsk);
  const moodNow = (it: PickItem) => (moodLive?.has(it.id) ? moodLive.get(it.id) : it.mood);
  const askMood = (id: string) => {
    if (!memberCan("분위기 바꾸기", { do: "mood", ids: [id] })) return;
    if (editing) finishEdit();
    setColorAsk(null);
    setMoodAsk(id);
  };
  const closeMood = () => {
    const v = colorBack.current;
    colorBack.current = null;
    setMoodAsk(null);
    if (v) flyTo(v.zoom, v.ox, v.oy);
  };
  /** 창에 가리지 않는 자리에 사진들이 다 보이게 */
  const showMood = ({ left, bottom }: { left: number; bottom: number }) => {
    const list = colorPhotos();
    if (!list.length) return;
    colorBack.current ??= viewRef.current;
    let roof = 0;
    if (bottom && boxRef.current) {
      // 📱 아래 창 위로 보드가 보이게. 확대 단추 줄 아래에 사진을 모아요
      boxRef.current.scrollIntoView({ block: "start" });
      bottom = Math.max(0, boxRef.current.getBoundingClientRect().bottom - (innerHeight - bottom));
      roof = 56;
    }
    const b = boundsOf(list.map((p) => hullOf(p.it)));
    const [kw, kh] = [width / Math.max(120, width - left), viewH / Math.max(60, viewH - bottom - roof)];
    const k = Math.max((b.w * kw) / width, (b.h * kh) / viewH) * 1.06; // 화면 1칸이 보드에서 얼마인지
    const cx = b.x + b.w / 2 - (left / 2) * k;
    const cy = b.y + b.h / 2 + ((bottom - roof) / 2) * k;
    fitBox({ x: cx - (width * k) / 2, y: cy - (viewH * k) / 2, w: width * k, h: viewH * k }, 0);
  };
  const photoName = (f: Photo) => pickLabel(f.pick);
  /** 색을 눌렀어요: 보는 중 = 출처 보기 · 편집 중 = 색 바꾸기 */
  const askColor = (it: StyleItem, i: number, rect: DOMRect) => {
    setColorLive(null);
    setColorAsk((c) => ({ id: it.id, i, see: edit ? undefined : it.colors[i], rect, key: (c?.key ?? 0) + 1 }));
  };
  const inSystem = (it: BoardItem) => items.some((f) => f.type === "frame" && f.name.includes("디자인 시스템") && it.x >= f.x && it.y >= f.y && it.x + it.w <= f.x + f.w && it.y + it.h <= f.y + f.h);
  /** 보는 중에 꾸밈을 눌렀을 때: 낱개로 놓인 디자인 시스템도 색 = 출처 · 코드 = 복사, 나머지는 고르기 */
  const tapDecor = (ids: string[]) => {
    const it = items.find((s) => s.id === ids[0]);
    if (it && inSystem(it)) {
      const fill = it.type === "shape" ? fillOf(it) : null;
      const code = it.type === "text" ? it.text.trim().match(/^#[0-9a-f]{6}\b/i)?.[0].toUpperCase() : undefined;
      if (fill && splitAlpha(fill).alpha === 100) return setColorAsk((c) => ({ id: it.id, i: -1, see: splitAlpha(fill).hex.toUpperCase(), rect: new DOMRect(), key: (c?.key ?? 0) + 1 }));
      if (code) return void (navigator.clipboard?.writeText(code) ?? Promise.reject()).then(() => showHint(`${code} 복사했어요`), () => showHint("복사하지 못했어요"));
    }
    grab(ids);
  };
  /** 높이는 내용에 맞춰요 (실행 취소 기록 없이) */
  const fitStyle = (id: string, h: number) =>
    setSaved((prev) => prev && prev.map((s) => (s.id === id && s.type === "style" && Math.abs(s.h - h) > 1 ? { ...s, h } : s)));
  /** 고른 자료 옆 빈 곳: 오른쪽 → 아래 → 맨 오른쪽 (다른 것을 가리지 않게. 구역은 바탕이라 괜찮아요) */
  const spotFor = (sel: Box, w: number, h: number, list: BoardItem[]): { x: number; y: number } => {
    const G = 24;
    const others = list.filter((it) => it.type !== "link" && it.type !== "frame" && !it.hidden).map(hullOf);
    const free = (x: number, y: number) => !others.some((o) => x < o.x + o.w + G && x + w + G > o.x && y < o.y + o.h + G && y + h + G > o.y);
    for (let dx = 0; dx <= 1200; dx += 60) for (let dy = 0; dy <= 600; dy += 40) if (free(sel.x + sel.w + G + dx, sel.y + dy)) return { x: Math.round(sel.x + sel.w + G + dx), y: Math.round(sel.y + dy) };
    for (let dy = 0; dy <= 1200; dy += 40) for (let dx = 0; dx <= 600; dx += 60) if (free(sel.x + dx, sel.y + sel.h + G + dy)) return { x: Math.round(sel.x + dx), y: Math.round(sel.y + sel.h + G + dy) };
    const right = others.length ? Math.max(...others.map((o) => o.x + o.w)) : sel.x + sel.w;
    return { x: Math.round(right + G * 2), y: Math.round(sel.y) };
  };
  const extracting = useRef(false);
  const extractStyle = async (ids: string[]) => {
    if (!memberCan("디자인 시스템", { do: "extract", ids })) return;
    if (extracting.current) return;
    const chosen = items
      .filter((it) => ids.includes(it.id) && it.type !== "link" && it.type !== "style" && it.type !== "frame" && !it.hidden)
      .sort((a, b) => a.y - b.y || a.x - b.x);
    if (!chosen.length) return showHint("스타일을 뽑을 자료를 선택해 주세요");
    extracting.current = true;
    showHint("스타일을 뽑는 중…");
    try {
      const mine = ownColors(chosen, looked);
      const shots = chosen.flatMap((it) => {
        const p = it.type === "pick" ? pickOf.get(it.pickId) : undefined;
        const blob = p && (p.image ?? p.thumb); // 썸네일은 세로로 긴 그림의 위쪽만 담아서 원본 크기로 (D170)
        return p && blob ? [{ p, blob, logo: looksLogo(p, pickLabel(p)) }] : [];
      });
      const cands = (await Promise.all(shots.map((s) => photoColors(s.blob).catch(() => [])))).flat();
      const colors = [...mine, ...pickPhotoColors(cands, mine)];
      const face = shots.find((s) => s.logo) ?? shots[0];
      const image = face ? ((await styleImageOf(face.blob, face.p.id, face.logo, face.p.origin)) ?? undefined) : undefined;
      const fonts = fontsOf(chosen, looked, plainText);
      const now = latest.current;
      const taken = now.flatMap((it) => (it.type === "style" ? [it.name] : []));
      const sel = boundsOf(chosen.map(hullOf));
      const estH = 44 + (image ? 200 : 0) + (colors.length ? Math.ceil(Math.min(colors.length, 12) / 4) * 58 + 26 : 0) + (fonts.length ? fonts.length * 64 + 26 : 0) + 40;
      const sw = styleW(colors.length);
      const at = spotFor(sel, sw, estH, now);
      const it: BoardItem = { id: crypto.randomUUID(), type: "style", name: styleName(name, taken), x: at.x, y: at.y, w: sw, h: estH, rotate: 0, z: Math.max(0, ...now.map((s) => s.z)) + 1, colors, fonts, image, tags: [], memo: "" };
      commit([...now, it], now);
      askBackupOnce();
      setMulti([]);
      setActive(it.id);
      showHint(`스타일 가이드를 만들었어요 · ${it.name}`);
    } catch {
      showHint("스타일을 뽑지 못했어요");
    } finally {
      extracting.current = false;
    }
  };

  // ---------- 🧩 디자인 시스템 틀 (2026-12-23 사용자) ----------
  /** 프로젝트 자료(사진 · 메모 · 문서 속 글자)에서 초안을 골라 채워요. only = 이 자리만 (다시 채우기) */
  const draftSystem = async (only?: SystemPart[]): Promise<Partial<StyleItem>> => {
    const short = name.replace(/^예시\s*·\s*/, "").split(/\s/)[0] || "제목";
    const want = (k: SystemPart) => !only || only.includes(k);
    const order = (p: Pick) => (p.stage === "final" ? 0 : p.stage === "confirm" ? 1 : 2);
    const shots = [...picks]
      .filter((p) => (p.image ?? p.thumb) && !isDoc(p))
      .sort((a, b) => order(a) - order(b))
      .slice(0, 6);
    const out: Partial<StyleItem> = { drafted: [], from: {} };
    const mark = (k: SystemPart, from?: string) => {
      out.drafted!.push(k);
      if (from) out.from![k] = from;
    };
    if (want("colors") && shots.length) {
      const cands = (await Promise.all(shots.map((p) => photoColors((p.image ?? p.thumb)!).catch(() => [])))).flat();
      const colors = pickPhotoColors(cands, [], 4);
      if (colors.length) {
        out.colors = colors;
        out.names = colors.map(colorName);
        mark("colors", `사진 ${shots.length}장`);
      }
    }
    if (want("images") && shots.length) {
      const logoFirst = [...shots].sort((a, b) => Number(looksLogo(b, pickLabel(b))) - Number(looksLogo(a, pickLabel(a))) || order(a) - order(b)).slice(0, 3);
      const imgs = (await Promise.all(logoFirst.map((p) => styleImageOf((p.image ?? p.thumb)!, p.id, looksLogo(p, pickLabel(p)), p.origin)))).filter((x): x is StyleImage => !!x);
      if (imgs.length) {
        out.images = imgs;
        mark("images", `최종본 · 시안 사진`);
      }
    }
    const src = sourcesOf(picks, pickLabel);
    if (want("fonts")) {
      const named = fontsIn(src);
      const onBoard = fontsOf(items.filter((it) => it.type === "text"), looked, plainText);
      const fonts: StyleFont[] = named.length
        ? named.map((f, i) => ({ font: f.font, weight: i === 0 ? 700 : 400, size: i === 0 ? 34 : 16, color: "#262626", sample: i === 0 ? `${short} 제목` : "본문 글자 가나다 Abc" }))
        : onBoard.length
          ? onBoard.slice(0, 2).map((f, i) => ({ ...f, sample: i === 0 ? `${short} 제목` : "본문 글자 가나다 Abc" }))
          : [
              { font: "pretendard", weight: 700, size: 34, color: "#262626", sample: `${short} 제목` },
              { font: "pretendard", weight: 400, size: 16, color: "#262626", sample: "본문 글자 가나다 Abc" },
            ];
      out.fonts = fonts;
      mark("fonts", named[0]?.from ?? (onBoard.length ? "보드의 글" : undefined));
    }
    if (want("tone")) {
      const t = pickTone(src);
      out.tone = t?.text ?? "";
      if (t) mark("tone", t.from);
    }
    if (want("rules")) {
      const r = pickRules(src);
      out.rules = r.map((x) => x.text);
      if (r.length) mark("rules", r[0].from);
    }
    return out;
  };
  /** [디자인 시스템] 버튼: 보드 맨 위 왼쪽에 틀을 놓고 초안을 채워요 */
  const makeSystem = async () => {
    if (extracting.current || !memberCan("디자인 시스템", { do: "system" })) return;
    extracting.current = true;
    showHint("사진과 글을 보고 디자인 시스템을 채우는 중…");
    try {
      const d = await draftSystem();
      const now = latest.current;
      const boxes = now.filter((it) => it.type !== "link" && !it.hidden).map(hullOf);
      const h = 640;
      const x = boxes.length ? Math.min(...boxes.map((b) => b.x)) : 40;
      const y = boxes.length ? Math.min(...boxes.map((b) => b.y)) - h - 80 : 40;
      const taken = now.flatMap((it) => (it.type === "style" ? [it.name] : []));
      let nm = systemTitle();
      for (let i = 2; taken.includes(nm); i++) nm = `${systemTitle()} ${i}`;
      const it: StyleItem = { id: crypto.randomUUID(), type: "style", system: true, name: nm, x: Math.round(x), y: Math.round(y), w: SYS.w, h, rotate: 0, z: Math.max(0, ...now.map((s) => s.z)) + 1, colors: [], fonts: [], tags: [], memo: "", ...d };
      commit([...now, it], now);
      askBackupOnce();
      setActive(it.id);
      goRegion(it);
      showHint((d.drafted?.length ?? 0) > 0 ? "자료를 보고 자동으로 채웠어요 · 글은 두 번 눌러 고쳐요" : "빈 틀을 놓았어요 · ＋를 눌러 채워요");
      return it.id;
    } catch {
      showHint("디자인 시스템을 만들지 못했어요");
    } finally {
      extracting.current = false;
    }
  };
  /** 틀 기본 이름 (예시 머리말은 빼요) */
  const systemTitle = () => `${name.replace(/^예시\s*·\s*/, "")} · 디자인 시스템`;
  /** [업데이트] 버튼: 직접 고친 곳이 있으면 어떻게 할지 물어요 (없으면 바로) */
  const askUpdate = (id: string) => {
    if (!memberCan("디자인 시스템", { do: "update", ids: [id] })) return;
    const cur = latest.current.find((x) => x.id === id);
    if (!cur || cur.type !== "style") return;
    if (cur.edited?.length) setSysAsk(id);
    else void updateSystem(id, "reset");
  };
  /**
   * 업데이트 세 가지 (사용자 2026-12-23)
   * - keep: 직접 고친 자리는 그대로, 자동으로 채운 자리만 지금 자료로
   * - merge: 고친 내용과 새 자료를 합쳐 정리 (겹치면 하나로 · 색은 진한 → 밝은 · 글꼴은 큰 것부터 · 로고 먼저). 내가 쓴 글은 지우지 않아요
   * - reset: 고친 것은 버리고 처음 상태로
   * 어느 쪽이든 되돌리기(Ctrl+Z) 한 번이면 전으로
   */
  const updateSystem = async (id: string, mode: "keep" | "merge" | "reset") => {
    setSysAsk(null);
    const cur = latest.current.find((x) => x.id === id);
    if (!cur || cur.type !== "style") return;
    const ALL: SystemPart[] = ["colors", "fonts", "tone", "rules", "images"];
    const mine = new Set(cur.edited ?? []);
    showHint("지금 자료로 업데이트하는 중…");
    if (mode === "keep") {
      const parts = ALL.filter((k) => !mine.has(k));
      const d = await draftSystem(parts);
      commit(update(id, { ...d, drafted: d.drafted, from: { ...cur.from, ...d.from } } as Patch));
      return showHint(`직접 고친 곳은 그대로 두고 업데이트했어요 · 되돌리려면 Ctrl+Z`);
    }
    const d = await draftSystem();
    if (mode === "reset") {
      commit(update(id, { ...d, name: systemTitle(), labels: undefined, edited: [], spots: undefined, first: undefined } as Patch));
      return showHint("처음 상태로 다시 채웠어요 · 되돌리려면 Ctrl+Z");
    }
    const t = tidySystem({
      colors: [...cur.colors, ...(d.colors ?? [])],
      names: [...cur.colors.map((c, i) => shownName(cur.names?.[i], c)), ...(d.names ?? [])],
      fonts: [...cur.fonts, ...(d.fonts ?? [])],
      rules: [...(cur.rules ?? []), ...(d.rules ?? [])],
      images: [...(cur.images ?? []), ...(d.images ?? [])],
    });
    const tone = mine.has("tone") || !d.tone ? cur.tone : d.tone;
    commit(update(id, { ...t, tone, drafted: (d.drafted ?? []).filter((k) => !mine.has(k)), from: { ...cur.from, ...d.from } } as Patch));
    showHint(`고친 내용과 합쳐 정리했어요 · 색 ${t.colors.length} · 글꼴 ${t.fonts.length} · 규칙 ${t.rules.length} · 이미지 ${t.images.length} · 되돌리려면 Ctrl+Z`);
  };
  /** 배열 정리 끄기: 보이는 자리 그대로 낱개(구역 · 글 · 네모 · 사진)로. 그다음부터는 리픽이 자리를 바꾸지 않아요 */
  const unlockSystem = (id: string, parts: UnlockPart[]) => {
    const now = latest.current;
    const sys = now.find((x) => x.id === id);
    if (!sys || sys.type !== "style") return;
    let z = Math.max(0, ...now.map((s) => s.z)) + 1;
    const group = crypto.randomUUID();
    const made: BoardItem[] = [{ id: crypto.randomUUID(), type: "frame", name: sys.name, x: sys.x, y: sys.y, w: sys.w, h: sys.h, rotate: 0, z: 0, sys: "title" }];
    let skipped = 0;
    for (const p of parts) {
      const at = { x: sys.x + p.x, y: sys.y + p.y, w: Math.max(8, p.w), h: Math.max(8, p.h), rotate: 0, z: z++, sys: p.s, group };
      const one = p.s === "label" || p.s === "hex" || p.s === "name" || p.s === "title" || p.s === "font";
      if (p.k === "text") made.push({ ...at, id: crypto.randomUUID(), type: "text", w: at.w + (one ? 12 : 4), text: p.s === "rule" ? `· ${p.text}` : p.text, bg: null, font: p.font, weight: p.weight, size: p.size, color: p.color, align: "left", ...(one ? { auto: true } : {}) });
      else if (p.k === "rect") made.push({ ...at, id: crypto.randomUUID(), type: "shape", kind: "rect", color: "#e5e5e5", size: 1, fillColor: p.fill, radius: 12 });
      else if (pickOf.has(p.pickId)) made.push({ ...at, id: now.some((x) => x.id === p.pickId) || made.some((x) => x.id === p.pickId) ? crypto.randomUUID() : p.pickId, type: "pick", pickId: p.pickId }); // 이미 보드에 있으면 복사본으로 (D88)
      else skipped++;
    }
    commit([...now.filter((x) => x.id !== id), ...made], now);
    setActive(null);
    showHint(`배열 정리를 껐어요 · 이제 마음대로 옮겨요${skipped ? ` (지워진 자료의 사진 ${skipped}장은 빠졌어요)` : ""} · 다시 모으려면 여러 개 고르고 [틀로 정리]`);
  };
  /** 틀로 정리: 고른 칸들을 다시 틀 하나로. 풀었던 자리는 그 자리로, 새로 더한 것은 모양을 보고 넣어요. 겹치는 건 합치고 순서를 맞춰요 (업데이트 ②와 같은 규칙) */
  const packSystem = async (ids: string[]) => {
    if (!memberCan("디자인 시스템", { do: "pack", ids })) return;
    const now = latest.current;
    const chosen = now.filter((it) => ids.includes(it.id) && it.type !== "link" && !it.hidden).sort((a, b) => a.y - b.y || a.x - b.x);
    if (!chosen.length) return showHint("정리할 것을 골라 주세요");
    const box = boundsOf(chosen.map(hullOf));
    const frame = chosen.find((it) => it.type === "frame" && it.sys === "title");
    const colors: string[] = [], names: string[] = [], fonts: StyleFont[] = [], rules: string[] = [], images: StyleImage[] = [];
    let tone = "";
    let title = frame?.type === "frame" ? frame.name : systemTitle();
    const texts = chosen.filter((it): it is TextItem => it.type === "text");
    for (const it of chosen) {
      if (it.type === "shape" && it.fillColor) {
        colors.push(it.fillColor);
        // 바로 아래 이름 글 (풀 때 칩 아래에 있던 것)
        const nm = texts.find((t) => t.sys === "name" && Math.abs(t.x - it.x) < 12 && t.y > it.y && t.y - (it.y + it.h) < 60);
        names.push(shownName(nm?.text.trim(), it.fillColor));
      } else if (it.type === "pick") {
        const p = pickOf.get(it.pickId);
        const blob = p && (p.image ?? p.thumb);
        const img = p && blob ? await styleImageOf(blob, p.id, looksLogo(p, pickLabel(p)), p.origin) : null;
        if (img) images.push(img);
      } else if (it.type === "style" && !it.system) {
        it.colors.forEach((c) => (colors.push(c), names.push(colorName(c))));
        fonts.push(...it.fonts);
        if (it.image) images.push(it.image);
      }
    }
    for (const t of texts) {
      const v = plainText(looked(t).text).trim();
      if (!v || t.sys === "hex" || t.sys === "name" || t.sys === "label") continue;
      if (t.sys === "title") title = v;
      else if (t.sys === "tone") tone = tone ? `${tone} ${v}` : v;
      else if (t.sys === "font" || (!t.sys && looked(t).size >= 24)) fonts.push({ font: looked(t).font, weight: looked(t).weight, size: looked(t).size, color: looked(t).color, sample: v.slice(0, 24) });
      else rules.push(...v.split("\n").map((x) => x.replace(/^[·\-•]\s*/, "").trim()).filter(Boolean));
    }
    const drop = new Set(chosen.filter((it) => it.sys || it.type === "shape" || it.type === "text" || (it.type === "style" && !it.system)).map((it) => it.id));
    // 사진은 보드에도 남겨요 (자료 칸이라 틀에는 작은 그림으로만)
    const rest = now.filter((it) => !drop.has(it.id) || (it.type === "pick" && !it.sys));
    const t = tidySystem({ colors, names, fonts, rules, images });
    const it: StyleItem = { id: crypto.randomUUID(), type: "style", system: true, name: title, x: Math.round(box.x), y: Math.round(box.y), w: SYS.w, h: 640, rotate: 0, z: Math.max(0, ...now.map((s) => s.z)) + 1, ...t, tone, tags: [], memo: "", drafted: [], edited: ["colors", "fonts", "tone", "rules", "images"] };
    commit([...rest.filter((x) => !(x.type === "pick" && x.sys)), it], now);
    setMulti([]);
    setActive(it.id);
    showHint(`틀로 정리했어요 · 색 ${t.colors.length} · 글꼴 ${t.fonts.length} · 규칙 ${t.rules.length} · 이미지 ${t.images.length}`);
  };

  // ---------- ✍️ 글 (S25b ①) ----------
  const startEdit = (it: TextItem) => {
    if (it.locked) return showHint("잠긴 글이에요 · [레이어]에서 잠금을 풀 수 있어요"); // 🔒 D214
    setActive(it.id);
    setEditing(it.id);
    setDraft(it.text);
    setDraftLinks(it.links ?? []);
    caretTo.current = it.text.length; // 커서는 글 끝에
    setMenu(null);
  };

  /** 쓰던 글을 마무리한 모습 (빈 글상자는 없어져요, D39). 바뀐 게 없으면 null */
  const finished = (): BoardItem[] | null => {
    const it = editing ? items.find((s) => s.id === editing) : undefined;
    if (!it || it.type !== "text") return null;
    if (it.bg === null && noWords(draft)) return without(items, it.id);
    const links = draftLinks.length ? draftLinks : undefined;
    const sameLinks = JSON.stringify(links ?? []) === JSON.stringify(it.links ?? []);
    return draft !== it.text || !sameLinks ? update(it.id, { text: draft, links, tidy: undefined }) : null;
  };

  useEffect(() => {
    finishRef.current = finished;
  });

  const finishEdit = () => {
    if (!editing) return;
    const next = finished();
    const gone = next && !next.some((s) => s.id === editing);
    setEditing(null);
    if (fresh.current === editing) {
      // 방금 만든 글상자: 빈 채로 두면 없던 일, 썼으면 ↶ 한 번에 통째로
      fresh.current = null;
      const prev = without(items, editing);
      if (next && !gone) {
        commit(next, prev);
        askBackupOnce();
      } else {
        setSaved(prev);
        setActive(null);
      }
      return;
    }
    if (next) commit(next);
    if (gone) setActive(null);
  };

  /** 지금 보이는 곳 가운데 자리 (D39). 같은 자리에 꾸민 게 있으면 조금씩 비켜요 */
  const placeAt = (w: number, h: number, base: BoardItem[]) => {
    const box = boxRef.current?.getBoundingClientRect();
    const cv = canvasRef.current?.getBoundingClientRect();
    // 보드 틀에서 지금 보이는 부분의 가운데 (확대·밀림까지 셈해요)
    const visY = box ? Math.min(Math.max(window.innerHeight / 2, box.top), box.bottom) : 0;
    const midY = cv && scale ? (visY - cv.top) / scale : PAD + h / 2;
    const midX = box && cv && scale ? (box.left + box.width / 2 - cv.left) / scale : BOARD_W / 2;
    let y = Math.round(midY - h / 2);
    let x = Math.round(midX - w / 2);
    // 가운데 점끼리 비교해요 (크기가 달라도 겹침을 알아채게)
    const near = (s: BoardItem) => s.type !== "pick" && Math.abs(s.x + s.w / 2 - (x + w / 2)) < 24 && Math.abs(s.y + s.h / 2 - (y + h / 2)) < 24;
    for (let n = 0; n < 20 && base.some(near); n++) {
      x += 40;
      y += 40;
    }
    return { x, y };
  };

  /** 보드를 처음 꾸미면 📦 백업 권유를 한 번만 (D31-5 · D39 ②) */
  const askBackupOnce = () => {
    if (trying.current) return; // 🎁 예시로 체험하는 중에는 묻지 않아요. 내 보드를 꾸밀 때 물어요 (D397)
    wasBoardBackupShown()
      .then((shown) => {
        if (shown) return;
        setBackupAsk("ask");
        void markBoardBackupShown();
      })
      .catch(() => {});
  };

  /** at = 누른 자리(보드 칸). 없으면 보이는 곳 가운데 */
  const addText = (bg: string | null, lined = false, at?: { x: number; y: number }, look: TextStyle = style) => {
    if (!bg && at) return addBox(at);
    setMulti([]); // 새것만 고른 채로
    const w = bg ? 240 : 360;
    const h = bg ? 220 : Math.max(60, Math.round(style.size * 1.5 + 16));
    const base = finished() ?? items; // 쓰던 글이 있으면 먼저 마무리해요
    const pos = at ? { x: Math.round(at.x - w / 2), y: Math.round(at.y - (bg ? h / 2 : 20)) } : placeAt(w, h, base);
    const it: TextItem = { id: crypto.randomUUID(), type: "text", text: "", bg, ...(lined ? { lined: true } : {}), ...pos, w, h, rotate: 0, z: topZ(), ...look, ...(bg ? { color: readableOn(bg === "none" ? (paper ?? PAPER) : bg, style.color) } : {}) };
    commit([...base, it]);
    ensureFont(it.font);
    setActive(it.id);
    setEditing(it.id);
    setDraft("");
  };

  /** T 글상자 (D75): 누른 자리 = 글에 맞춰 커지는 상자 · 끌었으면 그 크기로 고정 */
  const addBox = (at: { x: number; y: number }, size?: { w: number; h: number }) => {
    const pos = size ? at : { x: at.x - 4, y: at.y - style.size * 0.8 };
    const it: TextItem = {
      id: crypto.randomUUID(),
      type: "text",
      text: "",
      bg: null,
      ...(size ? {} : { auto: true }),
      x: Math.round(pos.x),
      y: Math.round(pos.y),
      w: Math.round(Math.max(size?.w ?? style.size * 5, MIN_TEXT)),
      h: Math.round(Math.max(size?.h ?? style.size * 1.35 + 8, MIN_TEXT)),
      rotate: 0,
      z: topZ(),
      ...style,
      color: readableOn(paper ?? PAPER, style.color),
    };
    // 글을 쓰고 나서야 ↶ 기록에 남겨요 (안 쓰면 없던 일)
    fresh.current = it.id;
    setSaved([...(finished() ?? items), it]);
    ensureFont(it.font);
    setActive(it.id);
    setEditing(it.id);
    setDraft("");
  };

  /** 〰️ 그은 선을 따라가는 글 (D78). 짧게 누르기만 했으면 위로 볼록한 선 */
  const drawCurve = (pts: number[]) => {
    const made = drawnCurve(pts, style.size) ?? {
      x: pts[0] - style.size * 5,
      y: pts[1] - style.size * 2,
      w: style.size * 10,
      h: style.size * 4,
      curve: { kind: "arch" as const },
    };
    const it: TextItem = {
      id: crypto.randomUUID(),
      type: "text",
      text: "",
      bg: null,
      curve: made.curve,
      x: Math.round(made.x),
      y: Math.round(made.y),
      w: Math.round(made.w),
      h: Math.round(made.h),
      rotate: 0,
      z: topZ(),
      ...style,
      color: readableOn(paper ?? PAPER, style.color),
    };
    fresh.current = it.id;
    setTool("select");
    setSaved([...(finished() ?? items), it]);
    ensureFont(it.font);
    setActive(it.id);
    setEditing(it.id);
    setDraft("");
  };

  /** 〰️ 쓴 글을 휘게 · 다시 곧게 (D78): 글 길이에 맞춰 칸을 잡고 가운데는 그대로 */
  const setCurve = (id: string, kind: CurveKind | null) => {
    const raw = items.find((s) => s.id === id);
    if (raw?.type !== "text") return;
    if (!kind) {
      tweak(id, { curve: undefined, ...(raw.bg === null ? { auto: true } : {}) });
      return;
    }
    const it = looked(raw);
    const ctx = document.createElement("canvas").getContext("2d");
    const words = plainText(editing === id ? draft : it.text).replace(/\s*\n\s*/g, " ").trim() || "글을 써요";
    if (ctx) ctx.font = `${nearestWeight(it.font, it.weight)} ${it.size}px ${fontOf(it.font).family}`;
    const long = Math.max(ctx?.measureText(words).width ?? it.w, it.size * 3) * 1.04;
    const round = Math.max((long / Math.PI) * 1.05 + it.size * 1.7, it.size * 5);
    const w = Math.round(Math.min(kind === "circle" ? round : kind === "wave" ? long * 0.96 : long * 0.94, MAX_SIDE));
    const h = Math.round(kind === "circle" ? w : kind === "wave" ? it.size * 2.6 : w * 0.24 + it.size * 1.1);
    tweak(id, { curve: { kind }, auto: undefined, w, h, x: Math.round(raw.x + raw.w / 2 - w / 2), y: Math.round(raw.y + raw.h / 2 - h / 2) });
  };

  /** 저절로 커지는 글상자: 글 크기를 잰 값으로 칸을 맞춰요 */
  const fitText = (id: string, w: number, h: number) =>
    setSaved((prev) => prev && prev.map((s) => (s.id === id ? { ...s, w: Math.round(w), h: Math.round(h) } : s)));

  const addDecor = (p: DecorPreset) => {
    askBackupOnce();
    if (p.kind === "text") return addText(p.bg, p.lined);
    setMulti([]);
    const base = finished() ?? items;
    setEditing(null);
    const id = crypto.randomUUID();
    let it: BoardItem;
    if (p.kind === "sticker") {
      const def = stickerOf(p.name);
      it = { id, type: "sticker", name: def.name, ...(isDated(def.name) ? { date: today() } : {}), ...placeAt(def.w, def.h, base), w: def.w, h: def.h, rotate: 0, z: topZ() };
      it = regrid(it, {}); // 📅 달마다 줄 수가 달라요
    } else {
      it = { id, type: "tape", pattern: p.pattern, color: p.color, ...placeAt(TAPE_W, TAPE_H, base), w: TAPE_W, h: TAPE_H, rotate: -4, z: topZ() };
    }
    commit([...base, it]);
    setActive(id);
    addRecentDecor(p)
      .then(setRecent)
      .catch(() => {});
  };

  /** ⭐ 묶음을 통째로 꺼내기 (D99). 꺼낸 것이 모두 골라져 있어서 바로 끌어 옮겨요 */
  const addKit = (kit: Kit) => {
    askBackupOnce();
    const base = finished() ?? items;
    setEditing(null);
    const { w, h } = kitSize(kit.items);
    const at = placeAt(w, h, base);
    // 묶음은 커서 겹치기 쉬워요 → 겹치면 맨 아래 빈 곳에 놓고, 다 보이게 화면을 옮겨요
    const there = base.filter((s) => s.type !== "link" && !s.hidden).map(hullOf);
    if (!kit.sticker && there.some((s) => s.x < at.x + w && at.x < s.x + s.w && s.y < at.y + h && at.y < s.y + s.h)) at.y = Math.round(Math.max(...there.map((s) => s.y + s.h)) + PAD);
    const made = layKit(kit.items, at, topZ(), today());
    commit([...base, ...made]);
    const ids = made.filter((it) => it.type !== "link").map((it) => it.id);
    setMulti(ids.length > 1 ? ids : []);
    setActive(ids.length > 1 ? null : ids[0]);
    setTool("select");
    if (!kit.sticker) fitBox({ ...at, w, h }, 48, Math.max(zoom, 0.5));
  };
  /** ＋ 고친 스티커를 스티커 목록에 (D103). 여러 조각이면 붙일 때 한 묶음으로 움직여요 */
  const toSticker = async (ids: string[]) => {
    const packed = packKit(items, ids);
    if (!packed.length) return showHint("사진 · 링크 자료는 스티커 목록에 못 넣어요");
    const group = packed.length > 1 ? crypto.randomUUID() : undefined;
    const first = packed.find((it) => it.type === "sticker" || (it.type === "text" && it.text.trim()));
    const name = (first?.type === "sticker" ? wordsOf(first).find(Boolean) || stickerOf(first.name).label : first?.type === "text" ? plainText(first.text).trim().split("\n")[0] : "내 스티커").slice(0, 20);
    const kit: Kit = { id: crypto.randomUUID(), name, sticker: true, items: packed.map((it) => ({ ...it, group })) };
    try {
      await setKits([kit, ...(await getKits())]);
      showUndo(`‘${name}’ 스티커를 목록에 넣었어요`, () => void getKits().then((all) => setKits(all.filter((k) => k.id !== kit.id))));
    } catch {
      showHint("스티커를 저장하지 못했어요");
    }
  };
  /** 고른 것(구역이면 안에 든 것까지)을 묶음으로 */
  const toKit = () => {
    const ids = [...new Set(selItems.flatMap((it) => [it.id, ...kidsOf(it, items).map((s) => s.id)]))];
    const packed = packKit(items, ids);
    if (!packed.length) return showHint("글 · 스티커 · 도형을 선택해 주세요. 자료는 묶음에 안 들어가요");
    setKitting({ items: packed, left: items.filter((it) => it.type === "pick" && ids.includes(it.id)).length });
  };

  const saveBackup = async () => {
    setBackupAsk("busy");
    try {
      if (!(await downloadBackup())) return setBackupAsk("ask"); // 🎁 예시 안내에서 취소 (D174)
      setBackupAsk("done");
      setTimeout(() => setBackupAsk(""), 3000);
    } catch {
      setBackupAsk("fail");
    }
  };

  /** 🅰️ 역할 스타일 고치기 → 그 역할 글이 모두 바뀌어요. 이 드로어만 따로면 거기에 (D48) */
  const saveRoles = (next: RoleStyles) => {
    if (drawerRoles) {
      setDrawerRolesState(next);
      void setDrawerTextRoles(drawerId, next);
    } else {
      setRoles(next);
      void setTextRoles(next);
    }
  };

  const setRole = (id: string, role: TextRole | null) => {
    const it = items.find((s) => s.id === id);
    if (!it || it.type !== "text") return;
    if (role) {
      tweak(id, { role });
      ensureFont(roleLooks[role].font);
    } else if (it.role) {
      // 역할을 풀면 지금 모습 그대로 자기 글꼴로 남겨요
      tweak(id, { ...roleLooks[it.role], role: undefined });
    }
  };

  const setRoleScope = (own: boolean) => {
    if (own) {
      const copy = { ...roles };
      setDrawerRolesState(copy);
      void setDrawerTextRoles(drawerId, copy);
    } else {
      setDrawerRolesState(null);
      void setDrawerTextRoles(drawerId, null);
    }
  };

  /** 글 모양 바꾸기. 방금 만들어 아직 쓰는 중이면 ↶ 기록 없이 (D75) */
  const tweak = (id: string, patch: Patch) => {
    if (fresh.current === id) setSaved(update(id, patch));
    else commit(update(id, patch));
  };

  const restyle = (id: string, patch: Partial<TextStyle>) => {
    const it = items.find((s) => s.id === id);
    if (it?.type === "text" && it.role) {
      const { align, ...look } = patch;
      if (align) tweak(id, { align });
      if (Object.keys(look).length) saveRoles({ ...roleLooks, [it.role]: { ...roleLooks[it.role], ...look } });
      if (look.font) ensureFont(look.font);
      return;
    }
    tweak(id, patch);
    if (!it || it.type !== "text") return;
    const next: TextStyle = { font: it.font, weight: it.weight, size: it.size, color: it.color, align: it.align, ...patch };
    if (patch.font) ensureFont(patch.font);
    setStyle(next); // 다음 글도 이 모양으로 (D28)
    void setTextStyle(next);
  };

  /** ☑ 줄 체크 (D72) */
  const toggleLine = (it: TextItem, line: number) => commit(update(it.id, { text: checkLine(it.text, line) }));

  /** 쓰는 동안에도 0.4초마다 저장해요 (새로고침해도 글이 남게) */
  const writeDraft = (id: string, t: string, caret?: number) => {
    if (caret !== undefined) caretTo.current = caret;
    const links = shiftLinks(draftLinks, draft, t);
    setDraft(t);
    setDraftLinks(links);
    scheduleSave(update(id, { text: t, links: links.length ? links : undefined }));
  };
  useLayoutEffect(() => {
    if (caretTo.current === null) return;
    areaRef.current?.setSelectionRange(caretTo.current, caretTo.current);
    caretTo.current = null;
  }, [draft, editing]);

  /** ☑ · • · 1. · 들여쓰기 (D72 · D96): 쓰는 중이면 지금 줄, 고르기만 했으면 모든 줄 */
  const listOf = (it: TextItem, act: ListAct) => {
    const area = areaRef.current;
    if (editing === it.id && area) {
      const r = applyList(draft, area.selectionStart, area.selectionEnd, act);
      area.focus();
      writeDraft(it.id, r.text, r.caret);
    } else commit(update(it.id, { text: applyList(it.text, 0, it.text.length, act).text }));
  };

  const remove = (id: string) => {
    commit(without(items, id));
    setActive(null);
    setEditing(null);
  };

  const changePen = (p: PenStyle) => {
    setPen(p);
    void setPenStyle(p);
  };

  // ---------- 🔍 확대 · 축소 · ✋ 손바닥 (D41) ----------
  /** (cx, cy) = 보드 틀 안 자리(px). 그 자리 아래 보드 점이 그대로 있게 확대해요 */
  const zoomAt = (next: number, cx: number, cy: number) => {
    const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(next * 100) / 100));
    if (!fit) return;
    const bx = (cx - ox) / scale;
    const by = (cy + lift - oy) / scale;
    setZoom(z);
    roamed.current = true;
    setOff({ x: cx - bx * fit * z, y: cy + lift - by * fit * z });
    setOverview(false);
  };

  // ---------- 🔭 날아가기 · 전체 보기 (D42) ----------
  useEffect(() => {
    viewRef.current = { zoom, ox, oy };
  });
  useEffect(() => () => {
    if (flyAnim.current) cancelAnimationFrame(flyAnim.current);
  }, []);

  /** 부드럽게 (z, x, y)로 옮겨요 */
  const flyTo = (z: number, x: number, y: number) => {
    if (flyAnim.current) cancelAnimationFrame(flyAnim.current);
    const from = viewRef.current;
    let t0 = -1; // 첫 그림 때 시각부터 재요
    const step = (t: number) => {
      if (t0 < 0) t0 = t;
      const k = Math.min((t - t0) / FLY_MS, 1);
      const e = 1 - Math.pow(1 - k, 3); // 끝에서 천천히
      setZoom(from.zoom + (z - from.zoom) * e);
      setOff({ x: from.ox + (x - from.ox) * e, y: from.oy + (y - from.oy) * e });
      flyAnim.current = k < 1 ? requestAnimationFrame(step) : null;
    };
    flyAnim.current = requestAnimationFrame(step);
  };

  /** 보드의 b 부분이 창에 꽉 차게 */
  const fitBox = (b: Box, pad = 48, max = ZOOM_MAX) => {
    if (!fit || b.w <= 0 || b.h <= 0) return;
    const z = Math.min(max, Math.max(ZOOM_MIN, Math.min((width - pad * 2) / (b.w * fit), (viewH - pad * 2) / (b.h * fit))));
    const sc = fit * z;
    flyTo(z, width / 2 - (b.x + b.w / 2) * sc, viewH / 2 - (b.y + b.h / 2) * sc);
  };

  const showAll = () => {
    if (editing) finishEdit();
    setActive(null);
    const things = shown.filter((s) => s.type !== "link");
    if (things.length) {
      const h = homeView();
      flyTo(h.z, h.x, h.y);
    }
    forgetSpot();
    setOverview(true);
  };
  /** 화면에 맞추기: 빈 곳 없이 꽉 차게. 넘치는 쪽은 왼쪽 위부터, 위쪽 단추에 안 가리게 */
  const fillView = () => {
    const h = homeView();
    const top = width < 700 ? 80 : 72;
    const z = Math.min(ZOOM_MAX, Math.max(h.z, (width - 32) / (spread.w * fit), (viewH - top - 16) / (spread.h * fit)));
    const sc = fit * z;
    const wide = spread.w * sc;
    flyTo(z, (wide <= width ? (width - wide) / 2 : 16) - spread.x * sc, top - spread.y * sc + lift);
  };
  /** 보던 자리를 잊어요: 다음에도 처음의 보기 편한 크기로 열려요 */
  const forgetSpot = () => {
    roamed.current = false;
    void setBoardSpot(at, null).catch(() => {});
  };
  useEffect(() => {
    goHome.current = showAll;
  });

  const keepPrefs = (next: TidyPrefs) => {
    setPrefs(next);
    void setTidyPrefs(next).catch(() => {});
  };
  const phone = width > 0 && width < 640;
  /** 🧹 직접 나누기 창: 보드에서 고른 자료를 그대로 골라 둔 채 열어요 (D152) */
  const openNaming = (ids: string[]) => {
    setNaming(items.flatMap((it) => (it.type === "pick" && ids.includes(it.id) ? [it.pickId] : [])));
    setActive(null);
    setMulti([]);
  };
  /** ↔️ 디자인 시스템 옆 + 아래 · 옆만 · 아래만 (D371): 내 구역 안 · 잠근 자료는 그대로 두고 나머지를 다시 놓아요 */
  const sysFrame = items.find((it): it is FrameItem => it.type === "frame" && it.name === "디자인 시스템");
  const fitNext = useRef(false); // 다 놓이면 전체가 보이게
  useEffect(() => {
    if (!fitNext.current) return;
    fitNext.current = false;
    const h = homeView();
    flyTo(h.z, h.x, h.y);
    forgetSpot();
  });
  const flowSystem = (flow: SystemFlow, corner = false) => {
    if (!sysFrame) return;
    const frames = items.filter((it): it is FrameItem => it.type === "frame");
    const turn = new Map(picks.map((p, i) => [p.id, i]));
    const mine = items.filter((it): it is PickItem => it.type === "pick" && !it.locked && !it.hidden && turn.has(it.pickId) && !frames.some((f) => inFrame(f, it))).sort((a, b) => turn.get(a.pickId)! - turn.get(b.pickId)!);
    if (!mine.length) return;
    const by = new Map(mine.map((it) => [it.id, it]));
    const fake = mine.map((it) => ({ ...pickOf.get(it.pickId)!, id: it.id })); // 같은 사진을 두 번 놓았어도 따로 세게
    const ratio = (p: Pick) => { const it = by.get(p.id)!; return it.crop || it.mask ? it.w / it.h : ratioOf(pickOf.get(it.pickId)!); };
    const base = column(sysFrame, items.filter((it) => it.type !== "link" && it.id !== sysFrame.id && !by.has(it.id) && !inFrame(sysFrame, it))) ?? sysFrame;
    const made = (corner && flow.length > 1 && cornerSystem(base, fake, ratio, flow)) || (flow !== "n" && flow !== "s" && besideSystem(base, fake, ratio, { lines: linesOf(base, sysFrame, flow), way: flow })) || rowsSystem(base, fake, ratio, flow === "n");
    const spot = new Map(made.map((m) => [m.id, m]));
    const next = items.map((it) => { const m = spot.get(it.id); return m ? { ...it, x: m.x, y: m.y, w: m.w, h: m.h, rotate: 0 } : it.id === sysFrame.id ? { ...it, flow, corner: (corner && flow.length > 1) || undefined } : it; });
    setActive(null);
    setMulti([]);
    viewsBack.set(items, { z: zoom, x: off.x, y: off.y });
    commit(next);
    fitNext.current = true;
    showHint(`자료를 디자인 시스템 ${FLOW_NAME[flow]}${corner && flow.length > 1 ? " 모서리" : ""}에 놓았어요`, { label: "되돌리기", run: () => { setHint(""); undoRef.current(); } });
  };
  const inkOnPaper = readableOn(paper ?? PAPER, "#171717");
  /** 🧹 자동 정리 (D144 · D149). part = 고른 자료만 */
  const tidyUp = async (how: TidyStyle, part: boolean) => {
    const only = part ? new Set(multi) : null;
    if (tidying) return;
    if (tidyPrefs.by === "hand" && !items.some((it) => it.type === "pick" && it.bin && (!only || only.has(it.id)))) return openNaming(multi); // 붙인 이름이 없으면 먼저 나누는 창부터
    if (editing) finishEdit();
    // 🖼 무드보드로 맞춘 자료가 있으면 풀고 같이 정리할지 물어요 (D397: 보이는데 "정리할 자료가 없어요"라고 하지 않게)
    const mood = items.filter((it) => it.type === "pick" && isMoodMask(it.mask) && !it.group && !it.hidden && !it.locked && (!only || only.has(it.id)) && pickOf.has(it.pickId));
    const free = mood.length > 0 && (await askUser({ title: `무드보드로 맞춘 자료 ${mood.length}개가 있어요`, more: "무드보드를 풀고 다시 정리할까요?", no: "그대로 두기", yes: "풀고 정리" }));
    const loose = items.some((it) => it.type === "pick" && !it.mask && !it.group && !it.hidden && (!only || only.has(it.id)) && pickOf.has(it.pickId));
    if (mood.length && !free && !loose) return;
    setTidying(true);
    try {
      const { tasks } = await getSchedule(drawerId);
      const looks = looksRef.current;
      const reading = picks.map(async (p) => {
        if (p.lookHash?.length === LOOK_LEN) return void looks.set(p.id, p.lookHash);
        if (!p.thumb) return;
        try {
          const h = await lookHashOf(await liveBlob(p.thumb));
          looks.set(p.id, h);
          if (p.kind === "image") void setPickLookHash(p.id, h);
        } catch {
          // 색을 못 읽은 자료는 맨 뒤에 놓여요
        }
      });
      await Promise.race([Promise.all(reading), new Promise((ok) => setTimeout(ok, 3000))]); // 사진이 안 열려도 3초면 정리해요
      const prev = latest.current;
      const ids = new Set(free ? mood.map((it) => it.id) : []);
      const made = tidyBoard(ids.size ? prev.map((it) => (it.type === "pick" && ids.has(it.id) ? outOfMood(it) : it)) : prev, { picks, tasks, ratioOf, lookOf: (p) => looks.get(p.id) }, { style: how, title: name, color: inkOnPaper, look: { ...(canTilt(how) ? (tidyPrefs[how] ?? TILT_FIRST[how]) : { tilt: 0, way: "sym" as const }), gap: tidyPrefs.gaps?.[how], by: tidyPrefs.by } }, only);
      tasksRef.current = tasks;
      setActive(null);
      setMulti([]);
      setOverview(false);
      if (!made) return showHint("정리할 자료가 없어요 · 내가 만든 구역과 묶음은 그대로 둬요", { label: "확인", run: () => setHint("") });
      viewsBack.set(prev, { z: zoom, x: off.x, y: off.y });
      commit(made.items, prev);
      // 여러 모양을 이어서 눌러 봐도 [취소]는 맨 처음으로 돌아가요
      setTrial(trial && liveMark ? trial : { items: prev, zoom, x: off.x, y: off.y });
      setTidySet(made.set);
      if (how === "treeH" || how === "treeV") keepPrefs({ ...tidyPrefs, tree: how });
      // 옆으로 다 들어오게, 길면 맨 위 줄부터 (이름표끼리 겹치지 않게)
      const pad = width < 700 ? 12 : 48;
      const top = phone ? 48 + (canTilt(how) ? 82 : 46) - (liveMark ? (canTilt(liveMark.style) ? 82 : 46) : 0) : 72; // 폰에서는 기울기 막대가 보드 밖에 한 줄 생겨요 (D150)
      const wide = (width - pad * 2) / (made.box.w * fit);
      const room = viewH - top - 96; // 아래 도구 막대 자리
      const whole = how === "mind" || how === "treeH" || how === "treeV" || how === "herring"; // 이어진 모양은 한눈에 보이게
      const full = room / (made.box.h * fit); // 위아래가 다 들어오는 크기
      // 나머지는 다 보이게, 단 PC에서 25%보다 작아지면 25%로 위부터 (D384 · 처음 열 때 노트북에서 28%쯤이라 그만큼은 알아봐요). 폰은 너비에 맞춰 위부터
      const want = whole ? full : phone ? 1 : Math.max(full, 0.25);
      const at = (k: number) => {
        const z = Math.max(ZOOM_MIN, Math.min(1, wide, k));
        const rest = Math.max(0, (room - made.box.h * fit * z) / 2);
        flyTo(z, width / 2 - (made.box.x + made.box.w / 2) * fit * z, top + (whole || k === full ? rest : 0) - made.box.y * fit * z + barMore);
        return z;
      };
      const more = made.box.h * fit * at(want) > room + 1;
      if (more) showHint(`자료 ${made.moved}개를 정리했어요${made.stayed ? ` · 내 구역 ${made.stayed}개는 그대로` : ""} · 아래에 더 있어요`, { label: "전체 보기", run: () => { setHint(""); at(full); } });
      else if (made.stayed) showHint(`자료 ${made.moved}개를 정리했어요 · 내 구역과 묶음의 ${made.stayed}개는 그대로`, { label: "확인", run: () => setHint("") });
    } catch {
      showHint(failNote("board-tidy", "정리하지 못했어요. 다시 눌러 주세요"), { label: "확인", run: () => setHint("") });
    } finally {
      setTidying(false);
    }
  };  // 🧹 지금 다루는 묶음: 고른 자료가 든 묶음, 없으면 방금 정리한 것 (D149)
  const picked = items.find((it) => it.id === (active ?? multi[0]));
  const liveMark = markOf(items, picked?.type === "pick" && canTilt(picked.mark?.style) ? picked.mark!.set : tidySet);
  const adjust = async (patch: { look?: Partial<TidyLook>; open?: { id: string; on: boolean }; tie?: { ids: string[]; to: "with" | "solo" } }, stamp = 0, mark = liveMark) => {
    if (!mark) return;
    if (!tasksRef.current.length) tasksRef.current = (await getSchedule(drawerId)).tasks;
    const prev = latest.current;
    // 여러 묶음의 사진을 같이 골랐으면 묶음마다 (D150)
    const sets = patch.tie ? new Set(prev.flatMap((it) => (it.type === "pick" && it.mark && canTilt(it.mark.style) && patch.tie!.ids.includes(it.id) ? [it.mark.set] : []))) : [mark.set];
    let made = null as ReturnType<typeof retidy>;
    for (const set of sets) made = retidy(made ? made.items : prev, { picks, tasks: tasksRef.current, ratioOf, lookOf: (p) => p.lookHash ?? looksRef.current.get(p.id) }, { title: name, color: inkOnPaper }, set, patch) ?? made;
    if (!made) return showHint("모두 직접 옮긴 자료라 바꿀 수 없어요 · 자동 정리를 다시 눌러 주세요", { label: "확인", run: () => setHint("") });
    if (stamp && stamp - tiltAt.current < 900) {
      const next = follow(prev, made.items);
      latest.current = next;
      setSaved(next);
      scheduleSave(next);
    } else {
      latest.current = made.items;
      commit(made.items, prev);
    }
    tiltAt.current = stamp;
    setTidySet(mark.set);
    if (patch.look?.gap !== undefined) keepPrefs({ ...tidyPrefs, gaps: { ...tidyPrefs.gaps, [mark.style]: patch.look.gap } });
    else if (patch.look && canTilt(mark.style)) keepPrefs({ ...tidyPrefs, [mark.style]: { tilt: mark.tilt, way: mark.way, ...patch.look } });
    if (patch.tie) {
      const n = prev.filter((it) => it.type === "pick" && it.mark && canTilt(it.mark.style) && patch.tie!.ids.includes(it.id)).length;
      showHint(`자료 ${n}개는 기울기를 ${patch.tie.to === "with" ? "같이" : "따로"} 해요`, { label: "되돌리기", run: () => { setHint(""); undoRef.current(); } });
    }
  };


  const goRegion = (r: Box) => {
    setOverview(false);
    fitBox(r, 32, 2); // 작은 구역이 너무 커지지 않게 200%까지
  };
  // 🔎 찾기에서 눌러 왔어요 (D240): 그 칸으로 화면을 옮기고 3초 반짝여요. 한 번만
  const [glow, setGlow] = useState<Box | null>(null);
  const focusDone = useRef<string | null>(null);
  useEffect(() => {
    if (!focus || !saved || !fit || focusDone.current === focus) return;
    const it = items.find((x) => x.id === focus) ?? items.find((x) => x.type === "pick" && x.pickId === focus); // 크게 보기 [보드에서 보기]는 자료 id로 와요 (흐름도 개선 5)
    const talk = it ? null : talks.find((t) => t.id === focus);
    const on = talk?.on ? items.find((x) => x.id === talk.on) : null;
    const box = it ? hullOf(it) : on ? hullOf(on) : talk ? { x: talk.x - 80, y: talk.y - 80, w: 160, h: 160 } : null;
    focusDone.current = focus;
    if (!box) return;
    fitBox(box, 96, 1.5);
    setTimeout(() => setGlow(box), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 불러온 뒤 한 번만
  }, [focus, saved, fit]);
  useEffect(() => {
    if (!glow) return;
    const t = setTimeout(() => setGlow(null), 3000);
    return () => clearTimeout(t);
  }, [glow]);
  /** 100%로. 보던 가운데는 그대로 (D143) */
  const zoomHome = () => {
    const cx = (width / 2 - ox) / scale;
    const cy = (viewH / 2 + lift - oy) / scale;
    flyTo(1, width / 2 - cx * fit, viewH / 2 + lift - cy * fit);
    setOverview(false);
  };
  const zoomStep = (dir: 1 | -1) => zoomAt(zoom * (dir > 0 ? 1.25 : 0.8), width / 2, viewH / 2);

  useEffect(() => {
    zoomRef.current = (factor, clientX, clientY) => {
      const r = boxRef.current?.getBoundingClientRect();
      if (r) zoomAt(zoom * factor, clientX - r.left, clientY - r.top);
    };
  });

  useEffect(() => {
    wheelRef.current = (e) => {
      const k = e.deltaMode === 1 ? 16 : 1;
      let dx = e.deltaX * k;
      let dy = e.deltaY * k;
      if (e.shiftKey && !dx) {
        dx = dy;
        dy = 0;
      }
      const nx = clampX(ox - dx);
      const ny = clampY(oy - dy);
      if (Math.abs(nx - ox) < 0.5 && Math.abs(ny - oy) < 0.5) return false; // 더 갈 데가 없으면 페이지가 굴러요
      roamed.current = true;
      setOff({ x: nx, y: ny });
      setOverview(false);
      return true;
    };
  });

  // 휠 = 보드 창 안에서 위아래(Shift = 옆) · Ctrl+휠(노트북 두 손가락 벌리기) = 마우스 자리 기준 확대·축소 (D41 · D42)
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) {
        if (wheelRef.current(e)) e.preventDefault();
        return;
      }
      e.preventDefault();
      zoomRef.current(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [saved === null]); // eslint-disable-line react-hooks/exhaustive-deps

  /** 빈 곳 · ✋ 손바닥: 한 손가락(마우스) = 옮기기, 두 손가락 = 확대·축소 (D42) */
  const gDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 붙잡기를 못 해도 계속해요
    }
    if (flyAnim.current) cancelAnimationFrame(flyAnim.current);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.current.size === 2) {
      tap.current = null; // 두 손가락이면 누른 게 아니에요
      const [p, q] = [...fingers.current.values()];
      const r = boxRef.current!.getBoundingClientRect();
      const mx = (p.x + q.x) / 2 - r.left;
      const my = (p.y + q.y) / 2 - r.top + lift;
      pinch.current = { d: Math.hypot(p.x - q.x, p.y - q.y) || 1, z: zoom, bx: (mx - ox) / scale, by: (my - oy) / scale };
    }
    setPanning(true);
    setOverview(false);
  };

  const gMove = (e: React.PointerEvent) => {
    const last = fingers.current.get(e.pointerId);
    if (!last) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pc = pinch.current;
    if (fingers.current.size >= 2 && pc) {
      const [p, q] = [...fingers.current.values()];
      const r = boxRef.current!.getBoundingClientRect();
      const mx = (p.x + q.x) / 2 - r.left;
      const my = (p.y + q.y) / 2 - r.top + lift;
      const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, (pc.z * Math.hypot(p.x - q.x, p.y - q.y)) / pc.d));
      roamed.current = true;
      setZoom(z);
      setOff({ x: mx - pc.bx * fit * z, y: my - pc.by * fit * z });
      return;
    }
    roamed.current = true;
    setOff({ x: clampX(ox + e.clientX - last.x), y: clampY(oy + e.clientY - last.y) });
  };

  const gUp = (e: React.PointerEvent) => {
    if (!fingers.current.delete(e.pointerId)) return;
    const t = tap.current;
    tap.current = null;
    if (t && e.type === "pointerup") {
      // 뒤따르는 클릭은 한 번 더 열지 않게 막아요
      justDragged.current = true;
      setTimeout(() => (justDragged.current = false), 0);
      if (t.id && !t.moved) tapItem(t.id, t.check);
      else if (!edit && !t.moved && tool === "select" && !talking) {
        const cv = canvasRef.current!.getBoundingClientRect();
        tapDecor(decorAt((t.x - cv.left) / scale, (t.y - cv.top) / scale));
      }
      if (edit && !t.id && blankTap.current && !t.moved) { // 자료를 짧게 누른 건 열기만 (글상자가 같이 생기던 오류, 2026-12-27)
        const cv = canvasRef.current!.getBoundingClientRect();
        addBox({ x: (t.x - cv.left) / scale, y: (t.y - cv.top) / scale });
      }
    }
    if (fingers.current.size < 2) pinch.current = null;
    if (fingers.current.size === 0) setPanning(false);
  };

  const chooseTool = (t: Tool) => {
    if (editing) finishEdit();
    closeTalk();
    setMenu(null);
    if (t !== "select") {
      setActive(null);
      setMulti([]);
    }
    if (EDIT_TOOLS.has(t) && !edit) {
      setEdit(true); // M · T · S … 를 누르면 바로 편집으로 (D74)
      setHint("");
    }
    setWipe(false); // 도장은 늘 [＋ 찍기]부터
    setTool(t);
  };

  /** 그릴 도형 고르기: 모양마다 처음 값으로. 색 · 두께는 그대로 (D160) */
  const pickShape = (kind: ShapeStyle["kind"]) => setShape((s) => (s.kind === kind ? s : { ...s, kind, sides: undefined }));

  useEffect(() => {
    flyRef.current = flyTo;
  });

  const hideDock = (h: boolean) => {
    setDockHidden(h);
    void setToolbarHidden(h);
  };

  // 📐 모양 막대가 바꿀 것: 고른 하나 또는 고른 여러 개 (연결선 빼고)
  const tidyButton = (
    <TidyButton
      busy={tidying}
      picked={multi.filter((id) => items.some((it) => it.id === id && it.type === "pick")).length}
      all={items.filter((it) => it.type === "pick" && (!it.mask || isMoodMask(it.mask)) && !it.hidden && pickOf.get(it.pickId)).length}
      tree={tidyPrefs.tree ?? (width < 700 ? "treeV" : "treeH")}
      by={tidyPrefs.by ?? "work"}
      bins={binsOf(items)}
      onBy={(by) => keepPrefs({ ...tidyPrefs, by })}
      onName={() => openNaming(multi)}
      onOpen={() => setHint("")}
      onPick={(how, part) => void tidyUp(how, part)}
      flow={sysFrame ? (sysFrame.flow ?? (width >= 700 ? "se" : "s")) : undefined}
      corner={!!sysFrame?.corner}
      onFlow={flowSystem}
    />
  );
  const propItems = selItems.length > 1 ? selItems : items.filter((it) => it.id === active && it.type !== "link");

  // 단축키: V 선택 · H 손바닥 · P 펜 · E 지우개 · K 레이저 · M 포스트잇 · T 글상자 · S 도형 · Q 올가미 · Esc 선택 · 스페이스바 누르는 동안 손바닥 (D41)
  useEffect(() => {
    // 패널 안(버튼 · 슬라이더 · 탭)에서 누른 방향키는 보드를 움직이지 않아요 (2026-12-25 "패널 조작 중 의도하지 않은 입력 X")
    const typing = (e: KeyboardEvent) => !!(e.target as HTMLElement | null)?.closest?.(`${TYPING}, [data-prop-bar], [data-side-panel]`) || !!editing;
    const onDown = (e: KeyboardEvent) => {
      if (e.key === "Alt" && edit && !typing(e)) e.preventDefault(); // Alt+끌기 뒤에 브라우저 메뉴로 안 가게 (D88)
      // Ctrl+Shift+H = 고른 것 숨기기 (D44)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.code === "KeyH" && !typing(e)) {
        e.preventDefault();
        if (active) setHidden(active, true);
        return;
      }
      // Ctrl + ↑ / ↓ = 확대 / 축소 · 방향키 = 손바닥처럼 화면 이동 (고른 게 있으면 그걸 옮겨요) · Ctrl+0 = 100% (사용자)
      if (!e.altKey && !typing(e) && (e.ctrlKey || e.metaKey) && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault();
        zoomStep(e.key === "ArrowUp" ? 1 : -1);
        return;
      }
      const arrow: Record<string, [number, number]> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [1, 0], ArrowRight: [-1, 0] };
      if (!e.altKey && !e.ctrlKey && !e.metaKey && !typing(e) && !active && arrow[e.key]) {
        e.preventDefault();
        const k = e.shiftKey ? 240 : 80;
        const [ax, ay] = arrow[e.key];
        roamed.current = true;
        setOff({ x: clampX(ox + ax * k), y: clampY(oy + ay * k) });
        setOverview(false);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !typing(e) && (e.code === "Digit0" || e.code === "Numpad0")) {
        e.preventDefault();
        zoomHome();
        return;
      }
      // Ctrl+A = 보이는 것 모두 고르기 (D45)
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.code === "KeyA" && edit && !typing(e) && !(e.target as HTMLElement | null)?.closest?.("[role=dialog]")) {
        e.preventDefault();
        const all = shown.filter((it) => it.type !== "link" && (it.type !== "pick" || pickOf.has(it.pickId))).map((it) => it.id);
        setActive(null);
        setMulti(all);
        return;
      }
      // 🔗 Ctrl+K: 하나 골랐으면 링크 칸 열기 (글 쓰는 중엔 글자 링크 — TextFace가 받아요)
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === "KeyK" && edit && !typing(e) && propItems.length === 1) {
        e.preventDefault();
        setAskLink((n) => n + 1);
        return;
      }
      // ◇ Ctrl+Alt+M 마스크 만들기 · 마스크 사진이면 풀기 (피그마와 같은 키, 2026-12-25)
      if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && e.code === "KeyM" && edit && !typing(e)) {
        const one = items.find((it) => it.id === active);
        if (maskPair) {
          e.preventDefault();
          maskSel();
        } else if (one?.type === "pick" && one.mask) {
          e.preventDefault();
          unmask(one);
        }
        return;
      }
      // ⧉ Ctrl+G 묶기 · Ctrl+Shift+G 풀기 (D80)
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.code === "KeyG" && edit && !typing(e)) {
        e.preventDefault(); // 브라우저 찾기 창 대신
        if (e.shiftKey) ungroupSel();
        else groupSel();
        return;
      }
      // 고른 것 간격 맞추기 (D79): Ctrl+Alt+Shift + T 균등 · H 가로 · V 세로
      if ((e.ctrlKey || e.metaKey) && e.altKey && e.shiftKey && selItems.length > 1 && !typing(e) && ["KeyT", "KeyH", "KeyV"].includes(e.code)) {
        e.preventDefault();
        if (e.code === "KeyT") tidySel();
        else spreadSel(e.code === "KeyH" ? "x" : "y");
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
      // ◇ 면 나누는 중엔 Esc 취소 · Enter 적용 · 스페이스 화면 옮기기만 (D165)
      if (facing && e.key !== " ") {
        const on = e.target instanceof Element && e.target.closest("button, [role=dialog], [data-color-maker]");
        if (e.key === "Escape" && !document.querySelector("[data-color-maker]")) endFaces(false);
        else if (e.key === "Enter" && !on) endFaces(true);
        return;
      }
      // Shift+H 좌우 · Shift+V 위아래 뒤집기 (D79)
      if (edit && e.shiftKey && propItems.length && (e.code === "KeyH" || e.code === "KeyV")) {
        e.preventDefault();
        flip(propItems, e.code === "KeyH" ? "x" : "y");
        return;
      }
      if (e.key === " ") {
        if ((e.target as HTMLElement | null)?.closest?.("[role=dialog]")) return;
        e.preventDefault(); // 페이지가 내려가거나 버튼이 눌리지 않게
        if (!e.repeat) setSpaceHand(true);
        return;
      }
      // 🔭 Shift+1 = 전체 보기 · Shift+2 = 고른 것 크게 (D42)
      if (e.shiftKey && (e.code === "Digit1" || e.code === "Digit2")) {
        e.preventDefault();
        if (e.code === "Digit1") showAll();
        else {
          const it = items.find((x) => x.id === active);
          if (it) goRegion(it);
        }
        return;
      }
      // ◇ R 네모 · O 동그라미 · Shift+L 화살표 (D160). L은 연결선이에요
      const kind = e.shiftKey ? ({ l: "arrow" } as const)[e.key.toLowerCase()] : ({ r: "rect", o: "ellipse" } as const)[e.key.toLowerCase()];
      if (kind) {
        e.preventDefault();
        pickShape(kind);
        chooseTool("shape");
        setDockOpen(true);
        return;
      }
      const map: Record<string, Tool> = { v: "select", h: "hand", p: "pen", m: "note", t: "text", f: "frame", l: "link", e: "eraser", k: "laser", s: "shape", q: "lasso", c: "comment", d: "stamp" };
      const t = map[e.key.toLowerCase()];
      if (t === "pen") {
        // P = 펜 종류 고르기 (사용자): 펜을 쥐고 종류를 펼쳐요. 펜을 쥔 채 또 누르면 다음 종류로 [가정]
        e.preventDefault();
        if (tool === "pen") {
          const i = BRUSHES.findIndex(([b]) => b === pen.brush);
          const b = BRUSHES[(i + 1) % BRUSHES.length][0];
          changePen({ ...pen, brush: b, color: (b === "highlighter") === (pen.brush === "highlighter") ? pen.color : colorsOf(b)[0][0] }); // 펜끼리는 쓰던 색 그대로
        } else chooseTool("pen");
        if (dockHidden) hideDock(false);
        setDockOpen(true);
      } else if (t) {
        e.preventDefault();
        chooseTool(t);
        if (t === "shape" || t === "text" || t === "comment" || t === "stamp") setDockOpen(true); // 모양을 고를 수 있게 펼쳐요
      } else if (e.key === "Enter" && inPhoto) {
        e.preventDefault();
        setPhotoing(null); // ✓ 사진 옮기기 끝 (피그마 · 캔바처럼 Enter)
      } else if (e.key === "Escape") {
        if (talking) return closeTalk();
        if (inPhoto) return setPhotoing(null);
        if (overview) setOverview(false);
        if (multi.length) setMulti([]);
        if (tinting) return setTinting(null);
        if (active && !menu && !editing) setActive(null); // 고른 하나도 풀어요
        if (tool !== "select") chooseTool("select");
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === " ") setSpaceHand(false);
      if (e.key === "Alt" && edit && !typing(e)) e.preventDefault();
    };
    const onBlur = () => setSpaceHand(false);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  });

  /** □: 보드를 누른 자리에 놓고 ▷ 선택으로 돌아가요 (D41) */
  const placeDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.stopPropagation();
    e.preventDefault();
    const [bx, by] = toBoard(e);
    addText(note.bg, !!note.lined, { x: bx, y: by });
    askBackupOnce();
    setTool("select");
  };

  // ---------- 🔖 도장 (D90) ----------
  /** 이 자리에 있는 맨 앞 칸 (구역 · 다른 도장은 빼고) */
  const underStamp = (x: number, y: number) => pinAt(x, y, items.filter((s) => s.type !== "frame" && !(s.type === "sticker" && isStamp(s.name)))).on;
  const stampAt = (x: number, y: number) => {
    if (!canStamp(stamp)) {
      setDockOpen(true);
      return showHint("내 도장에 넣을 글자를 먼저 써 주세요", { label: "확인", run: () => setHint("") });
    }
    const s = stampSize(stamp);
    const id = crypto.randomUUID();
    commit([
      ...items,
      {
        id,
        type: "sticker",
        name: stamp.name,
        color: stampColor(stamp),
        frame: stamp.frames?.[stamp.name],
        ...(stamp.name === "st-own" ? { text: stampText(stamp) } : {}),
        x: Math.round(x - s / 2),
        y: Math.round(y - s / 2),
        w: s,
        h: s,
        rotate: stampTilt(),
        z: topZ(),
        pin: underStamp(x, y),
      },
    ]);
    askBackupOnce();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      requestAnimationFrame(() => document.querySelector(`[data-board-item="${id}"] > div`)?.animate([{ scale: 1.7, opacity: 0.2 }, { scale: 0.94, opacity: 1, offset: 0.7 }, { scale: 1, opacity: 1 }], { duration: 180, easing: "ease-out" }));
  };
  const changeStamp = (s: StampStyle) => {
    setStamp(s);
    void setStampStyle(s).catch(() => {});
  };

  // ---------- ✏️ 그리기 (D40) ----------
  const toBoard = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale] as const;
  };

  const inkDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || !scale) return;
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 붙잡기를 못 해도 그리기는 계속해요
    }
    const [x, y] = toBoard(e);
    setLive([x, y]);
    setNeat(null);
    still([x, y], [x, y]);
  };

  /** ⏸️ 멈추고 꾹 (D83): 0.6초 가만히 있으면 지금까지 그은 걸 반듯하게 */
  const still = (pts: number[], at: [number, number]) => {
    drawn.current = pts;
    const h = hold.current;
    if (h && Math.hypot(at[0] - h.x, at[1] - h.y) * scale < 5) return; // 손이 살짝 떨린 건 멈춘 걸로
    if (h) clearTimeout(h.timer);
    const timer = setTimeout(() => setNeat(neaten(drawn.current)), 600);
    hold.current = { x: at[0], y: at[1], timer };
  };
  const unhold = () => {
    if (hold.current) clearTimeout(hold.current.timer);
    hold.current = null;
  };

  const inkMove = (e: React.PointerEvent) => {
    if (!live) return;
    const [x, y] = toBoard(e);
    if (neat) {
      // 곧은 선이 된 뒤엔 끝점만 따라와요
      if (neat.kind === "line") setNeat({ kind: "line", pts: straight([live[0], live[1]], [x, y]) });
      return;
    }
    const lx = live[live.length - 2];
    const ly = live[live.length - 1];
    if (Math.hypot(x - lx, y - ly) < 2) return; // 너무 촘촘한 점은 건너뛰어요
    setLive([...live, x, y]);
    still([...live, x, y], [x, y]);
  };

  const inkUp = () => {
    if (!live) return;
    unhold();
    const open = neat?.kind === "line" || neat?.kind === "curve";
    const ring = neat ? null : closeUp(live); // 처음과 끝이 이어졌으면 닫힌 그림 (D83)
    const pts = neat?.pts ?? ring ?? live;
    setLive(null);
    setNeat(null);
    if ((neat?.kind === "rect" || neat?.kind === "ellipse") && pen.brush !== "highlighter") {
      // 반듯한 네모 · 동그라미는 ◇ 도형으로: 가로 · 세로를 따로 늘려요
      const size = pen.brush === "ballpoint" ? Math.max(pen.size * 0.4, 1.5) : pen.brush === "marker" ? pen.size * 1.5 : pen.size;
      const s1 = Math.round(size * 10) / 10;
      const b = neat.box;
      const made: ShapeItem = {
        id: crypto.randomUUID(),
        type: "shape",
        kind: neat.kind,
        color: pen.color,
        size: s1,
        ...(pen.dash ? { dash: pen.dash } : {}),
        x: Math.round(b.x - s1 / 2),
        y: Math.round(b.y - s1 / 2),
        w: Math.round(b.w + s1),
        h: Math.round(b.h + s1),
        rotate: 0,
        z: topZ(),
      };
      commit([...items, made]);
      askBackupOnce();
      return;
    }
    // 그은 자리만큼 칸을 만들어요 (선 굵기만큼 여유)
    const pad = pen.size * 1.5 + 4;
    const xs = pts.filter((_, i) => i % 2 === 0);
    const ys = pts.filter((_, i) => i % 2 === 1);
    const x0 = Math.min(...xs) - pad;
    const y0 = Math.min(...ys) - pad;
    const vw = Math.max(Math.max(...xs) + pad - x0, 1);
    const vh = Math.max(Math.max(...ys) + pad - y0, 1);
    const it: InkItem = {
      id: crypto.randomUUID(),
      type: "ink",
      brush: pen.brush,
      color: pen.color,
      size: pen.size,
      ...(pen.dash && pen.brush !== "brushpen" ? { dash: pen.dash } : {}),
      ...(ring || (neat && !open) ? { closed: true } : {}),
      ...(neat?.kind === "poly" || neat?.kind === "rect" ? { poly: true } : {}),
      pts: pts.map((v, i) => Math.round((v - (i % 2 ? y0 : x0)) * 10) / 10),
      vw: Math.round(vw * 10) / 10,
      vh: Math.round(vh * 10) / 10,
      x: Math.round(x0),
      y: Math.round(y0),
      w: Math.round(vw),
      h: Math.round(vh),
      rotate: 0,
      z: topZ(),
    };
    commit([...items, it]);
    askBackupOnce();
  };

  /**
   * 📱 손가락 16px 안에 테두리가 있는 도형 (D369). 폰은 보드가 작게 보여서 얇은 테두리를 정확히 누르기 어려워요.
   * 짧게 누르면 뒤의 자료가 그대로 열리고, 길게 누를 때만 써요. 이미 고른 도형은 빼서, 한 번 더 길게 누르면 뒤의 것이 골라져요.
   */
  const outlineNear = (x: number, y: number, on: string | null) => {
    const under = items.find((it) => it.id === on);
    if (under?.type === "shape") return null;
    const floor = under && under.type !== "frame" ? under.z : -Infinity;
    let best: string | null = null;
    let near = 16;
    items.forEach((it) => {
      if (it.type !== "shape" || it.locked || it.hidden || it.id === active || it.z < floor) return; // 위에 덮인 것 뒤의 도형은 안 골라요
      const el = boxRef.current?.querySelector(`[data-board-item="${it.id}"]`);
      const b = el?.getBoundingClientRect();
      if (!el || !b || x < b.left - near || x > b.right + near || y < b.top - near || y > b.bottom + near) return;
      const steps = Math.min(400, Math.max(24, Math.ceil(Math.max(b.width, b.height))));
      for (const line of el.querySelectorAll<SVGGeometryElement>("svg path, svg rect, svg ellipse")) {
        const m = line.closest("defs") ? null : line.getScreenCTM();
        if (!m) continue;
        const len = line.getTotalLength();
        for (let i = 0; i <= steps; i++) {
          const p = line.getPointAtLength((len * i) / steps).matrixTransform(m);
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < near) [near, best] = [d, it.id];
        }
      }
    });
    return best;
  };

  /**
   * 📱 길게 누르기 (사용자 2026-12-22, D303): 폰에서 물건을 0.45초 누르고 있으면 골라져요 —
   * 파란 상자 · 크기 · 회전 손잡이 · X가 뜨고, 손가락을 그대로 끌면 옮겨져요. 평소(잠금)여도 편집으로 바뀌어요.
   * 그 전에 손가락이 움직이면 화면 이동, 그냥 떼면 원래 하던 일(자료 열기 등).
   */
  const armHold = (e: React.PointerEvent, on: string | null) => {
    window.clearTimeout(press.current.timer);
    const pid = e.pointerId;
    const id = outlineNear(e.clientX, e.clientY, on) ?? on;
    if (!id) return;
    press.current.timer = window.setTimeout(() => {
      const t = tap.current;
      if (!t || t.moved || t.id !== on || fingers.current.size !== 1) return;
      const it = items.find((s) => s.id === id);
      if (!it) return;
      tap.current = null;
      fingers.current.delete(pid);
      setPanning(false);
      press.current.at = Date.now();
      // 도구가 생기며 보드가 밀리면, 손을 뗀 자리에 온 단추가 눌렸어요 (2026-12-29): 꾹 누른 손을 뗄 때의 클릭은 버려요
      const eat = (c: Event) => { if (c.isTrusted) { c.preventDefault(); c.stopPropagation(); } };
      const lifted = () => {
        window.removeEventListener("pointerup", lifted, true);
        window.removeEventListener("pointercancel", lifted, true);
        setTimeout(() => window.removeEventListener("click", eat, true), 350);
      };
      window.addEventListener("click", eat, true);
      window.addEventListener("pointerup", lifted, true);
      window.addEventListener("pointercancel", lifted, true);
      navigator.vibrate?.(12);
      if (!edit) setEdit(true);
      setMulti([]);
      setMenu(null);
      setActive(id);
      if (it.locked) return showHint("잠긴 칸이에요 · [레이어]에서 자물쇠를 누르면 풀려요");
      drag.current = { kind: "move", id, px: t.x, py: t.y, x: it.x, y: it.y, moved: false, held: true };
      before.current = items;
    }, 450);
  };
  const dropHold = () => window.clearTimeout(press.current.timer);

  // ---------- 끌기 ----------
  const start = (e: React.PointerEvent, d: Drag) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    // 🔒 잠근 칸 (D214): 고르기만 하고 옮기지 · 늘리지 · 돌리지 않아요
    if ("id" in d && items.find((s) => s.id === d.id)?.locked) {
      setMenu(null);
      showHint("잠긴 칸이에요 · [레이어]에서 자물쇠를 누르면 풀려요", { label: "레이어 열기", run: () => { setHint(""); setLayersOpen(true); } });
      return;
    }
    // Shift+클릭 = 여러 개 고르기에 넣기·빼기 (D45) · Shift+끌기 = 반듯하게 옮기기 (D88). 뗄 때 · 끌 때 정해요
    if ((e.shiftKey || (adding && (multi.length > 0 || !!active))) && d.kind === "move") {
      const base = chosenBut(d.id);
      const all = base.includes(d.id) ? base : [...new Set([...base, ...withMates([d.id])])];
      d.base = base;
      d.sel = all;
      const going = items.filter((s) => all.includes(s.id));
      const kids = [...new Set([...going, ...going.flatMap((s) => kidsOf(s, items))])].filter((s) => s.id !== d.id);
      if (kids.length) d.kids = kids.map((s) => ({ id: s.id, x: s.x, y: s.y }));
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      drag.current = d;
      before.current = items;
      if (editing && editing !== d.id) finishEdit();
      setMenu(null);
      return;
    }
    let chosen = multi;
    const was = multi.length > 1 && multi.includes(d.id);
    const it0 = items.find((s) => s.id === d.id);
    if (d.kind === "move" && !was && it0?.group && active !== d.id) {
      const mates = withMates([d.id]);
      if (mates.length > 1) {
        chosen = mates;
        d.grouped = true;
        setMulti(mates);
        setActive(null);
      }
    }
    const inMulti = chosen.length > 1 && chosen.includes(d.id);
    if (d.kind === "move") d.sel = inMulti ? chosen : [d.id];
    if (!inMulti) setMulti([]);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    // ⌗ 구역을 옮기면 안에 든 것도 같이 (D42)
    const it = items.find((s) => s.id === d.id);
    if (d.kind === "move" && inMulti)
      // ☑ 고른 것 모두 같이 옮겨요 (D45)
      d.kids = items.filter((s) => chosen.includes(s.id) && s.id !== d.id).map((s) => ({ id: s.id, x: s.x, y: s.y }));
    else if (d.kind === "move" && it?.type === "frame")
      d.kids = kidsOf(it, items).map((s) => ({ id: s.id, x: s.x, y: s.y }));
    if (d.kind === "move" && d.kids) d.kids = d.kids.filter((k) => !items.find((s) => s.id === k.id)?.locked); // 🔒 같이 고른 잠긴 칸은 제자리
    drag.current = d;
    before.current = items;
    if (editing && editing !== d.id) finishEdit();
    if (!inMulti) setActive(d.id);
    setGrip(d.kind === "size" || d.kind === "turn" ? { id: d.id, kind: d.kind } : null);
    setMenu(null);
  };

  /** 끄는 동안 보여 주기: 도장도 같이 (D90) */
  const glide = (next: BoardItem[], from = items) => setSaved(follow(from, next));

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !scale) return;
    if (d.kind === "move") {
      let dx = (e.clientX - d.px) / scale;
      let dy = (e.clientY - d.py) / scale;
      if (!d.moved) {
        if (Math.hypot(e.clientX - d.px, e.clientY - d.py) < 5) return;
        d.moved = true;
        if (d.base) {
          // Shift로 끌기 시작: 고른 것에 넣고 같이 옮겨요
          const many = (d.sel?.length ?? 0) > 1;
          setMulti(many ? d.sel! : []);
          setActive(many ? null : d.id);
        }
      }
      // Shift = 가로 · 세로로만 (D88). 끄는 도중에 눌러도 돼요
      if (e.shiftKey) {
        if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      // Alt = 원본은 제자리에 두고 복제한 것을 옮겨요 (D88)
      let list = items;
      if (e.altKey && !d.copied) {
        d.copied = true;
        const c = cloneItems(before.current ?? items, [d.id, ...(d.kids ?? []).map((k) => k.id)]);
        list = c.list;
        const now = (id: string) => c.idOf.get(id) ?? id;
        d.id = now(d.id);
        d.kids = d.kids?.map((k) => ({ ...k, id: now(k.id) }));
        if (d.sel && d.sel.length > 1) setMulti(d.sel.map(now));
        else setActive(d.id);
      }
      const it = list.find((s) => s.id === d.id);
      if (!it) return;
      if (d.kids) {
        const kid = new Map(d.kids.map((k) => [k.id, k]));
        glide(
          list.map((s) => {
            if (s.id === d.id) return { ...s, x: Math.round(d.x + dx), y: Math.round(d.y + dy) };
            const k = kid.get(s.id);
            return k ? { ...s, x: Math.round(k.x + dx), y: Math.round(k.y + dy) } : s;
          }),
          list,
        );
        return;
      }
      const to = {
        x: Math.round(d.x + dx),
        y: Math.round(d.y + dy),
        z: d.copied || it.group || (it.z === topZ() - 1 && it.z > 0) ? it.z : topZ(), // 끌면 맨 앞으로 (묶음 안의 것은 앞뒤 그대로, D102)
      };
      glide(list === items ? update(d.id, to) : list.map((s) => (s.id === d.id ? { ...s, ...to } : s)), list);
    } else if (d.kind === "size") {
      // 돌린 칸이면 손 움직임을 칸 방향으로 바꿔서 재요
      const rad = (-d.rotate * Math.PI) / 180;
      const rx = (e.clientX - d.px) / scale;
      const ry = (e.clientY - d.py) / scale;
      // 잡은 쪽으로 늘어난 만큼. Alt = 가운데를 두고 양쪽으로 (피그마와 같아요)
      const both = e.altKey ? 2 : 1;
      const along = (rx * Math.cos(rad) - ry * Math.sin(rad)) * d.sx * both;
      const down = (rx * Math.sin(rad) + ry * Math.cos(rad)) * d.sy * both;
      /** 반대쪽 모서리(변)가 제자리에 있게 놓아요. 돌린 칸도 안 밀려요 */
      const put = (w: number, h: number) => {
        const mx = e.altKey ? 0 : (d.sx * (w - d.w)) / 2;
        const my = e.altKey ? 0 : (d.sy * (h - d.h)) / 2;
        return { w, h, x: d.x + d.w / 2 + mx * Math.cos(rad) + my * Math.sin(rad) - w / 2, y: d.y + d.h / 2 - mx * Math.sin(rad) + my * Math.cos(rad) - h / 2 };
      };
      const round = (r: { w: number; h: number; x: number; y: number }) => ({ ...r, x: Math.round(r.x), y: Math.round(r.y) });
      const line = items.find((s) => s.id === d.id);
      if (line?.type === "shape" && isLine(line.kind)) {
        glide(update(d.id, put(Math.max(d.w + along, d.min), d.h)));
        return;
      }
      const loose = line?.type === "ink" && line.free;
      const min = loose ? 8 : d.min;
      const wide = (w: number) => Math.round(Math.min(Math.max(w, min), MAX_SIDE));
      // 비율 그대로: 사진 · 스티커는 늘, 자유로운 칸은 모서리를 Shift로 끌 때
      const keep = !(d.free || loose) || (e.shiftKey && !!d.sx && !!d.sy);
      const grow = !d.sy ? along : !d.sx ? down * (d.w / d.h) : Math.max(along, down * (d.w / d.h));
      const w = keep ? wide(d.w + grow) : wide(d.w + along);
      const h = keep ? Math.round((w * d.h) / d.w) : Math.round(Math.max(d.h + down, min));
      if (loose) {
        // 🧩 풀린 모양: 점을 옮겨서 모양만 바뀌고 선 굵기는 그대로 (D102)
        const was = before.current?.find((s) => s.id === d.id);
        if (was?.type === "ink") glide(items.map((s) => (s.id === d.id ? { ...was, ...stretchInk(was, w, h), ...round(put(w, h)) } : s)));
        return;
      }
      // 글은 상자 크기만 자유롭게 (글씨 크기는 막대에서만, D28) · 손으로 잡으면 크기 고정 (D75)
      glide(update(d.id, { ...round(put(w, h)), ...(line?.type === "text" ? { auto: undefined } : {}) }));
    } else if (d.kind === "round") {
      // 모서리 손잡이를 안쪽(대각선)으로 끈 만큼 둥글게. Alt = 그 모서리 하나만 (피그마와 같아요)
      const rad = (-d.rotate * Math.PI) / 180;
      const rx = (e.clientX - d.px) / scale;
      const ry = (e.clientY - d.py) / scale;
      const along = rx * Math.cos(rad) - ry * Math.sin(rad);
      const down = rx * Math.sin(rad) + ry * Math.cos(rad);
      const sx = d.corner === 0 || d.corner === 3 ? 1 : -1;
      const sy = d.corner === 0 || d.corner === 1 ? 1 : -1;
      const r = Math.round(Math.min(d.max, Math.max(0, d.four[d.corner] + (along * sx + down * sy) / 2)));
      if (e.altKey) {
        const four = [...d.four] as [number, number, number, number];
        four[d.corner] = r;
        glide(update(d.id, four.every((v) => v === four[0]) ? { corners: undefined, radius: r } : { corners: four }));
      } else glide(update(d.id, { corners: undefined, radius: r }));
    } else {
      // 잡은 쪽에서 얼마나 돌았나 (네 귀퉁이 · 위 동그라미 모두 같은 셈)
      let deg = d.rotate + (Math.atan2(e.clientY - d.cy, e.clientX - d.cx) * 180) / Math.PI - d.from;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15; // Shift = 15도씩 (D88 → 노트 꾸밈 · 피그마와 같게, 2026-12-22)
      deg = ((((deg + 180) % 360) + 360) % 360) - 180;
      if (Math.abs(deg) < 1.5) deg = 0; // 똑바로 근처면 딱 맞춰요
      if (deg === -180) deg = 180;
      glide(update(d.id, { rotate: Math.round(deg) }));
    }
  };

  const onUp = (e: React.PointerEvent | React.SyntheticEvent) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setGrip(null);
    const prev = before.current ?? items;
    before.current = null;
    if (d.kind === "move" && !d.moved) {
      if (d.held) return; // 📱 길게 눌러 고르기만 했어요 — 고른 채로 둬요 (D303)
      if (e.type !== "pointerup") return; // 취소·놓침이면 열지 않아요
      if (d.base) {
        // Shift+클릭 = 넣기 · 빼기. 뒤따르는 클릭은 열기가 아니에요
        toggleMulti(d.id, d.base);
        justDragged.current = true;
        setTimeout(() => (justDragged.current = false), 0);
        return;
      }
      if (d.grouped) return; // ⧉ 첫 누름 = 묶음 통째로 고르기 (D80)
      if (multi.length) {
        // 고른 묶음 안의 하나를 그냥 누르면 그것만 골라요
        setMulti([]);
        setActive(d.id);
        return;
      }
      // 그냥 뗀 거예요 → 열기 (D26). 뒤따르는 클릭은 한 번 더 열지 않게 막아요
      justDragged.current = true;
      setTimeout(() => (justDragged.current = false), 0);
      const it = items.find((s) => s.id === d.id);
      if (it?.type === "shape" && "pointerType" in e && e.pointerType !== "mouse") eatAfterTouch();
      if (it?.type === "text") startEdit(it); // 글은 그냥 누르면 쓰기 (D39)
      else if (it?.type === "sticker") {
        if (stickerOf(it.name).toggle) commit(update(it.id, { on: !it.on }), prev); // ☐ ↔ ☑
        else if (d.check !== undefined) tick(it, d.check);
        else if (d.word !== undefined) startWords(it, d.word); // 글씨를 누르면 고치기 (D101)
      } else if (it?.type === "pick" && it.mask) {
        // ◇ 마스크: 한 번 = 고르기, 두 번 = 안의 사진 옮기기 (D161)
        const twice = lastTap.current.id === it.id && e.timeStamp - lastTap.current.at < 400;
        lastTap.current = { id: it.id, at: e.timeStamp };
        if (twice) startPhoto(it);
      } else if (it?.type === "pick") {
        // 편집 중 마우스: 한 번 = 고르기, 두 번 = 열기 (피그마 · 일러스트처럼, 2026-12-27). 손가락은 길게 눌러 고르니 그대로
        if ("pointerType" in e && e.pointerType === "mouse") {
          const twice = lastTap.current.id === it.id && e.timeStamp - lastTap.current.at < 400;
          lastTap.current = { id: it.id, at: e.timeStamp };
          if (!twice) {
            const note = hintNote("twice");
            if (note && !toldTwice.current) showHint(note); // 처음 고를 때 한 번만 (2026-12-27)
            toldTwice.current = true;
            return;
          }
        }
        const p = pickOf.get(it.pickId);
        if (p) open(p);
      }
      return;
    }
    justDragged.current = true;
    setTimeout(() => (justDragged.current = false), 0);
    // 🔖 도장을 옮기면 새로 놓인 칸에 다시 붙어요. 찍힌 칸과 같이 옮긴 도장은 그대로 (D90)
    const went = new Set([d.id, ...(d.kind === "move" ? (d.kids ?? []).map((k) => k.id) : [])]);
    commit(
      d.kind === "move" && items.some((s) => went.has(s.id) && s.type === "sticker" && isStamp(s.name) && !(s.pin && went.has(s.pin)))
        ? items.map((s) => (went.has(s.id) && s.type === "sticker" && isStamp(s.name) && !(s.pin && went.has(s.pin)) ? { ...s, pin: underStamp(s.x + s.w / 2, s.y + s.h / 2) } : s))
        : items,
      prev,
    );
  };

  const nudge = (it: BoardItem, e: React.KeyboardEvent) => {
    if (!edit) {
      // 🔒 평소엔 글 · ☐ 만 Enter가 먹어요 (자료 열기는 단추가 알아서)
      if (it.type !== "pick" && e.key === "Enter") tapItem(it.id);
      return;
    }
    if (it.type === "text" && e.key === "Enter") {
      e.preventDefault();
      startEdit(it);
      return;
    }
    if (it.type === "sticker" && e.key === "Enter" && stickerOf(it.name).slots) {
      e.preventDefault();
      startWords(it);
      return;
    }
    if (it.type === "frame" && e.key === "Enter") {
      e.preventDefault();
      setRenaming(it.id);
      return;
    }
    if (it.type === "sticker" && stickerOf(it.name).toggle && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      commit(update(it.id, { on: !it.on }));
      return;
    }
    if (e.ctrlKey || e.metaKey) return; // Ctrl+↑↓ = 확대·축소 (D42)
    const step = e.shiftKey ? 1 : 10;
    const dir: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const m = dir[e.key];
    if (!m) return;
    e.preventDefault();
    commit(update(it.id, { x: it.x + m[0], y: it.y + m[1] }));
  };

  const reorder = (id: string, how: "front" | "forward" | "backward" | "back") => {
    const sorted = [...items].sort((a, b) => a.z - b.z);
    const i = sorted.findIndex((it) => it.id === id);
    const [it] = sorted.splice(i, 1);
    const to = how === "front" ? sorted.length : how === "back" ? 0 : how === "forward" ? Math.min(i + 1, sorted.length) : Math.max(i - 1, 0);
    sorted.splice(to, 0, it);
    const zOf = new Map(sorted.map((s, n) => [s.id, n + 1]));
    commit(items.map((s) => ({ ...s, z: zOf.get(s.id) ?? s.z })));
  };

  const runMenu = (act: MenuAct, it: BoardItem) => {
    const p = it.type === "pick" ? pickOf.get(it.pickId) : undefined;
    if (act === "open") {
      if (p) open(p);
    } else if (act === "photo" || act === "unmask") {
      if (it.type === "pick") (act === "photo" ? startPhoto : unmask)(it);
    } else if (act === "mood") askMood(it.id);
    else if (act === "unmood") commit(update(it.id, { mood: undefined } as Patch));
    else if (act === "cutout") startCut(it);
    else if (act === "uncut") commit(update(it.id, { cut: undefined } as Patch));
    else if (act === "bin") openNaming(multi.includes(it.id) ? multi : [it.id]);
    else if (act === "original") {
      if (it.type === "pick" && it.mark) void adjust({ open: { id: it.id, on: !it.mark.open } }, 0, it.mark);
    } else if (act === "edit") {
      if (it.type === "text") startEdit(it);
      else if (it.type === "sticker") startWords(it);
    } else if (act === "reset") {
      if (!p) return;
      const auto = arrange([], [p], ratioOf)[0];
      commit(update(it.id, { w: auto.w, h: auto.h, rotate: 0 }));
    } else if (act === "turn0") commit(update(it.id, { rotate: 0 }));
    else if (act === "delete") erase([it.id]);
    else if (act === "copy") {
      // 폰에서도 복제: 조금 옆에 (D88). 여러 개 · 그룹을 골랐으면 모두
      const many = multi.includes(it.id) ? multi : [it.id];
      const c = cloneItems(items, [...many, ...kidsOf(it, items).map((s) => s.id)], 24);
      const copies = new Set(many.flatMap((id) => c.idOf.get(id) ?? []));
      const taken = c.list.flatMap((s) => (s.type === "style" && !copies.has(s.id) ? [s.name] : []));
      // 🎨 복제한 스타일 가이드는 다음 번호로 (모루 스타일 03)
      const named = c.list.map((s) => {
        if (s.type !== "style" || !copies.has(s.id)) return s;
        const n = styleName(name, taken);
        taken.push(n);
        return { ...s, name: n };
      });
      commit(named);
      const next = many.flatMap((id) => c.idOf.get(id) ?? []);
      setMulti(next.length > 1 ? next : []);
      setActive(next.length > 1 ? null : next[0]);
    }
    else if (act === "unpack") {
      if (canUnpack(it)) unpack(it);
    } else if (act === "hide") setHidden(it.id, true);
    else if (act === "multi") {
      toggleMulti(it.id);
      if (!adding) showHint("이제 누르는 것마다 여러 개 선택에 넣고 빼요 · 빈 곳을 누르면 끝나요");
      setAdding(true);
    }
    else if (act === "rename") setRenaming(it.id);
    else if (act === "style") void extractStyle(multi.includes(it.id) ? multi : [it.id]);
    else if (act === "zoomto") goRegion(it);
    else reorder(it.id, act);
  };
  // ---------- 🗂 다른 보드로 옮기기 (2026-12-27) ----------
  const chosenIds = multi.length ? multi : active ? [active] : [];
  const nameOfBoard = (key: string) => tabs.find((t) => t.key === key)?.name ?? "다른 보드";
  /** 옮길 꾸러미. 잠근 칸은 옮기지 않아요 (D214) */
  const packed = (move: boolean) => packOf(latest.current, chosenIds.filter((id) => !move || !latest.current.find((it) => it.id === id)?.locked)).filter((it) => !move || !it.locked);
  const countOf = (pack: BoardItem[]) => pack.filter((it) => it.type !== "link").length;
  const sendTo = async (key: string | null, stay: boolean, newName = "보드") => {
    const pack = packed(!stay);
    if (!countOf(pack)) return showHint("잠근 칸은 옮길 수 없어요 · [레이어]에서 풀 수 있어요");
    const before = latest.current;
    try {
      const made = key ? null : putPack([], pack, false).items;
      const to = key ?? (await addBoard(drawerId, newName, made!, { paper, noDots: dots ? undefined : true }));
      if (!to) return showHint("보드는 5개까지예요");
      const there = made ? { before: [], after: made } : await editBoard(to, (list) => putPack(list, pack, to === drawerId).items);
      if (!there) return showHint("그 보드가 없어졌어요");
      // 상대 보드에 넣은 다음에 빼요 (중간에 멈춰도 잃지 않게)
      const after = stay ? [...before] : takeOut(before, pack.map((it) => it.id), first);
      linkSides(drawerId, { key: at, before, after }, { key: to, ...there }, !!made);
      commit(after, before);
      boardsChanged();
      setActive(null);
      setMulti([]);
      showHint(`${made ? `‘${newName}’ 보드를 만들어` : `‘${nameOfBoard(to)}’ 보드로`} ${countOf(pack)}개 ${stay ? "복사했어요" : "옮겼어요"}`, { label: "보러 가기", run: () => onOpen(to) });
    } catch (e) {
      showHint(e instanceof StorageFullError ? "브라우저 저장 공간이 가득 찼어요" : "옮기지 못했어요 · 다시 해 주세요");
    }
  };
  const take = (cut: boolean) => {
    const pack = packed(cut);
    if (!countOf(pack)) return null;
    const next: Clip = { id: crypto.randomUUID(), drawerId, from: at, items: pack, cut };
    setClip(next);
    showHint(`${countOf(pack)}개 ${cut ? "잘라냈어요" : "복사했어요"} · ${touch ? "[붙여넣기]를 누르세요" : "다른 보드에서 Ctrl+V"}`);
    return next;
  };
  const drop = async () => {
    const c = getClip();
    if (!c) return;
    const here = c.drawerId === drawerId;
    const pack = here ? c.items.filter((it) => it.type !== "pick" || pickOf.has(it.pickId)) : c.items.filter((it) => it.type !== "pick");
    const ids = new Set(pack.map((it) => it.id));
    const whole = pack.filter((it) => it.type !== "link" || (ids.has(it.from) && ids.has(it.to)));
    if (!countOf(whole)) return showHint(here ? "붙여 넣을 자료가 지워졌어요" : "자료는 같은 프로젝트의 보드에만 붙여 넣을 수 있어요");
    const before = latest.current;
    const mid = { x: (width / 2 - ox) / scale, y: (viewH / 2 + lift - oy) / scale };
    const move = c.cut && here;
    const gone = c.items.map((it) => it.id);
    const r = putPack(move && c.from === at ? takeOut(before, gone, first) : before, whole, first, mid);
    try {
      if (move && c.from !== at) {
        const there = await editBoard(c.from, (list) => takeOut(list, gone, c.from === drawerId));
        if (there) linkSides(drawerId, { key: at, before, after: r.items }, { key: c.from, ...there });
      }
    } catch {
      return showHint("옮기지 못했어요 · 다시 해 주세요");
    }
    if (c.cut) setClip({ ...c, cut: false }); // 또 붙이면 복사로
    if (!edit) toggleEdit(true);
    commit(r.items, before);
    setMulti(r.ids.length > 1 ? r.ids : []);
    setActive(r.ids.length === 1 ? r.ids[0] : null);
    if (move && c.from !== at) boardsChanged();
    showHint(`${countOf(whole)}개 ${move ? "옮겼어요" : "붙여 넣었어요"}${here ? "" : " · 사진 자료는 빼고"} · Ctrl+Z로 되돌려요`);
  };
  const clipKeys = useRef({ take, drop, addImages, busy: false });
  useEffect(() => {
    clipKeys.current = { take, drop, addImages, busy: !!editing || !!facing || !!cropping || !!inPhoto || shooting || !!wording };
  });
  useEffect(() => {
    const skip = (e: Event) => clipKeys.current.busy || !!document.querySelector("[role=dialog][aria-modal=true]") || (e.target instanceof Element && !!e.target.closest(`${TYPING}, [role=dialog]`));
    const onTake = (e: ClipboardEvent) => {
      if (skip(e) || !(document.getSelection()?.isCollapsed ?? true)) return; // 화면 글을 긁었으면 그 글을 복사해요
      const c = clipKeys.current.take(e.type === "cut");
      if (!c) return;
      e.preventDefault();
      e.clipboardData?.setData(CLIP_TYPE, c.id);
      e.clipboardData?.setData("text/plain", c.items.flatMap((it) => (it.type === "text" ? [plainText(it.text)] : [])).join("\n") || "리픽 보드");
    };
    const onPaste = (e: ClipboardEvent) => {
      if (skip(e)) return;
      const files = [...(e.clipboardData?.files ?? [])].filter(isImageFile);
      const mine = !!getClip() && e.clipboardData?.getData(CLIP_TYPE) === getClip()!.id;
      if (mine) {
        e.preventDefault();
        void clipKeys.current.drop();
      } else if (files.length) {
        e.preventDefault(); // 📷 마지막에 복사한 게 캡처면 그 사진을
        void clipKeys.current.addImages(files);
      }
    };
    const onEsc = (e: KeyboardEvent) => e.key === "Escape" && getClip()?.cut && setClip(null);
    document.addEventListener("copy", onTake);
    document.addEventListener("cut", onTake);
    document.addEventListener("paste", onPaste);
    window.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("copy", onTake);
      document.removeEventListener("cut", onTake);
      document.removeEventListener("paste", onPaste);
      window.removeEventListener("keydown", onEsc);
    };
  }, []);
  // ⧉ Ctrl+D = 고른 것 복제 (피그마와 같아요, 2026-12-22). 브라우저 책갈피 대신
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.code !== "KeyD" || !edit || editing) return;
      if (e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable=true], [role=dialog]")) return;
      const it = items.find((x) => x.id === (active ?? multi[0]));
      if (!it) return;
      e.preventDefault();
      runMenu("copy", it);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ▶️ 하려던 일 이어 하기 (D397): 로그인하고 돌아왔거나, 로그인 안내에서 [예시로 체험하기]를 눌러 왔어요
  const resume = async (go: GoOn) => {
    if (!go.try && !(await authInfo().then((r) => r.me, () => null))) return; // 로그인하지 않고 돌아왔으면 또 묻지 않아요
    document.documentElement.setAttribute("data-pointer", ""); // 저절로 열린 창에 키보드 표시(파란 테두리)가 겹치지 않게. Tab을 누르면 다시 보여요 (KeyFocus)
    const have = latest.current;
    const mine = go.ids?.filter((id) => have.some((it) => it.id === id)) ?? [];
    const photos = have.filter((it): it is PickItem => it.type === "pick" && !it.hidden && canCut(it) && pickOf.get(it.pickId)?.kind === "image");
    const photo = photos.find((it) => pickOf.get(it.pickId)?.origin?.file === "04.webp") ?? photos[0]; // 예시의 컵 사진: 배경이 가장 깔끔하게 지워져요
    const sys = have.find((it) => it.type === "style" && !it.hidden);
    if (go.try) {
      if (go.do === "cut" && photo) return startCut(photo);
      if (go.do === "mood" && sys) return askMood(sys.id);
      if (go.do === "fx" && photo) {
        setActive(photo.id);
        fitBox(hullOf(photo), 120, 1);
        return showHint("사진을 골라 뒀어요 · [꾸미기]에서 보정과 효과를 켜 보세요");
      }
      if (sys) {
        fitBox(hullOf(sys as StyleItem), 48, 1);
        return showHint("예시의 디자인 시스템이에요 · 색과 글꼴을 눌러 바꿔 보세요");
      }
      const made = await makeSystem(); // 예시에 아직 없으면 먼저 만들어요
      if (made && go.do === "mood") askMood(made);
      return;
    }
    if (go.do === "system") return void makeSystem();
    if (!mine.length) return;
    const one = have.find((it) => it.id === mine[0])!;
    if (go.do === "cut") startCut(one);
    else if (go.do === "mood") askMood(one.id);
    else if (go.do === "update") askUpdate(one.id);
    else if (go.do === "extract") void extractStyle(mine);
    else if (go.do === "pack") void packSystem(mine);
  };
  const resumeRef = useRef(resume);
  useEffect(() => {
    resumeRef.current = resume;
  });
  useEffect(() => {
    if (!goOn || !placed || onSnap) return;
    const t = setTimeout(() => {
      setGoOn(null);
      void resumeRef.current(goOn);
    }, 600); // 보드가 자리 잡은 뒤에
    return () => clearTimeout(t);
  }, [goOn, placed, onSnap]);

  if (saved === null) return <div>{tabRow?.(PAPER)}<Loading shape="rows" label="보드 불러오는 중" /></div>;

  const menuItem = menu && items.find((it) => it.id === menu.id);
  const fd = frameDraft;
  const activeItem = items.find((it) => it.id === active);
  const activeText = activeItem?.type === "text" ? activeItem : null;
  const activeLink = activeItem?.type === "link" ? activeItem : null;
  const activeInk = activeItem?.type === "ink" ? activeItem : null;
  const activeShape = activeItem?.type === "shape" ? activeItem : null;
  const activeMask = edit && activeItem?.type === "pick" && activeItem.mask ? activeItem : null;
  const changePaper = (c: string) => {
    const next = c === PAPER ? undefined : c;
    setPaper(next);
    void setBoardPaper(at, { paper: next }).catch(() => showHint("배경색을 저장하지 못했어요"));
  };
  const changeDots = (on: boolean) => {
    setDots(on);
    void setBoardPaper(at, { noDots: on ? undefined : true }).catch(() => showHint("배경 도트을 저장하지 못했어요"));
  };
  const focusItem = (id: string) => edit && !(multi.length > 1 && multi.includes(id)) && setActive(id); // 여러 개 · 그룹을 잡았을 땐 하나만 고르지 않아요
  const activeStamp = activeItem?.type === "sticker" && isInkStamp(activeItem.name) ? activeItem : null; // 🔖 찍은 도장 색 (D91)
  const activeOffice = activeItem && canUnpack(activeItem) ? activeItem : null; // 💼 글씨가 든 스티커 (D101)
  const activeLine = activeItem?.type === "sticker" && LINE_STICKERS.has(activeItem.name) ? activeItem : null;

  // 🔑 효과 · 보정: 끄거나 원래대로 돌리는 것은 누구나, 새로 켜거나 바꾸는 것은 로그인하면 (D376)
  const fxOk = (list: BoardItem[], fx: BoardItem["fx"]) => {
    const on = Object.entries(fx ?? {}).filter(([, v]) => v !== undefined);
    return on.every(([k, v]) => list.every((it) => JSON.stringify((it.fx as Record<string, unknown> | undefined)?.[k]) === JSON.stringify(v))) || memberCan("보정 · 효과");
  };
  const lookOk = (it: BoardItem, patch: Patch, live = false) => {
    const fill = (patch as Partial<ShapeItem>).imageFill;
    if (!fill) return true;
    const same = JSON.stringify(fill.adjust ?? {}) === JSON.stringify((it as ShapeItem).imageFill?.adjust ?? {});
    return same || (!live && isPlain(fill.adjust)) || memberCan("보정 · 효과"); // 끄는 길에 0을 지나는 것은 '원래대로'가 아니에요
  };
  // 🎛 꾸미기 패널 내용: 도형(모양 · 선 · 색) → 효과 → 블렌드. 고른 것이 없으면 없음
  const panelItems = edit && !inPhoto ? propItems : [];
  const blendNow = panelItems.length && panelItems.every((it) => (it.blend ?? "normal") === (panelItems[0].blend ?? "normal")) ? (panelItems[0].blend ?? "normal") : "";
  const panelBody = panelItems.length > 0 && (
    <div className="flex flex-col gap-6">
      {activeShape && (
        <ShapeBar
          stack
          drawn
          value={activeShape}
          photos={fillPhotos}
          onLive={(patch) => {
            if (!lookOk(activeShape, patch as Patch, true)) return false;
            // 🖼 보정을 끄는 동안: 화면만 바꾸고, 놓을 때 처음 모습을 되돌리기 기록에 (한 번)
            if (!liveBase.current) liveBase.current = items;
            setSaved(update(activeShape.id, patch as Patch));
          }}
          onChange={(patch) => {
            if (!lookOk(activeShape, patch as Patch)) return;
            const base = liveBase.current ?? items;
            liveBase.current = null;
            commit(update(activeShape.id, patch as Patch), base);
          }}
          onDelete={() => remove(activeShape.id)}
          onUpload={(f) => void uploadFill(f, activeShape.id)}
        />
      )}
      <section className={activeShape ? "border-t border-subtle pt-5" : ""} aria-label="효과">
        <EffectsPanel inline items={panelItems.map((it) => (it.type === "pick" && asShape(it)) || it)} onFx={(fx) => fxOk(panelItems, fx) && setProps(panelItems, () => ({ fx }))} />
      </section>
      {/* 섞기 = 블렌드 모드: 제목과 고른 값을 한 줄에 (2026-12-26) */}
      <section className="flex items-center justify-between gap-3" aria-label="블렌드 모드">
        <label htmlFor="panel-blend" title="블렌드 모드 · 아래와 섞이는 방식" className="shrink-0 text-sm font-semibold text-primary">섞기</label>
        <select id="panel-blend" aria-label="섞기 · 블렌드 모드, 아래와 섞이는 방식" value={blendNow} onChange={(e) => setProps(panelItems, () => ({ blend: e.target.value === "normal" ? undefined : (e.target.value as BlendMode) }))} className="-mr-2 h-8 min-w-0 cursor-pointer rounded-lg bg-transparent px-2 text-right text-xs text-secondary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-11">
          {blendNow === "" && <option value="">여러 가지</option>}
          {BLEND_MODES.map(([k, n]) => (
            <option key={k} value={k}>{n}</option>
          ))}
        </select>
      </section>
    </div>
  );

  // ▤ 레이어 목록 (D44): 보드 위에 띄우거나(좁은 화면) 오른쪽 패널의 레이어 탭에 (2026-12-25)
  const layerRows = (
    <>
                {items.some((s) => s.hidden) && (
                  <button
                    type="button"
                    onClick={() => commit(items.map((s) => (s.hidden ? { ...s, hidden: undefined } : s)))}
                    className="mb-1 rounded-lg px-3 py-1.5 text-left text-xs text-blue-700 hover:bg-info"
                  >
                    <Icon name="eye" /> 모두 보이기
                  </button>
                )}
                {items.length === 0 && <p className="px-3 py-3 text-xs text-tertiary">보드에 아직 놓인 게 없어요</p>}
                {[...items]
                  .filter((it) => it.type !== "pick" || pickOf.has(it.pickId))
                  // 앞에 있는 것부터 · 선은 그 위 · 구역은 맨 아래
                  .sort((a, b) => {
                    const rank = (it: BoardItem) => (it.type === "link" ? 2 : it.type === "frame" ? 0 : 1);
                    return rank(b) - rank(a) || b.z - a.z;
                  })
                  .map((it) => (
                    <div
                      key={it.id}
                      role="listitem"
                      className={`group/ly flex items-center gap-1 rounded-lg pr-1 ${active === it.id || multi.includes(it.id) ? "bg-info" : "hover:bg-hover"}`}
                    >
                      <button
                        type="button"
                        disabled={it.hidden}
                       title={it.hidden ? "숨긴 칸이에요. 다시 보이게 하면 고를 수 있어요" : "누르면 골라요 · Shift · Ctrl을 누른 채 누르면 여러 개"}
                        onClick={(e) => {
                          // ☑ 레이어에서 여러 개 고르기 (D214): 고른 뒤 자물쇠로 한꺼번에 잠가요
                          if (e.shiftKey || e.ctrlKey || e.metaKey) return toggleMulti(it.id);
                          setMulti([]);
                          setActive(it.id);
                          if (it.type === "link") {
                            const a = items.find((s) => s.id === it.from);
                            const b = items.find((s) => s.id === it.to);
                            if (a && b) goRegion(boundsOf([a, b]));
                          } else goRegion(it);
                        }}
                        className={`flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left ${it.hidden ? "cursor-default text-tertiary" : ""}`}
                      >
                        <span className="w-5 shrink-0 text-center text-xs" aria-hidden>
                          {iconOf(it)}
                        </span>
                        <span className={`min-w-0 truncate ${it.hidden ? "line-through decoration-gray-300" : ""}`}>{nameOf(it)}</span>
                      </button>
                      <button
                        type="button"
                        aria-label={`${nameOf(it)} ${it.locked ? "잠금 풀기" : "잠그기"}`}
                        aria-pressed={!!it.locked}
                        title={it.locked ? "잠금 풀기" : "잠그기"}
                        onClick={() => {
                          // 🔒 고른 레이어 중 하나면 고른 것 모두 같이 (D214)
                          const chosen = multi.length ? multi : active ? [active] : [];
                          const ids = chosen.includes(it.id) ? chosen : [it.id];
                          const shut = !it.locked;
                          commit(items.map((s) => (ids.includes(s.id) ? { ...s, locked: shut || undefined } : s)));
                          if (shut) {
                            setMulti([]);
                            setActive(null);
                          }
                          showHint(shut ? `${ids.length > 1 ? `${ids.length}개를 ` : ""}잠갔어요 · 보드에서 옮기거나 삭제할 수 없어요` : `${ids.length > 1 ? `${ids.length}개 ` : ""}잠금을 풀었어요`);
                        }}
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:bg-white ${it.locked ? "text-primary" : "text-tertiary focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/ly:opacity-100"}`}
                      >
                        <LockIcon open={!it.locked} />
                      </button>
                      <button
                        type="button"
                        aria-label={`${nameOf(it)} ${it.hidden ? "보이기" : "숨기기"}`}
                        aria-pressed={!it.hidden}
                        title={it.hidden ? "보이기" : "숨기기"}
                        onClick={() => setHidden(it.id, !it.hidden)}
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:bg-white ${it.hidden ? "text-tertiary" : "text-secondary [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/ly:opacity-100"}`}
                      >
                        <EyeIcon off={!!it.hidden} />
                      </button>
                    </div>
                  ))}
    </>
  );
  const layerList = (cls: string) => (
    <div role="list" aria-label="레이어 목록" className={`flex min-h-0 flex-col overflow-y-auto rounded-xl bg-white p-1 text-sm ${cls}`}>
      {layerRows}
    </div>
  );

  // 🎛 패널을 열고 닫아도 고른 것이 보이게 (2026-12-25 요청: 보이는 칸 다시 계산 · 가려진 만큼만 옮기기 · 배율 · 고른 것 그대로 · 직접 안 옮겼으면 닫을 때 제자리)
  /** 고른 것 전체(여러 개 포함)가 [16, room-16] 안에 들어오려면 옆으로 몇 px 옮겨야 하는지. 안 가려졌으면 0 */
  const needDx = (room: number, sc: number, x: number) => {
    if (!panelItems.length || sc <= 0) return 0;
    const b = boundsOf(panelItems.map(hullOf));
    const M = 16;
    const x0 = x + b.x * sc;
    const x1 = x + (b.x + b.w) * sc;
    if (x1 > room - M) return Math.max(room - M - x1, M - x0); // 오른쪽이 가려짐 · 너무 넓으면 왼쪽 끝을 맞춰요
    if (x0 < M) return M - x0;
    return 0;
  };
  /** 닫을 때: 그사이 직접 옮기거나 확대하지 않았으면 열기 전 자리로 */
  const panelRestore = () => {
    const b = panelBack;
    setPanelBack(null);
    if (b && Math.abs(ox - b.to.x) < 1 && Math.abs(oy - b.to.y) < 1 && Math.abs(zoom - b.zoom) < 1e-6) flyTo(zoom, b.from.x, b.from.y);
  };
  // PC · 폰 가로: 붙는 패널이 생기면 보드 칸이 좁아져요 → 보이는 크기(배율)는 그대로 두고, 가려진 만큼만 옮겨요
  if (seenW !== width) {
    setSeenW(width);
    const keep = width < seenW ? panelItems.length > 0 : keptZoom;
    setKeptZoom(width < seenW && keep);
    if (placed && seenW > 0 && width > 0 && !keep) {
      // 고른 것 없이 폭만 바뀌면(편집 켜고 끄기 · 레이어 · 창 크기): 보던 범위 그대로 새 폭에 맞춰요 (오른쪽이 잘리지 않게)
      setOff({ x: (ox * width) / seenW, y: oy });
      setPanelBack(null);
    } else if (placed && seenW > 0 && width > 0) {
      const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, (zoom * seenW) / width));
      setZoom(z);
      const sc = (width / BOARD_W) * z;
      if (width < seenW) {
        const dx = needDx(width, sc, ox);
        if (dx) {
          const to = { x: ox + dx, y: oy };
          setOff(to);
          setPanelBack({ from: { x: ox, y: oy }, to, zoom: z });
        }
      } else if (panelBack && Math.abs(ox - panelBack.to.x) < 1 && Math.abs(oy - panelBack.to.y) < 1) {
        setOff(panelBack.from);
        setPanelBack(null);
      } else setPanelBack(null);
    }
  }
  // 📱 폰 세로 엣지 패널은 보드를 덮어요 → 열 때 가려진 만큼만 옮기고(배율 그대로), 닫을 때 제자리로
  const openEdge = (open: boolean) => {
    setEdgeOpen(open);
    if (!open) return panelRestore();
    const dx = needDx(width - edgeWidth(width), scale, ox);
    if (!dx) return setPanelBack(null);
    const to = { x: ox + dx, y: oy };
    setPanelBack({ from: { x: ox, y: oy }, to, zoom });
    flyTo(zoom, to.x, to.y);
  };
  if (edgeOpen && !panelItems.length) setEdgeOpen(false); // 고른 것이 없어지면 닫아요

  const editButton = (
        <button
          type="button"
          onClick={() => toggleEdit(!edit)}
          aria-pressed={edit}
          style={{ order: -3 }}
          title={edit ? "보드 편집을 끝내요. 프로젝트 상태는 그대로예요" : "옮기기 · 꾸미기"}
          className={`tap flex h-8 pointer-coarse:h-9 min-w-[6.5rem] shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-3.5 text-sm font-medium ${edit ? "bg-blue-600 text-white hover:bg-blue-700" : "border border-default bg-surface text-primary hover:bg-hover"}`}
        >
          {edit ? "편집 끝내기" : <><Icon name="edit" />{" 편집하기"}</>}
        </button>
  );
  const boardTools = (
        <div className="touch-row ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-1.5" style={{ order: -1 }}>
          {edit && !facing && !(selItems.length > 1 && selItems.filter((it) => it.type === "pick").length > 1) && tidyButton}
          {edit && !facing && selItems.length < 2 && items.filter((it) => it.type === "pick" && !it.hidden).length > 1 && <MoodButton onMood={moodSel} />}
          {edit && (
            <button type="button" onClick={() => void makeSystem()} title="사진과 글을 보고 디자인 시스템 틀을 만들어요 · 내용은 마음대로 고쳐요" className="tap flex h-8 pointer-coarse:h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs text-secondary hover:bg-hover">
              <Icon name="palette" /> 디자인 시스템
            </button>
          )}
          {edit && clip && clip.drawerId === drawerId && (
            <button type="button" onClick={() => void drop()} title="복사하거나 잘라낸 것을 이 보드에 (Ctrl+V)" className="tap flex h-8 pointer-coarse:h-9 items-center gap-1 whitespace-nowrap rounded-lg bg-selected px-2.5 text-xs font-semibold text-selected hover:bg-hover">
              붙여넣기 {countOf(clip.items)}
            </button>
          )}
          {edit && <PaperButton value={paper ?? PAPER} onPick={changePaper} dots={dots} onDots={changeDots} />}
          {/* 📤 두 가지를 나눠요 (2026-12-27 사용자): 보드 = 다시 불러와 계속 옮기는 파일 · 이미지 = 통으로 찍은 사진 한 장 */}
          <button type="button" onClick={onExport} title="다시 불러와 이어서 쓸 수 있는 보드 파일로 저장" className="tap flex h-8 pointer-coarse:h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs text-secondary hover:bg-hover">
            <Icon name="download" /> 보드 내보내기
          </button>
          <button type="button" onClick={openShot} title="보드 전체를 사진 한 장(PNG)으로 저장" className="tap flex h-8 pointer-coarse:h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs text-secondary hover:bg-hover">
            <Icon name="image" /> 이미지로 내보내기
          </button>
        </div>
  );
  const hintText = drawing
                ? "끌어서 그려요 · 멈추고 꾹 = 반듯하게 · 이어지면 도형"
                : handOn
                  ? "끌어서 화면을 옮겨요 · Ctrl+휠로 확대·축소"
                  : tool === "eraser" && eraseBy === "side"
                    ? "도형에서 지울 변을 눌러요 · Esc로 끝내기"
                  : tool === "eraser"
                    ? "지울 것을 누르거나 문질러요 · 사진은 안 지워져요 · Esc로 끝내기"
                  : tool === "laser"
                    ? "그으면 잠시 뒤 사라져요 · 저장 안 돼요"
                  : tool === "stamp"
                    ? wipe ? "찍힌 도장을 누르면 지워져요 · Esc로 끝내기" : "누를 때마다 도장을 찍어요 · Esc로 끝내기"
                  : tool === "comment"
                    ? "의견을 남길 자리를 콕 눌러요 · Esc로 끝내기"
                  : tool === "lasso"
                    ? "둘러서 여러 개 골라요"
                  : tool === "shape"
                    ? "끌어서 그려요 · Shift: 반듯하게"
                  : tool === "path"
                    ? "선을 그으면 글이 그 선을 따라가요"
                  : tool === "text"
                    ? "누르면 글에 맞춰 커지고, 끌면 그 크기로 정해져요"
                  : tool === "note"
                    ? "보드를 누른 자리에 생겨요"
                    : tool === "link"
                      ? "레퍼런스에서 다른 레퍼런스로 끌어서 이어요 · Esc로 끝내기"
                      : tool === "frame"
                      ? "끌어서 구역 네모를 그려요 · 그냥 누르면 기본 크기"
                      : overview
                        ? <><Icon name="focus" />{" 전체 보기 · 구역을 누르면 크게 봐요 · Esc로 닫기"}</>
                        : edit
                          ? <FeatureHint name="boardMouse" />
                          : <FeatureHint name="boardMouseView" />;
  /** 도구를 고르는 등 지금 할 일이 따로 있을 때만 보드 위에 안내해요 (탭 줄로 버튼이 올라간 PC) */
  const floatHint = !!toolSlot && (drawing || handOn || overview || tool !== "select");
  const tiltBar = edit && liveMark && (
    <TiltBar
      mark={liveMark}
      slim={phone}
      one={active && picked?.type === "pick" && picked.mark?.set === liveMark.set && (picked.mark.open || picked.h === TILE_H) ? { open: !!picked.mark.open } : null}
      onTilt={(tilt, stamp) => void adjust({ look: { tilt } }, stamp)}
      onGap={(gap, stamp) => void adjust({ look: { gap } }, stamp)}
      onWay={(way) => void adjust({ look: { way } })}
      onOpen={(on) => void adjust({ open: { id: active!, on } })}
      trial={!!trial}
      onCancel={() => {
        if (!trial) return;
        commit(trial.items, latest.current);
        flyTo(trial.zoom, trial.x, trial.y);
        setTrial(null);
        setTidySet(null);
        setActive(null);
        setMulti([]);
      }}
      onClose={() => {
        setTrial(null);
        setTidySet(null);
        setActive(null);
        setMulti([]);
      }}
    />
  );
  const tieMenu = menuItem && menuItem.type === "pick" && canTilt(menuItem.mark?.style) ? { now: tieOf(items, menuItem), ids: multi.includes(menuItem.id) ? multi : [menuItem.id], mark: menuItem.mark! } : null;

  return (
    <div className="relative flex flex-col gap-2">
      <BoardDropper canvas={canvasRef} scale={scale} photos={() => colorPhotos().map((p) => ({ ...p, it: { ...p.it, mood: moodNow(p.it) } }))} nameOf={photoName} />
      {toolSlot && createPortal(<>{editButton}{boardTools}</>, toolSlot)}
      <div ref={barRef} className={`${toolSlot ? "" : "min-h-9"} flex flex-wrap items-center gap-1 text-sm`}>
        {!toolSlot && editButton}
        {facing && faceNow && (
          <FaceBar
            count={new Set(faceNow.of).size}
            brush={facing.brush}
            canBack={facing.steps.length > 1}
            onBrush={(brush) => setFacing({ ...facing, brush })}
            onBack={() => setFacing({ ...facing, steps: facing.steps.slice(0, -1) })}
            onCancel={() => endFaces(false)}
            onApply={() => endFaces(true)}
          />
        )}
        {edit && cropping && (
          <div data-prop-bar className="flex min-w-0 basis-full flex-wrap items-center gap-2" role="toolbar" aria-label="자르기">
            <span className="text-sm font-medium text-primary">자르기</span>
            <span className="text-xs text-tertiary max-sm:hidden">모서리를 끌어 범위 · 안을 끌어 위치 · Shift 비율 그대로</span>
            <button type="button" onClick={uncrop} className="h-8 rounded-lg px-3 text-xs text-secondary hover:bg-hover pointer-coarse:h-11">원래 사진</button>
            <button type="button" onClick={() => endCrop(false)} className="h-8 rounded-lg px-3 text-xs text-secondary hover:bg-hover pointer-coarse:h-11">취소</button>
            <button type="button" onClick={() => endCrop(true)} className="tap h-8 pointer-coarse:h-9 rounded-lg bg-action px-4 text-xs font-medium text-on-action hover:bg-action-hover">완료</button>
          </div>
        )}
        {edit && propItems.length > 0 && !inPhoto && !cropping && (
          <div className="min-w-0 basis-full">
            <PropBar
              key={propItems.map((it) => it.id).join()}
              items={propItems.map((it) => (it.type === "pick" && asShape(it)) || it)}
              onSet={(f, n) => setProp(propItems, f, n)}
              onQuarter={() => quarter(propItems)}
              onFlip={(a) => flip(propItems, a)}
              askLink={askLink}
              onHref={propItems.length === 1 && !propItems[0].locked ? (href) => {
                commit(update(propItems[0].id, { href: href ?? undefined }));
                showHint(href ? "링크를 걸었어요 · 왼쪽 위 🔗를 누르면 열려요" : "링크를 뺐어요");
              } : undefined}
              align={propItems.length === 1 && <AlignButtons where={homeOf(propItems[0]) ? `${homeOf(propItems[0])!.name || "구역"} 구역` : "보드"} onAlign={(k) => alignOne(propItems[0], k)} />}
              quick={
                <>
                  <SendMenu tabs={tabs.filter((t) => t.key !== at)} full={tabs.length >= BOARD_MAX} taken={tabs.map((t) => t.name)} count={propItems.length} onSend={(key, stay, name) => void sendTo(key, stay, name)} onTake={take} />
                  {propItems.length === 1 && canCrop(propItems[0]) && (
                    <button type="button" onClick={() => startCrop(propItems[0] as PickItem)} title="자르기 · 원본은 그대로, 보이는 범위만" className="tap h-8 pointer-coarse:h-9 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs font-medium text-secondary hover:bg-hover">
                      자르기
                    </button>
                  )}
                  {propItems.length === 1 && canCut(propItems[0]) && (
                    <button type="button" onClick={() => startCut(propItems[0])} title="배경 지우기 · 원본은 그대로" className="tap inline-flex h-8 pointer-coarse:h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs font-medium text-secondary hover:bg-hover">
                      배경 지우기
                    </button>
                  )}
                  <button type="button" onClick={() => runMenu("copy", propItems[0])} title="복제 (Ctrl+D · Alt+끌기)" className="tap h-8 pointer-coarse:h-9 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs font-medium text-secondary hover:bg-hover">
                    ⧉ 복제
                  </button>
                  {propItems.length === 1 && (
                    <div className="touch-row flex items-center rounded-lg border border-default" role="group" aria-label="앞뒤 순서">
                      <button type="button" onClick={() => runMenu("front", propItems[0])} title="맨 앞으로" className="h-8 whitespace-nowrap rounded-l-lg px-2 text-xs font-medium text-secondary hover:bg-hover">
                        맨 앞으로
                      </button>
                      <button type="button" onClick={() => runMenu("back", propItems[0])} title="맨 뒤로" className="h-8 whitespace-nowrap rounded-r-lg border-l border-default px-2 text-xs font-medium text-secondary hover:bg-hover">
                        맨 뒤로
                      </button>
                    </div>
                  )}
                </>
              }
            >
              {selItems.length > 1 && (
                <button
                  type="button"
                  onClick={oneGroup ? ungroupSel : groupSel}
                  title={oneGroup ? "그룹 풀기 (Ctrl+Shift+G)" : "하나로 묶기 (Ctrl+G) · 누르면 같이 골라지고 같이 움직여요"}
                  className={`h-8 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium ${oneGroup ? "border border-default text-secondary hover:bg-hover" : "bg-action text-on-action hover:bg-action-hover"}`}
                >
                  {oneGroup ? "그룹 풀기" : "⧉ 그룹"}
                </button>
              )}
              {faceIds && (
                <button type="button" onClick={() => startFaces(faceIds)} title="겹친 선을 따라 조각으로 나눠요. 합치거나 따로 칠할 수도 있어요 (두 번 누르기)" className="tap h-8 pointer-coarse:h-9 whitespace-nowrap rounded-lg bg-action px-2.5 text-xs font-medium text-on-action hover:bg-action-hover">
                  <FacesIcon /> 면 나누기
                </button>
              )}
              {maskPair && (
                <button type="button" onClick={maskSel} title="아래 사진을 도형 모양대로 잘라 보여요. 원본은 그대로예요 (Ctrl+Alt+M)" className="tap h-8 pointer-coarse:h-9 whitespace-nowrap rounded-lg bg-action px-2.5 text-xs font-medium text-on-action hover:bg-action-hover">
                  <MaskIcon /> 마스크
                </button>
              )}
              {selItems.length > 1 && (
                <button type="button" onClick={toKit} title="자주 쓰는 조합을 저장해 두고 다른 보드에서도 꺼내요" className="tap h-8 pointer-coarse:h-9 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs font-medium text-secondary hover:bg-hover">
                  <Icon name="starOn" /> 내 묶음으로
                </button>
              )}
              {selItems.length > 1 && (
                <button type="button" onClick={() => void toSticker(selItems.map((it) => it.id))} title="고른 것을 스티커 하나로 만들어 스티커 목록에 넣어요" className="tap h-8 pointer-coarse:h-9 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs font-medium text-secondary hover:bg-hover">
                  ＋ 스티커 목록에
                </button>
              )}
            </PropBar>
          </div>
        )}
        {facing ? null : selItems.length > 1 ? (
          <div className="flex min-w-0 basis-full flex-wrap items-center gap-1.5" onPointerDown={(e) => e.preventDefault()}>
            {selItems.filter((it) => it.type === "pick").length > 1 && tidyButton}
            <AlignBar count={selItems.length} onPack={() => void packSystem(selItems.map((it) => it.id))} onStyle={() => void extractStyle(selItems.map((it) => it.id))} onAlign={alignSel} onSpread={spreadSel} onTidy={tidySel} onMood={moodSel} onErase={() => erase(selItems.map((it) => it.id))} onClear={() => {
                setMulti([]);
                setAdding(false);
              }} />
          </div>
        ) : activeLink ? (
          <div data-prop-bar className="min-w-0 basis-full">
            <LinkBar
              item={activeLink}
              onChange={(patch) => commit(update(activeLink.id, patch))}
              onLabel={() => setLabeling(activeLink.id)}
              onDelete={() => remove(activeLink.id)}
            />
          </div>
        ) : edit && activeStamp ? (
          <div data-prop-bar className="flex min-w-0 basis-full flex-wrap items-center gap-1" role="group" aria-label="찍은 도장 모양 · 색">
            <FramePick dot={activeStamp.name === "st-dot"} value={activeStamp.frame} onPick={(frame) => commit(update(activeStamp.id, { frame }))} />
            <NoteColors
              ink
              size="h-6 w-6"
              base={STAMP_COLORS}
              value={activeStamp.color ?? stickerOf(activeStamp.name).rubber?.[1] ?? STAMP_COLORS[0][0]}
              what={(n) => `찍은 도장 색 ${n}`}
              onPick={(color) => commit(update(activeStamp.id, { color }))}
            />
          </div>
        ) : edit && activeOffice && tinting?.id === activeOffice.id ? (
          <TintBar item={activeOffice} picked={tinting.keys} many={tintMany} onMany={setTintMany} base={OFFICE_COLORS} onPick={(keys) => setTinting({ id: activeOffice.id, keys })} onTint={(tints) => commit(update(activeOffice.id, { tints }))} onEnd={() => setTinting(null)} />
        ) : edit && activeOffice ? (
          <div data-prop-bar className="flex min-w-0 basis-full flex-wrap items-center gap-1" role="group" aria-label="스티커 색">
            {officeOf.has(activeOffice.name) && <NoteColors ink size="h-6 w-6" base={OFFICE_COLORS} value={mainColor(activeOffice)} what={(n) => `스티커 색 ${n}`} onPick={(color) => commit(update(activeOffice.id, { color }))} />}
            <button
              type="button"
              onClick={() => {
                setCellPick(null);
                setTinting({ id: activeOffice.id, keys: [] });
              }}
              title="글씨 · 도형을 하나씩 눌러 따로 색을 바꿔요"
              className="tap h-8 pointer-coarse:h-9 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs font-medium text-secondary hover:bg-hover"
            >
              <Icon name="palette" /> 조각마다 색
            </button>
            <button type="button" onClick={() => startWords(activeOffice)} className="tap h-8 pointer-coarse:h-9 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs font-medium text-secondary hover:bg-hover">
              <Icon name="write" /> 글 수정
            </button>
            <button type="button" onClick={() => unpack(activeOffice)} title="도형과 글을 하나씩 따로 고칠 수 있게 나눠요" className="tap h-8 pointer-coarse:h-9 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs font-medium text-secondary hover:bg-hover">
              <Icon name="parts" /> 도형 풀기
            </button>
            <button type="button" onClick={() => void toSticker([activeOffice.id])} title="고친 모습 그대로 스티커 목록에 넣어 두고 다시 써요" className="tap h-8 pointer-coarse:h-9 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs font-medium text-secondary hover:bg-hover">
              ＋ 스티커 목록에
            </button>
            {officeOf.get(activeOffice.name)?.dated === "month" && (
              <div className="flex items-center rounded-lg border border-default" role="group" aria-label="달력의 달">
                <button type="button" aria-label="이전 달" onClick={() => turnMonth(activeOffice, -1)} className="h-8 w-8 rounded-l-lg hover:bg-hover">
                  ‹
                </button>
                <button type="button" title="이번 달로" onClick={() => turnMonth(activeOffice, 0)} className="h-8 whitespace-nowrap px-1 text-xs font-medium text-secondary hover:bg-hover">
                  {monthOf(activeOffice.date).year}.{monthOf(activeOffice.date).month}
                </button>
                <button type="button" aria-label="다음 달" onClick={() => turnMonth(activeOffice, 1)} className="h-8 w-8 rounded-r-lg hover:bg-hover">
                  ›
                </button>
              </div>
            )}
            {officeOf.get(activeOffice.name)?.table && (
              <TableBar
                item={activeOffice}
                picked={cellPick?.id === activeOffice.id ? cellPick.at : null}
                onPick={(at) => setCellPick(at && { id: activeOffice.id, at })}
                onGrid={(patch) => setGrid(activeOffice, patch)}
                align={(onAlign) => <AlignButtons where="칸" onAlign={onAlign} />}
              />
            )}
          </div>
        ) : activeLine ? (
          <div data-prop-bar className="min-w-0 basis-full">
            <LineBar item={activeLine} onChange={(patch) => commit(update(activeLine.id, patch))} />
          </div>
        ) : activeShape ? null /* 🎛 도형 꾸미기는 꾸미기 패널로 (2026-12-25) */ : activeMask ? (
          <div data-prop-bar className="flex min-w-0 basis-full flex-wrap items-center gap-1.5 max-sm:max-h-28 max-sm:overflow-y-auto" role="group" aria-label="마스크">
            {inPhoto ? (
              <PhotoBar mask={inPhoto.live ?? activeMask.mask!} onChange={(m, done) => setPhoto(activeMask, m, done)} onEnd={() => setPhotoing(null)} />
            ) : (
              <>
                <button type="button" onClick={() => startPhoto(activeMask)} title="틀은 그대로 두고 안의 사진만 끌어서 옮기거나 키워요 · 사진을 두 번 눌러도 돼요" className="tap h-8 pointer-coarse:h-9 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs font-medium text-secondary hover:bg-hover">
                  <Icon name="image" /> 사진 옮기기
                </button>
                <button type="button" onClick={() => unmask(activeMask)} title="사진과 도형으로 다시 나눠요" className="tap h-8 pointer-coarse:h-9 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs font-medium text-secondary hover:bg-hover">
                  마스크 풀기
                </button>
                <ShapeBar drawn value={activeMask.mask!.shape} onChange={(patch) => commit(items.map((s) => (s.id === activeMask.id ? patchMask(activeMask, patch) : s)))} />
              </>
            )}
          </div>
        ) : edit && activeInk ? (
          // ✏️ 이미 그은 선도 모양 · 두께 · 색을 바꿔요 (D81). 크기를 바꾼 선은 보이는 두께로
          <div data-prop-bar className="flex min-w-0 basis-full flex-wrap items-center gap-1.5 max-sm:max-h-28 max-sm:overflow-y-auto">
            <StrokeBar
              key={activeInk.id}
              size={(activeInk.size * activeInk.w) / activeInk.vw}
              dash={activeInk.dash}
              noDash={activeInk.brush === "brushpen"}
              onChange={(p) => commit(update(activeInk.id, p.size ? { size: (Math.min(p.size, MAX_STROKE) * activeInk.vw) / activeInk.w } : p))}
            />
            {activeInk.closed ? (
              <PaintBar key={`paint-${activeInk.id}`} value={activeInk} fillColor={activeInk.fillColor ?? null} base={colorsOf(activeInk.brush)} onChange={(patch) => commit(update(activeInk.id, patch))} />
            ) : (
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="펜 선 색">
              <NoteColors ink size="h-6 w-6" base={colorsOf(activeInk.brush)} value={activeInk.color} what={(n) => `펜 선 색 ${n}`} onPick={(color) => commit(update(activeInk.id, { color }))} />
            </div>
            )}
          </div>
        ) : edit && propItems.length ? null : toolSlot ? (
          edit && tool === "select" && <p className={`ml-2 min-w-0 truncate text-xs text-secondary ${TOUCH_ONLY}`}><FeatureHint name="hold" /></p>
        ) : (
          <p className="ml-2 min-w-0 truncate text-xs text-tertiary" style={{ order: -2 }}>
            <span className="sm:not-pointer-coarse:hidden">{tool === "stamp" && wipe ? "찍힌 도장을 누르면 지워져요" : tool === "eraser" ? (eraseBy === "side" ? "지울 변을 눌러요" : "누르거나 문질러 지워요") : <FeatureHint name={edit ? "hold" : "boardView"} />}</span>
            <span
              className="hidden sm:not-pointer-coarse:inline"
              title="단축키 — 스페이스+끌기 · 방향키: 화면 이동 · Ctrl+↑↓ · Ctrl+휠: 확대 · Shift+1: 전체 보기 · P 펜 · E 지우개 · K 레이저 · M 포스트잇 · T 글상자 · S 도형 · Q 올가미 · F 구역 · L 선 잇기 · C 말풍선 · D 도장 · 옮길 때 Shift: 가로 · 세로로만, Alt: 복제 · 복제: Ctrl+D · 돌릴 때 Shift: 15도씩 · 지우기: Delete · Backspace"
            >
              {hintText}
            </span>
          </p>
        )}
        {/* 보드 전체 기능은 무엇을 골라도 그대로 (D209) */}
        {!toolSlot && boardTools}
        {phone && tiltBar}
      </div>

      <div className="relative flex gap-3">
      <div className="min-w-0 flex-1">
      {tabRow?.(paper ?? PAPER)}
      <div
        ref={boxRef}
        className={`relative isolate touch-none overflow-hidden ${tabRow ? "rounded-b-xl" : "rounded-xl"} ring-1 ${edit ? "ring-blue-200" : `ring-subtle ${panning ? "cursor-grabbing" : ""}`}`}
        onDragStart={(e) => e.preventDefault()} // 사진 위에서 끌 때 브라우저가 사진을 통째로 끌어가면 옮기기가 끊겨요
        // 보드 = 화면 높이에 맞춘 창 (D42). 안에서만 움직여요
        style={{ height: `calc(100dvh - ${Math.round(boxTop + barMore) + 16}px)`, minHeight: 420, backgroundColor: paper ?? PAPER, backgroundImage: dotted?.image, backgroundSize: dotted && `${dotted.gap}px ${dotted.gap}px`, backgroundPosition: `${ox}px ${oy - lift}px` }}
        onPointerDownCapture={(e) => {
          if (e.pointerType !== "mouse") setDockOpen(false); // 폰: 보드를 만지면 펼친 막대를 접어요
          // ◇ 고른 도형들을 두 번 누르면 안으로 들어가요 (D165). 첫 누름에 고른 것이 풀려서 그때 것을 기억해요
          const was = twice.current;
          const [bx, by] = toBoard(e);
          const again = was.ids.length > 1 && e.timeStamp - was.at < 450 && Math.hypot(e.clientX - was.x, e.clientY - was.y) < 24;
          twice.current = { at: e.timeStamp, x: e.clientX, y: e.clientY, ids: again ? was.ids : faceIds && tool === "select" && e.button === 0 && !e.shiftKey && selItems.some((it) => faceIds.includes(it.id) && boxHit(it, bx, by)) ? faceIds : [], on: again };
          if (again) return e.stopPropagation();
          if (talking && !(e.target instanceof Element && e.target.closest("[data-talk]"))) closeTalk(); // 💬 바깥을 누르면 닫아요 (D86)
          const on = document.activeElement;
          if (on instanceof HTMLElement && on.closest("[data-text-bar], [data-prop-bar]") && on.matches("input, select")) {
            on.blur(); // 글 막대 숫자 칸에 쓰던 값부터 적용 (첫 누름은 여기까지, D77)
            e.stopPropagation();
          } else if (on instanceof HTMLElement && on.matches("[data-dock-options] input")) {
            on.blur(); // 펜 두께 숫자: 적용하고 바로 그려요 (D81)
          } else if (editing && on !== areaRef.current) areaRef.current?.focus(); // 쓰던 칸으로 돌아왔다가 그대로 끝나게
        }}
        onPointerUpCapture={(e) => {
          const t = twice.current;
          if (!t.on) return;
          twice.current = { ...t, ids: [], on: false };
          if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 8) return;
          eatAfterTouch();
          startFaces(t.ids);
        }}
        onPointerDown={(e) => {
          // 고른 것 · 쓰는 글 · 열린 상자가 있었으면 첫 누름은 그걸 닫는 데만 써요 (D75)
          blankTap.current =
            edit && e.button === 0 && !active && !multi.length && !editing && !talking && !menu && !renaming && !labeling && !overview && !document.querySelector("[data-dock-panel], [data-color-maker]");
          setActive(null);
          if (!e.shiftKey) {
            setMulti([]);
            setAdding(false);
          }
          if (renaming) setRenaming(null);
          // 평소에도 마우스로 빈 곳을 끌면 여러 개 고르기 (D162). 화면 이동 = 휠 · 스페이스+끌기 · 손바닥
          if (!edit && tool === "select" && e.pointerType === "mouse" && e.button === 0 && !talking && (e.target === boxRef.current || e.target === canvasRef.current)) return marqueeDown(e);
          if (!edit) {
            // 🔒 평소: 자료를 끌면 화면 이동 · 그냥 누르면 그 자료 열기 (D74)
            const on = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-board-item]") : null;
            tap.current = e.button === 0 ? { id: talking ? null : (on?.dataset.boardItem ?? null), check: spotIn(e.target).check, x: e.clientX, y: e.clientY, moved: false } : null;
            gDown(e);
            if (e.pointerType !== "mouse" && tap.current && !talking && tool === "select") armHold(e, tap.current.id);
            return;
          }
          // 📱 편집 중 폰: 안 고른 물건을 누르면 화면 이동 · 짧게 = 원래 일 · 길게 = 고르기 (D303)
          const held = e.pointerType !== "mouse" && e.target instanceof Element ? e.target.closest<HTMLElement>("[data-board-item]") : null;
          if (held && tool === "select" && !talking) {
            const id = held.dataset.boardItem!;
            tap.current = { id, check: spotIn(e.target).check, x: e.clientX, y: e.clientY, moved: false };
            gDown(e);
            armHold(e, id);
            return;
          }
          if (e.target !== boxRef.current && e.target !== canvasRef.current) return;
          // 마우스로 빈 곳 끌기 = 네모로 여러 개 고르기 (D45) · 폰 손가락 = 화면 옮기기 · 두 손가락 확대 (D42)
          if (e.pointerType === "mouse") {
            if (e.button === 0) marqueeDown(e);
          } else {
            tap.current = { id: null, x: e.clientX, y: e.clientY, moved: false };
            gDown(e);
            if (tool === "select" && !talking) armHold(e, null); // 빈 곳이라도 도형 테두리 가까이면 (D369)
          }
        }}
        onPointerMove={(e) => {
          if (drag.current) return onMove(e); // 📱 길게 눌러 고른 뒤 그대로 끌기 (D303)
          if (marquee) {
            const [x, y] = toBoard(e);
            setMarquee({ ...marquee, x1: x, y1: y });
            return;
          }
          const t = tap.current;
          if (t && !t.moved) {
            if (Math.hypot(e.clientX - t.x, e.clientY - t.y) < 5) return;
            t.moved = true;
            dropHold();
            if (t.id && !edit && !dragHinted.current) {
              dragHinted.current = true;
              showHint("편집하기를 누르면 옮길 수 있어요");
            }
          }
          gMove(e);
        }}
        onPointerUp={(e) => {
          dropHold();
          if (drag.current) return onUp(e);
          if (marquee) marqueeUp();
          else gUp(e);
        }}
        onPointerCancel={(e) => {
          dropHold();
          if (drag.current) return onUp(e);
          tap.current = null;
          setMarquee(null);
          gUp(e);
        }}
        aria-label="보드"
        role="region"
      >
        {floatHint && (
          <p className="pointer-events-none absolute left-1/2 top-3 max-w-[60%] -translate-x-1/2 truncate rounded-full bg-surface px-3 py-1.5 text-xs text-secondary shadow-sm ring-1 ring-subtle" style={{ zIndex: 100001 }}>
            {hintText}
          </p>
        )}
        <div
          ref={canvasRef}
          className="absolute left-0 top-0 isolate"
          style={{
            width: BOARD_W * scale,
            height: MIN_H * scale,
            transform: `translate(${ox}px, ${oy - lift}px)`,
            visibility: placed ? undefined : "hidden",
            // 그리기 판(.board-cover)이 지금 보이는 곳을 늘 다 덮게 (D143)
            ...({ "--view-x": `${-ox}px`, "--view-y": `${lift - oy}px`, "--view-w": `${width}px`, "--view-h": `${viewH}px` } as React.CSSProperties),
          }}
        >
        {scale > 0 && (
          // 🔗 연결선 층: 칸들 뒤, 구역 앞 (D43)
          <div data-board-links className="pointer-events-none absolute left-0 top-0" style={{ width: BOARD_W * scale, height: MIN_H * scale, zIndex: 0 }}>
            <svg width={BOARD_W * scale} height={MIN_H * scale} viewBox={`0 0 ${BOARD_W} ${MIN_H}`} className="absolute inset-0 overflow-visible">
              {items.map((l) => {
                if (l.type !== "link") return null;
                const a = items.find((s) => s.id === l.from);
                const b = items.find((s) => s.id === l.to);
                if (!a || !b || l.hidden || a.hidden || b.hidden || (a.type === "pick" && !pickOf.get(a.pickId)) || (b.type === "pick" && !pickOf.get(b.pickId))) return null;
                const g = linkGeo(a, b, l.shape ?? "curve", l.ends ?? "end", 3, l.axis);
                const color = l.color ?? INK_COLORS[0][0];
                const on = active === l.id || hoverLink === l.id;
                return (
                  <g key={l.id}>
                    {on && <path d={g.d} fill="none" stroke="#0ea5e9" strokeOpacity={0.35} strokeWidth={10} strokeLinecap="round" />}
                    <path d={g.d} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeDasharray={l.dash ? "10 8" : undefined} />
                    {g.heads.map((h) => (
                      <polygon key={h} points={h} fill={color} />
                    ))}
                    {/* 누르기 쉬운 넓은 투명 선 */}
                    <path
                      d={g.d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={18}
                      data-board-link={l.id}
                      className={edit || tool === "eraser" ? "pointer-events-auto cursor-pointer" : undefined}
                      role="button"
                      aria-label={`연결선${l.label ? `: ${l.label}` : ""} (두 번 누르면 글 쓰기)`}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        if (editing) finishEdit();
                        setMenu(null);
                        setActive(l.id);
                      }}
                      onDoubleClick={() => setLabeling(l.id)}
                      onPointerEnter={() => linkHover(l.id)}
                      onPointerLeave={() => linkHover(null)}
                    />
                  </g>
                );
              })}
              {linkDraft &&
                (() => {
                  const a = items.find((s) => s.id === linkDraft.from);
                  if (!a) return null;
                  const g = linkGeo(a, { x: linkDraft.x, y: linkDraft.y, w: 0, h: 0 }, "curve", "end", 3);
                  return (
                    <g opacity={0.7}>
                      <path d={g.d} fill="none" stroke="#0ea5e9" strokeWidth={3} strokeDasharray="8 6" strokeLinecap="round" />
                      {g.heads.map((h) => (
                        <polygon key={h} points={h} fill="#0ea5e9" />
                      ))}
                    </g>
                  );
                })()}
            </svg>
            {/* ⊖ 지우기: 마우스를 올리거나 고른 선 가운데 (글이 있으면 그 위) */}
            {items.map((l) => {
              if (l.type !== "link" || (hoverLink !== l.id && active !== l.id) || labeling === l.id || linkDraft) return null;
              const a = items.find((s) => s.id === l.from);
              const b = items.find((s) => s.id === l.to);
              if (!a || !b || l.hidden || a.hidden || b.hidden) return null;
              const [mx, my] = linkGeo(a, b, l.shape ?? "curve", l.ends ?? "end", 3, l.axis).mid;
              return (
                <button
                  key={`del-${l.id}`}
                  type="button"
                  data-no-shot
                  aria-label="연결선 삭제"
                  title="연결선 삭제 (Delete)"
                  onPointerEnter={() => linkHover(l.id)}
                  onPointerLeave={() => linkHover(null)}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    setHoverLink(null);
                    remove(l.id);
                  }}
                  className="pointer-events-auto absolute z-10 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-base font-bold leading-none text-secondary shadow ring-1 ring-default hover:bg-inverse hover:text-white"
                  style={{ left: mx * scale, top: my * scale - (l.label ? 26 : 0) }}
                >
                  −
                </button>
              );
            })}
            {/* 선 위 글 */}
            {items.map((l) => {
              if (l.type !== "link" || (!l.label && labeling !== l.id)) return null;
              const a = items.find((s) => s.id === l.from);
              const b = items.find((s) => s.id === l.to);
              if (!a || !b || l.hidden || a.hidden || b.hidden) return null;
              const [mx, my] = linkGeo(a, b, l.shape ?? "curve", l.ends ?? "end", 3, l.axis).mid;
              return (
                <div key={l.id} className={`${edit ? "pointer-events-auto" : ""} absolute -translate-x-1/2 -translate-y-1/2`} style={{ left: mx * scale, top: my * scale }}>
                  {labeling === l.id ? (
                    <input
                      autoFocus
                      defaultValue={l.label ?? ""}
                      aria-label="선 글"
                      placeholder="예: 비슷한 느낌"
                      maxLength={30}
                      onPointerDown={(e) => e.stopPropagation()}
                      onBlur={(e) => setLinkLabel(l.id, e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                        if (e.key === "Escape") setLinkLabel(l.id, l.label ?? "");
                      }}
                      className="h-7 w-36 rounded-full border border-blue-400 bg-white px-3 text-center text-xs outline-none"
                    />
                  ) : (
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setActive(l.id);
                      }}
                      onDoubleClick={() => setLabeling(l.id)}
                      className={`max-w-48 truncate whitespace-nowrap rounded-full border bg-white px-2.5 py-0.5 text-xs shadow-sm ${active === l.id ? "border-blue-600" : "border-default"}`}
                      style={{ color: l.color ?? INK_COLORS[0][0] }}
                    >
                      {l.label}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {scale > 0 &&
          // 순서를 바꾸지 않아요 (DOM이 움직이면 끌던 손을 놓쳐요). 앞뒤는 zIndex로만
          items.slice(0, paced).map((it) => {
            const p = it.type === "pick" ? pickOf.get(it.pickId) : undefined;
            if ((it.type === "pick" && !p) || it.type === "link" || it.hidden || facing?.ids.includes(it.id)) return null;
            const isActive = active === it.id;
            return (
              <ItemFrame
                key={it.id}
                item={it}
                scale={scale}
                active={isActive}
                picked={multi.includes(it.id)}
                locked={!edit}
                bare={inPhoto?.id === it.id}
                faded={rubbed.includes(it.id) || (!!clip?.cut && clip.from === at && clip.items.some((c) => c.id === it.id))}
                upright={editing === it.id || wording?.id === it.id}
                label={p ? pickLabel(p) : it.type === "text" ? "글" : it.type === "pick" ? "자료" : it.type === "frame" ? `구역 ${it.name}` : it.type === "style" ? `스타일 가이드 ${it.name}` : decorLabel(it)}
                onPointerDown={(e) => {
                  // 📱 폰: 안 고른 것은 끌면 화면 이동 · 짧게 누르면 원래 일 · 길게 누르면 고르기 (보드가 받아요, D303)
                  if (e.pointerType !== "mouse" && !e.shiftKey && active !== it.id && !multi.includes(it.id)) return;
                  start(e, { kind: "move", id: it.id, px: e.clientX, py: e.clientY, x: it.x, y: it.y, moved: false, ...spotIn(e.target) });
                }}
                grip={grip?.id === it.id ? grip.kind : undefined}
                onSizeDown={(e, sx, sy) =>
                  start(e, {
                    kind: "size",
                    id: it.id,
                    px: e.clientX,
                    py: e.clientY,
                    x: it.x,
                    y: it.y,
                    w: it.w,
                    h: it.h,
                    rotate: it.rotate,
                    free: isFree(it),
                    min: minOf(it),
                    sx,
                    sy,
                  })
                }
                onRoundDown={
                  it.type === "shape" && it.kind === "rect" && multi.length < 2
                    ? (e, corner) => {
                        const r = radiusOfShape(it);
                        start(e, { kind: "round", id: it.id, px: e.clientX, py: e.clientY, rotate: it.rotate, corner, four: it.corners ? [...it.corners] : [r, r, r, r], max: Math.floor(Math.min(it.w, it.h) / 2) });
                      }
                    : undefined
                }
                onLinkDown={it.type === "frame" || it.type === "shape" ? undefined : (e) => linkStart(e, it.id)}
                onLinkMove={linkMove}
                onLinkUp={linkEnd}
                onTurnDown={(e) => {
                  const r = canvasRef.current!.getBoundingClientRect();
                  const cx = r.left + (it.x + it.w / 2) * scale;
                  const cy = r.top + (it.y + it.h / 2) * scale;
                  start(e, { kind: "turn", id: it.id, cx, cy, from: (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI, rotate: it.rotate });
                }}
                onMove={onMove}
                onUp={onUp}
                onRemove={it.locked ? undefined : () => erase([it.id])} // 모든 것에 같은 X (노트 꾸밈과 같게, D303)
                onMenu={(x, y) => {
                  if (Date.now() - press.current.at < 1500) return; // 📱 길게 눌러 고른 직후 폰이 띄우는 메뉴는 건너뛰어요
                  if (editing) finishEdit();
                  setActive(it.id);
                  setMenu({ id: it.id, x, y });
                }}
              >
                {p ? (
                  <PickFace
                    pick={p}
                    mood={it.type === "pick" ? moodNow(it) : undefined}
                    cut={it.type === "pick" ? it.cut : undefined}
                    crop={it.type === "pick" && !it.mask && it.crop ? { c: it.crop, ratio: ratioOf(p), aspect: it.w / it.h } : undefined}
                    masked={it.type === "pick" && it.mask ? { item: it, scale, mask: (inPhoto?.id === it.id && inPhoto.live) || it.mask, moving: inPhoto?.id === it.id, onPhoto: (m, done) => setPhoto(it, m, done) } : undefined}
                    onOpen={() => {
                      if (justDragged.current) return;
                      if (edit && it.type === "pick" && it.mask) return startPhoto(it);
                      open(p);
                    }}
                    onFocus={() => focusItem(it.id)}
                    onKeyDown={(e) => nudge(it, e)}
                  />
                ) : it.type === "text" ? (
                  <TextFace
                    item={onPaper(looked(it))}
                    scale={scale}
                    editing={editing === it.id}
                    draft={draft}
                    areaRef={areaRef}
                    onDraft={(t, caret) => writeDraft(it.id, t, caret)}
                    links={editing === it.id ? draftLinks : (it.links ?? [])}
                    onLinks={(links, text = draft) => {
                      setDraft(text);
                      setDraftLinks(links);
                      scheduleSave(update(it.id, { text, links: links.length ? links : undefined }));
                    }}
                    onList={(act) => listOf(it, act)}
                    onDone={finishEdit}
                    onFit={(w, h) => fitText(it.id, w, h)}
                    onToggle={(line) => toggleLine(it, line)}
                    onFocus={() => focusItem(it.id)}
                    onKeyDown={(e) => nudge(it, e)}
                  />
                ) : it.type === "sticker" || it.type === "tape" || it.type === "ink" ? (
                  <>
                    <DecorFace item={it} scale={scale} edit={edit} active={isActive} still={wording?.id === it.id && scale >= 0.5 ? wording.at : undefined} onFocus={() => focusItem(it.id)} onKeyDown={(e) => nudge(it, e)} />
                    {it.type === "sticker" && isActive && edit && !wording && tinting?.id !== it.id && officeOf.get(it.name)?.table && (
                      <TableGrips
                        item={it}
                        scale={scale}
                        picked={cellPick?.id === it.id ? cellPick.at : null}
                        onPick={(at) => setCellPick({ id: it.id, at })}
                        onLive={(patch) => {
                          gridFrom.current ??= items;
                          setSaved(items.map((s) => (s.id === it.id ? regrid(it, patch) : s)));
                        }}
                        onEnd={() => {
                          if (gridFrom.current) commit(items, gridFrom.current);
                          gridFrom.current = null;
                        }}
                      />
                    )}
                    {it.type === "sticker" && isActive && edit && tinting?.id === it.id && <TintPad item={it} picked={tinting.keys} many={tintMany} onPick={(keys) => setTinting({ id: it.id, keys })} />}
                    {it.type === "sticker" && wording?.id === it.id && <StickerWords item={it} at={wording.at} scale={scale} onSpot={(at) => setWording({ id: it.id, at })} onDone={doneWords} />}
                  </>
                ) : it.type === "shape" ? (
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label={`${decorLabel(it)} (화살표로 옮기기, Delete로 삭제)`}
                    onFocus={() => focusItem(it.id)}
                    onKeyDown={(e) => nudge(it, e)}
                    className="h-full w-full outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    {/* 🌈 선형 그라데이션은 고른 도형 위에 시작점 · 끝점 손잡이 (2026-12-25) */}
                    <GradShape it={it} pick={it.imageFill ? pickOf.get(it.imageFill.pickId) : undefined} handles={isActive && edit && multi.length <= 1} onDone={(gradient) => commit(update(it.id, { gradient } as Patch))} />
                  </div>
                ) : it.type === "style" && it.system ? (
                  <SystemFace
                    item={colorAsk?.id === it.id && colorLive && colorAsk.i >= 0 ? { ...it, ...recolor(it, colorAsk.i, colorLive) } : it}
                    locked={!edit}
                    onColor={(i, rect) => askColor(it, i, rect)}
                    onMood={() => askMood(it.id)}
                    scale={scale}
                    active={isActive}
                    photos={stylePhotos}
                    renaming={renaming === it.id}
                    onChange={(patch) => commit(update(it.id, patch))}
                    onFit={(h) => fitStyle(it.id, h)}
                    onRename={(n) => rename(it.id, n)}
                    onUpdate={() => askUpdate(it.id)}
                    onUnlock={(parts) => unlockSystem(it.id, parts)}
                  />
                ) : it.type === "style" ? (
                  <StyleGuideFace
                    item={colorAsk?.id === it.id && colorLive && colorAsk.i >= 0 ? { ...it, ...recolor(it, colorAsk.i, colorLive) } : it}
                    locked={!edit}
                    onColor={(i, rect) => askColor(it, i, rect)}
                    scale={scale}
                    active={isActive}
                    photos={stylePhotos}
                    renaming={renaming === it.id}
                    onChange={(patch) => commit(update(it.id, patch))}
                    onFit={(h) => fitStyle(it.id, h)}
                    onRename={(n) => rename(it.id, n)}
                    onStartRename={() => setRenaming(it.id)}
                  />
                ) : it.type === "frame" ? (
                  <FrameFace
                    item={it}
                    renaming={renaming === it.id}
                    onRename={(name) => rename(it.id, name)}
                    onStartRename={() => setRenaming(it.id)}
                    onFocus={() => focusItem(it.id)}
                    onKeyDown={(e) => nudge(it, e)}
                  />
                ) : null}
              </ItemFrame>
            );
          })}
        {drawing && !handOn && scale > 0 && (
          // 그리는 동안엔 보드 위를 덮어서, 끌면 픽이 아니라 선이 생겨요 (D40)
          <div
            className="board-cover absolute inset-0 cursor-crosshair touch-none"
            style={{ zIndex: 100000 }}
            onPointerDown={inkDown}
            onPointerMove={inkMove}
            onPointerUp={inkUp}
            onPointerCancel={inkUp}
            onLostPointerCapture={inkUp}
            aria-label="그리기 판 (끌어서 그려요)"
          >
            {live && (
              <div className="pointer-events-none absolute left-0 top-0" style={{ width: BOARD_W * scale, height: MIN_H * scale }}>
                <InkArt brush={pen.brush} color={pen.color} size={pen.size} dash={pen.brush === "brushpen" ? undefined : pen.dash} poly={neat?.kind === "poly" || neat?.kind === "rect"} pts={neat?.pts ?? live} vw={BOARD_W} vh={MIN_H} />
              </div>
            )}
          </div>
        )}
        {facing && faceNow && scale > 0 && (
          <FaceLayer
            plan={facing.plan}
            step={faceNow}
            brush={facing.brush}
            scale={scale}
            still={handOn}
            toBoard={toBoard}
            onJoin={(a, b) => addStep(joinFaces(facing.plan, faceNow, a, b))}
            onPaint={(g) => {
              const next = facing.brush && paintFace(faceNow, g, facing.brush);
              if (next) addStep(next);
            }}
          />
        )}
        {!handOn && scale > 0 && tool === "eraser" && eraseBy === "side" && <SideEraser items={items} scale={scale} toBoard={toBoard} onCut={cutOne} onMiss={() => showHint("도형의 변을 눌러 주세요 · 다른 것은 [통째로]로 삭제해요")} />}
        {!handOn && scale > 0 && tool === "eraser" && eraseBy === "whole" && (
          <EraserLayer
            items={items}
            scale={scale}
            toBoard={toBoard}
            onRub={setRubbed}
            onErase={(ids) => commit(ids.reduce(without, items))}
            onMiss={(x, y) => itemAt(x, y)?.type === "pick" && showHint("사진은 지우개로 안 지워요 · 편집 중에 오른쪽 위 ×를 눌러 주세요")}
          />
        )}
        {!handOn && scale > 0 && tool === "laser" && <LaserLayer scale={scale} toBoard={toBoard} />}
        {!handOn && scale > 0 && tool === "lasso" && <LassoLayer scale={scale} toBoard={toBoard} onLasso={lassoed} />}
        {!handOn && scale > 0 && tool === "path" && <CurveLayer scale={scale} toBoard={toBoard} onDraw={drawCurve} />}
        {!handOn && scale > 0 && tool === "shape" && <ShapeLayer scale={scale} style={shape} toBoard={toBoard} onDraw={drawShape} />}
        {tool === "note" && !handOn && scale > 0 && (
          <div className="board-cover absolute inset-0 cursor-copy" style={{ zIndex: 100000 }} onPointerDown={placeDown} aria-label="누른 자리에 놓기" />
        )}
        {tool === "stamp" && !handOn && scale > 0 && !wipe && <StampLayer style={stamp} scale={scale} toBoard={toBoard} onStamp={stampAt} />}
        {tool === "stamp" && !handOn && scale > 0 && wipe && (
          <StampWipeLayer stamps={shown.filter((s): s is StickerItem => s.type === "sticker" && isStamp(s.name))} scale={scale} toBoard={toBoard} onWipe={(id) => commit(without(items, id))} />
        )}
        {tool === "comment" && !handOn && scale > 0 && (
          <div className="board-cover absolute inset-0 cursor-crosshair" style={{ zIndex: 100000 }} onPointerDown={talkDown} aria-label="누른 자리에 의견 남기기" />
        )}
        {scale > 0 && (
          <TalkPins
            talks={talks}
            items={items}
            talking={talking}
            who={talkWho}
            show={talkShow}
            scale={scale}
            still={!(tool === "select" || tool === "comment")}
            onOpen={openTalk}
            onMove={(id, x, y) => putTalks(talksRef.current.map((t) => (t.id === id ? { id, remarks: t.remarks, doneAt: t.doneAt, ...pinAt(x, y, items) } : t)))}
          />
        )}
        {scale > 0 && colorAsk?.see && (
          <SourceShow
            key={colorAsk.key}
            hex={colorAsk.see}
            at={colorItem?.spots?.[colorAsk.see]?.at}
            photos={colorPhotos}
            canvas={canvasRef}
            scale={scale}
            z={99990}
            onFound={(list) => showHint(list.length ? `${colorName(colorAsk.see!)} · ${photoName(list[0].photo)}${list.length > 1 ? ` 외 ${list.length - 1}장` : ""}에 있어요` : "보드 사진에는 없는 색이에요", list.length ? { label: "사진 보기", run: () => {
              goRegion(list[0].photo.it);
              setTimeout(() => setColorAsk({ ...colorAsk, key: colorAsk.key + 1 }), 450);
            } } : undefined)}
            onEnd={() => setColorAsk((c) => (c === colorAsk ? null : c))}
          />
        )}
        {scale > 0 && colorAsk && !colorAsk.see && edit && colorItem && (
          <ColorPick
            key={colorAsk.key}
            item={colorItem}
            i={colorAsk.i}
            rect={colorAsk.rect}
            photos={colorPhotos}
            nameOf={photoName}
            canvas={canvasRef}
            scale={scale}
            z={100001}
            onLive={setColorLive}
            onChange={(patch) => commit(update(colorItem.id, patch as Patch))}
            onGo={(b) => {
              if (!colorBack.current) colorBack.current = viewRef.current;
              fitBox(b, 0, 4);
            }}
            onClose={() => {
              const v = colorBack.current;
              colorBack.current = null;
              setColorLive(null);
              setColorAsk(null);
              if (v) flyTo(v.zoom, v.ox, v.oy);
            }}
            />
        )}
        {scale > 0 && edit && moodItem && (
          <MoodPick
            key={moodItem.id}
            item={moodItem}
            photos={colorPhotos()}
            nameOf={photoName}
            area={() => boxRef.current?.getBoundingClientRect() ?? null}
            onLive={setMoodLive}
            onView={showMood}
            slot={docked ? moodSlot : undefined}
            onApply={(plan) => {
              commit(items.map((s) => (s.type === "pick" && plan.has(s.id) ? { ...s, mood: plan.get(s.id) } : s)));
              const n = [...plan.values()].filter(Boolean).length;
              colorBack.current = null; // 바뀐 사진이 보이게 이 화면에 그대로 있어요
              setMoodAsk(null);
              showHint(n ? `사진 ${n}장의 분위기를 바꿨어요. 원본은 그대로예요` : "원래 사진으로 돌아왔어요", { label: "되돌리기", run: () => { setHint(""); undoRef.current(); } });
            }}
            onClose={closeMood}
          />
        )}
        {marquee && (
          // ☑ 네모로 고르기 (D45)
          <div
            className="pointer-events-none absolute border border-blue-600 bg-blue-600/10"
            style={{
              zIndex: 100000,
              left: Math.min(marquee.x0, marquee.x1) * scale,
              top: Math.min(marquee.y0, marquee.y1) * scale,
              width: Math.abs(marquee.x1 - marquee.x0) * scale,
              height: Math.abs(marquee.y1 - marquee.y0) * scale,
            }}
          />
        )}
        {cropping && scale > 0 && (() => {
          const p = cropPick(items.find((s) => s.id === cropping.id));
          return p ? <CropLayer pick={p} scale={scale} img={cropping.img} box={cropping.box} onChange={(img, box) => setCropping({ ...cropping, img, box })} onDone={endCrop} /> : null;
        })()}
        {selItems.length > 1 &&
          (() => {
            const b = boundsOf(selItems.map(hullOf));
            return (
              <div
                className="pointer-events-none absolute rounded-lg border-2 border-dashed border-blue-400"
                style={{ zIndex: 99999, left: b.x * scale - 8, top: b.y * scale - 8, width: b.w * scale + 16, height: b.h * scale + 16 }}
                aria-hidden
              />
            );
          })()}
        {tool === "link" && !handOn && scale > 0 && (
          // 🔗 잇기 판: 한 칸에서 다른 칸으로 끌어요 (D43)
          <div
            className="board-cover absolute inset-0 cursor-crosshair touch-none"
            style={{ zIndex: 100000 }}
            onPointerDown={(e) => linkStart(e)}
            onPointerMove={linkMove}
            onPointerUp={linkEnd}
            onPointerCancel={() => setLinkDraft(null)}
            aria-label="연결선 잇기 판 (레퍼런스에서 레퍼런스로 끌어요)"
          />
        )}
        {(tool === "frame" || tool === "text") && !handOn && scale > 0 && (
          // ⌗ 구역 그리기 (D42) · T 글상자 크기 정하기 (D75)
          <div
            className="board-cover absolute inset-0 cursor-crosshair touch-none"
            style={{ zIndex: 100000 }}
            onPointerDown={frameDown}
            onPointerMove={frameMove}
            onPointerUp={frameUp}
            onPointerCancel={frameUp}
            aria-label={tool === "text" ? "글상자 판 (누르거나 끌어요)" : "구역 그리기 (끌어서 네모)"}
          >
            {fd && (
              <div
                className="pointer-events-none absolute rounded-lg border-2 border-dashed border-blue-600 bg-blue-600/5"
                style={{ left: Math.min(fd.x0, fd.x1) * scale, top: Math.min(fd.y0, fd.y1) * scale, width: Math.abs(fd.x1 - fd.x0) * scale, height: Math.abs(fd.y1 - fd.y0) * scale }}
              />
            )}
          </div>
        )}
        {glow && scale > 0 && (
          // 🔎 찾기에서 온 칸 (D240)
          <div aria-hidden className="pointer-events-none absolute animate-pulse rounded-xl bg-yellow-500/30 ring-4 ring-yellow-500" style={{ zIndex: 100001, left: (glow.x - 10) * scale, top: (glow.y - 10) * scale, width: (glow.w + 20) * scale, height: (glow.h + 20) * scale }} />
        )}
        {overview &&
          scale > 0 &&
          // 🔭 전체 보기: 구역마다 테두리 + 이름표. 누르면 그 구역을 크게 (D42)
          regions.map((r) => (
            <button
              key={r.id}
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => goRegion(r)}
              aria-label={`${r.name} 구역 크게 보기`}
              className="group/rg absolute rounded-xl border-2 border-dashed border-blue-400/70 bg-blue-400/5 hover:border-blue-600 hover:bg-blue-400/15"
              style={{ zIndex: 100000, left: (r.x - 16) * scale, top: (r.y - 16) * scale, width: (r.w + 32) * scale, height: (r.h + 32) * scale }}
            >
              <span className="absolute -top-3 left-2 max-w-[90%] truncate rounded-full bg-blue-600 px-2.5 py-0.5 text-xs font-medium text-white shadow group-hover/rg:bg-blue-600">
                {r.frame ? "⌗ " : ""}
                {r.name}
              </span>
            </button>
          ))}
        </div>
        {handOn && scale > 0 && (
          // ✋ 손바닥: 끌면 화면이 움직여요 (D41)
          <div
            className={`absolute inset-0 touch-none ${panning ? "cursor-grabbing" : "cursor-grab"}`}
            style={{ zIndex: 100001 }}
            onPointerDown={gDown}
            aria-label="손바닥 (끌어서 화면 옮기기)"
          />
        )}
        {talking && talkAt && scale > 0 && (
          // 💬 열린 말풍선 (D86)
          <TalkCard
            key={talking.id ?? "new"}
            talking={talking}
            talk={liveTalk}
            at={{ x: ox + talkAt.x * scale, y: oy - lift + talkAt.y * scale }}
            box={{ w: width, h: viewH }}
            who={talkWho}
            names={[...people, ...talks.flatMap((t) => t.remarks.map((r) => r.who))]}
            onWho={setTalkWho}
            onText={(text) => setTalking({ ...talking, text })}
            onSend={postTalk}
            onEdit={(r) => setTalking({ ...talking, text: r?.text ?? "", editing: r?.id })}
            onDelete={deleteRemark}
            onDone={toggleDone}
            onClose={closeTalk}
          />
        )}
        {!phone && tiltBar}
        {fit > 0 && !(edit && docked) && (
          // ▤ 레이어 목록: 👁로 개체별 숨기기 · 줄을 누르면 그 칸으로 (D44). PC 편집 중엔 오른쪽 패널의 레이어 탭에
          <div className="absolute left-2 top-2 pointer-coarse:top-3 flex max-h-[calc(100%-1rem)] flex-col items-start gap-1.5" style={{ zIndex: 100002 }} onPointerDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-expanded={layersOpen}
              onClick={() => setLayersOpen((o) => !o)}
              className={`relative flex h-7 items-center gap-1 rounded-full px-3 pointer-coarse:h-9 pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-1 text-xs shadow ring-1 ring-subtle ${layersOpen ? "bg-selected text-selected" : "bg-white text-secondary hover:bg-hover"}`}
            >
              ▤ 레이어
              {items.some((s) => s.hidden) && <span className={layersOpen ? "text-secondary" : "text-tertiary"}>· 숨김 {items.filter((s) => s.hidden).length}</span>}
            </button>
            {layersOpen && layerList("w-64 max-w-[calc(100vw-3rem)] shadow-lg ring-1 ring-subtle")}
          </div>
        )}
        {fit > 0 && (
          <ZoomBar
            percent={Math.round(zoom * 100)}
            min={zoom <= ZOOM_MIN}
            max={zoom >= ZOOM_MAX}
            picked={selItems.length > 0 || !!active}
            onStep={zoomStep}
            onTo={(to) => {
              if (to === "all") return showAll();
              roamed.current = true;
              if (to === "full") return zoomHome();
              setOverview(false);
              if (to === "fill") return fillView();
              const list = selItems.length ? selItems : items.filter((it) => it.id === active);
              if (list.length) fitBox(boundsOf(list.map(hullOf)));
            }}
          />
        )}
      </div>
      </div>

      {!(inPhoto && width < 700) && !facing && <ToolDock
        regions={regions}
        here={here}
        onRegion={goRegion}
        onOverview={showAll}
        open={dockOpen}
        onOpen={setDockOpen}
        tool={tool}
        onTool={chooseTool}
        pen={pen}
        onPen={changePen}
        note={note}
        onNote={setNote}
        hidden={dockHidden}
        openMine={openMine}
        onHidden={hideDock}
        edit={edit}
        wide={width >= 700}
        shape={shape}
        onShape={setShape}
        onDecor={addDecor}
        onKit={addKit}
        onMyFont={(font) => {
          const next = { ...style, font, weight: 400 };
          setStyle(next);
          void setTextStyle(next);
          addText(null, false, undefined, next);
        }}
        recent={recent}
        onImages={addImages}
        onUndo={past.length ? undo : null}
        onRedo={future.length ? redo : null}
        eraserBar={(tabIndex) => <EraserBar by={eraseBy} onBy={(by) => { setHint(""); setEraseBy(by); }} count={{ ink: wipeable("ink").length, all: wipeable("all").length }} tabIndex={tabIndex} onAsk={() => setHint("")} onWipe={wipeAll} />}
        stampBar={(tabIndex, fold) => <StampBar value={stamp} wipe={wipe} tabIndex={tabIndex} onChange={changeStamp} onWipe={setWipe} onFold={fold} />}
        talkBar={(tabIndex) => <TalkBar talks={talks} show={talkShow} tabIndex={tabIndex} onShow={setTalkShow} onGo={goTalk} />}
        talkCount={talks.filter((t) => !t.doneAt).length}
      />}

      {kitting && (
        <KitSave
          {...kitting}
          onClose={() => setKitting(null)}
          onDone={(name) => {
            setKitting(null);
            showHint(`[:starOn:] ‘${name}’ 저장했어요 · 스티커 [:next:] [:starOn:] 묶음에서 꺼내요`);
          }}
        />
      )}
      {sysAsk && (() => {
        const it = items.find((x) => x.id === sysAsk);
        return it?.type === "style" ? <SystemUpdateDialog edited={it.edited ?? []} onPick={(m) => void updateSystem(sysAsk, m)} onClose={() => setSysAsk(null)} /> : null;
      })()}
      {(() => {
        const it = cutting ? items.find((s) => s.id === cutting) : undefined;
        const p = cropPick(it);
        const image = p?.image ?? p?.thumb;
        if (!image || it?.type !== "pick") return null;
        return (
          <CutDialog
            key={it.id}
            image={image}
            name={photoName({ it, pick: p!, ratio: ratioOf(p!) })}
            size={p!.width && p!.height ? [p!.width, p!.height] : undefined}
            cut={it.cut}
            onApply={(cut) => {
              setCutting(null);
              commit(update(it.id, { cut } as Patch));
              showHint("배경을 지웠어요. 원본은 그대로예요", { label: "되돌리기", run: () => { setHint(""); undoRef.current(); } });
            }}
            onClose={() => setCutting(null)}
          />
        );
      })()}
      {memberAsk}
      {shooting && <ShotDialog name={name} shoot={shoot} onClose={() => setShooting(false)} samples={items.filter((it) => (it.type === "pick" && pickOf.get(it.pickId)?.origin) || (it.type === "style" && it.image?.origin)).length} />}

      {/* 저장하지 못했을 때: 저장될 때까지 떠 있어요 (D158) */}
      {unsaved && (
        <div role="alert" className="fixed inset-x-0 top-4 z-[70] mx-auto flex w-[calc(100%-2rem)] max-w-md items-center gap-3 rounded-2xl border border-error bg-white px-4 py-3 text-sm shadow-lg">
          <p className="min-w-0 flex-1">
            <b className="font-medium text-error">보드를 저장하지 못했어요.</b> 이 창을 닫으면 방금 바꾼 것이 사라져요.
          </p>
          <button type="button" onClick={() => void saveNow(pending.current ?? unsaved)} className="tap shrink-0 whitespace-nowrap rounded-lg bg-action px-3.5 h-8 pointer-coarse:h-9 text-sm font-medium text-on-action hover:bg-action-hover">
            다시 시도
          </button>
        </div>
      )}

      {/* 🔒 잠깐 뜨는 안내 (D74) */}
      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-40 flex justify-center px-4 max-sm:bottom-40">
        {hint && (
          <p className="pointer-events-auto flex items-center gap-2 rounded-full bg-inverse py-2 pl-4 pr-2 text-sm text-white shadow-lg">
            <span className="pr-2"><IconText>{hint}</IconText></span>
            {hintDo && (
              <button type="button" onClick={hintDo.run} className="whitespace-nowrap rounded-lg bg-white px-3 py-1 text-xs font-medium text-primary hover:bg-press">
                {hintDo.label}
              </button>
            )}
            {!edit && !hintDo && (
              <button type="button" onClick={() => toggleEdit(true)} className="whitespace-nowrap rounded-lg bg-white px-3 py-1 text-xs font-medium text-primary hover:bg-press">
                편집하기
              </button>
            )}
          </p>
        )}
      </div>
      {edit && docked && (
        <DockPanel
          tabs={[
            { key: "props", label: "꾸미기", icon: "palette", body: panelBody || undefined },
            { key: "layers", label: "레이어", icon: "rows", body: layerList("flex-1 p-0"), badge: items.filter((s) => s.hidden).length || undefined },
            ...(moodItem ? [{ key: "mood", label: "분위기", title: "분위기 바꾸기", icon: "drop" as const, ask: true, onClose: closeMood, body: <div ref={setMoodSlot} /> }] : []),
          ]}
        />
      )}
      {edit && !docked && panelBody && (
        <EdgePanel open={edgeOpen} onOpen={openEdge} width={edgeWidth(width)}>
          {panelBody}
        </EdgePanel>
      )}
      </div>

      {/* ✍️ 글 바로 위에 뜨는 글 막대 (D77) */}
      {activeText && edit && scale > 0 && (
        <FloatBar
          boxRef={boxRef}
          at={(() => {
            const b = hullOf(activeText);
            return { x: ox + b.x * scale, y: oy - lift + b.y * scale, w: b.w * scale, h: b.h * scale };
          })()}
          onLeave={(to) => {
            if (!editing) return;
            if (to) finishEdit();
            else requestAnimationFrame(() => areaRef.current?.focus());
          }}
        >
          <TextBar
            key={activeText.id}
            item={looked(activeText)}
            onStyle={(patch) => restyle(activeText.id, patch)}
            onCurve={(k) => setCurve(activeText.id, k)}
            onStrike={(on) => tweak(activeText.id, { strike: on || undefined })}
            onList={(act) => listOf(activeText, act)}
            onLined={(on) => tweak(activeText.id, { lined: on || undefined })}
            onBg={(bg) => tweak(activeText.id, { bg, ...(bg && !activeText.role ? { color: readableOn(bg === "none" ? (paper ?? PAPER) : bg, activeText.color) } : {}) })}
            onRole={(r) => setRole(activeText.id, r)}
            ownDrawer={!!drawerRoles}
            onScope={setRoleScope}
            onLinkLook={(patch) => tweak(activeText.id, patch)}
          />
        </FloatBar>
      )}

      {menu && menuItem && (
        <div
          data-board-menu
          role="menu"
          aria-label="보드 메뉴"
          className="fixed z-50 flex w-48 max-h-[calc(100dvh-1rem)] flex-col overflow-y-auto rounded-xl bg-white py-1 text-sm shadow-lg ring-1 ring-subtle"
          style={{ left: Math.min(menu.x, window.innerWidth - 200), top: Math.max(8, Math.min(menu.y, window.innerHeight - (tieMenu ? 556 : 466))) }}
        >
          {tieMenu && (
            <div role="group" aria-label="기울기" className="flex items-center justify-between gap-2 border-b border-subtle px-4 pb-1.5 pt-1">
              기울기
              <span className="flex rounded-lg bg-muted p-0.5">
                {(["with", "solo"] as const).map((to) => (
                  <button
                    key={to}
                    type="button"
                    role="menuitemradio"
                    aria-checked={tieMenu.now === to}
                    title={to === "with" ? "다른 자료와 같은 각도로 기울어요" : "이 자료는 기울이지 않아요"}
                    onClick={() => {
                      void adjust({ tie: { ids: tieMenu.ids, to } }, 0, tieMenu.mark);
                      setMenu(null);
                    }}
                    className={`h-7 rounded-md px-2.5 text-xs ${tieMenu.now === to ? "bg-white font-medium text-primary shadow-sm" : "text-tertiary"}`}
                  >
                    {to === "with" ? "같이" : "따로"}
                  </button>
                ))}
              </span>
            </div>
          )}
          {(menuItem.type === "style" ? STYLE_MENU : menuItem.type === "text" ? TEXT_MENU : menuItem.type === "pick" && menuItem.mask ? [...cutMenu(menuItem, canCut(menuItem)), ...unmood(menuItem), ...MASK_MENU] : menuItem.type === "pick" ? [...(menuItem.mark?.style === "herring" && (menuItem.mark.open || menuItem.h === TILE_H) ? ([[menuItem.mark.open ? "타일로 보기" : "원본으로 보기", "original"]] as [string, MenuAct][]) : []), ...cutMenu(menuItem, canCut(menuItem)), ...unmood(menuItem), ...PICK_MENU] : menuItem.type === "frame" ? FRAME_MENU : menuItem.type === "sticker" && stickerOf(menuItem.name).slots ? [["글 수정", "edit"] as [string, MenuAct], ...(canUnpack(menuItem) ? [["[:parts:] 도형 풀기", "unpack"] as [string, MenuAct]] : []), ...DECOR_MENU] : DECOR_MENU).map(([label, act]) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              onClick={() => {
                runMenu(act, menuItem);
                setMenu(null);
              }}
              className="px-4 py-2 text-left hover:bg-hover focus-visible:bg-muted focus-visible:outline-none"
            >
              <IconText>{label}</IconText>
            </button>
          ))}
        </div>
      )}

      {naming && (
        <BinDialog
          start={naming}
          list={[...new Map(items.flatMap((it) => (it.type === "pick" && !it.hidden && pickOf.get(it.pickId) ? [[it.pickId, { pick: pickOf.get(it.pickId)!, bin: it.bin }] as const] : []))).values()]}
          onName={(ids, bin) => {
            commit(items.map((it) => (it.type === "pick" && ids.includes(it.pickId) ? { ...it, bin: bin || undefined } : it)));
            if (bin && tidyPrefs.by !== "hand") keepPrefs({ ...tidyPrefs, by: "hand" });
          }}
          onUndo={() => undoRef.current()}
          onClose={() => setNaming(null)}
        />
      )}

      {/* 이미지 저장 창이 열린 동안은 기다렸다가, 닫힌 뒤 따로 보여요 (D209) */}
      {backupAsk && !shooting && (
        <div
          role="dialog"
          data-hush
          aria-label="백업 권유"
          className="fixed inset-x-0 bottom-48 z-40 mx-auto flex w-[calc(100%-2rem)] max-w-md flex-col gap-3 rounded-2xl border border-default bg-white p-4 text-sm shadow-lg"
          // 아래 도구 막대·펜 고르기를 가리지 않게 조금 위에 (D41)
        >
          <CloseX onClose={() => setBackupAsk("")} className="absolute right-2 top-2" />
          {backupAsk === "done" ? (
            <p role="status"><Icon name="box" /> 프로젝트 백업 파일을 저장했어요.</p>
          ) : (
            <>
              <p>
                <b className="font-semibold"><Icon name="box" /> 백업해 둘까요?</b>
                <br />
                <span className="text-secondary">
                  {backupAsk === "fail" ? "백업 파일을 만들지 못했어요. 다시 눌러 주세요." : "보드를 처음 꾸몄어요. 이 브라우저에만 저장돼 있어요."}
                </span>
              </p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setBackupAsk("")} className="rounded-lg px-3 py-1.5 text-secondary hover:bg-hover">
                  나중에
                </button>
                <button
                  type="button"
                  onClick={() => void saveBackup()}
                  disabled={backupAsk === "busy"} aria-busy={backupAsk === "busy"}
                  className="tap rounded-lg bg-action px-4 h-8 pointer-coarse:h-9 font-medium text-on-action hover:bg-action-hover"
                >
                  {backupAsk === "busy" ? "만드는 중…" : "프로젝트 백업"}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function AlignIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/** ☑ 정렬·간격 막대 (D45) */
type AlignKind = "left" | "hcenter" | "right" | "top" | "vmiddle" | "bottom";
const ALIGN: [AlignKind, string, string][] = [
  ["left", "왼쪽 맞춤", "M4 3v18M8 7h10M8 15h6"],
  ["hcenter", "가운데 맞춤 (가로)", "M12 3v18M6 7h12M8 15h8"],
  ["right", "오른쪽 맞춤", "M20 3v18M6 7h10M10 15h6"],
  ["top", "위 맞춤", "M3 4h18M7 8v10M15 8v6"],
  ["vmiddle", "가운데 맞춤 (세로)", "M3 12h18M7 6v12M15 8v8"],
  ["bottom", "아래 맞춤", "M3 20h18M7 6v10M15 10v6"],
];

/** 정렬 단추 6개 (여러 개 막대 · 하나 막대가 같이 써요) */
function AlignButtons({ where, onAlign }: { where?: string; onAlign: (k: AlignKind) => void }) {
  return (
    <div className="touch-row flex items-center rounded-lg border border-default p-0.5" role="group" aria-label={where ? `${where} 기준 정렬` : "정렬"}>
      {ALIGN.map(([k, label, d]) => (
        <button
          key={k}
          type="button"
          aria-label={label}
          title={where ? `${label} · ${where} 기준` : label}
          onClick={() => onAlign(k)}
          className={`flex items-center justify-center rounded-md text-secondary hover:bg-hover ${where ? "h-7 w-6" : "h-8 w-8"}`}
        >
          <AlignIcon d={d} />
        </button>
      ))}
    </div>
  );
}

function AlignBar({
  count,
  onPack,
  onStyle,
  onAlign,
  onSpread,
  onTidy,
  onMood,
  onErase,
  onClear,
}: {
  count: number;
  onPack: () => void;
  onStyle: () => void;
  onAlign: (k: AlignKind) => void;
  onSpread: (axis: "x" | "y", gap?: number) => void;
  onTidy: (gap: number) => void;
  onMood: (dir: "col" | "row", n: number, gap: number, radius: number, fresh: boolean) => void;
  onErase: () => void;
  onClear: () => void;
}) {
  const [gap, setGap] = useState("24");
  const g = Math.max(0, Math.min(999, Number(gap) || 0));
  const btn = "flex h-8 w-8 items-center justify-center rounded-md text-secondary hover:bg-hover";
  return (
    <div role="toolbar" aria-label="정렬·간격 막대" className="flex min-w-0 flex-wrap items-center gap-1.5">
      <span className="rounded-full bg-info px-2 py-1 text-xs font-medium text-blue-700"><Icon name="select" /> {count}개</span>
      <AlignButtons onAlign={onAlign} />
      <div className="flex items-center rounded-lg border border-default p-0.5" role="group" aria-label="간격 똑같이">
        <button type="button" aria-label="가로 간격 똑같이" title={count < 3 ? "3개 이상 고르면 간격을 맞출 수 있어요" : "가로 간격 똑같이 (양 끝은 그대로 · Ctrl+Alt+Shift+H)"} disabled={count < 3} onClick={() => onSpread("x")} className={btn}>
          <AlignIcon d="M4 4v16M20 4v16M9 8v8M15 8v8" />
        </button>
        <button type="button" aria-label="세로 간격 똑같이" title={count < 3 ? "3개 이상 고르면 간격을 맞출 수 있어요" : "세로 간격 똑같이 (양 끝은 그대로 · Ctrl+Alt+Shift+V)"} disabled={count < 3} onClick={() => onSpread("y")} className={btn}>
          <AlignIcon d="M4 4h16M4 20h16M8 9h8M8 15h8" />
        </button>
      </div>
      <div className="flex items-center gap-1 rounded-lg border border-default p-0.5 pl-2" role="group" aria-label="간격 숫자">
        <label className="text-xs text-tertiary" htmlFor="align-gap">
          간격
        </label>
        <input
          id="align-gap"
          inputMode="numeric"
          value={gap}
          onChange={(e) => setGap(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
          className="h-7 w-11 rounded-md border border-default px-1.5 text-center text-xs outline-none focus:border-blue-400"
        />
        <button type="button" onClick={() => onSpread("x", g)} className="h-7 rounded-md px-2 text-xs hover:bg-hover" title={`가로로 ${g}칸씩 나란히`}>
          ↔ 가로
        </button>
        <button type="button" onClick={() => onSpread("y", g)} className="h-7 rounded-md px-2 text-xs hover:bg-hover" title={`세로로 ${g}칸씩 나란히`}>
          ↕ 세로
        </button>
        <button type="button" onClick={() => onTidy(g)} className="h-7 whitespace-nowrap rounded-md px-2 text-xs hover:bg-hover" title={`줄을 맞춰 가로 · 세로 모두 ${g}칸씩 (Ctrl+Alt+Shift+T = 24칸)`}>
          ▦ 균등
        </button>
      </div>
      <MoodButton count={count} onMood={onMood} />
      <button type="button" onClick={onStyle} title="고른 자료의 색 · 글꼴 · 대표 이미지를 스타일 가이드로" className="tap flex h-8 pointer-coarse:h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs text-secondary hover:bg-hover">
        <Icon name="palette" /> 스타일 추출
      </button>
      <button type="button" onClick={onPack} title="고른 색 · 글 · 사진을 디자인 시스템 틀 하나로 정리해요 (여백 · 간격 · 순서는 리픽이 맞춰요)" className="tap flex h-8 pointer-coarse:h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs text-secondary hover:bg-hover">
        <Icon name="grid" /> 틀로 정리
      </button>
      <button type="button" onClick={onErase} title="Delete" className="tap h-8 pointer-coarse:h-9 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs font-medium text-secondary hover:bg-hover">
        삭제
      </button>
      <button type="button" onClick={onClear} className="h-8 rounded-lg px-2 text-xs text-tertiary hover:bg-hover">
        선택 해제
      </button>
    </div>
  );
}

/** 🖼 [무드보드] 버튼 + 설정 (방향 · 칸 수 · 간격 · 모서리). 설정을 바꾸면 바로 다시 정리해요 */
/** count가 있으면 고른 것만, 없으면 보드 전체 — 버튼 글자로 범위를 늘 보여 줘요 */
function MoodButton({ count, onMood }: { count?: number; onMood: (dir: "col" | "row", n: number, gap: number, radius: number, fresh: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ dir: "col" as "col" | "row", n: 3, gap: 16, radius: 8 });
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", off);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", off);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);
  const set = (p: Partial<typeof v>) => {
    const next = { ...v, ...p };
    setV(next);
    onMood(next.dir, next.n, next.gap, next.radius, false);
  };
  // 손가락으로 누를 땐 44px (pointer-coarse)
  const seg = (on: boolean) => `h-8 min-w-8 pointer-coarse:h-11 pointer-coarse:min-w-11 rounded-md px-2 text-xs ${on ? "bg-selected text-selected" : "text-secondary hover:bg-hover"}`;
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`무드보드로 정리 · ${count ? `고른 ${count}개만` : "보드의 자료 전체"}`}
        onClick={() => {
          if (!open) onMood(v.dir, v.n, v.gap, v.radius, true);
          setOpen(!open);
        }}
        title={`${count ? "고른 것만" : "아무것도 안 골라서 보드의 자료 전체를"} 빈틈없이 정리해요 · 사진은 칸에 맞게 잘리고 원본은 그대로예요`}
        className="tap flex h-8 pointer-coarse:h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs text-secondary hover:bg-hover"
      >
        <Icon name="image" /> 무드보드
        {count ? <span aria-hidden className="ml-0.5 rounded-full bg-muted px-1.5 text-[10px] font-normal tabular-nums text-tertiary">{count}</span> : null}
      </button>
      {open && (
        <div role="dialog" aria-label="무드보드 설정" className="absolute left-0 top-full z-40 mt-1 w-64 rounded-xl border border-default bg-white p-3 text-xs shadow-lg">
          <div className="mb-1 text-tertiary">방향</div>
          <div role="group" aria-label="방향" className="flex gap-1">
            <button type="button" autoFocus aria-pressed={v.dir === "col"} className={seg(v.dir === "col")} onClick={() => set({ dir: "col" })} title="폭이 같은 기둥에 위에서 아래로">
              ▥ 세로 흐름
            </button>
            <button type="button" aria-pressed={v.dir === "row"} className={seg(v.dir === "row")} onClick={() => set({ dir: "row" })} title="높이가 같은 줄에 왼쪽에서 오른쪽으로">
              ▤ 가로 흐름
            </button>
          </div>
          <div className="mb-1 mt-3 text-tertiary">{v.dir === "col" ? "기둥 수" : "줄 수"}</div>
          <div role="group" aria-label={v.dir === "col" ? "기둥 수" : "줄 수"} className="flex gap-1">
            {[2, 3, 4, 5, 6].map((n) => (
              <button key={n} type="button" aria-pressed={v.n === n} className={seg(v.n === n)} onClick={() => set({ n })}>
                {n}
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-4">
            <div>
              <div className="mb-1 text-tertiary">간격</div>
              <div role="group" aria-label="간격" className="flex gap-1">
                {[8, 16, 24].map((g) => (
                  <button key={g} type="button" aria-pressed={v.gap === g} className={seg(v.gap === g)} onClick={() => set({ gap: g })}>
                    {g}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1 text-tertiary">모서리</div>
              <div role="group" aria-label="모서리" className="flex gap-1">
                {[0, 8, 16].map((r) => (
                  <button key={r} type="button" aria-pressed={v.radius === r} className={seg(v.radius === r)} onClick={() => set({ radius: r })}>
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** 🔒 레이어 자물쇠 (D214): 잠김 = 닫힌 자물쇠, 열림 = 고리가 열린 자물쇠 */
function LockIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d={open ? "M8.5 10.5V7.5a3.5 3.5 0 0 1 6.8-1.2" : "M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"} />
    </svg>
  );
}

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.8" />
      {off && <path d="M4 20L20 4" />}
    </svg>
  );
}

/** ⌗ 이름 붙은 구역 (D42): 점선 네모 + 위에 이름표. 이름표 두 번 누르면 이름 바꾸기 */
function FrameFace({
  item,
  renaming,
  onRename,
  onStartRename,
  onFocus,
  onKeyDown,
}: {
  item: Extract<BoardItem, { type: "frame" }>;
  renaming: boolean;
  onRename: (name: string) => void;
  onStartRename: () => void;
  onFocus: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`구역 ${item.name} (끌면 안에 든 것도 같이 옮겨요, Enter로 이름 바꾸기)`}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      className="h-full w-full cursor-grab rounded-xl border-2 border-dashed border-default bg-white/50 outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <div className={`absolute bottom-full left-0 mb-1 flex items-center ${item.tidy ? "w-max" : "max-w-full"}`} onDoubleClick={onStartRename}>
        {renaming ? (
          <input
            autoFocus
            defaultValue={item.name}
            aria-label="구역 이름"
            maxLength={30}
            onPointerDown={(e) => e.stopPropagation()}
            onBlur={(e) => onRename(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") onRename(item.name);
            }}
            onFocus={(e) => e.target.select()}
            className="h-7 w-44 rounded-md border border-blue-400 bg-white px-2 text-sm outline-none"
          />
        ) : (
          <span className="truncate rounded-md bg-gray-800/80 px-2 py-0.5 text-xs font-medium text-white">⌗ {item.name}</span>
        )}
      </div>
    </div>
  );
}

/** 고칠 수 있는 글 칸 알려 주기: 마우스를 올리면 하늘색 테두리 · 고르면 점선 (D101) */
const WORD_HINT = "[&_[data-word]]:cursor-text [&_g[data-word]:hover>rect]:[stroke:#0ea5e9] [&_rect[data-word]:hover]:[stroke:#0ea5e9]";
const WORD_SHOW = "[&_g[data-word]>rect]:[stroke:#7dd3fc] [&_rect[data-word]]:[stroke:#7dd3fc] [&_g[data-word]>rect]:[stroke-dasharray:4_3] [&_rect[data-word]]:[stroke-dasharray:4_3]";

/** 🏷️ 스티커 · 🎀 테이프 (S25b ②) */
function DecorFace({
  item,
  scale,
  edit,
  active,
  still,
  onFocus,
  onKeyDown,
}: {
  item: Extract<BoardItem, { type: "sticker" | "tape" | "ink" }>;
  scale: number;
  edit: boolean;
  active: boolean;
  still?: number; // 쓰는 중인 글 칸 (D101)
  onFocus: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
}) {
  const toggle = item.type === "sticker" && !!stickerOf(item.name).toggle;
  return (
    <div
      role={toggle ? "checkbox" : "button"}
      aria-checked={toggle ? !!(item.type === "sticker" && item.on) : undefined}
      tabIndex={0}
      aria-label={`${decorLabel(item)} (화살표로 옮기기, Delete로 삭제${toggle ? ", Enter로 체크" : item.type === "sticker" && stickerOf(item.name).slots ? ", Enter로 글 수정" : ""})`}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      className={`h-full w-full outline-none focus-visible:ring-2 focus-visible:ring-focus [&_[data-check]]:cursor-pointer ${edit ? WORD_HINT : ""} ${edit && active ? WORD_SHOW : ""} ${toggle ? "cursor-pointer" : "cursor-grab"}`}
      style={item.type === "tape" ? tapeStyle(item.pattern, item.color, scale, item.h * scale) : undefined}
    >
      {item.type === "sticker" && <StickerArt name={item.name} on={item.on} date={item.date} line={item.line} color={item.color} text={item.text} frame={item.frame} words={item.words} checks={item.checks} still={still} grid={item} />}
      {item.type === "ink" && <InkArt brush={item.brush} color={item.color} size={item.size} dash={item.dash} closed={item.closed} poly={item.poly} fillColor={item.fillColor} noLine={item.noLine} pts={item.pts} vw={item.vw} vh={item.vh} />}
    </div>
  );
}

/** 🎨 보드 배경색 단추 (D84) */
const BY: [TidyBy, string, string][] = [
  ["work", "작업물", "로고, 포스터처럼 일마다 나눠요"],
  ["stage", "종류", "레퍼런스 · 시안 · 최종본으로 나눠요"],
  ["date", "날짜", "담은 날짜로 나눠요. 많으면 주, 달로 묶어요"],
  ["tone", "색감", "따뜻한 색 · 차가운 색 · 흑백으로 나눠요"],
  ["hand", "직접", "내가 붙인 이름으로 나눠요"],
];
/** 직접 나눈 이름과 개수 */
const binsOf = (items: BoardItem[]): [string, number][] => {
  const n = new Map<string, number>();
  for (const it of items) if (it.type === "pick" && it.bin) n.set(it.bin, (n.get(it.bin) ?? 0) + 1);
  return [...n].sort((a, b) => a[0].localeCompare(b[0], "ko", { numeric: true }));
};

/** 디자인 시스템 둘레 여덟 자리 (D371). 가운데 = 디자인 시스템 */
const FLOWS: (SystemFlow | null)[] = ["nw", "n", "ne", "w", null, "e", "sw", "s", "se"];
const FLOW_NAME: Record<SystemFlow, string> = { nw: "왼쪽 위", n: "위", ne: "오른쪽 위", w: "왼쪽", e: "오른쪽", sw: "왼쪽 아래", s: "아래", se: "오른쪽 아래" };
const FLOW_TURN: Record<SystemFlow, number> = { e: 0, se: 45, s: 90, sw: 135, w: 180, nw: 225, n: 270, ne: 315 };
function TidyButton({ busy, picked, all, tree, by, bins, onBy, onName, onOpen, onPick, flow, corner, onFlow }: { flow?: SystemFlow; corner: boolean; onFlow: (flow: SystemFlow, corner: boolean) => void; by: TidyBy; bins: [string, number][]; onBy: (by: TidyBy) => void; onName: () => void; busy: boolean; picked: number; all: number; tree: "treeH" | "treeV"; onOpen: () => void; onPick: (how: TidyStyle, part: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [room, setRoom] = useState(600);
  const [side, setSide] = useState(0); // 버튼에서 옆으로 얼마나 (화면 밖으로 안 나가게)
  const [whole, setWhole] = useState(false); // 골라 놓고도 전체를 정리할래요
  const [trying, setTrying] = useState(false); // 방향을 골라 보는 동안은 방향 칸만 남겨요 (바뀐 보드가 보이게)
  const part = picked > 1 && !whole;
  const go = (how: TidyStyle) => {
    setOpen(false);
    onPick(how, part);
  };
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key !== "Escape" : e.target instanceof Node && rootRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div ref={rootRef} className="relative shrink-0">
      <button type="button" aria-expanded={open} aria-haspopup="menu" disabled={busy} aria-busy={busy} onClick={() => {
          onOpen(); // 안내가 메뉴를 가리지 않게
          setWhole(false);
          setTrying(false);
          // 화면 아래로 안 넘치게: 자리가 좁으면(폰) 화면을 올리고, 그래도 모자라면 메뉴 안에서 내려요
          const left = () => window.innerHeight - (rootRef.current?.getBoundingClientRect().bottom ?? 0) - 18;
          if (!open && left() < 470) window.scrollBy(0, 470 - left());
          setRoom(Math.max(240, left()));
          const at = rootRef.current?.getBoundingClientRect();
          if (at) setSide(Math.max(12, Math.min(picked > 1 ? at.left : at.right - 288, document.documentElement.clientWidth - 288 - 12)) - at.left); // 288 = w-72
          setOpen(!open);
        }} className={`tap flex h-8 pointer-coarse:h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs text-secondary hover:bg-hover ${open ? "bg-muted" : ""}`}>
        <Icon name="tidy" /> {busy ? "정리 중" : "자동 정리"}
      </button>
      {open && (
        <div role="menu" aria-label="정리할 모양" style={{ maxHeight: room, left: side }} className="absolute top-full z-40 mt-1.5 w-72 overflow-y-auto rounded-xl bg-white p-1.5 shadow-lg ring-1 ring-subtle">
          {!trying && (picked > 1 ? (
            <div role="group" aria-label="정리할 자료" className="mb-1 flex rounded-lg bg-muted p-0.5">
              {([[false, `고른 ${picked}개만`], [true, `전체 ${all}개`]] as const).map(([v, label]) => (
                <button key={label} type="button" aria-pressed={whole === v} onClick={() => setWhole(v)} className={`h-8 flex-1 rounded-md text-xs ${whole === v ? "bg-white font-medium text-primary shadow-sm" : "text-tertiary"}`}>
                  {label}
                </button>
              ))}
            </div>
          ) : (
            <p className="px-2.5 pb-1 pt-1.5 text-xs text-tertiary">보드 전체 {all}개<span className="max-sm:hidden"> · 먼저 고르면 고른 것만</span></p>
          ))}
          {flow && !part && (
            <div className="border-t border-subtle px-2.5 pb-2.5 pt-2">
              <p className="pb-1.5 text-[11px] text-tertiary">디자인 시스템에서 자료 놓을 곳</p>
              <div className="flex items-center gap-3">
                <div role="group" aria-label="디자인 시스템에서 자료 놓을 곳" className="grid grid-cols-3 gap-1">
                  {FLOWS.map((k) =>
                    k ? (
                      <button key={k} type="button" aria-pressed={flow === k} aria-label={FLOW_NAME[k]} title={FLOW_NAME[k]} onClick={() => { setTrying(true); onFlow(k, corner); }} className={`grid h-8 w-10 place-items-center rounded-md ring-1 ring-inset outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-11 pointer-coarse:w-11 ${flow === k ? "bg-selected text-selected ring-selected" : "text-secondary ring-subtle hover:bg-hover"}`}>
                        <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ transform: `rotate(${FLOW_TURN[k]}deg)` }}><path d="M3 8h10M9 4l4 4-4 4" /></svg>
                      </button>
                    ) : (
                      <span key="mid" aria-hidden className="grid place-items-center rounded-md bg-muted text-tertiary"><Icon name="palette" /></span>
                    ),
                  )}
                </div>
                <div className="min-w-0 flex-1 text-xs text-secondary">
                  <p className="text-sm font-medium text-primary">{FLOW_NAME[flow]}</p>
                  {flow.length > 1 ? (
                    <div role="group" aria-label="대각선에 놓는 모양" className="mt-1 flex flex-col rounded-lg bg-muted p-0.5">
                      {([[false, "함께 채우기", "옆과 위아래를 같이 써요"], [true, "모서리만", "옆과 위아래는 비워요"]] as const).map(([v, label, hint]) => (
                        <button key={label} type="button" aria-pressed={corner === v} title={hint} onClick={() => { setTrying(true); onFlow(flow, v); }} className={`h-7 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-11 ${corner === v ? "bg-surface font-medium text-primary shadow-sm" : "text-tertiary"}`}>
                          {label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p>다른 쪽은 비워요</p>
                  )}
                </div>
              </div>
            </div>
          )}
          {!trying && (
          <div className="border-t border-subtle px-1 pb-2 pt-2">
            <p className="px-1.5 pb-1 text-[11px] text-tertiary">나누는 기준</p>
            <div role="group" aria-label="나누는 기준" className="flex rounded-lg bg-muted p-0.5">
              {BY.map(([k, label, hint]) => (
                <button key={k} type="button" aria-pressed={by === k} title={hint} onClick={() => onBy(k)} className={`h-7 flex-1 whitespace-nowrap rounded-md text-xs ${by === k ? "bg-white font-medium text-primary shadow-sm" : "text-tertiary"}`}>
                  {label}
                </button>
              ))}
            </div>
            <p className="px-1.5 pt-1.5 text-xs text-tertiary">
              {by !== "hand" ? BY.find(([k]) => k === by)![2] : bins.length ? bins.map(([name, n]) => `${name} ${n}`).join(" · ") : "아직 붙인 이름이 없어요"}
            </p>
            {by === "hand" && (
              <button type="button" onClick={() => { setOpen(false); onName(); }} className="tap mx-1.5 mt-1.5 h-8 pointer-coarse:h-9 rounded-lg border border-default px-2.5 text-xs text-primary hover:bg-hover">
                {picked > 1 ? `고른 ${picked}개에 이름 붙이기` : bins.length ? "사진 선택 · 이름 수정" : "사진 골라 이름 붙이기"}
              </button>
            )}
          </div>
          )}
          {!trying && TIDY.map(([how, label, hint, icon]) => (
            <div key={how}>
              {(how === "grid" || how === "gallery") && <p className="border-t border-subtle px-2.5 pb-0.5 pt-2 text-[11px] text-tertiary">{how === "grid" ? "정리하기" : "보여 주기"}</p>}
              <div className="flex items-center rounded-lg hover:bg-hover">
                <button type="button" role="menuitem" aria-label={`${label} · ${hint}`} onClick={() => go(how === "tree" ? tree : how)} className="flex min-w-0 flex-1 items-center gap-3 px-2.5 py-1.5 text-left">
                  <TidyPeek how={icon} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-primary">{hint}</span>
                    <span className="block text-xs text-tertiary">{label}</span>
                  </span>
                </button>
                {how === "tree" &&
                  (["treeH", "treeV"] as const).map((d) => (
                    <button key={d} type="button" role="menuitem" aria-label={`트리 ${d === "treeH" ? "가로" : "세로"}`} onClick={() => go(d)} className={`mr-1 h-7 rounded-md px-2 text-xs ring-1 ring-inset hover:bg-white ${tree === d ? "bg-white font-medium text-primary ring-control" : "text-tertiary ring-subtle"}`}>
                      {d === "treeH" ? "가로" : "세로"}
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** 🧹 기울기 막대 (D149): 갤러리는 대칭 · 비대칭, 헤링본은 왼쪽 · 오른쪽 + 한 장만 원본으로 */
function TiltBar({ mark, slim, trial, onCancel, one, onTilt, onGap, onWay, onOpen, onClose }: { mark: TidyMark; slim: boolean; trial: boolean; onCancel: () => void; one: { open: boolean } | null; onTilt: (tilt: number, stamp: number) => void; onGap: (gap: number, stamp: number) => void; onWay: (way: TidyMark["way"]) => void; onOpen: (on: boolean) => void; onClose: () => void }) {
  const herring = mark.style === "herring";
  const tilts = canTilt(mark.style);
  const [tab, setTab] = useState<"tilt" | "gap">("tilt"); // 폰은 한 줄이라 하나씩
  const now = tilts ? tab : "gap";
  const pill = (on: boolean) => `h-7 whitespace-nowrap rounded-md text-xs ${slim ? "px-2" : "px-2.5"} ${on ? "bg-white font-medium text-primary shadow-sm" : "text-tertiary"}`;
  const seg = (items: [TidyMark["way"], string, boolean][], label: string) => (
    <div role="group" aria-label={label} className={`flex shrink-0 rounded-lg bg-muted p-0.5`}>
      {items.map(([way, text, on]) => (
        <button key={text} type="button" aria-pressed={on} disabled={!mark.tilt} title={!mark.tilt ? "기울기를 켜면 고를 수 있어요" : undefined} onClick={() => onWay(way)} className={pill(on)}>
          {text}
        </button>
      ))}
    </div>
  );
  const slide = (label: string, max: number, step: number, value: number, unit: string, on: (n: number, stamp: number) => void) => (
    <label className={`flex items-center ${slim ? "min-w-0 flex-1 gap-1.5 whitespace-nowrap" : "gap-2"}`}>
      {!(slim && tilts) && label}
      <input type="range" aria-label={label} min={0} max={max} step={step} value={value} onChange={(e) => on(Number(e.target.value), e.timeStamp)} className={`accent-selected ${slim ? "w-0 min-w-0 flex-1" : "w-28"}`} />
      <span className={`tabular-nums ${unit === "%" ? "w-9" : "w-7"}`}>{value}{unit}</span>
    </label>
  );
  return (
    <div data-dock-panel role="toolbar" aria-label={tilts ? "기울기 · 간격 막대" : "간격 막대"} onPointerDown={(e) => e.stopPropagation()} style={slim ? undefined : { zIndex: 100003 }} className={`flex items-center rounded-xl bg-white text-xs text-secondary ring-1 ring-subtle ${slim ? `w-full flex-wrap gap-1 py-1 pl-1.5 ${trial ? "pr-1.5" : "pr-0.5"}` : "absolute left-1/2 top-2 w-max max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap justify-center gap-x-2 gap-y-1 px-3 py-1.5 shadow-md"}`}>
      {slim && tilts && (
        <div role="group" aria-label="조절할 것" className="flex shrink-0 rounded-lg bg-muted p-0.5">
          {([["tilt", "기울기"], ["gap", "간격"]] as const).map(([k, text]) => (
            <button key={k} type="button" aria-pressed={now === k} onClick={() => setTab(k)} className={pill(now === k)}>
              {text}
            </button>
          ))}
        </div>
      )}
      {tilts && (!slim || now === "tilt") && slide("기울기", 45, 1, mark.tilt, "도", onTilt)}
      {/* 폰은 한 줄: 비대칭은 왼쪽이나 오른쪽이라 버튼 세 개로 (D150) */}
      {!herring && tilts && slim && now === "tilt" && seg([["sym", "대칭", mark.way === "sym"], ["left", "왼쪽", mark.way === "left"], ["right", "오른쪽", mark.way === "right"]], "기울이는 방법")}
      {!herring && tilts && !slim && seg([["sym", "대칭", mark.way === "sym"], ["left", "비대칭", mark.way !== "sym"]], "기울이는 방법")}
      {((herring && (!slim || now === "tilt")) || (tilts && !herring && !slim && mark.way !== "sym")) && seg([["left", "왼쪽", mark.way === "left"], ["right", "오른쪽", mark.way === "right"]], "기울이는 방향")}
      {!slim && tilts && <span className="h-4 w-px bg-gray-200" aria-hidden />}
      {(!slim || now === "gap") && slide("간격", 400, 10, mark.gap ?? 100, "%", onGap)}
      {herring && !slim && (
        <button type="button" disabled={!one} onClick={() => one && onOpen(!one.open)} title={one ? undefined : "사진을 한 장 고르면 펼칠 수 있어요"} className="tap h-8 pointer-coarse:h-9 whitespace-nowrap rounded-lg bg-action px-2.5 font-medium text-on-action">
          {one?.open ? "타일로 보기" : "원본으로 보기"}
        </button>
      )}
      {trial ? (
        // 폰에서 기울기가 있으면 두 줄: 아래 줄 오른쪽에
        <div className={`flex shrink-0 items-center justify-end gap-1.5 ${slim && tilts ? "basis-full" : "ml-1"}`}>
          <button type="button" title="정리하기 전으로 돌아가요" onClick={onCancel} className="h-8 whitespace-nowrap rounded-lg border border-default px-3 text-secondary hover:bg-hover">취소</button>
          <button type="button" title="이 모습으로 두어요" onClick={onClose} className="h-8 whitespace-nowrap rounded-lg bg-blue-600 px-3 font-medium text-white hover:bg-blue-700">적용</button>
        </div>
      ) : (
        <button type="button" aria-label={tilts ? "기울기 막대 닫기" : "간격 막대 닫기"} onClick={onClose} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-tertiary hover:bg-hover hover:text-primary">✕</button>
      )}
    </div>
  );
}

function PaperButton({ value, onPick, dots, onDots }: { value: string; onPick: (c: string) => void; dots: boolean; onDots: (on: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key !== "Escape" : e.target instanceof Element && (rootRef.current?.contains(e.target) || e.target.closest("[data-color-maker]"))) return;
      setOpen(false);
    };
    window.addEventListener("pointerdown", close, true);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close, true);
      window.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div ref={rootRef} className="relative ml-auto shrink-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="tap flex h-8 pointer-coarse:h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs text-secondary hover:bg-hover">
        <span className="h-4 w-4 rounded-sm ring-1 ring-black/15" style={{ background: value }} aria-hidden /> 배경
      </button>
      {open && (
        <div data-dock-panel role="group" aria-label="보드 배경" className="absolute right-0 top-full z-40 mt-1.5 flex w-64 flex-wrap items-center gap-1.5 rounded-xl bg-white p-2.5 shadow-lg ring-1 ring-subtle">
          <NoteColors size="h-6 w-6" base={PAPERS} value={value} what={(n) => `배경색 ${n}`} onPick={onPick} />
          {/* 배경 도트 (D87) */}
          <button
            type="button"
            role="switch"
            aria-checked={dots}
            onClick={() => onDots(!dots)}
            className="mt-1 flex w-full items-center justify-between rounded-lg border-t border-subtle px-1 pt-2 text-xs text-secondary"
          >
            배경 도트
            <span className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${dots ? "bg-blue-600" : "bg-gray-300"}`} aria-hidden>
              <span className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${dots ? "translate-x-4" : ""}`} />
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

// 꾸미기 패널(손잡이 포함)로 옮겨 가도 글쓰기 · 고른 것이 풀리지 않아요 (2026-12-25 "패널 조작 중 의도하지 않은 입력 X")
const inTextBar = (el: EventTarget | null) => el instanceof Element && !!el.closest("[data-text-bar], [data-color-maker], [data-side-panel]");

/** ✍️ 고른 글 바로 위(자리가 없으면 아래)에 막대를 띄워요 (D77) */
function FloatBar({
  boxRef,
  at,
  onLeave,
  children,
}: {
  boxRef: React.RefObject<HTMLDivElement | null>;
  at: { x: number; y: number; w: number; h: number }; // 보드 창 안 자리 (px)
  onLeave: (to: Element | null) => void; // 막대에서 나갔어요
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const box = boxRef.current;
    if (!el || !box) return;
    const W = el.offsetWidth;
    const H = el.offsetHeight;
    const above = at.y - 44 - H; // 돌리기 손잡이 · ⋮ 위로
    const below = at.y + at.h + 16;
    const y = above >= 6 ? above : below + H < box.clientHeight - 84 ? below : 6; // 아래 도구 막대는 안 가리게
    const x = Math.min(Math.max(at.x + at.w / 2 - W / 2, 6), box.clientWidth - W - 6);
    el.style.left = `${box.offsetLeft + Math.max(x, 0)}px`;
    el.style.top = `${box.offsetTop + Math.min(Math.max(y, 6), Math.max(box.clientHeight - 84 - H, 6))}px`;
  });
  return (
    <div
      ref={ref}
      data-text-bar
      className="absolute z-40 w-max max-w-[calc(100%-12px)]"
      onMouseDown={(e) => {
        // 단추를 눌러도 쓰던 글에서 안 나가요 (숫자 칸 · 고르기 칸만 빼고)
        if (!(e.target as Element).closest("input, select")) e.preventDefault();
      }}
      onBlur={(e) => {
        if (inTextBar(e.relatedTarget) || e.relatedTarget instanceof HTMLTextAreaElement) return;
        onLeave(e.relatedTarget);
      }}
    >
      {children}
    </div>
  );
}

const TURN_CORNERS = ["-left-7 -top-7", "-right-7 -top-7", "-left-7 -bottom-7", "-right-7 -bottom-7"];
/** ▫ 크기 손잡이 8개 (모서리 넷 · 변 가운데 넷): [가로, 세로] = -1 왼쪽 · 위, 0 가운데, 1 오른쪽 · 아래 */
const SIZE_GRIPS = [[-1, -1], [1, -1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [1, 1]] as const;
/** 끄는 방향의 양쪽 화살표. 돌린 칸은 돌린 만큼 화살표도 돌아요 */
const sizeCursor = (sx: number, sy: number, rotate: number) =>
  ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"][Math.round(((((Math.atan2(sy, sx) * 180) / Math.PI + rotate) % 180) + 180) / 45) % 4];
/** ↻ 마우스 모양 */
const TURN_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#fff" stroke-width="5"><path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M17.5 3v4.4h-4.4"/></g><g stroke="#171717" stroke-width="2"><path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M17.5 3v4.4h-4.4"/></g></svg>',
)}") 12 12, grab`;

/** 보드 위 한 칸의 틀: 자리 · 돌리기 · 손잡이 · [⋮] (픽과 글이 같이 써요) */
function ItemFrame({
  item,
  scale,
  active,
  picked,
  grip,
  locked,
  bare,
  faded,
  upright,
  label,
  children,
  onPointerDown,
  onSizeDown,
  onTurnDown,
  onRoundDown,
  onLinkDown,
  onLinkMove,
  onLinkUp,
  onMove,
  onUp,
  onRemove,
  onMenu,
}: {
  item: BoardItem;
  scale: number;
  active: boolean;
  picked?: boolean;
  grip?: "size" | "turn"; // 끄는 중: 크기 · 각도 숫자를 보여 줘요
  locked: boolean; // 🔒 평소: 손잡이 없이 보기만 (D74). 누르기 · 끌기는 보드 창이 받아요
  bare: boolean; // ◇ 마스크 안의 사진을 옮기는 중: 손잡이가 끌기를 막지 않게 (D161)
  faded: boolean; // 🧽 지우는 중
  upright: boolean; // 글 쓰는 중엔 뒤집지 않아요 (D79)
  label: string;
  children: React.ReactNode;
  onPointerDown: (e: React.PointerEvent) => void;
  onSizeDown: (e: React.PointerEvent, sx: number, sy: number) => void;
  onTurnDown: (e: React.PointerEvent) => void;
  onRoundDown?: (e: React.PointerEvent, corner: number) => void; // ◜ 네모 둥글기 손잡이 (corner: 왼위 · 오위 · 오아래 · 왼아래)
  onLinkDown?: (e: React.PointerEvent) => void;
  onLinkMove: (e: React.PointerEvent) => void;
  onLinkUp: (e: React.PointerEvent) => void;
  onMove: (e: React.PointerEvent) => void;
  onUp: (e: React.SyntheticEvent) => void;
  onRemove?: () => void; // 자료 · 도형: 오른쪽 위 × (D163)
  onMenu: (x: number, y: number) => void;
}) {
  const show = active ? "opacity-100" : "opacity-0 [@media(hover:hover)]:group-hover/bp:opacity-100";
  // 안 보일 땐 눌리지도 않게 (폰에서 작은 그림 귀퉁이를 가려서 끌기가 안 됐어요)
  const hit = active ? "pointer-events-auto" : "pointer-events-none [@media(hover:hover)]:group-hover/bp:pointer-events-auto";
  const [W, H] = [item.w * scale, item.h * scale];
  const turned = (item.rotate * Math.PI) / 180;
  const low = (Math.abs(W * Math.sin(turned)) + Math.abs(H * Math.cos(turned))) / 2; // 가운데에서 맨 아래까지
  const straight = item.type === "shape" && isLine(item.kind); // 선은 양 끝만
  // 🖱 작은 자료는 [⋮]가 안쪽을 덮어서 글 고치기 · 끌기를 가로막아요 → 고른 뒤에만 왼쪽 바깥에 (2026-12-29, 사파리 검사에서 찾음)
  const tiny = item.type !== "text" && (W < 100 || H < 64);
  const quiet = grip ? "opacity-0" : ""; // 끄는 동안 다른 손잡이는 숨겨요
  // 📱 보드 맨 위 가까이에서는 위로 띄운 ×가 [레이어] · 확대 막대 밑에 깔려요 → 오른쪽 옆으로 (2026-12-28). 오른쪽 자리도 없으면(오른쪽 위 구석) 아래 ↻ 왼쪽으로 (2026-12-31)
  const xRef = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const b = xRef.current;
    const board = b?.closest('[role="region"]');
    if (!b || !board || !matchMedia("(pointer: coarse)").matches) return;
    b.removeAttribute("data-side");
    b.removeAttribute("data-low");
    const at = b.getBoundingClientRect();
    const v = board.getBoundingClientRect();
    if (at.top < v.top + 60) b.setAttribute(at.right + 64 < v.right ? "data-side" : "data-low", "");
  });
  // 평소엔 펜 선 · 도형 · 테이프 · 구역을 뚫고 아래 자료가 눌려요. 편집 중 도형은 테두리만 (ShapeArt)
  const through = item.type === "shape" || (locked && (item.type === "ink" || item.type === "tape" || item.type === "frame" || (item.type === "sticker" && isStamp(item.name))));
  const spot = { left: item.x * scale, top: item.y * scale, width: W, height: H, transform: item.rotate ? `rotate(${item.rotate}deg)` : undefined };
  const tools = active && !locked && !bare && !item.locked && !item.hidden;
  return (
    <>
    <div
      data-board-item={item.id}
      data-board-type={item.type}
      className={`group/bp absolute touch-none select-none ${through ? "pointer-events-none" : ""} ${faded ? "opacity-25" : ""}`}
      style={{
        ...spot,
        mixBlendMode: item.blend, // 🎚 블렌드 모드 (2026-12-25) — 바깥 칸에 걸어야 아래 것과 섞여요
        // ⌗ 구역은 늘 다른 것 뒤에 (D42)
        zIndex: item.type === "frame" ? item.z - 100000 : item.z,
      }}
      onPointerDown={locked ? undefined : onPointerDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
      onContextMenu={(e) => {
        if (locked) return;
        if ((e.target as HTMLElement).closest("textarea")) return; // 글 쓰는 중엔 브라우저 메뉴 (붙여넣기 등)
        e.preventDefault();
        onMenu(e.clientX, e.clientY);
      }}
    >
      {/* ✨ 배경 흐림: 뒤에 있는 것을 흐리게 (면이 반투명일 때 보여요) — 투명도 · 효과 칸 안에 넣으면 뒤가 안 보여서 바깥에 */}
      {!!backBlur(item.fx) && <span aria-hidden className="pointer-events-none absolute inset-0" style={{ backdropFilter: `blur(${backBlur(item.fx) * scale}px)`, WebkitBackdropFilter: `blur(${backBlur(item.fx) * scale}px)`, borderRadius: fxRound(item, scale) }} />}
      <div
        className="relative h-full w-full"
        style={
          {
            opacity: item.opacity === undefined ? undefined : item.opacity / 100,
            filter: fxFilter(item.fx, scale, item.type === "shape"), // ✨ 바깥쪽 그림자 · 레이어 흐림 (2026-12-25)
            transform: !upright && (item.flipX || item.flipY) ? `scale(${item.flipX ? -1 : 1}, ${item.flipY ? -1 : 1})` : undefined,
            "--r": item.radius === undefined ? undefined : `${item.radius * scale}px`,
          } as React.CSSProperties
        }
      >
        {children}
        {/* ✨ 노이즈 (도형은 ShapeArt에서 모양 그대로) */}
        {item.fx?.noise && item.type !== "shape" && (
          <span aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: noiseUrl(item.fx.noise), backgroundSize: `${240 * scale}px`, opacity: item.fx.noise.amount / 100, mixBlendMode: "overlay", borderRadius: fxRound(item, scale) }} />
        )}
        {/* ✨ 안쪽 그림자 (도형은 ShapeArt에서 모양 그대로) */}
        {item.fx?.inner && item.type !== "shape" && (
          <span aria-hidden className="pointer-events-none absolute inset-0" style={{ boxShadow: `inset ${item.fx.inner.x * scale}px ${item.fx.inner.y * scale}px ${item.fx.inner.blur * scale}px ${item.fx.inner.spread * scale}px ${shadowRgba(item.fx.inner)}`, borderRadius: fxRound(item, scale) }} />
        )}
      </div>
      {/* ▭ 고른 칸: 네모 테두리. 올려만 두면 얇은 선 (피그마처럼, 2026-12-27) */}
      {tools ? null : active || picked ? (
        <span className="pointer-events-none absolute inset-0 ring-2 ring-selected" aria-hidden />
      ) : (
        !locked && <span className="pointer-events-none absolute inset-0 opacity-0 ring-1 ring-selected [@media(hover:hover)]:group-hover/bp:opacity-100" aria-hidden />
      )}
      {/* 🔗 객체 링크: 왼쪽 위 표시를 누르면 새 탭으로 */}
      {item.href && !item.hidden && (
        <a
          href={item.href}
          {...linkTarget(item.href)}
          aria-label={projectOf(item.href) ? "프로젝트로 이동" : `링크 열기 (새 탭) · ${item.href}`}
          title={projectOf(item.href) ? "프로젝트로 이동" : `${item.href} 새 탭으로 열기`}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute -left-3 -top-3 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-white text-secondary shadow ring-1 ring-subtle hover:text-blue-700 pointer-coarse:h-11 pointer-coarse:w-11"
        >
          <Icon name="link" />
        </a>
      )}

      {/* 🔒 잠근 칸 (D214): 손잡이 대신 자물쇠 표시 (편집 중에만) */}
      {!locked && item.locked && (
        <span title="잠긴 칸" className="pointer-events-none absolute -right-2.5 -top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-inverse text-xs text-white shadow ring-2 ring-white">
          <Icon name="lock" />
        </span>
      )}
      {!locked && !bare && !item.locked && (
        <>
      {/* [⋮] 메뉴 */}
      <button
        type="button"
        aria-label={`${label} 메뉴`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onMenu(r.left, r.bottom + 4);
        }}
        className={`absolute ${item.type === "text" && (!item.bg || item.w * scale < 140 || item.h * scale < 64) ? "-right-2 -top-9 pointer-coarse:right-10 pointer-coarse:-top-16" : onRemove ? "right-3 top-3" : "right-1 top-1"} ${tiny ? `[@media(pointer:fine)]:-left-10 [@media(pointer:fine)]:right-auto [@media(pointer:fine)]:top-0 ${active ? "" : "[@media(pointer:fine)]:hidden"}` : ""} flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-sm shadow ring-1 ring-subtle focus-visible:opacity-100 ${show} ${hit}`}
      >
        ⋮
      </button>
        </>
      )}
    </div>
    {/* 손잡이는 모든 자료 위에 따로 그려요 (옆 자료 뒤로 숨지 않게, 2026-12-27) */}
    {tools && (
      <div data-board-grips={item.id} className="pointer-events-none absolute touch-none select-none" style={{ ...spot, zIndex: 99999 }} onLostPointerCapture={onUp}>
        <span className="absolute inset-0 ring-2 ring-selected" aria-hidden />
      {grip && (
        <span
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 z-20 whitespace-nowrap rounded-md bg-selected-strong px-2 py-0.5 text-xs font-medium tabular-nums text-white"
          style={{ transformOrigin: "0 0", transform: `rotate(${-item.rotate}deg) translate(-50%, ${low + 12}px)` }}
        >
          {grip === "turn" ? `${item.rotate}°` : `${Math.round(item.w)} × ${Math.round(item.h)}`}
        </span>
      )}
      {/* ↻ 네 귀퉁이 바깥을 끌어도 돌아요 (D88). 고른 것만 · 안 보이고 마우스 모양만 바뀌어요 */}
      {active &&
        item.type !== "frame" &&
        TURN_CORNERS.map((at) => (
          <span
            key={at}
            role="presentation"
            data-turn
            onPointerDown={onTurnDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            className={`pointer-events-auto absolute h-7 w-7 pointer-coarse:hidden ${at}`}
            style={{ cursor: TURN_CURSOR }}
          />
        ))}
      {/* 고른 것만: × 빼기 · ↻ 돌리기 · 잇기 · 크기 (피그마 · 일러스트처럼, 2026-12-27) */}
      {active && onRemove && (
        <button
          type="button"
          ref={xRef}
          aria-label={`${label} ${item.type === "pick" ? "보드에서 빼기" : "삭제"}`}
          title={item.type === "pick" ? "보드에서 빼기 (Delete) · 자료는 자료 탭에 남아요" : "삭제 (Delete)"}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={onRemove}
          className={`group/x pointer-events-auto absolute -right-10 top-0 grid h-6 w-6 place-items-center rounded-full pointer-coarse:-right-2 pointer-coarse:-top-18 pointer-coarse:h-11 pointer-coarse:w-11 data-side:pointer-coarse:-right-18 data-side:pointer-coarse:top-1/2 data-side:pointer-coarse:-translate-y-1/2 data-low:pointer-coarse:-bottom-18 data-low:pointer-coarse:left-[calc(50%-4.75rem)] data-low:pointer-coarse:right-auto data-low:pointer-coarse:top-auto ${quiet}`}
        >
          <span className="grid h-6 w-6 place-items-center rounded-full bg-action text-on-action shadow ring-2 ring-white group-hover/x:bg-inverse">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </span>
        </button>
      )}
      {/* ↻ 돌리기 (⌗ 구역은 안 돌려요). PC는 위, 손가락은 아래 (위는 × · ⋮ 자리) */}
      {active && item.type !== "frame" && (
        <>
          <span aria-hidden className={`pointer-events-none absolute -top-5 left-1/2 h-5 w-px -translate-x-1/2 bg-selected-strong pointer-coarse:-bottom-9 pointer-coarse:top-auto pointer-coarse:h-9 ${quiet}`} />
          <span
            role="presentation"
            title="돌리기 (Shift: 15°씩)"
            onPointerDown={onTurnDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            style={{ cursor: TURN_CURSOR }}
            className={`pointer-events-auto absolute -top-11 left-1/2 grid h-6 w-6 -translate-x-1/2 place-items-center pointer-coarse:-bottom-18 pointer-coarse:top-auto pointer-coarse:h-11 pointer-coarse:w-11 ${quiet}`}
          >
            <span className="grid h-6 w-6 place-items-center rounded-full bg-white text-selected shadow ring-1 ring-selected">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M19 12a7 7 0 1 1-2.1-5" />
                <path d="M17.5 3v4.4h-4.4" />
              </svg>
            </span>
          </span>
        </>
      )}
      {/* 🔗 끌어서 다른 칸에 이어요 (D43) */}
      {active && onLinkDown && (
        <span
          role="presentation"
          title="끌어서 다른 레퍼런스에 잇기"
          onPointerDown={onLinkDown}
          onPointerMove={onLinkMove}
          onPointerUp={onLinkUp}
          onPointerCancel={onLinkUp}
          style={{ top: Math.max(H / 2, 44) }}
          className={`pointer-events-auto absolute -right-10 grid h-6 w-6 -translate-y-1/2 cursor-crosshair place-items-center pointer-coarse:-right-18 pointer-coarse:h-11 pointer-coarse:w-11 ${quiet}`}
        >
          <span className="grid h-6 w-6 place-items-center rounded-full bg-white text-selected shadow ring-1 ring-selected">
            <RepickIcon name="connect" className="h-4 w-4" />
          </span>
        </span>
      )}
      {/* ◜ 둥글기 손잡이 (피그마처럼): 네모를 고르면 네 모서리 안쪽에 작은 동그라미. 안쪽으로 끌면 둥글게 · Alt = 한 모서리만.
          너무 작은 네모는 크기 손잡이와 겹쳐서 숨겨요 */}
      {active && onRoundDown && item.type === "shape" && Math.min(item.w, item.h) * scale >= 40 && (
        <RoundHandles item={item} scale={scale} onDown={onRoundDown} onMove={onMove} onUp={onUp} />
      )}
      {/* ▫ 크기 손잡이: 모서리는 대각선, 변은 한쪽 방향. 작은 칸은 변 가운데를 숨겨요 */}
      {active &&
        SIZE_GRIPS.map(([sx, sy]) => {
          if (straight ? sy !== 0 : Math.min(W, H) < 28 && (sx < 1 || sy < 1)) return null;
          const side = sx && sy ? 999 : straight ? 999 : sx ? H : W; // 변의 길이
          if (side < 56) return null;
          return (
            <span
              key={`${sx}${sy}`}
              role="presentation"
              data-size={`${sx},${sy}`}
              title={item.type === "text" ? "상자 크기" : `크기 (Alt: 가운데 기준${isFree(item) && sx && sy ? " · Shift: 비율 그대로" : ""})`}
              onPointerDown={(e) => onSizeDown(e, sx, sy)}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              style={{ left: `${(sx + 1) * 50}%`, top: `${(sy + 1) * 50}%`, cursor: sizeCursor(sx, sy, item.rotate), "--sx": sx, "--sy": sy } as React.CSSProperties}
              className={`size-grip pointer-events-auto absolute grid h-5 w-5 place-items-center pointer-coarse:h-11 pointer-coarse:w-11 ${side < 120 ? "pointer-coarse:hidden" : ""} ${grip === "turn" ? "opacity-0" : ""}`}
            >
              <span className="h-2.5 w-2.5 rounded-[2px] bg-white shadow-sm ring-[1.5px] ring-selected pointer-coarse:h-3.5 pointer-coarse:w-3.5" />
            </span>
          );
        })}
      </div>
    )}
    </>
  );
}

/** ◜ 네모 둥글기 손잡이 네 개 — 모서리에서 둥글기만큼(적어도 10px) 안쪽. 끄는 동안 숫자를 보여 줘요 */
function RoundHandles({
  item,
  scale,
  onDown,
  onMove,
  onUp,
}: {
  item: ShapeItem;
  scale: number;
  onDown: (e: React.PointerEvent, corner: number) => void;
  onMove: (e: React.PointerEvent) => void;
  onUp: (e: React.SyntheticEvent) => void;
}) {
  const [held, setHeld] = useState<number | null>(null);
  const r0 = radiusOfShape(item);
  const four = item.corners ?? [r0, r0, r0, r0];
  const half = (Math.min(item.w, item.h) * scale) / 2;
  // 보이는 자리(왼위 · 오위 · 오아래 · 왼아래) → 저장된 모서리 번호 (뒤집은 도형은 바뀌어요)
  const real = (v: number) => {
    let c = v;
    if (item.flipX) c = [1, 0, 3, 2][c];
    if (item.flipY) c = [3, 2, 1, 0][c];
    return c;
  };
  return (
    <>
      {[0, 1, 2, 3].map((v) => {
        const c = real(v);
        const off = Math.min(half - 4, Math.max(10, four[c] * scale * 0.7));
        const left = v === 0 || v === 3;
        const top = v === 0 || v === 1;
        return (
          <span
            key={v}
            role="presentation"
            title={`모서리 둥글기 ${four[c]} · 안쪽으로 끌면 둥글게 · Alt = 이 모서리만`}
            onPointerDown={(e) => {
              setHeld(v);
              onDown(e, c);
            }}
            onPointerMove={onMove}
            onPointerUp={(e) => {
              setHeld(null);
              onUp(e);
            }}
            onPointerCancel={(e) => {
              setHeld(null);
              onUp(e);
            }}
            style={{ [left ? "left" : "right"]: off, [top ? "top" : "bottom"]: off }}
            className={`pointer-events-auto absolute flex h-11 w-11 cursor-default items-center justify-center [@media(hover:hover)]:h-4 [@media(hover:hover)]:w-4 ${left ? "-ml-[22px] [@media(hover:hover)]:-ml-2" : "-mr-[22px] [@media(hover:hover)]:-mr-2"} ${top ? "-mt-[22px] [@media(hover:hover)]:-mt-2" : "-mb-[22px] [@media(hover:hover)]:-mb-2"}`}
          >
            <span className="block h-2 w-2 rounded-full border-[1.5px] border-blue-600 bg-white shadow-sm" />
            {held === v && (
              <span className="pointer-events-none absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap rounded bg-blue-600 px-1.5 py-0.5 text-[11px] font-medium leading-none text-white">
                둥글기 {four[c]}
              </span>
            )}
          </span>
        );
      })}
    </>
  );
}

const FacesIcon = () => (
  <svg viewBox="0 0 24 24" className="mr-0.5 inline h-4 w-4 align-[-3px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
    <path d="M10 10h5v5h-5z" fill="currentColor" stroke="none" />
    <path d="M4 4h11v11H4zM10 10h10v10H10z" />
  </svg>
);
const MaskIcon = () => (
  <svg viewBox="0 0 24 24" className="inline h-4 w-4 align-[-3px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="14.5" cy="14.5" r="6" />
    <path d="M15 4.5H6A1.5 1.5 0 0 0 4.5 6v9" strokeDasharray="2.5 3" />
  </svg>
);

/** ◇ 마스크 안의 사진 막대 (D161): 크기 · 가운데로 · 끝 */
function PhotoBar({ mask, onChange, onEnd }: { mask: PickMask; onChange: (m: PickMask, done: boolean) => void; onEnd: () => void }) {
  const btn = "flex h-8 w-8 items-center justify-center rounded-lg";
  return (
    <>
      <label title="사진 크기 · 흐린 사진의 모서리를 끌어도 돼요 (Alt: 가운데 기준)" className="flex h-8 items-center gap-2 rounded-lg bg-muted px-2.5 text-xs text-tertiary">
        <Icon name="image" />
        <input
          type="range"
          aria-label="사진 크기"
          min={ZOOM.min * 100}
          max={ZOOM.max * 100}
          value={Math.round(mask.k * 100)}
          onChange={(e) => onChange({ ...mask, k: Number(e.target.value) / 100 }, false)}
          onPointerUp={() => onChange(mask, true)}
          onKeyUp={() => onChange(mask, true)}
          className="w-28 accent-selected"
        />
        <span className="w-9 text-right tabular-nums text-primary">{Math.round(mask.k * 100)}%</span>
      </label>
      <button type="button" onClick={() => onChange({ ...mask, dx: 0, dy: 0, k: 1 }, true)} aria-label="꽉 채우기" title="꽉 채우기 · 사진을 틀 가운데에 빈틈없이 맞춰요" className={`${btn} border border-default text-secondary hover:bg-hover`}>
        <Icon name="fill" />
      </button>
      <button type="button" onClick={onEnd} aria-label="완료" title="완료 (Enter)" className={`${btn} bg-action text-on-action hover:bg-action-hover`}>
        <Icon name="check" />
      </button>
    </>
  );
}

type Masked = { item: PickItem; scale: number; mask: PickMask; moving: boolean; onPhoto: (m: PickMask, done: boolean) => void };
/** ◇ 도형 모양대로 잘라 보이는 사진 (D161). 잘리는 자리 = 선의 가운데 */
function MaskFace({ item, scale, mask, moving, onPhoto, children }: Masked & { children: React.ReactNode }) {
  const from = useRef<{ x: number; y: number; mask: PickMask } | null>(null);
  const { w, h } = item;
  const s = mask.shape;
  const size = photoSize(mask, w, h);
  const spotBox = { l: w / 2 + mask.dx * w - size.w / 2, t: h / 2 + mask.dy * h - size.h / 2, w: size.w, h: size.h };
  /** 끈 만큼 (Shift: 가로나 세로 한 방향으로만 — 피그마처럼) */
  const slide = (e: React.PointerEvent, d: { x: number; y: number }): [number, number] => {
    let [x, y] = [(e.clientX - d.x) / scale, (e.clientY - d.y) / scale];
    if (e.shiftKey) {
      if (Math.abs(x) > Math.abs(y)) y = 0;
      else x = 0;
    }
    return [x, y];
  };
  const clip = shapePath({ ...s, radius: (s.radius ?? (s.kind === "rect" ? 6 : 0)) * scale, corners: s.corners && (s.corners.map((c) => c * scale) as typeof s.corners) }, w * scale, h * scale, (s.size / 2) * scale);
  const spot: React.CSSProperties = {
    left: (w / 2 + mask.dx * w - size.w / 2) * scale,
    top: (h / 2 + mask.dy * h - size.h / 2) * scale,
    width: size.w * scale,
    height: size.h * scale,
    transform: `rotate(${mask.rotate ?? 0}deg) scale(${mask.flipX ? -1 : 1}, ${mask.flipY ? -1 : 1})`,
  };
  return (
    <>
      {moving && (
        <span data-no-shot className="pointer-events-none absolute opacity-30 ring-1 ring-blue-600" style={spot} aria-hidden>
          {children}
        </span>
      )}
      <span className="absolute inset-0" aria-hidden>
        <ShapeArt {...s} noLine w={w} h={h} />
      </span>
      <span className="absolute inset-0" style={{ clipPath: `path(${s.kind === "free" ? "evenodd, " : ""}"${clip}")` }}>
        <span className="absolute" style={{ ...spot, opacity: mask.opacity === undefined ? undefined : mask.opacity / 100 }}>
          {children}
        </span>
      </span>
      <span className="pointer-events-none absolute inset-0" aria-hidden>
        <ShapeArt {...s} fill={undefined} fillColor={undefined} w={w} h={h} />
      </span>
      {moving && (
        <span
          data-no-shot
          data-photo-pad
          className="absolute cursor-move touch-none"
          style={{ inset: -24 }}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            from.current = { x: e.clientX, y: e.clientY, mask };
          }}
          onPointerMove={(e) => {
            const d = from.current;
            if (d) onPhoto(movePhoto(item, d.mask, ...slide(e, d)), false);
          }}
          onPointerUp={(e) => {
            const d = from.current;
            from.current = null;
            if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 1) onPhoto(movePhoto(item, d.mask, ...slide(e, d)), true);
          }}
          onPointerCancel={() => {
            from.current = null;
            onPhoto(item.mask!, false);
          }}
        />
      )}
      {moving &&
        ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as [number, number][]).map(([cx, cy]) => (
          <PhotoCorner key={`${cx}${cy}`} item={item} mask={mask} scale={scale} corner={[cx, cy]} left={(spotBox.l + ((cx + 1) / 2) * spotBox.w) * scale} top={(spotBox.t + ((cy + 1) / 2) * spotBox.h) * scale} onPhoto={onPhoto} />
        ))}
    </>
  );
}

/** 흐린 원본의 모서리 손잡이: 끌면 비율 그대로 커지고 작아져요 (Alt: 가운데 기준) */
function PhotoCorner({ item, mask, scale, corner, left, top, onPhoto }: { item: PickItem; mask: PickMask; scale: number; corner: [number, number]; left: number; top: number; onPhoto: (m: PickMask, done: boolean) => void }) {
  const from = useRef<{ x: number; y: number; mask: PickMask } | null>(null);
  const at = (e: React.PointerEvent, d: { x: number; y: number; mask: PickMask }) => scalePhoto(item, d.mask, corner, (e.clientX - d.x) / scale, (e.clientY - d.y) / scale, e.altKey);
  return (
    <span
      data-no-shot
      title="끌어서 크기 바꾸기 · 비율은 그대로 (Alt: 가운데 기준)"
      className={`absolute z-10 flex h-6 w-6 touch-none items-center justify-center pointer-coarse:h-11 pointer-coarse:w-11 ${corner[0] === corner[1] ? "cursor-nwse-resize" : "cursor-nesw-resize"}`}
      style={{ left, top, transform: "translate(-50%, -50%)" }}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        from.current = { x: e.clientX, y: e.clientY, mask };
      }}
      onPointerMove={(e) => {
        const d = from.current;
        if (d) onPhoto(at(e, d), false);
      }}
      onPointerUp={(e) => {
        const d = from.current;
        from.current = null;
        if (d) onPhoto(at(e, d), true);
      }}
      onPointerCancel={() => {
        from.current = null;
        onPhoto(item.mask!, false);
      }}
    >
      <span className="h-3.5 w-3.5 rounded-sm border-2 border-blue-600 bg-white shadow" />
    </span>
  );
}

function PickFace({
  masked,
  pick,
  mood,
  cut,
  crop,
  onOpen,
  onFocus,
  onKeyDown,
}: {
  masked?: Masked;
  crop?: { c: PickCrop; ratio: number; aspect: number }; // ✂️ 자른 사진: 원본은 그대로, 보이는 범위만
  pick: Pick;
  mood?: Mood; // 🎨 다시 칠해 보일 색. 원본은 그대로
  cut?: PickCut; // ✂️ 배경을 지운 모양. 원본은 그대로
  onOpen: () => void;
  onFocus: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
}) {
  const painted = useMood(isDoc(pick) ? null : pick.thumb, mood) ?? pick.thumb;
  const clear = useCut(isDoc(pick) ? null : (pick.image ?? pick.thumb), cut, mood); // null = 지우는 중: 원래 배경이 번쩍이지 않게 비워 둬요
  const src = useObjectUrl(clear === undefined ? painted : clear);
  const label = pickLabel(pick);
  const face = isDoc(pick) ? (
    <DocPreview pick={pick} />
  ) : clear === null ? (
    <span aria-hidden className="block h-full w-full" />
  ) : src ? (
    crop ? (
      <span className="relative block h-full w-full overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob */}
        <img src={src} alt="" draggable={false} className="absolute max-w-none" style={cropStyle(crop.c, crop.ratio, crop.aspect)} />
      </span>
    ) : (
      // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
      <img src={src} alt="" draggable={false} className="block h-full w-full object-cover" />
    )
  ) : (
    <span className="flex h-full w-full flex-col items-center justify-center gap-1 bg-white p-2 text-center">
      <span className="text-2xl font-semibold text-faint">{pick.siteName.slice(0, 1).toUpperCase()}</span>
      <span className="line-clamp-2 text-[11px] text-tertiary">{label}</span>
    </span>
  );
  const inner = masked ? <MaskFace {...masked}>{face}</MaskFace> : face;
  const common = {
    draggable: false,
    onClick: (e: React.MouseEvent) => {
      e.preventDefault();
      onOpen();
    },
    onFocus,
    onKeyDown,
    className: masked
      ? "relative block h-full w-full outline-none focus-visible:ring-2 focus-visible:ring-focus"
      : `block h-full w-full overflow-hidden rounded-[var(--r,0.375rem)] ${cut ? "" : "bg-muted shadow-md"} outline-none focus-visible:ring-2 focus-visible:ring-focus`,
  };
  return pick.kind !== "link" ? (
    <button type="button" aria-label={pick.kind === "file" ? `${pick.fileName} 열기 (화살표로 옮기기)` : `캡처 크게 보기: ${label} (화살표로 옮기기)`} {...common}>
      {inner}
    </button>
  ) : (
    <a href={pick.url} target="_blank" rel="noopener noreferrer" aria-label={`${label} — 새 탭으로 열기 (화살표로 옮기기)`} {...common}>
      {inner}
    </a>
  );
}

/** ✍️ 포스트잇 · 글상자 (S25b ①) · 줄마다 체크박스 · 일반/줄 메모지 (D72) */
function TextFace({
  item,
  scale,
  editing,
  draft,
  areaRef,
  onDraft,
  onList,
  onDone,
  onFit,
  onToggle,
  onFocus,
  onKeyDown,
  links,
  onLinks,
}: {
  links: TextLink[]; // 🔗 글자 일부에 건 링크
  onLinks: (links: TextLink[], text?: string) => void; // text = 주소를 새로 넣었을 때 바뀐 글
  onFit: (w: number, h: number) => void; // 저절로 커지는 글상자의 글 크기 (보드 칸)
  onToggle: (line: number) => void;
  item: TextItem;
  scale: number;
  editing: boolean;
  draft: string;
  areaRef: React.RefObject<HTMLTextAreaElement | null>;
  onDraft: (t: string, caret?: number) => void; // caret = 글을 바꾼 뒤 깜빡이는 자리
  onList: (act: ListAct) => void; // 지금 줄에 ☑ · • · 1. · 들여쓰기
  onDone: () => void;
  onFocus: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
}) {
  const note = item.bg !== null;
  const lined = note && !!item.lined;
  const textStyle: React.CSSProperties = {
    fontFamily: fontOf(item.font).family,
    fontWeight: nearestWeight(item.font, item.weight),
    fontSize: item.size * scale,
    lineHeight: 1.35,
    tabSize: 6, // 들여쓰기 한 칸 (D96)
    color: item.color,
    textAlign: item.align,
    padding: (note ? 16 : 4) * scale,
    textDecoration: item.strike ? "line-through" : undefined,
  };
  const boxCls = `h-full w-full overflow-hidden whitespace-pre-wrap break-words ${
    note ? `rounded-[var(--r,0.125rem)] ${item.bg === "none" ? "ring-1 ring-inset ring-mark/60" : splitAlpha(item.bg!).alpha ? "shadow-md" : ""}` : editing ? "rounded-sm bg-white/60 ring-1 ring-dashed ring-default" : ""
  }`;
  // 🗒️ 줄 메모지: 위에 풀칠 띠 + 줄 간격마다 옅은 줄 (D39 · D72)
  const lineH = item.size * (lined ? 1.6 : 1.35) * scale;
  const band = 22 * scale;
  let bg: React.CSSProperties | undefined = note ? { background: item.bg! } : undefined;
  if (lined) {
    const rule = readableOn(item.bg!, "#171717") === "#FFFFFF" ? "255,255,255" : "0,0,0";
    bg = {
      background: `linear-gradient(rgba(${rule},0.1) 0 0) top/100% ${band}px no-repeat, repeating-linear-gradient(transparent 0 ${lineH - 1}px, rgba(${rule},0.1) ${lineH - 1}px ${lineH}px) 0 ${band + 12 * scale}px/100% 100% no-repeat, ${item.bg}`,
    };
    textStyle.lineHeight = `${lineH}px`;
    textStyle.paddingTop = band + 12 * scale;
  }

  // 📏 저절로 커지는 글상자 (D75): 안 보이는 똑같은 글을 놓고 크기를 재요. 아주 길면(BOARD_W) 줄을 바꿔요
  const auto = !!item.auto;
  const room = BOARD_W;
  if (auto && item.w < room - 8) textStyle.whiteSpace = "pre";
  const ruler = useRef<HTMLDivElement>(null);
  const fitNow = useRef<(w: number, h: number) => void>(() => {});
  useEffect(() => {
    fitNow.current = (pw, ph) => {
      const w = Math.min(pw / scale + 4, room);
      const h = ph / scale;
      if (Math.abs(w - item.w) > 1.5 || Math.abs(h - item.h) > 1.5) onFit(w, h);
    };
  });
  useEffect(() => {
    const el = ruler.current;
    if (!auto || !el) return;
    const ro = new ResizeObserver(([r]) => fitNow.current(r.borderBoxSize[0].inlineSize, r.borderBoxSize[0].blockSize));
    ro.observe(el);
    return () => ro.disconnect();
  }, [auto, editing]);
  const words = (editing ? draft : item.text) || "글을 써요";
  let starts: number[] = []; // 줄마다 글 전체에서 시작하는 자리 (링크 자리 맞추기)
  const measure = auto && (
    <div ref={ruler} aria-hidden className="pointer-events-none invisible absolute left-0 top-0 w-max whitespace-pre-wrap break-words" style={{ ...textStyle, whiteSpace: "pre-wrap", maxWidth: room * scale }}>
      {words.endsWith("\n") ? `${words}\u200b` : words}
    </div>
  );

  // ✍️ 쓰는 칸: [] → ☐ · Enter 이어 쓰기 · ☐ 누르면 ☑
  const change = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const ev = e.nativeEvent as InputEvent;
    const t = e.target;
    const fixed = ev.isComposing ? null : afterTyping(t.value, t.selectionStart, ev.inputType ?? "", draft);
    if (fixed) onDraft(fixed.text, fixed.caret);
    else onDraft(t.value);
  };
  const tap = (e: React.MouseEvent<HTMLTextAreaElement>) => {
    const t = e.currentTarget;
    if (t.selectionStart !== t.selectionEnd) return;
    const n = boxAt(t.value, t.selectionStart);
    if (n < 0) return;
    const next = checkLine(t.value, n);
    const on = lineOf(next.split("\n")[n] ?? "").on; // 체크했으면 ↪ 줄 끝으로 — 바로 처리 내용을 적게 (D186)
    onDraft(next, next.split("\n").slice(0, n + (on ? 2 : 1)).join("\n").length);
  };
  /** 글 막대 · 색 만들기를 쓰러 간 건 글쓰기를 끝낸 게 아니에요 (D77) */
  const left = (e: React.FocusEvent) => {
    if (!inTextBar(e.relatedTarget)) onDone();
  };
  // 🔗 Ctrl+K: 고른 글자에 링크 걸기 · 링크 안에 커서가 있으면 고치기 · 아무것도 안 골랐으면 주소를 그 자리에 넣기
  const [ask, setAsk] = useState<{ from: number; to: number; value: string } | null>(null);
  const [caret, setCaret] = useState(0);
  const openAsk = (t: HTMLTextAreaElement) => {
    const a = t.selectionStart;
    const b = t.selectionEnd;
    const on = a === b ? linkAt(links, a) : undefined;
    setAsk(on ? { from: on.from, to: on.to, value: on.href } : { from: a, to: b, value: "" });
  };
  const applyAsk = (value: string | null, name?: string) => {
    if (!ask) return;
    const href = value === null ? null : safeHref(value);
    if (value !== null && !href) return;
    if (href && ask.from === ask.to) {
      // 고른 글자가 없으면 주소를 그대로 글에 넣고 링크로
      const shown = projectOf(href) ? (name ?? "프로젝트") : value!.trim();
      const text = draft.slice(0, ask.from) + shown + draft.slice(ask.to);
      onLinks(setLink(shiftLinks(links, draft, text), ask.from, ask.from + shown.length, href), text);
    } else onLinks(setLink(links, ask.from, ask.to, href));
    setAsk(null);
    requestAnimationFrame(() => areaRef.current?.focus());
  };
  const askBox = ask && (
    <div
      data-text-bar
      role="dialog"
      aria-label="링크 걸기"
      onPointerDown={(e) => e.stopPropagation()}
      className="absolute left-0 top-full z-20 mt-2 flex items-center gap-1 rounded-xl bg-white p-1.5 shadow-lg ring-1 ring-subtle"
    >
      <Icon name="link" />
      <LinkInput
        value={ask.value}
        onApply={(h, name) => applyAsk(h, name)}
        onCancel={() => {
          setAsk(null);
          areaRef.current?.focus();
        }}
      />
      {ask.value && (
        <button type="button" aria-label="링크 해제" title="링크 해제" onClick={() => applyAsk(null)} className="flex h-8 w-8 items-center justify-center rounded-lg text-secondary hover:bg-hover pointer-coarse:h-11 pointer-coarse:w-11">
          <Icon name="unlink" />
        </button>
      )}
    </div>
  );
  // 커서가 링크 안에 있으면 작은 표시: 주소 · 열기 · 고치기
  const here = editing && !ask ? linkAt(links, caret) : undefined;
  const hereChip = here && (
    <div data-text-bar onPointerDown={(e) => e.stopPropagation()} className="absolute left-0 top-full z-20 mt-2 flex max-w-72 items-center gap-1 rounded-lg bg-white py-1 pl-2 pr-1 text-xs text-secondary shadow-md ring-1 ring-subtle">
      <a href={here.href} {...linkTarget(here.href)} title={projectOf(here.href) ? "프로젝트로 이동" : `${here.href} 새 탭으로 열기`} className="min-w-0 underline underline-offset-2">
        <LinkLabel href={here.href} />
      </a>
      <button
        type="button"
        title="링크 해제 (주소 고치기: Ctrl+K)"
        aria-label="링크 해제"
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => onLinks(setLink(links, here.from, here.to, null))}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-hover pointer-coarse:h-11 pointer-coarse:w-11"
      >
        <Icon name="unlink" />
      </button>
    </div>
  );
  const areaKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !item.curve) {
      e.preventDefault();
      e.stopPropagation();
      openAsk(e.currentTarget);
      return;
    }
    if (e.key === "Escape") e.currentTarget.blur();
    if (e.key === "Tab" && !item.curve && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onList(e.shiftKey ? "out" : "in");
    }
    e.stopPropagation();
  };

  // 〰️ 휘는 글자 (D78): 쓰는 동안에도 휜 모습 그대로 보여요
  const curved = item.curve && (
    <div className={note ? `h-full w-full rounded-[var(--r,0.125rem)] ${item.bg === "none" ? "ring-1 ring-inset ring-mark/60" : splitAlpha(item.bg!).alpha ? "shadow-md" : ""}` : "h-full w-full"} style={bg}>
      <CurveText item={item} text={editing ? draft : item.text} scale={scale} />
    </div>
  );

  // 폰처럼 보드가 많이 줄어든 화면: 아래에 큰 글쓰기 칸 (글씨 16px — 아이폰 확대 방지)
  if (editing && scale < 0.5) {
    return (
      <>
        {measure}
        {curved || (
          <div className={boxCls} style={{ ...textStyle, ...bg }} aria-hidden>
            {draft}
          </div>
        )}
        {createPortal(
          <div
            className="fixed inset-x-0 bottom-0 z-50 flex flex-col gap-2 rounded-t-sheet bg-white p-3 shadow-[0_-8px_24px_rgba(0,0,0,0.12)]"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1" role="group" aria-label="목록 · 들여쓰기">
                {LIST_ACTS.map(([act, label]) => (
                  <button
                    key={act}
                    type="button"
                    aria-label={label}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => onList(act)}
                    disabled={!!item.curve} title={!!item.curve ? "휜 글자에는 목록을 쓸 수 없어요" : undefined}
                    className="flex h-9 w-10 items-center justify-center rounded-lg text-primary hover:bg-hover"
                  >
                    <ListIcon act={act} />
                  </button>
                ))}
              </div>
              <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={onDone} className="tap rounded-lg bg-action px-4 h-8 pointer-coarse:h-9 text-sm text-on-action">
                완료
              </button>
            </div>
            <textarea
              ref={areaRef}
              autoFocus
              aria-label={note ? "포스트잇 글" : "글상자 글"}
              value={draft}
              rows={4}
              placeholder="글을 써요"
              onChange={change}
              onClick={tap}
              onBlur={left}
              onKeyDown={areaKey}
              onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
              className="w-full resize-none rounded-lg border border-default p-2 text-base outline-none"
              style={{ fontFamily: textStyle.fontFamily, fontWeight: textStyle.fontWeight }}
            />
          </div>,
          document.body,
        )}
      </>
    );
  }

  if (editing && curved) {
    return (
      <>
        {curved}
        <textarea
          ref={(el) => {
            areaRef.current = el;
            if (!el) return;
            // 도구 막대에 가리면 그만큼 위로
            el.style.marginTop = "";
            const over = el.getBoundingClientRect().bottom - (window.innerHeight - 76);
            if (over > 0) el.style.marginTop = `${16 - over}px`;
          }}
          autoFocus
          aria-label="휘는 글자 글"
          value={draft}
          rows={2}
          placeholder="여기에 글을 써요"
          onChange={change}
          onBlur={left}
          onKeyDown={areaKey}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute left-1/2 top-full z-10 mt-4 w-56 -translate-x-1/2 resize-none rounded-lg bg-white p-2 text-sm text-primary shadow-lg outline-none ring-1 ring-blue-400"
        />
      </>
    );
  }

  if (editing) {
    return (
      <>
      {measure}
      <textarea
        ref={areaRef}
        autoFocus
        aria-label={note ? "포스트잇 글" : "글상자 글"}
        value={draft}
        placeholder="글을 써요"
        onChange={change}
        onClick={tap}
        onBlur={left}
        onKeyDown={areaKey}
        onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
        onPointerDown={(e) => e.stopPropagation()}
        className={`${boxCls} block resize-none outline-none placeholder:text-current placeholder:opacity-30`}
        style={{ ...textStyle, ...bg }}
      />
      {askBox || hereChip}
      </>
    );
  }
  return (
    <>
    {measure}
    <div
      role="button"
      tabIndex={0}
      aria-label={`${note ? "포스트잇" : "글상자"}: ${plainText(item.text) || "빈 글"} (Enter로 수정, 화살표로 옮기기, Delete로 삭제)`}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      className={`${curved ? "h-full w-full" : boxCls} cursor-text outline-none focus-visible:ring-2 focus-visible:ring-focus`}
      style={curved ? undefined : { ...textStyle, ...bg }}
    >
      {curved
        ? curved
        : item.text
        ? item.text.split("\n").map((raw, i, all) => {
            if (i === 0) starts = all.map((_, n) => all.slice(0, n).reduce((a, l) => a + l.length + 1, 0));
            const { mark, depth, head, on, text } = lineOf(raw);
            return (
              <span key={i} className="block" style={{ minHeight: lineH }}>
                {depth > 0 && "\t".repeat(depth)}
                {mark && mark !== "box" && head}
                {mark === "box" && (
                  <span
                    role="checkbox"
                    aria-checked={on}
                    aria-label={`${text || "빈 줄"} 체크`}
                    tabIndex={-1}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onToggle(i);
                    }}
                    className="cursor-pointer"
                  >
                    {on ? <><Icon name="select" />{" "}</> : "☐ "}
                  </span>
                )}
                <span className={on ? "line-through opacity-50" : ""}>
                  {piecesOf(text, starts[i] + raw.length - text.length, links).map((p, k) =>
                    p.href ? (
                      <a
                        key={k}
                        href={p.href}
                        {...linkTarget(p.href)}
                        title={projectOf(p.href) ? "프로젝트로 이동" : `${p.href} 새 탭으로 열기`}
                        onPointerDown={(e) => e.stopPropagation()}
                        style={linkLook(item)}
                      >
                        {p.s}
                      </a>
                    ) : (
                      p.s
                    ),
                  )}
                </span>
              </span>
            );
          })
        : !note && <span className="opacity-30">글을 써요</span>}
    </div>
    </>
  );
}

/** ✨ 배경 흐림 · 안쪽 그림자 칸의 둥글기 — 네모 · 사진은 모서리, 동그라미는 타원 */
function fxRound(item: BoardItem, scale: number): string | undefined {
  if (item.type === "shape") return item.kind === "ellipse" ? "50%" : item.kind === "rect" ? `${(item.radius ?? 6) * scale}px` : undefined;
  return "var(--r, 0px)";
}
