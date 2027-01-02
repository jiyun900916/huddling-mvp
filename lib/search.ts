// 🔍 디그 검색 장부 (slices S4 · S9 · decisions D9 · D25) — 브라우저 안에서만 찾아요.
// 대상: 제목 · 설명 · 사이트 이름 · 📝 메모 · 드로어 이름 · 🔎 문서 속 글자 (D70)
// 초성(ㄱㅁㅈ → 공모전)과 조사 떼기(파랑을 → 파랑)로도 찾아요 (S9).
// 🔍 비슷한 말(리플릿 → 리플렛 · leaflet · 브로슈어)과 사진 색 이름(파랑)으로도 넓혀 찾아요 (D185 · D200).
//    원래 말로 찾은 게 먼저, 비슷한 말 · 한 글자 틀린 말로 찾은 건 뒤에 나와요.

import MiniSearch, { type Query } from "minisearch";
import type { Drawer, Pick } from "./types";
import { KNOWN_WORDS, colorWordsOf, isMyWord, similarWords } from "./similar";
import { SEE_WORDS } from "./seeWords";
import { projectWords } from "./projectWords";
import { siteNameOf } from "./url";
import { closestWords, dateWords, grams, squash, tidyText } from "./searchText";

type Doc = {
  id: string;
  title: string;
  description: string;
  siteName: string;
  memo: string;
  notes: string; // ✍️ 변경 사항 + 📮 받은 수정 요청 (2026-12-27)
  drawers: string;
  topic: string; // 📌 주제 (홍보물 · 리플렛)
  fileName: string;
  ext: string; // 📎 확장자 pdf · docx (D216)
  docText: string; // 🔎 문서 속 글자 (D70)
  colors: string; // 🎨 사진에 넓게 쓰인 색 이름 (파랑 · 흰색 …)
  seen: string; // 👁 사진 속에서 AI가 찾은 낱말 (파라솔 · 등대 …, D202)
  chosung: string; // 이름 · 메모 · 주제 · 프로젝트의 초성 (한글이 든 낱말만)
  chosungJoin: string; // 띄어쓰기를 뺀 초성 (모루 커피 → ㅁㄹㅋㅍ)
  chosungDoc: string; // 🔎 문서 속 글자의 초성 (겹치지 않는 낱말만, 점수는 낮게)
  chosungWide: string; // 일 이름 · 사진 속 낱말의 초성 (넓혀 찾을 때만)
  when: string; // 📅 파일 이름 속 날짜 (KakaoTalk_20251203 → 12월 3일) (D247)
  gName: string; // 🧩 두 글자 조각: 파일 이름 · 제목 (낱말 중간 · 띄어쓰기 무시) (D247)
  gMemo: string; // 🧩 메모 · 설명
  gNote: string; // 🧩 변경 사항 · 수정 요청
  gProj: string; // 🧩 프로젝트 이름
  pWords: string; // 🗂️ 프로젝트 검색어 (D251): 모루 커피 → 카페 · coffee
};

export interface DigIndex {
  search: (query: string) => string[]; // 맞는 픽 id, 잘 맞는 순서 (모두 맞는 것 → 하나라도 맞는 것)
  /** 정확히 모두 맞는 것 · 넓혀서(비슷한 말 · 사진 속 · 색 · 오타) 모두 맞는 것 · 하나만 맞는 것 (D202 · D203) */
  /** named = all 중 파일 이름 · 제목이 맞는 것 (나머지는 메모 · 설명 · 문서 속에서 찾은 것) (D211) */
  searchParts: (query: string, opt?: { asTyped?: boolean }) => Found;
}
/** fix = 친 말로는 아무것도 없어서 가까운 말로 찾았을 때 (롷고 → 로고) (D247) */
export type Found = { all: string[]; named: Set<string>; memoed: Set<string>; wide: string[]; some: string[]; why: Map<string, string>; fix?: { from: string; to: string }; also?: { word: string; n: number }[] };

// ---------- 붙여 쓴 말 나누기 (D202): 파랑색의자 → 파랑색 + 의자 ----------
const KNOWN = new Set([...KNOWN_WORDS, ...SEE_WORDS.map((w) => w[0])].map((w) => w.toLowerCase()).filter((w) => [...w].length >= 1));
/** 사전에 있는 말들로만 딱 나뉘면 나눠요 (둘 이상일 때만). 못 나누면 null */
export function splitKnown(term: string): string[] | null {
  if (!/^[가-힣]{3,}$/.test(term) || KNOWN.has(term)) return null;
  const go = (rest: string): string[] | null => {
    if (!rest) return [];
    for (let n = rest.length; n >= 1; n--) {
      const head = rest.slice(0, n);
      if (!KNOWN.has(head)) continue;
      const tail = go(rest.slice(n));
      if (tail) return [head, ...tail];
    }
    return null;
  };
  const parts = go(term);
  return parts && parts.length >= 2 && parts.every((x) => x.length >= 1) ? parts : null;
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
/** 친 말을 낱말로. ‘·’ ‘/’ 같은 기호만 있는 것은 낱말로 세지 않아요 (D397: "라벨 · 파우치") */
export const termsOf = (query: string): string[] => {
  const all = query.trim().split(/\s+/).filter(Boolean);
  const real = all.filter((t) => /[\p{L}\p{N}]/u.test(t));
  return real.length ? real : all;
};
/** 초성만 친 말인지 (ㄱ~ㅎ만으로 이루어짐) */
export const isChosungOnly = (term: string) => /^[ㄱ-ㅎ]+$/.test(term);
/** 초성이 글 속에 있나요? 낱말 사이의 띄어쓰기는 안 봐요 (ㅁㄹㅋㅍ → 모루 커피). 세 글자부터, 낱말 첫머리에서만 */
export function hasChosung(text: string, term: string): boolean {
  const cho = toChosung(text);
  if (cho.includes(term)) return true;
  return [...term].length >= 3 && joinedChosung(text).some((w) => w.startsWith(term));
}
/** 낱말마다 뒤의 낱말까지 붙인 초성: "모루 커피 리뉴얼" → ㅁㄹㅋㅍㄹㄴㅇ · ㅋㅍㄹㄴㅇ */
function joinedChosung(text: string): string[] {
  const words = text.split(/[\s\p{P}\p{S}]+/u).filter(Boolean).slice(0, 400);
  return words.slice(0, -1).flatMap((w, i) => (HAS_SYLLABLE.test(w) ? [toChosung(words.slice(i, i + 5).join(""))] : []));
}
/** 🔤 짧은 초성 (D216): ㅇㅂ처럼 두 글자 이하면 너무 많이 걸려요 → 낱말 초성이 꼭 같은 것만, 이름 · 메모에서만 */
const chosungQ = (t: string, wide: boolean): Query =>
  [...t].length <= 2 ? { queries: [t], fields: ["chosung"], prefix: false, fuzzy: false } : { queries: [t], fields: wide ? ["chosung", "chosungJoin", "chosungDoc", "chosungWide"] : ["chosung", "chosungJoin", "chosungDoc"], prefix: true, fuzzy: false };
/** 📎 확장자로 찾기 (D216): ".pdf" · ".docx"는 파일 이름 끝(확장자)만 봐요 */
const extOf = (t: string) => (/^\.[a-z0-9]{2,5}$/i.test(t) ? t.slice(1).toLowerCase() : null);
const extQ = (x: string): Query => ({ queries: [x], fields: ["ext"], prefix: false, fuzzy: false });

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
/** ✍️ 화면에 보이는 변경 사항 · 수정 요청 글도 찾아요 (2026-12-27 사용자: "왜 2개밖에 안 떠?" — '크라프트 → 밤색'이 빠졌어요) */
const notesOf = (p: Pick) => [...(p.changes ?? []), ...(p.asks ?? []).flatMap((a) => [a.text, a.done?.how ?? ""])].filter(Boolean).join(" · ");
/** 이름 · 메모엔 없고 변경 사항 · 문서 속 글자에서만 찾았을 때, 찾은 곳 앞뒤 한 줄 */
export function foundInDoc(p: Pick, query: string): FoundLine | null {
  const bodies = [notesOf(p), p.docText ?? ""].filter(Boolean).map((b) => b.replace(/[\s\uFFFD]+/g, " ")); // 글꼴이 없어 깨진 글자(�)는 빼요
  if (!bodies.length) return null;
  const outside = `${p.title ?? ""} ${p.memo} ${p.fileName ?? ""}`.toLowerCase();
  for (const t of termsOf(query)) {
    if (!t || isChosungOnly(t)) continue;
    for (const w of [t, stripParticle(t)].filter((x): x is string => !!x)) {
      const k = w.toLowerCase();
      if (outside.includes(k)) break;
      const body = bodies.find((b) => b.toLowerCase().includes(k));
      if (!body) continue;
      const i = body.toLowerCase().indexOf(k);
      const a = Math.max(0, i - 18);
      const b = Math.min(body.length, i + k.length + 28);
      return { pre: (a > 0 ? "…" : "") + body.slice(a, i), hit: body.slice(i, i + k.length), post: body.slice(i + k.length, b) + (b < body.length ? "…" : "") };
    }
  }
  return null;
}

// ---------- 🔎 왜 걸렸는지 (D206) ----------

const FIELD_NAME: Record<string, string> = {
  title: "제목", description: "설명", siteName: "사이트", memo: "메모", notes: "변경 사항 · 요청", drawers: "프로젝트 이름", fileName: "파일 이름", ext: "파일 형식", docText: "문서 속",
  topic: "작업 이름", colors: "색상", seen: "사진 속", chosung: "초성", chosungJoin: "초성", chosungDoc: "문서 속 초성", chosungWide: "초성 · 사진 속",
  when: "파일 이름 속 날짜", pWords: "프로젝트 검색어", gName: "파일 이름", gMemo: "메모", gNote: "변경 사항 · 요청", gProj: "프로젝트 이름",
};
const GRAM_FIELDS = ["gName", "gMemo", "gNote", "gProj"];
/** 이름 칸 (D211): 여기서 맞으면 '정확히 일치하는 자료' */
const NAME_FIELDS = ["fileName", "title", "ext", "gName", "when"];
const MEMO_FIELDS = ["memo", "notes", "description", "docText", "siteName", "gMemo", "gNote"];
const ORDER = ["fileName", "title", "memo", "notes", "description", "docText", "siteName", "drawers"];
const fieldRank = (f: string) => (ORDER.includes(f) ? ORDER.indexOf(f) : ORDER.length);
/** 걸린 낱말 → 이유 한 줄 (가장 그럴듯한 것 두 개까지). 예: 사진 속 ‘파라솔’ · 비슷한 말 ‘리플렛’ · 메모 */
function reasonOf(match: Record<string, string[]>, typed: Set<string>, like: Set<string>): string {
  const out: string[] = [];
  for (const [term, all] of Object.entries(match)) {
    const fields = [...all].sort((a, b) => fieldRank(a) - fieldRank(b)); // 파일 이름 · 제목 먼저
    const where = FIELD_NAME[fields[0]] ?? fields[0];
    // 두 글자 조각은 같은 곳에서 온전한 말로 이미 맞았으면 안 적어요 (‘포스터’ · ‘포스’ 겹쳐 보이던 것)
    if (GRAM_FIELDS.includes(fields[0]) && Object.values(match).some((fs) => fs.some((f) => !GRAM_FIELDS.includes(f) && FIELD_NAME[f] === where))) continue;
    const t = term.toLowerCase();
    const say = fields[0] === "chosungJoin"
      ? "초성 일치"
      : fields[0] === "pWords"
      ? "프로젝트 이름의 유사어" // 🗂️ 물밑 검색어는 이름을 드러내지 않아요 (D251)
      : typed.has(t) || [...typed].some((w) => t.startsWith(w)) || GRAM_FIELDS.includes(fields[0]) || fields[0] === "when"
      ? NAME_FIELDS.includes(fields[0])
        ? `${where} 일치`
        : `${where}에 ‘${term}’ 포함`
      : fields[0].startsWith("chosung")
        ? `${where} ‘${term}’`
        : like.has(t) || [...like].some((w) => t.startsWith(w))
          ? `${isMyWord(term) ? "검색어 관리" : "유사어"} ‘${term}’ · ${where}`
          : `오타 교정 ‘${term}’ · ${where}`; // 오타 봐주기
    if (!out.includes(say)) out.push(say);
    if (out.length >= 2) break;
  }
  return out.join(" · ");
}

// ---------- 장부 ----------

const TEXT_FIELDS = ["title", "description", "siteName", "memo", "notes", "drawers", "topic", "fileName", "docText", "colors", "seen", "ext", "pWords"]; // ext: ppt · 발표자료로 .pptx도 (D248)
const HANGUL3 = /^[가-힣]{3,}$/;
/** 정확히 찾을 때 보는 곳: 자료에 직접 적힌 글자만 */
/** 비슷한 말은 앞부분만 맞아도 찾되, 짧은 영어 줄임말(kv · ui · bg)은 그 말 그대로만 (build · circle에 안 걸리게) (D248) */
const likePrefix = (w: string) => (/[가-힣]/.test(w) ? [...w].length >= 2 : w.length >= 4);
const CORE_FIELDS = ["title", "description", "siteName", "memo", "notes", "drawers", "fileName", "docText", "when"];
/** 🧩 두 글자 조각으로 찾기 (D247): 조각이 모두 있어야 해요. 붙여 치든 띄워 치든, 낱말 중간이든 */
const gramQ = (t: string): Query | null => {
  const g = grams(t);
  return g.length && /^[가-힣]{2,}$/.test(squash(t)) ? { queries: [g.join(" ")], combineWith: "AND", fields: GRAM_FIELDS, prefix: false, fuzzy: false } : null;
};

export function buildDigIndex(picks: Pick[], drawers: Drawer[]): DigIndex {
  const nameOf = new Map(drawers.map((d) => [d.id, d.name]));
  const wordsOfDrawer = new Map(drawers.map((d) => [d.id, projectWords(d).join(" ")]));
  const mini = new MiniSearch<Doc>({
    fields: [...TEXT_FIELDS, "chosung", "chosungJoin", "chosungDoc", "chosungWide", "when", ...GRAM_FIELDS],
    processTerm: (term) => tidyText(term).toLowerCase(),
    searchOptions: {
      boost: { title: 2, memo: 2, notes: 1.5, topic: 1.5, drawers: 1.5, pWords: 0.7, fileName: 1.2, docText: 0.6, colors: 0.5, seen: 0.8, chosung: 2, chosungJoin: 1, chosungDoc: 0.5, chosungWide: 0.5 },
      prefix: true, // "파" → "파란", "버튼" → "버튼이" 처럼 앞부분만 쳐도 찾아요
      // 오타 봐주기: 긴 영어 단어는 조금, 세 글자 넘는 한글은 한 글자까지 (리플릿 → 리플렛, 포스타 → 포스터) [가정]
      fuzzy: (term) => (HANGUL3.test(term) ? 1 : term.length >= 5 ? 0.2 : false),
    },
  });
  mini.addAll(
    picks.map((p) => {
      const doc = {
        id: p.id,
        title: tidyText(p.kind === "image" ? "캡처" : (p.title ?? "")),
        description: tidyText(p.description ?? ""),
        siteName: p.sourceUrl ? `${p.siteName} ${siteNameOf(p.sourceUrl)}` : p.siteName, // 🔗 사진의 원본 링크도 사이트 이름으로 (D405)
        memo: tidyText(p.memo),
        notes: tidyText(notesOf(p)),
        drawers: tidyText(p.drawerIds.map((id) => nameOf.get(id) ?? "").join(" ")),
        topic: p.topic ?? "",
        // 지저분한 파일 이름 (D247): 밑줄 · 괄호 · 점을 띄우고, 한글 · 영문 붙은 곳도 띄워요 (MORU최종v3_FINAL(1) → MORU 최종 v3 FINAL 1)
        fileName: tidyText((p.fileName ?? "").replace(/\.[a-z0-9]+$/i, "")).replace(/[_\-()[\]{}.+]+/g, " "),
        ext: (p.fileName ?? "").match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase() ?? "",
      };
      return {
        ...doc,
        docText: (p.docText ?? "").normalize("NFC"),
        when: dateWords((p.fileName ?? "").normalize("NFC")),
        gName: grams(`${doc.fileName} ${doc.title}`).join(" "),
        gMemo: grams(`${doc.memo} ${doc.description}`).join(" "),
        gNote: grams(doc.notes).join(" "),
        gProj: grams(doc.drawers).join(" "),
        pWords: tidyText(p.drawerIds.map((id) => wordsOfDrawer.get(id) ?? "").join(" ")),
        colors: colorWordsOf(p.lookHash),
        seen: (p.seen ?? []).join(" "),
        chosung: chosungWords(doc.title, doc.siteName, doc.memo, doc.notes, doc.drawers, doc.description, doc.fileName),
        chosungJoin: [...new Set([doc.title, doc.memo, doc.notes, ...p.drawerIds.map((id) => nameOf.get(id) ?? ""), doc.fileName].flatMap(joinedChosung))].join(" "),
        chosungWide: chosungWords(doc.topic, (p.seen ?? []).join(" ")),
        chosungDoc: chosungWords(p.docText ?? ""),
      };
    }),
  );

  // 🔤 자료에 실제로 있는 말 (오타 고쳐 주기용, D247). 긴 문서 속 글자는 빼요
  let words: Map<string, number> | null = null;
  const wordsOf = () => {
    if (words) return words;
    words = new Map();
    for (const p of picks)
      for (const w of tidyText(`${p.title ?? ""} ${p.fileName ?? ""} ${p.memo} ${notesOf(p)} ${p.description ?? ""} ${p.drawerIds.map((id) => nameOf.get(id) ?? "").join(" ")}`).toLowerCase().split(/[^\p{L}\p{N}]+/u))
        if (w.length >= 2) words.set(w, (words.get(w) ?? 0) + 1);
    return words;
  };

  const parts = (raw: string): Found => {
    const query = tidyText(raw);
    // 붙여 쓴 말은 "그대로 또는 나눠서" 찾아요 (파랑색의자 → 파랑색의자 | 파랑색 + 의자).
    // 원래 말을 버리면 '달항아리'가 '달' · '항아리' 두 낱말이 돼서 메모 속 '달항아리'를 정확히 일치에서 놓쳤어요 (D245 · 사용자 점검)
    const terms = termsOf(query);
    const splitOf = new Map(terms.map((t) => [t, splitKnown(t)] as const));
    const orSplit = (t: string, one: (x: string) => Query): Query => {
      const sp = splitOf.get(t);
      return sp ? { combineWith: "OR", queries: [one(t), { combineWith: "AND", queries: sp.map(one) }] } : one(t);
    };
    if (terms.length === 0) return { all: [], named: new Set<string>(), memoed: new Set<string>(), wide: [], some: [], why: new Map<string, string>() };
    // 비슷한 말(리플릿 → 리플렛 · leaflet …)도 "또는"으로 같이 찾되, 점수는 낮게 (원래 말이 먼저)
    const weak = new Map<string, number>();
    const ownOf = (t: string) => {
      const stem = stripParticle(t); // 조사가 붙은 낱말은 원래 말 "또는" 조사 뗀 말 (파랑을 → 파랑을 | 파랑)
      return stem ? [t, stem] : [t];
    };
    // ① 정확히: 쓴 말 그대로 · 이름 · 메모 · 파일 이름 · 문서 속 글자 · 프로젝트 이름에서만 (오타 · 비슷한 말 · 사진 속 · 색 · 일 이름 빼고) (D203)
    const strictOne = (t: string): Query =>
      extOf(t)
        ? extQ(extOf(t)!)
        : isChosungOnly(t)
        ? chosungQ(t, false)
        : { queries: ownOf(t).map((q): Query => ({ queries: [q], combineWith: "AND" })), combineWith: "OR", fields: CORE_FIELDS, fuzzy: false };
    // 🧩 조각으로도 (낱말 중간 · 띄어쓰기 무시): 항아리 → 달항아리, 브랜드리뉴얼시안 → 브랜드 리뉴얼 시안 (D247)
    const withGram = (t: string, one: (x: string) => Query): Query => {
      const g = gramQ(t);
      return g ? { combineWith: "OR", queries: [orSplit(t, one), g] } : orSplit(t, one);
    };
    const strictQs = terms.map((t) => withGram(t, strictOne));
    // 띄어쓰기를 모두 빼고 붙인 말로도 (로 고 → 로고 · 모루커피 라벨시안)
    const joined = terms.length > 1 ? gramQ(terms.join("")) : null;
    const anyOf = (qs: Query[]): Query => (joined ? { combineWith: "OR", queries: [{ combineWith: "AND", queries: qs }, joined] } : { combineWith: "AND", queries: qs });
    // 🔎 왜 걸렸는지 (D206): 자료마다 "사진 속 ‘파라솔’ · 메모" 한 줄
    const why = new Map<string, string>();
    const allTerms = terms.flatMap((t) => [t, ...(splitOf.get(t) ?? [])]);
    const typed = new Set(allTerms.flatMap((t) => [t, stripParticle(t) ?? t]).map((t) => t.toLowerCase()));
    const likeAll = new Set(allTerms.flatMap((t) => similarWords(t)).map((w) => w.toLowerCase()));
    const named = new Set<string>();
    const memoed = new Set<string>(); // 메모 · 설명 · 문서 속에서 찾은 것 (D211). 나머지(프로젝트 이름만)는 관련 자료
    const note = (res: { id: unknown; match: Record<string, string[]> }[], exactly = false) => {
      for (const x of res) {
        const id = String(x.id);
        if (exactly && Object.values(x.match).some((fs) => fs.some((f) => NAME_FIELDS.includes(f)))) named.add(id);
        else if (exactly && Object.values(x.match).some((fs) => fs.some((f) => MEMO_FIELDS.includes(f)))) memoed.add(id);
        if (why.has(id)) continue;
        why.set(id, reasonOf(x.match, typed, likeAll));
      }
      return res.map((x) => String(x.id));
    };
    const exact = note(mini.search(anyOf(strictQs)), true);
    // ② 넓혀서: 비슷한 말 · 사진 속 낱말 · 색 · 일 이름 · (정확히 맞는 게 하나도 없을 때만) 한 글자 오타

    const wideOne = (t: string): Query => {
      if (extOf(t)) return extQ(extOf(t)!);
      if (isChosungOnly(t)) return chosungQ(t, true);
      const own = ownOf(t);
      const like = [...new Set(own.flatMap(similarWords))].filter((w) => !own.includes(w));
      for (const w of like) weak.set(w.toLowerCase(), 0.5);
      // 점 · 밑줄로 이어진 말(qa.pdf)은 조각이 모두 맞아야 해요 (D211)
      const mine: Query = { queries: own.map((q): Query => ({ queries: [q], combineWith: "AND" })), combineWith: "OR", fields: TEXT_FIELDS, fuzzy: false }; // 오타는 아래 withFix가 고쳐 찾고 안내해요 (D248)
      if (!like.length) return mine;
      // 한 글자 말(개 · 눈 · 잔)은 앞부분 찾기 · 오타 봐주기 없이 그 말 그대로만
      return { combineWith: "OR", queries: [mine, { queries: like, combineWith: "OR", fields: TEXT_FIELDS, prefix: likePrefix, fuzzy: false }] };
    };
    const wideQs = terms.map((t) => withGram(t, wideOne));
    const opts = { boostTerm: (term: string) => weak.get(term) ?? 1 };
    const got = new Set(exact);
    // 두 낱말로 된 용어 (key visual → 키비주얼 · KV) (D248)
    const phrase = terms.length > 1 ? [...new Set([...similarWords(terms.join(" ")), ...similarWords(terms.join(""))])] : [];
    for (const w of phrase) weak.set(w.toLowerCase(), 0.5);
    const wideAll: Query = phrase.length ? { combineWith: "OR", queries: [anyOf(wideQs), { queries: phrase, combineWith: "OR", fields: TEXT_FIELDS, prefix: likePrefix, fuzzy: false }] } : anyOf(wideQs);
    const wide = note(mini.search(wideAll, opts)).filter((id) => !got.has(id));
    // ③ 낱말이 여럿이면 하나만 맞는 것 (D202). 하나도 없으면 빈 칸 → "해당하는 자료가 없어요"
    // 한 글자씩 띄워 친 말(모 루 커 피)은 '일부만 맞는 것'을 안 보여요 — 한 글자로는 너무 많이 걸려요 (D247)
    if (terms.length === 1 || terms.every((t) => [...t].length === 1)) return { all: exact, named, memoed, wide, some: [], why };
    for (const id of wide) got.add(id);
    const some = note(mini.search({ combineWith: "OR", queries: wideQs }, opts)).filter((id) => !got.has(id));
    return { all: exact, named, memoed, wide, some, why };
  };
  /** 친 말로 아무것도 없으면, 자료에 있는 가까운 말로 고쳐서 찾아요 (롷고 → 로고 · fhrh → 로고) (D247) */
  const hits = (q: string) => {
    const r = parts(q);
    return r.all.length + r.wide.length;
  };
  /** 친 말로 아무것도 없으면, 가까운 말로 고쳐서 찾아요 (롷고 → 로고 · fhrh → 로고 · ㅣㅐ해 → logo · logp → logo) (D247 · D248)
   *  also = '혹시 이 말을 찾으세요?' 후보 (찾으면 결과가 있는 말만, 세 개까지) */
  const withFix = (query: string, opt?: { asTyped?: boolean }): Found => {
    const r = parts(query);
    if (r.all.length || r.wide.length || r.some.length) return r;
    const terms = tidyText(query).trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return r;
    // 가까운 순으로 앞에서 몇 개만 찾아봐요 (치는 동안 느려지지 않게)
    const pick = (t: string) => {
      const ok: string[] = [];
      for (const w of closestWords(t, wordsOf(), KNOWN_WORDS).slice(0, 12)) if (hits(w) > 0 && ok.push(w) >= 4) break;
      return ok;
    };
    if (terms.length === 1) {
      const cands = pick(terms[0]).slice(0, 4);
      if (!cands.length) return r;
      if (opt?.asTyped) return { ...r, also: cands.slice(0, 3).map((w) => ({ word: w, n: hits(w) })) };
      const to = cands[0];
      return { ...parts(to), fix: { from: query.trim(), to }, also: cands.slice(1, 4).map((w) => ({ word: w, n: hits(w) })) };
    }
    if (opt?.asTyped) return r;
    let changed = false;
    const fixed = terms.map((t) => {
      if (hits(t)) return t;
      const c = pick(t)[0];
      if (c) changed = true;
      return c ?? t;
    });
    if (!changed) return r;
    const to = fixed.join(" ");
    return { ...parts(to), fix: { from: query.trim(), to } };
  };
  return {
    searchParts: withFix,
    search: (query) => {
      const { all, wide, some } = withFix(query);
      return [...all, ...wide, ...some];
    },
  };
}
