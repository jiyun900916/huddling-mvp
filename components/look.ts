// 🎨 공통 모양 (D226) — 새 색을 만들지 않고, 이미 쓰는 기본 색(neutral · amber)을 한 벌로 모아 둬요
// 디자인은 초안이에요: 바꿀 땐 여기 한 곳만 고치면 돼요 (docs/design.md 3-7)

/** 말풍선: 흰 바탕 · 회색 테두리 · 회색 글씨 (마우스 · 키보드로 갔을 때 뜨는 짧은 안내) */
export const TIP = "rounded-md border border-neutral-200 bg-white px-2 py-0.5 text-xs text-neutral-700 shadow-sm";
/** 큰 말풍선 (여러 단어 안내) — 같은 색, 여백만 넉넉하게 */
export const TIP_LG = "rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-700 shadow-lg";

/** 강조 노랑 한 벌: 켜진 표시 · 눈에 띄게 할 것 (결정권자 왕관 등) */
export const HL = {
  on: "border-amber-300 bg-amber-50 text-amber-700", // 켜짐: 옅은 바탕 · 노랑 테두리 · 진한 노랑 글씨/아이콘
  hover: "hover:border-amber-300 hover:text-amber-700", // 꺼짐 → 마우스 올리면
  ink: "text-amber-700", // 바탕 없이 아이콘 · 글씨만
} as const;
