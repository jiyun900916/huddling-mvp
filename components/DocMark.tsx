/**
 * 📄 문서 형식 아이콘 (D407, 2027-01-02 사용자: "각 문서가 갖고 있는 아이콘 색이랑 아이콘 활용해서 한번에 알아보기 쉽게")
 * 연한 종이 + 같은 계열의 진한 글자. 크기는 글자 크기(text-…)를 따라요 (높이 = 글자의 1.5배)
 * 꾸밈이라 화면 읽기에는 넣지 않아요 → 옆에 파일 이름이나 형식 이름을 꼭 함께 적어요. 글자는 ::before라 읽는 글에 섞이지 않아요
 */
import { docKindOf, extOfName, type DocKind, type MarkShape } from "@/lib/docKind";

const SHAPE: Record<MarkShape, string> = {
  lines: "M5.5 11.5h9M5.5 15h9M5.5 18.5h5.5",
  grid: "M5 10.5h10v8.5H5zM5 14.75h10M10 10.5V19",
  slide: "M4.8 11h10.4v7H4.8z",
  list: "M5.5 12h.01M8.5 12h6M5.5 15.3h.01M8.5 15.3h6M5.5 18.6h.01M8.5 18.6h6",
  photo: "M4.8 18.8 8.6 13.5l2.6 3.2 1.6-1.8 2.6 3.9zM13 11.2h.01",
  play: "M8 11v7.5l6-3.75z",
};
// 한 글자는 작게, 세 글자는 크게 해서 나란히 놓았을 때 고르게 보여요 (2027-01-02 사용자)
const SIZE = ["", "before:text-[0.74em]", "before:text-[0.58em]", "before:text-[0.5em]"];

export default function DocMark({ name, kind, className = "" }: { name?: string; kind?: DocKind; className?: string }) {
  const k = kind ?? docKindOf(extOfName(name));
  const word = typeof k.mark === "string" ? k.mark : "";
  return (
    <span
      aria-hidden
      data-docmark={k.name}
      style={{ "--doc": `var(--color-doc-${k.tone})` } as React.CSSProperties}
      data-word={word || undefined}
      className={`relative inline-grid h-[1.5em] w-[1.25em] shrink-0 place-items-center align-[-0.35em] leading-none ${word ? `before:relative before:z-10 before:mt-[0.34em] before:font-bold before:leading-none before:tracking-tight before:text-[var(--doc)] before:content-[attr(data-word)] ${SIZE[word.length] ?? SIZE[3]}` : ""} ${className}`}
    >
      <svg viewBox="0 0 20 24" className="absolute inset-0 size-full">
        <path style={{ fill: `var(--color-doc-${k.tone}-bg)` }} d="M3 0h10l7 7v14a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z" />
        <path fill="none" stroke="var(--doc)" strokeOpacity=".28" d="M3 .5h9.8l6.7 6.7V21a2.5 2.5 0 0 1-2.5 2.5H3A2.5 2.5 0 0 1 .5 21V3A2.5 2.5 0 0 1 3 .5z" />
        <path fill="var(--doc)" fillOpacity=".38" d="M13 0l7 7h-5a2 2 0 0 1-2-2z" />
        {typeof k.mark !== "string" && <path d={SHAPE[k.mark.shape]} fill="none" stroke="var(--doc)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
    </span>
  );
}
