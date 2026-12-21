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
