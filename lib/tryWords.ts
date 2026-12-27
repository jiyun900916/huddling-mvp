// 💡 추천 검색어 (2026-12-27 사용자): 내 자료에 자주 나오는 말. 메모 · 제목 · 파일 이름 · 작업 이름만 봐요
import { tidyText } from "./searchText";
import type { Pick } from "./types";

const TAIL = /(에서는|에서도|에서|에는|에선|에도|으로|까지|부터|처럼|이랑|하고|은|는|이|가|을|를|의|에|로|과|와|도|만)$/;
const SKIP = new Set("그리고 하지만 이거 저거 그거 여기 저기 거기 이미지 사진 캡처 파일 문서 자료 최종 진짜 수정 수정본 완료 확인 중 안 것 예시 이름 없음 스크린샷 kakaotalk screenshot image img png jpg jpeg webp pdf pptx docx xlsx hwp hwpx final copy new www com http https".split(" "));

/** 자료 여러 개에 나온 말을 많이 나온 순서로. 두 자료 이상에 나온 말만 */
export function tryWords(picks: Pick[], max = 6): string[] {
  const seen = new Map<string, { n: number; name: string }>();
  for (const p of picks) {
    if (p.deletedAt) continue;
    const words = new Set<string>();
    for (const raw of tidyText([p.memo, p.title, p.fileName, p.topic].filter(Boolean).join(" ")).split(/[^\p{L}\p{N}]+/u)) {
      const cut = /[가-힣]{3,}/.test(raw) ? raw.replace(TAIL, "") : raw;
      const w = [...cut].length >= 2 ? cut : raw;
      if (/\d/.test(w) || SKIP.has(w.toLowerCase()) || !(/^[가-힣]{2,8}$/.test(w) || /^[a-z]{3,14}$/i.test(w))) continue;
      words.add(w);
    }
    for (const w of words) {
      const k = w.toLowerCase(), was = seen.get(k);
      seen.set(k, { n: (was?.n ?? 0) + 1, name: was?.name ?? w });
    }
  }
  return [...seen.values()].filter((v) => v.n > 1).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "ko")).slice(0, max).map((v) => v.name);
}
