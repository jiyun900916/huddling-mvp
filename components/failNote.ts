// 🔁 같은 오류가 또 나면 다른 방법을 알려요 (D239)
// 처음엔 "다시 눌러 주세요". 같은 일이 또 실패하면 새로고침 · 다른 탭 닫기 · 의견 보내기를 알려요.
const counts = new Map<string, number>();

export function failNote(key: string, msg: string): string {
  const n = (counts.get(key) ?? 0) + 1;
  counts.set(key, n);
  if (n < 2) return msg;
  const head = msg.replace(/\s*(새로고침한 뒤 |잠시 뒤 )?다시 눌러 주세요\.?$/, "").trim();
  return `${head} 같은 오류가 또 났어요. 화면을 새로고침하거나, 열려 있는 다른 리픽 탭을 닫고 해 보세요. 그래도 안 되면 도움말의 [의견 보내기]로 알려 주세요.`;
}
