// 🏁 결과물 이름 (D201): 최종본 버전(v1 · v2)은 "같은 일 + 같은 결과물"끼리만 묶어요.
// 직접 적은 이름(pick.product)이 먼저, 없으면 메모 · 파일 이름에서 자동으로 찾아요. [가정] 낱말은 쓰면서 늘려요.
import type { Pick } from "./types";

/** 디자이너가 결과물을 부르는 말 (긴 것부터 맞춰 봐요) */
const WORDS = [
  "상세페이지",
  "카드뉴스",
  "배경화면",
  "워드마크",
  "청첩장",
  "초대장",
  "현수막",
  "브로슈어",
  "리플렛",
  "리플릿",
  "팜플렛",
  "팸플릿",
  "썸네일",
  "포스터",
  "뒤표지",
  "메뉴판",
  "캐릭터",
  "스티커",
  "패키지",
  "책갈피",
  "랜딩",
  "배너",
  "전단",
  "티켓",
  "피드",
  "명함",
  "로고",
  "심볼",
  "표지",
  "목차",
  "봉투",
  "라벨",
  "간판",
  "아이콘",
  "굿즈",
  "엽서",
  "쿠폰",
].sort((a, b) => b.length - a.length);
/** 결과물 이름 앞에 붙으면 같이 써요 (가로 배너 · 세로 현수막 · 메인 포스터) */
const MODS = new Set([
  "가로",
  "세로",
  "정사각",
  "기념",
  "메인",
  "서브",
  "모바일",
  "웹",
  "인쇄",
  "인쇄용",
  "웹용",
  "큰",
  "작은",
]);
const SAME: Record<string, string> = { 리플릿: "리플렛", 팸플릿: "팜플렛" };
const NOISE =
  /^(최종|확정|최종본|확정본|완성|수정|수정본|v\d+|\d+차|\d+\s*[x×]\s*\d+)$/i;

function fromWords(text: string): string | null {
  const words = text.split(/\s+/).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const k = WORDS.find((x) => w.includes(x));
    if (!k) continue;
    const word = SAME[k] ?? (w.endsWith(k) && /^[가-힣]+$/.test(w) ? w : k); // 뒤표지 → 뒤표지, 심볼만 → 심볼
    return i > 0 && MODS.has(words[i - 1]) ? `${words[i - 1]} ${word}` : word;
  }
  return null;
}

/** 메모 · 파일 이름에서 결과물 이름 찾기. 못 찾으면 "" */
export function guessProduct(memo: string, fileName?: string): string {
  const head = memo.trim().split(/\s+[—–-]\s+|\s+·\s+|[(\n]/)[0] ?? "";
  const hit =
    fromWords(head) ??
    fromWords(memo) ??
    fromWords(
      (fileName ?? "").replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " "),
    );
  if (hit) return hit;
  const rest = head
    .split(/\s+/)
    .filter((w) => w && !NOISE.test(w))
    .join(" ");
  return [...rest].slice(0, 16).join("");
}

/** 이 자료의 결과물 이름 (직접 적은 것 → 자동) */
export const productOf = (p: Pick): string =>
  p.product?.trim() || guessProduct(p.memo ?? "", p.fileName);
