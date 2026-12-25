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

/**
 * 화면 너비 한곳 모음 (D277 · 사용자: 넓은 화면에서 양옆이 비지 않게, 중간에 툭 바뀌지 않게)
 * - PAGE: 내용 최대 1800px. 화면마다 따로 쓰던 896 · 1024 · 1104px를 이걸로 맞춰요
 * - PAGE_PAD: 양옆 여백이 화면 너비의 4% (폰 16px ~ 큰 화면 64px)로 부드럽게
 * - AUTO_GRID: 카드가 220px보다 작아지지 않게 들어가는 만큼 칸을 채워요 (폰은 늘 2칸)
 * 긴 글 · 입력 칸 · 대화상자는 읽기 편한 폭을 그대로 써요.
 */
export const PAGE = "w-full max-w-[1800px]";
export const PAGE_PAD = "px-[clamp(1rem,4vw,4rem)]";
export const AUTO_GRID = "grid-cols-[repeat(auto-fill,minmax(min(220px,calc(50%_-_0.75rem)),1fr))]";
export const AUTO_GRID_SM = "grid-cols-[repeat(auto-fill,minmax(min(160px,calc(50%_-_0.75rem)),1fr))]";

/**
 * 막대 · 떠 있는 칸 안의 작은 조작 (docs/design.md 3-2 · 3-3 · 3-4 · D236) — 2026-12-25 사용자: "간격 · 라운드 제각각"
 * 그라데이션 · 효과 · 이미지 채우기 칸이 모두 이걸 써요. 새 숫자를 쓰지 말고 여기서 골라요.
 * - 높이: PC 32 · 폰 44 (손가락)
 * - 모서리: 입력칸 · 단추 8 · 고르기 판(회색 틀) 8 안의 칸 6 (= 8 − 틈 2) · 떠 있는 창 16 · 사진 칸 8
 * - 글자: 12 (작은 글자 · 단추) · 묶음 제목은 12 굵게 회색
 * - 간격: 칸끼리 8 · 아이콘과 글자 4 · 묶음 사이 12
 */
export const FIELD =
  "h-8 rounded-lg bg-neutral-100 px-3 text-xs text-neutral-800 outline-none focus-visible:ring-2 focus-visible:ring-ink pointer-coarse:h-11";
/** 숫자 · 짧은 코드 칸: 안쪽 여백만 8 (좁은 패널에서 글자 자리를 남겨요) */
export const FIELD_NUM =
  "h-8 rounded-lg bg-neutral-100 px-2 text-xs tabular-nums text-neutral-800 outline-none focus-visible:ring-2 focus-visible:ring-ink pointer-coarse:h-11 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";
export const ICON_BTN =
  "grid h-8 w-8 shrink-0 place-items-center rounded-lg text-neutral-600 hover:bg-neutral-100 disabled:opacity-40 pointer-coarse:h-11 pointer-coarse:w-11";
export const SEG = "flex items-center rounded-lg bg-neutral-100 p-0.5";
export const SEG_ITEM = "h-7 rounded-md px-2 text-xs pointer-coarse:h-10";
export const SEG_ON = "bg-white font-semibold text-neutral-900 shadow-sm";
export const SEG_OFF = "text-neutral-600";
export const POPOVER = "rounded-2xl bg-white p-3 shadow-lg ring-1 ring-black/5";
export const GROUP_TITLE = "text-xs font-semibold text-neutral-500";
export const CAPTION = "text-xs text-neutral-500";
export const BTN_SUB_SM =
  "inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-neutral-200 bg-white px-3 text-xs text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 pointer-coarse:h-11";
export const BTN_TEXT_SM = "inline-flex h-8 items-center rounded-lg px-2 text-xs text-neutral-600 hover:bg-neutral-100 disabled:opacity-30 pointer-coarse:h-11";
