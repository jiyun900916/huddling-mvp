// 🔗 글 속 링크: 글자 일부에 건 링크 · 글에 쓴 주소 자동 인식 · 링크 모양
import { linkOf } from "./contacts";
import type { TextItem, TextLink } from "./types";

export const LINK_BLUE = "#2563EB";

/** 📁 프로젝트 링크: /drawer/<id> — 같은 탭으로 그 프로젝트로 가요 */
const PROJECT = /^\/drawer\/([\w-]+)$/;
export const projectOf = (href: string) => PROJECT.exec(href)?.[1] ?? null;
export const projectHref = (id: string) => `/drawer/${id}`;

/** 열어도 되는 주소로 (프로젝트 · http · https만, 나머지는 null) */
export const safeHref = (raw: string) => (PROJECT.test(raw.trim()) ? raw.trim() : (linkOf(raw)?.href ?? null));

/** 새 탭으로 열까요? (프로젝트 링크는 같은 탭) */
export const linkTarget = (href: string) => (projectOf(href) ? {} : { target: "_blank", rel: "noopener noreferrer" });

/** 글을 고치면 링크 자리도 같이 옮겨요. 고친 곳과 겹친 링크는 남은 글자만큼 줄어들고, 다 지우면 없어져요 */
export function shiftLinks(links: TextLink[], before: string, after: string): TextLink[] {
  if (!links.length || before === after) return links;
  let p = 0;
  const max = Math.min(before.length, after.length);
  while (p < max && before[p] === after[p]) p++;
  let s = 0;
  while (s < max - p && before[before.length - 1 - s] === after[after.length - 1 - s]) s++;
  const oldEnd = before.length - s;
  const newEnd = after.length - s;
  const d = newEnd - oldEnd;
  const map = (n: number, end: boolean) => (n <= p ? n : n >= oldEnd ? n + d : end ? newEnd : p);
  return links.map((l) => ({ ...l, from: map(l.from, false), to: map(l.to, true) })).filter((l) => l.to > l.from);
}

/** 고른 자리에 링크 걸기 (겹치는 링크는 그 자리만큼 비켜요). href가 null이면 그 자리 링크 빼기 */
export function setLink(links: TextLink[], from: number, to: number, href: string | null): TextLink[] {
  const rest = links.flatMap((l) => {
    if (l.to <= from || l.from >= to) return [l];
    const out: TextLink[] = [];
    if (l.from < from) out.push({ ...l, to: from });
    if (l.to > to) out.push({ ...l, from: to });
    return out;
  });
  return (href ? [...rest, { from, to, href }] : rest).sort((a, b) => a.from - b.from);
}

/** 커서가 있는 곳의 링크 */
export const linkAt = (links: TextLink[], at: number) => links.find((l) => l.from <= at && at <= l.to && l.from < l.to);

const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"']+[^\s<>"'.,;:!?)\]}'"]/gi;

export type Piece = { s: string; href?: string; auto?: boolean };

/** 글 한 조각(text의 start부터)을 링크 · 보통 글로 나눠요. 직접 건 링크가 먼저, 나머지에서 주소를 찾아요 */
export function piecesOf(part: string, start: number, links: TextLink[]): Piece[] {
  const end = start + part.length;
  const marks: { from: number; to: number; href: string; auto?: boolean }[] = links
    .filter((l) => l.to > start && l.from < end)
    .map((l) => ({ from: Math.max(l.from, start), to: Math.min(l.to, end), href: l.href }));
  for (const m of part.matchAll(URL_RE)) {
    const from = start + m.index!;
    const to = from + m[0].length;
    const href = safeHref(m[0]);
    if (href && !marks.some((k) => k.to > from && k.from < to)) marks.push({ from, to, href, auto: true });
  }
  marks.sort((a, b) => a.from - b.from);
  const out: Piece[] = [];
  let at = start;
  for (const m of marks) {
    if (m.from > at) out.push({ s: part.slice(at - start, m.from - start) });
    out.push({ s: part.slice(m.from - start, m.to - start), href: m.href, auto: m.auto });
    at = m.to;
  }
  if (at < end) out.push({ s: part.slice(at - start) });
  return out;
}

/** 링크 글자 모양 */
export const linkLook = (it: Pick<TextItem, "linkColor" | "linkLine">): React.CSSProperties => ({
  color: it.linkColor === null ? "inherit" : (it.linkColor ?? LINK_BLUE),
  textDecoration: it.linkLine === false ? "none" : "underline",
  textUnderlineOffset: "0.15em",
});

/** 링크가 하나라도 있나요? (직접 건 링크 · 글에 쓴 주소) */
export const hasLinks = (it: Pick<TextItem, "text" | "links">) => !!it.links?.length || piecesOf(it.text, 0, []).some((p) => p.href);
