// 🏷️ 스티커 · 🎀 테이프 그림 (slices S25b ② · decisions D28 · D39)
// - 그림 = 직접 그린 단순 그림(SVG) + 기기 이모지. OpenMoji는 쓰지 않아요 (출처 표시가 번거로움)
// - 모든 그림은 viewBox라서 크기를 바꾸면 같이 커지고 작아져요

import type { StickerItem, TapeItem, TapePattern } from "@/lib/types";

type Group = "회의용" | "일상용";

export interface StickerDef {
  name: string;
  label: string;
  group: Group;
  w: number; // 처음 크기 (보드 칸)
  h: number;
  emoji?: string; // 기기 이모지
  free?: boolean; // 비율 안 지키고 늘리기 (형광펜 밑줄)
  toggle?: boolean; // 누르면 ☐ ↔ ☑
}

const E = (name: string, emoji: string, label: string, group: Group): StickerDef => ({ name, emoji, label, group, w: 90, h: 90 });

export const STICKERS: StickerDef[] = [
  // 회의용 (D28)
  E("ok", "✅", "결정", "회의용"),
  E("no", "❌", "탈락", "회의용"),
  E("ask", "❓", "질문", "회의용"),
  E("star", "⭐", "중요", "회의용"),
  E("warn", "⚠️", "주의", "회의용"),
  E("redo", "🔁", "수정 필요", "회의용"),
  { name: "vote", label: "투표 점", group: "회의용", w: 44, h: 44 },
  { name: "n1", label: "1번", group: "회의용", w: 70, h: 70 },
  { name: "n2", label: "2번", group: "회의용", w: 70, h: 70 },
  { name: "n3", label: "3번", group: "회의용", w: 70, h: 70 },
  { name: "la", label: "A 라벨", group: "회의용", w: 70, h: 70 },
  { name: "lb", label: "B 라벨", group: "회의용", w: 70, h: 70 },
  E("due", "📅", "마감", "회의용"),
  E("who", "👤", "이름표", "회의용"),
  // 일상용 (D28)
  { name: "date", label: "날짜 도장", group: "일상용", w: 190, h: 100 },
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

export const STICKER_GROUPS: Group[] = ["회의용", "일상용"];

const byName = new Map(STICKERS.map((s) => [s.name, s]));
export const stickerOf = (name: string): StickerDef => byName.get(name) ?? STICKERS[0];

/** 오늘 날짜 "2026.12.12" (📆 날짜 도장은 붙인 날을 기억해요) */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

const INK = "#262626";
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

/** 스티커 그림 하나 (보드 위 · 꾸미기 상자 미리보기 같이 써요) */
export function StickerArt({ name, on, date }: { name: string; on?: boolean; date?: string }) {
  const s = stickerOf(name);
  const svg = (vb: string, body: React.ReactNode, stretch = false) => (
    <svg viewBox={vb} preserveAspectRatio={stretch ? "none" : "xMidYMid meet"} className="block h-full w-full overflow-visible" aria-hidden>
      {body}
    </svg>
  );
  if (s.emoji)
    return svg(
      "0 0 100 100",
      <text x="50" y="54" fontSize="78" textAnchor="middle" dominantBaseline="central" style={{ fontFamily: EMOJI_FONT }}>
        {s.emoji}
      </text>,
    );
  const badge = (text: string, fill: string, round: boolean) =>
    svg(
      "0 0 100 100",
      <>
        {round ? <circle cx="50" cy="50" r="44" fill={fill} /> : <rect x="8" y="8" width="84" height="84" rx="20" fill={fill} />}
        <text x="50" y="53" fontSize="54" fontWeight="800" fill="#fff" textAnchor="middle" dominantBaseline="central" fontFamily="system-ui, sans-serif">
          {text}
        </text>
      </>,
    );
  switch (name) {
    case "vote":
      return svg("0 0 100 100", <circle cx="50" cy="50" r="44" fill="#ef4444" />);
    case "n1":
    case "n2":
    case "n3":
      return badge(name.slice(1), INK, true);
    case "la":
      return badge("A", "#2563eb", false);
    case "lb":
      return badge("B", "#db2777", false);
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
          <text x="95" y="62" fontSize="28" fontWeight="800" textAnchor="middle" dominantBaseline="central" fontFamily="ui-monospace, monospace">
            {date ?? today()}
          </text>
        </g>,
      );
    case "arrow":
      return svg(
        "0 0 220 70",
        <g fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 42 C 60 30, 130 48, 200 34" />
          <path d="M176 16 L 202 34 L 178 54" />
        </g>,
      );
    case "pig":
      // 🐷 꼬불 고리가 하나 있는 손그림 화살표 (사용자 요청, D39)
      return svg(
        "0 0 240 130",
        <g fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 100 C 50 104, 84 96, 106 78 C 128 60, 132 28, 112 22 C 90 16, 82 52, 108 70 C 140 92, 180 84, 222 62" />
          <path d="M196 52 L 224 61 L 206 86" />
        </g>,
      );
    case "mark":
      return svg("0 0 300 40", <path d="M4 12 Q 150 2 296 9 L 293 31 Q 150 39 7 30 Z" fill="rgba(250,204,21,0.55)" />, true);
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
export function decorLabel(it: StickerItem | TapeItem): string {
  if (it.type === "tape") return `${TAPE_PATTERNS.find(([p]) => p === it.pattern)?.[1] ?? ""} 테이프`;
  const s = stickerOf(it.name);
  if (s.toggle) return `체크칸 ${it.on ? "☑" : "☐"}`;
  if (s.name === "date") return `날짜 도장 ${it.date ?? ""}`;
  return `${s.label} 스티커`;
}
