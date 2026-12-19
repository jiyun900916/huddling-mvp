// 📋 길게 적은 설명을 목록으로 (D225) — AI 없이 규칙으로, 버튼을 눌렀을 때만
// 나누는 곳: 줄바꿈 · 문장 끝(. ! ?) · 긴 줄표(—) · 세미콜론(;). 괄호 안은 안 나눠요. "·"로 이은 낱말은 한 묶음
export const BULLET = /^\s*[-•·]\s+/;
export const NUMBERED = /^\s*\d{1,3}[.)]\s+/; // 1. 2) 처럼 번호 목록 (D225)
export const MARK = /^\s*(?:[-•·]|\d{1,3}[.)])\s+/;
export type ListStyle = "-" | "1.";

/** 이미 목록인가요? (적은 줄이 모두 "- "로 시작) */
export const isList = (text: string) => {
  const lines = text.split("\n").filter((l) => l.trim());
  return lines.length > 0 && lines.every((l) => MARK.test(l));
};

/** 나눌 만큼 긴가요? (두 덩어리 이상 나오고, 아직 목록이 아닐 때) */
export const canListify = (text: string) => !isList(text) && pieces(text).length >= 2;

function pieces(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.replace(MARK, ""); // 이미 붙은 "- " · "1. "은 떼고 봐요
    let depth = 0;
    let cur = "";
    const push = () => {
      const t = cur.replace(MARK, "").trim().replace(/(?<![.…])[.。]$/, "").trim();
      if (t) out.push(t);
      cur = "";
    };
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if ("([{「『".includes(ch)) depth++;
      if (")]}」』".includes(ch)) depth = Math.max(0, depth - 1);
      if (depth === 0 && (ch === "—" || ch === ";")) {
        push();
        continue;
      }
      cur += ch;
      // 문장 끝 + 띄어쓰기 → 여기서 나눠요 (1.5 같은 숫자는 띄어쓰기가 없어서 안 나눠요)
      if (depth === 0 && /[.!?。]/.test(ch) && /\s/.test(line[i + 1] ?? "")) push();
    }
    push();
  }
  return out;
}

/** 목록 글로: "- 한 덩어리" 또는 "1. 한 덩어리" (이미 목록이면 모양만 바꿔요) */
export const listify = (text: string, style: ListStyle = "-") =>
  pieces(text)
    .map((p, i) => `${style === "-" ? "-" : `${i + 1}.`} ${p}`)
    .join("\n");

/** 지금 목록 모양: 모든 줄이 번호면 "1.", 아니면 "-" */
export const styleOf = (text: string): ListStyle => (text.split("\n").filter((l) => l.trim()).every((l) => NUMBERED.test(l)) ? "1." : "-");

/** 이미 목록인 글의 모양만 바꿔요 (줄은 그대로): - ↔ 1. */
export const restyle = (text: string, style: ListStyle) => {
  let n = 0;
  return text
    .split("\n")
    .map((l) => (MARK.test(l) ? `${style === "-" ? "-" : `${++n}.`} ${l.replace(MARK, "")}` : l))
    .join("\n");
};
