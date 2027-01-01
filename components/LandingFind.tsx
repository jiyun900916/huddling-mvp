"use client";
/**
 * 🔎 대문 01 찾기 체험 (2026-12-27 사용자: "검색에서 우리가 반영하는 모든 것을 사용자가 알기 쉽게 대문에서 풀어 줘")
 * 검색 방법 8가지를 하나씩: 친 말 → 리픽이 알아들은 말 → 찾은 것.
 * 예시는 모두 모루 커피 예시에서 실제로 찾아지는 것만 (tests/browser/landing-find.mjs가 실제 검색과 견줘요. 바꾸면 거기서 걸려요)
 */
import { useEffect, useState } from "react";
import PencilMark from "./PencilMark";
import Icon from "./Icon";
import LandingPeek, { type Peek } from "./LandingPeek";
import { useAutoPlay } from "./LandingDemos";
import { FilterDemo } from "./LandingFilter";
import Lit from "./Lit";
import { chipBig } from "./ui";

type Found = { f?: string; peek?: Peek; text: string };
type Way = { name: string; typed: string; as?: string; lit: string; text: string; found: Found[] };
export const WAYS: Way[] = [
  { name: "초성", typed: "ㅇㄹㅈ", as: "오렌지", lit: "오렌지", text: "첫소리만 쳐도 돼요.", found: [{ f: "05", text: "크라프트 + 딥그린 + 오렌지 조합" }, { f: "10", text: "로고 확정 — 딥그린 바탕 · 크림 글자 · 오렌지 해" }, { peek: { todo: "오렌지 해 폭 120으로 줄인 수정본 공유" }, text: "오렌지 해 폭 120으로 줄인 수정본 공유" }] },
  { name: "오타", typed: "롷고", as: "로고", lit: "로고", text: "비슷한 말로 고쳐 찾고, 맞는지 물어봐요.", found: [{ f: "08", text: "B안 해 + 세리프 로고. 운영팀 픽" }, { f: "04", text: "컵에도 같은 영문 로고 쓰기로" }, { peek: { board: "딥그린 · 로고 · 컵" }, text: "딥그린 · 로고 · 컵" }] },
  { name: "한/영 실수", typed: "vhtmxj", as: "포스터", lit: "포스터", text: "한/영 키를 안 바꾸고 쳐도 알아들어요.", found: [{ f: "18", text: "재오픈 포스터 — 2027.01.04 09:00" }, { peek: { todo: "쿠폰 · 재오픈 포스터 · 영업 안내 시안 보내기" }, text: "쿠폰 · 재오픈 포스터 · 영업 안내 시안 보내기" }] },
  { name: "영어", typed: "quote", as: "견적서", lit: "견적서 견적", text: "같은 뜻이면 영어로 쳐도 찾아요.", found: [{ peek: { sheet: "일정" }, text: "MORU_일정과견적.xlsx" }, { peek: { todo: "견적서 확인하고 일정 맞추기" }, text: "견적서 확인하고 일정 맞추기" }] },
  { name: "비슷한 말 · 색", typed: "주황", as: "오렌지, 주황색 사진", lit: "오렌지", text: "뜻이 비슷한 말과 사진에 쓰인 색까지 찾아요.", found: [{ f: "05", text: "크라프트 + 딥그린 + 오렌지 조합" }, { f: "12", text: "브랜드 4색 — 밤색은 파우치에만" }] },
  { name: "띄어쓰기", typed: "밤색파우치", as: "밤색 파우치", lit: "밤색 파우치", text: "붙여 치든 띄워 치든 같아요.", found: [{ f: "21", text: "밤색 파우치 + 블렌드 라벨" }, { f: "22", text: "밤색 파우치 + 디카페인 라벨" }] },
  { name: "문서 속 글자", typed: "아몬드", lit: "아몬드", text: "파일을 열지 않아도 안에 적힌 말을 찾아요.", found: [{ peek: { slide: "디카페인은 카카오와 아몬드가 떠오르는 맛입니다." }, text: "MORU_디자인제안.pptx · 카카오와 아몬드가 떠오르는" }] },
  { name: "바뀐 점", typed: "크라프트", lit: "크라프트", text: "메모와 바뀐 점, 받은 수정 요청도 찾아요.", found: [{ f: "20", text: "파우치 크라프트 → 밤색" }, { f: "05", text: "크라프트 + 딥그린 + 오렌지 조합" }, { peek: { todo: "크라프트 파우치를 밤색으로 바꿔 보기" }, text: "크라프트 파우치를 밤색으로 바꿔 보기" }] },
];

/** 🔎 무엇을 보고 찾는지 (2026-12-27 사용자: "내 자료 기반 · 자료에 쓰인 글씨 · 이미지 기반이라는 설명을 정리해서")
 *  예시 말은 실제로 찾아지는 것만 (landing-find.mjs가 견줘요). 사진 안에 적힌 글씨는 아직 못 읽어서 그대로 적어 둬요 */
export const PLACES: { name: string; text: string; word: string; found: string; f?: string; peek?: Peek }[] = [
  { name: "내가 적은 말", text: "메모 · 파일 이름 · 프로젝트 이름, 바뀐 점과 수정 요청까지 봐요.", word: "간판", found: "매장 외관 — 간판의 해 모양에서 출발", f: "01" },
  { name: "문서 속 글씨", text: "PDF · 한글 · 워드 · 엑셀 · PPT를 열지 않아도 안에 쓰인 글을 찾아요.", word: "접착선", found: "MORU_수정본검수표.pdf", peek: { pdf: "접착선" } },
  { name: "사진 속 모습", text: "메모가 없어도 사진에 보이는 물건과 많이 쓰인 색으로 찾아요.", word: "초록", found: "재오픈 포스터", f: "18" },
  { name: "보드와 일정", text: "보드에 쓴 글과 할 일도 자료와 함께 나와요.", word: "쿠폰", found: "쿠폰 · 재오픈 포스터 · 영업 안내 시안 보내기", peek: { todo: "쿠폰 · 재오픈 포스터 · 영업 안내 시안 보내기" } },
];

export function FindPlaces() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <h3 className="sr-only">자료 속까지 들여다봐요</h3>
      <ul className="grid gap-5 sm:grid-cols-2 sm:gap-x-4 sm:gap-y-8 lg:grid-cols-4">
        {PLACES.map((p) => (
          <li key={p.name} className="grid grid-cols-[96px_1fr] gap-x-4 break-keep sm:flex sm:flex-col">
            {p.f ? (
              // eslint-disable-next-line @next/next/no-img-element -- 예시 사진
              <img src={`/samples/moru/${p.f}.webp`} alt="" loading="lazy" draggable={false} className="aspect-square w-full rounded-xl object-cover sm:aspect-[4/3]" />
            ) : (
              <LandingPeek of={p.peek!} lit={p.word} className="aspect-square w-full rounded-xl ring-1 ring-inset ring-subtle sm:aspect-[4/3]" />
            )}
            <div className="min-w-0 sm:mt-4">
              <h4 className="pl-2.5 text-body font-bold text-primary"><PencilMark>{p.name}</PencilMark></h4>
              <p className="mt-2 text-sm leading-relaxed text-secondary">{p.text}</p>
              <p className="mt-2 text-sm leading-relaxed text-secondary"><b className="font-semibold text-link">‘{p.word}’</b> → {p.found}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-1 break-keep border-t border-subtle pt-5 text-center text-sm leading-relaxed text-secondary">
        <p>사진과 문서는 <b className="font-semibold text-primary">이 브라우저 안에서만</b> 읽어요. 찾으려고 밖으로 보내지 않아요.</p>
        <p>사진 안에 적힌 글씨는 아직 못 읽어요. 메모를 남기면 찾아져요.</p>
      </div>
    </div>
  );
}

export function FindDemo() {
  const [at, setAt] = useState(0);
  const [n, setN] = useState(WAYS[0].typed.length); // 지금까지 친 글자 수
  const way = WAYS[at];
  const pick = (i: number, type = true) => {
    setAt(i);
    setN(type && !matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : WAYS[i].typed.length);
  };
  useEffect(() => {
    if (n >= way.typed.length) return;
    const t = setTimeout(() => setN(n + 1), n ? 110 : 250);
    return () => clearTimeout(t);
  }, [n, way]);
  const box = useAutoPlay<HTMLDivElement>(WAYS.map((_, i): [number, () => void] => [i ? 3000 : 200, () => pick(i)]));
  const done = n >= way.typed.length;
  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <h3 className="sr-only">어떻게 검색해도 찾아요</h3>
      <div ref={box} className="flex flex-col gap-5">
        <div role="group" aria-label="검색 방법" className="flex flex-wrap justify-center gap-2">
          {WAYS.map((w, i) => (
            <button key={w.name} type="button" aria-pressed={at === i} onClick={() => pick(i)} className={chipBig(at === i)}>{w.name}</button>
          ))}
        </div>
        <div className="mx-auto flex w-full max-w-[600px] flex-col items-center gap-3">
          <p className="flex h-14 w-full items-center gap-3 rounded-full px-5 text-lg text-primary ring-1 ring-inset ring-control">
            <span aria-hidden className="text-secondary"><Icon name="search" /></span>
            <span className="sr-only">{way.typed}</span>
            <span aria-hidden>{way.typed.slice(0, n)}<span className="find-caret" /></span>
          </p>
          {/* 줄 높이를 늘 같게: 알아들은 말이 없는 방법에서도 판이 안 흔들려요 */}
          <p className={`min-h-12 break-keep text-center text-body leading-relaxed text-secondary transition-opacity duration-300 sm:min-h-6 ${done ? "" : "opacity-0"}`}>
            {way.as && <><b className="font-semibold text-link">{way.as}</b>{way.name === "비슷한 말 · 색" ? "까지. " : "로 알아들었어요. "}</>}{way.text}
          </p>
        </div>
        <ul key={at} aria-label={`‘${way.typed}’로 찾은 것`} className={`grid min-h-[280px] content-start gap-2 sm:min-h-[236px] sm:grid-cols-3 sm:gap-4`}>
          {way.found.map((h, i) => (
            <li key={h.text} style={{ transitionDelay: done ? `${i * 90}ms` : undefined }} className={`${done ? "" : "translate-y-1.5 opacity-0"} transition-[opacity,translate] duration-700 motion-reduce:transition-none flex min-w-0 items-center gap-3 rounded-xl bg-page p-2 sm:flex-col sm:items-stretch sm:p-3`}>
              {h.f ? (
                // eslint-disable-next-line @next/next/no-img-element -- 예시 사진
                <img src={`/samples/moru/${h.f}.webp`} alt="" loading="lazy" draggable={false} className="aspect-square w-[68px] shrink-0 rounded-lg object-cover sm:aspect-[4/3] sm:w-full" />
              ) : (
                <LandingPeek of={h.peek!} lit={way.lit} className="aspect-square w-[68px] shrink-0 rounded-lg !bg-hover sm:aspect-[4/3] sm:w-full" />
              )}
              <span className="min-w-0 break-keep text-sm leading-relaxed text-primary sm:line-clamp-2 sm:min-h-[46px]"><Lit text={h.text} query={way.lit} /></span>
            </li>
          ))}
        </ul>
      </div>
      <p className="break-keep border-t border-subtle pt-5 text-center text-sm leading-relaxed text-secondary">
        한 번 치면 <b className="font-semibold text-primary">자료 · 보드 · 일정</b>을 함께 찾아요. 나만 쓰는 말은 검색어로 등록해 두면 돼요.
      </p>
    </div>
  );
}

/** 🔎 01 찾기: 큰 칸 셋을 탭 하나로 (2026-12-27 사용자: "너무 쭈르륵 길지 않아?" → 시안 3개로 나눈 것). 누른 것만 보여요 */
const TABS = [["검색되는 자료", FindPlaces], ["검색 방법", FindDemo], ["필터", FilterDemo]] as const;
export function FindTabs() {
  const [at, setAt] = useState(0);
  const Body = TABS[at][1];
  return (
    <div data-panel className="flex w-full max-w-[1000px] flex-col gap-6 rounded-3xl bg-surface p-4 sm:gap-8 sm:p-8">
      <div
        role="tablist"
        aria-label="찾기 설명"
        className="flex max-w-full flex-wrap justify-center gap-1 self-center rounded-xl bg-muted p-1"
        onKeyDown={(e) => {
          const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          if (!step) return;
          e.preventDefault();
          const to = (at + step + TABS.length) % TABS.length;
          setAt(to);
          e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[to].focus();
        }}
      >
        {TABS.map(([name], i) => (
          <button key={name} id={`find-tab-${i}`} type="button" role="tab" aria-selected={at === i} aria-controls="find-panel" tabIndex={at === i ? 0 : -1} onClick={() => setAt(i)} className={`min-h-11 rounded-lg whitespace-nowrap px-3 text-body outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus sm:px-7 ${at === i ? "bg-surface font-semibold text-selected shadow-sm" : "text-secondary hover:text-primary"}`}>{name}</button>
        ))}
      </div>
      <div id="find-panel" role="tabpanel" aria-labelledby={`find-tab-${at}`}><div key={at} className="soft-in"><Body /></div></div>
    </div>
  );
}
