"use client";
/**
 * ✏️ 색연필 돼지꼬리 화살표 (2026-12-27 사용자: "돼지꼬리 화살표로 가리키는 느낌 · 색연필 느낌으로")
 * 깔끔한 한 줄. 힘을 줬다 뺀 것처럼 굵기만 천천히 바뀌어요 (점 무늬는 "깨져 보여", 여러 가닥은 "지저분해 보여"라서 뺐어요).
 * 화면에 들어올 때마다 손으로 긋듯이 그려져요. 움직임 줄이기 설정이면 처음부터 다 그려져 있어요.
 * 꾸밈이라 화면 읽기에서는 빼요. 소개 화면의 "전 → 후" 한 곳에만 써요.
 */
import { useId } from "react";
import { useDrawn } from "./LandingDemos";

type P = [number, number];
const f = (v: number) => v.toFixed(2);

/** 곡선(시작점 + 세 점씩)을 촘촘한 점으로 */
function points(c: number[]): P[] {
  const out: P[] = [];
  for (let i = 0; i + 7 < c.length; i += 6)
    for (let k = i ? 1 : 0; k <= 24; k++) {
      const t = k / 24, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      out.push([0, 1].map((a) => w.reduce((s, v, j) => s + v * c[i + j * 2 + a], 0)) as P);
    }
  return out;
}

/** 굵기가 바뀌는 선 = 양쪽 테두리를 이은 모양. wide(0~1 자리) = 그 자리의 굵기 */
function brush(pts: P[], wide: (t: number) => number) {
  const side = (s: 1 | -1) =>
    pts.map(([x, y], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = (wide(i / (pts.length - 1)) / 2) * s;
      return `${f(x - ((b[1] - a[1]) / len) * h)} ${f(y + ((b[0] - a[0]) / len) * h)}`;
    });
  const end = (t: number) => f(wide(t) / 2);
  const [l, r] = [side(1), side(-1).reverse()];
  return `M${l.join("L")}A${end(1)} ${end(1)} 0 0 0 ${r.join("L")}A${end(0)} ${end(0)} 0 0 0 ${l[0]}Z`;
}

/** line = 몸통 · head = 화살촉 (한쪽 끝 → 뾰족한 끝 → 다른 끝) */
const make = (box: string, line: number[], head: number[]) => {
  const [body, tip] = [points(line), points(head)];
  const mid = (p: P[]) => `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}`;
  return {
    box,
    parts: [
      { mid: mid(body), shape: brush(body, (t) => 2.2 + 1.5 * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.05)) ** 0.8 + 0.6 * t) },
      { mid: mid(tip), shape: "" },
    ],
  };
};
const SHAPE = {
  right: make("0 0 170 96", [5, 36, 24, 62, 62, 78, 86, 56, 102, 40, 90, 17, 74, 27, 58, 38, 74, 71, 106, 72, 130, 72, 150, 62, 162, 49], [146, 49.5, 152, 49, 158, 48.6, 163, 48, 162.6, 53, 162, 58, 161, 64]),
  down: make("0 0 120 84", [4, 16, 26, 8, 52, 10, 62, 26, 70, 40, 56, 52, 46, 43, 36, 33, 54, 18, 76, 26, 96, 33, 104, 50, 103, 76], [92, 66, 96, 70, 99, 74, 103, 78, 106, 74, 109, 70, 113, 66]),
};

export default function PencilArrow({ to, className = "" }: { to: keyof typeof SHAPE; className?: string }) {
  const [ref, on] = useDrawn<HTMLSpanElement>(undefined, 0.9);
  const id = `pencil-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { box, parts } = SHAPE[to];
  return (
    <span ref={ref} aria-hidden className={`pointer-events-none text-brand ${className}`}>
      <svg viewBox={box} fill="none" strokeLinecap="round" strokeLinejoin="round" className="block h-auto w-full overflow-visible">
        {parts.map(({ mid, shape }, k) => (
          <g key={k} mask={`url(#${id}-${k})`}>
            {/* 넓은 선이 지나간 곳만 보여서, 긋는 것처럼 나타나요. 길이를 1로 보고 밀어 두었다가 당겨요 */}
            <mask id={`${id}-${k}`} maskUnits="userSpaceOnUse" x="-10" y="-10" width="200" height="120">
              <path d={mid} pathLength={1} stroke="#fff" strokeWidth="9" strokeDasharray="1.2 1.2" strokeDashoffset={on ? 0 : 1.2} style={{ transition: on ? `stroke-dashoffset ${k ? 280 : 1000}ms cubic-bezier(.45,.05,.4,1) ${k ? 1200 : 250}ms` : "none" }} />
            </mask>
            {shape ? <path d={shape} fill="currentColor" /> : <path d={mid} stroke="currentColor" strokeWidth="3.4" />}
          </g>
        ))}
      </svg>
    </span>
  );
}
