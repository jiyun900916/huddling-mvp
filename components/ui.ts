/**
 * 버튼 모양 한곳 모음 (docs/design.md 6-1 · D240)
 * - 핵심 버튼: 곤색 바탕 · 모서리 8 · 높이 40 (폰 44)
 * - 보조 버튼(혼자 있을 때): 흰 바탕 + 1px 선 · 높이 40 (폰 44)
 * - 글자만 버튼: 핵심 버튼 바로 옆 [취소] · [나중에]
 * 색·크기를 바꿀 땐 여기만 고쳐요 (디자인은 아직 초안이에요).
 */
export const BTN_MAIN =
  "inline-flex h-11 sm:h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-ink px-5 text-sm font-medium text-white hover:bg-ink-soft disabled:opacity-40";
export const BTN_SUB =
  "inline-flex h-11 sm:h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-neutral-200 bg-white px-4 text-sm text-neutral-700 hover:bg-neutral-50 disabled:opacity-40";
export const BTN_TEXT =
  "inline-flex h-11 sm:h-10 items-center justify-center whitespace-nowrap rounded-lg px-4 text-sm text-neutral-600 hover:bg-neutral-100";
