// 🎨 토큰 읽기 (D332): app/tokens.css 하나를 읽어 이름 · 값 · 설명으로 나눠요. 문서 만들기와 검사가 같이 써요
import fs from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "..");
export const SRC = path.join(ROOT, "app", "tokens.css");

export function readTokens() {
  const css = fs.readFileSync(SRC, "utf8");
  const theme = css.slice(css.indexOf("@theme static {") + 15, css.indexOf("\n}\n"));
  const list = [];
  let group = "";
  for (const line of theme.split("\n")) {
    const g = line.match(/\/\* @(.+?) \*\//);
    if (g) group = g[1];
    const t = line.match(/^\s*--([\w-]+):\s*(.+?);(?:\s*\/\*\s*(.+?)\s*\*\/)?\s*$/);
    if (t) list.push({ name: t[1], raw: t[2], use: t[3] ?? "", group });
  }
  const by = new Map(list.map((t) => [t.name, t]));
  const value = (name) => {
    const t = by.get(name);
    if (!t) throw Error(`없는 토큰이에요: ${name}`);
    const ref = t.raw.match(/^var\(--([\w-]+)\)$/);
    return ref ? value(ref[1]) : t.raw;
  };
  return { list, by, value };
}

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** 실제로 함께 쓰는 색 짝: [글자나 선, 바탕, 기준] */
const S = ["page", "surface", "muted"].map((b) => `background-color-${b}`);
const STATES = [["todo", "시작 전"], ["doing", "진행 중"], ["hold", "보류"], ["done", "완료"], ["fix", "수정 필요"], ["part", "미완성"], ["urgent", "긴급"], ["excluded", "제외"], ["fixing", "수정 중"], ["wrap", "마무리 중"], ["review", "검토 중"]];
export const PAIRS = [
  ...S.map((b) => ["제목", "text-color-primary", b, 4.5]),
  ...S.map((b) => ["본문", "text-color-secondary", b, 4.5]),
  ...S.map((b) => ["날짜, 개수", "text-color-tertiary", b, 4.5]),
  ...S.slice(0, 2).map((b) => ["링크", "text-color-link", b, 4.5]),
  ["비활성 글자 · 아이콘", "text-color-disabled", "background-color-disabled", 4.5],
  ["읽기 전용 값", "text-color-readonly", "background-color-readonly", 4.5],
  ["누르는 동안의 글자", "text-color-secondary", "background-color-press", 4.5],
  ["핵심 버튼", "text-color-on-action", "background-color-action", 4.5],
  ["핵심 버튼 올림", "text-color-on-action", "background-color-action-hover", 4.5],
  ["핵심 버튼 누름", "text-color-on-action", "background-color-action-press", 4.5],
  ["고른 것", "text-color-selected", "background-color-selected", 4.5],
  ["고른 영역의 설명", "text-color-secondary", "background-color-selected", 4.5],
  ["일정 기간 밖의 날짜", "text-color-secondary", "background-color-off-period", 4.5],
  ["일정 기간 밖의 다른 달 날짜", "text-color-tertiary", "background-color-off-period", 4.5],
  ["브랜드 강조 문구", "text-color-brand", "background-color-page", 4.5],
  ["브랜드 강조 문구", "text-color-brand", "background-color-info", 4.5],
  ["브랜드 강조 문구", "text-color-brand", "color-brand-50", 4.5],
  ["소개 \"후\" 배지", "text-color-on-action", "color-blue-800", 4.5],
  ["소개 \"후\" 칸 제목", "text-color-primary", "color-blue-75", 4.5],
  ["형광펜 위 제목", "text-color-primary", "color-yellow-500", 4.5],
  ["오류 글자", "text-color-error", "background-color-surface", 4.5],
  ["삭제 버튼", "text-color-error", "background-color-danger", 4.5],
  ["주의 글자", "text-color-warning", "background-color-warning", 4.5],
  ["안내 칸: 정보", "text-color-primary", "background-color-info", 4.5],
  ["안내 칸: 주의", "text-color-primary", "background-color-warning", 4.5],
  ["안내 칸: 오류", "text-color-primary", "background-color-danger", 4.5],
  ["안내 칸: 잘 됨", "text-color-primary", "background-color-success", 4.5],
  // 글 입력칸 경계(border-control)는 사용자가 고른 예외 (D395): 안내 글 · 이름표 · 쓰는 중의 진한 선으로 함께 알려요
  ["체크 상자 경계", "border-color-mark", "background-color-surface", 3],
  ["체크 상자 경계", "border-color-mark", "background-color-page", 3],
  ["선택 테두리", "border-color-selected", "background-color-surface", 3],
  ["초점 테두리", "ring-color-focus", "background-color-page", 3],
  ["초점 테두리", "ring-color-focus", "background-color-action", 3],
  ...["blue", "green", "orange", "teal", "red", "amber", "violet", "gray"].map((k) => [`문서 아이콘: ${k}`, `color-doc-${k}`, `color-doc-${k}-bg`, 4.5]),
  ...STATES.map(([k, n]) => [`배지: ${n}`, `color-state-${k}`, `color-state-${k}-bg`, 4.5]),
  // 피드백 대기의 개나리색 선은 사용자가 고른 예외 (D384): 옆의 이름 · 읽어 주는 이름으로 함께 알려요
  ...STATES.filter(([k]) => k !== "hold").flatMap(([k, n]) => [[`홀로 있는 아이콘: ${n}`, `color-state-${k}-icon`, "background-color-surface", 3], [`오늘 칸 위 아이콘: ${n}`, `color-state-${k}-icon`, "background-color-selected", 3]]),
];
