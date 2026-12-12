// 🗒️ 포스트잇 글 속 체크박스 (slices S38 · decisions D72)
// 줄 앞에 "☐ " · "☑ "를 글자로 붙여요 → 쓰는 동안에도 보이고, 줄을 끼우거나 지워도 체크가 안 밀려요
import type { BoardItem } from "./types";

const BOX = /^[☐☑] ?/;

const SLASH = /(^|(?<=\s))\/ㅁ$/;
const boxed = (line: string) => (BOX.test(line) ? line : `☐ ${line}`);

export type NoteEdit = { text: string; caret: number };

/** 줄 하나 나누기: 체크칸이 있나요(on) · 글 */
export function lineOf(line: string): { box: boolean; on: boolean; text: string } {
  const box = BOX.test(line);
  return { box, on: line[0] === "☑", text: box ? line.replace(BOX, "") : line };
}

/** 체크칸을 뺀 글만 (이름 · 빈 글인지 볼 때) */
export const plainText = (text: string) => text.split("\n").map((l) => lineOf(l).text).join("\n");

/** [☑ 체크박스]: from~to가 걸친 줄에 체크칸을 넣거나(하나라도 없으면) 모두 빼요. 여러 줄이면 빈 줄은 건너뛰어요 */
export function toggleBoxes(text: string, from: number, to: number): NoteEdit {
  const lines = text.split("\n");
  const a = text.slice(0, from).split("\n").length - 1;
  const b = text.slice(0, Math.max(from, to)).split("\n").length - 1;
  const picked = lines.map((l, i) => i >= a && i <= b && (a === b || !!l.trim()));
  const add = lines.some((l, i) => picked[i] && !lineOf(l).box);
  let caret = to;
  const next = lines.map((l, i) => {
    if (!picked[i]) return l;
    const { box, text: t } = lineOf(l);
    if (add === box) return l;
    caret += add ? 2 : -(l.length - t.length);
    return add ? `☐ ${t}` : t;
  });
  const out = next.join("\n");
  const start = next.slice(0, a).join("\n").length + (a ? 1 : 0);
  return { text: out, caret: Math.min(Math.max(caret, start), out.length) };
}

/** n번째 줄 체크 ☐ ↔ ☑ */
export function checkLine(text: string, n: number): string {
  return text
    .split("\n")
    .map((l, i) => (i === n && lineOf(l).box ? (l[0] === "☑" ? "☐" : "☑") + l.slice(1) : l))
    .join("\n");
}

/** 쓰는 칸에서 누른 자리가 체크칸이면 몇 번째 줄인지 (아니면 -1) */
export function boxAt(text: string, caret: number): number {
  const before = text.slice(0, caret).split("\n");
  const col = before[before.length - 1].length;
  const line = text.split("\n")[before.length - 1] ?? "";
  return col <= 1 && lineOf(line).box ? before.length - 1 : -1;
}

/** 글을 친 다음: [] · ㅁ+스페이스 · /ㅁ → ☐ (D75) · Enter 이어 쓰기 · 빈 ☐ 줄에서 Enter · ☐ 바로 뒤 ⌫. 바꿀 게 없으면 null */
export function afterTyping(value: string, caret: number, inputType: string): NoteEdit | null {
  const start = value.lastIndexOf("\n", caret - 1) + 1;
  const endAt = value.indexOf("\n", caret);
  const end = endAt < 0 ? value.length : endAt;
  const line = value.slice(start, end);
  const typed = inputType.startsWith("insert") && !inputType.startsWith("insertFrom");

  if (typed && caret > 0 && caret === start) {
    const prevStart = value.lastIndexOf("\n", start - 2) + 1;
    const prev = value.slice(prevStart, start - 1);
    if (SLASH.test(prev)) {
      // "/ㅁ" 치고 Enter = 이 줄을 체크박스로 (줄은 안 바꿔요)
      const made = boxed(prev.replace(SLASH, ""));
      return { text: value.slice(0, prevStart) + made + value.slice(start), caret: prevStart + made.length };
    }
    if (!lineOf(prev).box || lineOf(line).box) return null;
    if (!lineOf(prev).text.trim() && !line) return { text: value.slice(0, prevStart) + value.slice(end), caret: prevStart };
    return { text: `${value.slice(0, start)}☐ ${value.slice(start)}`, caret: start + 2 };
  }
  if (typed) {
    const before = line.slice(0, caret - start);
    const slash = /^(.*(?:^|\s))\/ㅁ $/.exec(before); // 줄 어디서든 "/ㅁ " = 이 줄을 체크박스로
    if (slash) {
      const made = boxed(slash[1]);
      return { text: value.slice(0, start) + made + value.slice(caret), caret: start + made.length };
    }
    const m = /^(?:\[ ?\] ?|ㅁ )/.exec(line);
    if (m) return { text: `${value.slice(0, start)}☐ ${line.slice(m[0].length)}${value.slice(end)}`, caret: Math.max(start, caret - m[0].length) + 2 };
    if (/^[☐☑] {2}/.test(line) && caret - start === 3) return { text: value.slice(0, start + 2) + value.slice(start + 3), caret: start + 2 };
  }
  if (inputType.startsWith("delete") && /^[☐☑](?! )/.test(line) && caret - start <= 1) {
    return { text: value.slice(0, start) + line.slice(1) + value.slice(end), caret: start };
  }
  return null;
}

/** 예전 ☑ 할 일 메모(D39)를 줄 메모지 + 줄 앞 체크칸으로 바꿔요 (D72) */
export function upgradeNotes(items: BoardItem[]): BoardItem[] {
  return items.map((it) => {
    if (it.type !== "text" || !it.list) return it;
    const { list: _list, done, ...rest } = it;
    void _list;
    const text = it.text
      .split("\n")
      .map((l, i) => (l.trim() ? `${done?.[i] ? "☑" : "☐"} ${l}` : l))
      .join("\n");
    return { ...rest, lined: true, text };
  });
}
