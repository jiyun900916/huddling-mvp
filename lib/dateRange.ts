// 📅 기간이 거꾸로인지 (D384). 날짜 선택기의 min · max는 직접 적으면 안 막혀서, 저장하기 전에 여기서 봐요
export const END_FIRST = "종료일은 시작일과 같거나 뒤여야 해요. 아직 저장되지 않았어요";
/** 마지막 날이 시작일보다 빠른가요 (하루짜리 = 같은 날은 괜찮아요. 한쪽이 비면 볼 것이 없어요) */
export const isFlipped = (start?: string | null, end?: string | null) => !!start && !!end && end < start;
/** 연도를 적는 중인가요: 2026을 치는 동안 0002 · 0020이 먼저 들어와요 */
export const isTyping = (...days: (string | null | undefined)[]) => days.some((d) => !!d && d < "1000");
