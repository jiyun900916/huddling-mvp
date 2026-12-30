"use client";

// ✅ 일정의 할 일 (D155 · D156): 진행 상황(프로젝트와 같은 아이콘 · 색, D157) · 우선순위 · 카테고리(= 일정의 일) · 기간별 모아 보기
// - 예전 할 일에는 ✓만 있어요: 했으면 완료, 아니면 시작 전으로 보여요
// - 프로젝트에 담은 시안 · 최종본에서 채운 할 일은 "자동" 표시가 있어요 (계산은 lib/todos.ts)

import { useEffect, useState } from "react";
import Link from "next/link";
import Icon from "./Icon";
import { colorOf } from "./Schedule";
import { fillVars, FILL } from "@/lib/softColor";
import { ToolArrow } from "./ToolSelect";
import { Tag, WhoPick, lastWho, setLastWho, useHideTags, usePeople } from "./CheckLines";
import { holdRow, PickBar, PickMark, pickRow, PickStart, useTodoPick } from "./TodoPick";
import { StateIcon, StateMenu, stateBar, stateIcon, stateName, statePill } from "./WorkState";
import { BTN_TEXT_SM, chip } from "./ui";
import { RANK_ORDER, dueLabel, isNoDue, isOver, rankAt, rankOf, spanName, spanOf, stamped, stateOf, stepSpan, withState, type Idea, type Row, type RowSource, type Span } from "@/lib/todos";
import { WORK_STATES, type DayCheck, type Pick, type PlanTask, type TodoRank, type TodoState } from "@/lib/types";

/** 🔗 연결할 자료 이름: 제목 → 파일 이름 → 사이트 → "이름 없는 자료" */
const pickName = (p: Pick) => (p.title || p.fileName || p.siteName || "이름 없는 자료").slice(0, 40);

const BASE: TodoState[] = ["todo", "doing", "hold", "done"]; // 골라 보기에 늘 나오는 네 가지. 나머지는 쓰고 있을 때만
const BAR: TodoState[] = ["done", "wrap", "fixing", "doing", "review", "reply", "fix", "hold", "part", "closed"]; // 막대에서 왼쪽부터
const RANKS: Record<TodoRank, [string, string]> = {
  urgent: ["긴급", statePill("urgent")],
  high: ["높음", "bg-state-fix-bg text-state-fix"],
  mid: ["보통", "bg-muted text-secondary"],
  low: ["낮음", "bg-page text-tertiary"],
};

/** 달력 칸 아래: 상태마다 아이콘 + 개수. 하나뿐이면 숫자는 안 적어요 (D385) */
export function StateDots({ list }: { list: DayCheck[] }) {
  const have = WORK_STATES.flatMap(([k, name]) => {
    const n = list.filter((c) => stateOf(c) === k).length;
    return n ? [{ k, name, n }] : [];
  });
  const said = have.map(({ name, n }) => `${name} ${n}`).join(" · ");
  return (
    <span role="img" aria-label={`할 일: ${said}`} title={said} className="flex flex-wrap items-center justify-end gap-x-1 gap-y-0.5">
      {have.map(({ k, n }) => (
        <span key={k} className="inline-flex items-center gap-px">
          <StateIcon state={k} size={12} bright />
          {n > 1 && <span className="text-xs font-semibold leading-none tabular-nums" style={{ color: stateIcon(k) }}>{n}</span>}
        </span>
      ))}
    </span>
  );
}

const PILL = "h-7 max-w-full cursor-pointer appearance-none truncate rounded-badge border-0 px-2.5 text-caption outline-none focus-visible:ring-2 focus-visible:ring-focus";

/** 할 일 하나의 [진행 상황] [우선순위] [카테고리] */
export function TodoPills({ item, tasks, onPatch, noTask, only }: { item: DayCheck; tasks: PlanTask[]; onPatch: (c: DayCheck) => void; noTask?: boolean; only?: "state" | "rank" | "task" }) {
  const task = tasks.find((t) => t.id === item.taskId);
  const tint = task ? fillVars(colorOf(task.color)) : undefined;
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-1">
      {(!only || only === "state") && <StateMenu
        state={stateOf(item)}
        label={`${item.text} 진행 상황: ${stateName(stateOf(item))}`}
        onPick={(s) => onPatch(withState(item, s))}
        className={`${PILL} inline-flex items-center gap-[5px] pl-2 font-semibold ${statePill(stateOf(item))}`}
      />}
      {(!only || only === "rank") && <span className="relative inline-flex">
        {rankOf(item) === "urgent" && <StateIcon state="urgent" className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2" />}
        <select aria-label={`${item.text} 우선순위`} title="우선순위" value={rankOf(item)} onChange={(e) => onPatch({ ...item, rank: e.target.value as TodoRank })} className={`${PILL} ${rankOf(item) === "urgent" ? "pl-7 font-medium" : ""} ${RANKS[rankOf(item)][1]}`}>
          {RANK_ORDER.map((k) => <option key={k} value={k}>{RANKS[k][0]}</option>)}
        </select>
      </span>}
      {only && only !== "task" ? null : noTask ? null : item.auto ? (
        // 자동으로 채운 것은 그 일의 단계라서 카테고리를 바꾸지 않아요
        <span className={`inline-block h-7 max-w-32 truncate rounded-full px-2.5 text-xs leading-7 text-primary ${FILL}`} style={tint}>{task?.name}</span>
      ) : (
        <select
          aria-label={`${item.text} 카테고리`}
          title="카테고리"
          value={task?.id ?? ""}
          onChange={(e) => onPatch({ ...item, taskId: e.target.value || undefined })}
          className={`${PILL} w-auto ${task ? `text-primary ${FILL}` : "bg-white text-tertiary ring-1 ring-inset ring-subtle"}`}
          style={tint}
        >
          <option value="">카테고리</option>
          {tasks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      )}
    </span>
  );
}

/** 표 칸: 작업명 · 요청자 · 상태 · 우선순위 · 기한 · ⋯ (폰은 줄바꿈) */
const GRID = "flex flex-wrap items-center gap-x-2 gap-y-1 sm:grid sm:grid-cols-[minmax(0,1fr)_5.5rem_6.5rem_5rem_4.75rem_2rem] sm:gap-x-1";
/** 요청자 칸: 공란은 —, 없음 · 모름(?) · 이름 */
const whoText = (by?: string) => (!by ? "—" : by === "나" ? "없음" : by === "모름" ? "?" : by);

/** ⋯ 더 보기: 지우기 */
function RowMore({ label, onRemove, onDetail }: { label: string; onRemove: () => void; onDetail?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative flex justify-center max-sm:ml-auto" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button type="button" aria-label={`${label} 더 보기`} aria-expanded={open} onClick={() => setOpen(!open)} className="h-7 w-7 rounded-full text-tertiary hover:bg-hover hover:text-primary">
        ⋯
      </button>
      {open && (
        <span role="menu" className="absolute top-8 right-0 z-20 w-32 rounded-xl bg-white p-1 shadow-lg ring-1 ring-black/5">
          {onDetail && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onDetail();
                setOpen(false);
              }}
              className="w-full rounded-lg px-2.5 py-1.5 text-left text-sm text-primary hover:bg-hover"
            >
              상세 설정
            </button>
          )}
          <button type="button" role="menuitem" aria-label={`${label} 삭제`} onClick={onRemove} className="w-full rounded-lg px-2.5 py-1.5 text-left text-sm text-secondary hover:bg-hover">
            삭제
          </button>
        </span>
      )}
    </span>
  );
}

/** 몇 개 중 몇 개 끝났나요 + 진행 막대 */
export function Progress({ list, wide }: { list: DayCheck[]; wide?: boolean }) {
  const done = list.filter(isOver).length;
  return (
    <span className={`flex items-center gap-2 text-xs text-tertiary ${wide ? "w-full" : "w-full sm:w-52 sm:shrink-0"}`}>
      <span role="img" aria-label={`${list.length}개 중 ${done}개 완료`} className="flex h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-press">
        {BAR.map((k) => {
          const n = list.filter((c) => stateOf(c) === k).length;
          return n ? <span key={k} style={{ width: `${(n / list.length) * 100}%`, background: stateBar(k) }} /> : null;
        })}
      </span>
      <span className="font-medium whitespace-nowrap text-secondary tabular-nums">전체 {list.length}개 중 {done}개 완료</span>
    </span>
  );
}

/** 글 한 칸: 고치면 저장, 비우면 지워요. 자동으로 채운 것은 무엇을 보고 채웠는지 옆에 */
export function TodoText({ item, hint, src, onPatch, onRemove }: { item: DayCheck; hint?: string; src?: RowSource; onPatch: (c: DayCheck) => void; onRemove: () => void }) {
  const look = `rounded px-1 py-0.5 text-base sm:text-sm ${isOver(item) ? "text-tertiary line-through decoration-gray-400" : ""}`;
  // 📮 자료 노트의 수정 요청 (D204): 누르면 그 시안 노트로
  const askChip = item.ask && (
    <Link
      href={`/drawer/${item.ask.drawer}?note=${item.ask.pick}`}
      scroll={false}
      title="이 수정 요청이 적힌 자료 노트로 가요"
      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded bg-warning px-1.5 py-1 text-xs leading-none text-warning ring-1 ring-inset ring-yellow-500 hover:bg-yellow-100"
    >
      <Icon name="confirm" /> {hint ?? "수정 요청"} <Icon name="next" />
    </Link>
  );
  // 🔗 자동으로 채운 할 일은 무엇 때문에 생겼는지 (D211): "시안에서 추가됨 · 3차 시안 · 해당 시안 보기 >"
  if (item.auto)
    return (
      <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <span className={`max-w-full truncate ${look}`}>{item.text}</span>
        {src ? (
          <span className="flex max-w-full flex-wrap items-center gap-x-1.5 pl-1 text-xs leading-4 text-tertiary">
            <span className="truncate">{src.label}</span>
            {src.pick ? (
              <Link href={`/drawer/${src.drawer}?note=${src.pick}`} scroll={false} className="inline-flex shrink-0 items-center gap-0.5 font-medium text-blue-700 hover:underline">
                {src.go} <Icon name="next" />
              </Link>
            ) : null}
          </span>
        ) : (
          <span title="프로젝트에 담은 자료를 보고 자동으로 채웠어요" className="pl-1 text-xs leading-4 text-tertiary">
            자료를 보고 추가됨{hint ? ` · ${hint}` : ""}
          </span>
        )}
      </span>
    );
  const input = (
    <input
      key={item.text}
      aria-label="할 일"
      defaultValue={item.text}
      maxLength={60}
      onBlur={(e) => {
        const v = e.target.value.trim();
        if (!v) onRemove();
        else if (v !== item.text) onPatch({ ...item, text: v });
      }}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      className={`min-w-0 flex-1 outline-none focus:bg-muted ${look}`}
    />
  );
  return askChip ? (
    <span className="flex min-w-0 flex-1 items-center gap-1.5">
      {input}
      {askChip}
    </span>
  ) : (
    input
  );
}

/** 추천 문구 버튼: 누르면 입력 칸에 들어가요 */
function Ideas({ ideas, named, onPick }: { ideas: Idea[]; named?: boolean; onPick: (i: Idea) => void }) {
  if (!ideas.length) return null;
  return (
    <span role="group" aria-label="추천 할 일" className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-tertiary">추천</span>
      {ideas.slice(0, 3).map((i) => (
        <button key={(i.task?.id ?? "") + i.text} type="button" onClick={() => onPick(i)} className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-full border border-dashed border-default px-2.5 text-xs text-secondary hover:text-primary">
          {named && i.task && <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: colorOf(i.task.color) }} />}
          <span className="truncate">{named && i.task ? `${i.task.name} · ${i.text}` : i.text}</span>
        </button>
      ))}
    </span>
  );
}

/** 글에 일 이름이 있으면 그 카테고리로 ("로고 색 바꾸기" → 로고). 긴 이름 먼저 */
const guessTask = (text: string, tasks: PlanTask[]) =>
  [...tasks].sort((a, b) => b.name.length - a.name.length).find((t) => t.name.length > 1 && text.includes(t.name))?.id;

/** 옆 칸의 한 줄 입력: 흐린 글씨로 추천 + 추천 버튼 */
export function QuickAdd({ ideas, tasks, taskId, onAdd }: { ideas: Idea[]; tasks: PlanTask[]; taskId?: string; onAdd: (c: DayCheck) => void }) {
  const [text, setText] = useState("");
  const [from, setFrom] = useState<Idea | null>(null); // 누른 추천 (그 일의 카테고리로)
  return (
    <form
      className="mt-2 flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const v = text.trim();
        if (!v) return;
        onAdd({ id: crypto.randomUUID(), text: v, done: false, state: "todo", taskId: taskId ?? guessTask(v, tasks) ?? from?.task?.id });
        setText("");
        setFrom(null);
      }}
    >
      <input
        aria-label="할 일 더하기"
        value={text}
        maxLength={60}
        onChange={(e) => {
          setText(e.target.value);
          if (!e.target.value) setFrom(null);
        }}
        placeholder={ideas[0] ? `예: ${ideas[0].text}` : "할 일을 적어 주세요"}
        className="w-full rounded-lg border border-control bg-surface px-3 py-1.5 text-base outline-none sm:text-sm"
      />
      {text.trim() ? (
        <button type="submit" className="tap h-8 pointer-coarse:h-9 w-fit rounded-lg bg-action px-4 text-sm font-medium text-on-action hover:bg-action-hover">추가</button>
      ) : (
        <Ideas
          ideas={ideas}
          named={!taskId}
          onPick={(i) => {
            setText(i.text);
            setFrom(i);
          }}
        />
      )}
    </form>
  );
}

type By = "task" | "rank" | "state" | "day";
/** 빠르게 보기 (D207): 오늘 할 일 · 기한 초과 · 기한 없음 · 수정 요청에서 온 일. 피드백 대기는 진행 상황에만 (6-4) */
type Quick = "today" | "late" | "nodue" | "ask";
const QUICKS: Record<Quick, [string, (r: Row, today: string) => boolean]> = {
  today: ["오늘 할 일", (r, t) => r.day === t && !isOver(r.item) && !isNoDue(r)],
  late: ["기한 초과", (r, t) => r.day < t && !isOver(r.item) && !isNoDue(r)],
  nodue: ["기한 없음", (r) => !!r.item.ask?.noDue && !isOver(r.item)],
  ask: ["수정 요청에서 온 일", (r) => !!r.item.ask],
};
const BYS: [By, string][] = [["task", "카테고리"], ["rank", "우선순위"], ["state", "진행 상황"], ["day", "날짜"]];
const SPANS: [Span, string][] = [["all", "전체"], ["day", "하루"], ["week", "주"], ["month", "달"], ["year", "년"]];
type Group = { key: string; name: string; color?: string; state?: TodoState | "urgent"; has: (r: Row) => boolean };

/** 달력 · 다른 화면에 갔다 와도 필터 · 묶음 기준 · 기간 · 고른 날짜 · 스크롤 위치는 그대로 (5-1, D273). 프로젝트마다 · 같은 방문 동안만 */
const keptView = new Map<string, { by: By; only: TodoState | null; quick: Quick | null; span: Span; at: string; y?: number }>();
/** 🔎 찾아온 할 일은 한 번만 (주소에 남아 있어도 다시 거르기를 풀거나 내려가지 않게) */
const focusSeen = new Set<string>();

/** 모아 보기: 할 일을 기간별로 한 곳에 */
export function TodoBoard({
  rows: all,
  tasks,
  today,
  auto,
  titleOf,
  ideasOf,
  onAuto,
  onAdd,
  onAddTask,
  onPatch,
  onMove,
  onRemove,
  onStates,
  picks = [],
  drawerId,
  focus,
}: {
  picks?: Pick[]; // 🔗 연결할 수 있는 자료 (이 프로젝트) (D210)
  drawerId?: string;
  /** 🔎 찾기에서 눌러 온 할 일 id: 거르기를 풀고 그 줄로 가서 잠깐 강조 (5-2) */
  focus?: string;
  rows: Row[];
  tasks: PlanTask[];
  today: string;
  auto: boolean; // 자료에서 자동으로 채우기
  titleOf: (day: string) => string;
  ideasOf: (day: string, taskId?: string) => Idea[];
  onAuto: (on: boolean) => void;
  onAdd: (day: string, item: DayCheck) => void;
  onAddTask: (name: string) => string | undefined; // 새 카테고리의 id
  onPatch: (day: string, item: DayCheck) => void;
  onMove: (from: string, to: string, item: DayCheck) => void;
  onStates: (rows: Row[], state: TodoState) => void; // 여러 개를 한 번에 (D385)
  onRemove: (day: string, item: DayCheck) => void;
}) {
  const [fresh] = useState(() => !!focus && !focusSeen.has(focus));
  const kept = fresh ? undefined : keptView.get(drawerId ?? ""); // 찾아온 할 일이 거르기에 가리지 않게
  const [by, setBy] = useState<By>(kept?.by ?? "task");
  const [only, setOnly] = useState<TodoState | null>(kept?.only ?? null);
  const [quick, setQuick] = useState<Quick | null>(kept?.quick ?? null); // 빠르게 보기 (D207)

  const [more, setMore] = useState(false); // 할 일 더하기: 세부 설정 펼침 (D207)
  const [owner, setOwner] = useState(""); // 👤 담당자 (D210)
  const [link, setLink] = useState(""); // 🔗 연결된 자료 (D210)
  const [detail, setDetail] = useState<string[]>([]); // 등록한 뒤 [상세 설정]을 연 할 일
  const [span, setSpan] = useState<Span>(kept?.span ?? "all");
  const [at, setAt] = useState(kept?.at ?? today);
  useEffect(() => {
    const key = drawerId ?? "";
    keptView.set(key, { by, only, quick, span, at, y: keptView.get(key)?.y });
  }, [drawerId, by, only, quick, span, at]);
  // 📍 스크롤 위치: 보는 동안 적어 두고, 돌아오면 그 자리로 (찾아온 할 일이 있으면 그쪽이 먼저)
  useEffect(() => {
    const key = drawerId ?? "";
    const y = fresh ? undefined : keptView.get(key)?.y;
    const go = y != null ? requestAnimationFrame(() => window.scrollTo({ top: y })) : 0;
    let alive = true;
    const mark = () => {
      const was = keptView.get(key);
      if (alive && was) keptView.set(key, { ...was, y: window.scrollY });
    };
    window.addEventListener("scroll", mark, { passive: true });
    return () => {
      alive = false; // 화면이 바뀌며 생기는 스크롤은 적지 않아요
      cancelAnimationFrame(go);
      window.removeEventListener("scroll", mark);
    };
  }, [drawerId, fresh]);
  const [text, setText] = useState("");
  const [day, setDay] = useState(today);
  const [taskId, setTaskId] = useState("");
  const [rank, setRank] = useState<TodoRank>("mid");
  const [who, setWho] = useState(lastWho); // ✓ 누가 지시했는지 (D186)
  const [hide, setHide] = useHideTags("todo");
  const [openDone, setOpenDone] = useState<string[]>([]); // 완료한 작업을 펼친 묶음
  const [newTask, setNewTask] = useState<string | null>(null);

  const range = spanOf(span, at);
  const inSpan = range ? all.filter((r) => r.day >= range.start && r.day <= range.end) : all;
  const late = range ? all.filter((r) => !isOver(r.item) && !isNoDue(r) && r.day < today && r.day < range.start).length : 0;
  // 필터 버튼 숫자 = 눌렀을 때 나오는 개수. 다른 줄에서 고른 것도 함께 세요 (2026-12-27 사용자)
  const countOf = (state: TodoState | null, q: Quick | null) => inSpan.filter((r) => (!state || stateOf(r.item) === state) && (!q || QUICKS[q][1](r, today))).length;
  // 끝난 것은 아래로, 그다음 우선순위, 그다음 날짜
  const sorted = inSpan
    .filter((r) => !only || stateOf(r.item) === only)
    .filter((r) => !quick || QUICKS[quick][1](r, today))
    .sort((a, b) => Number(isOver(a.item)) - Number(isOver(b.item)) || rankAt(a.item) - rankAt(b.item) || a.day.localeCompare(b.day));
  const known = new Set(tasks.map((t) => t.id));
  const monthly = span === "year"; // 한 해는 날짜 대신 달로 묶어요
  const dayKey = (d: string) => (monthly ? d.slice(0, 7) : d);
  const kinds: Group[] =
    by === "task"
      ? [
          ...tasks.map((t) => ({ key: t.id, name: t.name, color: colorOf(t.color), has: (r: Row) => r.item.taskId === t.id })),
          { key: "none", name: "카테고리 없음", color: "#d4d4d4", has: (r: Row) => !r.item.taskId || !known.has(r.item.taskId) },
        ]
      : by === "rank"
        ? RANK_ORDER.map((k) => ({ key: k, name: RANKS[k][0], state: k === "urgent" ? ("urgent" as const) : undefined, has: (r: Row) => rankOf(r.item) === k }))
        : by === "state"
          ? WORK_STATES.map(([k, name]) => ({ key: k, name, state: k, has: (r: Row) => stateOf(r.item) === k }))
          : [...new Set(inSpan.map((r) => dayKey(r.day)))].sort().map((d) => ({ key: d, name: monthly ? `${Number(d.slice(5))}월` : titleOf(d), has: (r: Row) => dayKey(r.day) === d }));
  const groups = kinds
    .map((g) => ({ ...g, rows: sorted.filter(g.has), whole: inSpan.filter(g.has).map((r) => r.item) }))
    .filter((g) => g.rows.length || (by === "task" && g.key !== "none" && !only && !quick && span === "all")); // 카테고리는 비어 있어도 보여요

  // 🔎 찾아온 할 일 (5-2): 완료라서 접혀 있으면 펼치고, 그 줄로 내려가 잠깐 강조
  const focusGroup = fresh && focus ? groups.find((g) => g.rows.some((r) => r.item.id === focus))?.key : undefined;
  useEffect(() => {
    if (!fresh || !focus) return;
    focusSeen.add(focus);
    let off: ReturnType<typeof setTimeout> | undefined;
    const t = setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-todo-id="${CSS.escape(focus)}"]`);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-4", "ring-yellow-500", "rounded-lg");
      off = setTimeout(() => el.classList.remove("ring-4", "ring-yellow-500", "rounded-lg"), 2600);
    }, 450);
    return () => {
      clearTimeout(t);
      clearTimeout(off);
    };
  }, [fresh, focus]);

  const tab = (on: boolean) => `h-8 shrink-0 whitespace-nowrap rounded-lg px-3 text-sm ${on ? "bg-white font-medium shadow-sm" : "text-secondary hover:text-primary"}`;
  const field = "h-9 rounded-lg border border-control bg-white px-2 text-sm outline-none";
  const go = (to: string) => {
    setAt(to);
    setDay(to); // 보고 있는 날에 바로 적게
  };
  const ideas = ideasOf(day || today, taskId || undefined);
  const { names, doers } = usePeople(all.flatMap((r) => [r.item.by ?? "", r.item.doneBy ?? ""]), who);
  const owners = ["", ...doers]; // 👤 담당자: 선택 안 함 · 나 · 클라이언트 … (D210)
  const patch = (d: string, was: DayCheck, next: DayCheck) => onPatch(d, stamped(was, next));
  // ☑ 여러 개 고르기 (D385): 지금 펼쳐져 보이는 줄만
  const doneOpen = (key: string) => openDone.includes(key) || (focusGroup === key && !openDone.includes(`-${key}`));
  const pick = useTodoPick(groups.flatMap((g) => (by === "state" || doneOpen(g.key) ? g.rows : g.rows.filter((r) => !isOver(r.item)))), onStates);
  const add = () => {
    const v = text.trim();
    if (!v) return;
    onAdd(day || today, { id: crypto.randomUUID(), text: v, done: false, state: "todo", rank, taskId: taskId || undefined, by: who, at: new Date().toISOString(), owner: owner || undefined, link: link || undefined });
    setText("");
    setLink("");
  };
  const makeTask = () => {
    const name = newTask?.trim();
    if (name) setTaskId(onAddTask(name) ?? "");
    setNewTask(null);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 기간: 전체 · 하루 · 주 · 달 · 년 */}
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="기간" className="flex gap-0.5 rounded-xl bg-muted p-1">
          {SPANS.map(([k, name]) => (
            <button key={k} type="button" aria-pressed={span === k} onClick={() => setSpan(k)} className={tab(span === k)}>{name}</button>
          ))}
        </div>
        {span !== "all" && (
          <div className="flex items-center gap-1">
            <button type="button" aria-label="이전" onClick={() => go(stepSpan(span, at, -1))} className="h-8 w-8 rounded-full hover:bg-hover">◀</button>
            <p aria-live="polite" className="min-w-28 text-center text-sm font-semibold">{spanName(span, at)}</p>
            <button type="button" aria-label="다음" onClick={() => go(stepSpan(span, at, 1))} className="h-8 w-8 rounded-full hover:bg-hover">▶</button>
            <button type="button" onClick={() => go(today)} className="tap h-8 pointer-coarse:h-9 rounded-lg border border-default px-3 text-xs text-secondary hover:bg-hover">오늘</button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2.5 rounded-2xl border border-default p-4">
        <div className="flex items-center gap-3">
          <p className="shrink-0 text-sm font-semibold">진행 상황</p>
          {inSpan.length > 0 && <Progress list={inSpan.map((r) => r.item)} wide />}
        </div>
        <div role="group" aria-label="진행 상황으로 골라 보기" className="flex flex-wrap gap-x-1.5 gap-y-1.5 pointer-coarse:gap-y-2">
          <button type="button" aria-pressed={!only} onClick={() => setOnly(null)} className={chip(!only)}>모두 {countOf(null, quick)}</button>
          {WORK_STATES.filter(([k]) => BASE.includes(k) || only === k || inSpan.some((r) => stateOf(r.item) === k)).map(([k, name]) => (
            <button key={k} type="button" aria-pressed={only === k} onClick={() => setOnly(only === k ? null : k)} className={chip(only === k)}>
              <StateIcon state={k} bright /> <span>{name}</span> {countOf(k, quick)}
            </button>
          ))}
        </div>
        <div role="group" aria-label="빠르게 보기" className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5 pointer-coarse:gap-y-2 border-t border-subtle pt-2.5 pointer-coarse:pt-3">
          <span className="mr-0.5 text-xs text-tertiary">빠르게 보기</span>
          {(Object.keys(QUICKS) as Quick[]).map((k) => {
            const n = countOf(only, k);
            return (
              <button key={k} type="button" aria-pressed={quick === k} onClick={() => setQuick(quick === k ? null : k)} className={`${chip(quick === k)} ${!n && quick !== k ? "opacity-50" : ""} ${k === "late" && n && quick !== k ? "text-rose-600" : ""}`}>
                {QUICKS[k][0]} {n}
              </button>
            );
          })}
        </div>
        {only && quick && (
          <div className="flex flex-wrap items-center gap-x-2 text-sm text-secondary">
            <span role="status">{WORK_STATES.find(([k]) => k === only)?.[1]} + {QUICKS[quick][0]} {sorted.length}개</span>
            <button type="button" onClick={() => { setOnly(null); setQuick(null); }} className={BTN_TEXT_SM}>전체 보기</button>
          </div>
        )}
        {late > 0 && (
          <button
            type="button"
            onClick={() => {
              setSpan("all");
              setOnly(null);
              setQuick(null);
              setBy("day");
            }}
            className="w-fit text-left text-xs text-rose-600 hover:underline"
          >
            이 기간보다 앞에 못 끝낸 할 일 {late}개 보기
          </button>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <form
          aria-label="할 일 더하기"
          className="flex flex-wrap gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <input
            aria-label="새 할 일"
            value={text}
            maxLength={60}
            onChange={(e) => {
              setText(e.target.value);
              const t = !taskId && guessTask(e.target.value, tasks);
              if (t) setTaskId(t);
            }}
            placeholder={ideas[0] ? `예: ${ideas[0].text}` : "할 일을 적어 주세요"}
            className="h-9 min-w-0 flex-1 rounded-lg border border-control bg-surface px-3 text-base outline-none max-sm:basis-[70%] sm:min-w-[16rem] sm:text-sm"
          />
          <input type="date" aria-label="기한" title="기한" value={day} onChange={(e) => setDay(e.target.value)} className={`${field} max-sm:order-2 max-sm:w-32`} />
          {/* 처음엔 글 · 기한만 (D207). 카테고리 · 우선순위 · 요청자는 [세부 설정]에서 */}
          {more && (<>
          <select
            aria-label="새 할 일 카테고리"
            value={taskId}
            onChange={(e) => (e.target.value === "+" ? setNewTask("") : setTaskId(e.target.value))}
            className={`${field} max-w-40 max-sm:order-2 max-sm:min-w-0 max-sm:max-w-none max-sm:flex-1`}
          >
            <option value="">카테고리</option>
            {tasks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            <option value="+">＋ 새 카테고리</option>
          </select>
          <select aria-label="새 할 일 우선순위" value={rank} onChange={(e) => setRank(e.target.value as TodoRank)} className={`${field} max-sm:order-2`}>
            {RANK_ORDER.map((k) => <option key={k} value={k}>{RANKS[k][0]}</option>)}
          </select>
          <span className={`${field} flex items-center gap-1 max-sm:order-2`}>
            <span className="text-xs text-tertiary">요청자</span>
            <WhoPick
              label="요청자"
              value={who}
              names={names}
              className="text-secondary"
              onPick={(w) => {
                setWho(w);
                setLastWho(w);
              }}
            />
          </span>
          <span className={`${field} flex items-center gap-1 max-sm:order-2`}>
            <span className="text-xs text-tertiary">담당자</span>
            <WhoPick label="담당자" value={owner} names={owners} className="text-secondary" onPick={setOwner} />
          </span>
          {picks.length > 0 && (
            <select aria-label="연결된 자료" value={link} onChange={(e) => setLink(e.target.value)} className={`${field} max-w-44 max-sm:order-2 max-sm:min-w-0 max-sm:max-w-none max-sm:flex-1`}>
              <option value="">연결된 자료 없음</option>
              {picks.map((p) => <option key={p.id} value={p.id}>{pickName(p)}</option>)}
            </select>
          )}
          </>)}
          <button
            type="button"
            aria-expanded={more}
            onClick={() => setMore(!more)}
            title="카테고리 · 우선순위 · 요청자 · 담당자 · 연결된 자료"
            className={`tap inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-default bg-white px-3 text-sm text-secondary outline-none focus-visible:ring-2 focus-visible:ring-focus max-sm:order-2`}
          >
            세부 설정{!more && (taskId || rank !== "mid" || who || owner || link) ? ` · ${[tasks.find((t) => t.id === taskId)?.name, rank !== "mid" ? RANKS[rank][0] : "", who, owner && `담당 ${owner}`, link && "자료 연결"].filter(Boolean).join(" · ")}` : ""} <ToolArrow up={more} />
          </button>
          <button type="submit" disabled={!text.trim()} title={!text.trim() ? "할 일을 적으면 추가할 수 있어요" : undefined} className="tap h-9 shrink-0 rounded-lg bg-action px-4 text-sm font-medium text-on-action hover:bg-action-hover">추가</button>
        </form>
        {newTask !== null && (
          <form
            aria-label="새 카테고리"
            className="flex gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              makeTask();
            }}
          >
            <input
              autoFocus
              aria-label="새 카테고리 이름"
              value={newTask}
              maxLength={30}
              onChange={(e) => setNewTask(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setNewTask(null)}
              placeholder="새 카테고리 (예: 명함)"
              className="h-9 min-w-0 flex-1 rounded-lg border border-control bg-surface px-3 text-base outline-none sm:max-w-64 sm:text-sm"
            />
            <button type="submit" disabled={!newTask.trim()} title={!newTask.trim() ? "이름을 적으면 만들 수 있어요" : undefined} className="tap h-9 rounded-lg bg-action px-4 text-sm font-medium text-on-action">만들기</button>
            <button type="button" onClick={() => setNewTask(null)} className="h-9 rounded-lg px-3 text-sm text-secondary hover:bg-hover">취소</button>
          </form>
        )}
        <Ideas
          ideas={ideas}
          named={!taskId}
          onPick={(i) => {
            setText(i.text);
            if (i.task) setTaskId(i.task.id);
          }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="group" aria-label="묶어 보기" className="flex gap-0.5 rounded-xl bg-muted p-1">
          {BYS.map(([k, name]) => (
            <button key={k} type="button" aria-pressed={by === k} onClick={() => setBy(k)} className={tab(by === k)}>{k === "day" && monthly ? "월" : name}</button>
          ))}
        </div>
        <label title="담아 둔 시안 · 최종본을 보고 할 일과 진행 상황을 채워요" className="flex cursor-pointer items-center gap-1.5 text-xs text-secondary">
          <input type="checkbox" checked={auto} onChange={(e) => onAuto(e.target.checked)} className="h-4 w-4 accent-selected" /> 프로젝트 자료에서 자동으로 채우기
        </label>
        <PickStart pick={pick} className="ml-auto" />
        <button type="button" aria-pressed={hide} onClick={() => setHide(!hide)} className="rounded px-1.5 py-1 text-xs text-tertiary hover:bg-hover hover:text-secondary">
          {hide ? "태그 보이기" : "태그 숨기기"}
        </button>
      </div>

      {!groups.length && <p className="py-10 text-center text-sm text-tertiary">{inSpan.length ? "여기에 맞는 할 일이 없어요" : span === "all" ? "아직 할 일이 없어요" : "이 기간에는 할 일이 없어요"}</p>}
      {groups.map((g) => {
        const split = by !== "state"; // 상태별로 묶으면 완료 묶음이 따로 있어요
        const openRows = split ? g.rows.filter((r) => !isOver(r.item)) : g.rows;
        const doneRows = split ? g.rows.filter((r) => isOver(r.item)) : [];
        const showDone = doneOpen(g.key);
        const row = (r: Row) => {
          const { day: d, item, hint, src } = r;
          const due = dueLabel(r, today);
          return (
          <li key={item.id} data-todo-id={item.id} {...holdRow(pick, item.id)} className={`group/row flex flex-col py-1.5 ${pickRow(pick, item.id)}`}>
            <div inert={pick.on} className="flex flex-col">
            <div className={GRID}>
              <span className="flex min-w-0 items-center gap-2.5 max-sm:basis-full">
                {!pick.on && <input type="checkbox" checked={item.done} aria-label={`${item.text} 완료`} onChange={() => patch(d, item, withState(item, item.done ? "todo" : "done"))} className="h-4 w-4 shrink-0 accent-state-done" />}
                <TodoText item={item} hint={hint} src={src} onPatch={(c) => onPatch(d, c)} onRemove={() => onRemove(d, item)} />
                {by !== "task" && <TodoPills only="task" item={item} tasks={tasks} onPatch={(c) => patch(d, item, c)} />}
              </span>
              <span className="truncate text-center text-xs text-secondary max-sm:hidden" title="요청자">
                {whoText(item.by)}
              </span>
              <span className="flex justify-center">
                <TodoPills only="state" item={item} tasks={tasks} onPatch={(c) => patch(d, item, c)} />
              </span>
              <span className="flex justify-center">
                <TodoPills only="rank" item={item} tasks={tasks} onPatch={(c) => patch(d, item, c)} />
              </span>
              {/* 날짜를 누르면 달력이 열려요 */}
              <label
                className={`relative mx-auto h-7 shrink-0 cursor-pointer whitespace-nowrap rounded-full px-1.5 text-center text-xs leading-7 tabular-nums hover:bg-hover ${{ late: "font-semibold text-rose-600", soon: "font-semibold text-blue-700", set: "border border-dashed border-default text-tertiary", done: "text-success", "": "text-secondary" }[due.tone]}`}
                title={due.tone === "late" ? "기한이 지났어요" : due.tone === "set" ? "기한을 정하지 않은 수정 요청이에요 · 누르면 기한을 정해요" : due.tone === "done" ? "완료한 날" : "기한 바꾸기"}
              >
                {due.text}
                <input
                  type="date"
                  aria-label={`${item.text} 날짜`}
                  value={d}
                  onClick={(e) => {
                    try {
                      e.currentTarget.showPicker();
                    } catch {
                      // 달력을 못 여는 브라우저는 칸에 바로 적어요
                    }
                  }}
                  onChange={(e) => e.target.value && e.target.value !== d && onMove(d, e.target.value, item)}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>
              <RowMore label={item.text} onRemove={() => onRemove(d, item)} onDetail={item.ask ? undefined : () => setDetail(detail.includes(item.id) ? detail.filter((x) => x !== item.id) : [...detail, item.id])} />
            </div>
            {/* 👤 담당자 · 🔗 연결된 자료 (D210): 정했거나 [⋯ › 상세 설정]을 열었을 때 */}
            {!item.ask && (detail.includes(item.id) || item.owner || item.link) && (
              <div className="flex flex-wrap items-center gap-1.5 pl-6.5 text-xs" role="group" aria-label={`${item.text} 상세`}>
                <span className="inline-flex h-6 items-center gap-1 rounded bg-muted px-1.5 text-tertiary">
                  담당자
                  <WhoPick label={`${item.text} 담당자`} value={item.owner ?? ""} names={owners} className="font-medium text-secondary" onPick={(w) => onPatch(d, { ...item, owner: w || undefined })} />
                </span>
                {(() => {
                  const p = item.link ? picks.find((x) => x.id === item.link) : undefined;
                  if (p)
                    return (
                      <span className="inline-flex h-6 items-center gap-1 rounded bg-info px-1.5 text-blue-700 ring-1 ring-inset ring-blue-200">
                        <Link href={`/drawer/${drawerId}?note=${p.id}`} scroll={false} title="연결된 자료 노트로 가요" className="inline-flex max-w-48 items-center gap-1 hover:underline">
                          <Icon name="image" /> <span className="truncate">{pickName(p)}</span> <Icon name="next" />
                        </Link>
                        <button type="button" aria-label="자료 연결 풀기" title="연결 풀기" onClick={() => onPatch(d, { ...item, link: undefined })} className="text-blue-400 hover:text-blue-700">
                          ×
                        </button>
                      </span>
                    );
                  return (
                    picks.length > 0 && (
                      <select aria-label={`${item.text} 연결된 자료`} value="" onChange={(e) => e.target.value && onPatch(d, { ...item, link: e.target.value })} className="h-6 max-w-48 rounded bg-muted px-1 text-xs text-secondary outline-none">
                        <option value="">{item.link ? "삭제한 자료 · 다시 선택" : "＋ 자료 연결"}</option>
                        {picks.map((x) => <option key={x.id} value={x.id}>{pickName(x)}</option>)}
                      </select>
                    )
                  );
                })()}
              </div>
            )}
            {isOver(item) && (
              <div className="flex items-center gap-1.5 pl-6.5">
                <span aria-hidden className="text-xs text-success">↪</span>
                <input
                  key={item.how ?? ""}
                  aria-label={`${item.text} 처리 내용`}
                  defaultValue={item.how ?? ""}
                  maxLength={80}
                  placeholder="＋ 처리 내용 적기"
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (v !== (item.how ?? "")) onPatch(d, { ...item, how: v || undefined });
                  }}
                  onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && (e.target as HTMLInputElement).blur()}
                  className="h-6 min-w-0 flex-1 rounded px-1 text-xs text-success outline-none placeholder:text-tertiary focus:bg-muted"
                />
                {!hide && (
                  <Tag
                    label="처리"
                    at={item.doneAt}
                    who={<WhoPick label="누가 처리했나요?" done value={item.doneBy ?? "나"} names={doers} className="font-medium text-secondary" onPick={(w) => onPatch(d, { ...item, doneBy: w, doneAt: item.doneAt ?? new Date().toISOString() })} />}
                  />
                )}
              </div>
            )}
            </div>
            <PickMark pick={pick} item={item} />
          </li>
        );
        };
        return (
          <section key={g.key} aria-label={g.name} className="flex flex-col overflow-hidden rounded-xl border border-default">
            <div className="flex min-h-11 flex-wrap items-center gap-x-2 px-3 max-sm:py-2">
              {g.state ? <StateIcon state={g.state} size={16} bright /> : g.color && <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: g.color }} />}
              <h3 className="min-w-0 truncate text-sm font-semibold">{g.name}</h3>
              <span className="text-xs text-tertiary">{g.rows.length}</span>
              {split && g.rows.length > 0 && <span className="ml-2 whitespace-nowrap text-xs text-tertiary">남은 작업 {openRows.length}개</span>}
              {by !== "state" && g.whole.length > 0 && (
                <span className="ml-auto max-sm:mt-1 max-sm:ml-0 max-sm:basis-full">
                  <Progress list={g.whole} />
                </span>
              )}
            </div>
            {g.rows.length > 0 && (
              <div className={`${GRID} bg-page py-1.5 text-xs text-tertiary max-sm:hidden`}>
                <span className="pl-6.5">작업명</span>
                <span className="text-center">요청자</span>
                <span className="text-center">상태</span>
                <span className="text-center">우선순위</span>
                <span className="text-center">기한</span>
                <span />
              </div>
            )}
            {!g.rows.length && <p className="px-3 py-2.5 text-xs text-tertiary">할 일이 없어요</p>}
            <ul className="divide-y divide-subtle px-3">{openRows.map(row)}</ul>
            {doneRows.length > 0 && (
              <>
                <button
                  type="button"
                  aria-expanded={showDone}
                  onClick={() => setOpenDone((o) => (showDone ? [...o.filter((k) => k !== g.key), `-${g.key}`] : [...o.filter((k) => k !== `-${g.key}`), g.key]))}
                  className="flex h-9 items-center bg-page px-3 text-left text-xs text-secondary"
                >
                  완료한 작업 <span className="ml-1 font-semibold">{doneRows.length}</span>
                  <span className="ml-auto flex items-center gap-1 text-xs text-tertiary">
                    {showDone ? "접기" : "펼치기"} <ToolArrow up={showDone} />
                  </span>
                </button>
                {showDone && <ul className="divide-y divide-subtle px-3">{doneRows.map(row)}</ul>}
              </>
            )}
          </section>
        );
      })}
      <PickBar pick={pick} />
    </div>
  );
}
