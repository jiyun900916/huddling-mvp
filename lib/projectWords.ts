// 🗂️ 프로젝트 검색어 (D251): 프로젝트마다 그 프로젝트를 찾을 법한 말을 모아 둬요.
// 이름 · 주체(클라이언트)에서 낱말을 뽑고, 리픽 사전의 유사어를 붙여요 (모루 커피 → 카페 · coffee).
// 내가 더한 말(words)은 더하고, 뺀 말(wordsOff)은 빼요 — 프로젝트 안에 따로 저장해요.
import type { Drawer } from "./types";
import { builtInWords } from "./similar";
import { tidyText } from "./searchText";

export const WORDS_MAX = 30;
export const WORD_LEN = 20;
const norm = (w: string) => tidyText(w).toLowerCase().trim();

/** 붙여 쓴 한글(문화축제)은 안쪽 두 글자 이상 조각도 사전에서 찾아봐요 */
function pieces(tok: string): string[] {
  if (!/^[가-힣]{3,}$/.test(tok)) return [tok];
  const out = [tok];
  for (let i = 0; i < tok.length; i++) for (let j = i + 2; j <= tok.length; j++) if (j - i < tok.length) out.push(tok.slice(i, j));
  return out;
}

/** 자동으로 모은 검색어 — 이름 · 주체에서 */
export function autoWords(d: Pick<Drawer, "name" | "owner">): string[] {
  const toks = tidyText(`${d.name} ${d.owner ?? ""}`).split(/\s+/).filter((w) => /[가-힣]{1,}|[a-z]{3,}/i.test(w));
  const own = new Set(toks.map(norm));
  const out: string[] = [];
  const seen = new Set<string>();
  for (const t of toks)
    for (const p of pieces(t)) {
      const near = builtInWords(p);
      if (!near.length) continue;
      if (p !== t && !own.has(norm(p))) near.unshift(p); // 문화축제 → 축제도
      for (const w of near) if (!own.has(norm(w)) && !seen.has(norm(w))) (seen.add(norm(w)), out.push(w));
    }
  return out;
}

/** 이 프로젝트의 검색어 = 내가 더한 말 + 자동으로 모은 말 − 뺀 말 */
export function projectWords(d: Pick<Drawer, "name" | "owner" | "words" | "wordsOff">): string[] {
  const off = new Set((d.wordsOff ?? []).map(norm));
  const seen = new Set<string>();
  return [...(d.words ?? []), ...autoWords(d)].filter((w) => !off.has(norm(w)) && !seen.has(norm(w)) && seen.add(norm(w))).slice(0, WORDS_MAX);
}

/** 저장 전에 다듬기: 빈 말 · 겹친 말 빼고, 길이 · 개수 제한 */
export function cleanWords(list: string[] | undefined): string[] {
  const seen = new Set<string>();
  return (list ?? []).map((w) => w.trim().slice(0, WORD_LEN)).filter((w) => w && !seen.has(norm(w)) && seen.add(norm(w))).slice(0, WORDS_MAX);
}
