import type { ShapeKind } from "./types";

/** 도형 이름 한 벌 (D160) */
export const SHAPE_NAMES: Record<ShapeKind, string> = {
  line: "선",
  arrow: "화살표",
  rect: "네모",
  ellipse: "동그라미",
  diamond: "마름모",
  trapezoid: "사다리꼴",
  parallelogram: "평행사변형",
  polygon: "다각형",
  star: "별",
  free: "자른",
};
