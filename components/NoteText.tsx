// 📋 설명 글 보여 주기 (D225): "- " · "1. "로 시작하는 줄은 목록으로
// 둘째 줄부터는 표시 아래가 아니라 글 첫 글자 위치에 맞춰 들여 써요 (사용자 · design.md 3-5 공통 규칙)
import { MARK, NUMBERED, isList } from "@/lib/listify";

export { isList };

type Block = { kind: "-" | "1." | "text"; lines: string[] };

export default function NoteText({ text }: { text: string }) {
  const lines = text.split("\n");
  if (!lines.some((l) => MARK.test(l))) return <span className="whitespace-pre-line">{text}</span>;
  // 같은 모양끼리 이어진 줄을 한 묶음으로
  const blocks: Block[] = [];
  for (const l of lines) {
    if (!l.trim()) continue;
    const kind: Block["kind"] = NUMBERED.test(l) ? "1." : MARK.test(l) ? "-" : "text";
    const body = kind === "text" ? l : l.replace(MARK, "");
    const last = blocks.at(-1);
    if (last && last.kind === kind) last.lines.push(body);
    else blocks.push({ kind, lines: [body] });
  }
  return (
    <>
      {blocks.map((b, i) => {
        if (b.kind === "text")
          return (
            <p key={i} className="whitespace-pre-line">
              {b.lines.join("\n")}
            </p>
          );
        // 번호가 10을 넘어도 글 시작 위치가 같게: 가장 긴 번호만큼 칸을 잡아요
        const w = b.kind === "1." ? `${String(b.lines.length).length + 1}ch` : undefined;
        const List = b.kind === "1." ? "ol" : "ul";
        return (
          <List key={i} className="flex flex-col">
            {b.lines.map((l, k) => (
              <li key={k} className="flex gap-1.5">
                <span aria-hidden className={`shrink-0 opacity-70 ${w ? "text-right tabular-nums" : ""}`} style={w ? { width: w } : undefined}>
                  {b.kind === "1." ? `${k + 1}.` : "-"}
                </span>
                <span className="min-w-0">{l}</span>
              </li>
            ))}
          </List>
        );
      })}
    </>
  );
}
