"use client";

// 📅 드로어 일정 (decisions D52 · slices S26)
// - 한 달 달력(기본) ↔ 📊 타임라인(간트)
// - 날짜를 드래그 → 새 일(계획 ◻ / 실제 ■) 또는 있는 일에 넣기
// - 막대 몸통 끌기 = 옮기기 · 양 끝 끌기 = 늘리기 · 누르면 일 고치기
// - 날짜를 누르면 하루 체크리스트

import { useEffect, useMemo, useRef, useState } from "react";
import CloseX from "./CloseX";
import Icon from "./Icon";
import Loading from "./Loading";
import { getSchedule, saveSchedule } from "@/lib/store";
import type { DateRange, DayCheck, Drawer, PlanTask, Schedule as Sched } from "@/lib/types";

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

// 🎨 부드러운 톤 8색 (사용자: "색상이 좀 예뻤으면") — 무드보드에 어울리는 파스텔
const PALETTE: [string, string][] = [
  ["#8b9cf4", "라벤더"],
  ["#f4a68f", "살구"],
  ["#7cc8ad", "민트"],
  ["#bba3e0", "라일락"],
  ["#f29bb4", "로즈"],
  ["#ecc874", "허니"],
  ["#7fbfdf", "하늘"],
  ["#aebc93", "세이지"],
];
export const TASK_COLORS = PALETTE.map(([c]) => c);
const OLD_COLORS = ["#3b82f6", "#f97316", "#10b981", "#a855f7", "#ef4444", "#eab308", "#06b6d4", "#ec4899"]; // 처음 색 → 새 색
/** 저장된 색 (처음 원색이면 같은 자리의 부드러운 색으로) */
export const colorOf = (c: string) => TASK_COLORS[OLD_COLORS.indexOf(c)] ?? c;
/** 막대 위 글씨: 밝은 색엔 진한 글씨 */
const inkOf = (c: string) => {
  const n = parseInt(c.slice(1), 16);
  const l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.6 ? "#2b2b33" : "#ffffff";
};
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

export default function Schedule({ drawer }: { drawer: Drawer }) {
  const today = iso(new Date());
  const [sched, setSched] = useState<Sched | null>(null);
  const [month, setMonth] = useState(() => today.slice(0, 7) + "-01");
  const [view, setView] = useState<"month" | "gantt">("month");
  const [selTask, setSelTask] = useState<string | null>(null);
  const [selDay, setSelDay] = useState<string>(today);
  const [live, setLive] = useState<Drag | null>(null);
  const [pending, setPending] = useState<{ range: DateRange; which: Which } | null>(null);
  const [newName, setNewName] = useState("");
  const dragRef = useRef<Drag | null>(null);

  useEffect(() => {
    let alive = true;
    getSchedule(drawer.id)
      .then((s) => alive && setSched(s))
      .catch(() => alive && setSched({ tasks: [], days: {} }));
    return () => {
      alive = false;
    };
  }, [drawer.id]);

  const save = (next: Sched) => {
    setSched(next);
    void saveSchedule(drawer.id, next);
  };
  const tasks = useMemo(() => sched?.tasks ?? [], [sched]);
  const days = sched?.days ?? {};
  const patchTask = (id: string, patch: Partial<PlanTask>) => sched && save({ ...sched, tasks: tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  const removeTask = (id: string) => {
    if (!sched) return;
    save({ ...sched, tasks: tasks.filter((t) => t.id !== id) });
    setSelTask(null);
  };
  const addTask = (name: string, which: Which, range: DateRange) => {
    if (!sched) return;
    const t: PlanTask = {
      id: crypto.randomUUID(),
      name: name.trim() || "새 일",
      color: TASK_COLORS[tasks.length % TASK_COLORS.length],
      plan: which === "plan" ? range : null,
      actual: which === "actual" ? range : null,
    };
    save({ ...sched, tasks: [...tasks, t] });
    setSelTask(t.id);
  };
  const setChecks = (day: string, list: DayCheck[]) => {
    if (!sched) return;
    const next = { ...sched.days };
    if (list.length) next[day] = list;
    else delete next[day];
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
          if (g.moved) patchTask(g.row.taskId, { [g.row.which]: g.cur });
          else setSelTask(g.row.taskId);
        } else if (!g.moved) {
          setSelDay(g.anchor); // 누르기만 = 그날 체크리스트
          setSelTask(null);
        } else {
          setPending({ range: g.cur, which: "plan" });
          setNewName("");
        }
        return;
      }
      if (g.taskId && g.which) {
        if (g.moved) patchTask(g.taskId, { [g.which]: g.cur });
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
  const seg = (on: boolean) =>
    `rounded-full px-3 py-1 text-sm ${on ? "bg-neutral-900 font-medium text-white" : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"}`;

  return (
    <div className="flex flex-col gap-3">
      {/* 머리: 달 넘기기 · 보기 바꾸기 */}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label="지난달" onClick={() => goMonth(-1)} className="h-8 w-8 rounded-full hover:bg-neutral-100">
          ◀
        </button>
        <p className="min-w-[7.5rem] text-center text-lg font-semibold" aria-live="polite">
          {y}년 {m + 1}월
        </p>
        <button type="button" aria-label="다음 달" onClick={() => goMonth(1)} className="h-8 w-8 rounded-full hover:bg-neutral-100">
          ▶
        </button>
        <button
          type="button"
          onClick={() => {
            setMonth(today.slice(0, 7) + "-01");
            setSelDay(today);
          }}
          className="rounded-full border border-neutral-300 px-3 py-1 text-sm text-neutral-600 hover:bg-neutral-100"
        >
          오늘
        </button>
        <div className="ml-auto flex gap-0.5 rounded-full bg-neutral-100 p-0.5" role="group" aria-label="일정 보기">
          <button type="button" aria-pressed={view === "month"} onClick={() => setView("month")} className={seg(view === "month")}>
            <Icon name="cal" /> 한 달
          </button>
          <button type="button" aria-pressed={view === "gantt"} onClick={() => setView("gantt")} className={seg(view === "gantt")}>
            <Icon name="chart" /> 타임라인
          </button>
        </div>
      </div>
      <p className="text-xs text-neutral-500" title="막대를 끌어 옮기고 양 끝으로 늘려요 · 날짜를 누르면 그날 체크리스트">
        {view === "month" ? "날짜를 끌어 일 만들기" : "위 반쪽 = 계획 · 아래 반쪽 = 실제 · 맨 아래 줄 = 새 일"}
        <span className="ml-2 inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-5 rounded-sm border-2 border-dashed border-neutral-500" /> 계획
          <span className="ml-1 inline-block h-2.5 w-5 rounded-sm bg-neutral-500" /> 실제
        </span>
      </p>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          {view === "month" ? (
            <MonthGrid
              month={month}
              monthEnd={monthEnd}
              today={today}
              selDay={selDay}
              selTask={selTask}
              tasks={tasks}
              days={days}
              live={live}
              rangeOf={rangeOf}
              inPeriod={inPeriod}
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
              tasks={tasks}
              live={live}
              rangeOf={rangeOf}
              inPeriod={inPeriod}
              onRowDown={(e, d, row) => startDrag(e, { kind: "new", anchor: d, row })}
              onNewDown={(e, d) => startDrag(e, { kind: "new", anchor: d })}
              onBarDown={barDown}
              onPickTask={setSelTask}
              onPickDay={(d) => {
                setSelDay(d);
                setSelTask(null);
              }}
            />
          )}
        </div>

        {/* 옆 칸: 고른 일 고치기 또는 하루 체크리스트 */}
        <aside className="w-full shrink-0 rounded-2xl border border-neutral-200 bg-white p-4 lg:sticky lg:top-4 lg:w-72">
          {sel ? (
            <TaskEditor task={sel} onPatch={(p) => patchTask(sel.id, p)} onRemove={() => removeTask(sel.id)} onClose={() => setSelTask(null)} />
          ) : (
            <DayPanel day={selDay} tasks={tasks} checks={days[selDay] ?? []} onChecks={(l) => setChecks(selDay, l)} onPickTask={setSelTask} />
          )}
        </aside>
      </div>

      {/* 드래그한 기간 → 새 일 또는 있는 일에 넣기 */}
      {pending && (
        <div className="fixed inset-x-0 bottom-4 z-40 mx-auto w-[min(26rem,calc(100%-1.5rem))] rounded-2xl border border-neutral-200 bg-white p-4 shadow-xl max-sm:bottom-20" role="dialog" aria-label="기간에 일 넣기">
          <div className="mb-2 flex items-center gap-2">
            <p className="font-semibold"><Icon name="pin" /> {rangeText(pending.range)}</p>
            <span className="text-xs text-neutral-400">{diff(pending.range.start, pending.range.end) + 1}일</span>
            <div className="ml-auto flex gap-0.5 rounded-full bg-neutral-100 p-0.5" role="group" aria-label="계획 또는 실제">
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
              addTask(newName, pending.which, pending.range);
              setPending(null);
            }}
          >
            <input
              autoFocus
              aria-label="새 일 이름"
              value={newName}
              maxLength={30}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="무엇을 하나요? (예: 시안 작업)"
              className="min-w-0 flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-base outline-none focus:border-neutral-900 sm:text-sm"
            />
            <button type="submit" className="shrink-0 rounded-lg bg-neutral-900 px-3 py-2 text-sm font-medium text-white hover:bg-neutral-700">
              ＋ 새 일
            </button>
          </form>
          {tasks.length > 0 && (
            <div className="mt-3">
              <p className="mb-1 text-xs text-neutral-500">또는 있는 일의 {pending.which === "plan" ? "계획" : "실제"}으로:</p>
              <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                {tasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      patchTask(t.id, { [pending.which]: pending.range });
                      setSelTask(t.id);
                      setPending(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-neutral-300 px-2.5 py-1 text-xs hover:border-neutral-600"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ background: colorOf(t.color) }} aria-hidden />
                    {t.name}
                    {t[pending.which] && <span className="text-neutral-400">(바꾸기)</span>}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button type="button" onClick={() => setPending(null)} className="mt-3 text-sm text-neutral-500 hover:underline">
            취소
          </button>
        </div>
      )}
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
      className={`absolute z-10 flex cursor-grab touch-none items-center overflow-hidden px-1.5 text-[11px] leading-none font-medium select-none active:cursor-grabbing ${
        openL ? "" : "rounded-l-md"
      } ${openR ? "" : "rounded-r-md"} ${selected ? "ring-2 ring-neutral-900 ring-offset-1" : ""}`}
      style={{
        left,
        width,
        top,
        height,
        background: plan ? `${color}2e` : color,
        border: plan ? `1.5px dashed ${color}` : undefined,
        color: plan ? "#3f3f46" : inkOf(color),
        boxShadow: plan ? undefined : `0 1px 2px ${color}66`,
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
  tasks: PlanTask[];
  live: Drag | null;
  rangeOf: (t: PlanTask, w: Which) => DateRange | null;
  inPeriod: (d: string) => boolean;
  onBarDown: (e: React.PointerEvent, t: PlanTask, w: Which, kind: Drag["kind"]) => void;
};

const LANE = 32; // 일 하나 = 계획 16 + 실제 10 + 틈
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
    <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
      <div className="grid grid-cols-7 border-b border-neutral-200 bg-neutral-50 text-center text-xs text-neutral-500">
        {WEEK.map((w, i) => (
          <div key={w} className={`py-1.5 ${i === 0 ? "text-rose-400" : i === 6 ? "text-sky-500" : ""}`}>
            {w}
          </div>
        ))}
      </div>
      {Array.from({ length: weeks }, (_, wi) => {
        const w0 = addDays(start, wi * 7);
        const w6 = addDays(w0, 6);
        const lanes = g.tasks.filter((t) => touches(g.rangeOf(t, "plan"), w0, w6) || touches(g.rangeOf(t, "actual"), w0, w6));
        const ghost = g.live?.kind === "new" && !g.live.row && g.live.moved && touches(g.live.cur, w0, w6) ? g.live.cur : null;
        const height = Math.max(96, 26 + (lanes.length + (ghost ? 1 : 0)) * LANE + 20);
        const pos = (r: DateRange) => {
          const s = r.start < w0 ? w0 : r.start;
          const e = r.end > w6 ? w6 : r.end;
          return { left: `calc(${(diff(w0, s) / 7) * 100}% + 2px)`, width: `calc(${((diff(s, e) + 1) / 7) * 100}% - 4px)`, openL: r.start < w0, openR: r.end > w6 };
        };
        return (
          <div key={w0} className="relative border-b border-neutral-100 last:border-b-0" style={{ height }}>
            {/* 날짜 칸 (드래그 받는 곳) */}
            <div className="absolute inset-0 grid grid-cols-7">
              {Array.from({ length: 7 }, (_, di) => {
                const d = addDays(w0, di);
                const out = d.slice(0, 7) !== month.slice(0, 7);
                const list = days[d] ?? [];
                const done = list.filter((c) => c.done).length;
                return (
                  <div
                    key={d}
                    data-date={d}
                    onPointerDown={(e) => onCellDown(e, d)}
                    className={`relative cursor-cell touch-pan-y border-r border-neutral-100 last:border-r-0 select-none ${out ? "bg-neutral-50/70" : g.inPeriod(d) ? "bg-[#fbf6ec]" : ""} ${
                      g.selDay === d ? "bg-neutral-50 outline-2 -outline-offset-2 outline-neutral-300" : ""
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs ${
                        d === g.today ? "bg-neutral-800 font-semibold text-white" : out ? "text-neutral-300" : di === 0 ? "text-rose-400" : di === 6 ? "text-sky-500" : "text-neutral-700"
                      }`}
                    >
                      {Number(d.slice(8))}
                    </span>
                    {list.length > 0 && (
                      <span className={`absolute right-1 bottom-1 text-[10px] ${done === list.length ? "text-emerald-600" : "text-neutral-400"}`}>
                        <Icon name="select" /> {done}/{list.length}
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
                  {p && touches(p, w0, w6) && (() => {
                    const q = pos(p);
                    return <Bar task={t} which="plan" range={p} {...q} top={top} height={16} selected={sel} label onDown={(e, k) => g.onBarDown(e, t, "plan", k)} />;
                  })()}
                  {a && touches(a, w0, w6) && (() => {
                    const q = pos(a);
                    return <Bar task={t} which="actual" range={a} {...q} top={top + 18} height={10} selected={sel} label={!touches(p, w0, w6)} onDown={(e, k) => g.onBarDown(e, t, "actual", k)} />;
                  })()}
                </div>
              );
            })}
            {ghost && (
              <div
                className="pointer-events-none absolute z-10 rounded-md border-2 border-dashed border-neutral-500 bg-neutral-200/60"
                style={{ ...pos(ghost), top: 26 + lanes.length * LANE, height: 16 }}
              />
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
  ...g
}: GridProps & {
  month: string;
  monthDays: number;
  onRowDown: (e: React.PointerEvent, d: string, row: { taskId: string; which: Which }) => void;
  onNewDown: (e: React.PointerEvent, d: string) => void;
  onPickTask: (id: string) => void;
  onPickDay: (d: string) => void;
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
          className={`h-full shrink-0 touch-pan-y border-r border-neutral-100 ${onDown ? "cursor-cell" : ""} ${
            d === g.today ? "bg-neutral-100" : g.inPeriod(d) ? "bg-[#fbf6ec]" : wd === 0 || wd === 6 ? "bg-neutral-50" : ""
          }`}
          style={{ width: DAY_W }}
          data-row={row?.taskId}
        />
      );
    });
  const ghost = g.live?.kind === "new" && g.live.moved ? g.live : null;
  return (
    <div className="flex overflow-hidden rounded-2xl border border-neutral-200 bg-white">
      {/* 왼쪽: 일 이름 */}
      <div className="w-28 shrink-0 border-r border-neutral-200 sm:w-36">
        <div className="h-9 border-b border-neutral-200 bg-neutral-50" />
        {g.tasks.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onPickTask(t.id)}
            className={`flex h-10 w-full items-center gap-1.5 border-b border-neutral-100 px-2 text-left text-sm ${g.selTask === t.id ? "bg-neutral-100 font-medium" : "hover:bg-neutral-50"}`}
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorOf(t.color) }} aria-hidden />
            <span className="truncate">{t.name}</span>
          </button>
        ))}
        <div className="flex h-10 items-center px-2 text-xs text-neutral-400">＋ 새 일 →</div>
      </div>
      {/* 오른쪽: 날짜 */}
      <div className="min-w-0 flex-1 overflow-x-auto">
        <div style={{ width: monthDays * DAY_W }}>
          <div className="flex h-9 border-b border-neutral-200 bg-neutral-50">
            {dates.map((d) => {
              const wd = parse(d).getDay();
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onPickDay(d)}
                  className={`flex shrink-0 flex-col items-center justify-center border-r border-neutral-100 text-[10px] leading-tight ${wd === 0 ? "text-rose-400" : wd === 6 ? "text-sky-500" : "text-neutral-500"} ${
                    g.selDay === d ? "bg-neutral-800 text-white" : d === g.today ? "bg-neutral-200 text-neutral-900" : ""
                  }`}
                  style={{ width: DAY_W }}
                  aria-label={dayTitle(d)}
                >
                  <span className="font-medium">{Number(d.slice(8))}</span>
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
              <div key={t.id} className="relative h-10 border-b border-neutral-100">
                <div className="absolute inset-0 flex">
                  {cells({ taskId: t.id }, (e, d) => {
                    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
                    onRowDown(e, d, { taskId: t.id, which: e.clientY < box.top + box.height / 2 ? "plan" : "actual" });
                  })}
                </div>
                {p && touches(p, month, last) && (
                  <Bar task={t} which="plan" range={p} {...pos(p)} top={5} height={14} selected={sel} label={false} onDown={(e, k) => g.onBarDown(e, t, "plan", k)} />
                )}
                {a && touches(a, month, last) && (
                  <Bar task={t} which="actual" range={a} {...pos(a)} top={23} height={12} selected={sel} label={false} onDown={(e, k) => g.onBarDown(e, t, "actual", k)} />
                )}
                {gh?.row && touches(gh.cur, month, last) && (
                  <div
                    className="pointer-events-none absolute z-10 rounded-md border-2 border-dashed border-neutral-500 bg-neutral-200/60"
                    style={{ left: pos(gh.cur).left, width: pos(gh.cur).width, top: gh.row.which === "plan" ? 5 : 23, height: gh.row.which === "plan" ? 14 : 12 }}
                  />
                )}
              </div>
            );
          })}
          {/* 맨 아래 빈 줄: 드래그 = 새 일 */}
          <div className="relative h-10">
            <div className="absolute inset-0 flex">{cells(undefined, onNewDown)}</div>
            {ghost && !ghost.row && touches(ghost.cur, month, last) && (
              <div
                className="pointer-events-none absolute z-10 rounded-md border-2 border-dashed border-neutral-500 bg-neutral-200/60"
                style={{ left: pos(ghost.cur).left, width: pos(ghost.cur).width, top: 10, height: 18 }}
              />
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
  const field = "min-w-0 flex-1 rounded-lg border border-neutral-300 px-2 py-1.5 text-sm outline-none focus:border-neutral-900";
  return (
    <div>
      <p className="mb-1 flex items-center text-xs font-medium text-neutral-500">
        {label}
        {range && (
          <button type="button" onClick={() => onChange(null)} className="ml-auto font-normal text-neutral-400 hover:text-red-600 hover:underline">
            지우기
          </button>
        )}
      </p>
      {range ? (
        <div className="flex items-center gap-1.5">
          <input type="date" aria-label={`${label} 시작`} value={range.start} max={range.end} onChange={(e) => e.target.value && onChange({ ...range, start: e.target.value })} className={field} />
          <span className="text-neutral-400">–</span>
          <input type="date" aria-label={`${label} 끝`} value={range.end} min={range.start} onChange={(e) => e.target.value && onChange({ ...range, end: e.target.value })} className={field} />
        </div>
      ) : (
        <button type="button" onClick={onAdd} className="text-sm text-neutral-600 hover:underline">
          ＋ {label} 넣기
        </button>
      )}
    </div>
  );
}

function TaskEditor({
  task,
  onPatch,
  onRemove,
  onClose,
}: {
  task: PlanTask;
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
  const today = iso(new Date());
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 rounded-full" style={{ background: colorOf(task.color) }} aria-hidden />
        <p className="text-sm font-semibold">일 고치기</p>
        <button type="button" onClick={onClose} aria-label="닫기" className="ml-auto rounded-full px-2 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900">
          ✕
        </button>
      </div>
      <input
        aria-label="일 이름"
        value={name}
        maxLength={30}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => name.trim() && name !== task.name && onPatch({ name: name.trim() })}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        className="rounded-lg border border-neutral-300 px-3 py-2 text-base outline-none focus:border-neutral-900 sm:text-sm"
      />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="색">
        {PALETTE.map(([c, name]) => (
          <button
            key={c}
            type="button"
            title={name}
            aria-label={`${name} 색`}
            aria-pressed={colorOf(task.color) === c}
            onClick={() => onPatch({ color: c })}
            className={`h-6 w-6 rounded-full transition-transform hover:scale-110 ${colorOf(task.color) === c ? "ring-2 ring-neutral-400 ring-offset-2" : ""}`}
            style={{ background: c }}
          />
        ))}
      </div>
      <DateRow label="◻ 계획" range={task.plan} onChange={(plan) => onPatch({ plan })} onAdd={() => onPatch({ plan: task.actual ?? { start: today, end: today } })} />
      <DateRow label="■ 실제" range={task.actual} onChange={(actual) => onPatch({ actual })} onAdd={() => onPatch({ actual: task.plan ?? { start: today, end: today } })} />
      {task.plan && task.actual && (
        <p className="text-xs text-neutral-500">
          {(() => {
            const late = diff(task.plan.end, task.actual.end);
            return late > 0 ? `계획보다 ${late}일 늦게 끝났어요` : late < 0 ? `계획보다 ${-late}일 일찍 끝났어요` : "계획한 날에 끝났어요";
          })()}
        </p>
      )}
      <button type="button" onClick={onRemove} className="mt-1 w-fit rounded-lg px-2 py-1 text-sm text-red-600 hover:bg-red-50">
        <Icon name="trash" /> 이 일 지우기
      </button>
      <p className="text-[11px] text-neutral-400">막대를 고른 채 Delete 키로도 지워요</p>
    </div>
  );
}

function DayPanel({
  day,
  tasks,
  checks,
  onChecks,
  onPickTask,
}: {
  day: string;
  tasks: PlanTask[];
  checks: DayCheck[];
  onChecks: (l: DayCheck[]) => void;
  onPickTask: (id: string) => void;
}) {
  const [text, setText] = useState("");
  const on = tasks.flatMap((t) =>
    (["plan", "actual"] as const).filter((w) => touches(t[w], day, day)).map((w) => ({ t, w })),
  );
  const done = checks.filter((c) => c.done).length;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-semibold">
        {dayTitle(day)}
        {checks.length > 0 && (
          <span className="ml-2 font-normal text-neutral-400">
            <Icon name="select" /> {done}/{checks.length}
          </span>
        )}
      </p>
      {on.length > 0 && (
        <div>
          <p className="mb-1 text-xs text-neutral-500">이날 걸친 일</p>
          <ul className="flex flex-col gap-1">
            {on.map(({ t, w }) => (
              <li key={t.id + w}>
                <button type="button" onClick={() => onPickTask(t.id)} className="flex w-full items-center gap-1.5 rounded-md px-1 py-0.5 text-left text-sm hover:bg-neutral-100">
                  <span
                    className="h-2.5 w-4 shrink-0 rounded-sm"
                    style={w === "plan" ? { border: `1.5px dashed ${colorOf(t.color)}` } : { background: colorOf(t.color) }}
                    aria-hidden
                  />
                  <span className="truncate">{t.name}</span>
                  <span className="ml-auto shrink-0 text-xs text-neutral-400">{w === "plan" ? "계획" : "실제"}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <p className="mb-1 text-xs text-neutral-500"><Icon name="select" /> 이날 할 일</p>
        <ul className="flex flex-col gap-1">
          {checks.map((c) => (
            <li key={c.id} className="group flex items-center gap-2">
              <input
                type="checkbox"
                checked={c.done}
                aria-label={`${c.text} 했어요`}
                onChange={() => onChecks(checks.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))}
                className="h-4 w-4 shrink-0 accent-neutral-900"
              />
              <input
                aria-label="할 일"
                defaultValue={c.text}
                maxLength={60}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (!v) onChecks(checks.filter((x) => x.id !== c.id));
                  else if (v !== c.text) onChecks(checks.map((x) => (x.id === c.id ? { ...x, text: v } : x)));
                }}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                className={`min-w-0 flex-1 rounded px-1 py-0.5 text-sm outline-none focus:bg-neutral-100 ${c.done ? "text-neutral-400 line-through" : ""}`}
              />
              <button
                type="button"
                aria-label={`${c.text} 지우기`}
                onClick={() => onChecks(checks.filter((x) => x.id !== c.id))}
                className="shrink-0 rounded px-1 text-neutral-300 hover:text-red-600"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
        <form
          className="mt-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            const v = text.trim();
            if (!v) return;
            onChecks([...checks, { id: crypto.randomUUID(), text: v.slice(0, 60), done: false }]);
            setText("");
          }}
        >
          <input
            aria-label="할 일 더하기"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="＋ 할 일 적고 Enter"
            className="w-full rounded-lg border border-neutral-300 px-3 py-1.5 text-base outline-none focus:border-neutral-900 sm:text-sm"
          />
        </form>
      </div>
    </div>
  );
}
