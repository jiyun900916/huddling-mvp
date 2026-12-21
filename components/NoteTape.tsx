"use client";
// 🎀 노트 꾸미기 (D294 · D295 · D296): 시안 · 최종본 노트 사진 위 꾸밈
// - 종류 4가지: 테이프 · 마스킹 테이프 · 스티커 · 리본 (+ 없음). 종류마다 모양 1~3가지
// - 위치: 가운데(기본 윗변 가운데, 상 · 하 · 좌 · 우 중 하나) · 모서리(기본 네 귀퉁이, 좌상 · 우상 · 좌하 · 우하 여러 개) · 직접 배치(끌어서 아무 데나)
//   사진 위 꾸밈을 길게 누르면(PC는 우클릭도) 자리를 바꿔요. 직접 배치는 길게 눌러(PC는 그냥) 끌어요. 모두 사진 테두리 기준
// - 색: 기본 5색 + 혼합색(헥스코드)으로 만든 내 색 최대 5개
// - 그림은 public/decor/{종류}/{모양}.svg 파일 → lib/decor-art.ts (npm run decor)
// 노트(StageViews)와 [노트 꾸미기] 창 미리 보기가 같이 써요.

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import Icon, { type IconName } from "./Icon";
import type { Pick } from "@/lib/types";
import { DECOR_ART } from "@/lib/decor-art";

export type DecorKind = "tape" | "masking-tape" | "sticker" | "ribbon";
export type Side = "top" | "bottom" | "left" | "right";
export type Corner = "tl" | "tr" | "bl" | "br";
/** 기본 5색 id 또는 내 색 헥스코드(#rrggbb) */
export type TapeColor = "yellow" | "pink" | "sky" | "mint" | "white" | `#${string}`;
export type Place = "center" | "corners" | "free";
export type At = { x: number; y: number };
/** size: 크기 배율 · turn: 더한 회전(도) · flipX/flipY: 좌우 · 상하 반전 — 피그마처럼 길게 눌러 선택한 뒤 바꿔요 */
export type Decor = { kind: DecorKind; variant: string; place: Place; side: Side; corners: Corner[]; at: At; size: number; turn: number; flipX: boolean; flipY: boolean };
export const LOOK_RESET = { size: 1, turn: 0, flipX: false, flipY: false } as const;
export const SIZE_MIN = 0.5;
export const SIZE_MAX = 2.5;
const clampSize = (v: number) => Math.round(Math.min(SIZE_MAX, Math.max(SIZE_MIN, v)) * 100) / 100;
const normTurn = (v: number) => {
  let a = Math.round(v) % 360;
  if (a > 180) a -= 360;
  if (a <= -180) a += 360;
  return a;
};
/** 직접 배치 처음 자리: 오른쪽 위쯤 (%) */
export const AT_START: At = { x: 78, y: 6 };
/** 직접 배치는 사진 테두리에 걸칠 만큼만 밖으로 나갈 수 있어요 (%) */
const clampAt = (v: number) => Math.round(Math.min(106, Math.max(-6, v)) * 10) / 10;

export const DECOR_KINDS: { id: DecorKind; label: string }[] = [
  { id: "tape", label: "테이프" },
  { id: "masking-tape", label: "마스킹 테이프" },
  { id: "sticker", label: "스티커" },
  { id: "ribbon", label: "리본" },
];
export const SIDES: { id: Side; label: string }[] = [
  { id: "top", label: "위쪽 가운데" },
  { id: "bottom", label: "아래쪽 가운데" },
  { id: "left", label: "왼쪽 가운데" },
  { id: "right", label: "오른쪽 가운데" },
];
export const CORNERS: { id: Corner; label: string }[] = [
  { id: "tl", label: "왼쪽 위" },
  { id: "tr", label: "오른쪽 위" },
  { id: "bl", label: "왼쪽 아래" },
  { id: "br", label: "오른쪽 아래" },
];
const ALL_CORNERS: Corner[] = ["tl", "tr", "bl", "br"];

/** 종류별 모양 — art = public/decor/ 안 파일 이름(확장자 빼고), scale = 파일 크기의 몇 배로 붙일지,
 *  form: strip(길쭉한 띠 — 붙는 변 · 모서리 따라 돌아가요) · badge(스티커 · 매듭 — 늘 바로 서 있어요),
 *  cornerArt: 모서리에 붙일 때 쓸 짧은 그림. 첫 줄이 기본이에요 */
type Variant = { id: string; label: string; art: string; angle: number; form: "strip" | "badge"; scale?: number; cornerArt?: string };
export const DECOR_VARIANTS: Record<DecorKind, Variant[]> = {
  tape: [{ id: "straight", label: "반투명", art: "tape/straight", angle: -2, form: "strip", cornerArt: "tape/corner" }],
  "masking-tape": [
    { id: "stripe", label: "사선", art: "masking-tape/zigzag-stripe-diagonal", angle: -2, form: "strip" },
    { id: "check", label: "체크", art: "masking-tape/zigzag-check", angle: -2, form: "strip" },
  ],
  sticker: [
    { id: "star", label: "별", art: "sticker/star", angle: 8, form: "badge", scale: 1.5 },
    { id: "heart", label: "하트", art: "sticker/heart", angle: -6, form: "badge", scale: 1.5 },
    { id: "circle", label: "동그라미", art: "sticker/circle-dot", angle: 0, form: "badge", scale: 1.4 },
  ],
  ribbon: [
    { id: "bow", label: "매듭", art: "ribbon/bow", angle: 0, form: "badge", scale: 1.5 },
    { id: "band", label: "띠", art: "ribbon/banner-v-cut", angle: -2, form: "strip" },
  ],
};
export const variantOf = (d: { kind: DecorKind; variant: string }) => DECOR_VARIANTS[d.kind].find((v) => v.id === d.variant) ?? DECOR_VARIANTS[d.kind][0];
export const kindLabel = (k: DecorKind) => DECOR_KINDS.find((x) => x.id === k)?.label ?? "테이프";

/** 기본 5색 — hex는 Tailwind 200 단계와 같은 색 (cls는 색 단추용) */
export const TAPE_COLORS: { id: TapeColor; label: string; cls: string; hex: string }[] = [
  { id: "yellow", label: "연노랑", cls: "bg-amber-200/70", hex: "#fde68a" },
  { id: "pink", label: "연분홍", cls: "bg-rose-200/70", hex: "#fecdd3" },
  { id: "sky", label: "하늘", cls: "bg-sky-200/70", hex: "#bae6fd" },
  { id: "mint", label: "민트", cls: "bg-emerald-200/70", hex: "#a7f3d0" },
  { id: "white", label: "반투명 흰색", cls: "bg-white/70 ring-1 ring-black/5", hex: "#ffffff" },
];
export const isHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);
export const colorHex = (c: TapeColor) => (isHex(c) ? c.toLowerCase() : (TAPE_COLORS.find((x) => x.id === c)?.hex ?? TAPE_COLORS[0].hex));

/** 🎨 내 색 (혼합색으로 더한 색) — 이 브라우저의 모든 노트가 같이 써요. 최대 5개 */
export const MY_COLORS_MAX = 5;
const MY_KEY = "repick.decorColors";
export function readMyColors(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(MY_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && isHex(x)).slice(0, MY_COLORS_MAX) : [];
  } catch {
    return [];
  }
}
export const saveMyColors = (list: string[]) => localStorage.setItem(MY_KEY, JSON.stringify(list.slice(0, MY_COLORS_MAX)));

/** 저장된 값 → 꾸밈 (뗀 뒤에도 마지막 꾸밈을 기억해요). 옛 값(corners = 위 두 모서리 테이프 · washi)도 그대로 읽어요 */
export function decorOf(p: Pick): Decor {
  const oldCorners = p.tapeShape === "corners";
  const kv = ((): { kind: DecorKind; variant: string } => {
    switch (p.tapeShape) {
      case "washi":
        return { kind: "masking-tape", variant: p.tapePattern === "check" ? "check" : "stripe" };
      case "sticker":
        return { kind: "sticker", variant: p.tapePattern === "heart" || p.tapePattern === "circle" ? p.tapePattern : "star" };
      case "ribbon":
        return { kind: "ribbon", variant: p.tapePattern === "band" ? "band" : "bow" };
      default:
        return { kind: "tape", variant: "straight" };
    }
  })();
  const place: Place = p.decorPlace === "free" ? "free" : p.decorPlace === "corners" || oldCorners ? "corners" : "center";
  const corners = p.decorCorners?.length ? ALL_CORNERS.filter((c) => p.decorCorners!.includes(c)) : oldCorners ? (["tl", "tr"] as Corner[]) : ALL_CORNERS;
  return { ...kv, place, side: p.decorSide ?? "top", corners, at: p.decorAt ?? AT_START, size: p.decorScale ?? 1, turn: p.decorTurn ?? 0, flipX: !!p.decorFlipX, flipY: !!p.decorFlipY };
}
export const tapeColorOf = (p: Pick): TapeColor => (p.tapeColor as TapeColor | undefined) ?? "yellow";

/** 꾸밈 → 저장할 값 (decorOf의 반대). 기본값은 비워 둬요 */
export type DecorFields = { noTape?: boolean; tapeShape?: Pick["tapeShape"]; tapePattern?: Pick["tapePattern"]; tapeColor?: string; decorPlace?: Pick["decorPlace"]; decorSide?: Pick["decorSide"]; decorCorners?: Pick["decorCorners"]; decorAt?: Pick["decorAt"]; decorScale?: number; decorTurn?: number; decorFlipX?: boolean; decorFlipY?: boolean };
export function decorFields(d: Decor, color: TapeColor, none: boolean): DecorFields {
  const v = variantOf(d).id;
  const kind: { tapeShape?: Pick["tapeShape"]; tapePattern?: Pick["tapePattern"] } =
    d.kind === "tape"
      ? {}
      : d.kind === "masking-tape"
        ? { tapeShape: "washi", tapePattern: v === "check" ? "check" : undefined }
        : d.kind === "sticker"
          ? { tapeShape: "sticker", tapePattern: v === "heart" || v === "circle" ? v : undefined }
          : { tapeShape: "ribbon", tapePattern: v === "band" ? "band" : undefined };
  const corners = ALL_CORNERS.filter((c) => d.corners.includes(c));
  return {
    noTape: none || undefined,
    tapeShape: kind.tapeShape,
    tapePattern: kind.tapePattern,
    tapeColor: color === "yellow" ? undefined : color,
    decorPlace: d.place === "center" ? undefined : d.place,
    decorSide: d.place === "center" && d.side !== "top" ? (d.side as "bottom" | "left" | "right") : undefined,
    decorCorners: d.place === "corners" && corners.length && corners.length < 4 ? corners : undefined,
    decorAt: d.place === "free" ? { x: clampAt(d.at.x), y: clampAt(d.at.y) } : undefined,
    decorScale: d.size !== 1 ? clampSize(d.size) : undefined,
    decorTurn: normTurn(d.turn) || undefined,
    decorFlipX: d.flipX || undefined,
    decorFlipY: d.flipY || undefined,
  };
}

/** 꾸밈 그림 — SVG 파일 내용을 SVG 안에 그대로 넣고, 기울기 · 그림자 · 크기도 그 안에서 처리해요.
 *  CSS rotate · scale · clip-path · 그라데이션 · 그림자 효과는 브라우저가 그림을 픽셀로 바꿔 깨지거나 흐려져서 안 써요
 *  (사용자 2026-12-21 "깨짐 요소가 발생하는 순간부터 허접해 보여" · "작아도 안 깨져야 돼").
 *  무늬 id는 파일끼리 같을 수 있어서 앞에 고유 번호를 붙여요. 그림은 우리가 만든 파일만 (빌드 스크립트가 script · on* 막아요) */
function DecorArt({ art, angle, color, k, flipX = false, flipY = false }: { art: string; angle: number; color: TapeColor; k: number; flipX?: boolean; flipY?: boolean }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const a = DECOR_ART[art];
  if (!a) return null;
  const body = a.body.replace(/id="([^"]+)"/g, `id="${uid}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${uid}$1)`);
  // 그림자용: 무늬 · 흰 선은 빼고 모양만 (currentColor 칠한 부분)
  const shadow = a.body.replace(/<defs>[\s\S]*?<\/defs>/g, "").replace(/fill="url\([^)]*\)"/g, 'fill="none"').replace(/(fill|stroke)="#fff"/g, '$1="none"');
  const w = a.w * k;
  const h = a.h * k;
  // 회전 · 반전도 SVG 안에서 (가운데를 기준으로)
  const turn = `translate(${a.w / 2} ${a.h / 2}) rotate(${angle}) scale(${flipX ? -1 : 1} ${flipY ? -1 : 1}) translate(${-a.w / 2} ${-a.h / 2})`;
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${a.w} ${a.h}`}
      width={w}
      height={h}
      style={{ color: colorHex(color), left: `calc(50% - ${w / 2}px)`, top: `calc(50% - ${h / 2}px)` }}
      className="pointer-events-none absolute overflow-visible"
      shapeRendering="geometricPrecision"
    >
      {/* 그림자도 SVG 안에서: 같은 모양을 살짝 아래에 옅은 검정으로 */}
      <g transform={`translate(0 ${0.9 / k}) ${turn}`} style={{ color: "#000" }} opacity={0.09} dangerouslySetInnerHTML={{ __html: shadow }} />
      <g transform={turn} dangerouslySetInnerHTML={{ __html: body }} />
    </svg>
  );
}

/** 한 조각의 자리 · 크기 · 기울기 — 사진 테두리 기준 */
type Spot = { key: string; style: CSSProperties; art: string; angle: number; k: number; flipX: boolean; flipY: boolean };
function spotsOf(d: Decor, zoom: number, compact: boolean): Spot[] {
  const v = variantOf(d);
  const fl = { flipX: d.flipX, flipY: d.flipY };
  zoom *= d.size;
  const strip = v.form === "strip";
  if (d.place === "corners") {
    const art = (strip && v.cornerArt) || v.art;
    const a = DECOR_ART[art] ?? { w: 48, h: 16 };
    const k = (v.scale ?? 1) * zoom * (strip && !v.cornerArt ? 0.75 : 1) * (compact ? 0.5 : 1);
    const w = a.w * k;
    const h = a.h * k;
    const box = Math.max(h * 1.6, Math.min(w, h * 2.4)); // 누르는 칸 (기울어진 조각을 덮는 정사각형)
    const c = strip ? h * 0.45 : h * 0.38; // 모서리에서 안쪽으로 들어간 정도 (조각 가운데) — 스티커 · 매듭도 사진에 반쯤 걸쳐요
    const at = (x: "left" | "right", y: "top" | "bottom"): CSSProperties => ({ [x]: c - box / 2, [y]: c - box / 2, width: box, height: box });
    const turn: Record<Corner, number> = strip ? { tl: -35, tr: 35, bl: 35, br: -35 } : { tl: v.angle, tr: v.angle, bl: v.angle, br: v.angle };
    const pos: Record<Corner, CSSProperties> = { tl: at("left", "top"), tr: at("right", "top"), bl: at("left", "bottom"), br: at("right", "bottom") };
    return d.corners.map((cn) => ({ key: cn, style: pos[cn], art, angle: turn[cn] + d.turn, k, ...fl }));
  }
  const a = DECOR_ART[v.art] ?? { w: 64, h: 20 };
  const k = (v.scale ?? 1) * zoom;
  const w = a.w * k;
  const h = a.h * k;
  if (d.place === "free") {
    const style: CSSProperties = { left: `calc(${d.at.x}% - ${w / 2}px)`, top: `calc(${d.at.y}% - ${h / 2}px)`, width: w, height: h };
    return [{ key: "free", style, art: v.art, angle: v.angle + d.turn, k, ...fl }];
  }
  const upright = d.side === "top" || d.side === "bottom" || !strip;
  const bw = upright ? w : h; // 좌 · 우에 붙는 띠는 세로로 돌아가요
  const bh = upright ? h : w;
  const angle = upright ? v.angle : 90 + v.angle;
  // 띠는 변 한가운데에 반씩 걸치고, 스티커 · 매듭은 조금 더 안쪽으로 들어와 사진 위에 걸쳐요 (사용자 2026-12-21 "리본 · 스티커도 걸치게")
  const inX = strip ? 0 : bw * 0.18;
  const inY = strip ? 0 : bh * 0.22;
  const style: CSSProperties =
    d.side === "top"
      ? { left: `calc(50% - ${bw / 2}px)`, top: -bh / 2 + inY }
      : d.side === "bottom"
        ? { left: `calc(50% - ${bw / 2}px)`, bottom: -bh / 2 + inY }
        : d.side === "left"
          ? { left: -bw / 2 + inX, top: `calc(50% - ${bh / 2}px)` }
          : { right: -bw / 2 + inX, top: `calc(50% - ${bh / 2}px)` };
  return [{ key: d.side, style: { ...style, width: bw, height: bh }, art: v.art, angle: angle + d.turn, k, ...fl }];
}

/** 꾸밈 그림만 (미리 보기 칸) — 부모(사진 칸)가 relative여야 해요. zoom: 크기 배율, compact: 아주 작은 칸 (모서리 조각을 짧게) */
export function TapePieces({ decor, color, zoom = 1, compact = false }: { decor: Decor; color: TapeColor; zoom?: number; compact?: boolean }) {
  return (
    <>
      {spotsOf(decor, zoom, compact).map((s) => (
        <span key={s.key} aria-hidden style={s.style} className="pointer-events-none absolute z-10">
          <DecorArt art={s.art} angle={s.angle} color={color} k={s.k} flipX={s.flipX} flipY={s.flipY} />
        </span>
      ))}
    </>
  );
}

const PRESS_MS = 500;
const BLUE = "#3b82f6"; // 선택 상자 · 손잡이 (피그마처럼 파란 선)
type Live = { base: string; size?: number; turn?: number; at?: At };
/** 원래대로 돌릴 게 있는지 */
const changed = (d: Decor) => d.size !== 1 || d.turn !== 0 || d.flipX || d.flipY;
/** 조각 자리 이름 → 사진 안쪽 방향 (회전 손잡이를 사진 안쪽에 둬서 잘리지 않게) */
function inwardOf(key: string, d: Decor): { x: number; y: number } {
  const r = Math.SQRT1_2;
  const m: Record<string, { x: number; y: number }> = { top: { x: 0, y: 1 }, bottom: { x: 0, y: -1 }, left: { x: 1, y: 0 }, right: { x: -1, y: 0 }, tl: { x: r, y: r }, tr: { x: -r, y: r }, bl: { x: r, y: -r }, br: { x: -r, y: -r } };
  if (m[key]) return m[key];
  const x = 50 - d.at.x;
  const y = 50 - d.at.y;
  const n = Math.hypot(x, y);
  return n < 1 ? { x: 0, y: 1 } : { x: x / n, y: y / n };
}
const ROTATE_CURSOR = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12a7 7 0 1 1-2-4.9M19 4.5V8h-3.5" stroke="#fff" stroke-width="4"/><path d="M19 12a7 7 0 1 1-2-4.9M19 4.5V8h-3.5" stroke="#111" stroke-width="1.7"/></svg>')}") 12 12, alias`;
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** 노트 사진 위 꾸밈 — 길게 누르면(PC는 우클릭도) 피그마처럼 선택 상태가 돼요 (짧게 눌러서는 안 떼져요, 사용자 2026-12-22):
 *  - 오른쪽 위에 X 표시 — 누르면 떼요 (Delete 키도)
 *  - 파란 상자 네 모서리 손잡이를 끌면 크기, 둥근 손잡이(PC는 모서리 바로 바깥도)를 끌면 회전 (Shift: 15°씩)
 *  - 아래 도구 막대: 좌우 반전(Shift+H) · 상하 반전(Shift+V) · 90° 돌리기 · 원래대로 · 완료
 *  - 가운데 · 모서리는 붙일 자리 점이 함께 떠요. 직접 배치는 상자를 끌어 옮겨요 (자리는 사진 크기에 대한 %)
 *  - 바깥을 누르거나 Esc면 선택이 풀려요 */
export function NoteDecor({ decor, color, onRemove, onMove }: { decor: Decor; color: TapeColor; onRemove: () => void; onMove: (d: Decor) => void }) {
  const [sel, setSel] = useState<string | null>(null); // 선택한 조각 (손잡이가 그 조각에 붙어요)
  const [live, setLive] = useState<Live | null>(null); // 끄는 동안의 값 (놓으면 저장)
  const timer = useRef<number | null>(null);
  const long = useRef(false);
  const start = useRef<{ x: number; y: number; grab: At } | null>(null);
  const dragging = useRef(false);
  const uid = useId();
  const name = kindLabel(decor.kind);
  const free = decor.place === "free";
  const base = JSON.stringify(decor);
  // 저장이 끝나 새 값이 오면 끄는 동안의 값은 저절로 안 써요 (되돌아가 깜빡이지 않게)
  const shown: Decor = live && live.base === base ? { ...decor, size: live.size ?? decor.size, turn: live.turn ?? decor.turn, at: live.at ?? decor.at } : decor;
  const spots = spotsOf(shown, 1, false);
  const handleKey = sel && spots.some((s) => s.key === sel) ? sel : spots[0]?.key;
  const stop = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
  };
  const pick = (key: string) => {
    setLive(null);
    setSel(key);
  };

  // 선택 중: 바깥을 누르면 · Esc면 풀기, Shift+H · Shift+V 반전, Delete · Backspace 떼기
  useEffect(() => {
    if (!sel) return;
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.(`[data-decor="${uid}"]`)) setSel(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      const k = e.key.toLowerCase();
      if (e.key === "Escape") setSel(null);
      else if (e.shiftKey && k === "h") onMove({ ...decor, flipX: !decor.flipX });
      else if (e.shiftKey && k === "v") onMove({ ...decor, flipY: !decor.flipY });
      else if (e.key === "Delete" || e.key === "Backspace") {
        setSel(null);
        onRemove();
      } else return;
      e.preventDefault();
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [sel, uid, decor, onMove, onRemove]);

  /** 손가락 · 마우스 자리 → 사진 안 % */
  const pctOf = (el: HTMLElement, x: number, y: number): At => {
    const r = (el.parentElement ?? el).getBoundingClientRect();
    return { x: ((x - r.left) / r.width) * 100, y: ((y - r.top) / r.height) * 100 };
  };

  /** 손잡이 끌기 — size: 가운데에서 멀어진 만큼 크기, turn: 가운데를 도는 만큼 회전 */
  const grab = (e: ReactPointerEvent<HTMLElement>, mode: "size" | "turn") => {
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const box = (el.parentElement ?? el).getBoundingClientRect();
    const c = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    const d0 = Math.max(4, Math.hypot(e.clientX - c.x, e.clientY - c.y));
    const a0 = Math.atan2(e.clientY - c.y, e.clientX - c.x);
    const from = decor;
    let last: { size?: number; turn?: number } = {};
    const move = (ev: PointerEvent) => {
      if (mode === "size") last = { size: clampSize((from.size * Math.hypot(ev.clientX - c.x, ev.clientY - c.y)) / d0) };
      else {
        let t = from.turn + ((Math.atan2(ev.clientY - c.y, ev.clientX - c.x) - a0) * 180) / Math.PI;
        if (ev.shiftKey) t = Math.round(t / 15) * 15;
        last = { turn: normTurn(t) };
      }
      setLive({ base, ...last });
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      if (last.size !== undefined || last.turn !== undefined) onMove({ ...from, ...last });
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };
  /** 손잡이 키보드: 화살표로 크기 0.1씩 · 회전 15°씩 */
  const nudge = (e: ReactKeyboardEvent, mode: "size" | "turn") => {
    const up = e.key === "ArrowUp" || e.key === "ArrowRight";
    const down = e.key === "ArrowDown" || e.key === "ArrowLeft";
    if (!up && !down) return;
    e.preventDefault();
    if (mode === "size") onMove({ ...decor, size: clampSize(decor.size + (up ? 0.1 : -0.1)) });
    else onMove({ ...decor, turn: normTurn(decor.turn + (up ? 15 : -15)) });
  };

  return (
    <>
      {spots.map((s) => (
        <button
          key={s.key}
          type="button"
          data-decor={uid}
          aria-label={sel ? `${name} 선택됨` : `${name} (길게 누르면 옮기기 · 크기 · 회전 · 떼기)`}
          title={sel ? (free ? "끌어서 옮기기" : name) : `${name} · 길게 누르면 옮기기 · 크기 · 회전 · 떼기`}
          style={s.style}
          onPointerDown={(e) => {
            long.current = false;
            dragging.current = false;
            const p = pctOf(e.currentTarget, e.clientX, e.clientY);
            start.current = { x: e.clientX, y: e.clientY, grab: { x: p.x - decor.at.x, y: p.y - decor.at.y } };
            stop();
            if (free) e.currentTarget.setPointerCapture(e.pointerId);
            if (sel) return;
            const key = s.key;
            timer.current = window.setTimeout(() => {
              long.current = true;
              pick(key);
            }, PRESS_MS);
          }}
          onPointerMove={(e) => {
            if (!start.current) return;
            const moved = Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y);
            if (!long.current && !sel && e.pointerType !== "mouse" && moved > 8) stop(); // 길게 누르기 전에 움직이면 취소
            if (!free) return;
            if (!dragging.current && moved > 4 && (sel || long.current || e.pointerType === "mouse")) {
              stop();
              dragging.current = true;
              long.current = true;
              if (!sel) pick(s.key);
            }
            if (dragging.current) {
              const p = pctOf(e.currentTarget, e.clientX, e.clientY);
              setLive({ base, at: { x: clampAt(p.x - start.current.grab.x), y: clampAt(p.y - start.current.grab.y) } });
            }
          }}
          onPointerUp={() => {
            stop();
            start.current = null;
            if (dragging.current && live?.at && live.base === base) onMove({ ...decor, at: live.at });
            dragging.current = false;
          }}
          onPointerLeave={() => !free && stop()}
          onPointerCancel={() => {
            stop();
            start.current = null;
            dragging.current = false;
            setLive(null);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            stop();
            pick(s.key);
          }}
          onClick={(e) => {
            e.stopPropagation();
            long.current = false; // 짧게 눌러서는 아무 일도 없어요 — 떼기는 길게 누른 뒤 X 표시나 Delete 키로
          }}
          className={`group/tape absolute touch-none select-none [-webkit-touch-callout:none] ${sel ? "z-30" : "z-10"} ${sel && free ? "cursor-move" : free ? "cursor-grab" : "cursor-pointer"}`}
        >
          <DecorArt art={s.art} angle={s.angle} color={color} k={s.k} flipX={s.flipX} flipY={s.flipY} />
        </button>
      ))}
      {sel && decor.place !== "free" && <SpotDots decor={decor} uid={uid} onMove={onMove} />}
      {sel &&
        spots.map((s) => (
          <SelectBox
            key={`box-${s.key}`}
            s={s}
            uid={uid}
            handles={s.key === handleKey}
            inward={inwardOf(s.key, shown)}
            name={name}
            decor={decor}
            grab={grab}
            nudge={nudge}
            onRemove={() => {
              setSel(null);
              onRemove();
            }}
          />
        ))}
      {sel &&
        typeof document !== "undefined" &&
        createPortal(
          <DecorToolbar
            uid={uid}
            name={name}
            decor={decor}
            onMove={onMove}
            onDone={() => setSel(null)}
          />,
          document.body,
        )}
    </>
  );
}

/** 선택 상자 — 조각과 같이 기울어진 파란 상자. 손잡이(네 모서리 네모 · 둥근 회전 손잡이)는 선택한 조각에만.
 *  상자 · 손잡이 그림도 SVG로 (CSS 회전 없이). 누르는 칸은 손가락 44px, 마우스 20px */
function SelectBox({
  s,
  uid,
  handles,
  inward,
  name,
  decor,
  grab,
  nudge,
  onRemove,
}: {
  s: Spot;
  uid: string;
  handles: boolean;
  inward: { x: number; y: number };
  name: string;
  decor: Decor;
  grab: (e: ReactPointerEvent<HTMLElement>, mode: "size" | "turn") => void;
  nudge: (e: ReactKeyboardEvent, mode: "size" | "turn") => void;
  onRemove: () => void;
}) {
  const a = DECOR_ART[s.art];
  if (!a) return null;
  const bw = Number(s.style.width);
  const bh = Number(s.style.height);
  const hw = (a.w * s.k) / 2 + 3;
  const hh = (a.h * s.k) / 2 + 3;
  const cx = bw / 2;
  const cy = bh / 2;
  const rad = (s.angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const pt = (x: number, y: number) => ({ x: cx + x * cos - y * sin, y: cy + x * sin + y * cos });
  // 회전 손잡이: 상자 위나 아래 가운데에서 18px — 둘 중 사진 안쪽에 가까운 쪽 (사진 밖은 잘려서)
  const dn = -inward.x * sin + inward.y * cos >= 0 ? 1 : -1;
  const edge = pt(0, dn * hh);
  const knob = pt(0, dn * (hh + 18));
  const kd = { x: -sin * dn, y: cos * dn };
  const corners = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ];
  // 모서리 방향에 맞는 크기 조절 커서 (기울기를 따라 바꿔요)
  const resizeCursor = (x: number, y: number) => {
    const deg = ((((Math.atan2(y * cos + x * sin, x * cos - y * sin) * 180) / Math.PI) % 180) + 180) % 180;
    return deg < 22.5 || deg >= 157.5 ? "ew-resize" : deg < 67.5 ? "nwse-resize" : deg < 112.5 ? "ns-resize" : "nesw-resize";
  };
  const hit = "absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center [@media(hover:hover)]:h-5 [@media(hover:hover)]:w-5";
  return (
    <div data-decor={uid} style={s.style} className="pointer-events-none absolute z-40">
      <svg aria-hidden width={bw} height={bh} className="absolute inset-0 overflow-visible" shapeRendering="geometricPrecision">
        <g transform={`translate(${cx} ${cy}) rotate(${s.angle})`} stroke={BLUE} strokeWidth={1.25}>
          <rect x={-hw} y={-hh} width={hw * 2} height={hh * 2} fill="none" />
          {handles && corners.map((c, i) => <rect key={i} x={c.x - 3.5} y={c.y - 3.5} width={7} height={7} fill="#fff" />)}
        </g>
        {handles && (
          <>
            <path d={`M${edge.x} ${edge.y}L${knob.x - kd.x * 5} ${knob.y - kd.y * 5}`} stroke={BLUE} strokeWidth={1.25} />
            <circle cx={knob.x} cy={knob.y} r={5} fill="#fff" stroke={BLUE} strokeWidth={1.25} />
          </>
        )}
      </svg>
      {handles && (
        <>
          {/* PC: 모서리 손잡이 바로 바깥을 잡으면 회전 (피그마와 같아요) */}
          {corners.map((c, i) => {
            if (i === 1) return null; // 오른쪽 위는 X 표시 자리
            const o = pt(c.x + Math.sign(c.x) * 11, c.y + Math.sign(c.y) * 11);
            return (
              <span
                key={`r${i}`}
                aria-hidden
                style={{ left: o.x, top: o.y, cursor: ROTATE_CURSOR }}
                onPointerDown={(e) => grab(e, "turn")}
                className="pointer-events-auto absolute hidden h-5 w-5 -translate-x-1/2 -translate-y-1/2 touch-none [@media(hover:hover)]:block"
              />
            );
          })}
          {corners.map((c, i) => {
            const o = pt(c.x, c.y);
            return (
              <button
                key={`s${i}`}
                type="button"
                data-decor={uid}
                aria-label={`${name} 크기 (끌거나 화살표 키) · 지금 ${Math.round(decor.size * 100)}%`}
                title={`크기 ${Math.round(decor.size * 100)}%`}
                style={{ left: o.x, top: o.y, cursor: resizeCursor(c.x, c.y) }}
                onPointerDown={(e) => grab(e, "size")}
                onKeyDown={(e) => nudge(e, "size")}
                onClick={(e) => e.stopPropagation()}
                className={`pointer-events-auto ${hit}`}
              />
            );
          })}
          <button
            type="button"
            data-decor={uid}
            aria-label={`${name} 회전 (끌거나 화살표 키, Shift로 15°씩) · 지금 ${decor.turn}°`}
            title={`회전 ${decor.turn}° · Shift를 누르면 15°씩`}
            style={{ left: knob.x, top: knob.y, cursor: ROTATE_CURSOR }}
            onPointerDown={(e) => grab(e, "turn")}
            onKeyDown={(e) => nudge(e, "turn")}
            onClick={(e) => e.stopPropagation()}
            className={`pointer-events-auto ${hit}`}
          />
          {/* X 표시 — 오른쪽 위 손잡이 바깥. 누르면 떼요 (Delete 키도) */}
          {(() => {
            const o = pt(hw + 13, -hh - 13);
            return (
              <button
                type="button"
                data-decor={uid}
                aria-label={`${name} 떼기`}
                title={`${name} 떼기 (Delete)`}
                style={{ left: o.x, top: o.y }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove();
                }}
                className="pointer-events-auto absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
              >
                <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white text-[10px] text-neutral-500 shadow-sm ring-1 ring-neutral-300">
                  <Icon name="close" />
                </span>
              </button>
            );
          })()}
        </>
      )}
    </div>
  );
}

/** 도구 막대 — 화면 아래 가운데 (피그마 아래 도구 막대처럼). 노트 칸 밖이라 잘리지 않아요 */
function DecorToolbar({ uid, name, decor, onMove, onDone }: { uid: string; name: string; decor: Decor; onMove: (d: Decor) => void; onDone: () => void }) {
  const tool = (icon: IconName, label: string, run: () => void, opts: { on?: boolean; off?: boolean } = {}) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={opts.on}
      disabled={opts.off}
      onClick={run}
      className={`flex h-11 w-11 items-center justify-center rounded-full text-xl text-neutral-600 hover:bg-neutral-100 disabled:opacity-35 disabled:hover:bg-transparent ${opts.on ? "bg-neutral-100 text-neutral-900" : ""}`}
    >
      <Icon name={icon} />
    </button>
  );
  return (
    <div data-decor={uid} className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-3" onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
      <div role="toolbar" aria-label={`${name} 편집`} className="rise-in pointer-events-auto flex items-center gap-0.5 rounded-full bg-white p-1 shadow-lg ring-1 ring-black/10">
        {tool("flipH", "좌우 반전 (Shift+H)", () => onMove({ ...decor, flipX: !decor.flipX }), { on: decor.flipX })}
        {tool("flipV", "상하 반전 (Shift+V)", () => onMove({ ...decor, flipY: !decor.flipY }), { on: decor.flipY })}
        {tool("turn", "90° 돌리기", () => onMove({ ...decor, turn: normTurn(decor.turn + 90) }))}
        {tool("reset", "원래대로 (크기 · 회전 · 반전)", () => onMove({ ...decor, ...LOOK_RESET }), { off: !changed(decor) })}
        <button type="button" onClick={onDone} className="ml-0.5 min-h-11 rounded-full bg-ink px-4 text-sm font-medium text-white hover:bg-ink-soft">
          완료
        </button>
      </div>
    </div>
  );
}

/** 붙일 자리 점 — 선택 중에 사진 위에 떠요. 가운데: 하나만 · 모서리: 여러 개 켜고 끄기 (최소 1개) */
function SpotDots({ decor, uid, onMove }: { decor: Decor; uid: string; onMove: (d: Decor) => void }) {
  // 모서리는 여러 번 연달아 눌러요 — 저장이 끝나기 전에 또 눌러도 앞의 선택이 지워지지 않게 여기서 들고 있어요
  const [corners, setCorners] = useState<Corner[]>(decor.corners);
  const now = useRef(corners);
  const dot = (on: boolean) => `block h-4 w-4 rounded-full border-2 border-white shadow ${on ? "bg-ink" : "bg-white/85 ring-1 ring-black/25"}`;
  const btn = "pointer-events-auto absolute flex h-11 w-11 items-center justify-center";
  const at: Record<Side | Corner, string> = {
    top: "left-1/2 top-0 -ml-[22px] -mt-[22px]",
    bottom: "left-1/2 bottom-0 -ml-[22px] -mb-[22px]",
    left: "left-0 top-1/2 -ml-[22px] -mt-[22px]",
    right: "right-0 top-1/2 -mr-[22px] -mt-[22px]",
    tl: "left-0 top-0 -ml-[22px] -mt-[22px]",
    tr: "right-0 top-0 -mr-[22px] -mt-[22px]",
    bl: "left-0 bottom-0 -ml-[22px] -mb-[22px]",
    br: "right-0 bottom-0 -mr-[22px] -mb-[22px]",
  };
  return (
    <div role="group" aria-label="꾸밈 자리" data-decor={uid} className="pointer-events-none absolute inset-0 z-30">
      {decor.place === "center"
        ? SIDES.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={decor.side === s.id}
              aria-label={s.label}
              title={s.label}
              className={`${btn} ${at[s.id]}`}
              onClick={(e) => {
                e.stopPropagation();
                onMove({ ...decor, side: s.id });
              }}
            >
              <span className={dot(decor.side === s.id)} />
            </button>
          ))
        : CORNERS.map((c) => {
            const on = corners.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                aria-label={c.label}
                title={c.label}
                className={`${btn} ${at[c.id]}`}
                onClick={(e) => {
                  e.stopPropagation();
                  const cur = now.current;
                  const next = cur.includes(c.id) ? cur.filter((x) => x !== c.id) : [...cur, c.id];
                  if (!next.length) return; // 최소 1개
                  now.current = next;
                  setCorners(next);
                  onMove({ ...decor, corners: next });
                }}
              >
                <span className={dot(on)} />
              </button>
            );
          })}
    </div>
  );
}
