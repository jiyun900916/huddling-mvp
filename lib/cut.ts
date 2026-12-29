// ✂️ 배경 지우기 (D370): AI 모델 없이 색과 윤곽으로 물건을 따요. 사진은 이 기기 밖으로 나가지 않아요
// - 원본은 건드리지 않아요: 보드에는 '어떤 모양으로 땄는지'(PickItem.cut)만 저장하고, 보일 때마다 원본에서 다시 그려요
// - 화면 · 일꾼 어디서나 돌아가게 픽셀만 주고받아요. 계산은 cutEngine.js
import { Cut, paintCut, type CutState } from "./cutEngine";

/** 문지른 자국. p = [x, y, …] 사진 너비를 1로 · r = 붓 반지름 */
export type CutStroke = { p: number[]; r: number; cut?: boolean; lasso?: boolean; snap?: boolean };
export type CutEdge = { p: number[]; r: number; kind: "hard" | "soft"; amt: number };
export type CutShade = { p: number[]; r: number; kind: "add" | "cut"; amt: number };
export type CutPlan = {
  strokes: CutStroke[]; // 남길 곳을 고친 자국
  edges: CutEdge[]; // 또렷하게 · 섬세하게
  shades: CutShade[]; // 그림자로 더하거나 뺀 곳
  shadow: boolean; // 그림자까지 남길지
  dark: number; // 그림자 전체 진하기 0~150%
};
/** 보드에 저장하는 것. mask = PNG 주소: 빨강 = 물건, 초록 = 그림자 */
export type PickCut = CutPlan & { mask: string };
export type CutMask = { A: Uint8Array; S: Uint8Array; w: number; h: number };
export const NEW_CUT: CutPlan = { strokes: [], edges: [], shades: [], shadow: false, dark: 100 };
export const CUT_SIDE = 1000; // 보드 · 고치는 화면에서 쓰는 크기 (긴 쪽 px)

type Pix = Uint8ClampedArray;
export type CutAsk =
  | { op: "open"; id: number; d: Pix; w: number; h: number }
  | { op: "view"; id: number; plan: CutPlan }
  | { op: "mask"; id: number; plan: CutPlan }
  | { op: "paint"; d: Pix; w: number; h: number; m: CutMask; dark: number }
  | { op: "close"; id: number };
export type CutSeen = { cut: Pix; shade: Pix; w: number; h: number };
export type CutAnswer = { seen?: CutSeen; mask?: CutMask; d?: Pix };

type Desk = { cut: Cut; states: { key: string; s: CutState }[]; done?: CutState; lines: Map<string, number[]> };
const desks = new Map<number, Desk>();

function show(d: Desk, plan: CutPlan) {
  // 자국은 순서대로 쌓여요: 앞에서 그대로인 것은 다시 계산하지 않아요
  let s = d.states[0].s;
  plan.strokes.forEach((stroke, i) => {
    const key = JSON.stringify(stroke);
    if (d.states[i + 1]?.key !== key) {
      d.states.length = i + 1;
      d.states.push({ key, s: d.cut.apply(s, stroke) });
    }
    s = d.states[i + 1].s;
  });
  if (d.done !== s) {
    d.cut.finish(s);
    d.done = s;
  }
  const same = <T extends { p: number[] }>(list: T[]) =>
    list.map((e) => {
      const key = `${e.p}`;
      if (!d.lines.has(key)) d.lines.set(key, e.p);
      return { ...e, p: d.lines.get(key)! }; // 같은 자국은 같은 배열로 (무거운 계산을 기억해 둬요)
    });
  const shades = same(plan.shades);
  const cut = d.cut.compose(same(plan.edges), shades, !plan.shadow);
  return { cut, shade: d.cut.shadow(shades) };
}

export function runCut(a: CutAsk): CutAnswer {
  if (a.op === "open") {
    const cut = new Cut(a.d, a.w, a.h);
    desks.set(a.id, { cut, states: [{ key: "", s: cut.start() }], lines: new Map() });
    return {};
  }
  if (a.op === "close") {
    desks.delete(a.id);
    return {};
  }
  if (a.op === "paint") return { d: paintCut(a.d, a.w, a.h, a.m, a.dark) };
  const desk = desks.get(a.id);
  if (!desk) throw new Error("no desk");
  const { cut, shade } = show(desk, a.plan);
  if (a.op === "view") return { seen: { cut: cut.out, shade: shade.out, w: cut.w, h: cut.h } };
  const n = cut.w * cut.h;
  const [A, S] = [new Uint8Array(n), new Uint8Array(n)];
  for (let i = 0; i < n; i++) {
    A[i] = Math.round(desk.cut.A[i] * 255);
    if (a.plan.shadow) S[i] = shade.out[i * 4 + 3];
  }
  return { mask: { A, S, w: cut.w, h: cut.h } };
}
