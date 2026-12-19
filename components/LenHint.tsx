"use client";
// ✍️ 글자 수 안내 (D220 · design.md '글자 길이'): 막지는 않고, 보기 좋은 길이를 넘으면 회색으로 알려 줘요
// - 권장(soft)을 넘으면: "15자가 넘으면 카드에서 줄여 보여요"
// - 최대(max)에 가까워지면(5자 남음): "38/40"
export const LEN = {
  label: { soft: 8, max: 20 }, // 이름표: 상태 · 태그 · 역할 · 작업 이름
  title: { soft: 15, max: 40 }, // 제목: 프로젝트 · 결과물 · 문서 이름
  line: { soft: 30, max: 80 }, // 한 줄 글: 바뀐 점 · 할 일 · 어디서
} as const;

export default function LenHint({ value, kind, max: maxOf }: { value: string; kind: keyof typeof LEN; max?: number }) {
  const { soft } = LEN[kind];
  const max = maxOf ?? LEN[kind].max;
  const n = [...value].length;
  if (n <= soft) return null;
  const near = n >= max - 5;
  return (
    <p aria-live="polite" className="mt-1 flex justify-between gap-2 text-xs text-neutral-500">
      <span>{soft}자가 넘으면 카드에서 줄여 보여요</span>
      {near && <span className={n >= max ? "font-medium text-red-600" : ""}>{n}/{max}</span>}
    </p>
  );
}
