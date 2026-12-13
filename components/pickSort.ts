// 자료 정렬 (D118): 📂 가져오기 목록과 🔍 찾기 창이 같이 써요 (홈 줄은 늘 최근순)
import type { PickSort } from "@/lib/store";
import type { Pick } from "@/lib/types";

// 가나다순은 메모 → 제목 → 사이트 이름
export const SORTS: [PickSort, string][] = [
  ["recent", "최근순"],
  ["oldest", "오래된순"],
  ["name", "가나다순"],
];
const nameOf = (p: Pick) => (p.memo || p.title || p.siteName || "캡처").trim();
export function sortPicks(picks: Pick[], sort: PickSort) {
  if (sort === "recent") return picks; // 원래 최근 것부터
  if (sort === "oldest") return [...picks].reverse();
  return [...picks].sort((a, b) => nameOf(a).localeCompare(nameOf(b), "ko", { numeric: true }));
}
