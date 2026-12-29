"use client";

// 📅 드로어 일정 (decisions D52 · slices S26)
// - 한 달 달력(기본) ↔ 📊 타임라인(간트)
// - 날짜를 드래그 → 새 일(계획 ◻ / 실제 ■) 또는 있는 일에 넣기
// - 막대 몸통 끌기 = 옮기기 · 양 끝 끌기 = 늘리기 · 누르면 일 고치기
// - 날짜를 누르면 하루 체크리스트

import { loadStep } from "./progress";
import { dropReady, peekReady } from "./ready";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import CloseX from "./CloseX";
import FieldError from "./FieldError";
import { BADGE, BTN_SUB_SM, BTN_TEXT_SM, FIELD, NOTICE, SEG, SEG_ITEM, SEG_OFF, SEG_ON } from "./ui";
import { END_FIRST, isFlipped, isTyping } from "@/lib/dateRange";
import { FILL, fillVars, pickRing, softDash, softEdge, softPlan } from "@/lib/softColor";
import Icon from "./Icon";
import { ColorMaker, RAINBOW, usePalettes } from "./NoteColors";
import Loading from "./Loading";
import { Progress, QuickAdd, StateDots, TodoBoard, TodoPills, TodoText } from "./Todos";
import { holdRow, PickBar, PickMark, pickRow, PickStart, useTodoPick } from "./TodoPick";
import { StateIcon, StateMenu, stateName } from "./WorkState";
import { putAt, showUndo } from "./Undo";
import { sampleWork, WORK_LIKE } from "@/lib/sampleWork";
import { getSchedule, saveSchedule, setConfirmState, setDrawerStatus, updatePickAsks } from "@/lib/store";
import { autoDoneItems, byRank, changeWork, deciderAt, dueLabel, ideasFor, isNoDue, isOver, projectFromTodos, stamped, stateOf, STEP_KINDS, stepsOf, todoRows, todoToConfirm, withState, workName, workRows, worksOf, workTasks, type Idea, type Row } from "@/lib/todos";
import Link from "next/link";
import { useObjectUrl } from "./useObjectUrl";
import { WORK_LEN, WORK_STATES, WORKS_MAX } from "@/lib/types";
import type { CheckLine, DateRange, DayCheck, Drawer, Pick, PlanTask, Schedule as Sched, StepKind, TodoState, WorkKind } from "@/lib/types";

type Which = "plan" | "actual";
type Drag = {
  kind: "new" | "move" | "start" | "end";
  anchor: string; // 누른 날짜
  cur: DateRange; // 지금 보이는 기간
  moved: boolean;
  taskId?: string;
  which?: Which;
  orig?: DateRange;
  row?: { taskId: string; which: Which }; // 📊 타임라인: 그 일 줄에 바로
};

// 🎨 일정 색 8가지 (D385 · 사용자: "빨강주황 한톤낮은 오랜지 다 비슷해보이잖아"). 막대는 밝기가 모두 같아서 색 방향(색상환)을 고르게 벌려야 구분돼요
const PALETTE: [string, string][] = [
  ["#8b9aef", "라벤더"],
  ["#fba86b", "살구"],
  ["#4ccea6", "민트"],
  ["#c597ed", "라일락"],
  ["#f98fb0", "로즈"],
  ["#e3d35f", "허니"],
  ["#47ccde", "하늘"],
  ["#a3d67c", "세이지"],
];
export const TASK_COLORS = PALETTE.map(([c]) => c);
// 예전 색은 보일 때만 새 색으로 (저장된 값은 그대로). 앞 두 줄은 같은 자리, 마지막 줄은 예시에서 쓰던 색
const OLD_COLORS = new Map<string, string>([
  ...["#3b82f6", "#f97316", "#10b981", "#a855f7", "#ef4444", "#eab308", "#06b6d4", "#ec4899"].map((c, i): [string, string] => [c, TASK_COLORS[i]]),
  ...["#8b9cf4", "#f4a68f", "#7cc8ad", "#bba3e0", "#f29bb4", "#ecc874", "#7fbfdf", "#aebc93"].map((c, i): [string, string] => [c, TASK_COLORS[i]]),
  ...([["#b8c9e8", 0], ["#a8d8c5", 2], ["#c9b8ef", 3], ["#f4b9c8", 4], ["#f4b98f", 5], ["#d9cbb8", 7], ["#f4e08f", 4]] as const).map(([c, i]): [string, string] => [c, TASK_COLORS[i]]),
]);
/** 저장된 색 (예전 색이면 서로 잘 구분되는 새 색으로) */
export const colorOf = (c: string) => OLD_COLORS.get(c.toLowerCase()) ?? c;
const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
const DAY_W = 32; // 📊 타임라인 하루 너비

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
const diff = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5);
const order = (a: string, b: string): DateRange => (a <= b ? { start: a, end: b } : { start: b, end: a });
const short = (s: string) => `${Number(s.slice(5, 7))}.${Number(s.slice(8))}`;
const rangeText = (r: DateRange) => (r.start === r.end ? short(r.start) : `${short(r.start)} – ${short(r.end)}`);
/** 끄는 동안 막대 위에 뜨는 기간: "12.07 – 12.11 · 5일" (7-2, D274) */
function GhostSpan({ range }: { range: DateRange }) {
  const mmdd = (s: string) => `${s.slice(5, 7)}.${s.slice(8)}`;
  const text = range.start === range.end ? mmdd(range.start) : `${mmdd(range.start)} – ${mmdd(range.end)}`;
  return (
    <span role="status" className="absolute bottom-full left-0 mb-1 rounded-md bg-white px-1.5 py-0.5 text-[11px] leading-4 font-medium whitespace-nowrap text-primary tabular-nums shadow-sm ring-1 ring-default">
      {text} · {diff(range.start, range.end) + 1}일
    </span>
  );
}
const dayTitle = (s: string) => {
  const d = parse(s);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})`;
};
const touches = (r: DateRange | null, a: string, b: string) => !!r && r.start <= b && r.end >= a;

/** 날짜 칸 찾기 — 손가락·마우스 아래 칸의 data-date */
function dateAt(x: number, y: number): string | null {
  for (const el of document.elementsFromPoint(x, y)) {
    const d = (el as HTMLElement).dataset?.date;
    if (d) return d;
  }
  return null;
}

/** ↺ 일정 되돌리기 (D148): 그사이 고친 것은 두고, 지우거나 옮긴 것만 돌려놔요. 다른 화면에 가 있어도 돼요 */
const opened = new Map<string, (s: Sched) => void>(); // 지금 열려 있는 일정 화면
const undoable = (drawerId: string, said: string, fix: (s: Sched) => Sched) =>
  showUndo(said, async () => {
    const back = fix(await getSchedule(drawerId));
    await saveSchedule(drawerId, back);
    opened.get(drawerId)?.(back);
  });

/** 🗂 고른 업무 탭은 다른 화면에 갔다 와도 그대로 (D385). 프로젝트마다 · 같은 방문 동안만 */
const keptWork = new Map<string, WorkKind | null>();

/** focusDay · focusTask: 🔎 찾기에서 눌러 왔을 때 그 날 · 그 일을 골라 둬요 (D240) */
/** focusTodo: 🔎 찾기에서 할 일을 눌러 왔어요 → 할 일 목록에서 그 줄로 (5-2) */
export default function Schedule({ drawer, picks, focusDay, focusTask, focusTodo }: { drawer: Drawer; picks: Pick[]; focusDay?: string; focusTask?: string; focusTodo?: string }) {
  const today = iso(new Date());
  const [sched, setSched] = useState<Sched | null>(() => peekReady<Sched>(`schedule ${drawer.id}`) ?? null); // 📦 프로젝트 화면이 먼저 읽어 넘겨줬으면 바로 (D280)
  const [month, setMonth] = useState(() => (focusDay ?? today).slice(0, 7) + "-01");
  const [view, setView] = useState<"month" | "gantt" | "todo">(focusTodo ? "todo" : "month");
  const [selTask, setSelTask] = useState<string | null>(focusTask ?? null);
  const [work, setWork] = useState<WorkKind | null>(() => (focusDay || focusTask || focusTodo ? null : (keptWork.get(drawer.id) ?? null))); // 🗂 업무 탭 (찾아온 것이 가리지 않게)
  const [selDay, setSelDay] = useState<string>(focusDay ?? today);
  const [live, setLive] = useState<Drag | null>(null);
  const [pending, setPending] = useState<{ range: DateRange; which: Which } | null>(null);
  const [newName, setNewName] = useState("");
  const dragRef = useRef<Drag | null>(null);

  useEffect(() => {
    let alive = true;
    const pre = peekReady<Sched>(`schedule ${drawer.id}`);
    dropReady(`schedule ${drawer.id}`); // 다음에 열 때는 새로 읽어요
    if (!pre)
      loadStep(getSchedule(drawer.id), `schedule ${drawer.id}`) // ⏳ 회색 화면이 기다리는 읽기 (D280)
        .then((s) => alive && setSched(s))
        .catch(() => alive && setSched({ tasks: [], days: {} }));
    opened.set(drawer.id, setSched);
    return () => {
      alive = false;
      opened.delete(drawer.id);
    };
  }, [drawer.id]);

  const save = (next: Sched) => {
    const before = sched ? todoRows(sched, picks, drawer, today) : [];
    setSched(next);
    void saveSchedule(drawer.id, next);
    // 🔗 할 일 상태를 바꾸면 프로젝트 상태도 (D246): 최근에 바꾼 것 · '완료'는 모두 끝났을 때만
    const want = projectFromTodos(before, todoRows(next, picks, drawer, today), drawer.status ?? null);
    if (want) void setDrawerStatus(drawer.id, want);
  };
  const tasks = useMemo(() => sched?.tasks ?? [], [sched]);
  // 내가 적은 할 일 + 담아 둔 자료에서 채운 할 일 (D156)
  const rows = useMemo(() => (sched ? todoRows(sched, picks, drawer, today) : []), [sched, picks, drawer, today]);
  // 🗂 지금 탭에 보일 것 (저장 · 되돌리기는 늘 전체로)
  // 예시는 업무를 안 정한 것도 예시 기준으로 나눠 보여요 (보이는 것만, 저장은 그대로)
  const typed = useMemo(() => (drawer.sample ? tasks.map((t) => (t.steps ? t : { ...t, steps: sampleWork(t.name) })) : tasks), [tasks, drawer.sample]);
  const shown = useMemo(() => workTasks(typed, work), [typed, work]);
  const shownRows = useMemo(() => workRows(rows, typed, work), [rows, typed, work]);
  const pickWork = (k: WorkKind | null) => {
    setWork(k);
    keptWork.set(drawer.id, k);
    if (selTask && !workTasks(typed, k).some((t) => t.id === selTask)) setSelTask(null);
  };
  // ＋ 직접 만드는 업무 (D385 · 사용자: "분류하는 목록을 사용자가 직접입력해서 추가")
  const addWork = (name: string) => {
    if (!sched) return;
    const have = worksOf(sched).find(([, n]) => n === name);
    if (!have) save({ ...sched, works: [...(sched.works ?? []), name] });
    pickWork(have?.[0] ?? `w:${name}`);
  };
  const renameWork = (from: string, to: string) => {
    if (!sched || from === to) return;
    save(changeWork(sched, from, to));
    pickWork(`w:${to}`);
  };
  const removeWork = (name: string) => {
    if (!sched) return;
    const key: WorkKind = `w:${name}`;
    const ids = new Set(tasks.filter((t) => t.steps === key).map((t) => t.id));
    const todos = new Set(Object.values(sched.days).flat().filter((c) => c.work === key).map((c) => c.id));
    const at = (sched.works ?? []).indexOf(name);
    save(changeWork(sched, name, null));
    pickWork(null);
    undoable(drawer.id, `‘${name}’ 업무를 삭제했어요 · 일정은 전체에 남아요`, (s) => ({
      ...s,
      works: s.works?.includes(name) ? s.works : [...(s.works ?? []).slice(0, at), name, ...(s.works ?? []).slice(at)],
      tasks: s.tasks.map((t) => (ids.has(t.id) && !t.steps ? { ...t, steps: key } : t)),
      days: Object.fromEntries(Object.entries(s.days).map(([d, l]) => [d, l.map((c) => (todos.has(c.id) && !c.work ? { ...c, work: key } : c))])),
    }));
  };
  /** 탭에서 적은 할 일은 카테고리가 없어도 그 탭에 남아요 */
  const inWork = (c: DayCheck): DayCheck => (work && !c.taskId && !c.work && !c.ask ? { ...c, work } : c);
  // 이 달 날짜 칸에 보이는 할 일 상태만 범례로 (U-20)
  const monthStates = WORK_STATES.filter(([k]) => shownRows.some((r) => r.day.startsWith(month.slice(0, 7)) && !isNoDue(r) && stateOf(r.item) === k));
  // 폰: 달력에서 날짜 · 막대를 누르면 아래 칸으로 내려가요 (U-17 · 직접 누를 때만, 열 때는 그대로)
  const tapped = useRef(false);
  useEffect(() => {
    if (!tapped.current) return;
    tapped.current = false;
    if (window.innerWidth >= 1024) return;
    document.getElementById("plan-side")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selDay, selTask]);
  const days: Record<string, DayCheck[]> = {};
  for (const r of shownRows) if (!isNoDue(r)) (days[r.day] ??= []).push(r.item); // 기한 없는 수정 요청은 달력에 안 놓아요 (D211)
  const ideasOf = (day: string, taskId?: string) => ideasFor({ tasks: shown, picks, rows, day, taskId });
  const patchTask = (id: string, patch: Partial<PlanTask>) => sched && save({ ...sched, tasks: tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  const removeTask = (id: string) => {
    if (!sched) return;
    save({ ...sched, tasks: tasks.filter((t) => t.id !== id) });
    setSelTask(null);
    const at = tasks.findIndex((t) => t.id === id);
    const gone = tasks[at];
    if (gone) undoable(drawer.id, `‘${gone.name}’ 일을 삭제했어요`, (s) => ({ ...s, tasks: putAt(s.tasks, at, gone) }));
  };
  /** 날짜를 옮기거나 지워요. 원래 날짜로 되돌릴 수 있어요 (D148) */
  const moveDates = (id: string, which: Which, range: DateRange | null) => {
    const t = tasks.find((x) => x.id === id);
    patchTask(id, { [which]: range });
    const was = t?.[which];
    if (!t || !was || (range && range.start === was.start && range.end === was.end)) return;
    undoable(drawer.id, `‘${t.name}’ 날짜를 ${range ? "옮겼어요" : "삭제했어요"}`, (s) => ({ ...s, tasks: s.tasks.map((x) => (x.id === id ? { ...x, [which]: was } : x)) }));
  };
  // 방금 만든 일정만 막대가 한 번 그려져요 (사용자 2026-12-26). 열 때마다 움직이면 일하는 데 방해라 만들 때만
  const [fresh, setFresh] = useState<string | null>(null);
  const [newWork, setNewWork] = useState<WorkKind | null>(null); // 새 일정의 업무 (D385)
  const [newSteps, setNewSteps] = useState(false); // 새 일정에 그 업무의 기본 할 일도 넣을까요 (D363 · D384)
  const openNew = (range: DateRange) => {
    setPending({ range, which: "plan" });
    setNewWork(work); // 고른 탭의 업무로 시작
    setNewSteps(false);
  };
  const freshOff = useRef(0);
  const drawNew = (id: string) => {
    setFresh(id);
    window.clearTimeout(freshOff.current);
    freshOff.current = window.setTimeout(() => setFresh(null), 3000);
  };
  const addTask = (name: string, which: Which | null, range: DateRange | null, kind: WorkKind | null = work, steps = false) => {
    if (!sched) return;
    const t: PlanTask = {
      id: crypto.randomUUID(),
      name: name.trim() || "새 일정",
      color: TASK_COLORS[tasks.length % TASK_COLORS.length],
      plan: which === "plan" ? range : null,
      actual: which === "actual" ? range : null,
      ...(kind ? { steps: kind } : {}),
      ...(steps ? {} : { noSteps: true }),
    };
    save({ ...sched, tasks: [...tasks, t] });
    drawNew(t.id);
    if (which) setSelTask(t.id);
    return t.id;
  };
  const setChecks = (day: string, list: DayCheck[]) => {
    if (!sched) return;
    const next = { ...sched.days };
    if (list.length) next[day] = list;
    else delete next[day];
    save({ ...sched, days: next });
  };

  // ---------- ✅ 할 일 (D155) ----------
  const kept = (day: string) => sched?.days[day] ?? []; // 저장된 것만 (자동으로 채운 것은 고칠 때 저장돼요)
  /** 📮 수정 요청 줄은 그 자료에 저장해요 (D204). fn: 그 줄을 어떻게 바꿀지 (null = 지우기) */
  const changeAsk = (item: DayCheck, fn: (l: CheckLine) => CheckLine | null, undo?: string) => {
    const p = picks.find((x) => x.id === item.ask!.pick);
    if (!p?.asks) return;
    const before = p.asks;
    const after = before.flatMap((l) => (l.id === item.ask!.line ? (fn(l) ?? []) : [l]));
    void updatePickAsks(p.id, after);
    if (undo) showUndo(undo, () => void updatePickAsks(p.id, before));
  };
  const patchCheck = (day: string, item: DayCheck) => {
    if (item.ask)
      return changeAsk(item, (l) => ({
        ...l,
        text: item.text,
        by: item.by ?? l.by,
        ...(isOver(item) ? { done: { by: item.doneBy ?? l.done?.by ?? "나", at: item.doneAt ?? l.done?.at ?? new Date().toISOString(), how: item.how ?? l.done?.how ?? "" } } : { done: undefined }),
      }));
    const was = days[day]?.find((c) => c.id === item.id);
    // 🔗 "컨펌 받기"를 바꾸면 결정권자 컨펌도 (D246)
    const who = deciderAt(drawer);
    if (item.auto?.endsWith(":check") && who >= 0 && was && stateOf(was) !== stateOf(item)) {
      void setConfirmState(drawer.id, who, todoToConfirm(stateOf(item)));
      // 컨펌으로 저장돼서 아래 save에선 안 보여요 → 프로젝트 상태는 여기서 (최근 것)
      const want = projectFromTodos(rows, rows.map((r) => (r.item.id === item.id ? { ...r, item } : r)), drawer.status ?? null);
      if (want) void setDrawerStatus(drawer.id, want);
    }
    if (!item.auto) item = inWork(item);
    const next = item.auto && was && stateOf(was) !== stateOf(item) ? { ...item, own: true } : item;
    setChecks(day, kept(day).some((c) => c.id === item.id) ? kept(day).map((c) => (c.id === item.id ? next : c)) : [...kept(day), next]);
  };
  /** ☑ 여러 할 일의 상태를 한 번에 (D385). 한 번만 저장하고, 한 번에 되돌려요 */
  const changeStates = (list: Row[], state: TodoState) => {
    if (!sched) return;
    const hits = list.filter((r) => stateOf(r.item) !== state).map((r) => ({ day: r.day, was: r.item, next: stamped(r.item, withState(r.item, state)) }));
    if (!hits.length) return;
    const nextOf = new Map(hits.map((h) => [h.was.id, h.next]));
    // 📮 수정 요청은 자료마다 한 번에
    const asked = picks.flatMap((p) => {
      const mine = hits.filter((h) => h.was.ask?.pick === p.id);
      if (!mine.length || !p.asks) return [];
      const at = new Map(mine.map((h) => [h.was.ask!.line, h.next]));
      return [{ id: p.id, before: p.asks, after: p.asks.map((l) => { const n = at.get(l.id); return n ? { ...l, done: isOver(n) ? { by: n.doneBy ?? "나", at: n.doneAt ?? new Date().toISOString(), how: n.how ?? "" } : undefined } : l; }) }];
    });
    const own = hits.filter((h) => !h.was.ask);
    const next = { ...sched.days };
    for (const { day, was, next: n } of own) {
      const item = was.auto ? { ...n, own: true } : inWork(n);
      const now = next[day] ?? [];
      next[day] = now.some((c) => c.id === was.id) ? now.map((c) => (c.id === was.id ? item : c)) : [...now, item];
    }
    const who = deciderAt(drawer);
    const confirm = who >= 0 && own.some((h) => h.was.auto?.endsWith(":check")); // 🔗 결정권자 컨펌도 같이 (D246)
    const [wasConfirm, wasStatus, wasDays] = [drawer.people?.[who]?.confirmState ?? "wait", drawer.status ?? null, sched.days];
    const status = projectFromTodos(rows, rows.map((r) => ({ ...r, item: nextOf.get(r.item.id) ?? r.item })), wasStatus);
    for (const a of asked) void updatePickAsks(a.id, a.after);
    if (confirm) void setConfirmState(drawer.id, who, todoToConfirm(state));
    if (own.length) {
      const s = { ...sched, days: next };
      setSched(s);
      void saveSchedule(drawer.id, s);
    }
    if (status) void setDrawerStatus(drawer.id, status);
    undoable(drawer.id, `할 일 ${hits.length}개를 ‘${stateName(state)}’로 바꿨어요`, (s) => {
      for (const a of asked) void updatePickAsks(a.id, a.before);
      if (confirm) void setConfirmState(drawer.id, who, wasConfirm);
      if (status) void setDrawerStatus(drawer.id, wasStatus);
      const back = { ...s.days };
      for (const { day, was } of own) {
        const old = wasDays[day]?.find((c) => c.id === was.id);
        const list = (back[day] ?? []).flatMap((c) => (c.id !== was.id ? [c] : old ? [old] : []));
        if (list.length) back[day] = list;
        else delete back[day];
      }
      return { ...s, days: back };
    });
  };
  const addCheck = (day: string, item: DayCheck) => setChecks(day, [...kept(day), inWork(item)]);
  const removeCheck = (day: string, item: DayCheck) => {
    if (item.ask) return changeAsk(item, () => null, `‘${item.text}’ 수정 요청을 삭제했어요`);
    const was = kept(day);
    const id = item.id;
    const at = was.findIndex((c) => c.id === id);
    if (item.auto && sched) {
      // 자동 할 일: 다시 채우지 않게 적어 둬요
      const key = item.auto;
      save({ ...sched, days: { ...sched.days, ...(at < 0 ? {} : { [day]: was.filter((c) => c.id !== id) }) }, skip: [...(sched.skip ?? []), key] });
      undoable(drawer.id, `‘${item.text}’ 할 일을 삭제했어요`, (s) => ({ ...s, skip: (s.skip ?? []).filter((k) => k !== key), ...(at < 0 ? {} : { days: { ...s.days, [day]: putAt(s.days[day] ?? [], at, was[at]) } }) }));
      return;
    }
    if (at < 0) return;
    setChecks(day, was.filter((c) => c.id !== id));
    undoable(drawer.id, `‘${was[at].text}’ 할 일을 삭제했어요`, (s) => ({ ...s, days: { ...s.days, [day]: putAt(s.days[day] ?? [], at, was[at]) } }));
  };
  const moveCheck = (from: string, to: string, item: DayCheck) => {
    if (item.ask) return from !== to && changeAsk(item, (l) => ({ ...l, due: to })); // 옮기면 기한이 바뀌어요
    if (!sched || from === to) return;
    const next = { ...sched.days, [from]: kept(from).filter((c) => c.id !== item.id), [to]: [...kept(to), item] };
    if (!next[from].length) delete next[from];
    save({ ...sched, days: next });
  };

  /** 드래그 중이면 그 기간으로 보여 줘요 */
  const rangeOf = (t: PlanTask, which: Which): DateRange | null =>
    live && live.kind !== "new" && live.taskId === t.id && live.which === which ? live.cur : t[which];

  // ⌨️ Delete = 고른 일 지우기 · Esc = 닫기
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest?.("input, textarea, select");
      if (e.key === "Escape") {
        setPending(null);
        setSelTask(null);
      }
      if (!typing && selTask && (e.key === "Delete" || e.key === "Backspace")) {
        e.preventDefault();
        removeTask(selTask);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  // ---------- 드래그 ----------
  const startDrag = (e: React.PointerEvent, d: Omit<Drag, "cur" | "moved">) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const first: Drag = { ...d, cur: d.orig ?? { start: d.anchor, end: d.anchor }, moved: false };
    dragRef.current = first;
    setLive(first);
    const move = (ev: PointerEvent) => {
      const g = dragRef.current;
      const at = dateAt(ev.clientX, ev.clientY);
      if (!g || !at) return;
      let cur = g.cur;
      if (g.kind === "new") cur = order(g.anchor, at);
      else if (g.orig && g.kind === "move") {
        const n = diff(g.anchor, at);
        cur = { start: addDays(g.orig.start, n), end: addDays(g.orig.end, n) };
      } else if (g.orig && g.kind === "start") cur = { start: at <= g.orig.end ? at : g.orig.end, end: g.orig.end };
      else if (g.orig && g.kind === "end") cur = { start: g.orig.start, end: at >= g.orig.start ? at : g.orig.start };
      const moved = g.moved || at !== g.anchor;
      if (cur.start === g.cur.start && cur.end === g.cur.end && moved === g.moved) return;
      dragRef.current = { ...g, cur, moved };
      setLive(dragRef.current);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      const g = dragRef.current;
      dragRef.current = null;
      setLive(null);
      if (!g) return;
      if (g.kind === "new") {
        if (g.row) {
          if (g.moved) moveDates(g.row.taskId, g.row.which, g.cur);
          else setSelTask(g.row.taskId);
        } else if (!g.moved) {
          setSelDay(g.anchor); // 누르기만 = 그날 체크리스트
          setSelTask(null);
        } else {
          openNew(g.cur);
          setNewName("");
        }
        return;
      }
      if (g.taskId && g.which) {
        if (g.moved) moveDates(g.taskId, g.which, g.cur);
        setSelTask(g.taskId);
      }
    };
    const cancel = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      dragRef.current = null;
      setLive(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  };

  const barDown = (e: React.PointerEvent, t: PlanTask, which: Which, kind: Drag["kind"]) => {
    const r = t[which];
    const at = dateAt(e.clientX, e.clientY);
    if (!r || !at) return;
    startDrag(e, { kind, anchor: at, taskId: t.id, which, orig: r });
  };

  // ---------- 달 ----------
  const first = parse(month);
  const y = first.getFullYear();
  const m = first.getMonth();
  const monthDays = new Date(y, m + 1, 0).getDate();
  const monthEnd = addDays(month, monthDays - 1);
  const goMonth = (n: number) => setMonth(iso(new Date(y, m + n, 1)));
  const inPeriod = (d: string) =>
    (!!drawer.periodStart || !!drawer.periodEnd) && (!drawer.periodStart || d >= drawer.periodStart) && (!drawer.periodEnd || d <= drawer.periodEnd);

  if (!sched) return <Loading shape="rows" label="일정 불러오는 중" />;

  const sel = tasks.find((t) => t.id === selTask) ?? null;
  // 🗂 고른 업무가 이 달에만 없으면 있는 달을 알려요 (텅 빈 달력으로 끝나지 않게). 앞으로 올 것 먼저, 없으면 가장 최근 것
  const spots = work && view !== "todo" ? [...shown.flatMap((t) => [t.plan, t.actual].flatMap((r) => (r ? [r] : []))), ...shownRows.filter((r) => !isNoDue(r)).map((r) => ({ start: r.day, end: r.day }))] : [];
  const starts = spots.map((r) => r.start).sort();
  const away = spots.length && !spots.some((r) => touches(r, month, monthEnd)) ? (starts.find((d) => d > monthEnd) ?? starts.at(-1)!) : null;
  const seg = (on: boolean) =>
    `min-h-9 rounded-lg px-3 text-sm pointer-coarse:min-h-11 ${on ? "bg-selected font-semibold text-selected" : "text-secondary hover:bg-hover hover:text-primary"}`;

  return (
    <div className="flex flex-col gap-3">
      {/* 프로젝트 상태는 맨 위 제목 옆 하나로 (2026-12-25 일정 시안: 두 번 나오던 것 정리) */}
      {/* 머리: 달 넘기기 · 보기 바꾸기 */}
      <div className="flex flex-wrap items-center gap-2">
        {view === "todo" ? (
          <>
            <p className="text-lg font-semibold">할 일 모아 보기</p>
            {drawer.sample && <span className={`${BADGE.sm} shrink-0 bg-selected text-selected`}>예시 일정</span>}
          </>
        ) : (<>
        {/* 2026-12-25 일정 시안: 큰 달 이름 · 작은 ‹ › · [오늘] 글자 단추 */}
        <p className="mr-1 text-xl font-bold" aria-live="polite">
          {y}년 {m + 1}월
        </p>
        {drawer.sample && <span className={`${BADGE.sm} shrink-0 bg-selected text-selected`}>예시 일정</span>}
        <button type="button" aria-label="지난달" onClick={() => goMonth(-1)} className="grid h-9 w-9 place-items-center rounded-lg text-secondary hover:bg-hover pointer-coarse:h-11 pointer-coarse:w-11">
          <Icon name="prev" />
        </button>
        <button type="button" aria-label="다음 달" onClick={() => goMonth(1)} className="grid h-9 w-9 place-items-center rounded-lg text-secondary hover:bg-hover pointer-coarse:h-11 pointer-coarse:w-11">
          <Icon name="next" />
        </button>
        <button
          type="button"
          onClick={() => {
            setMonth(today.slice(0, 7) + "-01");
            setSelDay(today);
          }}
          className="min-h-9 rounded-lg px-2.5 text-sm text-secondary hover:bg-hover pointer-coarse:min-h-11"
        >
          오늘
        </button>
        </>)}
        <div className="ml-auto flex gap-0.5 max-sm:ml-0" role="group" aria-label="일정 보기">
          <button type="button" aria-pressed={view === "month"} onClick={() => setView("month")} className={seg(view === "month")}>
            <Icon name="cal" /> 달력
          </button>
          <button type="button" aria-pressed={view === "gantt"} onClick={() => setView("gantt")} className={seg(view === "gantt")}>
            <Icon name="chart" /> 타임라인
          </button>
          <button type="button" aria-pressed={view === "todo"} onClick={() => setView("todo")} className={seg(view === "todo")}>
            <Icon name="select" /> 할 일
          </button>
        </div>
      </div>
      <WorkTabs works={worksOf(sched)} onAdd={addWork} onRename={renameWork} onRemove={removeWork} work={work} onPick={pickWork} said={work ? `일정 ${shown.length}개 · 할 일 ${shownRows.length}개` : ""} />
      {work && !shown.length && !shownRows.length && (
        <p className={`${NOTICE.info} flex flex-wrap items-center gap-x-2`}>
          <span>
          {drawer.sample ? (
            <>
              <span className={`${BADGE.sm} mr-2 bg-surface text-selected`}>예시</span>
              이 예시에는 ‘{workName(work)}’ 일정이 없어요.{work in WORK_LIKE && ` 이런 일을 넣어요: ${WORK_LIKE[work as StepKind]}`}
            </>
          ) : (
            `‘${workName(work)}’ 일정이 아직 없어요. 전체에서 일정을 눌러 업무를 고르면 여기에도 보여요.`
          )}
          </span>
          <button type="button" onClick={() => pickWork(null)} className="min-h-9 rounded-lg px-2 font-medium text-selected hover:underline pointer-coarse:min-h-11">
            전체 보기
          </button>
        </p>
      )}
      {away && (
        <p className={`${NOTICE.info} flex flex-wrap items-center gap-x-2`}>
          ‘{workName(work!)}’ 일정은 {Number(away.slice(5, 7))}월에 있어요.
          <button type="button" onClick={() => setMonth(away.slice(0, 7) + "-01")} className="min-h-9 rounded-lg px-2 font-medium text-selected hover:underline pointer-coarse:min-h-11">
            {Number(away.slice(5, 7))}월 보기
          </button>
        </p>
      )}
      {view === "todo" ? (
        <TodoBoard
          rows={shownRows}
          tasks={shown}
          today={today}
          auto={!sched.noAuto}
          titleOf={dayTitle}
          ideasOf={ideasOf}
          onAuto={(on) => save({ ...sched, noAuto: !on, ...(on ? { skip: [] } : {}) })}
          onAdd={addCheck}
          onAddTask={(n) => addTask(n, null, null)}
          onPatch={patchCheck}
          onMove={moveCheck}
          onRemove={removeCheck}
          onStates={changeStates}
          picks={picks}
          drawerId={drawer.id}
          focus={focusTodo}
        />
      ) : (<>
      <p className="flex flex-wrap items-center gap-y-1 text-xs text-tertiary" title="막대를 끌어 옮기고 양 끝으로 늘려요 · 날짜를 누르면 그날 체크리스트">
        {/* 사용성 평가 U-20 · U-21: 막대 = 일정, 날짜 칸 표시 = 할 일 · 말을 하나로 · 끌기 말고 버튼도 */}
        <button type="button" onClick={() => openNew({ start: selDay, end: selDay })} className="mr-2 min-h-9 rounded-lg px-2 text-sm font-medium text-selected hover:bg-selected pointer-coarse:min-h-11">
          ＋ 일정 추가
        </button>
        <span className="max-sm:hidden">날짜를 끌어서도 추가해요</span>
        <span className="ml-2 inline-flex items-center gap-1">
          <PlanMark which="plan" color="#737373" /> 계획
          <span className="ml-1 inline-flex"><PlanMark which="actual" color="#737373" /></span> 실제
        </span>
        {view === "month" && monthStates.length > 0 && (
          <span className="ml-3 inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>할 일:</span>
            {monthStates.map(([k, name]) => (
              <span key={k} className="inline-flex items-center gap-0.5">
                <StateIcon state={k} size={12} bright /> {name}
              </span>
            ))}
          </span>
        )}
      </p>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1" onPointerDownCapture={() => ((tapped.current = true), window.setTimeout(() => (tapped.current = false), 1500))}>
          {view === "month" ? (
            <MonthGrid
              month={month}
              monthEnd={monthEnd}
              today={today}
              selDay={selDay}
              selTask={selTask}
              fresh={fresh}
              tasks={shown}
              days={days}
              live={live}
              rangeOf={rangeOf}
              inPeriod={inPeriod}
              hasPeriod={!!drawer.periodStart || !!drawer.periodEnd}
              onCellDown={(e, d) => startDrag(e, { kind: "new", anchor: d })}
              onBarDown={barDown}
            />
          ) : (
            <Gantt
              month={month}
              monthDays={monthDays}
              today={today}
              selDay={selDay}
              selTask={selTask}
              fresh={fresh}
              tasks={shown}
              live={live}
              rangeOf={rangeOf}
              inPeriod={inPeriod}
              hasPeriod={!!drawer.periodStart || !!drawer.periodEnd}
              onRowDown={(e, d, row) => startDrag(e, { kind: "new", anchor: d, row })}
              onNewDown={(e, d) => startDrag(e, { kind: "new", anchor: d })}
              onBarDown={barDown}
              onPickTask={setSelTask}
              onAddNew={() => openNew({ start: today, end: today })}
              onPickDay={(d) => {
                setSelDay(d);
                setSelTask(null);
              }}
            />
          )}
        </div>

        {/* 옆 칸: 고른 일 고치기 또는 하루 체크리스트 */}
        <aside id="plan-side" className="w-full shrink-0 scroll-mt-4 rounded-2xl border border-default bg-white p-4 lg:sticky lg:top-4 lg:w-72">
          {sel ? (
            <TaskEditor works={worksOf(sched)} kind={typed.find((t) => t.id === sel.id)?.steps ?? null} canSteps={!sched.noAuto} task={sel} today={today} rows={rows.filter((r) => r.item.taskId === sel.id)} ideas={ideasOf(today, sel.id)} onTodo={patchCheck} onStates={changeStates} onAdd={addCheck} onPatch={(p) => (p.plan !== undefined ? moveDates(sel.id, "plan", p.plan) : p.actual !== undefined ? moveDates(sel.id, "actual", p.actual) : patchTask(sel.id, p))} onRemove={() => removeTask(sel.id)} onClose={() => setSelTask(null)} picks={picks} drawerId={drawer.id} />
          ) : (
            <DayPanel key={selDay} day={selDay} tasks={shown} rows={shownRows.filter((r) => r.day === selDay && !isNoDue(r))} ideas={ideasOf(selDay)} onAdd={(c) => addCheck(selDay, c)} onPatch={(c) => patchCheck(selDay, c)} onRemove={(c) => removeCheck(selDay, c)} onPickTask={setSelTask} picks={picks} drawerId={drawer.id} />
          )}
        </aside>
      </div>
      </>)}

      {/* 드래그한 기간 → 새 일 또는 있는 일에 넣기 */}
      {pending && (
        <div className="fixed inset-x-0 bottom-4 z-40 mx-auto w-[min(26rem,calc(100%-1.5rem))] rounded-2xl border border-default bg-white p-4 shadow-xl max-sm:bottom-20" role="dialog" aria-label="기간에 일 추가">
          <div className="mb-2 flex items-center gap-2">
            <p className="font-semibold"><Icon name="pin" /> {rangeText(pending.range)}</p>
            <span className="text-xs text-tertiary">{diff(pending.range.start, pending.range.end) + 1}일</span>
            <div className="ml-auto flex gap-0.5 rounded-full bg-muted p-0.5" role="group" aria-label="계획 또는 실제">
              <button type="button" aria-pressed={pending.which === "plan"} onClick={() => setPending({ ...pending, which: "plan" })} className={seg(pending.which === "plan")}>
                ◻ 계획
              </button>
              <button type="button" aria-pressed={pending.which === "actual"} onClick={() => setPending({ ...pending, which: "actual" })} className={seg(pending.which === "actual")}>
                ■ 실제
              </button>
            </div>
            <CloseX onClose={() => setPending(null)} className="-mr-2" />
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addTask(newName, pending.which, pending.range, newSteps ? (newWork ?? STEP_KINDS[0][0]) : newWork, newSteps && !newWork?.startsWith("w:"));
              setPending(null);
            }}
          >
            <input
              autoFocus
              aria-label="새 일정 이름"
              value={newName}
              maxLength={30}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="무엇을 하나요? (예: 시안 작업)"
              className="min-w-0 flex-1 rounded-lg border border-control px-3 py-2 text-base outline-none focus:border-strong sm:text-sm"
            />
            <button type="submit" className="shrink-0 rounded-lg bg-action px-3 py-2 text-sm font-medium text-on-action hover:bg-action-hover">
              ＋ 일정 추가
            </button>
          </form>
          <div className="mt-3">
            <WorkPick works={worksOf(sched)} work={newWork} onWork={setNewWork} />
            {!sched.noAuto && <StepsCheck work={newWork} on={newSteps} onChange={(on) => (setNewSteps(on), on && !newWork && setNewWork(STEP_KINDS[0][0]))} />}
          </div>
          {shown.length > 0 && (
            <div className="mt-3">
              <p className="mb-1 text-xs text-tertiary">또는 있는 일의 {pending.which === "plan" ? "계획" : "실제"}으로:</p>
              <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                {shown.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      patchTask(t.id, { [pending.which]: pending.range });
                      drawNew(t.id);
                      setSelTask(t.id);
                      setPending(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-default px-2.5 py-1 text-xs hover:border-hover"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ background: colorOf(t.color) }} aria-hidden />
                    {t.name}
                    {t[pending.which] && <span className="text-tertiary">(바꾸기)</span>}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button type="button" onClick={() => setPending(null)} className="mt-3 text-sm text-tertiary hover:underline">
            취소
          </button>
        </div>
      )}
    </div>
  );
}

/** 🗂 업무 탭 (D385 · 사용자: "각각 탭선택하면 해당 되는 거보이고 전체보기도"). 달력 · 타임라인 · 할 일이 같이 걸러져요 */
function WorkTabs({ works, work, said, onPick, onAdd, onRename, onRemove }: { works: [WorkKind, string][]; work: WorkKind | null; said: string; onPick: (k: WorkKind | null) => void; onAdd: (name: string) => void; onRename: (from: string, to: string) => void; onRemove: (name: string) => void }) {
  const [form, setForm] = useState<"add" | "rename" | null>(null);
  const [text, setText] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const mine = work?.startsWith("w:") ? work.slice(2) : null; // 직접 만든 업무를 보고 있어요
  const name = text.trim();
  const taken = form === "rename" && name !== mine && works.some(([, n]) => n === name); // 있는 이름으로는 못 바꿔요 (추가는 그 탭으로 가요)
  const open = (kind: "add" | "rename") => {
    setForm(kind);
    setText(kind === "rename" ? (mine ?? "") : "");
  };
  const shut = () => {
    setForm(null);
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.focus()); // 하던 탭으로
  };
  return (
    <div ref={box}>
      <div className="flex flex-wrap items-center gap-x-5 border-b border-default max-sm:gap-x-1">
        <div role="group" aria-label="업무별로 보기" className="contents">
          {([[null, "전체"], ...works] as [WorkKind | null, string][]).map(([k, n]) => (
            <button
              key={k ?? "all"}
              type="button"
              aria-pressed={work === k}
              onClick={() => (setForm(null), onPick(k))}
              className={`-mb-px min-h-10 whitespace-nowrap border-b-2 px-1 text-sm outline-none focus-visible:rounded focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:min-h-11 pointer-coarse:min-w-11 ${work === k ? "border-selected font-semibold text-primary" : "border-transparent text-tertiary hover:text-primary"}`}
            >
              {n}
            </button>
          ))}
        </div>
        {works.length - STEP_KINDS.length < WORKS_MAX && (
          <button type="button" aria-label="업무 추가" title="업무 추가" aria-expanded={form === "add"} onClick={() => (form === "add" ? shut() : open("add"))} className="grid h-9 w-9 place-items-center rounded-lg text-secondary hover:bg-hover pointer-coarse:h-11 pointer-coarse:w-11">
            ＋
          </button>
        )}
        {mine && !form && (
          <span className="ml-auto flex">
            <button type="button" onClick={() => open("rename")} className={BTN_TEXT_SM}>이름 바꾸기</button>
            <button type="button" aria-label={`${mine} 업무 삭제`} onClick={() => onRemove(mine)} className={BTN_TEXT_SM}>삭제</button>
          </span>
        )}
      </div>
      {form && (
        <form
          className="flex flex-wrap items-center gap-2 pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name || taken) return;
            if (form === "add") onAdd(name);
            else onRename(mine!, name);
            shut();
          }}
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            e.stopPropagation();
            shut();
          }}
        >
          <input autoFocus aria-label={form === "add" ? "새 업무 이름" : "업무 이름"} aria-invalid={taken} aria-describedby={taken ? "work-taken" : undefined} value={text} maxLength={WORK_LEN} onChange={(e) => setText(e.target.value)} placeholder="예: 마케팅" className={`${FIELD} w-40 text-base sm:text-sm`} />
          <button type="submit" disabled={!name || taken} className={BTN_SUB_SM}>{form === "add" ? "추가" : "바꾸기"}</button>
          <button type="button" onClick={shut} className={BTN_TEXT_SM}>취소</button>
          {taken && <FieldError id="work-taken" text="이미 있는 이름이에요" />}
        </form>
      )}
      <span className="sr-only" role="status">{said}</span>
    </div>
  );
}

/** 🗂 업무 고르기 (D385) */
function WorkPick({ works, work, onWork }: { works: [WorkKind, string][]; work: WorkKind | null /* 아직 안 정함 */; onWork: (k: WorkKind) => void }) {
  return (
    <div>
      <p className="mb-1 text-xs text-tertiary" aria-hidden>업무</p>
      <div className={`${SEG} max-w-sm flex-wrap`} role="group" aria-label="업무">
        {works.map(([k, name]) => (
          <button key={k} type="button" aria-pressed={work === k} onClick={() => onWork(k)} className={`${SEG_ITEM} max-w-full flex-[1_0_auto] truncate !px-1 outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:!h-11 ${work === k ? SEG_ON : `${SEG_OFF} hover:text-primary`}`}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** ☑ 기본 할 일은 고른 일정에만 (D363). 빼도 완료 표시는 남아 있어서, 다시 넣으면 그대로 돌아와요. 직접 만든 업무는 정해진 것이 없어 안 보여요 */
function StepsCheck({ work, on, onChange }: { work: WorkKind | null; on: boolean; onChange: (on: boolean) => void }) {
  const list = stepsOf({ steps: work ?? undefined });
  if (!list.length) return null;
  return (
    <div className="mt-1">
      <label className="flex min-h-9 w-fit cursor-pointer items-center gap-x-2 text-sm text-secondary pointer-coarse:min-h-11">
        <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-selected" />
        기본 할 일 3개 넣기
      </label>
      {on && <p className="text-xs text-tertiary" role="status">{list.map(([, text]) => text).join(" · ")}</p>}
    </div>
  );
}

// ---------- 막대 ----------
function Bar({
  task,
  which,
  range,
  left,
  width,
  top,
  height,
  openL,
  openR,
  selected,
  label,
  draw,
  onDown,
}: {
  task: PlanTask;
  which: Which;
  range: DateRange;
  left: string;
  width: string;
  top: number;
  height: number;
  openL?: boolean; // 앞 주에서 이어져 와요 (끝 손잡이 없음)
  openR?: boolean;
  selected: boolean;
  label: boolean;
  draw?: number; // 방금 만든 일정: 몇 번째 주 줄인지 (앞줄이 다 그려진 뒤 이어서)
  onDown: (e: React.PointerEvent, kind: Drag["kind"]) => void;
}) {
  const plan = which === "plan";
  const color = colorOf(task.color);
  return (
    <div
      role="button"
      aria-label={`${task.name} ${plan ? "계획" : "실제"} ${rangeText(range)}`}
      title={`${task.name} · ${plan ? "◻ 계획" : "■ 실제"} ${rangeText(range)}`}
      onPointerDown={(e) => onDown(e, "move")}
      className={`absolute z-10 flex cursor-grab touch-none items-center overflow-hidden px-1.5 text-[13px] leading-none text-primary select-none ${selected ? "font-semibold" : "font-medium"} ${plan ? "" : FILL} active:cursor-grabbing ${draw === undefined ? "" : "bar-draw"} ${
        openL ? "" : "rounded-l-md"
      } ${openR ? "" : "rounded-r-md"}`}
      style={{
        left,
        width,
        top,
        height,
        animationDelay: draw ? `${draw * 420}ms` : undefined,
        // 형광펜처럼 연하게 (D384). 고른 막대도 검정 대신 같은 색을 조금만 짙게
        ...(plan ? { background: softPlan(color) } : fillVars(color)),
        border: plan ? `1.5px dashed ${softDash(color)}` : undefined,
        outline: selected ? `2px solid ${softEdge(color)}` : undefined,
        outlineOffset: selected ? -1 : undefined,
      }}
    >
      {label && <span className="truncate">{task.name}</span>}
      {!openL && (
        <span aria-hidden onPointerDown={(e) => onDown(e, "start")} className="absolute inset-y-0 left-0 w-3 cursor-ew-resize rounded-l-md hover:bg-black/20" />
      )}
      {!openR && (
        <span aria-hidden onPointerDown={(e) => onDown(e, "end")} className="absolute inset-y-0 right-0 w-3 cursor-ew-resize rounded-r-md hover:bg-black/20" />
      )}
    </div>
  );
}

// ---------- 📅 한 달 ----------
type GridProps = {
  today: string;
  selDay: string;
  selTask: string | null;
  fresh: string | null; // 방금 만든 일정
  tasks: PlanTask[];
  live: Drag | null;
  rangeOf: (t: PlanTask, w: Which) => DateRange | null;
  inPeriod: (d: string) => boolean;
  hasPeriod: boolean; // 프로젝트 기간을 정했는지 — 정했을 때만 기간 밖을 흐리게
  onBarDown: (e: React.PointerEvent, t: PlanTask, w: Which, kind: Drag["kind"]) => void;
};

const BAR = 20; // 막대 두께 (글자 13px가 들어가게, 2026-12-27 시안)
const LANE = 26; // 일 하나 = 막대 20 + 틈 (달력은 한 일에 막대 하나)
function MonthGrid({
  month,
  monthEnd,
  days,
  onCellDown,
  ...g
}: GridProps & {
  month: string;
  monthEnd: string;
  days: Record<string, DayCheck[]>;
  onCellDown: (e: React.PointerEvent, d: string) => void;
}) {
  const start = addDays(month, -parse(month).getDay());
  const weeks = Math.ceil((diff(start, monthEnd) + 1) / 7);
  return (
    <div className="overflow-hidden bg-white">
      <div className="grid grid-cols-7 border-b border-default text-xs text-tertiary">
        {WEEK.map((w) => (
          <div key={w} className="px-2 py-2">
            {w}
          </div>
        ))}
      </div>
      {Array.from({ length: weeks }, (_, wi) => {
        const w0 = addDays(start, wi * 7);
        const w6 = addDays(w0, 6);
        const lanes = g.tasks.filter((t) => (g.rangeOf(t, "actual") ? touches(g.rangeOf(t, "actual"), w0, w6) : touches(g.rangeOf(t, "plan"), w0, w6)));
        const ghost = g.live?.kind === "new" && !g.live.row && g.live.moved && touches(g.live.cur, w0, w6) ? g.live.cur : null;
        // 빈 주는 낮게 (U-18): 막대도 할 일도 없으면 56
        const busy = lanes.length > 0 || !!ghost || Array.from({ length: 7 }, (_, i) => days[addDays(w0, i)]?.length).some(Boolean);
        const height = Math.max(busy ? 96 : 56, 26 + (lanes.length + (ghost ? 1 : 0)) * LANE + 20);
        // 폰은 칸이 좁아 아이콘이 한 줄에 2개까지: 줄이 늘면 그만큼 칸을 키워 막대에 안 가려지게
        const more = Math.ceil(Math.max(1, ...Array.from({ length: 7 }, (_, i) => new Set((days[addDays(w0, i)] ?? []).map(stateOf)).size)) / 2) - 1;
        // 여러 주에 걸친 일정은 윗주부터 이어서 그려요
        const drawAt = (id: string, r: DateRange) => (g.fresh === id ? Math.max(0, Math.floor(diff(r.start < start ? start : r.start, w0) / 7 + 0.99)) : undefined);
        const pos = (r: DateRange) => {
          const s = r.start < w0 ? w0 : r.start;
          const e = r.end > w6 ? w6 : r.end;
          return { left: `calc(${(diff(w0, s) / 7) * 100}% + 2px)`, width: `calc(${((diff(s, e) + 1) / 7) * 100}% - 4px)`, openL: r.start < w0, openR: r.end > w6 };
        };
        return (
          <div key={w0} className="relative border-b border-subtle last:border-b-0 max-md:[--wrap:1]" style={{ height: more ? `calc(${height}px + var(--wrap, 0) * ${more * 16}px)` : height }}>
            {/* 날짜 칸 (드래그 받는 곳) */}
            <div className="absolute inset-0 grid grid-cols-7">
              {Array.from({ length: 7 }, (_, di) => {
                const d = addDays(w0, di);
                const out = d.slice(0, 7) !== month.slice(0, 7);
                const list = days[d] ?? [];
                return (
                  <div
                    key={d}
                    data-date={d}
                    onPointerDown={(e) => onCellDown(e, d)}
                    className={`relative cursor-cell touch-pan-y select-none ${d === g.today ? "ring-1 ring-today ring-inset" : ""} ${g.selDay === d && d !== g.today ? "bg-info" : g.hasPeriod && !g.inPeriod(d) ? "bg-off-period" : ""}`}
                  >
                    <span
                      className={`absolute top-1 left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs ${
                        d === g.today ? "bg-surface font-bold text-selected ring-1 ring-today" : out ? "text-tertiary" : "text-secondary"
                      }`}
                    >
                      {Number(d.slice(8))}
                    </span>
                    {list.length > 0 && (
                      <span className="absolute right-1 bottom-1">
                        <StateDots list={list} />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            {/* 일 막대: 위 계획 · 아래 실제 */}
            {lanes.map((t, li) => {
              const top = 26 + li * LANE;
              const p = g.rangeOf(t, "plan");
              const a = g.rangeOf(t, "actual");
              const sel = g.selTask === t.id;
              return (
                <div key={t.id}>
                  {/* 한 일에 막대 하나 (2026-12-25 일정 시안 · 사용자 "이 부분도"): 실제가 있으면 실제, 아직이면 계획(점선) · 둘 비교는 타임라인에서 */}
                  {a && touches(a, w0, w6)
                    ? (() => {
                        const q = pos(a);
                        return <Bar task={t} which="actual" draw={drawAt(t.id, a)} range={a} {...q} top={top} height={BAR} selected={sel} label onDown={(e, k) => g.onBarDown(e, t, "actual", k)} />;
                      })()
                    : !a && p && touches(p, w0, w6) && (() => {
                        const q = pos(p);
                        return <Bar task={t} which="plan" draw={drawAt(t.id, p)} range={p} {...q} top={top} height={BAR} selected={sel} label onDown={(e, k) => g.onBarDown(e, t, "plan", k)} />;
                      })()}
                </div>
              );
            })}
            {ghost && (
              <div
                className="pointer-events-none absolute z-10 rounded-md border-2 border-dashed border-control bg-press"
                style={{ ...pos(ghost), top: 26 + lanes.length * LANE, height: BAR }}
              >
                {g.live!.cur.end <= w6 && <GhostSpan range={g.live!.cur} />}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------- 📊 타임라인 ----------
function Gantt({
  month,
  monthDays,
  onRowDown,
  onNewDown,
  onPickTask,
  onPickDay,
  onAddNew,
  ...g
}: GridProps & {
  month: string;
  monthDays: number;
  onRowDown: (e: React.PointerEvent, d: string, row: { taskId: string; which: Which }) => void;
  onNewDown: (e: React.PointerEvent, d: string) => void;
  onPickTask: (id: string) => void;
  onPickDay: (d: string) => void;
  onAddNew: () => void;
}) {
  const dates = Array.from({ length: monthDays }, (_, i) => addDays(month, i));
  const last = dates[dates.length - 1];
  const pos = (r: DateRange) => {
    const s = r.start < month ? month : r.start;
    const e = r.end > last ? last : r.end;
    return { left: `${diff(month, s) * DAY_W + 2}px`, width: `${(diff(s, e) + 1) * DAY_W - 4}px`, openL: r.start < month, openR: r.end > last };
  };
  const cells = (row?: { taskId: string }, onDown?: (e: React.PointerEvent, d: string) => void) =>
    dates.map((d) => {
      const wd = parse(d).getDay();
      return (
        <div
          key={d}
          data-date={d}
          onPointerDown={onDown ? (e) => onDown(e, d) : undefined}
          className={`h-full shrink-0 touch-pan-y border-r border-subtle ${onDown ? "cursor-cell" : ""} ${
            d === g.today ? "bg-info" : g.hasPeriod ? (g.inPeriod(d) ? "" : "bg-off-period") : wd === 0 || wd === 6 ? "bg-page" : ""
          }`}
          style={{ width: DAY_W }}
          data-row={row?.taskId}
        />
      );
    });
  const ghost = g.live?.kind === "new" && g.live.moved ? g.live : null;
  // 오늘이 가운데 오게 열어요 (사용성 평가 U-19)
  const scroller = useRef<HTMLDivElement>(null);
  const today = g.today;
  useEffect(() => {
    const el = scroller.current;
    if (!el || today < month || today > last) return;
    el.scrollLeft = Math.max(0, (diff(month, today) + 0.5) * DAY_W - el.clientWidth / 2);
  }, [month, last, today]);
  return (
    <div className="flex overflow-hidden rounded-2xl border border-default bg-white">
      {/* 왼쪽: 일 이름 */}
      <div className="w-28 shrink-0 border-r border-default sm:w-36">
        <div className="h-9 border-b border-default bg-page" />
        {g.tasks.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onPickTask(t.id)}
            className={`flex h-10 w-full items-center gap-1.5 border-b border-subtle px-2 text-left text-sm ${g.selTask === t.id ? "bg-page font-semibold" : "hover:bg-hover"}`}
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorOf(t.color) }} aria-hidden />
            <span className="truncate">{t.name}</span>
            {/* 줄 위 반쪽 = 계획 · 아래 반쪽 = 실제 (7-2) */}
            <span aria-hidden className="ml-auto flex shrink-0 flex-col text-right text-[10px] leading-[16px] text-tertiary">
              <span>계획</span>
              <span>실제</span>
            </span>
          </button>
        ))}
        {/* 오늘 하루짜리 계획으로 시작해서 이름을 적어요. 기간은 막대를 끌어 바꿔요 (7-2) */}
        <div className="flex h-10 items-center px-1">
          <button type="button" onClick={onAddNew} className="relative h-8 rounded-lg px-2 text-xs font-medium text-secondary hover:bg-hover after:absolute after:inset-x-0 after:-inset-y-1.5 sm:after:hidden">
            ＋ 일정 추가
          </button>
        </div>
      </div>
      {/* 오른쪽: 날짜 */}
      <div ref={scroller} className="min-w-0 flex-1 overflow-x-auto">
        <div style={{ width: monthDays * DAY_W }}>
          <div className="flex h-9 border-b border-default bg-page">
            {dates.map((d) => {
              const wd = parse(d).getDay();
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onPickDay(d)}
                  className={`flex shrink-0 flex-col items-center justify-center border-r border-subtle text-[10px] leading-tight ${wd === 0 ? "text-rose-700" : wd === 6 ? "text-blue-700" : "text-tertiary"} ${
                    g.selDay === d ? "bg-selected font-bold !text-selected" : d === g.today ? "font-bold !text-selected" : ""
                  }`}
                  style={{ width: DAY_W }}
                  aria-label={dayTitle(d)}
                >
                  <span className={d === g.today ? "" : "font-medium"}>{Number(d.slice(8))}</span>
                  <span>{WEEK[wd]}</span>
                </button>
              );
            })}
          </div>
          {g.tasks.map((t) => {
            const p = g.rangeOf(t, "plan");
            const a = g.rangeOf(t, "actual");
            const sel = g.selTask === t.id;
            const gh = ghost?.row?.taskId === t.id ? ghost : null;
            return (
              <div key={t.id} className="relative h-10 border-b border-subtle">
                <div className="absolute inset-0 flex">
                  {cells({ taskId: t.id }, (e, d) => {
                    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
                    onRowDown(e, d, { taskId: t.id, which: e.clientY < box.top + box.height / 2 ? "plan" : "actual" });
                  })}
                </div>
                {p && touches(p, month, last) && (
                  <Bar task={t} which="plan" draw={g.fresh === t.id ? 0 : undefined} range={p} {...pos(p)} top={5} height={14} selected={sel} label={false} onDown={(e, k) => g.onBarDown(e, t, "plan", k)} />
                )}
                {a && touches(a, month, last) && (
                  <Bar task={t} which="actual" draw={g.fresh === t.id ? 0 : undefined} range={a} {...pos(a)} top={23} height={12} selected={sel} label={false} onDown={(e, k) => g.onBarDown(e, t, "actual", k)} />
                )}
                {gh?.row && touches(gh.cur, month, last) && (
                  <div
                    className="pointer-events-none absolute z-10 rounded-md border-2 border-dashed border-control bg-press"
                    style={{ left: pos(gh.cur).left, width: pos(gh.cur).width, top: gh.row.which === "plan" ? 5 : 23, height: gh.row.which === "plan" ? 14 : 12 }}
                  >
                    <GhostSpan range={gh.cur} />
                  </div>
                )}
              </div>
            );
          })}
          {/* 맨 아래 빈 줄: 드래그 = 새 일 */}
          <div className="relative h-10">
            <div className="absolute inset-0 flex">{cells(undefined, onNewDown)}</div>
            {ghost && !ghost.row && touches(ghost.cur, month, last) && (
              <div
                className="pointer-events-none absolute z-10 rounded-md border-2 border-dashed border-control bg-press"
                style={{ left: pos(ghost.cur).left, width: pos(ghost.cur).width, top: 10, height: 18 }}
              >
                <GhostSpan range={ghost.cur} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- 옆 칸 ----------
function DateRow({
  label,
  range,
  onChange,
  onAdd,
}: {
  label: string;
  range: DateRange | null;
  onChange: (r: DateRange | null) => void;
  onAdd?: () => void;
}) {
  const field = "min-w-0 flex-1 rounded-lg border border-control px-2 py-1.5 text-sm outline-none focus:border-strong aria-invalid:border-error";
  // 거꾸로인 기간은 저장하지 않고 칸에만 둬요 (D384). 시작일부터 뒤로 옮길 때도 종료일까지 고치면 그때 한 번에 저장돼요
  const [draft, setDraft] = useState<DateRange | null>(null);
  const savedKey = `${range?.start}~${range?.end}`;
  const [lastKey, setLastKey] = useState(savedKey);
  if (lastKey !== savedKey) {
    setLastKey(savedKey);
    setDraft(null);
  }
  const now = draft ?? range;
  const errId = useId();
  const bad = !!now && isFlipped(now.start, now.end) && !isTyping(now.start, now.end);
  const edit = (p: Partial<DateRange>) => {
    if (!now) return;
    const next = { ...now, ...p };
    if (isTyping(next.start, next.end) || isFlipped(next.start, next.end)) return setDraft(next);
    setDraft(null);
    onChange(next);
  };
  const what = label.replace(/^\S+\s/, "");
  return (
    <div>
      <p className="mb-1 flex items-center text-xs font-medium text-tertiary">
        {label}
        {range && (
          <button type="button" onClick={() => onChange(null)} className="ml-auto font-normal text-tertiary hover:text-primary hover:underline">
            삭제
          </button>
        )}
      </p>
      {now ? (
        <div className="flex items-center gap-1.5">
          <input type="date" aria-label={`${what} 시작일`} value={now.start} onChange={(e) => e.target.value && edit({ start: e.target.value })} className={field} />
          <span className="text-tertiary">–</span>
          <input type="date" aria-label={`${what} 종료일`} aria-invalid={bad} aria-describedby={bad ? errId : undefined} value={now.end} min={now.start} onChange={(e) => e.target.value && edit({ end: e.target.value })} className={field} />
        </div>
      ) : (
        <button type="button" onClick={onAdd} className="text-sm text-secondary hover:underline">
          ＋ {label} 추가
        </button>
      )}
      <FieldError id={errId} text={bad ? END_FIRST : ""} />
    </div>
  );
}

/** 일정 색: 추천 8색 + [＋] 직접 고르기 (사용자: "사용자가 따로 지정하고 할 수 있게"). 색 만들기 창은 보드와 같은 것 */
function TaskColors({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  const { sets, on } = usePalettes();
  const [at, setAt] = useState<DOMRect | null>(null);
  const plus = useRef<HTMLButtonElement>(null);
  const mine = !TASK_COLORS.includes(value.toLowerCase()); // 직접 고른 색을 쓰는 중
  const dot = "focus-visible:!outline-focus relative h-6 w-6 shrink-0 rounded-full transition-transform hover:scale-110 pointer-coarse:after:absolute pointer-coarse:after:-inset-2.5 pointer-coarse:after:content-['']"; // 손가락은 44px까지 눌려요
  const picked = (c: string) => ({ ...fillVars(c), outline: `1.5px solid ${pickRing(c)}`, outlineOffset: 2 }); // 고른 색 테두리도 그 색으로
  const close = () => {
    setAt(null);
    requestAnimationFrame(() => plus.current?.focus());
  };
  return (
    <div className="flex flex-wrap gap-1.5 pointer-coarse:gap-5" role="group" aria-label="색">
      {PALETTE.map(([c, name]) => (
        <button key={c} type="button" title={name} aria-label={`${name} 색`} aria-pressed={value === c} onClick={() => onPick(c)} className={`${dot} ${FILL}`} style={value === c ? picked(c) : fillVars(c)} />
      ))}
      {mine && <button type="button" title={`내가 고른 색 ${value.toUpperCase()}`} aria-label={`내가 고른 색 ${value.toUpperCase()}`} aria-pressed onClick={() => plus.current?.click()} className={`${dot} ${FILL}`} style={picked(value)} />}
      <button ref={plus} type="button" title="색 직접 고르기" aria-label="색 직접 고르기" aria-haspopup="dialog" aria-expanded={!!at} onClick={() => plus.current && setAt(plus.current.getBoundingClientRect())} className={`${dot} grid place-items-center p-1 ring-1 ring-black/10`} style={{ background: RAINBOW }}>
        <span aria-hidden className="grid h-full w-full place-items-center rounded-full bg-surface text-xs leading-none text-primary">
          ＋
        </span>
      </button>
      {at && (
        <ColorMaker
          at={at}
          start={value}
          base={PALETTE}
          ink={false}
          label="일정 색 만들기"
          sets={sets}
          on={on}
          onClose={close}
          onUse={(c) => {
            onPick(c.toLowerCase());
            close();
          }}
        />
      )}
    </div>
  );
}

function TaskEditor({
  works,
  kind,
  canSteps,
  task,
  today,
  rows,
  ideas,
  onTodo,
  onStates,
  onAdd,
  onPatch,
  onRemove,
  onClose,
  picks,
  drawerId,
}: {
  picks: Pick[];
  drawerId: string;
  works: [WorkKind, string][];
  kind: WorkKind | null; // 지금 업무 (예시는 예시 기준)
  canSteps: boolean; // [자동으로 채우기]를 꺼 두면 고를 것이 없어요
  task: PlanTask;
  today: string;
  rows: Row[]; // 이 일(카테고리)의 할 일
  ideas: Idea[];
  onTodo: (day: string, c: DayCheck) => void;
  onStates: (rows: Row[], state: TodoState) => void;
  onAdd: (day: string, c: DayCheck) => void;
  onPatch: (p: Partial<PlanTask>) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(task.name);
  const [lastId, setLastId] = useState(task.id);
  if (lastId !== task.id) {
    setLastId(task.id);
    setName(task.name);
  }
  // 새 할 일의 날짜: 오늘, 오늘이 이 일의 기간 밖이면 가까운 끝
  const span = task.actual ?? task.plan;
  const list = [...rows].sort((a, b) => a.day.localeCompare(b.day));
  const pick = useTodoPick(list, onStates);
  const addOn = !span ? today : today < span.start ? span.start : today > span.end ? span.end : today;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 rounded-full" style={{ background: colorOf(task.color) }} aria-hidden />
        <p className="text-sm font-semibold">일정 수정</p>
        <button type="button" onClick={onClose} aria-label="닫기" className="ml-auto rounded-full px-2 text-tertiary hover:bg-hover hover:text-primary">
          ✕
        </button>
      </div>
      <input
        aria-label="일정 이름"
        value={name}
        maxLength={30}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => name.trim() && name !== task.name && onPatch({ name: name.trim() })}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className="rounded-lg border border-control px-3 py-2 text-base outline-none focus:border-strong sm:text-sm"
      />
      <TaskColors value={colorOf(task.color)} onPick={(color) => onPatch({ color })} />
      <WorkPick works={works} work={kind} onWork={(steps) => onPatch({ steps })} />
      <DateRow key={`${task.id}:plan`} label="◻ 계획" range={task.plan} onChange={(plan) => onPatch({ plan })} onAdd={() => onPatch({ plan: task.actual ?? { start: today, end: today } })} />
      <DateRow key={`${task.id}:actual`} label="■ 실제" range={task.actual} onChange={(actual) => onPatch({ actual })} onAdd={() => onPatch({ actual: task.plan ?? { start: today, end: today } })} />
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <p className="text-xs font-medium text-tertiary">할 일</p>
          <PickStart pick={pick} className="-mr-1.5" />
        </div>
        {rows.length > 0 && <Progress list={rows.map((r) => r.item)} wide />}
        <ul className="mt-1.5 flex flex-col">
          {list.map((r) => {
            const { day, item } = r;
            const due = dueLabel(r, today);
            return (
            <li key={item.id} {...holdRow(pick, item.id)} className={`text-sm ${pickRow(pick, item.id)}`}>
              <div inert={pick.on} className="flex items-center gap-1">
              {/* 아이콘을 누르면 모든 상태에서 골라요 (D385 · 사용자: "완료로 밖에 안바껴?") */}
              <StateMenu
                state={stateOf(item)}
                label={`${item.text} 진행 상황: ${stateName(stateOf(item))}`}
                face={<StateIcon state={stateOf(item)} size={16} bright />}
                onPick={(s) => onTodo(day, stamped(item, withState(item, s)))}
                className="-ml-1.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-11 pointer-coarse:w-11"
              />
              <span className={`min-w-0 truncate ${isOver(item) ? "text-tertiary line-through decoration-gray-400" : ""}`}>{item.text}</span>
              <span className={`ml-auto shrink-0 text-xs ${due.tone === "late" ? "text-rose-700" : due.tone === "soon" ? "text-blue-700" : "text-tertiary"}`}>{due.text}</span>
              </div>
              <PickMark pick={pick} item={item} />
            </li>
            );
          })}
        </ul>
        <PickBar pick={pick} />
        {canSteps && <StepsCheck work={task.steps ?? null} on={!task.noSteps} onChange={(on) => onPatch(on ? { noSteps: false, steps: task.steps ?? STEP_KINDS[0][0] } : { noSteps: true, steps: task.steps ?? "design" })} />}
        <QuickAdd key={task.id} ideas={ideas} tasks={[]} taskId={task.id} onAdd={(c) => onAdd(addOn, c)} />
      </div>
      {/* 🖼 이 일의 자료 (2026-12-25 사용자 "막대에 시안 사진 더하기"): 이 일에 담은 사진 · 레퍼런스 → 시안 → 최종본 순 */}
      {(() => {
        const ORDER: Record<string, number> = { ref: 0, confirm: 1, final: 2 };
        const mine = picks
          .filter((p) => p.taskId === task.id && p.thumb && !p.deletedAt)
          .sort((a, b) => (ORDER[a.stage ?? "ref"] ?? 3) - (ORDER[b.stage ?? "ref"] ?? 3) || a.createdAt.localeCompare(b.createdAt));
        if (!mine.length) return null;
        return (
          <div>
            <p className="mb-2 text-xs font-medium text-tertiary">이 일의 자료 {mine.length}</p>
            <div className="grid grid-cols-3 gap-2">
              {mine.slice(0, 6).map((p) => (
                <DayPic key={p.id} pick={p} drawerId={drawerId} />
              ))}
            </div>
            {mine.length > 6 && <p className="mt-1.5 text-xs text-tertiary">외 {mine.length - 6}개</p>}
          </div>
        );
      })()}
      {task.plan && task.actual && (
        <p className="text-xs text-tertiary">
          {(() => {
            const late = diff(task.plan.end, task.actual.end);
            return late > 0 ? `계획보다 ${late}일 늦게 끝났어요` : late < 0 ? `계획보다 ${-late}일 일찍 끝났어요` : "계획한 날에 끝났어요";
          })()}
        </p>
      )}
      <button type="button" onClick={onRemove} className="mt-1 w-fit rounded-lg px-2 py-1 text-sm text-secondary hover:bg-hover">
        <Icon name="trash" /> 일정 삭제
      </button>
      <p className="text-xs text-tertiary">막대를 고른 채 Delete 키로도 삭제해요</p>
    </div>
  );
}

/** 계획 · 실제 표시: 모서리가 둥근 정사각형. 계획은 점선, 실제는 꽉 찬 색 */
function PlanMark({ which, color }: { which: "plan" | "actual"; color: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden className="shrink-0">
      {which === "plan" ? (
        <rect x="1" y="1" width="12" height="12" rx="2.5" fill="none" stroke={color} strokeWidth="1.6" pathLength="80" strokeDasharray="6.4 3.6" strokeDashoffset="-3.2" />
      ) : (
        <rect x="0.5" y="0.5" width="13" height="13" rx="3" fill={color} />
      )}
    </svg>
  );
}

/** 이날 관련 자료 한 칸: 누르면 그 자료 크게 보기 */
function DayPic({ pick, drawerId }: { pick: Pick; drawerId: string }) {
  const url = useObjectUrl(pick.thumb);
  return (
    <Link href={`/drawer/${drawerId}?pick=${pick.id}`} aria-label={pick.memo || "자료 크게 보기"} className="block aspect-square overflow-hidden rounded-lg bg-muted outline-none focus-visible:ring-2 focus-visible:ring-focus">
      {/* eslint-disable-next-line @next/next/no-img-element -- 저장된 썸네일 */}
      {url && <img src={url} alt="" className="h-full w-full object-cover" />}
    </Link>
  );
}

function DayPanel({
  day,
  tasks,
  rows,
  ideas,
  onAdd,
  onPatch,
  onRemove,
  onPickTask,
  picks,
  drawerId,
}: {
  day: string;
  tasks: PlanTask[];
  rows: Row[];
  ideas: Idea[];
  onAdd: (c: DayCheck) => void;
  onPatch: (c: DayCheck) => void;
  onRemove: (c: DayCheck) => void;
  onPickTask: (id: string) => void;
  picks: Pick[];
  drawerId: string;
}) {
  const checks = rows.map((r) => r.item);
  // 🖼 이날 관련 자료 (2026-12-25 일정 시안): 그날 진행 중인 일에 담은 자료 · 최근 것부터 3장
  const onIds = new Set(tasks.filter((t) => touches(t.plan, day, day) || touches(t.actual, day, day)).map((t) => t.id));
  const related = picks.filter((p) => p.taskId && onIds.has(p.taskId) && p.thumb).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const on = tasks.filter((t) => touches(t.plan, day, day) || touches(t.actual, day, day));
  const done = checks.filter(isOver).length;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg font-bold">
        {dayTitle(day)}
        {checks.length > 0 && (
          <span className="ml-2 font-normal text-tertiary">
            <Icon name="select" /> {done}/{checks.length}
          </span>
        )}
      </p>
      {on.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold text-secondary">진행 중인 일</p>
          <ul className="flex flex-wrap gap-1.5">
            {on.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => onPickTask(t.id)} className="flex min-h-9 items-center gap-1.5 rounded-full bg-surface ring-1 ring-inset ring-default px-3 text-sm text-primary hover:bg-hover pointer-coarse:min-h-11">
                  <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: colorOf(t.color) }} />
                  {t.name}
                  {!t.actual && <span className="text-xs text-tertiary">계획</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <p className="mb-1 text-xs text-tertiary"><Icon name="select" /> 이날 할 일</p>
        <ul className="flex flex-col gap-2">
          {byRank(checks).map((c) => (
            <li key={c.id} className="border-b border-subtle pb-2 last:border-b-0">
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={c.done} aria-label={`${c.text} 완료`} onChange={() => onPatch(withState(c, c.done ? "todo" : "done"))} className="h-4 w-4 shrink-0 accent-selected" />
                <TodoText item={c} hint={rows.find((r) => r.item.id === c.id)?.hint} src={rows.find((r) => r.item.id === c.id)?.src} onPatch={onPatch} onRemove={() => onRemove(c)} />
                <button type="button" aria-label={`${c.text} 삭제`} onClick={() => onRemove(c)} className="shrink-0 rounded px-1 text-tertiary hover:text-primary">
                  ✕
                </button>
              </div>
              <div className="mt-1 pl-6">
                <TodoPills item={c} tasks={tasks} onPatch={onPatch} />
              </div>
            </li>
          ))}
        </ul>
        <QuickAdd ideas={ideas} tasks={tasks} onAdd={onAdd} />
      </div>
      {related.length > 0 && (
        <div>
          <p className="mb-2 text-xs text-tertiary">이날 관련 자료</p>
          <div className="grid grid-cols-3 gap-2">
            {related.slice(0, 3).map((p) => (
              <DayPic key={p.id} pick={p} drawerId={drawerId} />
            ))}
          </div>
          {related.length > 3 && (
            <p className="mt-1.5 text-xs text-tertiary">외 {related.length - 3}개</p>
          )}
        </div>
      )}
    </div>
  );
}
/** 🔗 프로젝트를 '완료'로 바꾸면 적어 둔 할 일도 모두 완료로 (D246). 열려 있는 일정 화면도 바로 */
export async function markScheduleDone(drawer: Drawer): Promise<void> {
  const drawerId = drawer.id;
  const s = await getSchedule(drawerId);
  const days: Sched["days"] = Object.fromEntries(
    Object.entries(s.days).map(([d, list]) => [d, list.map((c) => (stateOf(c) === "done" ? c : { ...withState(c, "done"), ...(c.auto ? { own: true } : {}) }))]),
  );
  // 아직 저장 안 된 자동 단계도 '완료'로 저장 (나중에 상태를 바꿔도 되돌아가지 않게)
  const today = new Date().toISOString().slice(0, 10);
  for (const [d, c] of autoDoneItems(s, drawer, today)) (days[d] ??= []).push(c);
  const next = { ...s, days };
  await saveSchedule(drawerId, next);
  opened.get(drawerId)?.(next);
}
