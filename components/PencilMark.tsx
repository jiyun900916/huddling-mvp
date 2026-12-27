// 🖍 작은 제목 바탕: 펜심이 둥근 밑줄 펜으로 45도로 칠한 모습 (2026-12-27 사용자: "더 옅게, 글씨가 더 잘 보이게, 펜심이 동그란 밑줄 펜처럼")
// 굵고 옅은 획을 나란히 그어요. 획이 겹친 곳만 살짝 진해서 밑줄 펜처럼 보여요. 벡터라 어디서나 또렷하고, 크기는 글자를 따라가요 (em)
const H = 9; // 획의 높이 (글자 크기 14 기준)
const NIB = 7.6; // 펜심 굵기
const STEP = 8; // 획 사이

export default function PencilMark({ children }: { children: string }) {
  const wide = [...children].reduce((n, c) => n + (c === " " ? 3.4 : /[가-힣]/.test(c) ? 12.6 : 8.4), 0); // 글자 폭 어림
  const n = Math.max(3, Math.round((wide + 10 - H) / STEP));
  const pad = NIB / 2 + 1, W = n * STEP + H + pad * 2, T = H + pad * 2;
  const wave = (i: number) => (((i * 7) % 5) - 2) * 0.35; // 손으로 칠한 듯 높낮이를 조금씩
  return (
    <span className="relative isolate inline-block text-blue-800">
      <svg aria-hidden viewBox={`0 0 ${W} ${T}`} className="pointer-events-none absolute left-1/2 top-1/2 -z-10 max-w-none -translate-x-1/2 -translate-y-1/2 forced-colors:hidden" style={{ width: `${W / 14}em`, height: `${T / 14}em` }} fill="none" stroke="var(--color-blue-200)" strokeOpacity="0.36" strokeWidth={NIB} strokeLinecap="round">
        {Array.from({ length: n + 1 }, (_, i) => {
          const x = pad + i * STEP, low = wave(i), high = wave(i + 2);
          return <path key={i} d={`M${(x + low).toFixed(1)} ${(pad + H - low).toFixed(1)}L${(x + H - high).toFixed(1)} ${(pad + high).toFixed(1)}`} />;
        })}
      </svg>
      {children}
    </span>
  );
}
