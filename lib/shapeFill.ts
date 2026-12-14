import { splitAlpha, withAlpha } from "./color";
import { isOpen } from "./shapePath";
import type { ShapeStyle } from "./types";

/** 보이는 면 색 (없으면 null). 예전에 [채우기]한 도형은 선 색을 연하게. 선 · 끊긴 모양은 면이 없어요 */
export const fillOf = (s: ShapeStyle) => (s.kind === "line" || s.kind === "arrow" || isOpen(s) ? null : (s.fillColor ?? (s.fill ? withAlpha(splitAlpha(s.color).hex, 18) : null)));
