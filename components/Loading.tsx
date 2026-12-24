"use client";
import { PAGE } from "./ui";

// ⏳ 불러오는 중 (D119): 실제 화면과 같은 자리에 회색 칸이 반짝이다가, 다 읽으면 사진으로 바뀌어요.
// 정말 불러오는 동안에만 보여요. 빨리 끝나면 안 보이게 회색 칸은 0.2초, 아이콘 · %는 0.5초 넘게 걸릴 때만 나와요 (globals.css)

import { useEffect, type CSSProperties } from "react";
import { holdLoading, useJobRunning, useLoadLabel, useLoadPercent, useLoadingPhotos } from "./progress";

// 칸 너비(비율)를 섞어서 진짜 사진 줄처럼 보이게
const ROWS = [
  [4, 3, 5, 3, 4],
  [3, 5, 3, 4, 4],
];

const Box = ({ className = "" }: { className?: string }) => <span className={`loading block rounded-lg ${className}`} />;

const Row = ({ sizes }: { sizes: number[] }) => (
  <div className="flex gap-2 overflow-hidden">
    {sizes.map((n, i) => (
      <span key={i} className={`loading h-[100px] min-w-0 rounded-lg sm:h-[160px] ${i > 2 ? "max-sm:hidden" : ""}`} style={{ flex: n }} />
    ))}
  </div>
);

// 꽃잎 점: 시계 방향으로 하나씩 차례로 팡! 튀어나와요. 튀어나가는 거리와 크기는 점마다 달라요 [크기, 거리]
const PETALS = [
  [6.5, 20],
  [4.4, 9],
  [5.8, 15],
  [4, 22],
  [6.5, 11],
  [4.6, 18],
  [5.5, 24],
  [4.2, 12],
];
const TURN = 1.8; // 한 바퀴에 걸리는 초 (globals.css의 .loading-petal과 같게)

/** 비치는 회색 동그라미 안에는 몇 % · 글자만, 회색 점은 그 바깥에서 꽃잎처럼 움직여요 (화면 가운데 · 사진으로 바뀔 때도 같은 자리) */
function LoadingIcon({ late }: { late?: boolean }) {
  const percent = useLoadPercent();
  const label = useLoadLabel(); // 예시 만들기 같은 긴 일이면 그 이름 (D281)
  return (
    <div aria-hidden className={`pointer-events-none fixed inset-x-0 top-1/2 z-40 flex -translate-y-1/2 justify-center ${late ? "loading-late" : ""}`}>
      <div className="relative flex h-32 w-32 items-center justify-center">
        <svg viewBox="0 0 128 128" className="absolute inset-0 h-full w-full overflow-visible opacity-90">
          {PETALS.map(([r, far], i) => (
            <g key={i} transform={`rotate(${i * 45} 64 64)`}>
              <circle cx="64" cy="8" r={r} fill={i % 2 ? "#b5b5b5" : "#737373"} className="loading-petal" style={{ "--far": `${-far}px`, animationDelay: `${(i / PETALS.length - 1) * TURN}s` } as CSSProperties} />
            </g>
          ))}
        </svg>
        <div className="relative flex h-20 w-20 flex-col items-center justify-center rounded-full bg-neutral-700/75 text-white shadow-lg backdrop-blur-md">
          {/* 앱이 아직 시작 전이면(서버가 미리 그린 화면) 셀 수 없어서 숫자 없이 글자만 (D280) */}
          {percent > 0 && (
            <span data-load-percent className="text-2xl font-bold leading-none tracking-tight tabular-nums">
              {percent}%
            </span>
          )}
          <span className={`leading-none font-medium ${percent > 0 ? "mt-1 text-[9px]" : "text-[11px]"}`}>{label}</span>
        </div>
      </div>
    </div>
  );
}

/** 자리는 잡혔고 사진을 꺼내는 중일 때 (app/layout에 한 번) */
export function PhotoLoading() {
  const photos = useLoadingPhotos();
  return useJobRunning() ? <JobBar /> : photos ? <LoadingIcon /> : null;
}

/** ⏳ 예시 준비 막대: 화면 아래 가운데 작게. 안내 창보다 위에 떠서 늘 보이고, 누르는 건 막지 않아요.
 *  "예시 1/3 준비 중"과 %로 멈춘 게 아닌 걸 알려요 (느린 컴퓨터 · 처음 로딩). 화면읽기에는 몇 번째 예시인지만 읽혀요 */
function JobBar() {
  const percent = useLoadPercent();
  const label = useLoadLabel();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[100] flex justify-center px-4 [@media(max-height:480px)]:bottom-2">
      <div className="flex w-64 max-w-full flex-col gap-1.5 rounded-xl bg-neutral-800/90 px-3.5 py-2.5 text-white shadow-lg backdrop-blur-md">
        <div className="flex items-center justify-between text-xs font-medium">
          <span role="status">{label}</span>
          <span aria-hidden className="tabular-nums text-white/70">{percent}%</span>
        </div>
        <div aria-hidden className="h-1 overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full bg-white transition-[width] duration-200" style={{ width: `${percent}%` }} />
        </div>
      </div>
    </div>
  );
}

/** home = 홈(필름통 + 두 줄) · project = 프로젝트 화면 · rows = 줄만 (일정 · 보드) */
export default function Loading({ shape, label = "불러오는 중" }: { shape: "home" | "project" | "rows"; label?: string }) {
  useEffect(() => holdLoading(), []);
  return (
    <div role="status" aria-label={label} className={`loading-in flex ${PAGE} flex-col gap-4`}>
      <LoadingIcon late />
      {shape === "home" &&
        [0, 1].map((n) => (
          <div key={n} className="flex flex-col gap-2 pb-4">
            <Box className="h-6 w-40" />
            <div className="flex gap-2">
              <Box className="w-9 shrink-0 sm:w-40" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Row sizes={ROWS[n]} />
                <Row sizes={ROWS[1 - n]} />
              </div>
            </div>
          </div>
        ))}
      {shape === "project" && (
        <>
          <Box className="h-8 w-56" />
          <Box className="h-4 w-72 max-w-full" />
          <div className="flex gap-2 border-b border-neutral-200 pb-3">
            <Box className="h-7 w-24" />
            <Box className="h-7 w-16" />
            <Box className="h-7 w-16" />
          </div>
        </>
      )}
      {shape !== "home" && ROWS.map((r, i) => <Row key={i} sizes={r} />)}
    </div>
  );
}
