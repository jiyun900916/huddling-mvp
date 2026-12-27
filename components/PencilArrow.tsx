"use client";
/**
 * ✏️ 색연필 돼지꼬리 화살표 (2026-12-27 사용자: "돼지꼬리 화살표로 가리키는 느낌 · 색연필 느낌으로")
 * 화면에 들어올 때마다 손으로 긋듯이 그려져요. 움직임 줄이기 설정이면 처음부터 다 그려져 있어요.
 * 꾸밈이라 화면 읽기에서는 빼요. 소개 화면의 "전 → 후" 한 곳에만 써요.
 */
import { useId } from "react";
import { useDrawn } from "./LandingDemos";

const SHAPE = {
  right: { box: "0 0 170 96", line: "M5 34C26 60 62 78 86 56C102 40 90 18 75 27C59 38 74 70 106 72C130 73 148 63 162 48", head: "M144 47C150 46 157 46 163 47C162 54 160 60 157 67" },
  down: { box: "0 0 120 84", line: "M4 16C26 8 52 10 62 26C70 40 56 52 46 43C36 33 54 18 76 26C96 33 104 50 103 76", head: "M92 64C96 69 100 74 103 78C106 73 110 68 115 65" },
};

export default function PencilArrow({ to, className = "" }: { to: keyof typeof SHAPE; className?: string }) {
  const [ref, on] = useDrawn<HTMLSpanElement>(undefined, 0.9);
  const id = `pencil-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { box, line, head } = SHAPE[to];
  // 선 하나를 길이 1로 보고 그만큼 밀어 두었다가 당겨요 (끝이 둥글어 점이 남지 않게 1.1)
  const pen = (wait: number, ms: number) => ({ strokeDasharray: "1.1 1.1", strokeDashoffset: on ? 0 : 1.1, transition: on ? `stroke-dashoffset ${ms}ms cubic-bezier(.45,.05,.4,1) ${wait}ms` : "none" });
  return (
    <span ref={ref} aria-hidden className={`pointer-events-none text-brand ${className}`}>
      <svg viewBox={box} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="block h-auto w-full overflow-visible">
        {/* 손떨림(선을 조금 흔들기) + 종이 결(군데군데 비우기) */}
        <filter id={id} filterUnits="userSpaceOnUse" x="-10" y="-10" width="200" height="120">
          <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="4" result="shake" />
          <feDisplacementMap in="SourceGraphic" in2="shake" scale="3" result="drawn" />
          <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="9" />
          <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -7 4.6" result="grain" />
          <feComposite in="drawn" in2="grain" operator="in" />
        </filter>
        <g filter={`url(#${id})`}>
          <path pathLength={1} d={line} strokeWidth="3.4" style={pen(250, 1000)} />
          <path pathLength={1} d={line} strokeWidth="1.6" opacity=".7" transform="translate(1.3 1.1)" style={pen(290, 1000)} />
          <path pathLength={1} d={head} strokeWidth="3.4" style={pen(1230, 260)} />
          <path pathLength={1} d={head} strokeWidth="1.6" opacity=".7" transform="translate(-1 1.2)" style={pen(1260, 260)} />
        </g>
      </svg>
    </span>
  );
}
