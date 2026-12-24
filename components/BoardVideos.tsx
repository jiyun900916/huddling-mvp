"use client";

import { useState } from "react";

// 🎬 보드 활용 영상 (2026-12-24 사용자: "활용 방법은 간단 영상으로 보여 주는 게 낫지 않을까")
// - R → 따라 해보기 맨 위 · 보드 도구 안내 [활용 영상 보기]로 와요
// - 영상은 누를 때만 불러와요 (preload="none"): 첫 화면이 느려지지 않게. 소리 없음 · 저절로 재생 안 함 · 재생/멈춤은 영상 단추로
// - 화면 속 자막 + 영상 아래 한 줄 요약 (소리 · 화면을 못 보는 사람도 같은 내용을 읽어요)
// - 처음엔 대표 그림만 보여 주고, 누르면 그 자리에서 재생해요
// - 다시 찍기: tests/browser/videos/record.mjs (모루 커피 예시 보드로 자동 녹화)

export const VIDEO_EVENT = "repick:board-videos"; // 도구 안내 [활용 영상 보기] → R 도움말 따라 해보기 탭

export const VIDEOS = [
  { key: "compare", title: "시안 나란히 비교하기", sum: "선택 도구로 시안을 끌어 옮겨 나란히 놓아요." },
  { key: "frame", title: "구역으로 묶어 정리하기", sum: "구역 도구(F)로 네모를 그리고 이름을 붙인 뒤, 자료를 넣어 모아요." },
  { key: "comment", title: "말풍선으로 의견 남기기", sum: "말풍선 도구(C)로 자료 위를 눌러 의견을 쓰고, 누르면 다시 봐요." },
  { key: "export", title: "보드를 이미지로 내보내기", sum: "[이미지로 내보내기]를 누르면 보드가 한 장의 이미지로 저장돼요." },
] as const;

export default function BoardVideos() {
  return (
    <section id="board-videos" aria-labelledby="board-videos-title" className="mb-8 scroll-mt-4">
      <h2 id="board-videos-title" className="text-lg font-bold text-neutral-900">
        보드 활용 영상
      </h2>
      <p className="mb-3 mt-1 text-xs text-neutral-500">10초 안팎 · 소리 없음</p>
      <ul className="flex flex-col gap-5">
        {VIDEOS.map((v) => (
          <VideoCard key={v.key} v={v} />
        ))}
      </ul>
    </section>
  );
}

/** 처음엔 대표 그림 + 재생 단추만 (가볍게) → 누르면 그 자리에서 영상 재생 */
function VideoCard({ v }: { v: (typeof VIDEOS)[number] }) {
  const [on, setOn] = useState(false);
  const box = "aspect-[1186/520] w-full overflow-hidden rounded-lg bg-neutral-100";
  return (
    <li>
      {on ? (
        <video autoPlay controls muted playsInline poster={`/videos/board-${v.key}.jpg`} aria-label={`${v.title} 영상`} aria-describedby={`video-${v.key}`} className={`${box} object-contain`}>
          <source src={`/videos/board-${v.key}.mp4`} type="video/mp4" />
        </video>
      ) : (
        <button type="button" onClick={() => setOn(true)} aria-label={`${v.title} 영상 보기`} aria-describedby={`video-${v.key}`} className={`${box} group relative block`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- 작은 대표 그림 하나 (next/image 최적화 필요 없음) */}
          <img src={`/videos/board-${v.key}.jpg`} alt="" loading="lazy" className="h-full w-full object-cover" />
          <span aria-hidden className="absolute inset-0 grid place-items-center bg-slate-900/10 transition-colors group-hover:bg-slate-900/20">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-white/95 text-ink shadow-lg">
              <svg width="16" height="16" viewBox="0 0 12 12" fill="currentColor" className="ml-0.5">
                <path d="M3 1.5 L10.5 6 L3 10.5 Z" />
              </svg>
            </span>
          </span>
        </button>
      )}
      <h3 className="mt-1.5 text-sm font-semibold text-ink">{v.title}</h3>
      <p id={`video-${v.key}`} className="text-xs leading-snug text-neutral-600">
        {v.sum}
      </p>
    </li>
  );
}
