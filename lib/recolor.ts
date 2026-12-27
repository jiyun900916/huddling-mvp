// 🎨 디자인 시스템 색 바꾸기 한 벌 (2026-12-27): 색 · 이름 · 나온 자리 · 처음 추천 조합이 늘 같이 움직이게
import { colorName, shownName } from "./colorNames";
import type { ColorSpot, StyleItem } from "./types";

type Patch = Partial<Omit<StyleItem, "type" | "id">>;
const touched = (it: StyleItem): Patch => ({
  drafted: (it.drafted ?? []).filter((p) => p !== "colors"),
  edited: [...new Set([...(it.edited ?? []), "colors" as const])],
  // 처음 고칠 때 리픽이 추천한 조합을 남겨 둬요 → [추천 조합으로]
  first: it.first ?? (it.drafted?.includes("colors") ? { colors: it.colors, names: it.names } : undefined),
});
const namesOf = (it: StyleItem) => it.colors.map((c, i) => shownName(it.names?.[i], c));

/** i번째 색을 바꿔요 (i = -1이면 더해요). at = 사진에서 뽑은 자리 */
export function recolor(it: StyleItem, i: number, hex: string, at?: ColorSpot): Patch {
  const names = namesOf(it);
  const spots = { ...it.spots };
  const old = it.colors[i];
  if (i < 0 || !old) {
    spots[hex] = { at };
    return { colors: [...it.colors, hex], names: [...names, colorName(hex)], spots, ...touched(it) };
  }
  const was = spots[old] ? spots[old].was : old;
  if (hex !== old && it.colors.filter((c) => c === old).length < 2) delete spots[old];
  spots[hex] = { at, was };
  return {
    colors: it.colors.map((c, j) => (j === i ? hex : c)),
    names: names.map((n, j) => (j === i && n === colorName(old) ? colorName(hex) : n)), // 직접 지은 이름은 그대로
    spots,
    ...touched(it),
  };
}
export function dropColor(it: StyleItem, i: number): Patch {
  return { colors: it.colors.filter((_, j) => j !== i), names: namesOf(it).filter((_, j) => j !== i), ...touched(it) };
}
/** 리픽이 처음 추천한 조합으로 */
export function firstColors(it: StyleItem): Patch {
  return { ...it.first, spots: undefined, first: undefined, edited: (it.edited ?? []).filter((p) => p !== "colors"), drafted: [...new Set([...(it.drafted ?? []), "colors" as const])] };
}
