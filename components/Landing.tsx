"use client";
/**
 * 🚪 새 대문 (대문 V2 · B안, 2026-12-23 사용자 선택)
 * 내 프로젝트를 한 번도 만든 적 없는 사람에게만 홈 맨 위에 보여요.
 * - 첫 화면 훅: 검색창에 예시 말이 쳐진 채 결과가 바로 보여요 (mymind 방식)
 * - 아래: 체험 7가지(필름통 · 자동 정리 · 시안 기록 · 꾸미기 · 디자인 시스템 · 분위기 · 일정) → 전 · 후 → 내 프로젝트 만들기
 * 디자인은 초안이에요. 색 · 크기는 ui.ts · design.md 값만 써요.
 */
import { useLayoutEffect, useState, type ReactNode } from "react";
import { BTN_MAIN, BTN_TEXT, chipBig } from "./ui";
import { ToolArrow } from "./ToolSelect";
import AfterCard from "./LandingAfter";
import { CutDemo, DemoHead, EditDemo, MoodDemo, ScheduleDemo, SourceDemo, StageDemo, SystemDemo, TidyDemo, TRY } from "./LandingDemos";
import { CardsDemo, RowsDemo } from "./LandingFilm";
import { FindTabs } from "./LandingFind";
import PencilArrow from "./PencilArrow";
import LandingGain from "./LandingGain";

/** 대문에서 눌러 보는 예시 검색어 — 기본 예시 3개에서 결과가 나오는 말만 */
export const DEMO_WORDS = ["오렌지", "로고", "견적서", "크라프트", "포스터"] as const;

/** 설명은 예시가 있든 없든 같아요: 예시를 열기 전(검색창 없음)과 뒤에 글이 달라지지 않게 (D394) */
export function LandingHero() {
  // 대문이 보이는 동안만 표시해요: 스크롤바를 숨겨요 (globals.css). 다른 화면으로 가도 대문이 숨은 채 남아서 :has로는 못 가려요 (D386)
  useLayoutEffect(() => {
    document.documentElement.dataset.landing = "";
    return () => {
      delete document.documentElement.dataset.landing;
    };
  }, []);
  return (
    <section data-clarity-unmask="true" className="flex w-full flex-col items-center gap-3 pt-2 text-center sm:pt-6">
      <h2 className="text-display tracking-tight text-primary">
        그 자료, <span className="bg-[linear-gradient(transparent_62%,var(--color-yellow-500)_62%)] px-0.5">한마디면</span> 찾아요.
      </h2>
      <p className="text-body text-tertiary sm:text-lg">
        흩어진 자료를 모으고, <span className="inline-block">시안부터 일정까지 한곳에서.</span>
      </p>
    </section>
  );
}

/** 검색창 아래 예시 말 칩: 누르면 바로 그 말로 찾아요 */
export function LandingWords({ now, onPick }: { now: string; onPick: (w: string) => void }) {
  return (
    <div className="-mt-2 flex flex-wrap items-center justify-center gap-2 max-[399px]:gap-x-1.5" role="group" aria-labelledby="landing-words">
      {/* 왜 있는 낱말인지 짐작하지 않게 이름을 붙여요 (2026-12-27 사용자) */}
      <span id="landing-words" className="mr-1 text-sm font-semibold text-secondary max-sm:mr-0 max-sm:w-full max-sm:text-center">추천 검색어</span>
      {DEMO_WORDS.map((w) => {
        const on = now.trim() === w;
        return (
          <button
            key={w}
            type="button"
            aria-pressed={on}
            onMouseDown={(e) => e.preventDefault()} // 마우스로 누르면 초점 선이 안 남게 (키보드로 오면 얇게 보여요)
            onClick={() => onPick(w)}
            className={`${chipBig(on)} max-[399px]:!px-2.5`}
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
      <button type="button" onClick={onAll} className={`${BTN_TEXT} font-semibold text-link`}>
        ‘{word}’ 결과 {total}개 모두 보기 ›
      </button>
    </div>
  );
}

const BEFORE: [string, string][] = [
  ["최종_진짜최종(2).png", "다운로드"],
  ["로고 수정본 보내드려요!", "카톡"],
  ["스크린샷 2026-12-03.png", "바탕화면"],
  ["RE: RE: 라벨 견적서 첨부", "메일"],
  ["시안3_수정_v4.jpg", "드라이브"],
  ["그 오렌지색 컵 사진 뭐였죠?", "카톡"],
];


/** 앞 칸과 바탕색이 같은 칸: 색 바탕 안쪽 여백만큼 더 띄워서, 앞 내용 → 제목이 어디서나 같아요 (폰 128 · 넓은 화면 192, D353) */
const SAME_BG = "mt-16 sm:mt-24";

/** 대문 아래쪽 (체험형). 순서는 사용자가 정했어요 (2026-12-27): 전과 후 → 01 찾기 · 필터 → 02 줄 보기 · 묶음 보기 → 03 자동 정리 → 04 시안 기록 → 05 일정 → 06 보드 꾸미기 → 07 디자인 시스템 → 08 분위기 바꾸기 (2026-12-30 D388: 로그인 없이 쓰는 것 먼저) → 예시 프로젝트 → 시작
 *  사용자: "직접 체험되는 부분이 좋았어" · "우리 특장점을 보여 줄 수 있는 한 최대한". 체험은 LandingDemos.tsx */
export function LandingMore({ samples }: { samples?: ReactNode }) {
  return (
    // 깔끔하게 (2026-12-25 사용자 참고 대문): 칸 사이 = 색 바탕 안쪽 여백 (폰 64 · PC 96, 2026-12-27 사용자: "여백이 달라") · 01 · 03 · 05 · 07은 연한 바탕을 화면 끝까지 (번갈아 리듬)
    <div data-clarity-unmask="true" className="landing-wide flex w-full max-w-[1180px] flex-col gap-16 pt-12 text-left sm:gap-24 sm:pt-20">
      <section className="flex flex-col gap-6">
        <h2 className="text-center text-[28px] font-bold tracking-[-0.05em] text-primary sm:text-[40px]">리픽 쓰기 전과 후</h2>
        {/* 양쪽을 배지 → 한 문장 → 내용으로 맞추고, 화살표가 두 칸에 살짝 걸쳐서 이어요 (2026-12-27 사용자) */}
        <div className="grid grid-cols-[minmax(0,1fr)] pt-2 md:grid-cols-[minmax(0,5fr)_24px_minmax(0,6fr)] xl:grid-cols-[minmax(0,3fr)_40px_minmax(0,7fr)]">
          <div className="flex flex-col rounded-3xl bg-muted px-5 py-5 sm:px-8 sm:py-8 md:px-5 xl:self-start xl:max-[100rem]:min-h-[410px] xl:pt-10 min-[90rem]:px-10">
            <span className="self-start rounded-full bg-surface px-3 py-1 text-sm font-semibold text-secondary">전 · 자료가 여기저기</span>
            <p className="mt-3 break-keep text-h3 font-bold text-primary">“어디 있더라?” <span className="inline-block">찾는 데만 10분</span></p>
            <ul className="mt-3 flex flex-1 flex-col xl:flex-none">
              {/* 옆으로 놓일 땐 위치를 앞에: 오른쪽 끝을 비워서 화살표가 글자에 안 닿게 */}
              {BEFORE.map(([name, where]) => (
                <li key={name} className="flex flex-1 items-center justify-between gap-3 border-b border-subtle py-2.5 text-body text-secondary last:border-0 xl:flex-none xl:py-2 md:flex-row-reverse md:justify-end md:text-sm">
                  <span className="min-w-0 max-w-full truncate">{name}</span>
                  <span className="shrink-0 text-tertiary md:w-14">{where}</span>
                </li>
              ))}
            </ul>
          </div>
          <PencilArrow to="right" className="relative z-10 hidden w-[100px] rotate-45 self-center justify-self-center md:block xl:mt-[250px] xl:w-[110px] xl:self-start xl:translate-x-px xl:translate-y-[3px] min-[90rem]:mt-[270px] min-[90rem]:w-[130px] min-[90rem]:translate-x-[7px] min-[90rem]:translate-y-[10px]" />
          <PencilArrow to="down" className="relative z-10 mx-auto -my-[18px] block w-[108px] md:hidden" />
          {/* 후만 강조: 옅은 파랑 바탕 + 짙은 파랑 배지 + 흰 카드 (2026-12-27 사용자) */}
          <div className="flex flex-col rounded-3xl bg-blue-75 px-5 py-5 sm:px-8 sm:py-8 md:px-5 xl:px-10 xl:py-10">
            <span className="self-start rounded-full bg-blue-800 px-3 py-1 text-sm font-semibold text-on-action">후 · 프로젝트 하나에</span>
            <p className="mb-5 mt-3 break-keep text-h3 font-bold text-primary">흩어진 자료 27개가 종류별로 한눈에</p>
            <AfterCard />
          </div>
        </div>
      </section>
      <section className="flex flex-col items-center gap-10 bg-info py-16 full-bleed-info sm:py-24">
        <DemoHead center n="01" tag="찾기" title={<>기억나는 대로<br />검색하면 찾아요</>} text="인터넷이 아니라, 내가 담은 자료 안에서 찾아요." />
        <div className="flex w-full flex-col items-center gap-6 sm:gap-10">
          <FindTabs />
        </div>
      </section>
      <section className="flex flex-col items-center gap-10">
        <DemoHead center n="02" tag="줄 보기 · 묶음 보기" title={<>같은 프로젝트를<br />두 가지 모양으로</>} text="필름통이나 카드를 눌러 열어 보세요." />
        <div className="flex w-full flex-col items-center gap-6 sm:gap-10">
          <RowsDemo />
          <CardsDemo />
        </div>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- 따라 하기는 새로 열 때 시작돼요 (Remote.tsx) */}
        <a href="/?tour=sort-card&from=landing" className={TRY}>표지 바꾸기 따라 해 보기 ›</a>
      </section>
      <section className="flex flex-col items-center gap-10 bg-info py-16 full-bleed-info sm:py-24">
        <DemoHead center n="03" tag="자동 정리" title={<>정리는 리픽에게,<br />나는 작업에 집중</>} text="같은 자료 6장을 여덟 가지 모양으로 펼쳐 보세요." />
        <TidyDemo />
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- 따라 하기는 새로 열 때 시작돼요 (Remote.tsx) */}
        <a href="/?tour=board-tidy&from=landing" className={TRY}>내 보드에서 해 보기 ›</a>
      </section>
      <section className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center lg:gap-14">
        <div className="flex flex-col gap-4">
          <DemoHead n="04" tag="시안 기록" title={<>무엇이 언제 왜<br />바뀌었는지 남아요</>} text="레퍼런스에서 최종본까지, 시안마다 메모와 바뀐 점이 붙어요." />
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- 따라 하기는 새로 열 때 시작돼요 (Remote.tsx) */}
          <a href="/?tour=stage-kind&from=landing" className={`${TRY} self-center lg:self-start`}>따라 해 보기 ›</a>
        </div>
        <StageDemo />
        {/* 🔗 원본 링크 (D405, 2027-01-02 사용자: "흐름이 끊기지 않는 선에서 배치"): '무엇이 남는지' 이야기에 이어서. 위 칸과 엇갈리게 글이 오른쪽 */}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 pt-6 lg:col-span-2 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-center lg:gap-14 lg:pt-10">
          <div className="flex flex-col items-center gap-3 text-center lg:order-2 lg:items-start lg:text-left">
            <h3 className="break-keep text-[24px] font-bold leading-[1.25] tracking-[-0.05em] text-primary sm:text-[30px]">어디서 봤는지도<br />함께 남아요</h3>
            <p className="break-keep text-[16px] leading-[1.8] tracking-[-0.02em] text-secondary"><span className="inline-block">사진에 원본 링크를 달면 그 페이지로 바로 돌아가요.</span> <span className="inline-block">‘핀터레스트’처럼 사이트 이름으로도 찾아요.</span></p>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- 따라 하기는 새로 열 때 시작돼요 (Remote.tsx) */}
            <a href="/?tour=sort-source&from=landing" className={`${TRY} mt-1`}>따라 해 보기 ›</a>
          </div>
          <SourceDemo />
        </div>
      </section>
      <section className="flex flex-col gap-10 bg-info py-16 full-bleed-info sm:py-24">
        <DemoHead center n="05" tag="일정" title={<>일정과 자료가<br />한곳에</>} text="작업마다 언제까지인지, 그때 무엇을 모았는지 함께 봐요." />
        <ScheduleDemo />
      </section>
      <section className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-center lg:gap-14">
        <div className="order-2 lg:order-1">
          <EditDemo />
        </div>
        <div className="order-1 flex flex-col gap-4 lg:order-2">
          <DemoHead n="06" tag="보드 꾸미기" member="일부 로그인 후 사용" title={<>자르고 고쳐도<br />원본은 그대로</>} text="보정 · 자르기 · 효과를 바로 보며 바꿔요. 언제든 원래 사진으로 돌아가요." />
        </div>
        {/* 배경 지우기 (D370, 2026-12-29 사용자: "5번 밑에 배경 지우기도"). 위 칸과 엇갈리게 글이 왼쪽 */}
        <div className="order-3 grid grid-cols-[minmax(0,1fr)] gap-10 pt-6 lg:col-span-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center lg:gap-14 lg:pt-10">
          <div className="flex flex-col items-center gap-3 text-center lg:items-start lg:text-left">
            <h3 className="break-keep text-[24px] font-bold leading-[1.25] tracking-[-0.05em] text-primary sm:text-[30px]">배경은 지우고<br />물건만 쏙</h3>
            <p className="break-keep text-[16px] leading-[1.8] tracking-[-0.02em] text-secondary"><span className="inline-block">그림자도 남길 수 있고, 투명한 PNG로 내보내요.</span> <span className="inline-block">사진은 내 기기 안에서만 지워요.</span></p>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- 따라 하기는 새로 열 때 시작돼요 (Remote.tsx) */}
            <a href="/?tour=board-cutout&from=landing" className={`${TRY} mt-1`}>따라 해 보기 ›</a>
          </div>
          <CutDemo />
        </div>
      </section>
      <section className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center lg:gap-14 bg-info py-16 full-bleed-info sm:py-24">
        <DemoHead n="07" tag="디자인 시스템" member="로그인 후 사용" title={<>흩어진 영감이<br />한 장의 가이드로</>} text="모은 사진에서 색 · 글꼴 · 규칙을 뽑아 정리해요." />
        <SystemDemo />
      </section>
      <section className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-center lg:gap-14">
        <div className="order-2 lg:order-1">
          <MoodDemo />
        </div>
        <div className="order-1 lg:order-2">
          <DemoHead n="08" tag="분위기 바꾸기" member="로그인 후 사용" title={<>색 하나로<br />달라지는 분위기</>} text="스포이드로 색을 고르면, 그 색이 쓰인 곳만 바꿔 분위기를 미리 볼 수 있어요." />
        </div>
      </section>
      {/* 🎁 예시 프로젝트: 쓰는 방법을 모두 본 뒤에 둘러보게 */}
      {samples && <div className={`flex w-full flex-col items-center text-center ${SAME_BG}`}>{samples}</div>}
      <LandingGain className={SAME_BG} />
      {/* 끝 · 시작 버튼 (사용성 평가 U-07) · 내 자료가 없을 때 [전체 자료]도 여기로 (U-11) */}
      <section data-start className={`flex scroll-mt-6 flex-col items-center gap-4 text-center ${SAME_BG}`}>
        <h2 className="text-[24px] font-bold tracking-tight text-primary sm:text-[30px]">내 프로젝트 담기 시작</h2>
        <p className="text-body text-secondary">아직 담은 내 자료가 없어요. 프로젝트를 만들면 여기 모여요.</p>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- ?new=1 → 새 프로젝트 창 (AppNav) */}
        <a href="/?new=1" className={`${BTN_MAIN} px-6`}>＋ 새 프로젝트</a>
      </section>
    </div>
  );
}

/** 만들어 본 사람의 대문: 소개(전과 후 · 이렇게 써요)는 접어 둬요 (2026-12-24 흐름도 개선 4) */
export function LandingFold() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex w-full flex-col items-center">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`${BTN_TEXT} gap-1 text-sm text-secondary`}>
        리픽 소개 {open ? "접기" : "보기"} <ToolArrow up={open} />
      </button>
      {open && <LandingMore />}
    </div>
  );
}
