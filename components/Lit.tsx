// 🔎 찾은 말에 형광펜 (2026-12-27 사용자): 카드의 제목 · 메모, 보드 글, 일정 어디서 찾았든 같은 표시
import { isChosungOnly, stripParticle } from "@/lib/search";

const wordsOf = (query: string) =>
  [...new Set(query.trim().toLowerCase().split(/\s+/).flatMap((t) => (!t || isChosungOnly(t) ? [] : [t, stripParticle(t) ?? t])))].sort((a, b) => b.length - a.length);

export default function Lit({ text, query }: { text: string; query?: string }) {
  const words = query ? wordsOf(query) : [];
  if (!words.length) return text;
  const cut = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return text.split(cut).map((s, i) => (i % 2 ? <mark key={i} className="rounded-sm bg-yellow-100 px-0.5 text-primary">{s}</mark> : s));
}
