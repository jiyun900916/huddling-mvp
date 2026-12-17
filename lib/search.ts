// 🔍 디그 검색 장부 (slices S4 · S9 · decisions D9 · D25) — 브라우저 안에서만 찾아요.
// 대상: 제목 · 설명 · 사이트 이름 · 📝 메모 · 드로어 이름 · 🔎 문서 속 글자 (D70)
// 초성(ㄱㅁㅈ → 공모전)과 조사 떼기(파랑을 → 파랑)로도 찾아요 (S9).
// 🔍 비슷한 말(리플릿 → 리플렛 · leaflet · 브로슈어)과 사진 색 이름(파랑)으로도 넓혀 찾아요 (D185 · D200).
//    원래 말로 찾은 게 먼저, 비슷한 말 · 한 글자 틀린 말로 찾은 건 뒤에 나와요.

import MiniSearch, { type Query } from "minisearch";
import type { Drawer, Pick } from "./types";
import { colorWordsOf, similarWords } from "./similar";

type Doc = {
  id: string;
  title: string;
  description: string;
  siteName: string;
  memo: string;
  drawers: string;
  topic: string; // 📌 주제 (홍보물 · 리플렛)
  fileName: string;
  docText: string; // 🔎 문서 속 글자 (D70)
  colors: string; // 🎨 사진에 넓게 쓰인 색 이름 (파랑 · 흰색 …)
  chosung: string; // 이름 · 메모 · 주제 · 프로젝트의 초성 (한글이 든 낱말만)
  chosungDoc: string; // 🔎 문서 속 글자의 초성 (겹치지 않는 낱말만, 점수는 낮게)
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
  const seen = new Set<string>();
  for (const w of texts.join(" ").split(/[\s\p{P}\p{S}\d]+/u)) {
    if (!HAS_SYLLABLE.test(w)) continue;
    seen.add(toChosung(w));
    if (seen.size >= 3000) break; // 아주 긴 문서도 낱말 3000개까지만 [가정]
  }
  return [...seen].join(" ");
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

const TEXT_FIELDS = ["title", "description", "siteName", "memo", "drawers", "topic", "fileName", "docText", "colors"];
const HANGUL3 = /^[가-힣]{3,}$/;

export function buildDigIndex(picks: Pick[], drawers: Drawer[]): DigIndex {
  const nameOf = new Map(drawers.map((d) => [d.id, d.name]));
  const mini = new MiniSearch<Doc>({
    fields: [...TEXT_FIELDS, "chosung", "chosungDoc"],
    searchOptions: {
      boost: { title: 2, memo: 2, topic: 1.5, drawers: 1.5, fileName: 1.2, docText: 0.6, colors: 0.5, chosung: 2, chosungDoc: 0.5 },
      prefix: true, // "파" → "파란", "버튼" → "버튼이" 처럼 앞부분만 쳐도 찾아요
      // 오타 봐주기: 긴 영어 단어는 조금, 세 글자 넘는 한글은 한 글자까지 (리플릿 → 리플렛, 포스타 → 포스터) [가정]
      fuzzy: (term) => (HANGUL3.test(term) ? 1 : term.length >= 5 ? 0.2 : false),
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
        topic: p.topic ?? "",
        fileName: (p.fileName ?? "").replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " "),
      };
      return {
        ...doc,
        docText: p.docText ?? "",
        colors: colorWordsOf(p.lookHash),
        chosung: chosungWords(doc.title, doc.siteName, doc.memo, doc.drawers, doc.description, doc.topic, doc.fileName),
        chosungDoc: chosungWords(p.docText ?? ""),
      };
    }),
  );

  return {
    search: (query) => {
      const terms = query.trim().split(/\s+/).filter(Boolean);
      if (terms.length === 0) return [];
      // 낱말마다 따로 찾고, 모든 낱말이 들어 있는 픽만 (AND)
      // 초성만 친 낱말(ㄱㅁㅈ)은 초성 장부에서, 나머지는 원래 글자에서 찾아요
      // 조사가 붙은 낱말은 원래 말 "또는" 조사 뗀 말로 찾아요 (파랑을 → 파랑을 | 파랑)
      // 비슷한 말(리플릿 → 리플렛 · leaflet …)도 "또는"으로 같이 찾되, 점수는 낮게 (원래 말이 먼저)
      const weak = new Map<string, number>();
      const tree: Query = {
        combineWith: "AND",
        queries: terms.map((t): Query => {
          if (isChosungOnly(t)) return { queries: [t], fields: ["chosung", "chosungDoc"], prefix: true, fuzzy: false };
          const stem = stripParticle(t);
          const own = stem ? [t, stem] : [t];
          const like = [...new Set(own.flatMap(similarWords))].filter((w) => !own.includes(w));
          for (const w of like) weak.set(w.toLowerCase(), 0.5);
          const mine: Query = { queries: own, combineWith: "OR", fields: TEXT_FIELDS };
          if (!like.length) return mine;
          // 한 글자 말(개 · 눈 · 잔)은 앞부분 찾기 · 오타 봐주기 없이 그 말 그대로만
          return { combineWith: "OR", queries: [mine, { queries: like, combineWith: "OR", fields: TEXT_FIELDS, prefix: (w) => [...w].length >= 2, fuzzy: false }] };
        }),
      };
      return mini
        .search(tree, { boostTerm: (term) => weak.get(term) ?? 1 })
        .map((r) => String(r.id));
    },
  };
}
