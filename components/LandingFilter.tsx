"use client";
/**
 * 🔎 대문 01 필터 체험 (2026-12-27 사용자: "찾을 때 필터 활용을 어떻게 할 수 있는지도" · "상태에 관련된 것도, 필터가 다양했는데")
 * 앱에 있는 필터를 쓰는 곳에 따라 셋으로 나눠 직접 눌러 봐요. 이름은 앱과 같게 (바꾸면 여기도):
 * - 홈: 진행 상태(여러 개) · 자료 종류(하나) — StatusFilter · ShelfParts StageFilter
 * - 찾은 결과: 찾을 곳 · 전체 결과/자료/보드/일정 · 종류 · 정확히 일치만 — BigBox · HomeScreen
 * - 할 일: 진행 상황 · 빠르게 보기 — Todos (기간은 글로만)
 */
import { useState, type ReactNode } from "react";
import DocMark from "./DocMark";
import Icon from "./Icon";
import LandingPeek from "./LandingPeek";
import { useAutoPlay } from "./LandingDemos";
import { Cans, LAYER, Radios, type Can } from "./LandingFilm";
import { StateIcon, stateName } from "./WorkState";
import { ToolArrow } from "./ToolSelect";
import { BTN_TEXT_SM, FIELD, chip } from "./ui";
import type { WorkState } from "@/lib/types";

type Kind = "ref" | "confirm" | "final" | "doc";
const KINDS: [Kind, string][] = [["ref", "레퍼런스"], ["confirm", "시안"], ["final", "최종본"], ["doc", "문서"]];
// 내용은 모두 실제 예시 프로젝트 그대로 (sampleProjects.ts · 2026-12-27 사용자: "다 우리가 만든 예시 거 반영해야지")
const PROJECTS: { key: string; name: string; state: WorkState; items: [Kind, string][] }[] = [
  { key: "moru", name: "모루 커피 리뉴얼", state: "fixing", items: [["ref", "04"], ["ref", "01"], ["confirm", "08"], ["confirm", "13"], ["final", "10"], ["final", "12"], ["doc", "작업의뢰서.docx"]] },
  { key: "tide", name: "바닷빛 문화축제", state: "wrap", items: [["ref", "02"], ["ref", "01"], ["confirm", "06"], ["confirm", "07"], ["final", "14"], ["final", "15"], ["doc", "최종검수표.pdf"]] },
  { key: "bun", name: "소금빵 가게 오픈", state: "doing", items: [["ref", "02"], ["ref", "01"], ["ref", "04"], ["ref", "03"], ["confirm", "07"], ["confirm", "08"], ["doc", "준비노트.docx"]] },
  { key: "yeobaek", name: "여백 매거진", state: "done", items: [["ref", "03"], ["ref", "02"], ["confirm", "04"], ["confirm", "06"], ["final", "08"], ["final", "11"], ["doc", "열람용.pdf"]] },
];
const STATES: WorkState[] = ["doing", "fixing", "wrap", "done"];

/** '로고'로 찾은 것. exact = 이름이나 메모에 그 말이 그대로 있어요 */
type Hit = { area: "pick" | "board" | "plan"; key: string; f?: string; kind?: "image" | "doc"; stage?: "confirm" | "final"; text: string; exact: boolean };
const HITS: Hit[] = [
  { area: "pick", key: "moru", f: "10", kind: "image", stage: "final", text: "로고 확정", exact: true },
  { area: "pick", key: "moru", f: "08", kind: "image", stage: "confirm", text: "B안 해 + 세리프 로고", exact: true },
  { area: "pick", key: "moru", f: "04", kind: "image", text: "컵에도 같은 영문 로고", exact: true },
  { area: "pick", key: "moru", f: "07", kind: "image", stage: "confirm", text: "A안 글자만", exact: false },
  { area: "pick", key: "moru", f: "12", kind: "image", stage: "final", text: "브랜드 4색", exact: false },
  { area: "pick", key: "moru", kind: "doc", text: "MORU_수정본검수표.pdf", exact: true },
  { area: "board", key: "moru", text: "딥그린 · 로고 · 컵", exact: true },
  { area: "plan", key: "moru", text: "로고 A · B안 운영팀에 보내기", exact: true },
];
const AREAS = [["all", "전체 결과"], ["pick", "자료"], ["board", "보드"], ["plan", "일정"]] as const;
const FOUND = [["all", "전체 자료"], ["image", "이미지"], ["doc", "문서"], ["confirm", "시안"], ["final", "최종본"]] as const;

const TODOS: { text: string; state: WorkState; day: string; quick?: "today" }[] = [
  { text: "파우치 밤색 배색 확정", state: "fixing", day: "오늘", quick: "today" },
  { text: "블렌드 딥그린 · 디카페인 크림 라벨 맞추기", state: "todo", day: "오늘", quick: "today" },
  { text: "실물 봉투 접착선 · 300 g 표기 위치 확인", state: "todo", day: "내일" },
  { text: "운영팀 메뉴판 검토 의견 받기", state: "reply", day: "3일 뒤" },
  { text: "쿠폰 · 재오픈 포스터 · 영업 안내 시안 보내기", state: "todo", day: "5일 뒤" },
  { text: "시안 회의 — B안 해 + 세리프 채택", state: "done", day: "2일 전" },
];
const TODO_STATES: WorkState[] = ["todo", "fixing", "reply", "done"];
const QUICKS = [["today", "오늘 할 일"]] as const;

const WHERE_CANS: Can[] = [
  { name: "진행 상태", text: "시작 전부터 완료까지, 여러 상태를 함께 골라요.", where: "홈 → 상태" },
  { name: "자료 종류", text: "레퍼런스 · 시안 · 최종본 · 문서 중 하나만 남겨요. 프로젝트마다 따로 기억해요.", where: "홈의 프로젝트 필터, 프로젝트 화면 위" },
  { name: "찾을 곳", text: "모든 프로젝트에서, 또는 한 프로젝트 안에서만 찾아요.", where: "검색칸 왼쪽" },
  { name: "찾은 결과 나누기", text: "자료 · 보드 · 일정으로 나누고, 이미지 · 문서 · 링크 · 시안 · 최종본만 봐요.", where: "검색한 뒤 검색칸 아래" },
  { name: "정확히 일치만", text: "비슷한 말, 사진 속, 색상으로 넓혀 찾은 것은 빼요.", where: "찾은 종류 줄 오른쪽" },
  { name: "할 일", text: "진행 상황, 오늘 할 일, 기한 초과, 기한 없음, 수정 요청에서 온 일, 하루 · 주 · 달 · 년으로 골라요.", where: "일정 → 할 일" },
  { name: "자료 가져올 때", text: "최근순 · 오래된순 · 가나다순으로 놓고 종류로 골라요.", where: "필요한 자료 담기 창" },
];
const MODES = [
  { name: "홈에서", note: <>상태는 여러 개, 종류는 하나씩 골라요. <b className="font-semibold text-primary">둘을 함께 쓰면 더 좁혀져요.</b></> },
  { name: "찾은 결과에서", note: <>많이 나오면 <b className="font-semibold text-primary">종류를 고르고</b>, 그래도 많으면 [정확히 일치만]을 켜요.</> },
  { name: "할 일에서", note: <><b className="font-semibold text-primary">오늘 할 일만</b>, 또는 답을 기다리는 일만 골라 봐요.</> },
];

const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((v) => v !== x) : [...list, x]);
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center max-sm:not-first:mt-3 gap-x-1.5 gap-y-1.5 pointer-coarse:gap-y-2">
      <span aria-hidden className="w-20 shrink-0 text-sm text-secondary max-sm:w-full">{label}</span>
      {children}
    </div>
  );
}
function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className={chip(on)}>{children}</button>;
}
function State({ k }: { k: WorkState }) {
  return <span className="inline-flex items-center gap-1"><StateIcon state={k} bright /> {stateName(k)}</span>;
}
/** 지금 보이는 개수 + 고른 필터를 모두 끄고 [전체 보기] */
function Left({ text, on, onClear }: { text: string; on: boolean; onClear: () => void }) {
  return (
    <div className="flex min-h-11 items-center gap-2 text-sm text-secondary">
      <span role="status">{text}</span>
      {on && <button type="button" onClick={onClear} className={BTN_TEXT_SM}>전체 보기</button>}
    </div>
  );
}
const NONE = <p className="py-10 text-center text-sm text-tertiary">맞는 것이 없어요. [전체 보기]를 눌러 보세요.</p>;
function Thumb({ k, f, className }: { k: string; f: string; className: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- 예시 사진
  return <img src={`/samples/${k}/${f}.webp`} alt="" loading="lazy" draggable={false} className={`object-cover ${className}`} />;
}

export function FilterDemo() {
  const [mode, setMode] = useState(0);
  const [states, setStates] = useState<WorkState[]>([]);
  const [kind, setKind] = useState<Kind | null>(null);
  const [scope, setScope] = useState("all");
  const [area, setArea] = useState<(typeof AREAS)[number][0]>("all");
  const [found, setFound] = useState<(typeof FOUND)[number][0]>("all");
  const [strict, setStrict] = useState(false);
  const [only, setOnly] = useState<WorkState | null>(null);
  const [quick, setQuick] = useState<(typeof QUICKS)[number][0] | null>(null);
  const clear = () => {
    setStates([]); setKind(null); setScope("all"); setArea("all"); setFound("all"); setStrict(false); setOnly(null); setQuick(null);
  };
  // ▶ 상태 → 종류 → 찾은 결과 → 할 일. 직접 누르면 멈춰요
  const box = useAutoPlay<HTMLDivElement>([
    [0, () => { clear(); setMode(0); }],
    [1000, () => setStates(["fixing", "wrap"])],
    [1400, () => setKind("final")],
    [1700, () => setMode(1)],
    [900, () => setFound("image")],
    [1200, () => setStrict(true)],
    [1700, () => setMode(2)],
    [900, () => setQuick("today")],
  ]);

  const shelves = PROJECTS.filter((p) => !states.length || states.includes(p.state));
  const inScope = HITS.filter((h) => scope === "all" || h.key === scope);
  const isKind = (h: Hit, k: (typeof FOUND)[number][0]) => k === "all" || h.kind === k || h.stage === k;
  const picks = inScope.filter((h) => h.area === "pick" && isKind(h, found) && (!strict || h.exact));
  const more = inScope.filter((h) => h.area !== "pick" && (area === "all" ? found === "all" : area === h.area)); // 종류를 고르면 보드 · 일정은 숨어요 (앱과 같게)
  const hits = [...(area === "all" || area === "pick" ? picks : []), ...more];
  // 버튼 숫자 = 눌렀을 때 나오는 개수. 다른 줄에서 고른 것도 함께 세요 (2026-12-27 사용자: "3개 떠 있으면 목록 3개가 떠야 되는 거 아니야?")
  const count = (state: WorkState | null, q: typeof quick) => TODOS.filter((t) => (!state || t.state === state) && (!q || t.quick === q)).length;
  const todos = TODOS.filter((t) => (!only || t.state === only) && (!quick || t.quick === quick));
  const picked = [only && stateName(only), quick && QUICKS.find(([k]) => k === quick)?.[1]].filter(Boolean).join(" + ");

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div ref={box} className="flex flex-col gap-5 sm:gap-6">
        <h3 className="sr-only">자료도 할 일도, 많아지면 필터로</h3>
        <Radios label="필터를 쓰는 곳" name="landing-filter-mode" items={MODES.map((m) => m.name)} at={mode} onPick={setMode} className="max-sm:gap-x-3 max-sm:pl-0" />
        <div className="grid px-1">
          <div inert={mode !== 0} className={`flex flex-col gap-2 ${LAYER(mode === 0)}`}>
            <Row label="진행 상태">
              {STATES.map((k) => <Chip key={k} on={states.includes(k)} onClick={() => setStates(toggle(states, k))}><State k={k} /> {PROJECTS.filter((p) => p.state === k).length}</Chip>)}
            </Row>
            <Row label="자료 종류">
              {KINDS.map(([k, name]) => <Chip key={k} on={kind === k} onClick={() => setKind(kind === k ? null : k)}>{name}</Chip>)}
            </Row>
            <Left text={`프로젝트 ${shelves.length}개${shelves.length < PROJECTS.length ? ` (전체 ${PROJECTS.length}개)` : ""}`} on={!!states.length || !!kind} onClear={clear} />
            <ul key={`${states.join()}-${kind}`} className="flex min-h-[368px] flex-col gap-2 sm:min-h-[376px]">
              {shelves.map((p, i) => {
                const items = p.items.filter(([k]) => !kind || k === kind);
                return (
                  <li key={p.key} style={{ "--i": i } as React.CSSProperties} className="soft-in flex h-[86px] items-center gap-3 rounded-xl bg-page p-2 sm:h-[88px] sm:gap-4 sm:px-4">
                    <div className="w-24 shrink-0 text-sm sm:w-40">
                      <p className="truncate font-semibold text-primary">{p.name}</p>
                      <p className="mt-1 text-xs"><State k={p.state} /></p>
                    </div>
                    <div className="flex min-w-0 flex-1 gap-2 overflow-hidden">
                      {!items.length && <span className="self-center text-sm text-tertiary">아직 없어요</span>}
                      {items.map(([k, f]) =>
                        k === "doc" ? (
                          <span key={f} className="flex size-[68px] shrink-0 flex-col items-center justify-center gap-1 rounded bg-surface text-xs text-secondary ring-1 ring-inset ring-default"><DocMark name={f} className="text-xl" /> {f.replace(/\.\w+$/, "")}</span>
                        ) : (
                          <Thumb key={f} k={p.key} f={f} className="size-[68px] shrink-0 rounded" />
                        ),
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div inert={mode !== 1} className={`flex flex-col gap-2 ${LAYER(mode === 1)}`}>
            <div className="flex min-h-11 items-center gap-2">
              {/* 화살표는 직접 그려요: 브라우저 기본 화살표는 오른쪽 끝에 붙어요 (2026-12-27 사용자). 글자 왼쪽 · 화살표 오른쪽 여백 16 같게 */}
              <span className="relative shrink-0">
              <select aria-label="찾을 곳" value={scope} onChange={(e) => setScope(e.target.value)} className={`${FIELD} min-h-11 w-[120px] cursor-pointer appearance-none truncate !pl-4 !pr-9 text-sm`}>
                <option value="all">전체</option>
                <option value="moru">모루 커피</option>
                <option value="tide">바닷빛 문화축제</option>
              </select>
              <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-secondary"><ToolArrow /></span>
              </span>
              <p className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg bg-page px-4 text-body text-primary"><Icon name="search" /> 로고</p>
            </div>
            <div role="group" aria-label="어디서 찾을지" className="flex gap-5 border-b border-default sm:gap-6">
              {AREAS.map(([k, name]) => (
                <button key={k} type="button" aria-pressed={area === k} onClick={() => setArea(k)} className={`-mb-px flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 border-b-2 px-0.5 text-body outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus max-sm:text-sm ${area === k ? "border-selected font-semibold text-selected" : "border-transparent text-secondary hover:text-primary"}`}>
                  {name} <span className="text-xs font-normal text-tertiary">{(k === "all" || k === "pick" ? picks.length : 0) + inScope.filter((h) => h.area !== "pick" && (k === "all" ? found === "all" : h.area === k)).length}</span>
                </button>
              ))}
            </div>
            <div role="group" aria-label="찾은 자료 종류" className={`flex flex-wrap items-center gap-x-1.5 gap-y-1.5 pointer-coarse:gap-y-2 ${area === "board" || area === "plan" ? "invisible" : ""}`}>
              {FOUND.map(([k, name]) => <Chip key={k} on={found === k} onClick={() => setFound(k)}>{name}</Chip>)}
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-secondary sm:ml-auto">
                <input type="checkbox" checked={strict} onChange={(e) => setStrict(e.target.checked)} className="size-[18px] accent-selected outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2" /> 정확히 일치만
              </label>
            </div>
            <Left text={`‘로고’ ${hits.length}개`} on={scope !== "all" || area !== "all" || found !== "all" || strict} onClear={clear} />
            {!hits.length && <div className="relative h-0"><div className="absolute inset-x-0 top-0">{NONE}</div></div>}
            <ul key={`${scope}-${area}-${found}-${strict}`} className="grid grid-cols-3 content-start gap-3 sm:grid-cols-5 sm:gap-4">
              {hits.map((h, i) => (
                <li key={h.area + h.text} style={{ "--i": i } as React.CSSProperties} className="soft-in min-w-0 text-xs text-secondary sm:text-sm">
                  {h.f ? <Thumb k={h.key} f={h.f} className="aspect-[4/3] w-full rounded-lg" /> : <LandingPeek of={h.area === "board" ? { board: h.text } : h.area === "plan" ? { todo: h.text } : { pdf: "" }} lit="로고" className="aspect-[4/3] w-full rounded-lg" />}
                  <span className="mt-1.5 block truncate">{h.text}</span>
                </li>
              ))}
              {/* 줄어도 판 높이가 그대로이게 빈자리를 채워요 */}
              {Array.from({ length: HITS.length - hits.length }, (_, i) => (
                <li key={i} aria-hidden className="invisible text-xs sm:text-sm"><span className="block aspect-[4/3] w-full" /><span className="mt-1.5 block">·</span></li>
              ))}
            </ul>
          </div>

          <div inert={mode !== 2} className={`flex flex-col gap-2 ${LAYER(mode === 2)}`}>
            <Row label="진행 상황">
              <Chip on={!only} onClick={() => setOnly(null)}>모두 {count(null, quick)}</Chip>
              {TODO_STATES.map((k) => <Chip key={k} on={only === k} onClick={() => setOnly(only === k ? null : k)}><State k={k} /> {count(k, quick)}</Chip>)}
            </Row>
            <Row label="빠르게 보기">
              {QUICKS.map(([k, name]) => <Chip key={k} on={quick === k} onClick={() => setQuick(quick === k ? null : k)}>{name} {count(only, k)}</Chip>)}
            </Row>
            <Left text={picked ? `${picked} ${todos.length}개` : `할 일 ${todos.length}개`} on={!!only || !!quick} onClear={clear} />
            <ul key={`${only}-${quick}`} className="flex flex-col gap-2">
              {todos.map((t, i) => (
                <li key={t.text} style={{ "--i": i } as React.CSSProperties} className="soft-in flex min-h-12 items-center gap-3 rounded-xl bg-page px-4 text-body text-primary max-sm:text-sm">
                  <StateIcon state={t.state} bright />
                  <span className="min-w-0 flex-1 truncate">{t.text}</span>
                  <span className="shrink-0 text-sm text-tertiary">{t.day}</span>
                </li>
              ))}
            </ul>
            {!todos.length && NONE}
          </div>
        </div>
        <p className="min-h-12 break-keep text-center text-sm leading-relaxed text-secondary sm:min-h-6">{MODES[mode].note}</p>
      </div>
      {/* 길어서 접어 둬요 (2026-12-27) */}
      <details className="group border-t border-subtle [&>div]:border-t-0 [&>div]:pt-2">
        <summary className="mx-auto mt-3 flex min-h-11 w-fit cursor-pointer list-none items-center gap-1 rounded-lg px-3 text-sm font-semibold text-secondary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-details-marker]:hidden">
          쓸 수 있는 필터 {WHERE_CANS.length}가지 <span className="flex transition-transform group-open:rotate-180 motion-reduce:transition-none"><ToolArrow /></span>
        </summary>
        <Cans items={WHERE_CANS} title="" at="있는 곳" />
      </details>
    </div>
  );
}
