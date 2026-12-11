// 🔍 디그 검색 장부 (slices S4 · S9 · decisions D9 · D25) — 브라우저 안에서만 찾아요.
// 대상: 제목 · 설명 · 사이트 이름 · 📝 메모 · 드로어 이름
// 초성(ㄱㅁㅈ → 공모전)으로도 찾아요 (S9). 조사 떼기(파랑을 → 파랑)는 S9의 남은 부분이에요.

import MiniSearch, { type Query } from "minisearch";
import type { Drawer, Pick } from "./types";

type Doc = {
  id: string;
  title: string;
  description: string;
  siteName: string;
  memo: string;
  drawers: string;
  chosung: string; // 위 글자들의 초성 버전 (한글이 든 낱말만)
};

export interface DigIndex {
  search: (query: string) => string[]; // 맞는 픽 id, 잘 맞는 순서
}

// ---------- 초성 ----------

const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const SYLLABLE_START = 0xac00; // 가
const SYLLABLE_END = 0xd7a3; // 힣

/** "공모전" → "ㄱㅁㅈ". 한글 글자가 아닌 건 그대로 둬요 ("CTA버튼" → "CTAㅂㅌ"). */
export function toChosung(text: string): string {
  let out = "";
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    out += code >= SYLLABLE_START && code <= SYLLABLE_END ? CHO[Math.floor((code - SYLLABLE_START) / 588)] : ch;
  }
  return out;
}

const HAS_SYLLABLE = /[가-힣]/;
/** 초성만 친 말인지 (ㄱ~ㅎ만으로 이루어짐) */
export const isChosungOnly = (term: string) => /^[ㄱ-ㅎ]+$/.test(term);

function chosungWords(...texts: string[]): string {
  return texts
    .join(" ")
    .split(/[\s\p{P}\p{S}]+/u)
    .filter((w) => HAS_SYLLABLE.test(w))
    .map(toChosung)
    .join(" ");
}

// ---------- 장부 ----------

const TEXT_FIELDS = ["title", "description", "siteName", "memo", "drawers"];

export function buildDigIndex(picks: Pick[], drawers: Drawer[]): DigIndex {
  const nameOf = new Map(drawers.map((d) => [d.id, d.name]));
  const mini = new MiniSearch<Doc>({
    fields: [...TEXT_FIELDS, "chosung"],
    searchOptions: {
      boost: { title: 2, memo: 2, drawers: 1.5 },
      prefix: true, // "파" → "파란", "버튼" → "버튼이" 처럼 앞부분만 쳐도 찾아요
      fuzzy: (term) => (term.length >= 5 ? 0.2 : false), // 긴 영어 단어의 오타만 조금 봐줘요 [가정]
    },
  });
  mini.addAll(
    picks.map((p) => {
      const doc = {
        id: p.id,
        title: p.kind === "image" ? "캡처" : (p.title ?? ""),
        description: p.description ?? "",
        siteName: p.siteName,
        memo: p.memo,
        drawers: p.drawerIds.map((id) => nameOf.get(id) ?? "").join(" "),
      };
      return { ...doc, chosung: chosungWords(doc.title, doc.siteName, doc.memo, doc.drawers, doc.description) };
    }),
  );

  return {
    search: (query) => {
      const terms = query.trim().split(/\s+/).filter(Boolean);
      if (terms.length === 0) return [];
      // 낱말마다 따로 찾고, 모든 낱말이 들어 있는 픽만 (AND)
      // 초성만 친 낱말(ㄱㅁㅈ)은 초성 장부에서, 나머지는 원래 글자에서 찾아요
      const tree: Query = {
        combineWith: "AND",
        queries: terms.map((t) =>
          isChosungOnly(t)
            ? { queries: [t], fields: ["chosung"], prefix: true, fuzzy: false }
            : { queries: [t], fields: TEXT_FIELDS },
        ),
      };
      return mini.search(tree).map((r) => String(r.id));
    },
  };
}
