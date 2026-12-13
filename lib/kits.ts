// ⭐ 내 묶음 (slices S25c · decisions D28 · D99): 보드에서 자주 쓰는 조합을 저장해 두고 통째로 꺼내요
// 자료(사진 · 링크)는 프로젝트마다 다른 거라 묶음에는 안 들어가요. 글 · 스티커 · 테이프 · 도형 · 그림 · 구역 · 선만
import type { BoardItem, FrameItem, Kit, ShapeItem, StickerItem, TextItem } from "./types";

export const KIT_NAME_MAX = 20;

const solid = (items: BoardItem[]) => items.filter((it) => it.type !== "link");

export function kitSize(items: BoardItem[]): { w: number; h: number } {
  const list = solid(items);
  return { w: Math.max(1, ...list.map((it) => it.x + it.w)), h: Math.max(1, ...list.map((it) => it.y + it.h)) };
}

/** 고른 칸 → 묶음. 왼쪽 위 끝이 (0, 0)이 되게 옮겨요. 찍힌 도장과 사이 연결선도 같이 */
export function packKit(list: BoardItem[], ids: string[]): BoardItem[] {
  const want = new Set(ids);
  const items = list
    .filter((it) => it.type !== "link" && it.type !== "pick" && !it.hidden && (want.has(it.id) || (it.type === "sticker" && !!it.pin && want.has(it.pin))))
    .sort((a, b) => a.z - b.z);
  if (!items.length) return [];
  const have = new Set(items.map((it) => it.id));
  const x = Math.min(...items.map((it) => it.x));
  const y = Math.min(...items.map((it) => it.y));
  return [
    ...items.map((it, i): BoardItem => ({ ...it, x: it.x - x, y: it.y - y, z: i + 1, ...(it.type === "sticker" && it.pin && !have.has(it.pin) ? { pin: undefined } : {}) })),
    ...list.filter((l) => l.type === "link" && have.has(l.from) && have.has(l.to)),
  ];
}

/** 묶음 → 보드에 놓을 새 칸들. id를 모두 새로 지어서 몇 번을 꺼내도 따로예요. 날짜 도장은 오늘로 */
export function layKit(items: BoardItem[], at: { x: number; y: number }, z: number, day: string): BoardItem[] {
  const ids = new Map<string, string>();
  const fresh = (id: string) => {
    if (!ids.has(id)) ids.set(id, crypto.randomUUID());
    return ids.get(id)!;
  };
  return items.map((it, i): BoardItem => {
    if (it.type === "link") return { ...it, id: fresh(it.id), from: fresh(it.from), to: fresh(it.to) };
    const base = { ...it, id: fresh(it.id), x: it.x + at.x, y: it.y + at.y, z: z + i, group: it.group && fresh(it.group) };
    if (base.type !== "sticker") return base;
    return { ...base, ...(base.pin ? { pin: fresh(base.pin) } : {}), ...(base.name === "date" ? { date: day } : {}) };
  });
}

// ---------- 기본 묶음 3개 (D28) ----------

const YELLOW = "#FFF3A3";
const PINK = "#FFD6E0";
const GREEN = "#D9F5C5";
const SKY = "#CDEBFF";
const WHITE = "#FFFFFF";

let n = 0;
const at = (x: number, y: number, w: number, h: number) => ({ id: `kit-${++n}`, x, y, w, h, rotate: 0, z: n });
const note = (x: number, y: number, w: number, h: number, bg: string | null, text: string, more: Partial<TextItem> = {}): TextItem => ({
  ...at(x, y, w, h),
  type: "text",
  font: "pretendard",
  weight: 400,
  size: 22,
  color: "#171717",
  align: "left",
  bg,
  text,
  ...more,
});
const frame = (w: number, h: number, name: string): FrameItem => ({ ...at(0, 0, w, h), type: "frame", name });
const sticker = (name: string, x: number, y: number, w: number, h: number): StickerItem => ({ ...at(x, y, w, h), type: "sticker", name });
const spot = (x: number, y: number, w: number, h: number): ShapeItem => ({ ...at(x, y, w, h), type: "shape", kind: "rect", color: "#A3A3A3", size: 3, dash: "dash" });

export const BASE_KITS: Kit[] = [
  {
    id: "base-meeting",
    name: "회의 기록",
    items: [
      frame(820, 650, "회의 기록"),
      sticker("date", 30, 30, 190, 100),
      note(240, 48, 550, 60, null, "회의 이름", { size: 36, weight: 700 }),
      note(30, 160, 240, 230, YELLOW, "✅ 결정\n• "),
      note(290, 160, 240, 230, PINK, "❓ 질문\n• "),
      note(550, 160, 240, 230, GREEN, "할 일\n☐ \n☐ "),
      note(30, 410, 760, 210, WHITE, "메모\n", { lined: true }),
    ],
  },
  {
    id: "base-daily",
    name: "오늘 일지",
    items: [
      frame(580, 600, "오늘 일지"),
      sticker("date", 30, 30, 190, 100),
      sticker("happy", 460, 35, 90, 90),
      note(30, 150, 520, 220, WHITE, "오늘 할 일\n☐ \n☐ \n☐ ", { lined: true }),
      note(30, 390, 250, 180, GREEN, "잘된 점\n• "),
      note(300, 390, 250, 180, SKY, "내일은\n• "),
    ],
  },
  {
    id: "base-ab",
    name: "시안 A/B 비교",
    items: [
      frame(960, 720, "시안 A/B 비교"),
      sticker("la", 30, 30, 70, 70),
      sticker("lb", 495, 30, 70, 70),
      spot(30, 115, 435, 300),
      spot(495, 115, 435, 300),
      note(30, 435, 210, 160, GREEN, "좋은 점\n• ", { size: 20 }),
      note(255, 435, 210, 160, PINK, "아쉬운 점\n• ", { size: 20 }),
      note(495, 435, 210, 160, GREEN, "좋은 점\n• ", { size: 20 }),
      note(720, 435, 210, 160, PINK, "아쉬운 점\n• ", { size: 20 }),
      note(30, 615, 900, 80, YELLOW, "✅ 결정: "),
    ],
  },
];
