// 🌈 SVG 그라데이션 칠하기 (lib/gradient.ts) — 도형 그림(ShapeArt) 안에서 써요
// - 선형 · 방사형: SVG 그라데이션 그대로 (도형 칸 기준이라 늘려도 따라와요)
// - 각도형: 가운데서 퍼지는 얇은 조각 120개 · 다이아몬드: 네 귀퉁이 선형 4개 — SVG만 써서 이미지 저장 · 사파리에서도 같아요
import type { Gradient } from "@/lib/gradient";
import { colorAt, linePoints, rgba, sortStops } from "@/lib/gradient";

const WEDGES = 120;

/** <defs> 안에 넣을 선형 · 방사형 그라데이션 (id로 fill="url(#id)") */
export function GradientDef({ id, g, w, h }: { id: string; g: Gradient; w: number; h: number }) {
  const stops = sortStops(g).map((s, i) => <stop key={i} offset={`${s.at}%`} stopColor={rgba(s)} />);
  if (g.kind === "radial") return <radialGradient id={id} cx="0.5" cy="0.5" r="0.5">{stops}</radialGradient>;
  // 칸 단위(userSpaceOnUse) · 점 위치는 칸 비율이라 늘리면 따라와요
  const [x1, y1, x2, y2] = linePoints(g, w, h);
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2}>
      {stops}
    </linearGradient>
  );
}

/** 각도형 · 다이아몬드: 칸 전체(0,0 ~ w,h)를 칠해요. 바깥에서 도형 모양으로 잘라 써요 */
export function GradientArea({ id, g, w, h }: { id: string; g: Gradient; w: number; h: number }) {
  const cx = w / 2;
  const cy = h / 2;
  if (g.kind === "angular") {
    const R = w + h;
    const start = ((g.angle - 90) * Math.PI) / 180;
    return (
      <g>
        {Array.from({ length: WEDGES }, (_, i) => {
          const a0 = start + (i / WEDGES) * Math.PI * 2;
          const a1 = start + ((i + 1.6) / WEDGES) * Math.PI * 2; // 살짝 겹쳐서 조각 사이 틈이 안 보이게
          const d = `M${cx} ${cy}L${cx + R * Math.cos(a0)} ${cy + R * Math.sin(a0)}L${cx + R * Math.cos(a1)} ${cy + R * Math.sin(a1)}Z`;
          return <path key={i} d={d} fill={colorAt(g, ((i + 0.5) / WEDGES) * 100)} />;
        })}
      </g>
    );
  }
  // 다이아몬드: 가운데 → 각 변 가운데가 100% (귀퉁이는 끝 색)
  const stops = sortStops(g).map((s, i) => <stop key={i} offset={`${s.at / 2}%`} stopColor={rgba(s)} />);
  const q = [
    [0, 0, 1, 1, 0, 0],
    [1, 0, 0, 1, 1, 0],
    [0, 1, 1, 0, 0, 1],
    [1, 1, 0, 0, 1, 1],
  ] as const;
  const o = 0.5; // 네 칸 사이 틈 없애기
  return (
    <g>
      <defs>
        {q.map(([, , x1, y1, x2, y2], i) => (
          <linearGradient key={i} id={`${id}-d${i}`} x1={x1} y1={y1} x2={x2} y2={y2}>
            {stops}
          </linearGradient>
        ))}
      </defs>
      {q.map(([qx, qy], i) => (
        <rect key={i} x={qx ? cx - o : 0} y={qy ? cy - o : 0} width={cx + o} height={cy + o} fill={`url(#${id}-d${i})`} />
      ))}
    </g>
  );
}
