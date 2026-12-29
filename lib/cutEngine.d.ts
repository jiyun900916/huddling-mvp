// ✂️ 배경 지우기 계산(cutEngine.js)의 모양 (D370)
type Pix = Uint8ClampedArray;
type Out = { out: Pix; w: number; h: number };
export type CutState = { fg: Uint8Array; base: Uint8Array; ex: Uint8Array | null };
export class Cut {
  constructor(d: Pix, w: number, h: number);
  A: Float32Array;
  start(): CutState;
  apply(s: CutState, stroke: { p: number[]; r: number; cut?: boolean; lasso?: boolean; snap?: boolean }): CutState;
  finish(s: CutState): Out;
  compose(edges: object[], shades?: object[], only?: boolean): Out;
  shadow(shades?: object[]): Out;
}
export function paintCut(full: Pix, W: number, H: number, m: { A: Uint8Array; S: Uint8Array; w: number; h: number }, so: number): Pix;
