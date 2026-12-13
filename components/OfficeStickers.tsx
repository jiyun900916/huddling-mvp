// 💼 회사 생활 스티커 · 글 칸 (slices S65 · decisions D101)
// - 그림은 모두 여기서 직접 그린 도형이에요. 남의 그림 · 캐릭터 · 브랜드 · 글꼴 파일은 안 썼어요
// - 글 칸(slot) = 눌러서 고치는 글씨 자리. 글이 길면 칸에 맞춰 저절로 작아져요

import type { StickerItem } from "@/lib/types";

export interface Slot {
  x: number; // 칸 자리 (스티커 처음 크기 기준)
  y: number;
  w: number;
  h: number;
  size: number; // 가장 큰 글씨
  init: string; // 처음 글
  max: number; // 글자 수
  weight?: number;
  color?: string; // 없으면 검정. "main" = 스티커 색 · "on" = 스티커 색 위에서 잘 보이는 색
  align?: "left" | "center" | "right";
  v?: "top" | "middle" | "bottom"; // 위아래 자리. 없으면 가운데
  wrap?: boolean; // 칸이 높으면 여러 줄로 (표 칸)
}

export interface OfficeDef {
  name: string;
  label: string;
  group: "회사 생활" | "업무 메모" | "먼슬리" | "데일리" | "타임테이블" | "습관" | "독서 노트" | "영수증 · 정산";
  w: number;
  h: number;
  color: string;
  slots: Slot[];
  table?: Table; // ▦ 줄 높이 · 칸 너비를 바꿀 수 있는 표 (D105)
  tick?: "fill" | "one"; // 누르면: 거기까지 모두(별점) · 하나만(기분). 없으면 하나씩 켜고 끄기 (D108)
  dated?: "month" | "day"; // 📅 붙인 날의 달력 (D106)
  art: (a: { c: string; words: string[]; checks: number[]; t: Layout; date?: string }) => React.ReactNode;
}

/** ▦ 표: 제목 글 칸(slots) 다음에 [줄머리 글] · [칸 글]이 왼쪽 위부터 차례로 이어져요 */
interface Table {
  top: number; // 첫 줄이 시작하는 높이
  pad: number; // 마지막 줄 아래 빈 자리
  x0: number;
  cols: number[];
  rows: number[];
  heads?: { y: number; h: number; size: number; init: string[] }; // 세로줄 이름 (월 · 화 …)
  init: string[][];
  cell: (col: number) => Pick<Slot, "size" | "max"> & Partial<Slot>;
  marks?: number; // 한 줄에 든 ☐ 개수 (없으면 1)
  inset?: number; // 칸 위쪽에 비워 둘 높이 (달력의 날짜 숫자)
}
type Grid = Partial<Pick<StickerItem, "rows" | "cols" | "cells" | "date">>;
export interface Layout {
  w: number;
  h: number;
  slots: Slot[];
  xs: number[]; // 세로줄 자리 (칸 개수 + 1)
  ys: number[]; // 가로줄 자리
  first: number; // 첫 칸의 글 칸 번호
}

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
/** "2026.12.13" · "2026.12" → 그 달. 없으면 이번 달 */
export function monthOf(date?: string) {
  const now = new Date();
  const [y, m, d] = (date ?? "").split(".").map(Number);
  const year = y || now.getFullYear();
  const month = m || now.getMonth() + 1;
  const start = new Date(year, month - 1, 1).getDay();
  const days = new Date(year, month, 0).getDate();
  return { year, month, day: d || now.getDate(), start, days, weeks: Math.ceil((start + days) / 7) };
}

export const ROW_MIN = 16;
export const COL_MIN = 24;

/** 지금 모습의 글 칸 · 줄 자리. 표가 아니면 처음 그대로 */
export function layoutOf(def: OfficeDef, g: Grid = {}): Layout {
  const mon = def.dated ? monthOf(g.date) : null;
  const title = def.slots.map((s, i): Slot => {
    if (!mon) return s;
    if (def.dated === "month") return i ? s : { ...s, init: `${mon.year}년 ${mon.month}월` };
    return { ...s, init: [`${mon.month}월`, String(mon.day), `${WEEK[new Date(mon.year, mon.month - 1, mon.day).getDay()]}요일`][i] ?? s.init };
  });
  const t = def.table;
  if (!t) return { w: def.w, h: def.h, slots: title, xs: [], ys: [], first: 0 };
  const cols = g.cols?.length === t.cols.length ? g.cols : t.cols;
  const rows = mon ? Array.from({ length: mon.weeks }, (_, i) => g.rows?.[i] ?? t.rows[0]) : (g.rows ?? t.rows);
  const add = (from: number, list: number[]) => list.reduce((p, n) => [...p, p[p.length - 1] + n], [from]);
  const xs = add(t.x0, cols);
  const ys = add(t.top, rows);
  const raw: Slot[] = [
    ...title,
    ...(t.heads?.init ?? []).map((init, c): Slot => ({ x: xs[c] + 3, y: t.heads!.y, w: cols[c] - 6, h: t.heads!.h, size: t.heads!.size, init, max: 8, weight: 800, color: "on" })),
    ...rows.flatMap((h, r) => cols.map((w, c): Slot => ({ x: xs[c] + 4, y: ys[r] + 3 + (t.inset ?? 0), w: w - 8, h: h - 6 - (t.inset ?? 0), init: t.init[r]?.[c] ?? "", wrap: true, weight: 600, ...t.cell(c) }))),
  ];
  const slots = raw.map((s, i): Slot => (g.cells?.[i] ? { ...s, align: g.cells[i].a ?? s.align, v: g.cells[i].v ?? s.v } : s));
  return { w: def.w, h: ys[ys.length - 1] + t.pad, slots, xs, ys, first: title.length + (t.heads?.init.length ?? 0) };
}

const INK = "#262626";
const LINE = "#d4d4d4";
const FONT = '"Pretendard Variable", Pretendard, system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

/** 처음 색 6가지 + 먹색 (한국어 이름) */
export const OFFICE_COLORS: [string, string][] = [
  ["#ef4444", "빨강"],
  ["#f97316", "주황"],
  ["#facc15", "노랑"],
  ["#22c55e", "초록"],
  ["#3b82f6", "파랑"],
  ["#8b5cf6", "보라"],
  ["#404040", "먹색"],
];

/** 글 너비 어림 (글씨 크기 1일 때). 재지 않고 셈해서 어디서나 똑같이 보여요 [가정] */
export function wordWidth(s: string): number {
  let t = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    t += c === 32 ? 0.3 : c > 0xffff || (c >= 0x2600 && c <= 0x27bf) ? 1.3 : c >= 0x1100 ? 0.93 : /[mwMW@%]/.test(ch) ? 0.9 : /[A-Z]/.test(ch) ? 0.7 : /[ilI.,:;'|!]/.test(ch) ? 0.32 : 0.6;
  }
  return t;
}
export const fitSize = (slot: Slot, text: string) => Math.min(slot.size, slot.w / Math.max(wordWidth(text), 0.1));

/** 칸 너비에 맞춰 줄 나누기: 띄어쓰기에서 먼저, 안 되면 글자에서 */
function wrapText(text: string, width: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/(?<= )/)) {
    if (wordWidth((line + word).trimEnd()) <= width) {
      line += word;
      continue;
    }
    if (line) out.push(line.trimEnd());
    line = "";
    for (const ch of word) {
      if (line && wordWidth(line + ch) > width) {
        out.push(line);
        line = "";
      }
      line += ch;
    }
  }
  return [...out, line.trimEnd()];
}
const GAP = 1.25; // 줄 간격
/** 글 칸에 들어가는 가장 큰 글씨와 줄들 */
export function fitLines(slot: Slot, text: string): { size: number; lines: string[] } {
  if (slot.wrap)
    for (let size = slot.size; size >= 9; size--) {
      const lines = wrapText(text, slot.w / size);
      if (lines.length * size * GAP <= slot.h + 2) return { size, lines };
    }
  return { size: fitSize(slot, text), lines: [text] };
}

/** 바탕색 위에서 잘 보이는 글씨색 */
export function inkOn(bg: string): string {
  const n = parseInt(bg.replace("#", "").slice(0, 6), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 165 ? INK : "#ffffff";
}
export const slotInk = (slot: Slot, main: string) => (slot.color === "main" ? main : slot.color === "on" ? inkOn(main) : (slot.color ?? INK));

/** 글 칸 하나. 투명한 네모가 누르는 자리예요 */
export function SlotText({ slot, text, at, main }: { slot: Slot; text: string; at: number; main: string }) {
  const { size, lines } = fitLines(slot, text);
  const [x, anchor] = slot.align === "left" ? [slot.x, "start" as const] : slot.align === "right" ? [slot.x + slot.w, "end" as const] : [slot.x + slot.w / 2, "middle" as const];
  const lh = size * GAP;
  const y0 = slot.v === "top" ? slot.y + lh / 2 : slot.v === "bottom" ? slot.y + slot.h - lh * (lines.length - 0.5) : slot.y + slot.h / 2 - (lh * (lines.length - 1)) / 2;
  return (
    <g data-word={at}>
      <rect x={slot.x} y={slot.y} width={slot.w} height={slot.h} rx="4" fill="transparent" vectorEffect="non-scaling-stroke" />
      {lines.map((line, i) => (
        <text key={i} x={x} y={y0 + i * lh} fontSize={size} fontWeight={slot.weight ?? 700} fill={slotInk(slot, main)} textAnchor={anchor} dominantBaseline="central" style={{ fontFamily: FONT }}>
          {line}
        </text>
      ))}
    </g>
  );
}

/** ☐ 칸 하나 */
function Box({ at, x, y, s = 22, on, c }: { at: number; x: number; y: number; s?: number; on: boolean; c: string }) {
  return (
    <g data-check={at}>
      <rect x={x - 5} y={y - 5} width={s + 10} height={s + 10} fill="transparent" />
      <rect x={x} y={y} width={s} height={s} rx="6" fill={on ? c : "#fff"} stroke={on ? c : "#a3a3a3"} strokeWidth="2.5" />
      {on && <path d={`M${x + s * 0.25} ${y + s * 0.52}l${s * 0.18} ${s * 0.2}l${s * 0.34} ${-s * 0.42}`} fill="none" stroke={inkOn(c)} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
    </g>
  );
}

function DayText({ x, y, size, ink, children }: { x: number; y: number; size: number; ink: string; children: React.ReactNode }) {
  return (
    <text x={x} y={y} fontSize={size} fontWeight="700" fill={ink} textAnchor="middle" dominantBaseline="central" style={{ fontFamily: FONT }}>
      {children}
    </text>
  );
}

/** 글 속 첫 숫자를 0 ~ 100으로 (배터리 · 막대가 글을 따라 차요) */
const percent = (s: string, none: number) => {
  const m = /\d+/.exec(s);
  return m ? Math.min(100, Number(m[0])) : none;
};

const sheet = (w: number, h: number, c: string, head = 0) => (
  <>
    <rect x="3" y="3" width={w - 6} height={h - 6} rx="14" fill="#fff" stroke={LINE} strokeWidth="2" />
    {head > 0 && <path d={`M3 17a14 14 0 0 1 14 -14h${w - 34}a14 14 0 0 1 14 14v${head - 14}h${6 - w}z`} fill={c} />}
  </>
);

const burst = Array.from({ length: 32 }, (_, i) => {
  const a = (i / 32) * Math.PI * 2;
  const r = i % 2 ? 0.86 : 1;
  return `${(110 + 106 * r * Math.cos(a)).toFixed(1)} ${(65 + 61 * r * Math.sin(a)).toFixed(1)}`;
}).join("L");

/** 이름 · 내용 두 칸짜리 표 */
const form = (init: [string, string][], top: number, gap: number, w: number, pad: number): Table => ({
  top,
  pad,
  x0: 12,
  cols: [66, w - 90],
  rows: init.map(() => gap),
  init,
  cell: (c) => (c ? { size: 19, max: 80, align: "left" } : { size: 17, max: 12, align: "left", color: "#737373" }),
});
const rules = (t: Layout) => (
  <g data-part="rule">
    {t.ys.slice(1, -1).map((y, i) => <path key={i} d={`M16 ${y}H${t.w - 16}`} stroke="#e5e5e5" strokeWidth="2" />)}
  </g>
);

/** 📅 날짜마다 [날짜, 가로 몇 번째, 세로 몇 번째] */
const daysOf = (date?: string) => {
  const m = monthOf(date);
  return Array.from({ length: m.days }, (_, i): [number, number, number] => [i + 1, (m.start + i) % 7, Math.floor((m.start + i) / 7)]);
};
const dayInk = (col: number) => (col === 0 ? "#dc2626" : col === 6 ? "#2563eb" : INK);

export const OFFICE: OfficeDef[] = [
  // ---------- 회사 생활 ----------
  {
    name: "of-urgent", label: "급해요", group: "회사 생활", w: 220, h: 130, color: "#ef4444",
    slots: [{ x: 36, y: 38, w: 148, h: 54, size: 42, init: "급해요!", max: 10, weight: 900, color: "on" }],
    art: ({ c }) => (
      <>
        <path d={`M${burst}Z`} fill={c} stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
        <ellipse cx="110" cy="65" rx="82" ry="43" fill="none" stroke={inkOn(c)} strokeOpacity="0.55" strokeWidth="2" strokeDasharray="5 5" />
      </>
    ),
  },
  {
    name: "of-dday", label: "마감 D-day 달력", group: "회사 생활", w: 160, h: 170, color: "#ef4444",
    slots: [
      { x: 20, y: 28, w: 120, h: 32, size: 24, init: "마감", max: 10, color: "on" },
      { x: 16, y: 74, w: 128, h: 80, size: 62, init: "D-3", max: 8, weight: 900 },
    ],
    art: ({ c }) => (
      <>
        <rect x="5" y="17" width="150" height="148" rx="16" fill="#fff" stroke={INK} strokeWidth="4" />
        <path d="M7 33a14 14 0 0 1 14-14h118a14 14 0 0 1 14 14v33H7z" fill={c} />
        {[46, 114].map((x) => <rect key={x} x={x - 5} y="5" width="10" height="25" rx="5" fill="#fff" stroke={INK} strokeWidth="3.5" />)}
      </>
    ),
  },
  {
    name: "of-meeting", label: "회의 중 문걸이", group: "회사 생활", w: 150, h: 220, color: "#3b82f6",
    slots: [
      { x: 16, y: 104, w: 118, h: 46, size: 36, init: "회의 중", max: 10, weight: 900, color: "on" },
      { x: 22, y: 164, w: 106, h: 30, size: 19, init: "2:00 ~ 3:00", max: 16 },
    ],
    art: ({ c }) => (
      <>
        <path fillRule="evenodd" d="M24 5h102a18 18 0 0 1 18 18v174a18 18 0 0 1 -18 18H24a18 18 0 0 1 -18 -18V23a18 18 0 0 1 18 -18zM75 24a28 28 0 1 0 0 56a28 28 0 1 0 0 -56z" fill={c} stroke="#fff" strokeWidth="4" />
        <rect x="18" y="160" width="114" height="38" rx="19" fill="#fff" />
      </>
    ),
  },
  {
    name: "of-wait", label: "컨펌 대기 모래시계", group: "회사 생활", w: 250, h: 84, color: "#facc15",
    slots: [{ x: 78, y: 20, w: 150, h: 44, size: 28, init: "컨펌 대기 중", max: 14, weight: 800 }],
    art: ({ c }) => (
      <>
        <rect x="4" y="6" width="242" height="72" rx="36" fill="#fff" stroke={c} strokeWidth="6" />
        <circle cx="40" cy="42" r="28" fill={c} />
        <path d="M29 24h22M29 60h22M31 25c0 11 18 11 18 17s-18 6-18 17M49 25c0 11-18 11-18 17s18 6 18 17" fill="none" stroke={inkOn(c)} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M34 57c1-5 11-5 12 0z" fill={inkOn(c)} />
      </>
    ),
  },
  {
    name: "of-ok", label: "확인했습니다 말풍선", group: "회사 생활", w: 250, h: 104, color: "#22c55e",
    slots: [{ x: 62, y: 18, w: 168, h: 46, size: 27, init: "확인했습니다", max: 18, weight: 800, color: "on" }],
    art: ({ c }) => (
      <>
        <path d="M26 5h198a21 21 0 0 1 21 21v30a21 21 0 0 1 -21 21h-12l7 21l-32 -21H26a21 21 0 0 1 -21 -21V26a21 21 0 0 1 21 -21z" fill={c} stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
        <path d="M24 41l10 11l18-22" fill="none" stroke={inkOn(c)} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  {
    name: "of-ask", label: "부탁 말풍선", group: "회사 생활", w: 250, h: 104, color: "#8b5cf6",
    slots: [{ x: 20, y: 18, w: 210, h: 46, size: 27, init: "확인 부탁드려요", max: 20, weight: 800 }],
    art: ({ c }) => <path d="M26 5h198a21 21 0 0 1 21 21v30a21 21 0 0 1 -21 21H64l-32 21l7 -21h-13a21 21 0 0 1 -21 -21V26a21 21 0 0 1 21 -21z" fill="#fff" stroke={c} strokeWidth="5" strokeLinejoin="round" />,
  },
  {
    name: "of-battery", label: "체력 배터리 (숫자만큼 차요)", group: "회사 생활", w: 220, h: 110, color: "#ef4444",
    slots: [{ x: 22, y: 26, w: 160, h: 58, size: 32, init: "체력 20%", max: 12, weight: 900 }],
    art: ({ c, words }) => (
      <>
        <rect x="200" y="36" width="15" height="38" rx="6" fill={INK} />
        <rect x="6" y="10" width="192" height="90" rx="20" fill="#fff" stroke={INK} strokeWidth="6" />
        <rect x="16" y="20" width={Math.max(10, 1.72 * percent(words[0], 20))} height="70" rx="11" fill={c} opacity="0.5" />
      </>
    ),
  },
  {
    name: "of-loading", label: "퇴근 막대 (숫자만큼 차요)", group: "회사 생활", w: 270, h: 110, color: "#3b82f6",
    slots: [
      { x: 18, y: 14, w: 152, h: 38, size: 25, init: "퇴근하는 중…", max: 14, weight: 800, align: "left" },
      { x: 182, y: 14, w: 70, h: 38, size: 25, init: "87%", max: 5, weight: 900, color: "main" },
    ],
    art: ({ c, words }) => (
      <>
        {sheet(270, 110, c)}
        <rect x="18" y="62" width="234" height="28" rx="14" fill="#e5e5e5" />
        <rect x="18" y="62" width={Math.max(28, 2.34 * percent(words[1], 87))} height="28" rx="14" fill={c} />
        <path d="M32 72h30" stroke="#fff" strokeOpacity="0.6" strokeWidth="5" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: "of-coffee", label: "카페인 충전 컵", group: "회사 생활", w: 150, h: 190, color: "#f97316",
    slots: [{ x: 32, y: 92, w: 86, h: 50, size: 24, init: "카페인 충전", max: 12, weight: 800, color: "on" }],
    art: ({ c }) => (
      <>
        <path d="M24 46h102l-11 128a10 10 0 0 1 -10 9H45a10 10 0 0 1 -10 -9z" fill="#fff" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M26.500 80h97l-5.500 70H32z" fill={c} />
        <path d="M30 22h90l8 24H22z" fill={INK} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <path d="M58 14h34" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: "of-ticket", label: "칼퇴 이용권", group: "회사 생활", w: 280, h: 116, color: "#f97316",
    slots: [
      { x: 22, y: 22, w: 162, h: 26, size: 16, init: "오늘 하루만", max: 18, weight: 600, color: "on" },
      { x: 22, y: 48, w: 162, h: 48, size: 34, init: "칼퇴 이용권", max: 14, weight: 900, color: "on" },
      { x: 210, y: 36, w: 52, h: 44, size: 26, init: "1회", max: 6, weight: 900, color: "on" },
    ],
    art: ({ c }) => (
      <>
        <path d="M18 5h170a11 11 0 0 0 22 0h52a13 13 0 0 1 13 13v80a13 13 0 0 1 -13 13h-52a11 11 0 0 0 -22 0H18a13 13 0 0 1 -13 -13V18a13 13 0 0 1 13 -13z" fill={c} stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
        <path d="M199 24v70" stroke={inkOn(c)} strokeWidth="3" strokeDasharray="6 7" />
      </>
    ),
  },
  {
    name: "of-payday", label: "월급날 봉투", group: "회사 생활", w: 190, h: 160, color: "#22c55e",
    slots: [
      { x: 18, y: 98, w: 104, h: 44, size: 33, init: "월급날", max: 8, weight: 900, color: "on" },
      { x: 126, y: 100, w: 46, h: 40, size: 18, init: "25일", max: 6, weight: 800 },
    ],
    art: ({ c }) => (
      <>
        <rect x="36" y="8" width="118" height="84" rx="8" fill="#fff" stroke={INK} strokeWidth="4" />
        <circle cx="95" cy="42" r="20" fill="none" stroke={INK} strokeWidth="4" />
        <path d="M85 35l5 15l5-15l5 15l5-15M82 41h26" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8 60l87 34l87 -34v82a12 12 0 0 1 -12 12H20a12 12 0 0 1 -12 -12z" fill={c} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <circle cx="149" cy="120" r="26" fill="#fff" />
      </>
    ),
  },
  {
    name: "of-leave", label: "연차 여행표", group: "회사 생활", w: 250, h: 110, color: "#3b82f6",
    slots: [
      { x: 82, y: 14, w: 150, h: 46, size: 34, init: "연차 중", max: 10, weight: 900 },
      { x: 82, y: 64, w: 150, h: 28, size: 18, init: "12.24 ~ 12.26", max: 20, weight: 600, color: "#525252" },
    ],
    art: ({ c }) => (
      <>
        <path d="M44 5h188a13 13 0 0 1 13 13v74a13 13 0 0 1 -13 13H44L5 72V38z" fill="#fff" stroke={c} strokeWidth="5" strokeLinejoin="round" />
        <circle cx="20" cy="55" r="6" fill="none" stroke={c} strokeWidth="3.5" />
        <circle cx="57" cy="51" r="12" fill={c} />
        <path d="M57 31v-5M57 76v-5M37 51h-1M78 51h-1M43 37l-3-3M71 37l3-3M43 65l-3 3M71 65l3 3" stroke={c} strokeWidth="4" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: "of-final", label: "진짜 최종 폴더", group: "회사 생활", w: 230, h: 150, color: "#facc15",
    slots: [{ x: 20, y: 66, w: 190, h: 56, size: 26, init: "최종_진짜최종_v7", max: 24, weight: 800, color: "on" }],
    art: ({ c }) => (
      <>
        <path d="M6 28a14 14 0 0 1 14 -14h56l18 20h116a14 14 0 0 1 14 14v30H6z" fill={c} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <rect x="22" y="30" width="180" height="60" rx="6" fill="#fff" stroke={INK} strokeWidth="3" />
        <rect x="6" y="50" width="218" height="94" rx="14" fill={c} stroke={INK} strokeWidth="4" />
      </>
    ),
  },
  {
    name: "of-notice", label: "공지 확성기", group: "회사 생활", w: 250, h: 100, color: "#ef4444",
    slots: [{ x: 104, y: 24, w: 116, h: 52, size: 34, init: "공지", max: 14, weight: 900, color: "on" }],
    art: ({ c }) => (
      <>
        <path d="M72 14h172l-16 36l16 36H72z" fill={c} stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
        <circle cx="50" cy="50" r="45" fill="#fff" stroke={c} strokeWidth="6" />
        <path d="M25 43h13l28-15v44l-28-15H25zM35 58l4 16h9l-4-15M75 41c5 5 5 13 0 18" fill="none" stroke={INK} strokeWidth="4.500" strokeLinejoin="round" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: "of-lunch", label: "점심 시간 그릇", group: "회사 생활", w: 180, h: 150, color: "#f97316",
    slots: [{ x: 32, y: 82, w: 116, h: 40, size: 27, init: "점심 12:00", max: 12, weight: 800, color: "on" }],
    art: ({ c }) => (
      <>
        <path d="M62 50c-9-12 9-18 0-32M90 50c-9-12 9-18 0-32M118 50c-9-12 9-18 0-32" fill="none" stroke="#a3a3a3" strokeWidth="5" strokeLinecap="round" />
        <path d="M14 66h152c0 40 -22 62 -44 68v8H58v-8C36 128 14 106 14 66z" fill={c} stroke={INK} strokeWidth="4.500" strokeLinejoin="round" />
        <path d="M6 66h168" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      </>
    ),
  },
  {
    name: "of-home", label: "재택 노트북", group: "회사 생활", w: 210, h: 150, color: "#8b5cf6",
    slots: [{ x: 44, y: 34, w: 122, h: 56, size: 34, init: "재택 중", max: 12, weight: 900, color: "on" }],
    art: ({ c }) => (
      <>
        <rect x="26" y="8" width="158" height="108" rx="12" fill={INK} />
        <rect x="35" y="17" width="140" height="90" rx="5" fill={c} />
        <path d="M4 118h202l-8 18a10 10 0 0 1 -9 6H21a10 10 0 0 1 -9 -6z" fill="#e5e5e5" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <path d="M86 120h38l-4 8H90z" fill="#a3a3a3" />
      </>
    ),
  },
  // ---------- 업무 메모 ----------
  {
    name: "of-todo", label: "할 일 목록", group: "업무 메모", w: 260, h: 230, color: "#facc15",
    slots: [{ x: 18, y: 12, w: 224, h: 34, size: 24, init: "오늘 할 일", max: 16, weight: 800, color: "on", align: "left" }],
    table: { top: 58, pad: 12, x0: 48, cols: [198], rows: [40, 40, 40, 40], init: [["메일 답장하기"], ["시안 올리기"], ["회의 준비"], [""]], cell: () => ({ size: 20, max: 80, weight: 500, align: "left" }) },
    art: ({ c, checks, t }) => (
      <>
        {sheet(260, t.h, c, 52)}
        {rules(t)}
        {t.ys.slice(0, -1).map((y, i) => <Box key={i} at={i} x={18} y={(y + t.ys[i + 1]) / 2 - 11} on={checks.includes(i)} c={c} />)}
      </>
    ),
  },
  {
    name: "of-agenda", label: "회의 메모", group: "업무 메모", w: 270, h: 230, color: "#3b82f6",
    slots: [{ x: 16, y: 12, w: 238, h: 34, size: 24, init: "회의 메모", max: 18, weight: 800, color: "on", align: "left" }],
    table: form([["언제", "월요일 2시"], ["누구", "디자인팀"], ["안건", "메인 화면 시안"], ["결정", "A안으로"]], 58, 40, 270, 12),
    art: ({ c, t }) => <>{sheet(270, t.h, c, 52)}{rules(t)}</>,
  },
  {
    name: "of-owner", label: "담당 · 마감 · 상태", group: "업무 메모", w: 250, h: 142, color: "#22c55e",
    slots: [],
    table: form([["담당", "이름"], ["마감", "12.31"], ["상태", "진행 중"]], 12, 41, 250, 7),
    art: ({ c, t }) => <>{sheet(250, t.h, c)}<path d="M3 17a14 14 0 0 1 14 -14h216a14 14 0 0 1 14 14z" fill={c} transform="scale(1 0.6)" />{rules(t)}</>,
  },
  {
    name: "of-steps", label: "진행 단계", group: "업무 메모", w: 330, h: 110, color: "#8b5cf6",
    slots: ["기획", "시안", "수정", "완료"].map((init, i): Slot => ({ x: 14 + i * 77, y: 66, w: 71, h: 30, size: 19, init, max: 8, weight: 700 })),
    art: ({ c, checks }) => (
      <>
        {sheet(330, 110, c)}
        <path d="M49 40H280" stroke="#d4d4d4" strokeWidth="5" />
        {[0, 1, 2, 3].map((i) => {
          const [x, on] = [49.5 + i * 77, checks.includes(i)];
          return (
            <g key={i} data-check={i}>
              <circle cx={x} cy="40" r="25" fill="transparent" />
              <circle cx={x} cy="40" r="17" fill={on ? c : "#fff"} stroke={on ? c : "#a3a3a3"} strokeWidth="4" />
              {on && <path d={`M${x - 7} 41l5 6l10-12`} fill="none" stroke={inkOn(c)} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
            </g>
          );
        })}
      </>
    ),
  },
  {
    name: "of-call", label: "전화 · 전달 메모", group: "업무 메모", w: 260, h: 200, color: "#f97316",
    slots: [{ x: 60, y: 12, w: 184, h: 34, size: 23, init: "전화 왔어요", max: 16, weight: 800, color: "on", align: "left" }],
    table: form([["누가", "거래처 이름"], ["번호", "적어 주세요"], ["내용", "다시 전화 주세요"]], 58, 42, 260, 16),
    art: ({ c, t }) => (
      <>
        {sheet(260, t.h, c, 52)}
        <path d="M22 18c4-4 8-2 10 4l1 4c1 3-4 4-3 7c2 4 5 7 9 9c3 1 4-4 7-3l4 1c6 2 8 6 4 10c-5 5-14 2-23-7s-13-20-9-25z" transform="translate(1 -5) scale(0.98)" fill={inkOn(c)} />
        {rules(t)}
      </>
    ),
  },
  {
    name: "of-card", label: "사원증 이름표", group: "업무 메모", w: 170, h: 230, color: "#3b82f6",
    slots: [
      { x: 18, y: 54, w: 134, h: 26, size: 17, init: "회사 이름", max: 16, weight: 700, color: "on" },
      { x: 16, y: 152, w: 138, h: 36, size: 28, init: "이름", max: 12, weight: 900 },
      { x: 16, y: 188, w: 138, h: 26, size: 17, init: "디자이너", max: 16, weight: 600, color: "#525252" },
    ],
    art: ({ c }) => (
      <>
        <path d="M66 2l14 26M104 2l-14 26" stroke={c} strokeWidth="9" />
        <rect x="5" y="36" width="160" height="188" rx="16" fill="#fff" stroke={INK} strokeWidth="4" />
        <path d="M7 52a14 14 0 0 1 14-14h128a14 14 0 0 1 14 14v36H7z" fill={c} />
        <rect x="67" y="24" width="36" height="20" rx="6" fill="#d4d4d4" stroke={INK} strokeWidth="3.500" />
        <circle cx="85" cy="112" r="14" fill={c} opacity="0.55" />
        <path d="M59 149c2-28 50-28 52 0z" fill={c} opacity="0.55" />
      </>
    ),
  },
  {
    name: "of-flag", label: "중요 깃발", group: "업무 메모", w: 190, h: 64, color: "#ef4444",
    slots: [{ x: 18, y: 12, w: 126, h: 40, size: 26, init: "중요", max: 14, weight: 800, color: "on" }],
    art: ({ c }) => <path d="M12 5h173l-24 27l24 27H12a7 7 0 0 1 -7 -7V12a7 7 0 0 1 7 -7z" fill={c} stroke="#fff" strokeWidth="4" strokeLinejoin="round" />,
  },
  {
    name: "of-week", label: "한 주 계획", group: "업무 메모", w: 400, h: 170, color: "#22c55e",
    slots: [],
    table: {
      top: 51, pad: 11, x0: 7, cols: [77, 77, 77, 77, 78], rows: [36, 36, 36],
      heads: { y: 10, h: 32, size: 21, init: ["월", "화", "수", "목", "금"] },
      init: [["회의", "시안", "수정", "컨펌", "칼퇴"]],
      cell: () => ({ size: 16, max: 60 }),
    },
    art: ({ c, t }) => (
      <>
        {sheet(400, t.h, c, 46)}
        {t.xs.slice(1, -1).map((x, i) => <path key={i} d={`M${x} 50V${t.h - 7}`} stroke="#e5e5e5" strokeWidth="2" />)}
        {t.ys.slice(1, -1).map((y, i) => <path key={`y${i}`} d={`M8 ${y}H392`} stroke="#f0f0f0" strokeWidth="1.5" />)}
      </>
    ),
  },
  // ---------- 📅 달력 (D106) ----------
  {
    name: "of-month", label: "작은 달력 (날짜를 누르면 동그라미)", group: "먼슬리", w: 250, h: 250, color: "#ef4444", dated: "month",
    slots: [{ x: 20, y: 14, w: 210, h: 32, size: 23, init: "", max: 16, weight: 800, color: "on" }],
    art: ({ c, checks, date }) => (
      <>
        {sheet(250, 250, c, 54)}
        {WEEK.map((d, i) => <DayText key={d} x={32 + i * 31} y={72} size={13} ink={i ? "#737373" : "#dc2626"}>{d}</DayText>)}
        {daysOf(date).map(([d, col, row]) => {
          const [x, y, on] = [32 + col * 31, 98 + row * 26.5, checks.includes(d)];
          return (
            <g key={d} data-check={d}>
              <circle cx={x} cy={y} r="13" fill={on ? c : "transparent"} />
              <DayText x={x} y={y} size={16} ink={on ? inkOn(c) : dayInk(col)}>{d}</DayText>
            </g>
          );
        })}
      </>
    ),
  },
  {
    name: "of-plan", label: "월간 계획표 (칸마다 글쓰기)", group: "먼슬리", w: 620, h: 450, color: "#3b82f6", dated: "month",
    slots: [{ x: 24, y: 12, w: 572, h: 38, size: 28, init: "", max: 24, weight: 800, color: "on", align: "left" }],
    table: {
      top: 92, pad: 8, x0: 9, cols: [86, 86, 86, 86, 86, 86, 86], rows: [70], inset: 20,
      heads: { y: 56, h: 26, size: 16, init: WEEK },
      init: [],
      cell: () => ({ size: 15, max: 60, align: "left", v: "top" }),
    },
    art: ({ c, checks, t, date }) => (
      <>
        {sheet(620, t.h, c, 83)}
        {t.xs.slice(1, -1).map((x, i) => <path key={i} d={`M${x} 87V${t.h - 5}`} stroke="#e5e5e5" strokeWidth="1.5" />)}
        {t.ys.slice(1, -1).map((y, i) => <path key={`y${i}`} d={`M5 ${y}H615`} stroke="#e5e5e5" strokeWidth="1.5" />)}
        {daysOf(date).map(([d, col, row]) => {
          const [x, y, on] = [t.xs[col] + 15, t.ys[row] + 13, checks.includes(d)];
          return (
            <g key={d} data-check={d}>
              <circle cx={x} cy={y} r="11" fill={on ? c : "transparent"} />
              <DayText x={x} y={y} size={14} ink={on ? inkOn(c) : dayInk(col)}>{d}</DayText>
            </g>
          );
        })}
      </>
    ),
  },
  {
    name: "of-today", label: "오늘 한 장 달력", group: "데일리", w: 170, h: 200, color: "#22c55e", dated: "day",
    slots: [
      { x: 20, y: 28, w: 130, h: 32, size: 24, init: "", max: 10, color: "on", weight: 800 },
      { x: 18, y: 72, w: 134, h: 78, size: 76, init: "", max: 6, weight: 900 },
      { x: 18, y: 152, w: 134, h: 30, size: 21, init: "", max: 12, weight: 700, color: "#525252" },
    ],
    art: ({ c }) => (
      <>
        <path d="M14 176h142v12a8 8 0 0 1 -8 8H22a8 8 0 0 1 -8 -8z" fill="#e5e5e5" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
        <rect x="5" y="17" width="160" height="171" rx="16" fill="#fff" stroke={INK} strokeWidth="4" />
        <path d="M7 33a14 14 0 0 1 14-14h128a14 14 0 0 1 14 14v33H7z" fill={c} />
        {[44, 85, 126].map((x) => <rect key={x} x={x - 5} y="5" width="10" height="25" rx="5" fill="#fff" stroke={INK} strokeWidth="3.5" />)}
      </>
    ),
  },
];

const title = (init: string, w: number, color = "on"): Slot => ({ x: 18, y: 12, w: w - 36, h: 34, size: 24, init, max: 20, weight: 800, color, align: "left" });
const lines = (n: number, ...init: string[]) => Array.from({ length: n }, (_, i) => [init[i] ?? ""]);

// ---------- 🗓️ 먼슬리 · 데일리 계획 (D107) ----------
const PLANS: OfficeDef[] = [
  {
    name: "of-goals", label: "이번 달 목표", group: "먼슬리", w: 300, h: 270, color: "#8b5cf6",
    slots: [title("이번 달 목표", 300)],
    table: { top: 58, pad: 12, x0: 52, cols: [234], rows: [40, 40, 40, 40, 40], init: lines(5, "포트폴리오 완성", "새 툴 배우기"), cell: () => ({ size: 20, max: 80, weight: 500, align: "left" }) },
    art: ({ c, checks, t }) => (
      <>
        {sheet(300, t.h, c, 52)}
        {rules(t)}
        {t.ys.slice(0, -1).map((y, i) => {
          const [cy, on] = [(y + t.ys[i + 1]) / 2, checks.includes(i)];
          return (
            <g key={i} data-check={i}>
              <circle cx="30" cy={cy} r="14" fill={on ? c : "#fff"} stroke={on ? c : "#a3a3a3"} strokeWidth="2.5" />
              {on ? <path d={`M23 ${cy + 1}l5 6l9-12`} fill="none" stroke={inkOn(c)} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /> : <DayText x={30} y={cy} size={15} ink="#737373">{i + 1}</DayText>}
            </g>
          );
        })}
      </>
    ),
  },
  {
    name: "of-dues", label: "이번 달 마감표", group: "먼슬리", w: 360, h: 290, color: "#ef4444",
    slots: [title("이번 달 마감", 360)],
    table: {
      top: 88, pad: 12, x0: 10, cols: [74, 176, 90], rows: [38, 38, 38, 38, 38],
      heads: { y: 56, h: 28, size: 16, init: ["날짜", "할 일", "담당"] },
      init: [["12.05", "로고 시안", "나"], ["12.12", "포스터 인쇄", "인쇄소"]],
      cell: (col) => ({ size: 17, max: 60, ...(col === 1 ? { align: "left" as const } : {}) }),
    },
    art: ({ c, t }) => (
      <>
        {sheet(360, t.h, c, 86)}
        {rules(t)}
        {t.xs.slice(1, -1).map((x, i) => <path key={`x${i}`} d={`M${x} 90V${t.h - 8}`} stroke="#e5e5e5" strokeWidth="1.5" />)}
      </>
    ),
  },
  {
    name: "of-habit", label: "한 달 습관 트래커 (31일)", group: "습관", w: 680, h: 262, color: "#22c55e",
    slots: [title("이번 달 습관", 680)],
    table: { top: 84, pad: 14, x0: 12, cols: [116], rows: [41, 41, 41, 41], marks: 31, init: lines(4, "운동하기", "영어 10분", "일찍 자기"), cell: () => ({ size: 18, max: 30, align: "left" }) },
    art: ({ c, checks, t }) => (
      <>
        {sheet(680, t.h, c, 52)}
        {Array.from({ length: 31 }, (_, d) => <DayText key={d} x={142 + d * 17.2} y={70} size={10} ink="#737373">{d + 1}</DayText>)}
        {t.ys.slice(0, -1).map((y, r) => (
          <g key={r}>
            <path d={`M14 ${y}H666`} stroke="#e5e5e5" strokeWidth="1.5" />
            {Array.from({ length: 31 }, (_, d) => {
              const [n, x, cy] = [r * 31 + d, 142 + d * 17.2, (y + t.ys[r + 1]) / 2];
              const on = checks.includes(n);
              return (
                <g key={d} data-check={n}>
                  <rect x={x - 8.6} y={y + 2} width="17.2" height={t.ys[r + 1] - y - 4} fill="transparent" />
                  <circle cx={x} cy={cy} r="7" fill={on ? c : "#fff"} stroke={on ? c : "#c4c4c4"} strokeWidth="1.8" />
                </g>
              );
            })}
          </g>
        ))}
      </>
    ),
  },
  {
    name: "of-mlook", label: "한 달 돌아보기", group: "먼슬리", w: 320, h: 310, color: "#f97316",
    slots: [title("한 달 돌아보기", 320)],
    table: { ...form([["잘한 일", ""], ["아쉬운 일", ""], ["다음 달엔", ""]], 58, 80, 320, 12), cols: [84, 212] },
    art: ({ c, t }) => <>{sheet(320, t.h, c, 52)}{rules(t)}</>,
  },
  {
    name: "of-hours", label: "하루 시간표", group: "타임테이블", w: 280, h: 404, color: "#3b82f6",
    slots: [title("오늘 시간표", 280)],
    table: {
      top: 56, pad: 8, x0: 8, cols: [62, 202], rows: Array(10).fill(34),
      init: ["9:00", "10:00", "11:00", "12:00", "1:00", "2:00", "3:00", "4:00", "5:00", "6:00"].map((h, i) => [h, ["메일 확인", "", "", "점심", "", "회의"][i] ?? (i === 9 ? "칼퇴!" : "")]),
      cell: (col) => (col ? { size: 18, max: 80, align: "left", weight: 500 } : { size: 16, max: 10, color: "#737373" }),
    },
    art: ({ c, t }) => (
      <>
        {sheet(280, t.h, c, 52)}
        {rules(t)}
        <path d={`M${t.xs[1]} 56V${t.h - 8}`} stroke={c} strokeOpacity="0.45" strokeWidth="2.5" />
      </>
    ),
  },
  {
    name: "of-top3", label: "오늘 꼭 할 3가지", group: "데일리", w: 290, h: 218, color: "#facc15",
    slots: [title("오늘 꼭 할 3가지", 290)],
    table: { top: 60, pad: 8, x0: 62, cols: [214], rows: [50, 50, 50], init: lines(3, "가장 중요한 일", "두 번째", "세 번째"), cell: () => ({ size: 21, max: 60, align: "left" }) },
    art: ({ c, checks, t }) => (
      <>
        {sheet(290, t.h, c, 52)}
        {rules(t)}
        {t.ys.slice(0, -1).map((y, i) => {
          const [cy, on] = [(y + t.ys[i + 1]) / 2, checks.includes(i)];
          return (
            <g key={i} data-check={i}>
              <path d={Array.from({ length: 10 }, (_, j) => { const a = -Math.PI / 2 + (j * Math.PI) / 5; const r = j % 2 ? 12 : 20; return `${j ? "L" : "M"}${(36 + r * Math.cos(a)).toFixed(1)} ${(cy + 1 + r * Math.sin(a)).toFixed(1)}`; }).join("") + "Z"} fill={on ? c : "#fff"} stroke={on ? INK : "#a3a3a3"} strokeWidth="2.5" strokeLinejoin="round" />
              <DayText x={36} y={cy + 2} size={13} ink={on ? inkOn(c) : "#737373"}>{i + 1}</DayText>
            </g>
          );
        })}
      </>
    ),
  },
  {
    name: "of-dlook", label: "하루 마무리", group: "데일리", w: 300, h: 264, color: "#8b5cf6",
    slots: [title("하루 마무리", 300)],
    table: { ...form([["한 일", ""], ["고마운 일", ""], ["내일 할 일", ""]], 58, 65, 300, 11), cols: [84, 192] },
    art: ({ c, t }) => <>{sheet(300, t.h, c, 52)}{rules(t)}</>,
  },
  {
    name: "of-water", label: "물 8잔 (누르면 차요)", group: "데일리", w: 330, h: 110, color: "#3b82f6",
    slots: [{ x: 18, y: 10, w: 294, h: 30, size: 20, init: "오늘 물 8잔", max: 18, weight: 800, align: "left" }],
    art: ({ c, checks }) => (
      <>
        {sheet(330, 110, c)}
        {Array.from({ length: 8 }, (_, i) => {
          const [x, on] = [18 + i * 37.5, checks.includes(i)];
          return (
            <g key={i} data-check={i}>
              <rect x={x - 3} y="44" width="37" height="58" fill="transparent" />
              <path d={`M${x} 50h30l-4 44h-22z`} fill="#fff" stroke="#a3a3a3" strokeWidth="2.5" strokeLinejoin="round" />
              {on && <path d={`M${x + 2} 62h26l-3 31h-20z`} fill={c} />}
            </g>
          );
        })}
      </>
    ),
  },
];

/** ★ 별 모양 길 */
const starPath = (x: number, y: number, r: number) =>
  Array.from({ length: 10 }, (_, j) => {
    const a = -Math.PI / 2 + (j * Math.PI) / 5;
    const k = j % 2 ? r * 0.45 : r;
    return `${j ? "L" : "M"}${(x + k * Math.cos(a)).toFixed(1)} ${(y + k * Math.sin(a)).toFixed(1)}`;
  }).join("") + "Z";
/** "120 / 320쪽" → 읽은 만큼(%). 숫자가 하나면 그대로 % */
const pages = (s: string) => {
  const [a, b] = (s.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  return Math.min(100, b ? (a / b) * 100 : (a ?? 0));
};

// ---------- ✅ 습관 · 📚 독서 노트 (D108) ----------
const TRACKERS: OfficeDef[] = [
  {
    name: "of-hweek", label: "한 주 습관 트래커", group: "습관", w: 400, h: 310, color: "#3b82f6",
    slots: [title("이번 주 습관", 400)],
    table: { top: 88, pad: 12, x0: 12, cols: [138], rows: [42, 42, 42, 42, 42], marks: 7, init: lines(5, "물 2L 마시기", "스트레칭", "책 10쪽", "영어 단어"), cell: () => ({ size: 18, max: 30, align: "left" }) },
    art: ({ c, checks, t }) => (
      <>
        {sheet(400, t.h, c, 52)}
        {WEEK.map((_, d) => <DayText key={d} x={170 + d * 34} y={72} size={15} ink={dayInk((d + 1) % 7)}>{WEEK[(d + 1) % 7]}</DayText>)}
        {t.ys.slice(0, -1).map((y, r) => (
          <g key={r}>
            <path d={`M14 ${y}H386`} stroke="#e5e5e5" strokeWidth="2" />
            {WEEK.map((_, d) => {
              const [n, x, cy] = [r * 7 + d, 170 + d * 34, (y + t.ys[r + 1]) / 2];
              const on = checks.includes(n);
              return (
                <g key={d} data-check={n}>
                  <rect x={x - 17} y={y + 1} width="34" height={t.ys[r + 1] - y - 2} fill="transparent" />
                  <circle cx={x} cy={cy} r="12" fill={on ? c : "#fff"} stroke={on ? c : "#c4c4c4"} strokeWidth="2.2" />
                  {on && <path d={`M${x - 5.5} ${cy + 0.5}l4 4.5 7-9`} fill="none" stroke={inkOn(c)} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />}
                </g>
              );
            })}
          </g>
        ))}
      </>
    ),
  },
  {
    name: "of-days30", label: "30일 챌린지 (누르면 도장)", group: "습관", w: 320, h: 372, color: "#f97316",
    slots: [title("30일 챌린지", 320), { x: 18, y: 58, w: 284, h: 28, size: 18, init: "매일 30분 걷기", max: 40, weight: 600 }],
    art: ({ c, checks }) => (
      <>
        {sheet(320, 372, c, 52)}
        {Array.from({ length: 30 }, (_, i) => {
          const [x, y, on] = [40 + (i % 6) * 48, 116 + Math.floor(i / 6) * 52, checks.includes(i)];
          return (
            <g key={i} data-check={i}>
              <circle cx={x} cy={y} r="20" fill={on ? c : "#fff"} stroke={on ? c : "#c4c4c4"} strokeWidth="2.2" strokeDasharray={on ? undefined : "4 4"} />
              {on ? <path d={starPath(x, y, 12)} fill={inkOn(c)} /> : <DayText x={x} y={y} size={15} ink="#737373">{i + 1}</DayText>}
            </g>
          );
        })}
      </>
    ),
  },
  {
    name: "of-streak", label: "연속 며칠째 불꽃", group: "습관", w: 170, h: 190, color: "#f97316",
    slots: [{ x: 45, y: 88, w: 80, h: 50, size: 38, init: "7일", max: 6, weight: 900 }, { x: 10, y: 154, w: 150, h: 30, size: 20, init: "연속 성공 중", max: 14, weight: 800 }],
    art: ({ c }) => (
      <>
        <path d="M88 8c6 24 44 44 44 86a47 47 0 0 1 -94 0c0-22 12-34 20-46c3 11 8 17 15 19c-3-23 3-44 15-59z" fill={c} stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
        <rect x="43" y="86" width="84" height="52" rx="24" fill="#fff" fillOpacity="0.9" />
      </>
    ),
  },
  {
    name: "of-mood", label: "오늘 기분 (하나 고르기)", group: "습관", w: 330, h: 122, color: "#facc15", tick: "one",
    slots: [{ x: 18, y: 10, w: 294, h: 30, size: 20, init: "오늘 기분은?", max: 18, weight: 800, align: "left" }],
    art: ({ c, checks }) => (
      <>
        {sheet(330, 122, c)}
        {[-9, -4, 0, 5, 11].map((m, i) => {
          const [x, on] = [42 + i * 61.5, checks.includes(i)];
          return (
            <g key={i} data-check={i}>
              <circle cx={x} cy="78" r="25" fill={on ? c : "#fff"} stroke={on ? INK : "#a3a3a3"} strokeWidth="2.8" />
              <circle cx={x - 8} cy="72" r="2.8" fill={on ? inkOn(c) : "#737373"} />
              <circle cx={x + 8} cy="72" r="2.8" fill={on ? inkOn(c) : "#737373"} />
              <path d={`M${x - 10} ${86 - m / 3}q10 ${m} 20 0`} fill="none" stroke={on ? inkOn(c) : "#737373"} strokeWidth="2.8" strokeLinecap="round" />
            </g>
          );
        })}
      </>
    ),
  },
  {
    name: "of-book", label: "독서 기록 (별점)", group: "독서 노트", w: 320, h: 270, color: "#22c55e", tick: "fill",
    slots: [title("독서 기록", 320)],
    table: form([["제목", "책 이름"], ["지은이", ""], ["기간", "12.01 ~ 12.13"], ["한 줄 평", ""]], 58, 40, 320, 52),
    art: ({ c, checks, t }) => (
      <>
        {sheet(320, t.h, c, 52)}
        {rules(t)}
        <path d={`M16 ${t.h - 52}H304`} stroke="#e5e5e5" strokeWidth="2" />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} data-check={i}>
            <rect x={72 + i * 36} y={t.h - 48} width="36" height="42" fill="transparent" />
            <path d={starPath(90 + i * 36, t.h - 26, 15)} fill={checks.includes(i) ? "#facc15" : "#fff"} stroke={checks.includes(i) ? "#ca8a04" : "#a3a3a3"} strokeWidth="2.2" strokeLinejoin="round" />
          </g>
        ))}
      </>
    ),
  },
  {
    name: "of-quote", label: "마음에 남은 문장", group: "독서 노트", w: 320, h: 200, color: "#8b5cf6",
    slots: [
      { x: 34, y: 56, w: 252, h: 92, size: 21, init: "마음에 남은 문장을 여기에 적어요", max: 140, weight: 600, wrap: true, align: "left" },
      { x: 34, y: 156, w: 252, h: 28, size: 16, init: "책 이름 · 24쪽", max: 40, weight: 600, color: "#737373", align: "right" },
    ],
    art: ({ c }) => (
      <>
        {sheet(320, 200, c)}
        <path d="M34 44c0-14 7-22 19-25l3 6c-6 2-9 6-9 10h9v15H34zM64 44c0-14 7-22 19-25l3 6c-6 2-9 6-9 10h9v15H64z" fill={c} />
      </>
    ),
  },
  {
    name: "of-reading", label: "읽는 중 막대 (쪽수만큼 차요)", group: "독서 노트", w: 320, h: 116, color: "#3b82f6",
    slots: [{ x: 70, y: 12, w: 232, h: 30, size: 21, init: "읽는 중인 책", max: 24, weight: 800, align: "left" }, { x: 70, y: 42, w: 232, h: 24, size: 16, init: "120 / 320쪽", max: 20, weight: 700, color: "#737373", align: "left" }],
    art: ({ c, words }) => (
      <>
        {sheet(320, 116, c)}
        <path d="M38 24c-6-5-13-6-21-6v34c8 0 15 1 21 6c6-5 13-6 21-6V18c-8 0-15 1-21 6z" fill={c} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
        <path d="M38 24v34" stroke={INK} strokeWidth="3" />
        <rect x="18" y="78" width="284" height="20" rx="10" fill="#e5e5e5" />
        <rect x="18" y="78" width={Math.max(20, 2.84 * pages(words[1]))} height="20" rx="10" fill={c} />
      </>
    ),
  },
  {
    name: "of-shelf", label: "올해 읽은 책장 (누르면 색칠)", group: "독서 노트", w: 360, h: 300, color: "#ef4444",
    slots: [{ x: 18, y: 12, w: 324, h: 32, size: 23, init: "올해 읽은 책", max: 20, weight: 800 }],
    art: ({ c, checks }) => (
      <>
        {sheet(360, 300, c)}
        {Array.from({ length: 24 }, (_, i) => {
          const [x, floor, tall, on] = [24 + (i % 12) * 26, i < 12 ? 162 : 278, 72 + ((i * 7) % 5) * 6, checks.includes(i)];
          return (
            <g key={i} data-check={i}>
              <rect x={x} y={floor - tall} width="24" height={tall} rx="3" fill={on ? c : "#fff"} fillOpacity={on ? [1, 0.75, 0.55][i % 3] : 1} stroke={on ? INK : "#b5b5b5"} strokeWidth="2" />
              <DayText x={x + 12} y={floor - 16} size={12} ink={on ? INK : "#737373"}>{i + 1}</DayText>
            </g>
          );
        })}
        {[162, 278].map((y) => <rect key={y} x="14" y={y} width="332" height="8" rx="3" fill="#b08968" />)}
      </>
    ),
  },
  {
    name: "of-wish", label: "읽고 싶은 책 목록", group: "독서 노트", w: 290, h: 270, color: "#f97316",
    slots: [title("읽고 싶은 책", 290)],
    table: { top: 58, pad: 12, x0: 48, cols: [228], rows: [40, 40, 40, 40, 40], init: lines(5, "책 이름 · 지은이"), cell: () => ({ size: 19, max: 80, weight: 500, align: "left" }) },
    art: ({ c, checks, t }) => (
      <>
        {sheet(290, t.h, c, 52)}
        {rules(t)}
        {t.ys.slice(0, -1).map((y, i) => <Box key={i} at={i} x={18} y={(y + t.ys[i + 1]) / 2 - 11} on={checks.includes(i)} c={c} />)}
      </>
    ),
  },
  {
    name: "of-review", label: "독서 감상 노트", group: "독서 노트", w: 340, h: 340, color: "#3b82f6",
    slots: [title("읽고 나서", 340)],
    table: { ...form([["줄거리", ""], ["느낀 점", ""], ["해 볼 것", ""]], 58, 90, 340, 12), cols: [80, 236] },
    art: ({ c, t }) => <>{sheet(340, t.h, c, 52)}{rules(t)}</>,
  },
  {
    name: "of-bmark", label: "책갈피", group: "독서 노트", w: 90, h: 220, color: "#ef4444",
    slots: [{ x: 14, y: 66, w: 62, h: 44, size: 19, init: "여기까지", max: 10, weight: 800, color: "on" }, { x: 14, y: 116, w: 62, h: 34, size: 24, init: "24쪽", max: 6, weight: 900, color: "on" }],
    art: ({ c }) => (
      <>
        <path d="M6 14a8 8 0 0 1 8-8h62a8 8 0 0 1 8 8v200l-39-30-39 30z" fill={c} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <circle cx="45" cy="34" r="9" fill="#fff" stroke={INK} strokeWidth="3.5" />
      </>
    ),
  },
];

/** 🕘 동그라미 시간표의 한 시간 조각 */
const slice = (h: number, cx: number, cy: number, r0: number, r: number) => {
  const at = (n: number, d: number) => {
    const a = -Math.PI / 2 + (n * Math.PI) / 12;
    return `${(cx + d * Math.cos(a)).toFixed(1)} ${(cy + d * Math.sin(a)).toFixed(1)}`;
  };
  return `M${at(h, r0)}L${at(h, r)}A${r} ${r} 0 0 1 ${at(h + 1, r)}L${at(h + 1, r0)}A${r0} ${r0} 0 0 0 ${at(h, r0)}Z`;
};

// ---------- 🕘 타임테이블 (D110) ----------
const TIMES: OfficeDef[] = [
  {
    name: "of-wtable", label: "주간 타임테이블 (월 ~ 금)", group: "타임테이블", w: 500, h: 444, color: "#8b5cf6",
    slots: [title("이번 주 타임테이블", 500)],
    table: {
      top: 86, pad: 8, x0: 8, cols: [64, 84, 84, 84, 84, 84], rows: Array(10).fill(35),
      heads: { y: 54, h: 28, size: 17, init: ["시간", "월", "화", "수", "목", "금"] },
      init: ["9:00", "10:00", "11:00", "12:00", "1:00", "2:00", "3:00", "4:00", "5:00", "6:00"].map((h, i) => [h, ...(i === 1 ? ["주간 회의"] : i === 3 ? Array(5).fill("점심") : [])]),
      cell: (col) => (col ? { size: 15, max: 40 } : { size: 15, max: 10, color: "#737373" }),
    },
    art: ({ c, t }) => (
      <>
        {sheet(500, t.h, c, 84)}
        {rules(t)}
        {t.xs.slice(1, -1).map((x, i) => <path key={`x${i}`} d={`M${x} 88V${t.h - 6}`} stroke="#e5e5e5" strokeWidth="1.5" />)}
      </>
    ),
  },
  {
    name: "of-tenmin", label: "10분 타임테이블 (누르면 색칠)", group: "타임테이블", w: 260, h: 534, color: "#22c55e",
    slots: [title("10분 타임테이블", 260)],
    table: {
      top: 76, pad: 8, x0: 8, cols: [46], rows: Array(18).fill(25), marks: 6,
      init: Array.from({ length: 18 }, (_, i) => [String(((i + 5) % 12) + 1)]),
      cell: () => ({ size: 15, max: 6, color: "#737373" }),
    },
    art: ({ c, checks, t }) => (
      <>
        {sheet(260, t.h, c, 52)}
        {[10, 20, 30, 40, 50, 60].map((m, i) => <DayText key={m} x={72.5 + i * 32} y={65} size={11} ink="#737373">{m}</DayText>)}
        {t.ys.slice(0, -1).map((y, r) => (
          <g key={r}>
            {[0, 1, 2, 3, 4, 5].map((j) => {
              const n = r * 6 + j;
              return (
                <g key={j} data-check={n}>
                  <rect x={56.5 + j * 32} y={y} width="32" height={t.ys[r + 1] - y} fill={checks.includes(n) ? c : "#fff"} stroke="#d4d4d4" strokeWidth="1.2" />
                </g>
              );
            })}
          </g>
        ))}
      </>
    ),
  },
  {
    name: "of-clock", label: "24시간 동그라미 시간표 (누르면 색칠)", group: "타임테이블", w: 320, h: 360, color: "#3b82f6",
    slots: [{ x: 20, y: 8, w: 280, h: 32, size: 23, init: "나의 하루", max: 20, weight: 800 }, { x: 122, y: 184, w: 76, h: 32, size: 19, init: "24시간", max: 10, weight: 800 }],
    art: ({ c, checks }) => (
      <>
        <circle cx="160" cy="200" r="154" fill="#fff" stroke={LINE} strokeWidth="2" />
        {Array.from({ length: 24 }, (_, h) => {
          const a = -Math.PI / 2 + (h * Math.PI) / 12;
          return (
            <g key={h}>
              <g data-check={h}>
                <path d={slice(h, 160, 200, 46, 128)} fill={checks.includes(h) ? c : "#fff"} stroke="#c4c4c4" strokeWidth="1.5" strokeLinejoin="round" />
              </g>
              <DayText x={160 + 141 * Math.cos(a)} y={200 + 141 * Math.sin(a)} size={h % 6 ? 12 : 16} ink={h % 6 ? "#737373" : INK}>{h}</DayText>
            </g>
          );
        })}
        <circle cx="160" cy="200" r="46" fill="#fff" stroke={INK} strokeWidth="3" />
      </>
    ),
  },
];

/** "12,000원" → 12000. 숫자가 없으면 null */
const moneyOf = (s = "") => {
  const m = s.replace(/[,\s]/g, "").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
};
const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
const sum = (list: (number | null)[]) => list.reduce<number>((s, n) => s + (n ?? 0), 0);
/** 표 칸의 글 [줄][칸] */
const gridOf = (words: string[], t: Layout) => {
  const n = t.xs.length - 1;
  return t.ys.slice(1).map((_, r) => words.slice(t.first + r * n, t.first + (r + 1) * n));
};
/** 저절로 계산한 숫자 (오른쪽 맞춤) */
function Sum({ x, y, size, ink = INK, children }: { x: number; y: number; size: number; ink?: string; children: string }) {
  return (
    <text x={x} y={y} fontSize={size} fontWeight="800" fill={ink} textAnchor="end" dominantBaseline="central" style={{ fontFamily: FONT }}>
      {children}
    </text>
  );
}
function Name({ x, y, size, children }: { x: number; y: number; size: number; children: string }) {
  return (
    <text x={x} y={y} fontSize={size} fontWeight="800" fill={INK} dominantBaseline="central" style={{ fontFamily: FONT }}>
      {children}
    </text>
  );
}

// ---------- 🧾 영수증 · 정산 (D111): 금액을 적으면 합계가 저절로 ----------
const MONEY: OfficeDef[] = [
  {
    name: "of-receipt", label: "영수증 (합계 저절로)", group: "영수증 · 정산", w: 270, h: 420, color: "#262626",
    slots: [{ x: 20, y: 22, w: 230, h: 36, size: 28, init: "영수증", max: 14, weight: 900, color: "main" }, { x: 20, y: 60, w: 230, h: 24, size: 15, init: "12월 13일 · 가게 이름", max: 36, weight: 500, color: "#737373" }],
    table: { top: 100, pad: 130, x0: 14, cols: [142, 100], rows: [38, 38, 38, 38, 38], init: [["아메리카노", "4,500"], ["샌드위치", "6,800"]], cell: (c) => ({ size: 17, max: 40, ...(c ? { align: "right" as const } : { align: "left" as const, weight: 500 }) }) },
    art: ({ c, words, t }) => {
      const end = t.ys[t.ys.length - 1];
      const teeth = Array.from({ length: 18 }, (_, i) => `L${(266 - (i + 1) * 14.55).toFixed(1)} ${i % 2 ? t.h - 14 : t.h - 3}`).join("");
      return (
        <>
          <path d={`M4 6H266V${t.h - 14}${teeth}Z`} fill="#fff" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
          {[93, end + 6].map((y) => <path key={y} d={`M18 ${y}H252`} stroke="#a3a3a3" strokeWidth="2" strokeDasharray="6 5" />)}
          <Name x={18} y={end + 32} size={21}>합계</Name>
          <Sum x={252} y={end + 32} size={23} ink={c}>{won(sum(gridOf(words, t).map((r) => moneyOf(r[1]))))}</Sum>
          <g data-part="bar">
            {[3, 1.5, 4, 1.5, 2.5, 1.5, 5, 2, 1.5, 3.5, 1.5, 2, 4, 1.5, 3, 1.5, 2, 5, 1.5, 3, 2, 1.5, 4, 1.5].map((w, i) => <rect key={i} x={48 + i * 7.4} y={end + 60} width={w} height="36" fill={INK} />)}
          </g>
        </>
      );
    },
  },
  {
    name: "of-settle", label: "정산표 (수량 × 단가 · 합계 저절로)", group: "영수증 · 정산", w: 460, h: 330, color: "#22c55e",
    slots: [title("정산표", 460)],
    table: {
      top: 88, pad: 52, x0: 10, cols: [170, 60, 100, 110], rows: [38, 38, 38, 38, 38],
      heads: { y: 56, h: 28, size: 16, init: ["항목", "수량", "단가", "금액"] },
      init: [["로고 시안", "2", "150,000", ""], ["인쇄비", "1", "80,000", ""]],
      cell: (c) => ({ size: 17, max: 40, align: c === 0 ? "left" : c === 1 ? "center" : "right" }),
    },
    art: ({ c, words, t }) => {
      // 금액 칸이 비어 있으면 수량 × 단가로 채워 보여 줘요
      const rows = gridOf(words, t).map(([, n, price, total]) => {
        const [a, b] = [moneyOf(n), moneyOf(price)];
        return { typed: !!total?.trim(), value: total?.trim() ? moneyOf(total) : a !== null && b !== null ? a * b : null };
      });
      const end = t.ys[t.ys.length - 1];
      return (
        <>
          {sheet(460, t.h, c, 86)}
          {rules(t)}
          <path d={`M8 ${end}H452`} stroke={INK} strokeWidth="2.5" />
          <g data-part="amount">
            {rows.map((r, i) => <Sum key={i} x={t.xs[4] - 4} y={(t.ys[i] + t.ys[i + 1]) / 2} size={17}>{r.typed || r.value === null ? "" : won(r.value).slice(0, -1)}</Sum>)}
          </g>
          <Name x={20} y={end + 26} size={21}>합계</Name>
          <Sum x={446} y={end + 26} size={24}>{won(sum(rows.map((r) => r.value)))}</Sum>
        </>
      );
    },
  },
  {
    name: "of-split", label: "더치페이 (한 사람 몫 저절로)", group: "영수증 · 정산", w: 280, h: 220, color: "#facc15",
    slots: [title("더치페이", 280)],
    table: form([["모두", "48,000원"], ["사람", "4명"], ["계좌", "받는 사람 이름"]], 58, 36, 280, 54),
    art: ({ c, words, t }) => {
      const [all, n] = gridOf(words, t).map((r) => moneyOf(r[1]));
      const end = t.ys[t.ys.length - 1];
      return (
        <>
          {sheet(280, t.h, c, 52)}
          {rules(t)}
          <path d={`M12 ${end + 2}H268`} stroke={INK} strokeWidth="2.5" />
          <Name x={18} y={end + 28} size={19}>한 사람</Name>
          <Sum x={264} y={end + 28} size={25}>{all !== null && n ? won(Math.ceil(all / n)) : "—"}</Sum>
        </>
      );
    },
  },
  {
    name: "of-paid", label: "입금 확인표 (☐ 누르면 받은 돈 저절로)", group: "영수증 · 정산", w: 310, h: 270, color: "#3b82f6",
    slots: [title("입금 확인", 310)],
    table: { top: 58, pad: 52, x0: 46, cols: [130, 120], rows: [40, 40, 40, 40], init: [["이름", "12,000"], ["이름", "12,000"], ["이름", "12,000"]], cell: (c) => ({ size: 19, max: 24, align: c ? "right" : "left" }) },
    art: ({ c, words, checks, t }) => {
      const paid = gridOf(words, t).map((r) => moneyOf(r[1]));
      const end = t.ys[t.ys.length - 1];
      return (
        <>
          {sheet(310, t.h, c, 52)}
          {rules(t)}
          {t.ys.slice(0, -1).map((y, i) => <Box key={i} at={i} x={16} y={(y + t.ys[i + 1]) / 2 - 11} on={checks.includes(i)} c={c} />)}
          <path d={`M12 ${end + 1}H298`} stroke={INK} strokeWidth="2.5" />
          <Name x={18} y={end + 27} size={18}>받은 돈</Name>
          <Sum x={292} y={end + 27} size={19}>{`${won(sum(paid.filter((_, i) => checks.includes(i)))).slice(0, -1)} / ${won(sum(paid))}`}</Sum>
        </>
      );
    },
  },
  {
    name: "of-budget", label: "예산 막대 (쓴 만큼 차요)", group: "영수증 · 정산", w: 320, h: 126, color: "#ef4444",
    slots: [{ x: 18, y: 10, w: 150, h: 32, size: 22, init: "이번 달 예산", max: 18, weight: 800, align: "left" }, { x: 18, y: 42, w: 284, h: 26, size: 17, init: "120,000 / 300,000원", max: 30, weight: 600, color: "#737373", align: "left" }],
    art: ({ c, words }) => {
      const [a, b] = words[1].split("/").map(moneyOf);
      const left = a !== null && b ? b - a : null;
      return (
        <>
          {sheet(320, 126, c)}
          <Sum x={302} y={26} size={17} ink={left !== null && left < 0 ? "#dc2626" : INK}>{left === null ? "" : left < 0 ? `${won(-left)} 넘음` : `${won(left)} 남음`}</Sum>
          <rect x="18" y="82" width="284" height="24" rx="12" fill="#e5e5e5" />
          <rect x="18" y="82" width={Math.max(24, Math.min(284, b ? (284 * (a ?? 0)) / b : 0))} height="24" rx="12" fill={c} />
        </>
      );
    },
  },
];
OFFICE.push(...PLANS, ...TIMES, ...TRACKERS, ...MONEY);

export const officeOf = new Map(OFFICE.map((o) => [o.name, o]));
