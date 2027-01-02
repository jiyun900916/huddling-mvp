/**
 * 👀 대문 예시의 미리보기 (2026-12-29 사용자: "문서랑 보드 일정 아이콘으로만 나와")
 * 찾은 것이 사진이 아니어도 무엇이 나왔는지 보이게: 문서는 안의 글, 일정은 할 일, 보드는 색 칸.
 * 내용은 모두 모루 커피 예시에 실제로 든 것 (sampleProjects.ts · public/samples/moru). look-d2.webp = 리픽이 그 PDF로 만든 첫 쪽 그림
 */
import Lit from "./Lit";
import { StateIcon } from "./WorkState";
import type { WorkState } from "@/lib/types";

export type Peek = { pdf: string } | { slide: string } | { sheet: string } | { todo: string } | { board: string };

const TODO: [string, WorkState, string][] = [
  ["로고 A · B안 운영팀에 보내기", "done", "7일 전"],
  ["크라프트 파우치를 밤색으로 바꿔 보기", "done", "3일 전"],
  ["시안 회의 — B안 해 + 세리프 채택", "done", "2일 전"],
  ["오렌지 해 폭 120으로 줄인 수정본 공유", "done", "어제"],
  ["파우치 밤색 배색 확정", "fixing", "오늘"],
  ["운영팀 메뉴판 검토 의견 받기", "reply", "3일 뒤"],
  ["쿠폰 · 재오픈 포스터 · 영업 안내 시안 보내기", "todo", "5일 뒤"],
  ["인쇄 교정 — 출력 색상 · 재단 여백 확인", "todo", "12일 뒤"],
];
const QUOTE_TODO: typeof TODO = [["견적서 확인하고 일정 맞추기", "done", "14일 전"], ["매장 사진 · 소재 정리해서 공유", "done", "12일 전"]];
const SHEET = [["항목", "검토일", "상태"], ["로고 개발", "12.09", "완료"], ["라벨 2종", "12.17", "수정 중"], ["매장 홍보물", "12.21", "시안 작성"], ["인쇄 교정", "12.28", "예정"]];
const SWATCH = [["#19382C", "딥그린 · 로고 · 컵"], ["#4D2C21", "밤색 · 원두 파우치"], ["#E56926", "오렌지 · 해 심볼"], ["#FAF1DD", "크림 · 글자 · 라벨"]]; // 예시 프로젝트의 색 (토큰이 아니라 자료)
const MARK_AT: Record<string, string> = { 접착선: "left-[30.2%] top-[52.6%] w-[6.6%] h-[2.4%]" }; // 그림 속 그 말의 자리

/** 글씨는 칸 너비를 따라 커지고 작아져요. 아주 작은 칸(폰 68px)에서는 덜 중요한 것을 빼요. 옆에 같은 글이 있어서 화면 읽기에는 넣지 않아요 */
export default function LandingPeek({ of, lit = "", className = "" }: { of: Peek; lit?: string; className?: string }) {
  return (
    <span aria-hidden className={`@container relative block overflow-hidden bg-page ${className}`}>
      <span className="absolute inset-0 block break-keep text-left text-[max(7px,5.4cqw)] leading-[1.5] text-primary">{inside(of, lit)}</span>
    </span>
  );
}

function inside(of: Peek, lit: string) {
  if ("pdf" in of) {
    const at = MARK_AT[of.pdf];
    return (
      <span className={`absolute inset-x-0 block aspect-[600/840] ${at ? "top-1/2 -translate-y-[54%]" : "top-0"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 예시 문서의 첫 쪽 */}
        <img src="/samples/moru/look-d2.webp" alt="" loading="lazy" draggable={false} className="size-full" />
        {at && <span className={`absolute rounded-sm bg-yellow-100 mix-blend-multiply ${at}`} />}
      </span>
    );
  }
  if ("slide" in of)
    return (
      <span className="absolute inset-[7%] flex flex-col justify-center gap-[3cqw] rounded-md bg-white px-[7cqw] shadow-sm">
        <b className="text-[1.35em] font-semibold leading-tight @max-[90px]:hidden">두 가지 원두</b>
        <span className="text-secondary"><Lit text={of.slide} query={lit} /></span>
      </span>
    );
  if ("sheet" in of)
    return (
      <span className="absolute inset-[7%] block overflow-hidden rounded-md bg-white shadow-sm">
        {SHEET.map((row, i) => (
          <span key={row[0]} className={`grid h-1/5 grid-cols-[1.3fr_1fr_1.2fr] items-center @max-[90px]:grid-cols-[1.1fr_1fr] border-subtle px-[3cqw] ${i ? "border-t" : "bg-page font-semibold"}`}>
            {row.map((c, j) => <span key={c} className={`truncate ${j === 1 ? "@max-[90px]:hidden" : ""}`}>{c}</span>)}
          </span>
        ))}
      </span>
    );
  if ("todo" in of) {
    const all = TODO.some(([t]) => t === of.todo) ? TODO : QUOTE_TODO;
    const i = Math.max(0, all.findIndex(([t]) => t === of.todo));
    const near = [all[i], all[i + 1] ?? all[i - 1]];
    return (
      <span className="absolute inset-[7%] flex flex-col justify-center gap-[3cqw]">
        {near.map(([text, state, day], k) => (
          <span key={text} className={`flex items-start gap-[2.5cqw] rounded-md bg-white p-[3.5cqw] shadow-sm ${k ? "text-tertiary @max-[90px]:hidden" : ""}`}>
            <span className={`mt-[0.1em] shrink-0 @max-[90px]:hidden text-[1.2em] ${k ? "opacity-50" : ""}`}><StateIcon state={state} /></span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 @max-[90px]:line-clamp-3"><Lit text={text} query={k ? "" : lit} /></span>
              <span className={`block ${k ? "" : "text-secondary"}`}>{day}</span>
            </span>
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className="absolute inset-[7%] grid grid-cols-2 content-center gap-[4cqw]">
      {SWATCH.map(([color, name]) => (
        <span key={color} className="min-w-0">
          <span className="block h-[17cqw] rounded-md @max-[90px]:h-[36cqw] @max-[90px]:rounded ring-1 ring-inset ring-black/5" style={{ background: color }} />
          <span className="mt-[1cqw] block truncate @max-[90px]:hidden"><Lit text={name} query={name === of.board ? lit : ""} /></span>
        </span>
      ))}
    </span>
  );
}
