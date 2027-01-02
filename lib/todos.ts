// 📅 일정의 할 일 계산 (D155 · D156): 진행 상황, 자료에서 자동으로 채우기, 추천 문구, 기간
// 화면 없이 계산만 해요. 그리는 곳은 components/Todos.tsx · Schedule.tsx

import { confirmRounds } from "./rounds";
import type { ConfirmState, DateRange, DayCheck, Drawer, Pick, PlanTask, Schedule, StepKind, TodoRank, TodoState, WorkKind } from "./types";

// 🔗 프로젝트 정보 ↔ 일정 (D246 · 사용자: "시간대별로 … 최근걸로 반영해주는거지 그래야 여기 고치고 저기 고치고 하지 않지")
/** 결정권자(최종 컨펌하는 사람) 자리. 없으면 -1 */
export const deciderAt = (d: Drawer) => d.people?.findIndex((p) => p.confirm) ?? -1;
/** "컨펌 받기" 단계 ← 결정권자 컨펌: 됨 = 완료 · 중 = 피드백 대기 · 전 = 시안이 있으면 피드백 대기, 없으면 시작 전 */
const confirmToTodo = (c: ConfirmState | undefined, sent: boolean): TodoState => (c === "done" ? "done" : c === "doing" || sent ? "reply" : "todo");
/** "컨펌 받기" 단계 → 결정권자 컨펌 */
export const todoToConfirm = (s: TodoState): ConfirmState => (s === "done" ? "done" : s === "todo" || s === "hold" ? "wait" : "doing");
/** 할 일 상태가 바뀌었을 때 프로젝트 상태를 어떻게 할지. 바꿀 게 없으면 null
 *  최근에 바꾼 것을 따라가요. 단 '완료'는 할 일이 모두 완료일 때만, 그것도 물어보고 바꿔요 (followTodos, D409) */
export function projectFromTodos(before: Row[], after: Row[], now: Drawer["status"]): TodoState | null {
  const mine = after.filter((r) => !r.item.ask);
  const was = new Map(before.map((r) => [r.item.id, stateOf(r.item)]));
  const changed = mine.filter((r) => was.has(r.item.id) && was.get(r.item.id) !== stateOf(r.item));
  if (!changed.length) return null;
  const last = stateOf(changed[changed.length - 1].item);
  const want = mine.every((r) => stateOf(r.item) === "done") ? "done" : last === "done" ? null : last;
  return want && want !== now ? want : null;
}

// ---------- 날짜 ("YYYY-MM-DD", 내 시간대) ----------
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const daysIn = (r: DateRange) => Math.round((parse(r.end).getTime() - parse(r.start).getTime()) / 864e5);

// ---------- 진행 상황 ----------
export const stateOf = (c: DayCheck): TodoState => (c.done ? "done" : c.state && c.state !== "done" ? c.state : "todo");
/** 진행 상황을 바꿔요. ✓와 늘 같이 움직여요 */
export const withState = (c: DayCheck, state: TodoState): DayCheck => ({ ...c, state, done: state === "done" });
/** 완료로 바뀌면 처리한 사람 · 때를 붙이고, 다시 풀면 떼요 (D186) */
export const stamped = (was: DayCheck, next: DayCheck): DayCheck =>
  !isOver(was) && isOver(next) ? { ...next, doneBy: next.doneBy ?? "나", doneAt: new Date().toISOString() } : isOver(was) && !isOver(next) ? { ...next, doneBy: undefined, doneAt: undefined } : next;
/** 끝난 할 일: 완료 또는 미완성 마무리 (날짜가 지나도 빨갛지 않고 아래로 가요) */
export const isOver = (c: DayCheck) => c.done || c.state === "closed";
export const RANK_ORDER: TodoRank[] = ["urgent", "high", "mid", "low"];
export const rankOf = (c: DayCheck): TodoRank => c.rank ?? "mid";
export const rankAt = (c: DayCheck) => RANK_ORDER.indexOf(rankOf(c));
/** 우선순위가 높은 것부터 (같으면 적은 차례) */
export const byRank = (list: DayCheck[]) => [...list].sort((a, b) => rankAt(a) - rankAt(b));

// ---------- 자료에서 자동으로 (D156) ----------
export type Row = { day: string; item: DayCheck; hint?: string; src?: RowSource }; // hint = 무엇을 보고 채웠는지
/** 자동 할 일의 출처 (D211): "시안에서 추가됨 · 3차 시안" + [해당 시안 보기] */
export type RowSource = { drawer: string; pick?: string; label: string; go?: string };

/** 📮 기한 없이 받은 수정 요청 (D211): 날짜 칸 대신 [기한 설정] · 오늘 · 지남에 세지 않아요 */
export const isNoDue = (r: Row) => !!r.item.ask?.noDue;

/** 기한 칸 글자 (D211): 기한 설정 · 오늘 · 내일 · N일 지남 · M.D 완료 · M.D */
export function dueLabel(r: Row, today: string): { text: string; tone: "set" | "late" | "soon" | "done" | "" } {
  const md = (d: string) => `${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}`;
  if (isOver(r.item)) return { text: `${md(r.item.doneAt?.slice(0, 10) ?? r.day)} 완료`, tone: "done" };
  if (isNoDue(r)) return { text: "기한 설정", tone: "set" };
  if (r.day === today) return { text: "오늘", tone: "soon" };
  if (r.day === addDays(today, 1)) return { text: "내일", tone: "soon" };
  if (r.day < today) return { text: `${Math.round((parse(today).getTime() - parse(r.day).getTime()) / 864e5)}일 지남`, tone: "late" };
  return { text: md(r.day), tone: "" };
}
type Step = "draft" | "check" | "final";
const STEPS: [Step, string][] = [
  ["draft", "시안 만들기"],
  ["check", "컨펌 받기"],
  ["final", "최종본 확정하기"],
];
/** 🧰 업무별 기본 할 일 (D384 · 사용자: "업무별 기본 할 일 요건 추가되었으면"). 차례는 화면에 보이는 순서 */
export const STEP_KINDS: [StepKind, string][] = [
  ["any", "일반"], // 어떤 일에나 · 맨 앞 (사용자: "일반이 제일먼저 왔으면")
  ["design", "디자인"],
  ["plan", "기획"],
  ["shoot", "촬영"],
  ["dev", "개발"],
];
// 단계 이름(id)은 업무마다 달라야 해요: 업무를 바꿨다 돌아와도 완료 표시가 섞이지 않고, ":check"(컨펌)와도 안 겹쳐요
const OTHER: Record<Exclude<StepKind, "design">, [string, string][]> = {
  plan: [["plan-1", "자료 조사하기"], ["plan-2", "내용 검토하기"], ["plan-3", "최종안 확정하기"]],
  shoot: [["shoot-1", "장소 확인하기"], ["shoot-2", "촬영 준비하기"], ["shoot-3", "결과 확인하기"]],
  dev: [["dev-1", "기능 만들기"], ["dev-2", "테스트하기"], ["dev-3", "배포 확인하기"]],
  any: [["any-1", "작업 준비하기"], ["any-2", "검토하기"], ["any-3", "마무리하기"]],
};
/** 직접 만든 업무(w:이름)는 정해진 기본 할 일이 없어요 (D385) */
export const stepsOf = (t: { steps?: WorkKind }): [string, string][] => (t.steps && t.steps !== "design" ? (OTHER[t.steps as keyof typeof OTHER] ?? []) : STEPS);

/** 🔗 프로젝트를 완료했을 때 자동 단계도 '완료'로 저장해 둘 것 (D246). 나중에 상태를 바꿔도 다시 '시작 전'으로 돌아가지 않게.
 *  이미 저장된 단계 · 결정권자가 있는 "컨펌 받기"(컨펌 상태를 따라가요)는 빼요 */
export function autoDoneItems(s: Schedule, drawer: Drawer, today: string): [string, DayCheck][] {
  const have = new Set(Object.values(s.days).flat().map((c) => c.auto).filter(Boolean));
  const skip = new Set(s.skip);
  const decider = deciderAt(drawer) >= 0;
  return s.noAuto
    ? []
    : s.tasks.filter((t) => !t.noSteps).flatMap((t) =>
        stepsOf(t).filter(([step]) => !(step === "check" && decider)).flatMap(([step, text]): [string, DayCheck][] => {
          const auto = `${t.id}:${step}`;
          if (have.has(auto) || skip.has(auto)) return [];
          return [[(t.actual ?? t.plan)?.end ?? today, { id: `auto:${auto}`, text, done: true, state: "done", taskId: t.id, auto, own: true }]];
        }),
      );
}

/** 일마다 세 단계. 이미 담은 시안 · 최종본을 보고 진행 상황과 날짜를 정해요 */
function autoRows(tasks: PlanTask[], picks: Pick[], drawer: Drawer, today: string): Row[] {
  return tasks.filter((t) => !t.noSteps).flatMap((t) => {
    if (t.steps && t.steps !== "design") {
      // 디자인 말고는 자료로 진행을 짐작하지 않아요: 직접 누른 것만 완료. 날짜는 시작 · 가운데 · 끝
      const r = t.plan ?? t.actual ?? (drawer.periodEnd ? { start: drawer.periodStart ?? drawer.periodEnd, end: drawer.periodEnd } : { start: today, end: today });
      const at = [r.start, addDays(r.start, Math.floor(daysIn(r) / 2)), r.end];
      const over = drawer.status === "done";
      return stepsOf(t).map(([step, text], i): Row => {
        const auto = `${t.id}:${step}`;
        return { day: at[i], hint: over ? "프로젝트 완료" : "", src: { drawer: drawer.id, label: `일정의 ‘${t.name}’에서 추가됨`, go: "일정 보기" }, item: { id: `auto:${auto}`, text, done: over, state: over ? "done" : "todo", taskId: t.id, auto } };
      });
    }
    const mine = picks.filter((p) => p.taskId === t.id);
    const dayOf = (p: Pick) => iso(new Date(p.stampAt ?? p.createdAt));
    const drafts = mine.filter((p) => p.stage === "confirm").map(dayOf).sort();
    const finals = mine.filter((p) => p.stage === "final");
    const finalDays = finals.map(dayOf).sort();
    const fixed = finals.find((p) => p.approved);
    const from = t.plan ?? t.actual ?? (drawer.periodEnd ? { start: drawer.periodStart ?? drawer.periodEnd, end: drawer.periodEnd } : { start: today, end: today });
    const mid = addDays(from.start, Math.floor(daysIn(from) / 2));
    // 🔗 출처 (D211): 단계마다 무엇을 보고 채웠는지 · 누르면 그 자료 노트로
    const byDay = (a: Pick, b: Pick) => dayOf(a).localeCompare(dayOf(b));
    // 차수는 시안 노트와 같은 계산 — 날짜마다 n차, 같은 날 여러 장이면 A안 · B안 (4-2)
    const draftPicks = mine.filter((p) => p.stage === "confirm").sort((a, b) => (a.stampAt ?? a.createdAt).localeCompare(b.stampAt ?? b.createdAt));
    const lastDraft = draftPicks[draftPicks.length - 1];
    const rounds = confirmRounds(draftPicks);
    const lastFinal = [...finals].sort(byDay)[finals.length - 1];
    const plan: RowSource = { drawer: drawer.id, label: `일정의 ‘${t.name}’에서 추가됨`, go: "일정 보기" };
    const fromDraft: RowSource | null = lastDraft ? { drawer: drawer.id, pick: lastDraft.id, label: `시안에서 추가됨 · ${rounds.get(lastDraft.id) ?? "시안"}`, go: "해당 시안 보기" } : null;
    const fromFinal = (p: Pick | undefined, what: string): RowSource | null => (p ? { drawer: drawer.id, pick: p.id, label: `최종본에서 추가됨 · ${what}`, go: "해당 최종본 보기" } : null);
    const srcOf: Record<Step, RowSource> = {
      draft: fromDraft ?? fromFinal(lastFinal, "최종본") ?? plan,
      check: fromFinal(finals[0], "최종본") ?? fromDraft ?? plan,
      final: fromFinal(fixed, "확정본") ?? fromFinal(lastFinal, `최종본 ${finals.length}개`) ?? plan,
    };
    const decider = drawer.people?.find((p) => p.confirm);
    const made: Record<Step, [TodoState, string, string]> = {
      draft: [drafts.length || finals.length ? "done" : "todo", drafts[0] ?? finalDays[0] ?? from.start, drafts.length ? `시안 ${drafts.length}개` : ""],
      // 결정권자가 있으면 그 사람의 컨펌 상태 하나만 따라가요 (D246)
      check: decider
        ? [confirmToTodo(decider.confirmState, drafts.length + finals.length > 0), finalDays[0] ?? mid, `${decider.name} 컨펌`]
        : [finals.length ? "done" : drafts.length ? "reply" : "todo", finalDays[0] ?? mid, finals.length ? "최종본 있음" : ""],
      final: [fixed ? "done" : finals.length ? "wrap" : "todo", fixed ? dayOf(fixed) : from.end, fixed ? "확정본 있음" : finals.length ? `최종본 ${finals.length}개` : ""],
    };
    // ✅ 완료한 프로젝트는 자동 단계도 모두 완료 (D245 · 사용자 점검: 완료인데 '시작 전' · '기한 지남'이 남았어요)
    const over = drawer.status === "done";
    return STEPS.map(([step, text]) => {
      const [made0, day, hint0] = made[step];
      // 결정권자가 있는 "컨펌 받기"는 컨펌 상태만 따라가요 (완료하면 컨펌됨으로 같이 바뀌어요)
      const state: TodoState = over && !(step === "check" && decider) ? "done" : made0;
      const hint = over && made0 !== "done" ? "프로젝트 완료" : hint0;
      const auto = `${t.id}:${step}`;
      return { day, hint, src: srcOf[step], item: { id: `auto:${auto}`, text, done: state === "done", state, taskId: t.id, auto } };
    });
  });
}

/** 내가 적은 할 일 + 자료에서 채운 할 일. 자동 것을 고치면 그때부터 저장돼요 */
export function todoRows(s: Schedule, picks: Pick[], drawer: Drawer, today: string): Row[] {
  const autos = new Map((s.noAuto ? [] : autoRows(s.tasks, picks, drawer, today)).map((r) => [r.item.auto!, r]));
  const rows: Row[] = [];
  for (const [day, list] of Object.entries(s.days))
    for (const item of list) {
      if (!item.auto) {
        rows.push({ day, item });
        continue;
      }
      const a = autos.get(item.auto);
      if (!a) continue; // 자동을 껐거나 일을 지웠어요
      autos.delete(item.auto);
      // 진행 상황을 직접 고르지 않았으면 계속 자료를 따라가요
      // 결정권자가 있는 "컨펌 받기"는 저장해 둔 것보다 컨펌 상태가 먼저예요 (D246)
      const follow = !item.own || (item.auto.endsWith(":check") && deciderAt(drawer) >= 0);
      rows.push({ day, hint: a.hint, src: a.src, item: follow ? withState(item, stateOf(a.item)) : item });
    }
  const skip = new Set(s.skip);
  return [...rows, ...[...autos.values()].filter((r) => !skip.has(r.item.auto!)), ...askRows(picks, drawer)];
}

/** 📮 시안 · 최종본 노트의 수정 요청도 할 일로 (D204): 그 자료의 일(카테고리) · 기한(없으면 받은 날) · 누가 요청했는지.
 *  여기서 ✓ · 고치기 · 지우기를 하면 그 자료의 수정 요청이 바뀌어요 (한 곳에만 저장) */
function askRows(picks: Pick[], drawer: Drawer): Row[] {
  return picks
    .filter((p) => !p.deletedAt && p.drawerIds.includes(drawer.id) && p.asks?.length)
    .flatMap((p) => {
      const what = p.memo.trim().split(/\s+[—–-]\s+|\n/)[0].slice(0, 16) || (p.stage === "final" ? "최종본" : "시안");
      return p.asks!.map((l) => ({
        day: l.due ?? iso(new Date(l.at)),
        hint: `수정 요청 · ${what}`,
        item: {
          id: `ask:${p.id}:${l.id}`,
          text: l.text,
          done: !!l.done,
          state: l.done ? ("done" as const) : ("todo" as const),
          taskId: p.taskId ?? undefined,
          by: l.by,
          at: l.at,
          ...(l.done ? { doneBy: l.done.by, doneAt: l.done.at, how: l.done.how } : {}),
          ask: { drawer: drawer.id, pick: p.id, line: l.id, ...(l.due ? {} : { noDue: true }) },
        },
      }));
    });
}

/** 🗂 업무 탭 (D385): 그 업무로 정한 일정 · 할 일만. null = 전체 */
export const workTasks = (tasks: PlanTask[], work: WorkKind | null) => (work ? tasks.filter((t) => t.steps === work) : tasks);
export function workRows(rows: Row[], tasks: PlanTask[], work: WorkKind | null): Row[] {
  if (!work) return rows;
  const of = new Map(tasks.map((t) => [t.id, t.steps]));
  return rows.filter(({ item }) => (item.taskId && of.has(item.taskId) ? of.get(item.taskId) : item.work) === work);
}
export const workName = (k: WorkKind) => (k.startsWith("w:") ? k.slice(2) : (STEP_KINDS.find(([x]) => x === k)?.[1] ?? ""));
export const worksOf = (s: Schedule): [WorkKind, string][] => [...STEP_KINDS, ...(s.works ?? []).map((n): [WorkKind, string] => [`w:${n}`, n])];
/** 직접 만든 업무의 이름을 바꾸거나(to) 지워요(null). 지우면 일정 · 할 일은 남고 업무만 비워요 */
export function changeWork(s: Schedule, from: string, to: string | null): Schedule {
  const was: WorkKind = `w:${from}`;
  const now: WorkKind | undefined = to === null ? undefined : `w:${to}`;
  return {
    ...s,
    works: (s.works ?? []).flatMap((n) => (n !== from ? [n] : to === null ? [] : [to])),
    tasks: s.tasks.map((t) => (t.steps === was ? { ...t, steps: now, ...(now ? {} : { noSteps: true }) } : t)),
    days: Object.fromEntries(Object.entries(s.days).map(([d, l]) => [d, l.map((c) => (c.work === was ? { ...c, work: now } : c))])),
  };
}

// ---------- 추천 문구 (D156) [가정: 디자인 일에서 흔한 할 일] ----------
type Words = { name: RegExp; early: string[]; mid: string[]; late: string[] };
const WORDS: Words[] = [
  {
    name: /로고|심볼|\bBI\b|\bCI\b/i,
    early: ["비슷한 업종 로고 10개 모으기", "글자체 후보 3개로 줄이기", "심볼 스케치 5개 그리기"],
    mid: ["흑백 한 가지 색으로 바꿔 보기", "1cm 크기로 줄여도 읽히는지 보기", "간판 · 컵 · 명함에 얹어 보기"],
    late: ["PNG · SVG · AI 파일로 저장하기", "최소 크기와 여백 규칙 적기", "배경색별 로고 4종 만들기"],
  },
  {
    name: /메뉴|차림표/,
    early: ["메뉴 이름 · 가격 · 용량 표로 받기", "대표 메뉴 3개 사진 고르기", "A4인지 A3인지 크기 정하기"],
    mid: ["가격표와 숫자 하나씩 맞춰 보기", "1m 떨어져서 가격이 읽히는지 보기", "알레르기 표시 빠진 곳 찾기"],
    late: ["코팅지 · 일반지 견적 비교하기", "인쇄용 PDF에 여백 3mm 넣기", "가격만 바꿀 수 있는 파일 남기기"],
  },
  {
    name: /카드뉴스|인스타|피드|SNS|썸네일|콘텐츠/i,
    early: ["첫 장 제목 3개 적고 하나 고르기", "5장에 들어갈 내용 나누기", "정사각형인지 세로인지 비율 정하기"],
    mid: ["폰 화면에서 작은 글씨 확인하기", "첫 장과 마지막 장 색 맞추기", "맞춤법 검사기에 글 넣어 보기"],
    late: ["올릴 날짜와 시간 정하기", "본문 글 3줄과 해시태그 5개 적기", "1080px PNG로 5장 저장하기"],
  },
  {
    name: /포스터|전단|배너|현수막|광고|리플렛|브로슈어/,
    early: ["붙일 장소와 크기(A2 · A3) 물어보기", "날짜 · 장소 · 연락처 글 받기", "제목이 큰 포스터 5장 모으기"],
    mid: ["날짜 · 요일 · 전화번호 맞는지 보기", "3m 떨어져서 제목이 읽히는지 보기", "QR 코드 폰으로 찍어 보기"],
    late: ["인쇄용 색(CMYK)으로 바꾸기", "여백 3mm 넣은 PDF 만들기", "인쇄소에 수량 · 종이 · 날짜 보내기"],
  },
  {
    name: /명함|봉투|스티커|굿즈|패키지|상자|라벨/,
    early: ["크기와 종이 샘플 2가지 고르기", "넣을 이름 · 직함 · 전화번호 받기", "비슷한 제품 실물 3개 찍어 두기"],
    mid: ["실제 크기로 뽑아서 잘라 보기", "전화번호 · 주소 한 글자씩 맞춰 보기", "접히는 곳에 글자가 걸리는지 보기"],
    late: ["칼선과 글자 사이 3mm 띄우기", "100장 · 500장 값 비교하기", "샘플 1개 먼저 뽑아 보기"],
  },
  {
    name: /앱|웹|화면|페이지|사이트|\bU[IX]\b/i,
    early: ["꼭 필요한 화면 5개 적기", "들어와서 나갈 때까지 순서 그리기", "비슷한 앱 3개 캡처하기"],
    mid: ["폰 너비 375px에서 깨지는 곳 보기", "버튼 이름을 하는 일로 바꾸기", "빈 화면 · 오류 화면 그리기"],
    late: ["아이콘을 SVG로 내보내기", "색 · 글자 크기 표로 정리하기", "개발자에게 파일 링크 보내기"],
  },
  {
    name: /영상|모션|편집/,
    early: ["영상 길이(15초 · 30초) 정하기", "장면 6칸으로 순서 그리기", "배경 음악 후보 3개 고르기"],
    mid: ["자막 오타와 나오는 시간 맞추기", "소리 끄고도 이해되는지 보기", "첫 3초만 따로 보고 고치기"],
    late: ["가로 · 세로 두 비율로 저장하기", "첫 화면 이미지 1장 만들기", "올릴 제목과 설명 적기"],
  },
  {
    name: /키비주얼|비주얼|그래픽|캠페인/,
    early: ["분위기 사진 10장 모으기", "대표 색 3개 고르기", "한 줄 문구 후보 3개 적기"],
    mid: ["가로 · 세로 두 비율에 넣어 보기", "문구를 빼고도 느낌이 나는지 보기", "흑백으로 바꿔 잘 보이는지 보기"],
    late: ["원본 파일 · 글꼴 · 사진 한 폴더에 모으기", "쓸 곳별 크기 표 만들기", "색 번호와 글꼴 이름 적기"],
  },
];
const ANY: Omit<Words, "name"> = {
  early: ["마음에 드는 자료 5개 담기", "꼭 들어갈 내용 3줄로 적기", "보여 줄 날짜 정하기"],
  mid: ["받은 의견을 고칠 것 · 물을 것으로 나누기", "이름 · 날짜 · 숫자 맞는지 보기", "다음 시안에서 바꿀 점 3개 적기"],
  late: ["파일 이름에 날짜와 버전 붙이기", "최종 파일 보내고 받았는지 확인하기", "원본 파일 따로 보관하기"],
};
export type Idea = { text: string; task?: PlanTask };

/** 그날(또는 고른 일)에 할 만한 일. 시안 · 최종본이 있는지에 따라 달라져요. 이미 적은 것은 빼요 */
export function ideasFor({ tasks, picks, rows, day, taskId }: { tasks: PlanTask[]; picks: Pick[]; rows: Row[]; day: string; taskId?: string }): Idea[] {
  const on = (t: PlanTask) => [t.actual, t.plan].some((r) => r && r.start <= day && r.end >= day);
  const picked = tasks.filter((t) => t.id === taskId);
  const thatDay = tasks.filter(on);
  const from = picked.length ? picked : thatDay.length ? thatDay : tasks;
  const used = new Set(rows.map((r) => `${r.item.taskId ?? ""}|${r.item.text}`));
  const lists = from.map((task): Idea[] => {
    const mine = picks.filter((p) => p.taskId === task.id);
    const w = WORDS.find((x) => x.name.test(task.name));
    const now = mine.some((p) => p.stage === "final") ? "late" : mine.some((p) => p.stage === "confirm") ? "mid" : "early";
    return [...(w?.[now] ?? []), ...ANY[now]].filter((text) => !used.has(`${task.id}|${text}`)).map((text) => ({ text, task }));
  });
  if (!lists.length) return ["이번 주에 끝낼 일 3개 적기", "마감 날짜 물어보기", "마음에 드는 자료 5개 담기"].filter((text) => !used.has(`|${text}`)).map((text) => ({ text }));
  // 일이 여럿이면 번갈아 한 개씩
  return Array.from({ length: Math.max(...lists.map((l) => l.length)) }, (_, i) => lists.flatMap((l) => (l[i] ? [l[i]] : []))).flat();
}

// ---------- 기간 (D156) ----------
export type Span = "all" | "day" | "week" | "month" | "year";
export function spanOf(span: Span, at: string): DateRange | null {
  const d = parse(at);
  const [y, m] = [d.getFullYear(), d.getMonth()];
  if (span === "day") return { start: at, end: at };
  if (span === "week") return { start: addDays(at, -d.getDay()), end: addDays(at, 6 - d.getDay()) }; // 달력처럼 일요일부터
  if (span === "month") return { start: iso(new Date(y, m, 1)), end: iso(new Date(y, m + 1, 0)) };
  if (span === "year") return { start: `${y}-01-01`, end: `${y}-12-31` };
  return null;
}
export function stepSpan(span: Span, at: string, n: number): string {
  const d = parse(at);
  if (span === "day" || span === "week") return addDays(at, n * (span === "week" ? 7 : 1));
  const to = new Date(d.getFullYear() + (span === "year" ? n : 0), d.getMonth() + (span === "month" ? n : 0), 1);
  const last = new Date(to.getFullYear(), to.getMonth() + 1, 0).getDate();
  return iso(new Date(to.getFullYear(), to.getMonth(), Math.min(d.getDate(), last))); // 31일 → 30일
}
export function spanName(span: Span, at: string): string {
  const r = spanOf(span, at);
  const d = parse(at);
  const md = (s: string) => `${Number(s.slice(5, 7))}월 ${Number(s.slice(8))}일`;
  if (!r) return "전체";
  if (span === "day") return `${md(at)} (${"일월화수목금토"[d.getDay()]})`;
  if (span === "week") return `${md(r.start)} – ${r.start.slice(0, 7) === r.end.slice(0, 7) ? `${Number(r.end.slice(8))}일` : md(r.end)}`;
  return span === "month" ? `${d.getFullYear()}년 ${d.getMonth() + 1}월` : `${d.getFullYear()}년`;
}
