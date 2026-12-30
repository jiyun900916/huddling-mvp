/**
 * 버튼 모양 한곳 모음 (D240 → D332). 색 · 수치의 원본은 app/tokens.css, 견본은 /design
 * - 크기: 작게 32 (막대 · 떠 있는 칸, 손가락 화면 36) · 기본 40 · 크게 48. 손가락 화면은 tap이 보이지 않는 칸으로 44까지 눌리게 해요 (D395)
 * - 핵심: 로고 남색 + 흰 글자, 한 작업 영역에 하나 · 보조: 흰 바탕 + 선 · 글자만: 핵심 버튼 옆 [취소] · 삭제: 옅은 빨강
 * - 비활성은 여기서 정하지 않아요: disabled만 주면 globals.css의 공통 규칙이 실버로 바꿔요
 * - 상태: 기본 · 올림(hover) · 누름(active) · 초점(focus-visible) · 비활성(disabled)
 */
const BASE = "tap inline-flex items-center justify-center whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2";
const MD = "h-10 gap-1.5 rounded-lg text-ui font-medium";
const LG = "h-12 gap-2 rounded-menu text-body-lg font-semibold";
const SM = "h-8 pointer-coarse:h-9 gap-1 rounded-badge text-caption font-medium";
const MAIN = "bg-action text-on-action enabled:hover:bg-action-hover enabled:active:bg-action-press [a&]:hover:bg-action-hover [a&]:active:bg-action-press";
const SUB = "border border-default bg-surface text-primary enabled:hover:bg-hover enabled:active:bg-press [a&]:hover:bg-hover";
const PLAIN = "quiet text-secondary enabled:hover:bg-hover enabled:active:bg-press [a&]:hover:bg-hover";
export const BTN_MAIN = `${BASE} ${MD} ${MAIN} px-5`;
export const BTN_SUB = `${BASE} ${MD} ${SUB} px-[19px]`; // 선 1 + 19 = 핵심 버튼의 20과 같게
export const BTN_TEXT = `${BASE} ${MD} ${PLAIN} px-4`;
/** 지우기처럼 되돌리기 어려운 일. 묻는 창 안에서만 */
export const BTN_DANGER = `${BASE} ${MD} bg-danger text-error enabled:hover:bg-[color-mix(in_srgb,var(--background-color-danger)_90%,var(--text-color-error))] px-5`;
export const BTN_MAIN_LG = `${BASE} ${LG} ${MAIN} px-6`;
export const BTN_SUB_LG = `${BASE} ${LG} ${SUB} px-6`;
export const BTN_MAIN_SM = `${BASE} ${SM} ${MAIN} px-3`;
export const BTN_SUB_SM = `${BASE} ${SM} ${SUB} px-3`;
export const BTN_TEXT_SM = `${BASE} ${SM} ${PLAIN} px-2`;

/** 고르는 칩 (자료 종류 등). 높이는 어디서나 36 (32는 얇고 44는 뭉툭해요), 손가락 화면은 보이지 않는 칸으로 44까지 눌려요. 여러 줄이면 pointer-coarse:gap-y-2 (D395). 고른 것은 선택 바탕 + 선택 글자. aria-pressed를 함께 줘요 */
export const chip = (on: boolean) => `relative inline-flex min-h-9 items-center gap-1 rounded-full px-3.5 text-ui pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-1 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus ${on ? "bg-chip-on font-semibold text-selected" : "bg-surface text-secondary ring-1 ring-inset ring-default enabled:hover:text-selected"}`;
/** 대문의 체험 버튼: chip과 같은 크기. 하늘 바탕에서도 고른 것이 보이게 선택 바탕만 한 단계 진해요 (D395) */
export const chipBig = (on: boolean) => `${chip(on)} shrink-0 justify-center ${on ? "!bg-selected" : ""}`;

/** 여럿 중 고르는 네모 버튼 (분위기 색 · 보이는 위치 · 꾸밈 종류): 평소엔 흰 바탕 + 옅은 회색 실선, 올리면 회색과 하늘 중간의 연한 색.
 *  고르면 하늘 바탕 + 그 하늘을 반 단계 짙게 한 실선 (D396). 크기와 모서리는 쓰는 곳에서 */
export const pickTile = (on: boolean) =>
  `border transition-colors ${on ? "border-picked bg-selected font-semibold text-selected" : "border-control bg-surface text-secondary hover:text-selected"}`;

/** 상태 배지: 색은 WorkState의 statePill. 그림자 · 투명도 · 선 없이. 기본은 md */
export const BADGE = {
  sm: "inline-flex items-center gap-1 rounded-badge px-2 py-1 text-xs font-medium leading-[1.4]",
  md: "inline-flex items-center gap-[5px] rounded-badge px-2.5 py-[5px] text-caption font-semibold leading-[1.4]",
  lg: "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-ui font-semibold leading-[1.4]",
} as const;

/**
 * 글 입력칸 (D332): 높이 44 (폰 48) · 글자 16 (폰에서 화면이 확대되지 않게) · 경계는 border-control
 * 오류는 aria-invalid를 주면 경계가 빨강으로 바뀌어요. 아래에 원인 + 해결 방법을 글로 함께 적어요
 */
export const INPUT =
  "h-12 sm:h-11 w-full rounded-lg border border-control bg-surface px-3 text-body-lg text-primary outline-none aria-invalid:border-error [&[readonly]]:border-readonly [&[readonly]]:bg-readonly [&[readonly]]:text-readonly";
export const TEXTAREA = `${INPUT.replace("h-12 sm:h-11 ", "")} min-h-24 resize-y py-2.5 leading-relaxed`;

/** 화면 안에 머무는 안내 칸 (D332): 색 + 아이콘 + 문장으로 알려요. 방금 한 일의 결과는 토스트(showUndo) */
export const NOTICE = {
  info: "rounded-xl bg-info px-3 py-2.5 text-ui text-primary",
  warn: "rounded-xl bg-warning px-3 py-2.5 text-ui text-primary",
  error: "rounded-xl bg-danger px-3 py-2.5 text-ui text-primary",
  done: "rounded-xl bg-success px-3 py-2.5 text-ui text-primary",
} as const;

/**
 * 화면 너비 한곳 모음 (D277 · 사용자: 넓은 화면에서 양옆이 비지 않게, 중간에 툭 바뀌지 않게)
 * - PAGE: 내용 최대 1800px. 화면마다 따로 쓰던 896 · 1024 · 1104px를 이걸로 맞춰요
 * - PAGE_PAD: 양옆 여백을 끊어서 (폰 20 · 태블릿 30 · 노트북 40 · 1280부터 50px · 2026-12-27 사용자: 10단위로). 숫자는 globals.css .page-pad에 있고, 오른쪽은 스크롤바 폭만큼 빼서 양쪽이 똑같이 보여요
 * - AUTO_GRID: 카드가 220px보다 작아지지 않게 들어가는 만큼 칸을 채워요 (폰은 늘 2칸)
 * 긴 글 · 입력 칸 · 대화상자는 읽기 편한 폭을 그대로 써요.
 */
export const PAGE = "w-full max-w-[1800px]";
export const PAGE_PAD = "page-pad";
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
  "h-8 rounded-lg bg-surface ring-1 ring-inset ring-control px-3 text-xs text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-11";
/** 숫자 · 짧은 코드 칸: 안쪽 여백만 8 (좁은 패널에서 글자 자리를 남겨요) */
export const FIELD_NUM =
  "h-8 rounded-lg bg-surface ring-1 ring-inset ring-control px-2 text-xs tabular-nums text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-11 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";
export const ICON_BTN =
  "quiet grid h-8 w-8 shrink-0 place-items-center rounded-lg text-secondary hover:bg-hover pointer-coarse:h-11 pointer-coarse:w-11";
export const SEG = "flex items-center rounded-lg bg-muted p-0.5";
export const SEG_ITEM = "h-7 rounded-md px-2 text-xs pointer-coarse:h-10";
export const SEG_ON = "bg-surface font-semibold text-selected shadow-sm";
export const SEG_OFF = "text-secondary";
export const POPOVER = "rounded-xl bg-surface p-3 shadow-lg ring-1 ring-black/5";
export const GROUP_TITLE = "text-xs font-semibold text-tertiary";
export const CAPTION = "text-xs text-tertiary";
