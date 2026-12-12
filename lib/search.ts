// 🔍 디그 검색 장부 (slices S4 · S9 · decisions D9 · D25) — 브라우저 안에서만 찾아요.
// 대상: 제목 · 설명 · 사이트 이름 · 📝 메모 · 드로어 이름 · 🔎 문서 속 글자 (D70)
// 초성(ㄱㅁㅈ → 공모전)과 조사 떼기(파랑을 → 파랑)로도 찾아요 (S9).

import MiniSearch, { type Query } from "minisearch";
import type { Drawer, Pick } from "./types";

type Doc = {
  id: string;
  title: string;
  description: string;
  siteName: string;
  memo: string;
  drawers: string;
  docText: string; // 🔎 문서 속 글자 (D70) — 초성 장부엔 안 넣어요 (너무 길어서)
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

// ---------- 조사 떼기 ----------

// 검색어 끝에 자주 붙는 조사 [가정]. 긴 것부터 맞춰 봐요 ("에서"를 "서"보다 먼저).
const PARTICLES = [
  "에서는", "으로는", "이랑은",
  "에서", "에게", "한테", "으로", "이랑", "까지", "부터", "처럼", "보다", "이나", "이고", "에는", "와는", "과는", "로는",
  "을", "를", "이", "가", "은", "는", "의", "에", "로", "와", "과", "도", "만", "랑", "나",
].sort((a, b) => b.length - a.length);

/**
 * "파랑을" → "파랑", "공모전에서" → "공모전". 뗄 게 없으면 null.
 * 남는 말이 두 글자보다 짧으면 떼지 않아요 ("파랑"의 "랑"을 떼서 "파"가 되면 너무 많이 걸려서요).
 */
export function stripParticle(term: string): string | null {
  if (!HAS_SYLLABLE.test(term.slice(-1))) return null;
  for (const p of PARTICLES) {
    if (term.endsWith(p) && [...term.slice(0, -p.length)].length >= 2) return term.slice(0, -p.length);
  }
  return null;
}

// ---------- 🔎 찾은 곳 한 줄 (D70) ----------

export type FoundLine = { pre: string; hit: string; post: string };
/** 이름 · 메모엔 없고 문서 속 글자에서만 찾았을 때, 찾은 곳 앞뒤 한 줄 */
export function foundInDoc(p: Pick, query: string): FoundLine | null {
  if (!p.docText) return null;
  const outside = `${p.title ?? ""} ${p.memo} ${p.fileName ?? ""}`.toLowerCase();
  const body = p.docText.replace(/\s+/g, " ");
  const lower = body.toLowerCase();
  for (const t of query.trim().split(/\s+/)) {
    if (!t || isChosungOnly(t)) continue;
    for (const w of [t, stripParticle(t)].filter((x): x is string => !!x)) {
      const k = w.toLowerCase();
      if (outside.includes(k)) break;
      const i = lower.indexOf(k);
      if (i < 0) continue;
      const a = Math.max(0, i - 18);
      const b = Math.min(body.length, i + k.length + 28);
      return { pre: (a > 0 ? "…" : "") + body.slice(a, i), hit: body.slice(i, i + k.length), post: body.slice(i + k.length, b) + (b < body.length ? "…" : "") };
    }
  }
  return null;
}

// ---------- 장부 ----------

const TEXT_FIELDS = ["title", "description", "siteName", "memo", "drawers", "docText"];

export function buildDigIndex(picks: Pick[], drawers: Drawer[]): DigIndex {
  const nameOf = new Map(drawers.map((d) => [d.id, d.name]));
  const mini = new MiniSearch<Doc>({
    fields: [...TEXT_FIELDS, "chosung"],
    searchOptions: {
      boost: { title: 2, memo: 2, drawers: 1.5, docText: 0.6 },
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
      return { ...doc, docText: p.docText ?? "", chosung: chosungWords(doc.title, doc.siteName, doc.memo, doc.drawers, doc.description) };
    }),
  );

  return {
    search: (query) => {
      const terms = query.trim().split(/\s+/).filter(Boolean);
      if (terms.length === 0) return [];
      // 낱말마다 따로 찾고, 모든 낱말이 들어 있는 픽만 (AND)
      // 초성만 친 낱말(ㄱㅁㅈ)은 초성 장부에서, 나머지는 원래 글자에서 찾아요
      // 조사가 붙은 낱말은 원래 말 "또는" 조사 뗀 말로 찾아요 (파랑을 → 파랑을 | 파랑)
      const tree: Query = {
        combineWith: "AND",
        queries: terms.map((t): Query => {
          if (isChosungOnly(t)) return { queries: [t], fields: ["chosung"], prefix: true, fuzzy: false };
          const stem = stripParticle(t);
          return stem
            ? { queries: [t, stem], combineWith: "OR", fields: TEXT_FIELDS }
            : { queries: [t], fields: TEXT_FIELDS };
        }),
      };
      return mini.search(tree).map((r) => String(r.id));
    },
  };
}
