// 🧩 디자인 시스템 틀 초안 (2026-12-23 사용자: "사진이랑 내용 적힌 거 보고 임의로 정리해서 보여 주되 사용자가 수정")
// AI 없이, 사용자가 담은 글(메모 · 설명 · 문서 속 글자)에서 문장을 "골라 옮겨" 와요. 지어내지 않아요.
// 고르는 낱말 목록은 [가정] — 예시 프로젝트에 돌려 보고 다듬어요.
import { FONTS } from "./fonts";
import type { FontId, Pick } from "./types";

export type Source = { text: string; from: string };

const TONE_WORDS = /(톤|느낌|분위기|무드|인상|감성|컨셉|콘셉트|이미지를|보이게|알아볼 수 있게|살려)/;
const RULE_WORDS = /(통일|필수|반드시|규칙|사용합니다|씁니다|쓴다|쓰기|금지|않습니다|하지 않|붙입니다|맞춥니다|기준)/;
const SKIP = /(견적|금액|원$|\d{2,}원|계좌|연락처|전화|@|https?:)/;

/** 글을 문장으로 나눠요 (마침표 · 줄바꿈 · ~니다 뒤) */
function sentences(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split(/(?<=[.!?。])\s+|\n+|(?<=니다)\s+/)
    .map((s) => s.replace(/^[\s·\-•*\d.)]+/, "").replace(/\s+/g, " ").trim())
    .filter((s) => s.length >= 12 && s.length <= 90 && !SKIP.test(s) && !/[\uFFFD\u0000-\u0008]/.test(s));
}

/** 프로젝트 자료에서 읽을 글 — 최종본 · 시안의 메모가 먼저, 그다음 문서 속 글자 */
export function sourcesOf(picks: Pick[], label: (p: Pick) => string): Source[] {
  const order = (p: Pick) => (p.stage === "final" ? 0 : p.stage === "confirm" ? 1 : 2);
  const out: Source[] = [];
  for (const p of [...picks].sort((a, b) => order(a) - order(b))) {
    const from = label(p);
    for (const t of [p.memo, p.description, p.docText?.slice(0, 6000)]) if (t) for (const s of sentences(t)) out.push({ text: s, from });
  }
  return out;
}

const uniq = (list: Source[]) => list.filter((s, i) => list.findIndex((x) => x.text === s.text) === i);

/** 톤: 느낌 · 분위기를 말한 문장 하나 (짧은 것 먼저) */
export function pickTone(src: Source[]): Source | null {
  const hits = uniq(src.filter((s) => TONE_WORDS.test(s.text) && !RULE_WORDS.test(s.text)));
  return hits.sort((a, b) => a.text.length - b.text.length)[0] ?? null;
}

/** 규칙: "~로 통일" · "필수" 같은 줄 3개까지 */
export function pickRules(src: Source[]): Source[] {
  return uniq(src.filter((s) => RULE_WORDS.test(s.text))).slice(0, 3);
}

/** 글에 이름이 적힌 글꼴 (리픽에 있는 글꼴만) */
export function fontsIn(src: Source[]): { font: FontId; from: string }[] {
  const out: { font: FontId; from: string }[] = [];
  for (const f of FONTS) {
    const name = f.label.toLowerCase().replace(/\s+/g, "");
    if (name.length < 3) continue;
    const hit = src.find((s) => s.text.toLowerCase().replace(/\s+/g, "").includes(name));
    if (hit && !out.some((o) => o.font === f.id)) out.push({ font: f.id, from: hit.from });
  }
  return out.slice(0, 2);
}
