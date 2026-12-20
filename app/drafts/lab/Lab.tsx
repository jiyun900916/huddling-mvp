"use client";

// 🧪 실험실 견본 (상태 색 함수가 화면 쪽 코드라 여기서 그려요)
import Icon from "@/components/Icon";
import { StateIcon, statePill, stateName } from "@/components/WorkState";

// 지금까지 고른 값 (submit/design-answers.txt · 바꾸면 여기와 design.md를 같이)
const PICKED = [
  ["1 여백", "보통 — 카드 안쪽 16 · 칸 사이 8 · 묶음 사이 24"],
  ["2 묶는 방법", "테두리(선) — 흰 바탕 + 1px 선"],
  ["3 모서리", "약간 둥글게 — 버튼·사진 칸 8 · 카드 12 · 창 16 · 칩 알약"],
  ["4 글자 크기", "중간 — 화면 제목 20 · 묶음 제목 16 · 본문 14 · 보조 13"],
  ["5 숫자", "줄 안의 숫자는 단위와 같은 크기 · 요약 칸만 숫자 크게(20 굵게)"],
  ["6 주색", "핵심 버튼 + 선택된 것(칩·탭·칸) · 완료는 상태 색"],
  ["7 보조 버튼", "혼자면 테두리 · 핵심 버튼 옆([취소])은 글자만"],
  ["8 진행 표시", "색 알약 + 아이콘 + 글자"],
  ["9 결과 알림", "아래 토스트 · [되돌리기]도 여기"],
];

const card = "rounded-xl border border-neutral-200 bg-white p-4"; // 묶는 방법 · 모서리 · 여백

const PHOTOS = ["#d9cbb8", "#a8d8c5", "#f4b98f", "#c9b8ef", "#b8c9e8", "#f4a68f"];

/** 키스크린 3 · 프로젝트 화면 — 고른 값 1 ~ 9로 그려 봐요 */
function ProjectScreen() {
  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-neutral-200 bg-white p-4">
      <header className="flex items-center gap-2 max-sm:flex-wrap max-sm:gap-y-1.5">
        <span className="flex h-6 items-center px-1 text-neutral-600"><Icon name="prev" /></span>
        <span className="h-4 w-4 shrink-0 rounded-[4px] bg-[#9bb3dd]" />
        <h3 className="min-w-0 truncate text-base font-semibold leading-6 max-sm:flex-1">모루 커피 리뉴얼</h3>
        <div className="flex h-6 shrink-0 items-center gap-2 sm:ml-2 sm:flex-1 max-sm:order-last max-sm:basis-full max-sm:pl-[54px]">
          <span className="rounded border border-neutral-300 px-1.5 py-px text-[11px] font-medium leading-4 text-neutral-600">예시</span>
          <span className="text-[13px] text-neutral-500">자료 27개</span>
          <span className={`inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-medium sm:ml-auto ${statePill("fixing")}`}>
            <StateIcon state="fixing" size={12} /> {stateName("fixing")}
          </span>
        </div>
        <span className="mx-2 h-4 w-px bg-[#E5E8EB] max-sm:hidden" />
        <span className="flex h-9 w-9 items-center justify-center text-[18px] text-neutral-700"><Icon name="down" /></span>
        <span className="-ml-2 flex h-9 w-9 items-center justify-center text-[18px] text-neutral-700"><Icon name="info" /></span>
      </header>
      <div className="flex border-b border-neutral-200 text-sm">
        {["자료", "보드", "일정"].map((t, i) => (
          <span key={t} className={`flex-1 py-2.5 text-center ${i === 0 ? "border-b-2 border-ink font-semibold" : "text-neutral-500"}`}>{t}</span>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {["전체 27", "레퍼런스 12", "시안 9", "최종본 6"].map((t, i) => (
          <span key={t} className={`inline-flex h-8 items-center rounded-full px-3 text-sm ${i === 3 ? "bg-ink text-white" : "border border-neutral-200 text-neutral-700"}`}>{t}</span>
        ))}
      </div>
      <section className="flex flex-col gap-3">
        <h4 className="text-base font-semibold">최종본 6</h4>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {PHOTOS.map((c) => (
            <span key={c} className="aspect-square rounded-lg border border-neutral-200" style={{ background: c }} />
          ))}
        </div>
      </section>
      <div className="flex justify-end gap-2">
        <button type="button" className="h-10 rounded-lg border border-neutral-200 bg-white px-4 text-sm text-neutral-700 hover:bg-neutral-50">＋ 추가하기</button>
      </div>
      <div className="mx-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-neutral-900 px-4 py-3 text-sm text-white">
        <span className="flex-1">사진 1장을 삭제했어요</span>
        <button type="button" className="font-semibold text-amber-300">되돌리기</button>
      </div>
    </div>
  );
}

export default function Lab() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">키스크린 · 프로젝트 화면 (1 ~ 9 모두)</h2>
        <ProjectScreen />
      </section>
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">디자인 실험실</h1>
        <p className="text-sm text-neutral-500">고른 값으로 그린 견본이에요. 실제 화면은 이 값으로 맞춰 고쳐요.</p>
      </header>

      <section className={card}>
        <h2 className="mb-3 text-sm font-semibold text-neutral-700">지금까지 고른 값</h2>
        <dl className="grid grid-cols-[6rem_1fr] gap-x-4 gap-y-2 text-sm">
          {PICKED.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-neutral-500">{k}</dt>
              <dd className="text-neutral-900">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">글자 크기 (4)</h2>
        <div className={`${card} flex flex-col gap-2`}>
          <p className="text-xl font-semibold">화면 제목 20 · 모루 커피 리뉴얼</p>
          <p className="text-base font-semibold">묶음 제목 16 · 최종본</p>
          <p className="text-sm">본문 14 · 컵과 파우치 시안을 정리했어요.</p>
          <p className="text-[13px] text-neutral-500">보조 13 · 자료 27개 · 12.05 – 01.01</p>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">숫자 (5)</h2>
        <p className="text-[13px] text-neutral-500">(가) 줄 안의 숫자 — 단위와 같은 크기</p>
        <p className="text-sm">자료 27개 · ‘로고’ 15개 · 이미지 12</p>
        <p className="text-[13px] text-neutral-500">(나) 숫자가 내용인 요약 칸 — 작은 이름 위, 큰 숫자 아래, 주색 안 씀</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {([["이미지", "12", "개"], ["문서", "5", "개"], ["링크", "10", "개"], ["저장 공간", "38", "MB"]] as const).map(([k, n, u]) => (
            <div key={k} className={card}>
              <p className="text-[13px] text-neutral-500">{k}</p>
              <p className="mt-1 text-xl font-semibold text-neutral-900">
                {n}
                <span className="ml-0.5 text-[13px] font-normal text-neutral-500">{u}</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">주색 — 선택된 것 (6)</h2>
        <div className="flex flex-wrap items-center gap-1.5">
          {["모두 6", "자료 3", "보드 2", "일정 1"].map((t, i) => (
            <span key={t} className={`inline-flex h-8 items-center rounded-full px-3 text-sm ${i === 0 ? "bg-ink text-white" : "border border-neutral-200 text-neutral-700"}`}>{t}</span>
          ))}
        </div>
        <div className="flex border-b border-neutral-200 text-sm">
          {["자료", "보드", "일정"].map((t, i) => (
            <span key={t} className={`flex-1 py-2 text-center ${i === 0 ? "border-b-2 border-ink font-semibold" : "text-neutral-500"}`}>{t}</span>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-neutral-700">버튼</h2>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="h-10 rounded-lg bg-ink px-4 text-sm font-semibold text-white hover:bg-ink-soft">＋ 새 프로젝트</button>
          <button type="button" className="h-10 rounded-lg border border-neutral-200 bg-white px-4 text-sm text-neutral-700 hover:bg-neutral-50">추가하기</button>
          <span className="ml-2 text-[13px] text-neutral-400">창 아래 →</span>
          <button type="button" className="h-10 rounded-lg px-3 text-sm text-neutral-600 hover:bg-neutral-100">취소</button>
          <button type="button" className="h-10 rounded-lg bg-ink px-4 text-sm font-semibold text-white hover:bg-ink-soft">만들기</button>
          <button type="button" disabled className="h-10 rounded-lg bg-neutral-100 px-4 text-sm text-neutral-400">비활성</button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-neutral-700">카드 (프로젝트 · 결과)</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className={card}>
            <div className="mb-3 grid grid-cols-3 gap-2">
              {["#d9cbb8", "#a8d8c5", "#f4b98f"].map((c) => (
                <span key={c} className="aspect-square rounded-lg" style={{ background: c }} />
              ))}
            </div>
            <p className="font-semibold">모루 커피 리뉴얼</p>
            <p className="mt-1 text-[13px] text-neutral-500">자료 27개 · 12.05 – 01.01</p>
          </div>
          <div className={`${card} flex items-start gap-3`}>
            <span className="text-lg text-neutral-500"><Icon name="board" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm">로고 B안 채택 — 해 폭 줄이기</span>
              <span className="mt-1 block text-xs text-neutral-500">모루 커피 리뉴얼 · 포스트잇</span>
            </span>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-neutral-700">목록 한 줄 (일정 할 일)</h2>
        <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-white">
          {([["로고 시안 3안 정리", "done", "12.17"], ["라벨 실물 확인", "doing", "12.20"], ["인쇄 교정", "todo", "01.01"]] as const).map(([t, s, d]) => (
            <li key={t} className="flex items-center gap-3 px-4 py-3 text-sm">
              <span className="w-12 shrink-0 text-neutral-500">{d}</span>
              <span className="min-w-0 flex-1 truncate">{t}</span>
              <span className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium ${statePill(s)}`}>
                <StateIcon state={s} size={12} /> {stateName(s)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-neutral-700">배지</h2>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded border border-neutral-300 px-1.5 py-px text-[11px] font-medium text-neutral-600">예시</span>
          {(["todo", "doing", "fixing", "review", "done"] as const).map((s) => (
            <span key={s} className={`inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-medium ${statePill(s)}`}>
              <StateIcon state={s} size={12} /> {stateName(s)}
            </span>
          ))}
          <span className="inline-flex h-6 items-center rounded-full bg-ink px-2.5 text-xs font-medium text-white">고른 칩</span>
          <span className="inline-flex h-6 items-center rounded-full border border-neutral-200 px-2.5 text-xs text-neutral-700">안 고른 칩</span>
        </div>
      </section>
    </main>
  );
}
