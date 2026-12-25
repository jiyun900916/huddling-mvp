"use client";
/**
 * 🚪 새 대문 (대문 V2 · B안, 2026-12-23 사용자 선택)
 * 내 프로젝트를 한 번도 만든 적 없는 사람에게만 홈 맨 위에 보여요.
 * - 첫 화면 훅: 검색창에 예시 말이 쳐진 채 결과가 바로 보여요 (mymind 방식)
 * - 아래: 리픽 쓰기 전 · 후 → 이렇게 써요 카드 3장 → 내 프로젝트 만들기
 * 디자인은 초안이에요. 색 · 크기는 ui.ts · design.md 값만 써요.
 */
import { useState } from "react";
import { BTN_TEXT } from "./ui";
import { ToolArrow } from "./ToolSelect";

/** 대문에서 눌러 보는 예시 검색어 — 기본 예시 3개에서 결과가 나오는 말만 */
export const DEMO_WORDS = ["오렌지", "로고", "견적서", "크라프트", "포스터"] as const;

/** samples = 예시가 담겨 있어요 (다 지운 빈 화면이면 false → 아랫줄만 바꿔요 · 2026-12-24 대문 하나로) */
export function LandingHero({ samples = true }: { samples?: boolean }) {
  return (
    <section className="flex w-full flex-col items-center gap-3 pt-2 text-center sm:pt-6">
      <h2 className="text-[32px] font-bold leading-tight tracking-tight text-neutral-900 sm:text-[52px]">
        그 자료, <span className="bg-[linear-gradient(transparent_62%,#FDE68A_62%)] px-0.5">한마디면</span> 찾아요.
      </h2>
      <p className="text-[15px] text-neutral-500 sm:text-lg">
        {samples ? (
          <>
            예시 프로젝트가 이미 담겨 있어요. <span className="inline-block">아무 말이나 쳐 보세요.</span>
          </>
        ) : (
          <>
            이미지 · 문서 · 링크를 프로젝트별로 모아 두고 <span className="inline-block">한마디로 찾아요.</span>
          </>
        )}
      </p>
    </section>
  );
}

/** 검색창 아래 예시 말 칩: 누르면 바로 그 말로 찾아요 */
export function LandingWords({ now, onPick }: { now: string; onPick: (w: string) => void }) {
  return (
    <div className="-mt-2 flex flex-wrap justify-center gap-2" role="group" aria-label="예시 검색어">
      {DEMO_WORDS.map((w) => {
        const on = now.trim() === w;
        return (
          <button
            key={w}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(w)}
            className={`min-h-11 rounded-full border px-4 text-[15px] sm:min-h-10 ${on ? "border-ink bg-white font-semibold text-ink" : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400"}`}
          >
            {w}
          </button>
        );
      })}
    </div>
  );
}

/** 예시 결과 아래 한 줄: 나머지 결과 보기 */
export function LandingAll({ word, total, onAll }: { word: string; total: number; onAll: () => void }) {
  return (
    <div className="flex justify-center">
      <button type="button" onClick={onAll} className={`${BTN_TEXT} font-semibold text-ink`}>
        ‘{word}’ 결과 {total}개 모두 보기 ›
      </button>
    </div>
  );
}

const BEFORE: [string, string][] = [
  ["최종_진짜최종(2).png", "다운로드"],
  ["로고 수정본 보내드려요!", "카톡"],
  ["스크린샷 2026-12-03 오후 4.12", "바탕화면"],
  ["RE: RE: 라벨 견적서 첨부", "메일"],
  ["시안3_수정_v4.jpg", "드라이브"],
  ["그 오렌지색 컵 사진 뭐였죠?", "카톡"],
];

const HOW = [
  { img: "/about/images/app/01-project.webp", title: "담기", text: "링크 · 캡처 · 문서를 붙여 넣으면 끝", tour: "add-link" },
  { img: "/about/images/app/02-stage.webp", title: "시안 기록", text: "무엇이 언제 바뀌었는지 노트로", tour: "stage-kind" },
  { img: "/about/images/app/03-board.webp", title: "보드", text: "나란히 펼쳐 놓고 비교", tour: "board-tidy" },
];

/** 대문 아래쪽: 전 · 후 비교 → 이렇게 써요 */
export function LandingMore() {
  return (
    <div className="flex w-full max-w-[1180px] flex-col gap-16 pt-10 sm:gap-24 sm:pt-16">
      <section className="flex flex-col gap-6">
        <h2 className="text-center text-[26px] font-bold tracking-tight text-neutral-900 sm:text-[34px]">리픽 쓰기 전과 후</h2>
        <div className="grid gap-10 pt-2 sm:grid-cols-2 sm:gap-0 sm:divide-x sm:divide-neutral-200">
          <div className="flex flex-col sm:pr-10">
            <span className="self-start rounded-full bg-neutral-100 px-3 py-1 text-sm font-semibold text-neutral-600">전 · 자료가 여기저기</span>
            <ul className="mt-3">
              {BEFORE.map(([name, where]) => (
                <li key={name} className="flex justify-between gap-3 border-b border-neutral-100 py-2.5 text-[15px] text-neutral-700">
                  <span className="min-w-0 truncate">{name}</span>
                  <span className="shrink-0 text-neutral-500">{where}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[15px] text-neutral-600">“어디 있더라?” 찾는 데만 10분</p>
          </div>
          <div className="flex flex-col sm:pl-10">
            <span className="self-start rounded-full bg-ink px-3 py-1 text-sm font-semibold text-white">{/* 전후 비교는 중요해서 남색 면 (사용자 2026-12-24) */}후 · 프로젝트 하나에</span>
            {/* eslint-disable-next-line @next/next/no-img-element -- 소개 페이지와 같은 정적 사진 */}
            <img src="/about/images/app/01-project.webp" alt="모루 커피 리뉴얼 프로젝트 — 레퍼런스 · 시안 · 최종본이 나뉘어 있어요" className="mt-3 w-full rounded-xl border border-neutral-100" />
            <p className="mt-4 text-[15px] text-neutral-600">레퍼런스 · 시안 · 최종본이 나뉘어 한눈에</p>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-6">
        <h2 className="text-center text-[26px] font-bold tracking-tight text-neutral-900 sm:text-[34px]">이렇게 써요</h2>
        <div className="grid gap-10 pt-2 sm:grid-cols-3 sm:gap-8">
          {HOW.map((h) => (
            <a key={h.title} href={`/?tour=${h.tour}&from=landing`} className="group flex flex-col">
              <span className="block h-[180px] overflow-hidden rounded-xl bg-neutral-100 px-4 pt-4 group-hover:bg-neutral-200/70 sm:h-[210px]">
                {/* eslint-disable-next-line @next/next/no-img-element -- 소개 페이지와 같은 정적 사진 */}
                <img src={h.img} alt="" className="w-full rounded-t-lg" />
              </span>
              <span className="flex flex-col gap-1 pt-4">
                <b className="text-lg text-neutral-900">{h.title}</b>
                <span className="text-[15px] text-neutral-500">{h.text}</span>
                <span className="mt-2 text-[15px] font-semibold text-ink group-hover:underline">따라 해 보기 ›</span>
              </span>
            </a>
          ))}
        </div>
      </section>

      <h2 className="text-center text-[24px] font-bold tracking-tight text-neutral-900 sm:text-[30px]">내 프로젝트 담기 시작</h2>
    </div>
  );
}

/** 만들어 본 사람의 대문: 소개(전과 후 · 이렇게 써요)는 접어 둬요 (2026-12-24 흐름도 개선 4) */
export function LandingFold() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex w-full flex-col items-center">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`${BTN_TEXT} gap-1 text-sm text-neutral-600`}>
        리픽 소개 {open ? "접기" : "보기"} <ToolArrow up={open} />
      </button>
      {open && <LandingMore />}
    </div>
  );
}
