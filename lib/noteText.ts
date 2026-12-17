// 🗒️ 포스트잇 글 속 체크박스 · 목록 · 들여쓰기 (slices S38 · S64 · decisions D72 · D96)
// 줄 앞에 표시를 글자로 붙여요: 들여쓰기(탭) + "☐ " · "☑ " · "• " · "1. "
// → 쓰는 동안에도 보이고, 줄을 끼우거나 지워도 안 밀려요
import type { BoardItem } from "./types";

export type Mark = "box" | "dot" | "num";
/** 글 막대 단추: 표시 넣기 · 빼기, 들여쓰기(in) · 내어쓰기(out) */
export type ListAct = Mark | "in" | "out";
export type NoteEdit = { text: string; caret: number };
const DEPTH_MAX = 5; // 들여쓰기 단계 [가정]
const HEAD = /^(\t*)(?:([☐☑]) ?|(•) ?|(\d{1,2})\. )?/;
const SLASH = /(^|(?<=\s))\/ㅁ$/;
const tabs = (n: number) => "\t".repeat(n);

/** 줄 하나 나누기: 들여쓰기 · 표시 · 체크했나요(on) · 번호 · 글 */
export function lineOf(line: string): { depth: number; mark: Mark | null; on: boolean; n: number; head: string; text: string } {
  const m = HEAD.exec(line)!;
  return { depth: m[1].length, mark: m[2] ? "box" : m[3] ? "dot" : m[4] ? "num" : null, on: m[2] === "☑", n: Number(m[4] ?? 0), head: m[0].slice(m[1].length), text: line.slice(m[0].length) };
}
const headOf = (mark: Mark | null, n = 1) => (mark === "box" ? "☐ " : mark === "dot" ? "• " : mark === "num" ? `${n}. ` : "");
const boxed = (line: string) => {
  const l = lineOf(line);
  return l.mark === "box" ? line : `${tabs(l.depth)}☐ ${l.text}`;
};

/** 표시를 뺀 글만 (이름을 지을 때). 번호는 글의 일부일 수 있어서 남겨요 */
export const plainText = (text: string) =>
  text
    .split("\n")
    .map((raw) => {
      const l = lineOf(raw);
      return l.mark === "num" ? raw.slice(l.depth) : l.text;
    })
    .join("\n");
/** 표시만 있고 쓴 글이 없나요? */
export const noWords = (text: string) => text.split("\n").every((l) => !lineOf(l).text.trim());

/** 줄마다 앞머리를 바꾸면서 깜빡이는 자리도 같이 옮겨요 */
function perLine({ text, caret }: NoteEdit, change: (line: string, i: number) => string): NoteEdit {
  let was = 0; // 이 줄의 시작 (바꾸기 전)
  let now = 0; // (바꾼 뒤)
  let to = caret;
  const out = text.split("\n").map((line, i) => {
    const next = change(line, i);
    if (caret >= was && caret <= was + line.length) to = now + Math.min(Math.max(caret - was + next.length - line.length, 0), next.length);
    was += line.length + 1;
    now += next.length + 1;
    return next;
  });
  return { text: out.join("\n"), caret: to };
}

/** 번호 목록을 차례대로 다시 매겨요. 맨 앞 번호는 쓴 그대로 (fromOne이면 2로 시작한 건 1로) */
function renumber(e: NoteEdit, fromOne = false): NoteEdit {
  const last: (number | undefined)[] = [];
  return perLine(e, (line) => {
    const l = lineOf(line);
    if (l.mark !== "num") {
      last.length = Math.min(last.length, l.depth);
      return line;
    }
    const before = last[l.depth];
    const n = before !== undefined ? before + 1 : fromOne && l.n === 2 ? 1 : l.n;
    last.length = l.depth;
    last[l.depth] = n;
    return n === l.n ? line : `${tabs(l.depth)}${n}. ${l.text}`;
  });
}

const spanOf = (text: string, from: number, to: number) => {
  const a = text.slice(0, from).split("\n").length - 1;
  const b = text.slice(0, Math.max(from, to)).split("\n").length - 1;
  const lines = text.split("\n");
  return (i: number) => i >= a && i <= b && (a === b || !!lines[i].trim()); // 여러 줄이면 빈 줄은 건너뛰어요
};

/** [☑] [•] [1.]: from~to가 걸친 줄에 표시를 넣거나(하나라도 없으면) 모두 빼요 */
function toggleMark(text: string, from: number, to: number, mark: Mark): NoteEdit {
  const picked = spanOf(text, from, to);
  const add = text.split("\n").some((l, i) => picked(i) && lineOf(l).mark !== mark);
  return renumber(
    perLine({ text, caret: to }, (line, i) => {
      const l = lineOf(line);
      if (!picked(i) || (add && l.mark === mark)) return line;
      return tabs(l.depth) + headOf(add ? mark : null) + l.text;
    }),
  );
}

/** 들여쓰기(1) · 내어쓰기(-1) */
function indent(text: string, from: number, to: number, by: 1 | -1): NoteEdit {
  const picked = spanOf(text, from, to);
  return renumber(
    perLine({ text, caret: to }, (line, i) => {
      const l = lineOf(line);
      const depth = Math.min(Math.max(l.depth + by, 0), DEPTH_MAX);
      if (!picked(i) || depth === l.depth) return line;
      return tabs(depth) + (l.mark === "num" ? "1. " : l.head) + l.text;
    }),
  );
}

export const applyList = (text: string, from: number, to: number, act: ListAct): NoteEdit =>
  act === "in" || act === "out" ? indent(text, from, to, act === "in" ? 1 : -1) : toggleMark(text, from, to, act);

/** ↪ 처리 내용 줄 (D186): 체크한 줄 바로 아래, 한 칸 들여서 */
export const DONE_HEAD = "↪ ";
const doneLine = (line: string | undefined, depth: number) => line !== undefined && line.startsWith(tabs(depth + 1) + "↪");

/** n번째 줄 체크 ☐ ↔ ☑. 체크하면 아래에 "↪ " 줄을 붙이고, 풀면 비어 있는 ↪ 줄만 떼요 (D186) */
export function checkLine(text: string, n: number): string {
  const lines = text.split("\n");
  const l = lineOf(lines[n] ?? "");
  if (l.mark !== "box") return text;
  lines[n] = tabs(l.depth) + (l.on ? "☐" : "☑") + lines[n].slice(l.depth + 1);
  if (!l.on && !doneLine(lines[n + 1], l.depth)) lines.splice(n + 1, 0, tabs(Math.min(l.depth + 1, DEPTH_MAX)) + DONE_HEAD);
  else if (l.on && doneLine(lines[n + 1], l.depth) && !lines[n + 1].trim().slice(1).trim()) lines.splice(n + 1, 1);
  return lines.join("\n");
}

/** 쓰는 칸에서 누른 자리가 체크칸이면 몇 번째 줄인지 (아니면 -1) */
export function boxAt(text: string, caret: number): number {
  const before = text.slice(0, caret).split("\n");
  const col = before[before.length - 1].length;
  const l = lineOf(text.split("\n")[before.length - 1] ?? "");
  return l.mark === "box" && col >= l.depth && col <= l.depth + 1 ? before.length - 1 : -1;
}

/**
 * 글을 친 다음: [] · ㅁ+스페이스 · /ㅁ → ☐ (D75) · "- " → • · Enter 이어 쓰기 · 빈 줄에서 Enter = 목록 끝 · 표시 바로 뒤 ⌫ = 표시 빼기.
 * was = 치기 전 글. 바꿀 게 없으면 null
 */
export function afterTyping(value: string, caret: number, inputType: string, was = ""): NoteEdit | null {
  const start = value.lastIndexOf("\n", caret - 1) + 1;
  const endAt = value.indexOf("\n", caret);
  const end = endAt < 0 ? value.length : endAt;
  const line = value.slice(start, end);
  const now = lineOf(line);
  const typed = inputType.startsWith("insert") && !inputType.startsWith("insertFrom");

  if (typed && caret > 0 && caret === start) {
    const prevStart = value.lastIndexOf("\n", start - 2) + 1;
    const prev = value.slice(prevStart, start - 1);
    if (SLASH.test(prev)) {
      // "/ㅁ" 치고 Enter = 이 줄을 체크박스로 (줄은 안 바꿔요)
      const made = boxed(prev.replace(SLASH, ""));
      return { text: value.slice(0, prevStart) + made + value.slice(start), caret: prevStart + made.length };
    }
    const p = lineOf(prev);
    if ((!p.mark && !p.depth) || now.mark) return null;
    if (!p.text.trim() && !line) {
      // 빈 줄에서 Enter: 한 단계 내어쓰고, 맨 앞이면 목록을 끝내요
      const back = p.depth ? tabs(p.depth - 1) + headOf(p.mark) : "";
      return renumber({ text: value.slice(0, prevStart) + back + value.slice(end), caret: prevStart + back.length });
    }
    const head = tabs(p.depth) + headOf(p.mark, p.n + 1);
    return renumber({ text: value.slice(0, start) + head + value.slice(start), caret: start + head.length });
  }
  const from = start + now.depth; // 들여쓴 만큼 뒤가 줄의 시작
  const body = line.slice(now.depth);
  if (typed) {
    const slash = /^(.*(?:^|\s))\/ㅁ $/.exec(line.slice(0, caret - start)); // 줄 어디서든 "/ㅁ " = 이 줄을 체크박스로
    if (slash) {
      const made = boxed(slash[1]);
      return { text: value.slice(0, start) + made + value.slice(caret), caret: start + made.length };
    }
    const m = /^(?:\[ ?\] ?|ㅁ )/.exec(body);
    if (m) return { text: `${value.slice(0, from)}☐ ${body.slice(m[0].length)}${value.slice(end)}`, caret: Math.max(from, caret - m[0].length) + 2 };
    if (/^[-*] /.test(body) && caret === from + 2) return { text: `${value.slice(0, from)}• ${value.slice(from + 2)}`, caret };
    if (/^[☐☑•] {2}/.test(body) && caret - from === 3) return { text: value.slice(0, from + 2) + value.slice(from + 3), caret: from + 2 };
  }
  if (inputType.startsWith("delete")) {
    const old = lineOf(was.split("\n")[value.slice(0, start).split("\n").length - 1] ?? "");
    const bare = /^(?:[☐☑•]|\d{1,2}\.)(?! )/.exec(body)?.[0];
    if (bare && old.mark && was.length === value.length + 1 && caret === from + bare.length) return { text: value.slice(0, from) + value.slice(from + bare.length), caret: from };
    if (was.split("\n").length > value.split("\n").length) {
      const ones = (t: string) => t.match(/^\t*1\. /gm)?.length ?? 0;
      const r = renumber({ text: value, caret }, ones(was) > ones(value));
      return r.text === value ? null : r;
    }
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
