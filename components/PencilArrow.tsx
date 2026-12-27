"use client";
/**
 * ✏️ 색연필 돼지꼬리 화살표 (2026-12-27 사용자: "돼지꼬리 화살표로 가리키는 느낌 · 색연필 느낌으로")
 * 얇은 선 여러 가닥을 조금씩 어긋나게 겹쳐서 색연필처럼 보여요. 점(픽셀) 무늬를 쓰지 않아 확대해도 깨지지 않아요.
 * 화면에 들어올 때마다 손으로 긋듯이 그려져요. 움직임 줄이기 설정이면 처음부터 다 그려져 있어요.
 * 꾸밈이라 화면 읽기에서는 빼요. 소개 화면의 "전 → 후" 한 곳에만 써요.
 */
import { useId } from "react";
import { useDrawn } from "./LandingDemos";

type P = [number, number];
const WIDE = 5.2; // 색연필 한 줄의 굵기

/** 곡선(시작점 + 세 점씩)을 촘촘한 점으로 */
function points(c: number[]): P[] {
  const out: P[] = [];
  for (let i = 0; i + 7 < c.length; i += 6)
    for (let k = i ? 1 : 0; k <= 16; k++) {
      const t = k / 16, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      out.push([0, 1].map((a) => w.reduce((s, v, j) => s + v * c[i + j * 2 + a], 0)) as P);
    }
  return out;
}

/** 가닥 하나: 가운데 선에서 옆으로 비켜서 천천히 흔들려요. 양 끝은 가닥마다 조금 다르게 시작해요 */
function strand(pts: P[], n: number, all: number) {
  const side = (n / (all - 1) - 0.5) * WIDE;
  const from = Math.min(2, (n * 5) % 3), to = pts.length - Math.min(2, (n * 7) % 3);
  let d = "";
  for (let i = from; i < to; i++) {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const off = side + Math.sin(i * 0.37 + n * 2.1) * 0.55 + Math.sin(i * 0.93 + n * 4.7) * 0.28;
    d += `${d ? "L" : "M"}${(pts[i][0] - ((b[1] - a[1]) / len) * off).toFixed(1)} ${(pts[i][1] + ((b[0] - a[0]) / len) * off).toFixed(1)}`;
  }
  return { d, width: [1.5, 1.1, 1.7, 1.2, 1.6, 1][n % 6], opacity: [0.55, 0.8, 0.7, 0.9, 0.6, 0.75][n % 6] };
}

const make = (box: string, line: number[], head: number[]) => {
  const parts = [line, head].map((c) => {
    const pts = points(c);
    return { mid: pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(""), strands: Array.from({ length: 6 }, (_, n) => strand(pts, n, 6)) };
  });
  return { box, parts };
};
const SHAPE = {
  right: make("0 0 170 96", [5, 34, 26, 60, 62, 78, 86, 56, 102, 40, 90, 18, 75, 27, 59, 38, 74, 70, 106, 72, 130, 73, 148, 63, 162, 49], [143, 46, 150, 45, 157, 45, 164, 47, 163, 54, 160, 61, 156, 68]),
  down: make("0 0 120 84", [4, 16, 26, 8, 52, 10, 62, 26, 70, 40, 56, 52, 46, 43, 36, 33, 54, 18, 76, 26, 96, 33, 104, 50, 103, 76], [90, 63, 95, 69, 100, 74, 103, 79, 107, 73, 112, 68, 118, 65]),
};

export default function PencilArrow({ to, className = "" }: { to: keyof typeof SHAPE; className?: string }) {
  const [ref, on] = useDrawn<HTMLSpanElement>(undefined, 0.9);
  const id = `pencil-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { box, parts } = SHAPE[to];
  return (
    <span ref={ref} aria-hidden className={`pointer-events-none text-brand ${className}`}>
      <svg viewBox={box} fill="none" strokeLinecap="round" strokeLinejoin="round" className="block h-auto w-full overflow-visible">
        {parts.map(({ mid, strands }, k) => (
          <g key={k} mask={`url(#${id}-${k})`}>
            {/* 넓은 선이 지나간 곳만 보여서, 긋는 것처럼 나타나요. 길이를 1로 보고 밀어 두었다가 당겨요 */}
            <mask id={`${id}-${k}`} maskUnits="userSpaceOnUse" x="-10" y="-10" width="200" height="120">
              <path d={mid} pathLength={1} stroke="#fff" strokeWidth={WIDE + 6} strokeDasharray="1.2 1.2" strokeDashoffset={on ? 0 : 1.2} style={{ transition: on ? `stroke-dashoffset ${k ? 280 : 1000}ms cubic-bezier(.45,.05,.4,1) ${k ? 1200 : 250}ms` : "none" }} />
            </mask>
            {strands.map((s, n) => (
              <path key={n} d={s.d} stroke="currentColor" strokeWidth={s.width} opacity={s.opacity} />
            ))}
          </g>
        ))}
      </svg>
    </span>
  );
}
