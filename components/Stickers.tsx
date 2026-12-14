// 🏷️ 스티커 · 🎀 테이프 그림 (slices S25b ② · decisions D28 · D39)
// - 그림 = 직접 그린 단순 그림(SVG) + 기기 이모지. OpenMoji는 쓰지 않아요 (출처 표시가 번거로움)
// - 모든 그림은 viewBox라서 크기를 바꾸면 같이 커지고 작아져요

import { useId, useLayoutEffect, useMemo, useRef } from "react";
import { SHAPE_NAMES } from "@/lib/shapeNames";
import { paintParts } from "./StickerTint";
import { isMine, myThing, useMyThings } from "@/lib/myThings";
import { OFFICE, SlotText, layoutOf, officeOf, wordWidth, type Slot } from "./OfficeStickers";
import type { Brush, Dash, InkItem, LineStyle, ShapeItem, StampFrame, StickerItem, TapeItem, TapePattern } from "@/lib/types";

type Group = "회사 생활" | "업무 메모" | "먼슬리" | "데일리" | "타임테이블" | "습관" | "독서 노트" | "영수증 · 정산" | "회의용" | "일상용" | "도장" | "내 것";

export interface StickerDef {
  name: string;
  label: string;
  group: Group;
  w: number; // 처음 크기 (보드 칸)
  h: number;
  emoji?: string; // 기기 이모지
  free?: boolean; // 비율 안 지키고 늘리기 (형광펜 밑줄)
  toggle?: boolean; // 누르면 ☐ ↔ ☑
  picture?: string; // 내 스티커 그림 주소 (D100)
  rubber?: [string, string]; // 🔖 결재 도장 [글자, 색] (D90)
  slots?: Slot[]; // ✍️ 눌러서 고치는 글 칸 (D101)
}

const E = (name: string, emoji: string, label: string, group: Group): StickerDef => ({ name, emoji, label, group, w: 90, h: 90 });

/** 🔖 도장 (D90) — 스티커 상자에는 안 나오고 도장 도구에서만 골라요 */
const R = (name: string, label: string, color: string): StickerDef => ({ name, label, group: "도장", w: 88, h: 88, rubber: [label, color], slots: [{ x: 12, y: 28, w: 64, h: 32, size: 26, init: label, max: 4, weight: 900 }] });
/** 숫자 · 글자 라벨 */
const B = (name: string, label: string, init: string): StickerDef => ({ name, label, group: "회의용", w: 70, h: 70, slots: [{ x: 11, y: 15, w: 48, h: 44, size: 37.8, init, max: 6, weight: 800, color: "#ffffff" }] });
export const STAMPS: StickerDef[] = [
  R("st-ok", "확정", "#dc2626"),
  R("st-fix", "수정", "#ea580c"),
  R("st-hold", "보류", "#2563eb"),
  R("st-drop", "탈락", "#525252"),
  R("st-done", "완료", "#15803d"),
  R("st-own", "내 도장", "#dc2626"),
  E("st-good", "👍", "좋아요", "도장"),
  E("st-heart", "❤️", "마음에 들어요", "도장"),
  E("st-star", "⭐", "중요해요", "도장"),
  E("st-eyes", "👀", "봤어요", "도장"),
  E("st-ask", "❓", "궁금해요", "도장"),
  { name: "st-dot", label: "투표 점", group: "도장", w: 60, h: 60 },
];
/** 도장 테두리 모양 (D92). 100 × 100 칸 안의 길 */
const corners = (n: number, r: (i: number) => number, from: number) =>
  `M${Array.from({ length: n }, (_, i) => {
    const a = ((from + (360 / n) * i) * Math.PI) / 180;
    return `${(50 + r(i) * Math.cos(a)).toFixed(1)} ${(50 + r(i) * Math.sin(a)).toFixed(1)}`;
  }).join("L")}Z`;
export const STAMP_FRAMES: { id: StampFrame; label: string; d: string; fit: number; mid?: number }[] = [
  { id: "circle", label: "원", d: "M5 50a45 45 0 1 0 90 0a45 45 0 1 0 -90 0Z", fit: 1 },
  { id: "square", label: "네모", d: "M8 8H92V92H8Z", fit: 1.15 },
  { id: "round", label: "둥근 네모", d: "M26 8H74A18 18 0 0 1 92 26V74A18 18 0 0 1 74 92H26A18 18 0 0 1 8 74V26A18 18 0 0 1 26 8Z", fit: 1.12 },
  { id: "star", label: "별", d: corners(10, (i) => (i % 2 ? 30 : 50), -90), fit: 0.68, mid: 3 }, // 글자는 가운데 넓은 곳에
  { id: "heart", label: "하트", d: "M50 92C20 72 5 55 5 34A23 23 0 0 1 50 24A23 23 0 0 1 95 34C95 55 80 72 50 92Z", fit: 0.85, mid: -4 },
  { id: "hexagon", label: "육각", d: corners(6, () => 48, 0), fit: 1 },
  { id: "octagon", label: "팔각", d: corners(8, () => 48, 22.5), fit: 1 },
  { id: "none", label: "테두리 없음 (내용만)", d: "", fit: 1.4 },
];
const frameOf = (id?: StampFrame) => STAMP_FRAMES.find((f) => f.id === id) ?? STAMP_FRAMES[0];
/** 눈에 보이는 글자로 나누기: 이모지 하나 = 한 글자 (👨‍👩‍👧 · 🇰🇷 · ❤️도) */
export const letters = (s: string): string[] => ("Segmenter" in Intl ? [...new Intl.Segmenter("ko", { granularity: "grapheme" }).segment(s)].map((g) => g.segment) : [...s]);
/** 도장 기본색: 결재 도장 다섯 색 + 보라 */
export const STAMP_COLORS: [string, string][] = [
  ["#dc2626", "빨강"],
  ["#ea580c", "주황"],
  ["#2563eb", "파랑"],
  ["#15803d", "초록"],
  ["#525252", "먹색"],
  ["#7c3aed", "보라"],
];
/** 색을 바꿀 수 있는 도장 (이모지는 안 돼요) */
export const isInkStamp = (name: string) => isStamp(name) && !stickerOf(name).emoji;
export const isStamp = (name: string) => name.startsWith("st-");

export const STICKERS: StickerDef[] = [
  ...OFFICE.map(({ name, label, group, w, h, slots }): StickerDef => ({ name, label, group, w, h, slots })), // 💼 (D101)
  // 회의용 (D28)
  E("ok", "✅", "결정", "회의용"),
  E("no", "❌", "탈락", "회의용"),
  E("ask", "❓", "질문", "회의용"),
  E("star", "⭐", "중요", "회의용"),
  E("warn", "⚠️", "주의", "회의용"),
  E("redo", "🔁", "수정 필요", "회의용"),
  { name: "vote", label: "투표 점", group: "회의용", w: 44, h: 44 },
  B("n1", "1번", "1"),
  B("n2", "2번", "2"),
  B("n3", "3번", "3"),
  B("la", "A 라벨", "A"),
  B("lb", "B 라벨", "B"),
  E("due", "📅", "마감", "회의용"),
  E("who", "👤", "이름표", "회의용"),
  // 일상용 (D28)
  { name: "date", label: "날짜 도장", group: "일상용", w: 190, h: 100, slots: [{ x: 22, y: 45, w: 146, h: 34, size: 28, init: "", max: 16, weight: 800, color: "#dc2626" }] },
  { name: "check", label: "체크칸 (누르면 ☑)", group: "일상용", w: 70, h: 70, toggle: true },
  { name: "arrow", label: "화살표", group: "일상용", w: 220, h: 70 },
  { name: "pig", label: "돼지꼬리 화살표", group: "일상용", w: 240, h: 130 },
  { name: "mark", label: "형광펜 밑줄", group: "일상용", w: 300, h: 40, free: true },
  E("sun", "☀️", "맑음", "일상용"),
  E("cloud", "☁️", "흐림", "일상용"),
  E("rain", "🌧️", "비", "일상용"),
  E("happy", "😀", "좋아요", "일상용"),
  E("soso", "😐", "그저 그래요", "일상용"),
  E("sad", "😢", "슬퍼요", "일상용"),
  E("coffee", "☕", "커피", "일상용"),
  E("idea", "💡", "아이디어", "일상용"),
  E("love", "❤️", "좋아함", "일상용"),
  E("spark", "✨", "반짝", "일상용"),
];

export const STICKER_GROUPS: Group[] = ["회사 생활", "업무 메모", "먼슬리", "데일리", "타임테이블", "습관", "독서 노트", "영수증 · 정산", "회의용", "일상용"];

const byName = new Map([...STICKERS, ...STAMPS].map((s) => [s.name, s]));
export const stickerOf = (name: string): StickerDef => {
  if (!isMine(name)) return byName.get(name) ?? STICKERS[0];
  const t = myThing(name); // ＋ 내 스티커 (D100)
  return { name, label: t?.name ?? "내", group: "내 것", w: t?.w ?? 90, h: t?.h ?? 90, picture: t?.url ?? "" };
};

type Grid = Pick<StickerItem, "rows" | "cols" | "cells" | "date" | "tints">;
/** ✍️ 지금 글 칸들. 표는 줄 높이 · 칸 너비 · 정렬을 따라가요 (D105) */
export function slotsOf(it: Grid & Pick<StickerItem, "name">): Slot[] {
  const office = officeOf.get(it.name);
  return office ? layoutOf(office, it).slots : (stickerOf(it.name).slots ?? []);
}
/** 붙일 때 날짜를 기억하는 스티커 */
export const isDated = (name: string) => name === "date" || !!officeOf.get(name)?.dated;

/** ✍️ 지금 보이는 글씨, 글 칸 차례대로 (D101) */
export function wordsOf(it: Grid & Pick<StickerItem, "name" | "words" | "text">): string[] {
  const first = slotsOf(it).map((x) => (it.name === "date" ? (it.date ?? today()) : it.name === "st-own" ? it.text || "도장" : x.init));
  return first.map((w, i) => (isStamp(it.name) ? it.words?.[i] || w : (it.words?.[i] ?? w))); // 도장은 비우면 처음 글
}
/** 💼 회사 스티커의 색 */
export const mainColor = (it: Pick<StickerItem, "name" | "color">) => it.color ?? officeOf.get(it.name)?.color ?? stickerOf(it.name).rubber?.[1] ?? INK;

/** 오늘 날짜 "2026.12.12" (📆 날짜 도장은 붙인 날을 기억해요) */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

const INK = "#262626";

// ---------- ✏️ 색연필 · 보드마카 (D40) ----------

/** 선 색 6가지 (펜 · 선 막대) */
export const INK_COLORS: [string, string][] = [
  ["#262626", "검정"],
  ["#dc2626", "빨강"],
  ["#2563eb", "파랑"],
  ["#16a34a", "초록"],
  ["#ea580c", "주황"],
  ["#7c3aed", "보라"],
];

/** 형광펜 밑줄 색 6가지 */
export const MARK_COLORS: [string, string][] = [
  ["#facc15", "노랑"],
  ["#f472b6", "분홍"],
  ["#4ade80", "연두"],
  ["#60a5fa", "하늘"],
  ["#fb923c", "주황"],
  ["#c084fc", "보라"],
];

export const BRUSHES: [Brush, string][] = [
  ["pencil", "색연필"],
  ["marker", "보드마카"],
  ["ballpoint", "볼펜"],
  ["brushpen", "붓펜"],
  ["highlighter", "형광펜"],
];

/** 붓에 맞는 색 6가지 (하이라이터는 형광색) */
export const colorsOf = (brush: Brush) => (brush === "highlighter" ? MARK_COLORS : INK_COLORS);

/** 선 모양을 고를 수 있는 스티커 (화살표 · 🐷 · 밑줄) */
export const LINE_STICKERS = new Set(["arrow", "pig", "mark"]);

/**
 * 색연필 느낌 필터: 가장자리를 살짝 흔들고(거칠거칠), 종이결처럼 군데군데 비치게 해요.
 * 무늬 크기는 그림 안 단위라 보드를 줄이면 같이 줄어요.
 */
function PencilFilter({ id, area }: { id: string; area?: { x: number; y: number; width: number; height: number } }) {
  // 결: 가로로 길쭉한 거친 무늬(종이결) · 대부분 칠해지고 군데군데만 비쳐요
  return (
    // area = 칸을 직접: 똑바로 가로 · 세로인 선은 높이(너비)가 0이라 %로는 사라져요 (D81)
    <filter id={id} {...(area ? { filterUnits: "userSpaceOnUse", ...area } : { x: "-20%", y: "-20%", width: "140%", height: "140%" })}>
      <feTurbulence type="fractalNoise" baseFrequency="0.35 0.9" numOctaves="2" seed="7" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="2" xChannelSelector="R" yChannelSelector="G" result="rough" />
      <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  2.6 0 0 0 -0.45" result="grain" />
      <feComposite in="rough" in2="grain" operator="in" />
    </filter>
  );
}

/** 점 목록 → 부드러운 곡선 (가운데 점을 이어요) */
export function smoothPath(p: number[]): string {
  const n = (v: number) => Math.round(v * 10) / 10;
  if (p.length < 4) return `M${n(p[0])} ${n(p[1])} l0.1 0`;
  let d = `M${n(p[0])} ${n(p[1])}`;
  for (let i = 2; i < p.length - 2; i += 2) d += ` Q${n(p[i])} ${n(p[i + 1])} ${n((p[i] + p[i + 2]) / 2)} ${n((p[i + 1] + p[i + 3]) / 2)}`;
  return `${d} L${n(p[p.length - 2])} ${n(p[p.length - 1])}`;
}

/** 파선 · 점선 간격 (D81): 보이는 굵기에 맞춰요 */
export function dashOf(dash: Dash | undefined, width: number, flat = false): string | undefined {
  if (!dash) return undefined;
  if (flat) return dash === "dot" ? `${width * 0.5} ${width * 0.5}` : `${width * 1.6} ${width * 0.8}`; // 끝이 납작한 형광펜
  return dash === "dot" ? `0.1 ${width * 2.2}` : `${width * 2.6} ${width * 2.6}`;
}

/** 붓마다 선 속성 (색연필은 조금 가늘고 비치게, 보드마카는 굵고 진하게) */
function strokeOf(brush: LineStyle | Brush, color: string, width: number, filterId: string): React.SVGProps<SVGPathElement> {
  const base = { fill: "none", stroke: color, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  // 하이라이터: 넓고 비치는 납작한 선 · 겹쳐도 아래 글·그림이 보여요 (곱하기 섞기)
  if (brush === "highlighter") return { ...base, strokeWidth: width * 2.5, strokeLinecap: "butt", opacity: 0.45, style: { mixBlendMode: "multiply" } };
  if (brush === "pencil") return { ...base, strokeWidth: width, filter: `url(#${filterId})` };
  if (brush === "marker") return { ...base, strokeWidth: width * 1.5, opacity: 0.93 };
  // 볼펜: 가늘고 또렷한 선 (D41)
  if (brush === "ballpoint") return { ...base, strokeWidth: Math.max(width * 0.4, 1.5) };
  return { ...base, strokeWidth: width };
}

/**
 * 🖌️ 붓펜 (D74): 천천히 = 굵게 · 빨리 = 가늘게 · 끝은 뾰족하게.
 * 점 사이가 멀수록 빨리 그은 거라, 점 목록만으로 굵기를 정해요 (따로 저장 안 해요)
 */
export function brushPath(p: number[], size: number): string {
  const f = (v: number) => Math.round(v * 10) / 10;
  const dot = (x: number, y: number, r: number) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 1 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 1 ${f(-r * 2)} 0z`;
  const n = p.length / 2;
  if (n < 2) return dot(p[0], p[1], size * 0.7);
  // 점마다 굵기
  const wide: number[] = [];
  let w = size * 0.9;
  for (let i = 0; i < n; i++) {
    const j = Math.max(i, 1);
    const gap = Math.hypot(p[j * 2] - p[j * 2 - 2], p[j * 2 + 1] - p[j * 2 - 1]);
    w += (size * (1.7 - 1.25 * Math.min(gap / 26, 1)) - w) * 0.35;
    const tipIn = Math.min(1, 0.45 + i * 0.2);
    const tipOut = Math.min(1, 0.12 + (n - 1 - i) * 0.18);
    wide.push(w * tipIn * tipOut);
  }
  // 부드럽게 잇기: 점과 점 사이를 곡선으로 셋씩 나눠요
  const at = (i: number, k: number) => p[Math.max(0, Math.min(n - 1, i)) * 2 + k];
  const path: [number, number, number][] = [[p[0], p[1], wide[0]]];
  for (let i = 0; i < n - 1; i++)
    for (let s = 1; s <= 3; s++) {
      const t = s / 3;
      const c = (k: number) => {
        const [a, b, d, e] = [at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k)];
        return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t);
      };
      path.push([c(0), c(1), wide[i] + (wide[i + 1] - wide[i]) * t]);
    }
  let d = dot(...([path[0][0], path[0][1], path[0][2] / 2] as const));
  for (let i = 1; i < path.length; i++) {
    const [ax, ay, aw] = path[i - 1];
    const [bx, by, bw] = path[i];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const nx = (by - ay) / len / 2;
    const ny = (ax - bx) / len / 2;
    d += `M${f(ax + nx * aw)} ${f(ay + ny * aw)}L${f(bx + nx * bw)} ${f(by + ny * bw)}L${f(bx - nx * bw)} ${f(by - ny * bw)}L${f(ax - nx * aw)} ${f(ay - ny * aw)}z${dot(bx, by, Math.max(bw / 2, 0.2))}`;
  }
  return d;
}

/** ✏️ 손으로 그린 한 획 (보드 위 · 그리는 중 미리보기 같이 써요) */
export function InkArt({ brush, color, size, dash, closed, poly, fillColor, noLine, pts, vw, vh }: Pick<InkItem, "brush" | "color" | "size" | "dash" | "closed" | "poly" | "fillColor" | "noLine" | "pts" | "vw" | "vh">) {
  const fid = useId().replace(/:/g, "");
  const brushed = useMemo(() => (brush === "brushpen" ? brushPath(pts, size) : ""), [brush, pts, size]);
  const line = strokeOf(brush, color, size, fid);
  const d = poly ? `M${pts.map((v, i) => (i && i % 2 === 0 ? `L${v}` : v)).join(" ")}` : smoothPath(pts);
  const path = closed ? `${d}Z` : d;
  const area = useMemo(() => {
    if (brush !== "pencil") return undefined;
    const xs = pts.filter((_, i) => i % 2 === 0);
    const ys = pts.filter((_, i) => i % 2 === 1);
    const x = Math.min(...xs) - size - 4;
    const y = Math.min(...ys) - size - 4;
    return { x, y, width: Math.max(...xs) + size + 4 - x, height: Math.max(...ys) + size + 4 - y };
  }, [brush, pts, size]);
  return (
    <svg viewBox={`0 0 ${vw} ${vh}`} className="block h-full w-full overflow-visible" aria-hidden>
      {brush === "pencil" && (
        <defs>
          <PencilFilter id={fid} area={area} />
        </defs>
      )}
      {closed && fillColor && <path d={path} fill={fillColor} />}
      {noLine ? null : brushed ? <path d={brushed} fill={color} /> : <path d={path} {...line} strokeDasharray={dashOf(dash, Number(line.strokeWidth), brush === "highlighter")} />}
    </svg>
  );
}
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

/** 스티커 그림 하나 (보드 위 · 꾸미기 상자 미리보기 같이 써요) */
export function StickerArt({ name, on, date, line = "pen", color, text, frame, words: edited, checks, still, grid }: { name: string; on?: boolean; date?: string; line?: LineStyle; color?: string; text?: string; frame?: StampFrame; words?: string[]; checks?: number[]; still?: number; grid?: Grid }) {
  // still = 지금 쓰는 중인 글 칸 (그 자리는 쓰는 칸이 대신 보여 줘요)
  const fid = useId().replace(/:/g, "");
  // 🎨 조각마다 바꾼 색 (D109). 그릴 때마다 다시 입혀요 — 체크하거나 줄을 바꾸면 조각이 새로 생겨서
  const art = useRef<SVGSVGElement>(null);
  const tints = grid?.tints;
  useLayoutEffect(() => {
    if (art.current) paintParts(art.current, tints, checks);
  });
  useMyThings(); // 내 스티커를 꺼내 오면 다시 그려요
  const s = stickerOf(name);
  const words = wordsOf({ ...grid, name, words: edited, date, text }).map((w, i) => (i === still ? "" : w));
  const tap = s.slots?.[0] && <rect data-word={0} x="14" y="25" width="72" height="50" rx="4" fill="transparent" vectorEffect="non-scaling-stroke" />;
  const defs = line === "pencil" && (
    <defs>
      <PencilFilter id={fid} />
    </defs>
  );
  const svg = (vb: string, body: React.ReactNode, stretch = false) => (
    <svg ref={art} viewBox={vb} preserveAspectRatio={stretch ? "none" : "xMidYMid meet"} className="block h-full w-full overflow-visible" aria-hidden>
      {body}
    </svg>
  );
  if (s.picture !== undefined) {
    if (!s.picture) return <span className="block h-full w-full rounded-lg border border-dashed border-neutral-300" aria-hidden />;
    // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 그림
    return <img src={s.picture} alt="" draggable={false} className="block h-full w-full object-contain" />;
  }
  const office = officeOf.get(name);
  if (office) {
    const c = color ?? office.color;
    const t = layoutOf(office, { ...grid, date });
    return svg(
      `0 0 ${t.w} ${t.h}`,
      <>
        {office.art({ c, words: wordsOf({ ...grid, name, words: edited, date }), checks: checks ?? [], t, date })}
        {t.slots.map((slot, i) => (
          <SlotText key={i} slot={slot} text={words[i]} at={i} main={c} />
        ))}
      </>,
    );
  }
  if (s.emoji)
    return svg(
      "0 0 100 100",
      <text x="50" y="54" fontSize="78" textAnchor="middle" dominantBaseline="central" style={{ fontFamily: EMOJI_FONT }}>
        {s.emoji}
      </text>,
    );
  if (s.rubber) {
    // 🔖 고무도장: 겹테 + 굵은 글자, 잉크가 덜 묻은 것처럼 거칠게
    const word = letters(words[0]);
    const ink = color ?? s.rubber[1];
    const { d, fit, mid = 0 } = frameOf(frame);
    return svg(
      "0 0 100 100",
      <>
        <defs>
          {/* 잉크가 군데군데 덜 묻은 느낌. 작아도 글자는 또렷하게 */}
          <filter id={fid} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.16" numOctaves="2" seed="4" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="rough" />
            <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  4 0 0 0 -0.85" result="grain" />
            <feComposite in="rough" in2="grain" operator="in" />
          </filter>
        </defs>
        {d && <path d={d} fill="#fff" fillOpacity="0.92" />}
        <g filter={`url(#${fid})`}>
          {d && (
            <>
              <path d={d} fill="none" stroke={ink} strokeWidth="5.5" strokeLinejoin="round" />
              <path d={d} transform="translate(50 50) scale(0.84) translate(-50 -50)" fill="none" stroke={ink} strokeWidth="2.1" strokeLinejoin="round" />
            </>
          )}
          {/* 네 글자는 두 줄로 (인감처럼) */}
          {(word.length > 3 ? [word.slice(0, 2), word.slice(2)] : [word]).map((line, i, all) => (
            <text
              key={i}
              x="50"
              y={all.length > 1 ? 51 + mid + (i - 0.5) * 27 * fit : 51.5 + mid}
              fontSize={(all.length > 1 ? 26 : word.length > 2 ? 23 : word.length > 1 ? 32 : 46) * fit}
              fontWeight="900"
              fill={ink}
              textAnchor="middle"
              dominantBaseline="central"
              fontFamily={`Pretendard, system-ui, ${EMOJI_FONT}, sans-serif`}
            >
              {line.join("")}
            </text>
          ))}
        </g>
        {tap}
      </>,
    );
  }
  const badge = (text: string, fill: string, round: boolean) =>
    svg(
      "0 0 100 100",
      <>
        {round ? <circle cx="50" cy="50" r="44" fill={fill} /> : <rect x="8" y="8" width="84" height="84" rx="20" fill={fill} />}
        <text x="50" y="53" fontSize={Math.min(54, 68 / Math.max(wordWidth(text), 0.1))} fontWeight="800" fill="#fff" textAnchor="middle" dominantBaseline="central" fontFamily="system-ui, sans-serif">
          {text}
        </text>
        {tap}
      </>,
    );
  switch (name) {
    case "st-dot":
      return svg("0 0 100 100", <path d={frameOf(frame).d || STAMP_FRAMES[0].d} fill={color ?? STAMP_COLORS[0][0]} />);
    case "vote":
      return svg("0 0 100 100", <circle cx="50" cy="50" r="44" fill="#ef4444" />);
    case "n1":
    case "n2":
    case "n3":
      return badge(words[0], INK, true);
    case "la":
      return badge(words[0], "#2563eb", false);
    case "lb":
      return badge(words[0], "#db2777", false);
    case "check":
      return svg(
        "0 0 100 100",
        <>
          <rect x="10" y="10" width="80" height="80" rx="14" fill="#fff" stroke={INK} strokeWidth="7" />
          {on && <path d="M26 52 L44 70 L78 30" fill="none" stroke="#16a34a" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />}
        </>,
      );
    case "date":
      return svg(
        "0 0 190 100",
        <g transform="rotate(-4 95 50)" fill="#dc2626">
          <rect x="8" y="10" width="174" height="80" rx="12" fill="none" stroke="#dc2626" strokeWidth="5" />
          <rect x="16" y="18" width="158" height="64" rx="8" fill="none" stroke="#dc2626" strokeWidth="1.5" />
          <text x="95" y="36" fontSize="14" fontWeight="700" letterSpacing="4" textAnchor="middle" dominantBaseline="central" fontFamily="system-ui, sans-serif">
            DATE
          </text>
          <text x="95" y="62" fontSize={Math.min(28, 150 / Math.max(wordWidth(words[0]), 0.1))} fontWeight="800" textAnchor="middle" dominantBaseline="central" fontFamily="ui-monospace, monospace">
            {words[0]}
          </text>
          <rect data-word={0} x="22" y="45" width="146" height="34" rx="4" fill="transparent" vectorEffect="non-scaling-stroke" />
        </g>,
      );
    case "arrow": {
      const st = strokeOf(line, color ?? INK, 6, fid);
      return svg(
        "0 0 220 70",
        <>
          {defs}
          <path d="M10 42 C 60 30, 130 48, 200 34" {...st} />
          <path d="M176 16 L 202 34 L 178 54" {...st} />
        </>,
      );
    }
    case "pig": {
      // 🐷 꼬불 고리가 하나 있는 손그림 화살표 (사용자 요청, D39)
      const st = strokeOf(line, color ?? INK, 6, fid);
      return svg(
        "0 0 240 130",
        <>
          {defs}
          <path d="M10 100 C 50 104, 84 96, 106 78 C 128 60, 132 28, 112 22 C 90 16, 82 52, 108 70 C 140 92, 180 84, 222 62" {...st} />
          <path d="M196 52 L 224 61 L 206 86" {...st} />
        </>,
      );
    }
    case "mark": {
      const c = color ?? MARK_COLORS[0][0];
      if (line === "pen")
        // 형광펜: 비치는 넓은 띠
        return svg("0 0 300 40", <path d="M4 12 Q 150 2 296 9 L 293 31 Q 150 39 7 30 Z" fill={c} opacity="0.55" />, true);
      // 색연필 · 보드마카 밑줄: 손으로 그은 선 (색연필은 두 번 겹쳐 그어요)
      return svg(
        "0 0 300 40",
        <>
          {defs}
          <path d="M8 22 Q 150 14 292 19" {...strokeOf(line, c, 10, fid)} />
          {line === "pencil" && <path d="M14 27 Q 150 21 286 25" {...strokeOf(line, c, 7, fid)} />}
        </>,
        true,
      );
    }
    default:
      return null;
  }
}

// ---------- 🎀 테이프 ----------

export const TAPE_PATTERNS: [TapePattern, string][] = [
  ["solid", "단색"],
  ["stripe", "줄무늬"],
  ["check", "체크"],
  ["dot", "땡땡이"],
];

export const TAPE_COLORS: [string, string][] = [
  ["#F9A8D4", "분홍"],
  ["#93C5FD", "하늘"],
  ["#FDE68A", "노랑"],
  ["#86EFAC", "연두"],
  ["#C4B5FD", "보라"],
];

export const TAPE_W = 220;
export const TAPE_H = 48;

/** 테이프 겉모양: 반투명 + 무늬 + 양 끝 톱니. s = 1칸이 몇 px인지 */
export function tapeStyle(pattern: TapePattern, color: string, s: number, h: number): React.CSSProperties {
  const u = Math.max(8 * s, 2); // 무늬 한 칸
  const w = "rgba(255,255,255,0.55)";
  const bg =
    pattern === "stripe"
      ? `repeating-linear-gradient(45deg, ${color} 0 ${u}px, ${w} ${u}px ${u * 2}px), ${color}`
      : pattern === "check"
        ? `linear-gradient(90deg, ${w} 50%, transparent 0) 0 0/${u * 2}px ${u * 2}px, linear-gradient(${w} 50%, transparent 0) 0 0/${u * 2}px ${u * 2}px, ${color}`
        : pattern === "dot"
          ? `radial-gradient(circle, ${w} ${u * 0.35}px, transparent ${u * 0.35 + 0.5}px) 0 0/${u * 1.6}px ${u * 1.6}px, ${color}`
          : color;
  // 양 끝을 톱니처럼 (손으로 찢은 느낌)
  const teeth = Math.max(3, Math.round(h / (10 * s || 1)));
  const t = Math.max(3 * s, 1.5);
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= teeth; i++) {
    const y = `${(i / teeth) * 100}%`;
    left.push(`${i % 2 ? t : 0}px ${y}`);
    right.unshift(`calc(100% - ${i % 2 ? t : 0}px) ${y}`);
  }
  return { background: bg, opacity: 0.85, clipPath: `polygon(${[...left, ...right].join(",")})` };
}

/** 보드 위 칸에 붙일 이름 (화면 읽기용) */
export function decorLabel(it: StickerItem | TapeItem | InkItem | ShapeItem): string {
  if (it.type === "shape") return `${SHAPE_NAMES[it.kind]} 도형`;
  if (it.type === "ink") return `${BRUSHES.find(([b]) => b === it.brush)?.[1] ?? ""} 그림`;
  if (it.type === "tape") return `${TAPE_PATTERNS.find(([p]) => p === it.pattern)?.[1] ?? ""} 테이프`;
  const s = stickerOf(it.name);
  if (s.toggle) return `체크칸 ${it.on ? "☑" : "☐"}`;
  if (s.name === "date") return `날짜 도장 ${wordsOf(it)[0]}`;
  if (isStamp(s.name)) return `${it.words || (s.name === "st-own" && it.text) ? wordsOf(it)[0] : s.label} 도장`;
  if (it.words) return `${it.words.find(Boolean) ?? s.label} 스티커`;
  return `${s.label} 스티커`;
}
