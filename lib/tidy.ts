// 🧹 보드 자동 정리 (decisions D144 · D147)
// 일곱 가지 모양 모두 작업물(일정의 일 · 주제)로 먼저 나눠요. 사진의 뜻은 모르고 자료 정보와 색으로만 나눠요.
// - grid    그리드: 가로 = 레퍼런스 → 시안 → 최종본, 세로 = 작업물 (디자인 시안 비교)
// - treeH · treeV 트리: 프로젝트 → 작업물 → 레퍼런스 → 시안 1차 → … → 최종본 (프로젝트 구조 파악)
// - time    타임라인: 가로 = 날짜, 세로 = 작업물 (디자인 작업 과정 확인)
// - mind    마인드맵: 프로젝트 이름이 가운데, 작업물이 양쪽으로 (아이디어 연결)
// - gallery 갤러리: 작업물마다 원본 비율 · 같은 간격 (전체 작업물 탐색)
// - collage 콜라주: 작업물마다 살짝 겹치고 기울게 (감성적인 무드보드 제작)
// - bento   벤토: 작업물마다 큰 칸 하나 + 작은 칸들. 칸 비율에 맞춰 가운데를 보여 줘요 (원본은 그대로, 2026-12-25)
// - herring 헤링본: 모두 같은 크기, 줄마다 반 칸씩 어긋나게, 비슷한 색끼리 (색감 · 패턴 · 분위기 탐색)
// 정리한 자료에는 mark(무슨 모양 · 기울기 · 놓은 자리)를 남겨서, 기울기를 바꾸거나 한 장을 펼칠 때 그 묶음만 다시 놓아요.

import { hullOf } from "./boardGeo";
import { centerCrop } from "./crop";
import { DEFAULT_TEXT_STYLE } from "./fonts";
import { PICK_STAGES, type BoardItem, type LinkItem, type Pick, type PickItem, type PickStage, type PlanTask, type TidyBy, type TidyMark } from "./types";

type Box = { x: number; y: number; w: number; h: number };

const CARD_W = 200; // 자료 폭 (칸)
export const TILE_H = 250; // 헤링본 타일 높이
const GAP = 24; // 자료 사이 (간격 100%)
let gap = GAP; // 지금 정리하는 묶음의 자료 사이. tidyBoard가 시작할 때 정해요 (D151)
const COL_GAP = 96; // 종류 칸 사이
const LANE_PAD = 32; // 구역 안쪽 여백
const ROOT_SIZE = 76; // 프로젝트 이름 글씨. 멀리서 봐도 읽히게 (D147)
const WORK_SIZE = 56; // 작업물 이름 글씨
const BLOCK_W = 340; // 마인드맵 · 트리 구역의 가장 좁은 폭 (이름표가 안 잘리게)
const LANE_GAP = 72; // 구역 사이 (이름표 자리까지)
const HEAD_H = 68; // 맨 위 종류 이름 높이
const HEAD_W = 190;
const HEAD_GAP = 120; // 종류 이름과 첫 구역 사이. 폰에서 줄여 봐도 이름표와 안 겹치게
const SPLIT_FROM = 6; // 정보 없는 자료가 이보다 많으면 색 느낌으로 나눠요 [가정]

const at = (p: Pick) => p.stampAt ?? p.createdAt;
const stageOf = (p: Pick): PickStage => p.stage ?? "ref";
const flat = (s: string) => s.replace(/\s+/g, "").toLowerCase();
const first = (s: string) => s.trim().split(/\s+/)[0].toLowerCase();

/** 같은 일로 볼 이름: "로고" · "로고 무드"처럼 첫 낱말이 같거나, 한쪽이 다른 쪽에 들어 있어요 */
const sameWork = (a: string, b: string) => {
  const [x, y] = [flat(a), flat(b)];
  if (x === y) return true;
  if (first(a).length >= 2 && first(a) === first(b)) return true;
  return Math.min(x.length, y.length) >= 2 && (x.includes(y) || y.includes(x));
};

/** 🪞 지문(8×8 색)의 평균 색 → [색상 0~360, 진하기 0~1, 밝기 0~1]. 지문이 없으면 null */
export function toneOf(look?: string): [number, number, number] | null {
  if (!look || look.length < 6) return null;
  const sum = [0, 0, 0];
  // 흰 바탕에 작은 그림이 있어도 그림 색이 이기게, 진한 칸일수록 크게 쳐요
  let all = 0;
  for (let i = 0; i + 6 <= look.length; i += 6) {
    const c = [0, 2, 4].map((k) => parseInt(look.slice(i + k, i + k + 2), 16));
    const heavy = 0.15 + (Math.max(...c) - Math.min(...c)) / 255;
    all += heavy;
    c.forEach((v, k) => (sum[k] += v * heavy));
  }
  const [r, g, b] = sum.map((v) => v / all / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d, (max + max - d) / 2];
}

const moodOf = (t: [number, number, number] | null): string => {
  if (!t) return "문서 · 링크";
  if (t[1] < 0.08) return "흑백 · 회색";
  return t[0] < 75 || t[0] >= 320 ? "따뜻한 색" : "차가운 색";
};
const MOODS = ["따뜻한 색", "차가운 색", "흑백 · 회색", "문서 · 링크"];

/** 색이 비슷한 것끼리 옆에: 색 있는 것은 색상 순서, 흑백은 뒤에서 밝은 것부터, 지문이 없는 것은 맨 뒤 */
const tone = (look?: string) => {
  const t = toneOf(look);
  return !t ? 9000 : t[1] < 0.08 ? 2000 - t[2] * 1000 : (t[0] + 40) % 360;
};

type Lane = { name: string; picks: Pick[]; loose?: boolean };

/** 자료를 줄(작업 · 주제)로 나눠요 */
function lanesOf(picks: Pick[], tasks: PlanTask[], lookOf: (p: Pick) => string | undefined): Lane[] {
  const lanes: Lane[] = tasks.map((t) => ({ name: t.name.trim() || "이름 없는 일", picks: [] }));
  const byTask = new Map(tasks.map((t, i) => [t.id, lanes[i]]));
  const rest: Pick[] = [];
  for (const p of [...picks].sort((a, b) => at(a).localeCompare(at(b)))) {
    const topic = p.topic?.trim();
    let lane = p.taskId ? byTask.get(p.taskId) : undefined;
    if (!lane && topic) {
      lane = lanes.find((l) => flat(l.name) === flat(topic)) ?? lanes.find((l) => sameWork(l.name, topic));
      if (!lane) lanes.push((lane = { name: topic, picks: [] }));
    }
    if (lane) lane.picks.push(p);
    else rest.push(p);
  }
  const named = lanes.filter((l) => l.picks.length);
  if (!rest.length) return named;
  if (rest.length <= SPLIT_FROM) return [...named, { name: "아직 안 나눈 자료", picks: rest, loose: true }];
  return [
    ...named,
    ...MOODS.map((name) => ({ name, picks: rest.filter((p) => moodOf(toneOf(lookOf(p))) === name), loose: true })).filter((l) => l.picks.length),
  ];
}

const holds = (f: Box, b: Box) => {
  const [cx, cy] = [b.x + b.w / 2, b.y + b.h / 2];
  return cx >= f.x && cx <= f.x + f.w && cy >= f.y && cy <= f.y + f.h;
};
const boundsOf = (list: Box[]): Box => {
  const x = Math.min(...list.map((b) => b.x));
  const y = Math.min(...list.map((b) => b.y));
  return { x, y, w: Math.max(...list.map((b) => b.x + b.w)) - x, h: Math.max(...list.map((b) => b.y + b.h)) - y };
};
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export type TidyStyle = TidyMark["style"];
export type TidyLook = { tilt: number; way: TidyMark["way"]; gap?: number; by?: TidyBy }; // 기울기(도) · 대칭 / 왼쪽 / 오른쪽 · 간격(%) · 나누는 기준
export type Tidied = { items: BoardItem[]; box: Box; moved: number; lanes: number; stayed: number; set: string };

/** 자료 하나: 보드 칸 + 위에 얹은 것까지 차지하는 자리 */
type Card = { it: PickItem; p: Pick; box: Box; ratio: number; raw: number; open: boolean; loaded: boolean }; // raw = 원본 비율, ratio = 보이는 비율(자른 사진) // loaded = 위에 얹은 메모 · 그림이 있어요
/** 배치 결과. 자리는 모두 왼쪽 위 (0, 0) 기준이고, 마지막에 한꺼번에 옮겨요 */
// turn = 놓은 다음 제자리에서 돌릴 각도 · pivot = 기울기를 바꿔도 안 움직이는 점
type Plan = { spots: { c: Card; x: number; y: number; turn?: number }[]; made: BoardItem[]; w: number; h: number; pivot?: { x: number; y: number }; view?: Box };
type Cell = { name: string; stages: Card[][]; names: string[]; works?: boolean }; // stages = [레퍼런스, 시안, 최종본]. 종류로 나눴으면(works) 그 안은 작업물마다 (D152)
type Look = { color: string; title: string; look: TidyLook; toneOfCard: (c: Card) => number };

const fresh = () => ({ id: crypto.randomUUID() as string, tidy: true as const, rotate: 0, z: 0 });
const frame = (name: string, x: number, y: number, w: number, h: number): BoardItem => ({ ...fresh(), type: "frame", name, x, y, w, h });
const link = (from: string, to: string, more: Partial<LinkItem>): BoardItem => ({ ...fresh(), type: "link", from, to, x: 0, y: 0, w: 0, h: 0, ...more });
const words = (text: string, x: number, y: number, w: number, h: number, size: number, color: string): BoardItem => ({
  ...DEFAULT_TEXT_STYLE, ...fresh(), type: "text", text, bg: null, weight: 700, size, color, align: "left", x, y, w, h,
});
/** 이름표 상자: 프로젝트 이름(진하게) · 작업물 이름(하얗게). 글 길이에 맞춘 크기로 */
const tagSize = (text: string, size: number) => {
  const long = [...text].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 1 : 0.62), 0) * size;
  const w = Math.min(Math.max(long * 1.08 + 48, 220), 900);
  return { w: Math.round(w), h: Math.round(Math.ceil((long * 1.04) / (w - 32)) * size * 1.35 + 32) };
};
const tag = (text: string, x: number, y: number, w: number, h: number, size: number, dark: boolean): BoardItem => ({
  ...DEFAULT_TEXT_STYLE, ...fresh(), type: "text", text, bg: dark ? "#262626" : "#FFFFFF", weight: 700, size, color: dark ? "#FFFFFF" : "#171717", align: "center", radius: 16, x, y, w, h, z: 1,
});

/** 한 줄에 n장씩 왼쪽부터 놓아요 */
const flow = (list: Card[], n: number) => {
  const room = n * CARD_W + (n - 1) * gap;
  let [x, y, row, wide] = [0, 0, 0, 0];
  const spots = list.map((c) => {
    if (x > 0 && x + c.box.w > room + 1) [x, y, row] = [0, y + row + gap, 0];
    const spot = { c, x, y };
    x += c.box.w + gap;
    row = Math.max(row, c.box.h);
    wide = Math.max(wide, x - gap);
    return spot;
  });
  return { spots, w: wide, h: list.length ? y + row : 0 };
};

/** 가로 칸(종류 · 날짜) × 세로 줄(작업물) */
function tablePlan(cells: { name: string; cols: Card[][] }[], labels: string[], color: string, arrows = true): Plan {
  const used = labels.map((_, i) => cells.some((c) => c.cols[i].length));
  const alone = used.filter(Boolean).length === 1; // 한 종류뿐이면 옆으로 넓게

  // 칸마다 몇 장씩 놓을지: 가장 많은 줄을 기준으로 너무 길쭉하지 않게
  const per = used.map((_, i) => {
    const most = Math.max(...cells.map((c) => c.cols[i].length));
    return Math.min(alone ? 6 : 4, Math.max(1, alone ? most : Math.ceil(Math.sqrt(most * 1.5))));
  });
  const flows = cells.map((c) => c.cols.map((list, i) => flow(list, per[i])));
  // 칸 이름이 길면(작업물 이름) 칸도 그만큼 넓게
  const headW = labels.map((l) => Math.min(640, Math.max(HEAD_W, Math.ceil([...l].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 1 : 0.62), 0) * 42 * 1.05 + 12))));
  const colW = used.map((on, i) => (on ? Math.max(alone ? 0 : headW[i], HEAD_W, ...flows.map((f) => f[i].w)) : 0));
  const colX: number[] = [];
  let wide = LANE_PAD;
  used.forEach((on, i) => {
    colX.push(wide);
    if (on) wide += colW[i] + COL_GAP;
  });
  const laneW = wide - COL_GAP + LANE_PAD;

  const laneH = flows.map((f) => Math.max(...f.map((c) => c.h)) + LANE_PAD * 2);
  const top = alone ? 0 : HEAD_H + HEAD_GAP;
  const plan: Plan = { spots: [], made: [], w: laneW, h: top + laneH.reduce((a, b) => a + b, 0) + LANE_GAP * (cells.length - 1) };
  let y = top;
  cells.forEach((c, n) => {
    plan.made.push(frame(c.name, 0, y, laneW, laneH[n]));
    flows[n].forEach((f, i) => f.spots.forEach((s) => plan.spots.push({ c: s.c, x: colX[i] + s.x, y: y + LANE_PAD + s.y })));
    y += laneH[n] + LANE_GAP;
  });
  if (!alone) {
    // 맨 위에 종류 이름과 화살표
    let before = "";
    labels.forEach((label, i) => {
      if (!used[i]) return;
      const head = words(label, colX[i], 0, headW[i], HEAD_H, 42, color);
      plan.made.push(head);
      if (before && arrows) plan.made.push(link(before, head.id, { shape: "straight" }));
      before = head.id;
    });
  }
  return plan;
}

const gridPlan = (cells: Cell[], { color }: Look) => tablePlan(cells.map((c) => ({ name: c.name, cols: c.stages })), cells[0].names, color, !cells[0].works);

/** 날짜로 묶는 법: 자료 → [차례대로 놓을 열쇠, 보여 줄 이름] */
function daysOf(all: Pick[]): (p: Pick) => [string, string] {
  const two = (n: number) => String(n).padStart(2, "0");
  // 날짜 → 주 → 달: 칸이 12개를 넘으면 더 크게 묶어요 [가정]
  const by: ((p: Pick) => [string, string])[] = [
    (d: Date) => [`${two(d.getMonth() + 1)}.${two(d.getDate())}`, `${two(d.getMonth() + 1)}.${two(d.getDate())}`],
    (d: Date) => [`${two(d.getMonth() + 1)}.${Math.ceil(d.getDate() / 7)}`, `${d.getMonth() + 1}월 ${Math.ceil(d.getDate() / 7)}주`],
    (d: Date) => [two(d.getMonth() + 1), `${d.getMonth() + 1}월`],
  ].map((f) => (p: Pick) => {
    const d = new Date(at(p));
    const [key, label] = f(d);
    return [`${d.getFullYear()}.${key}`, label];
  });
  const of = by.find((f) => new Set(all.map((p) => f(p)[0])).size <= 12) ?? by[2];
  const years = new Set(all.map((p) => of(p)[0].slice(0, 4))).size > 1;
  return (p) => {
    const [key, label] = of(p);
    return [key, (years ? `${key.slice(2, 4)}년 ` : "") + label];
  };
}

function timePlan(cells: Cell[], { color }: Look): Plan {
  const all = cells.flatMap((c) => c.stages.flat());
  const of = daysOf(all.map((k) => k.p));
  const names = new Map(all.map((k) => of(k.p)));
  const keys = [...names.keys()].sort();
  return tablePlan(
    cells.map((c) => {
      const list = c.stages.flat().sort((a, b) => at(a.p).localeCompare(at(b.p)));
      return { name: c.name, cols: keys.map((key) => list.filter((k) => of(k.p)[0] === key)) };
    }),
    keys.map((k) => names.get(k)!),
    color,
  );
}

/** 이름 붙은 구역 하나에 자료를 담아요 */
type Block = { name: string; spots: { c: Card; x: number; y: number }[]; w: number; h: number };
const blockOf = (name: string, list: Card[], most: number): Block => {
  const f = flow(list, Math.min(most, Math.max(1, Math.ceil(Math.sqrt(list.length * 1.5)))));
  const w = Math.max(BLOCK_W, f.w + LANE_PAD * 2);
  const side = (w - LANE_PAD * 2 - f.w) / 2; // 좁으면 가운데로
  return { name, spots: f.spots.map((s) => ({ ...s, x: s.x + side })), w, h: f.h + LANE_PAD * 2 };
};
const put = (plan: Plan, b: Block, x: number, y: number): string => {
  const f = frame(b.name, x, y, b.w, b.h);
  plan.made.push(f);
  for (const s of b.spots) plan.spots.push({ c: s.c, x: x + LANE_PAD + s.x, y: y + LANE_PAD + s.y });
  return f.id;
};

/** 왼쪽 위가 (0, 0)이 되게 */
const settle = (plan: Plan): Plan => {
  const b = boundsOf([...plan.made.filter((m) => m.type !== "link").map(hullOf), ...plan.spots.map((s) => hullOf({ x: s.x, y: s.y, w: s.c.box.w, h: s.c.box.h, rotate: s.turn ?? 0 }))]);
  return {
    spots: plan.spots.map((s) => ({ ...s, x: s.x - b.x, y: s.y - b.y })),
    made: plan.made.map((m) => (m.type === "link" ? m : { ...m, x: m.x - b.x, y: m.y - b.y })),
    w: b.w,
    h: b.h,
    view: plan.view && { ...plan.view, x: plan.view.x - b.x, y: plan.view.y - b.y },
    pivot: plan.pivot && { x: plan.pivot.x - b.x, y: plan.pivot.y - b.y },
  };
};

function mindPlan(cells: Cell[], { color, title }: Look): Plan {
  const plan: Plan = { spots: [], made: [], w: 0, h: 0 };
  const TAG_GAP = 130; // 구역 사이 (이름표 자리)
  const branches = cells.map((c) => {
    const blocks = c.names.flatMap((name, i) => (c.stages[i].length ? [blockOf(name, c.stages[i], 4)] : []));
    return { name: c.name, blocks, t: tagSize(c.name, WORK_SIZE), h: blocks.reduce((a, b) => a + b.h, 0) + TAG_GAP * (blocks.length - 1) };
  });
  const FAR = 240; // 이름표끼리 사이 (선이 지나는 자리)
  const BRANCH_GAP = 190;
  // 키가 비슷해지게 오른쪽 · 왼쪽에 나눠요
  const sides: (typeof branches)[] = [[], []];
  const tall = [0, 0];
  for (const b of branches) {
    const k = tall[0] <= tall[1] ? 0 : 1;
    sides[k].push(b);
    tall[k] += b.h + BRANCH_GAP;
  }
  const t = tagSize(title, ROOT_SIZE);
  const root = tag(title, -t.w / 2, -t.h / 2, t.w, t.h, ROOT_SIZE, true);
  plan.made.push(root);
  sides.forEach((list, k) => {
    const dir = k === 0 ? 1 : -1;
    const tagW = Math.max(0, ...list.map((b) => b.t.w));
    const near = t.w / 2 + FAR;
    let y = -(tall[k] - BRANCH_GAP) / 2;
    for (const b of list) {
      const mid = y + b.h / 2;
      const node = tag(b.name, dir > 0 ? near : -near - b.t.w, mid - b.t.h / 2, b.t.w, b.t.h, WORK_SIZE, false);
      plan.made.push(node, link(root.id, node.id, { axis: "x", ends: "none", color }));
      let by = y;
      for (const block of b.blocks) {
        const bx = near + tagW + FAR * 0.8;
        const id = put(plan, block, dir > 0 ? bx : -bx - block.w, by);
        plan.made.push(link(node.id, id, { axis: "x", ends: "none", color }));
        by += block.h + TAG_GAP;
      }
      y += b.h + BRANCH_GAP;
    }
  });
  return settle(plan);
}

const dayOf = (p: Pick) => new Date(at(p)).toDateString();

/** 작업물 하나가 거쳐 온 길: 레퍼런스 → 1차 시안 → 2차 시안 → 최종본 */
const stemsOf = (cells: Cell[]) =>
  cells.map((c) => {
    const [refs, drafts, finals] = c.stages;
    // 시안은 날짜가 바뀌면 다음 차수 (D58과 같아요)
    const rounds = [...new Set(drafts.map((d) => dayOf(d.p)))].map((day) => drafts.filter((d) => dayOf(d.p) === day));
    const blocks = c.works ? c.names.flatMap((name, i) => (c.stages[i].length ? [blockOf(name, c.stages[i], 3)] : [])) : [
      ...(refs.length ? [blockOf("레퍼런스", refs, 3)] : []),
      ...rounds.map((list, i) => blockOf(`${i + 1}차 시안`, list, 3)),
      ...(finals.length ? [blockOf("최종본", finals, 3)] : []),
    ];
    const t = tagSize(c.name, WORK_SIZE);
    return { name: c.name, works: c.works, blocks, t, w: Math.max(t.w, ...blocks.map((b) => b.w)), h: Math.max(t.h, ...blocks.map((b) => b.h)) };
  });

function treeVPlan(cells: Cell[], { color, title }: Look): Plan {
  const plan: Plan = { spots: [], made: [], w: 0, h: 0 };
  const STEP = 180; // 위아래 사이 (선과 이름표 자리)
  const stems = stemsOf(cells);
  const wide = stems.reduce((a, s) => a + s.w, 0) + COL_GAP * (stems.length - 1);
  const t = tagSize(title, ROOT_SIZE);
  const root = tag(title, wide / 2 - t.w / 2, 0, t.w, t.h, ROOT_SIZE, true);
  plan.made.push(root);
  let x = 0;
  for (const s of stems) {
    const mid = x + s.w / 2;
    const node = tag(s.name, mid - s.t.w / 2, t.h + STEP, s.t.w, s.t.h, WORK_SIZE, false);
    plan.made.push(node, link(root.id, node.id, { shape: "elbow", axis: "y", ends: "none", color }));
    let y = t.h + STEP + s.t.h + STEP;
    let before = node.id;
    for (const b of s.blocks) {
      const id = put(plan, b, mid - b.w / 2, y);
      plan.made.push(link(before, id, { shape: "elbow", axis: "y", color, ...(s.works ? { ends: "none" as const } : {}) }));
      before = id;
      y += b.h + STEP;
    }
    x += s.w + COL_GAP;
  }
  return settle(plan);
}

function treeHPlan(cells: Cell[], { color, title }: Look): Plan {
  const plan: Plan = { spots: [], made: [], w: 0, h: 0 };
  const STEP = 200; // 좌우 사이 (선 자리)
  const ROW = 150; // 위아래 사이 (이름표 자리)
  const stems = stemsOf(cells);
  const tall = stems.reduce((a, s) => a + s.h, 0) + ROW * (stems.length - 1);
  const tagW = Math.max(...stems.map((s) => s.t.w));
  const t = tagSize(title, ROOT_SIZE);
  const root = tag(title, 0, tall / 2 - t.h / 2, t.w, t.h, ROOT_SIZE, true);
  plan.made.push(root);
  let y = 0;
  for (const s of stems) {
    const mid = y + s.h / 2;
    const node = tag(s.name, t.w + STEP, mid - s.t.h / 2, tagW, s.t.h, WORK_SIZE, false);
    plan.made.push(node, link(root.id, node.id, { shape: "elbow", axis: "x", ends: "none", color }));
    let x = t.w + STEP + tagW + STEP;
    let before = node.id;
    for (const b of s.blocks) {
      const id = put(plan, b, x, mid - b.h / 2);
      plan.made.push(link(before, id, { shape: "elbow", axis: "x", color, ...(s.works ? { ends: "none" as const } : {}) }));
      before = id;
      x += b.w + STEP;
    }
    y += s.h + ROW;
  }
  return settle(plan);
}

const isDoc = (k: Card) => k.p.kind === "file" || !k.p.thumb;
const rad = (deg: number) => (deg * Math.PI) / 180;
const spin = (x: number, y: number, deg: number) => {
  const [c, s] = [Math.cos(rad(deg)), Math.sin(rad(deg))];
  return { x: x * c - y * s, y: x * s + y * c };
};
/** 자료를 원본 비율로 (문서와, 위에 무언가 얹은 자료는 그대로) */
const whole = (k: Card, w: number): Card => {
  if (isDoc(k) || k.loaded) return k;
  const it = { ...k.it, w, h: Math.round(w / Math.min(Math.max(k.ratio, 0.3), 4)), rotate: 0 };
  return { ...k, it, box: hullOf(it) };
};
/** 결과를 통째로 기울여요: 사이 간격은 그대로 */
const lean = (plan: Plan, pivot: { x: number; y: number }, deg: number): Plan => {
  if (!deg) return { ...plan, pivot };
  const move = (x: number, y: number, w: number, h: number) => {
    const c = spin(x + w / 2 - pivot.x, y + h / 2 - pivot.y, deg);
    return { x: pivot.x + c.x - w / 2, y: pivot.y + c.y - h / 2 };
  };
  return {
    ...plan,
    pivot,
    spots: plan.spots.map((s) => ({ ...s, ...move(s.x, s.y, s.c.box.w, s.c.box.h), turn: (s.turn ?? 0) + deg })),
    made: plan.made.map((m) => (m.type === "link" ? m : { ...m, ...move(m.x, m.y, m.w, m.h), rotate: m.rotate + deg })),
  };
};

type Tile = { c: Card; x: number; y: number; turn: number }; // x, y = 한가운데
const corners = (t: Tile, pad: number) =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const p = spin((a * (t.c.box.w + pad)) / 2, (b * (t.c.box.h + pad)) / 2, t.turn);
    return [t.x + p.x, t.y + p.y];
  });
/** 기울어진 두 네모가 pad보다 가까운가요? */
const bump = (a: Tile, b: Tile, pad: number) => {
  const [p, q] = [corners(a, pad), corners(b, pad)];
  for (const deg of [a.turn, a.turn + 90, b.turn, b.turn + 90]) {
    const [nx, ny] = [Math.cos(rad(deg)), Math.sin(rad(deg))];
    const [u, v] = [p, q].map((pts) => pts.map(([x, y]) => x * nx + y * ny));
    if (Math.max(...u) <= Math.min(...v) + 0.01 || Math.max(...v) <= Math.min(...u) + 0.01) return false;
  }
  return true;
};

/** 대칭: 기둥마다 왼쪽 · 오른쪽으로 번갈아 기울여요. 같은 기둥은 간격이 같고, 기둥끼리는 안 닿는 만큼만 붙여요 */
const zigzag = (columns: Card[][], deg: number): { spots: Plan["spots"]; w: number; h: number } => {
  const all: Tile[] = [];
  columns.forEach((list, n) => {
    const turn = n % 2 ? deg : -deg;
    let y = 0;
    const col = list.map((c, i): Tile => {
      if (i) y += ((list[i - 1].box.h + c.box.h) / 2 + gap) / Math.cos(rad(deg));
      return { c, x: 0, y, turn };
    });
    const top = Math.min(...col.map((t) => hullOf({ x: 0, y: t.y - t.c.box.h / 2, w: t.c.box.w, h: t.c.box.h, rotate: turn }).y));
    for (const t of col) t.y -= top;
    if (n) {
      const near = all.filter((t) => columns[n - 1].includes(t.c) || (n > 1 && columns[n - 2].includes(t.c)));
      const at0 = Math.min(...near.map((t) => t.x));
      const free = (x: number) => !col.some((t) => near.some((o) => bump({ ...t, x }, o, gap)));
      let x = Math.max(...near.map((t) => t.x)) + 1600;
      for (const step of [80, 8, 1]) while (x - step > at0 && free(x - step)) x -= step;
      for (const t of col) t.x = x;
    }
    all.push(...col);
  });
  const b = boundsOf(all.map((t) => hullOf({ x: t.x - t.c.box.w / 2, y: t.y - t.c.box.h / 2, w: t.c.box.w, h: t.c.box.h, rotate: t.turn })));
  return { spots: all.map((t) => ({ c: t.c, x: t.x - t.c.box.w / 2 - b.x, y: t.y - t.c.box.h / 2 - b.y, turn: t.turn })), w: b.w, h: b.h };
};

/** 확정 → 최종본 → 시안 → 레퍼런스 차례 */
const rank = (k: Card) => (k.p.stage === "final" ? (k.p.approved ? 0 : 1) : k.p.stage === "confirm" ? 2 : 3);
const galleryOrder = ({ stages }: Cell) => {
  const all = stages.flat().sort((a, b) => rank(a) - rank(b)).map((k) => whole(k, CARD_W));
  return [...all.filter((k) => !isDoc(k)), ...all.filter(isDoc)];
};

function galleryPlan(cells: Cell[], { color, look }: Look): Plan {
  const plan: Plan = { spots: [], made: [], w: 0, h: 0 };
  const UNIT = CARD_W + gap;
  const WALL = 8 * (CARD_W + GAP); // 한 벽의 너비
  const HEAD = 84;
  const sym = look.way === "sym";
  let [x, y, row, used] = [0, 0, 0, 0]; // used = 기울기 · 간격이 처음 값일 때의 너비. 조절해도 묶음이 다음 줄로 안 넘어가게 (D151)
  for (const c of cells) {
    const list = galleryOrder(c);
    const span = (k: Card) => Math.max(1, Math.ceil((k.box.w + GAP) / (CARD_W + GAP) - 0.02));
    const units = list.reduce((a, k) => a + span(k), 0);
    const cols = Math.max(Math.min(8, Math.max(1, Math.round(Math.sqrt(units * 1.4)))), ...(sym ? [1] : list.map(span)));
    const tops = Array<number>(cols).fill(0);
    const columns: Card[][] = tops.map(() => []);
    let spots: Plan["spots"] = [];
    for (const k of list) {
      const n = sym ? 1 : span(k);
      // 가장 덜 찬 기둥에
      let best = 0;
      const topAt = (i: number) => Math.max(...tops.slice(i, i + n));
      for (let i = 1; i + n <= cols; i++) if (topAt(i) < topAt(best)) best = i;
      const top = topAt(best);
      spots.push({ c: k, x: best * UNIT, y: top });
      columns[best].push(k);
      tops.fill(top + k.box.h + gap, best, best + n);
    }
    let [w, h] = [cols * UNIT - gap, Math.max(...tops) - gap];
    if (sym) ({ spots, w, h } = zigzag(columns.filter((l) => l.length), look.tilt));
    else if (look.tilt) {
      // 비대칭: 작업물 묶음을 통째로 한 방향으로. 이름은 반듯하게 남겨서 찾기 쉽게
      const g = settle(lean({ spots, made: [], w, h }, { x: w / 2, y: h / 2 }, look.way === "left" ? -look.tilt : look.tilt));
      ({ spots, w, h } = g);
    }
    const flatW = cols * (CARD_W + GAP) - GAP;
    if (x > 0 && used + flatW > WALL) [x, y, row, used] = [0, y + row + 120, 0, 0];
    used += flatW + (CARD_W + GAP) / 2;
    plan.made.push(words(c.name, x, y, Math.max(w, CARD_W), 64, 36, color));
    for (const s of spots) plan.spots.push({ ...s, x: x + s.x, y: y + HEAD + s.y });
    row = Math.max(row, HEAD + h);
    x += Math.max(w, CARD_W) + UNIT / 2;
  }
  return settle({ ...plan, pivot: { x: 0, y: 0 } });
}

/** 이름마다 한 줄씩 반듯하게 (헤링본 · 콜라주 아래의 문서) */
const footer = (plan: Plan, groups: { name: string; list: Card[] }[], x0: number, y0: number, wide: number, color: string) => {
  let [x, y, row] = [0, 0, 0];
  for (const g of groups) {
    if (!g.list.length) continue;
    const f = flow(g.list, Math.min(4, g.list.length));
    const w = Math.max(f.w, 160);
    if (x > 0 && x + w > wide) [x, y, row] = [0, y + row + LANE_GAP, 0];
    if (g.name) plan.made.push(words(g.name, x0 + x, y0 + y, w, 48, 26, color));
    for (const s of f.spots) plan.spots.push({ ...s, x: x0 + x + s.x, y: y0 + y + 56 + s.y });
    row = Math.max(row, 56 + f.h);
    x += w + LANE_GAP;
  }
};
/** 놓은 자료가 실제로 차지하는 자리 (기울기까지) */
const hullOfPlan = (plan: Plan) => boundsOf(plan.spots.map((s) => hullOf({ x: s.x, y: s.y, w: s.c.box.w, h: s.c.box.h, rotate: s.turn ?? 0 })));

/** 헤링본 무늬 하나: 줄마다 반 칸씩 어긋나게 놓고 통째로 기울여요. open = 펼친 사진까지 */
function herringWall(tiles: Card[], look: TidyLook, open: boolean): Plan {
  const [W, H] = [CARD_W, TILE_H];
  const deg = look.way === "left" ? -look.tilt : look.tilt;
  const cols = Math.max(1, Math.round(Math.sqrt((tiles.length * 2 * (H + GAP)) / (W + GAP))));
  const tops = Array.from({ length: cols }, (_, i) => (i % 2 ? (H + gap) / 2 : 0)); // 줄마다 반 칸 어긋나게
  const plan: Plan = { spots: [], made: [], w: 0, h: 0 };
  for (let n = 0; n < tiles.length; n += cols) {
    const line = tiles.slice(n, n + cols).map((k, i) => ({ k, i }));
    // 펼친 사진부터 자리를 잡으면, 맞닿은 기둥의 아래쪽만 내려가요
    for (const { k, i } of [...line.filter((l) => l.k.open), ...line.filter((l) => !l.k.open)]) {
      if (!k.open || !open) {
        const it = { ...k.it, w: W, h: H, rotate: 0 };
        plan.spots.push({ c: { ...k, it, box: hullOf(it) }, x: i * (W + gap), y: tops[i] });
        tops[i] += H + gap;
        continue;
      }
      // 두 기둥 너비 안에서 원본 비율로, 반듯하게
      const i0 = Math.min(i, Math.max(0, cols - 2));
      const room = 2 * (W + gap) - gap;
      const ratio = Math.min(Math.max(k.ratio, 0.3), 4);
      const [c, s] = [Math.cos(rad(look.tilt)), Math.sin(rad(look.tilt))];
      const w = Math.round(Math.max(W, Math.min(room / (c + s / ratio), (H * 2 + gap) * ratio)));
      const h = Math.round(w / ratio);
      const high = w * s + h * c; // 기운 벽에서 차지하는 높이
      const top = Math.max(...tops.slice(i0, i0 + 2));
      const it = { ...k.it, w, h, rotate: 0 };
      plan.spots.push({ c: { ...k, it, box: hullOf(it) }, x: i0 * (W + gap) + (room - w) / 2, y: top + (high - h) / 2, turn: -deg });
      tops.fill(top + high + gap, i0, i0 + 2);
    }
  }
  const rows = Math.ceil(tiles.length / cols);
  return lean(plan, { x: (cols * (W + gap) - gap) / 2, y: (rows * (H + gap) - gap) / 2 }, deg); // 가운데 점은 펼쳐도 안 변해요
}

/** 나눈 묶음마다 무늬를 하나씩 (D153). 그 안에서는 색이 비슷한 차례로, 문서는 무늬 아래에 반듯하게 */
function herringPlan(cells: Cell[], { color, look, toneOfCard }: Look): Plan {
  const still = (k: Card) => isDoc(k) || k.loaded;
  const plan: Plan = { spots: [], made: [], w: 0, h: 0 };
  const HEAD = 96;
  const WALL = 9 * (CARD_W + GAP);
  const groups = cells.map((c) => {
    const all = c.stages.flat();
    return {
      name: c.name,
      docs: all.filter(still),
      tiles: all.filter((k) => !still(k)).sort((a, b) => toneOfCard(a) - toneOfCard(b) || at(a.p).localeCompare(at(b.p)) || a.it.id.localeCompare(b.it.id)),
    };
  });
  let [x, y, row, used] = [0, 0, 0, 0];
  let view: Box | undefined;
  // 문서만 있는 묶음은 맨 뒤에
  for (const g of [...groups.filter((k) => k.tiles.length), ...groups.filter((k) => !k.tiles.length)]) {
    const cols = Math.max(1, Math.round(Math.sqrt((g.tiles.length * 2 * (TILE_H + GAP)) / (CARD_W + GAP))));
    const flatW = Math.max(g.tiles.length ? cols : 0, Math.min(4, g.docs.length)) * (CARD_W + GAP);
    if (x > 0 && used + flatW > WALL) [x, y, row, used] = [0, y + row + 130, 0, 0];
    used += flatW + 120;
    const part: Plan = { spots: [], made: [], w: 0, h: 0 };
    let b: Box = { x: 0, y: 0, w: 0, h: -GAP };
    if (g.tiles.length) {
      part.spots = herringWall(g.tiles, look, true).spots;
      b = hullOfPlan(herringWall(g.tiles, look, false)); // 펼치기 전의 자리를 기준으로: 펼쳐도 다른 사진은 제자리
      if (!view) view = { x: 0, y: 0, w: 0, h: 0 };
    }
    const low = part.spots.length ? hullOfPlan(part) : b;
    footer(part, [{ name: "", list: g.docs }], b.x, Math.max(b.y + b.h, low.y + low.h) + GAP - 40, 900, color);
    const full = hullOfPlan(part);
    plan.made.push(words(g.name, x, y, Math.max(full.w, CARD_W * 1.5), 64, 36, color));
    for (const s of part.spots) plan.spots.push({ ...s, x: x + s.x - b.x, y: y + HEAD + s.y - b.y });
    row = Math.max(row, HEAD + full.y + full.h - b.y);
    // 펼친 사진은 두 기둥 안에 들어가서, 옆 묶음은 안 밀어요 (기둥이 하나일 때만 자리를 내줘요)
    const calm = part.spots.filter((s) => cols < 2 || !s.c.open);
    const right = calm.length ? hullOfPlan({ ...part, spots: calm }) : full;
    const w = Math.max(b.w, right.x + right.w - b.x, CARD_W);
    if (view && g.tiles.length) view = { x: 0, y: 0, w: Math.max(view.w, x + w), h: Math.max(view.h, y + HEAD + b.h) };
    x += w + 120;
  }
  return settle({ ...plan, pivot: { x: 0, y: 0 }, view }); // 처음에는 무늬가 화면에 꽉 차게
}

/** 늘 같은 값이 나오는 -1 ~ 1 (다시 정리해도 같은 모습) */
const dice = (id: string, n: number) => {
  let h = n * 7919;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return ((h >>> 0) % 2001) / 1000 - 1;
};

function collagePlan(cells: Cell[], { color }: Look): Plan {
  const plan: Plan = { spots: [], made: [], w: 0, h: 0 };
  const HEAD = 96;
  let [x, y, row, used] = [0, 0, 0, 0];
  for (const c of cells) {
    const still = (k: Card) => isDoc(k) || k.loaded;
    const all = galleryOrder(c);
    const photos = all.filter((k) => !still(k)).map((k, i) => whole(k, Math.round((k.p.approved || (i === 0 && all.length > 3) ? 270 : 225) * Math.min(1.25, Math.max(0.8, Math.sqrt(k.ratio))))));
    const part: Plan = { spots: [], made: [], w: 0, h: 0 };
    const cols = Math.max(1, Math.round(Math.sqrt(photos.length * 1.5)));
    const tops = Array<number>(cols).fill(0);
    const lefts = Array.from({ length: cols }, (_, i) => i * (210 + (gap - GAP) * 1.5)); // 사진 폭보다 조금 좁게 = 살짝 겹쳐요
    for (const k of photos) {
      const i = tops.indexOf(Math.min(...tops));
      part.spots.push({ c: k, x: lefts[i] + dice(k.p.id, 1) * 14, y: tops[i] + dice(k.p.id, 2) * 14, turn: Math.round(dice(k.p.id, 3) * 70) / 10 });
      tops[i] += k.box.h * 0.88 + gap - GAP;
    }
    const b0 = part.spots.length ? hullOfPlan(part) : { x: 0, y: 0, w: 0, h: -GAP };
    footer(part, [{ name: "", list: all.filter(still) }], b0.x, b0.y + b0.h + GAP - 40, 900, color);
    const b = hullOfPlan(part);
    const flatW = Math.max(cols * 210, CARD_W); // 간격을 바꿔도 묶음이 다음 줄로 안 넘어가게
    if (x > 0 && used + flatW > 1900) [x, y, row, used] = [0, y + row + 120, 0, 0];
    used += flatW + 150;
    plan.made.push(words(c.name, x, y, Math.max(b.w, CARD_W), 64, 36, color));
    for (const s of part.spots) plan.spots.push({ ...s, x: x + s.x - b.x, y: y + HEAD + s.y - b.y });
    row = Math.max(row, HEAD + b.h);
    x += b.w + 150;
  }
  return settle(plan);
}

/** 🍱 벤토 칸 자리 (3칸 너비 기준, [열, 줄, 너비, 높이]). 6장마다 큰 칸이 왼쪽 ↔ 오른쪽
 *  1장: 큰 칸 · 2장: 큰 칸 + 세로로 긴 칸 · 3장: 큰 칸 + 작은 칸 둘 · 그다음은 3칸씩 한 줄, 남는 줄은 넓게 */
export function bentoSlots(n: number): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  let row = 0;
  let flip = false;
  let left = n;
  while (left > 0) {
    const [big, side] = flip ? [1, 0] : [0, 2];
    if (left === 1) out.push([0, row, 3, 2]);
    else if (left === 2) out.push([big, row, 2, 2], [side, row, 1, 2]);
    else out.push([big, row, 2, 2], [side, row, 1, 1], [side, row + 1, 1, 1]);
    const used = Math.min(left, 3);
    left -= used;
    row += 2;
    // 작은 칸 한 줄 (3장), 남으면 넓게
    if (left > 0) {
      const k = Math.min(left, 3);
      if (k === 1) out.push([0, row, 3, 1]);
      else if (k === 2) out.push(flip ? [0, row, 1, 1] : [0, row, 2, 1], flip ? [1, row, 2, 1] : [2, row, 1, 1]);
      else out.push([0, row, 1, 1], [1, row, 1, 1], [2, row, 1, 1]);
      left -= k;
      row += 1;
    }
    flip = !flip;
  }
  return out;
}

function bentoPlan(cells: Cell[], { color }: Look): Plan {
  const plan: Plan = { spots: [], made: [], w: 0, h: 0 };
  const U = 220; // 작은 칸 한 변
  const step = U + gap;
  const WALL = 3 * (3 * (U + GAP) + 150);
  const HEAD = 84;
  let [x, y, row, used] = [0, 0, 0, 0];
  for (const c of cells) {
    const all = galleryOrder(c);
    const still = (k: Card) => isDoc(k) || k.loaded;
    const photos = all.filter((k) => !still(k));
    const part: Plan = { spots: [], made: [], w: 0, h: 0 };
    bentoSlots(photos.length).forEach(([cx, cy, cw, ch], i) => {
      const k = photos[i];
      const w = cw * U + (cw - 1) * gap;
      const h = ch * U + (ch - 1) * gap;
      // 가운데를 칸 비율대로. 직접 옮긴 범위가 있으면 그 가운데를 지켜요
      const size = centerCrop(k.raw, w / h);
      const was = k.it.crop;
      const mid = was ? { x: was.x + was.w / 2, y: was.y + was.h / 2 } : { x: 0.5, y: 0.5 };
      const crop = { ...size, x: Math.min(1 - size.w, Math.max(0, mid.x - size.w / 2)), y: Math.min(1 - size.h, Math.max(0, mid.y - size.h / 2)), auto: true as const };
      const full = size.w >= 0.999 && size.h >= 0.999;
      const it = { ...k.it, w, h, rotate: 0, crop: full ? undefined : crop };
      part.spots.push({ c: { ...k, it, box: hullOf(it), ratio: w / h }, x: cx * step, y: cy * step });
    });
    const b0 = part.spots.length ? hullOfPlan(part) : { x: 0, y: 0, w: 0, h: -GAP };
    footer(part, [{ name: "", list: all.filter(still) }], b0.x, b0.y + b0.h + GAP + 16, 3 * step, color);
    const b = hullOfPlan(part);
    const flatW = Math.max(3 * (U + GAP) - GAP, CARD_W);
    if (x > 0 && used + flatW > WALL) [x, y, row, used] = [0, y + row + 120, 0, 0];
    used += flatW + 150;
    plan.made.push(words(c.name, x, y, Math.max(b.w, CARD_W), 64, 36, color));
    for (const s of part.spots) plan.spots.push({ ...s, x: x + s.x - b.x, y: y + HEAD + s.y - b.y });
    row = Math.max(row, HEAD + b.h);
    x += Math.max(b.w, CARD_W) + 150;
  }
  return settle({ ...plan, pivot: { x: 0, y: 0 } });
}

type Look0 = { color: string; title: string; style: TidyStyle; look: TidyLook };
type Source = { picks: Pick[]; tasks: PlanTask[]; ratioOf: (p: Pick) => number; lookOf: (p: Pick) => string | undefined };
/** 다시 놓을 때: 기울기의 가운데 점을 그 자리에 두고, 원래 자리(ox, oy)도 이어받아요 */
type Keep = { set: string; px: number; py: number; ox: number; oy: number; open: Set<string>; free: Set<string> };

/** 자동 정리가 놓은 뒤로 사람이 안 건드린 자료들과, 묶음째 옮긴 거리 */
function stillIn(items: BoardItem[], set: string): { list: PickItem[]; dx: number; dy: number } {
  const all = items.filter((it): it is PickItem => it.type === "pick" && it.mark?.set === set && !it.hidden);
  const by = new Map<string, PickItem[]>();
  for (const it of all) {
    const m = it.mark!;
    if (m.free) continue;
    if (Math.abs(it.w - m.w) > 1 || Math.abs(it.h - m.h) > 1 || Math.abs(it.rotate - m.rot) > 0.2) continue; // 직접 키우거나 돌린 자료는 빼요
    const key = `${Math.round((it.x - m.x) / 3)},${Math.round((it.y - m.y) / 3)}`;
    by.set(key, [...(by.get(key) ?? []), it]);
  }
  const list = [...by.values()].sort((a, b) => b.length - a.length)[0] ?? [];
  return { list, dx: list[0] ? list[0].x - list[0].mark!.x : 0, dy: list[0] ? list[0].y - list[0].mark!.y : 0 };
}

/** 이 묶음의 모양 · 기울기. 없으면 null */
export const markOf = (items: BoardItem[], set: string | null | undefined): TidyMark | null =>
  (set && items.find((it): it is PickItem => it.type === "pick" && it.mark?.set === set)?.mark) || null;

/** 이 자료는 묶음과 기울기를 같이 하나요, 따로 하나요 (D150) */
export function tieOf(items: BoardItem[], it: PickItem): "with" | "solo" | null {
  if (!it.mark) return null;
  return it.mark.tie ?? (stillIn(items, it.mark.set).list.some((s) => s.id === it.id) ? "with" : "solo");
}

/** 🧹 놓인 묶음의 기울기를 바꾸거나 한 장을 펼쳐요. 직접 옮긴 자료의 자리와 크기는 건드리지 않아요 */
export function retidy(items: BoardItem[], src: Source, at0: { color: string; title: string }, set: string, patch: { look?: Partial<TidyLook>; open?: { id: string; on: boolean }; tie?: { ids: string[]; to: "with" | "solo" } }): Tidied | null {
  const { list, dx, dy } = stillIn(items, set);
  const still = new Set(list.map((it) => it.id));
  const all = items.filter((it): it is PickItem => it.type === "pick" && it.mark?.set === set && !it.hidden);
  const tie = (it: PickItem) => (patch.tie?.ids.includes(it.id) ? patch.tie.to : it.mark!.tie);
  const m = (list[0] ?? all[0])?.mark;
  if (!m || (!list.length && !patch.tie && !all.some((it) => tie(it) === "with"))) return null;
  const open = new Set(list.filter((it) => it.mark?.open).map((it) => it.id));
  if (patch.open) open[patch.open.on ? "add" : "delete"](patch.open.id);
  const only = new Set(all.map((it) => it.id));
  const free = new Set(all.filter((it) => !still.has(it.id)).map((it) => it.id)); // 직접 옮긴 자료: 있던 자리만 비워 둬요
  const next = items.map((it) => (it.type === "pick" && it.mark?.set === set ? { ...it, mark: it.hidden ? undefined : { ...it.mark, tie: tie(it) } } : it));
  return tidyBoard(next, src, { ...at0, style: m.style, look: { tilt: m.tilt, way: m.way, gap: m.gap, by: m.by, ...patch.look } }, only, { set, px: m.px + dx, py: m.py + dy, ox: m.ox + dx, oy: m.oy + dy, open, free });
}

/** 작업물이 아닌 다른 기준으로 나눠요 (D152) */
function sortBy(by: TidyBy, picks: Pick[], { title, lookOf, binOf, line }: { title: string; lookOf: (p: Pick) => string | undefined; binOf: (p: Pick) => string | undefined; line: boolean }): Lane[] {
  const list = [...picks].sort((a, b) => at(a).localeCompare(at(b)));
  const some = (l: Lane) => l.picks.length > 0;
  if (by === "stage") return PICK_STAGES.map(([stage, , name]) => ({ name, picks: list.filter((p) => stageOf(p) === stage) })).filter(some);
  if (by === "tone") return MOODS.map((name) => ({ name, picks: list.filter((p) => moodOf(toneOf(lookOf(p))) === name) })).filter(some);
  if (by === "date") {
    if (line) return [{ name: title, picks: list }]; // 타임라인은 이미 날짜 칸이 있어요: 한 줄로
    const of = daysOf(list);
    const names = new Map(list.map(of));
    return [...names.keys()].sort().map((key) => ({ name: names.get(key)!, picks: list.filter((p) => of(p)[0] === key) }));
  }
  const names = [...new Set(list.flatMap((p) => binOf(p) ?? []))].sort((a, b) => a.localeCompare(b, "ko", { numeric: true }));
  return [...names.map((name) => ({ name, picks: list.filter((p) => binOf(p) === name) })), { name: "이름 없는 자료", picks: list.filter((p) => !binOf(p)), loose: true }].filter(some);
}

/**
 * 보드를 고른 모양으로 정리해요. 놓을 자료가 없으면 null.
 * - only가 있으면 그 자료만. 다른 묶음과 그 이름 · 선은 그대로예요
 * - 👁 끈 것 · 묶은 것은 그대로 (전체를 정리할 때는 내가 만든 구역 안의 자료도)
 * - 자료 위에 얹은 메모 · 스티커 · 펜 선은 자료와 같이 움직여요
 * - 지난번에 자동으로 만든 구역 · 제목(tidy)은 지우고 새로 만들어요
 */
export function tidyBoard(items: BoardItem[], { picks, tasks, ratioOf, lookOf }: Source, { color, title, style, look }: Look0, only?: Set<string> | null, keep?: Keep): Tidied | null {
  const set = keep?.set ?? (crypto.randomUUID() as string);
  gap = (GAP * (look.gap ?? 100)) / 100;
  const pickOf = new Map(picks.map((p) => [p.id, p]));
  // 남는 묶음: 안 고른 자료가 하나라도 있으면 이름 · 구역을 그대로 둬요
  const left = new Set(only ? items.flatMap((it) => (it.type === "pick" && it.mark && !only.has(it.id) ? [it.mark.set] : [])) : []);
  const old = items.filter((it) => it.tidy && !(it.set && left.has(it.set)) && (!only || it.set));
  const gone = new Set(old.map((o) => o.id));
  const base = items.filter((it) => !gone.has(it.id) && !(it.type === "link" && (gone.has(it.from) || gone.has(it.to))));
  const frames = only ? [] : base.filter((it) => it.type === "frame" && !it.hidden);
  const movable = base.filter(
    (it): it is PickItem => it.type === "pick" && (!only || only.has(it.id)) && pickOf.has(it.pickId) && !it.hidden && !it.group && !it.mask && !frames.some((f) => holds(f, hullOf(it))),
  );
  if (!movable.length) return null;

  // 자료 위에 얹은 것은 그 자료와 한 몸 (겹쳐 있으면 위쪽 자료)
  const riders = new Map<string, BoardItem[]>();
  const onTop = (m: BoardItem, b: Box) => {
    const p = spin(b.x + b.w / 2 - m.x - m.w / 2, b.y + b.h / 2 - m.y - m.h / 2, -m.rotate);
    return Math.abs(p.x) <= m.w / 2 && Math.abs(p.y) <= m.h / 2;
  };
  for (const it of base) {
    if (it.type === "pick" || it.type === "frame" || it.type === "link" || it.tidy || it.hidden || it.group || (it.type === "sticker" && it.pin)) continue;
    const b = hullOf(it);
    const on = movable.filter((m) => onTop(m, b) && it.w * it.h <= m.w * m.h).sort((x, y) => y.z - x.z)[0];
    if (on) riders.set(on.id, [...(riders.get(on.id) ?? []), it]);
  }

  /** 자료와 얹은 것을 (cx, cy)를 가운데로 같이 돌려요 */
  const turned = <T extends BoardItem>(it: T, cx: number, cy: number, deg: number): T => {
    if (!deg) return it;
    const c = spin(it.x + it.w / 2 - cx, it.y + it.h / 2 - cy, deg);
    return { ...it, x: cx + c.x - it.w / 2, y: cy + c.y - it.h / 2, rotate: it.rotate + deg };
  };

  // 자료 하나가 차지할 자리. 위에 얹은 게 있으면 크기를 그대로 둬요 (그림이 어긋나지 않게)
  const loose = (id: string) => !!keep?.free.has(id);
  const own = new Map(riders); // 되돌리기 전의 얹은 것
  const slot = new Set(movable.filter((m) => !loose(m.id)).map((m) => m.pickId));
  // 직접 옮긴 자료도 있던 칸은 비워 둬요. 복제한 것은 칸이 따로 없어요
  const placed = movable.filter((m) => !loose(m.id) || (!slot.has(m.pickId) && slot.add(m.pickId)));
  const cards = placed.map((it): Card => {
    const p = pickOf.get(it.pickId)!;
    const raw = ratioOf(p);
    // 🍱 벤토가 자른 건 다른 모양에서 원래 사진으로, 직접 자른 건 그 비율대로 (2026-12-25)
    if (it.crop?.auto && style !== "bento") it = { ...it, crop: undefined };
    const ratio = it.crop ? (raw * it.crop.w) / it.crop.h : raw;
    const back = -(it.mark?.turn ?? 0); // 지난번에 기울인 만큼 먼저 되돌려요
    const on = (loose(it.id) ? undefined : riders.get(it.id))?.map((r) => turned(r, it.x + it.w / 2, it.y + it.h / 2, back));
    if (on) riders.set(it.id, on);
    const next = on ? { ...it, rotate: it.rotate + back } : { ...it, w: CARD_W, h: Math.round(Math.min(Math.max(CARD_W / ratio, 110), 320)), rotate: 0 };
    return { it: next, p, box: boundsOf([next, ...(on ?? [])].map(hullOf)), ratio, raw, open: !!keep?.open.has(it.id), loaded: !!on };
  });
  const cardsOf = new Map<string, Card[]>();
  for (const c of cards) cardsOf.set(c.p.id, [...(cardsOf.get(c.p.id) ?? []), c]); // Alt로 복제한 자료는 원본 옆에

  const here = [...cardsOf.keys()].map((id) => pickOf.get(id)!);
  const by = look.by ?? "work";
  const bins = new Map(placed.map((it) => [it.pickId, it.bin]));
  const lanes = by === "work" ? lanesOf(here, tasks, lookOf) : sortBy(by, here, { title, lookOf, binOf: (p) => bins.get(p.id), line: style === "time" });
  const works = by === "stage" ? lanesOf(here, tasks, lookOf) : null;
  const cardsIn = (list: Pick[], stage: PickStage) =>
    list
      .filter((p) => stageOf(p) === stage)
      // 레퍼런스는 색이 비슷한 것끼리, 시안 · 최종본은 주고받은 차례대로
      .sort((a, b) => (stage === "ref" ? tone(lookOf(a)) - tone(lookOf(b)) : 0) || at(a).localeCompare(at(b)))
      .flatMap((p) => cardsOf.get(p.id)!);
  const cells = lanes.map((l): Cell => {
    if (!works) return { name: l.name, stages: PICK_STAGES.map(([stage]) => cardsIn(l.picks, stage)), names: PICK_STAGES.map(([, , label]) => label) };
    const stage = PICK_STAGES.find(([, , label]) => label === l.name)![0];
    return { name: l.name, stages: works.map((k) => cardsIn(k.picks, stage)), names: works.map((k) => k.name), works: true };
  });
  const plan = { grid: gridPlan, mind: mindPlan, treeH: treeHPlan, treeV: treeVPlan, time: timePlan, herring: herringPlan, collage: collagePlan, gallery: galleryPlan, bento: bentoPlan }[style](cells, {
    color,
    title,
    look,
    toneOfCard: (c) => tone(lookOf(c.p)),
  });

  // 놓을 자리
  const going = new Set([...movable.map((m) => m.id), ...[...riders.values()].flat().map((r) => r.id)]);
  let x0 = 0;
  let y0 = 0;
  if (keep && plan.pivot) [x0, y0] = [keep.px - plan.pivot.x, keep.py - plan.pivot.y];
  else if (keep) [x0, y0] = [keep.ox, keep.oy];
  else {
    // 지난번 정리한 자리 → 자료가 있던 자리
    const was = movable.map((m) => m.mark).filter((m) => m && !left.has(m.set)).sort((a, b) => a!.oy - b!.oy || a!.ox - b!.ox)[0];
    const moved = was ? stillIn(items, was.set) : null;
    const spot = boundsOf(movable.map(hullOf));
    [x0, y0] = was ? [was.ox + moved!.dx, was.oy + moved!.dy] : [spot.x, spot.y];
    // 남겨 둔 것과 겹치면 가장 가까운 빈자리로 (남은 것은 안 밀어요)
    const stay = base.filter((it) => !going.has(it.id) && it.type !== "link" && !it.hidden && !(it.type === "sticker" && it.pin && going.has(it.pin))).map(hullOf);
    const free = (x: number, y: number) => {
      const near = { x: x - LANE_GAP, y: y - LANE_GAP, w: plan.w + LANE_GAP * 2, h: plan.h + LANE_GAP * 2 };
      return !stay.some((s) => overlaps(s, near));
    };
    if (!free(x0, y0)) {
      // 📐 보드 배치 규칙 (사용자 2026-12-21, D287 · design.md): 묶음과 주변 사이는 늘 72(LANE_GAP) 한 값,
      //    빈자리는 아래 먼저 → 없을 때만 옆 · 위
      const M = LANE_GAP;
      const tries: [number, number, boolean][] = stay.flatMap((s): [number, number, boolean][] => [
        [x0, s.y + s.h + M, true], [s.x, s.y + s.h + M, true],
        [s.x + s.w + M, y0, false], [s.x - plan.w - M, y0, false], [x0, s.y - plan.h - M, false], [s.x + s.w + M, s.y, false],
      ]);
      const [ax, ay] = [x0, y0];
      const far = (t: [number, number, boolean]) => Math.hypot(t[0] - ax, t[1] - ay);
      const ok = tries.filter(([x, y]) => free(x, y));
      const best = (ok.some((t) => t[2]) ? ok.filter((t) => t[2]) : ok).sort((a, b) => far(a) - far(b))[0];
      const under = boundsOf(stay);
      [x0, y0] = best ?? [x0, under.y + under.h + M];
    }
  }
  [x0, y0] = [Math.round(x0), Math.round(y0)];
  const pivot = plan.pivot ?? { x: 0, y: 0 };
  const mark = { set, style, tilt: look.tilt, way: look.way, gap: look.gap, by: look.by, px: keep?.px ?? x0 + pivot.x, py: keep?.py ?? y0 + pivot.y, ox: keep?.ox ?? x0, oy: keep?.oy ?? y0 };

  // 놓기
  const to = new Map<string, BoardItem>();
  const turnOf = new Map<string, number>();
  for (const { c, x, y, turn: lean = 0 } of plan.spots) {
    turnOf.set(c.p.id, lean);
    if (loose(c.it.id)) continue;
    const tie = keep ? c.it.mark?.tie : undefined;
    const turn = tie === "solo" ? 0 : lean; // 따로: 제자리에서 반듯하게
    const dx = x0 + x - c.box.x;
    const dy = y0 + y - c.box.y;
    const [cx, cy] = [x0 + x + c.box.w / 2, y0 + y + c.box.h / 2];
    const put1 = turned({ ...c.it, x: c.it.x + dx, y: c.it.y + dy }, cx, cy, turn);
    const it = { ...put1, x: Math.round(put1.x), y: Math.round(put1.y) };
    to.set(it.id, { ...it, mark: { ...mark, x: it.x, y: it.y, w: it.w, h: it.h, rot: it.rotate, turn, ...(c.open ? { open: true } : {}), ...(tie ? { tie } : {}) } });
    for (const r of riders.get(it.id) ?? []) to.set(r.id, turned({ ...r, x: r.x + dx, y: r.y + dy }, cx, cy, turn));
  }
  // 직접 옮긴 자료: 자리와 크기는 그대로, "같이"면 각도만 따라가요 (D150)
  for (const it of movable) {
    if (!loose(it.id) || !it.mark) continue;
    const was = it.mark.turn;
    const turn = it.mark.tie === "with" ? (turnOf.get(it.pickId) ?? 0) : it.mark.tie === "solo" ? 0 : was;
    const [cx, cy] = [it.x + it.w / 2, it.y + it.h / 2];
    to.set(it.id, { ...it, rotate: it.rotate + turn - was, mark: { ...it.mark, ...mark, turn, free: true } });
    for (const r of own.get(it.id) ?? []) to.set(r.id, turned(r, cx, cy, turn - was));
  }
  const made = plan.made.map((m) => ({ ...m, set, ...(m.type === "link" ? {} : { x: Math.round(m.x + x0), y: Math.round(m.y + y0) }) }) as BoardItem);
  return {
    items: [...base.map((it) => to.get(it.id) ?? it), ...made],
    box: plan.view ? { ...plan.view, x: x0 + plan.view.x, y: y0 + plan.view.y } : { x: x0, y: y0 - 32, w: plan.w, h: plan.h + 32 },
    moved: movable.length,
    lanes: lanes.length,
    stayed: only ? 0 : base.filter((it) => it.type === "pick" && !it.hidden && pickOf.has(it.pickId)).length - movable.length,
    set,
  };
}
