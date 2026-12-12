"use client";

// 🏷️ 모아 보기 — 자료 종류별로 보기 (decisions D53 · slices S26b)
// - StageBar: [전체] [📌 레퍼런스] [✅ 컨펌 자료] [🏁 최종본] + [＋ 올리기]
// - RefGroups: 📌 레퍼런스를 주제 제목별 묶음으로 (제목 ✏️ 한 번에 바꾸기)
// - StageCards: ✅ 컨펌 자료 · 🏁 최종본을 시간순 카드로 (작업 · 날짜·시간)

import justifiedLayout from "justified-layout";
import { useLayoutEffect, useRef, useState } from "react";
import PickTile, { pickLabel, useObjectUrl } from "./PickTile";
import { PickMenuButton, menuHandlers, usePickMenu } from "./PickMenu";
import { stampOf, stampText } from "./PickInfo";
import { colorOf } from "./Schedule";
import { useRatios } from "./useRatios";
import { markOpened, renameTopic, setApproved, updatePickChanges } from "@/lib/store";
import { CHANGES_MAX, CHANGE_LEN, PICK_STAGES, TOPIC_MAX, type Pick, type PickStage, type PlanTask } from "@/lib/types";

export type StageFilter = "all" | PickStage;

export function StageBar({
  stage,
  counts,
  busy,
  onStage,
  onUpload,
}: {
  stage: StageFilter;
  counts: Record<StageFilter, number>;
  busy: boolean;
  onStage: (s: StageFilter) => void;
  onUpload: (files: File[]) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const items: [StageFilter, string][] = [["all", "전체"], ...PICK_STAGES.map(([k, icon, name]) => [k, `${icon} ${name}`] as [StageFilter, string])];
  const upTo = stage === "all" ? "레퍼런스" : PICK_STAGES.find(([k]) => k === stage)![2];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="flex flex-wrap gap-1" role="group" aria-label="자료 종류로 보기">
        {items.map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={stage === k}
            onClick={() => onStage(k)}
            className={`rounded-full px-3 py-1.5 text-sm ${stage === k ? "bg-neutral-900 font-medium text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"}`}
          >
            {label}
            <span className={`ml-1 text-xs ${stage === k ? "text-white/70" : "text-neutral-400"}`}>{counts[k]}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => fileRef.current?.click()}
        title={`이 드로어에 ${upTo}(으)로 올려요`}
        className="ml-auto rounded-full border border-neutral-300 px-3 py-1.5 text-sm text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
      >
        {busy ? "올리는 중…" : `＋ ${upTo} 올리기`}
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) onUpload(files);
        }}
      />
    </div>
  );
}

/** 줄 맞춤 한 묶음 (모아 보기와 같은 모양) */
function JustifiedGroup({ picks, onView }: { picks: Pick[]; onView: (p: Pick) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const ratioOf = useRatios(picks);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const layout =
    width > 0
      ? justifiedLayout(picks.map(ratioOf), {
          containerWidth: width,
          containerPadding: 0,
          boxSpacing: 8,
          targetRowHeight: width < 640 - 32 ? 100 : 140,
          targetRowHeightTolerance: 0.25,
        })
      : null;
  return (
    <div ref={ref} className="relative w-full" style={{ height: layout?.containerHeight ?? 0 }}>
      {layout &&
        picks.map((p, i) => {
          const b = layout.boxes[i];
          return <PickTile key={p.id} pick={p} mode="box" onView={onView} style={{ left: b.left, top: b.top, width: b.width, height: b.height }} />;
        })}
    </div>
  );
}

function TopicTitle({ drawerId, topic, count }: { drawerId: string; topic: string; count: number }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(topic);
  if (editing) {
    return (
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim() !== topic) void renameTopic(drawerId, topic, text);
          setEditing(false);
        }}
      >
        <span aria-hidden>📌</span>
        <input
          autoFocus
          aria-label="주제 제목"
          value={text}
          maxLength={TOPIC_MAX}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => setEditing(false)}
          placeholder="주제 제목 (비우면 주제 없음)"
          className="min-w-0 flex-1 rounded-lg border border-neutral-300 px-2 py-1 text-base font-semibold outline-none focus:border-neutral-900 sm:text-sm"
        />
        <button type="submit" onMouseDown={(e) => e.preventDefault()} className="rounded-lg bg-neutral-900 px-3 py-1 text-sm text-white">
          저장
        </button>
      </form>
    );
  }
  return (
    <h2 className="group/title flex items-center gap-2 font-semibold">
      <span aria-hidden>📌</span>
      {topic || <span className="font-normal text-neutral-400">주제 없음</span>}
      <span className="text-sm font-normal text-neutral-400">{count}</span>
      <button
        type="button"
        onClick={() => {
          setText(topic);
          setEditing(true);
        }}
        aria-label={topic ? `${topic} 묶음 이름 바꾸기` : "주제 이름 붙이기"}
        title={topic ? "묶음 이름을 한 번에 바꿔요" : "이 사진들에 주제 이름을 붙여요"}
        className="rounded-full px-1.5 text-sm text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 sm:opacity-0 sm:group-hover/title:opacity-100 sm:focus-visible:opacity-100"
      >
        ✏️
      </button>
    </h2>
  );
}

const PAPER = "bg-[#fbfaf6]"; // 📖 노트 종이색 (D55)
/** 줄 노트 배경 — 한 줄 28px (leading-7) */
const RULED = { backgroundImage: "repeating-linear-gradient(to bottom, transparent 0 27px, #e8e4da 27px 28px)" };

/** 📌 레퍼런스: 주제마다 종이 칸 (D53 · D55) — 주제 없음은 맨 아래 */
export function RefGroups({ drawerId, picks, onView }: { drawerId: string; picks: Pick[]; onView: (p: Pick) => void }) {
  const groups = new Map<string, Pick[]>();
  for (const p of picks) {
    const k = p.topic ?? "";
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const keys = [...groups.keys()].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b, "ko")));
  if (!picks.length) return <Empty stage="ref" />;
  return (
    <div className="flex flex-col gap-4">
      {keys.length === 1 && keys[0] === "" && (
        <p className="rounded-xl bg-neutral-50 px-4 py-3 text-sm text-neutral-500">
          💡 사진 [⋯] → <b>🏷️ 자료 정보</b>에서 주제 제목(예: 포스터 숫자 레이아웃)을 붙이면 주제별로 묶여요. 아래 ✏️로 한꺼번에 붙여도 돼요.
        </p>
      )}
      {keys.map((k, i) => (
        <section key={k || "_none"} className={`flex flex-col gap-3 rounded-2xl border border-neutral-200 ${PAPER} p-3 shadow-sm sm:p-4`}>
          <div className="flex items-center gap-2 border-b border-dashed border-neutral-300 pb-2">
            <span className="font-mono text-xs text-neutral-400 tabular-nums" aria-hidden>
              {k ? String(i + 1).padStart(2, "0") : "—"}
            </span>
            <TopicTitle drawerId={drawerId} topic={k} count={groups.get(k)!.length} />
          </div>
          <JustifiedGroup picks={groups.get(k)!} onView={onView} />
        </section>
      ))}
    </div>
  );
}

function Empty({ stage }: { stage: PickStage }) {
  const [, icon, name] = PICK_STAGES.find(([k]) => k === stage)!;
  return (
    <p className="rounded-2xl border border-dashed border-neutral-300 py-10 text-center text-sm text-neutral-500">
      아직 {icon} {name}가 없어요.
      <br />
      위 [＋ {name} 올리기]로 올리거나, 사진 [⋯] → 🏷️ 자료 정보에서 종류를 바꿔요.
    </p>
  );
}

function TaskChip({ task }: { task?: PlanTask }) {
  return task ? (
    <span className="inline-flex w-fit max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: `${colorOf(task.color)}33` }}>
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: colorOf(task.color) }} aria-hidden />
      <span className="truncate">{task.name}</span>
    </span>
  ) : (
    <span className="text-xs text-neutral-400">작업 없음</span>
  );
}

function StageCard({ pick, task, onView }: { pick: Pick; task?: PlanTask; onView: (p: Pick) => void }) {
  const src = useObjectUrl(pick.thumb);
  const openMenu = usePickMenu();
  const open = () => {
    void markOpened(pick.id);
    if (pick.kind === "image") onView(pick);
    else window.open(pick.url, "_blank", "noopener,noreferrer");
  };
  return (
    <article data-pick-id={pick.id} className="group/tile relative flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white" {...menuHandlers(openMenu, pick)}>
      <button type="button" onClick={open} aria-label={`${pickLabel(pick)} 크게 보기`} className="block aspect-[4/3] w-full overflow-hidden bg-neutral-100">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob
          <img src={src} alt="" className="h-full w-full object-cover transition-transform group-hover/tile:scale-[1.02]" />
        ) : (
          <span className="flex h-full items-center justify-center text-sm text-neutral-400">{pickLabel(pick)}</span>
        )}
      </button>
      <div className="flex flex-col gap-1 p-2.5">
        <TaskChip task={task} />
        <time dateTime={stampOf(pick)} className="text-[11px] whitespace-nowrap text-neutral-600 tabular-nums sm:text-xs">
          🕒 {stampText(stampOf(pick))}
        </time>
        {!!pick.changes?.length && <p className="text-xs text-neutral-500">✍️ 바뀐 점 {pick.changes.length}줄</p>}
        {pick.memo && <p className="line-clamp-2 text-xs text-neutral-700">📝 {pick.memo}</p>}
      </div>
      <PickMenuButton pick={pick} className="absolute top-1.5 right-1.5 h-7 w-7 text-sm sm:opacity-0 sm:group-hover/tile:opacity-100 sm:focus-visible:opacity-100" />
    </article>
  );
}

/** ▦ 카드 모양 (D53): 시간순 (최신 위) */
export function StageCards({ stage, picks, tasks, onView }: { stage: PickStage; picks: Pick[]; tasks: PlanTask[]; onView: (p: Pick) => void }) {
  if (!picks.length) return <Empty stage={stage} />;
  const sorted = [...picks].sort((a, b) => stampOf(b).localeCompare(stampOf(a)));
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {sorted.map((p) => (
        <StageCard key={p.id} pick={p} task={tasks.find((t) => t.id === p.taskId)} onView={onView} />
      ))}
    </div>
  );
}

// ---------- 📖 노트 한 장 (D55) ----------

/** ✍️ 바뀐 점 목록: 적고 Enter = 한 줄 추가 · 줄 누르면 고치기 · ✕ 지우기 */
function ChangeList({ pick, title }: { pick: Pick; title: string }) {
  const stored = pick.changes ?? [];
  const [lines, setLines] = useState<string[]>(stored);
  const [seen, setSeen] = useState(stored.join("\n"));
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  if (stored.join("\n") !== seen) {
    // 다른 곳(백업·다른 탭)에서 바뀌면 따라가요
    setSeen(stored.join("\n"));
    setLines(stored);
  }
  const save = (next: string[]) => {
    const clean = next.map((l) => l.trim()).filter(Boolean);
    setLines(clean);
    setSeen(clean.join("\n"));
    void updatePickChanges(pick.id, clean);
  };
  const commit = () => {
    if (editing === null) return;
    save(lines.map((l, j) => (j === editing ? editText : l)));
    setEditing(null);
  };
  const row = "flex min-h-7 items-start gap-2";
  const num = "w-5 shrink-0 text-right font-mono text-xs leading-7 text-neutral-400 tabular-nums";
  return (
    <section aria-label={title} className="flex flex-col">
      <p className="text-xs leading-7 font-semibold text-neutral-500">
        ✍️ {title} <span className="font-normal text-neutral-400">{lines.length}</span>
      </p>
      <div style={RULED}>
        <ol>
          {lines.map((l, i) => (
            <li key={i} className={`group/line ${row}`}>
              <span className={num}>{i + 1}.</span>
              {editing === i ? (
                <input
                  autoFocus
                  aria-label={`${i + 1}번째 바뀐 점`}
                  value={editText}
                  maxLength={CHANGE_LEN}
                  onChange={(e) => setEditText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) commit();
                    if (e.key === "Escape") setEditing(null);
                  }}
                  onBlur={commit}
                  className="h-7 min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setEditing(i);
                    setEditText(l);
                  }}
                  title="눌러서 고치기"
                  className="min-w-0 flex-1 text-left text-sm leading-7 break-words hover:text-neutral-500"
                >
                  {l}
                </button>
              )}
              <button
                type="button"
                aria-label={`${i + 1}번째 바뀐 점 지우기`}
                onClick={() => save(lines.filter((_, j) => j !== i))}
                className="shrink-0 px-1 text-xs leading-7 text-neutral-300 hover:text-red-500 sm:opacity-0 sm:group-hover/line:opacity-100 sm:focus-visible:opacity-100"
              >
                ✕
              </button>
            </li>
          ))}
        </ol>
        {lines.length < CHANGES_MAX && (
          <form
            className={row}
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) return;
              save([...lines, draft]);
              setDraft("");
            }}
          >
            <span className={`${num} text-neutral-300`}>{lines.length + 1}.</span>
            <input
              aria-label="바뀐 점 한 줄 추가"
              value={draft}
              maxLength={CHANGE_LEN}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={lines.length ? "＋ 한 줄 더 (Enter)" : "예: 로고 크기 120% → 100% (Enter)"}
              className="h-7 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-neutral-400 sm:text-sm"
            />
          </form>
        )}
      </div>
    </section>
  );
}

/** 📖 펼친 노트: 왼쪽 쪽 = 그림 · 오른쪽 쪽 = 줄 노트 목록 (폰은 위·아래) */
function NoteSpread({
  pick,
  heading,
  changesTitle,
  foot,
  onView,
}: {
  pick: Pick;
  heading: React.ReactNode;
  changesTitle: string;
  foot?: React.ReactNode;
  onView: (p: Pick) => void;
}) {
  const src = useObjectUrl(pick.image ?? pick.thumb);
  const openMenu = usePickMenu();
  const open = () => {
    void markOpened(pick.id);
    if (pick.kind === "image") onView(pick);
    else window.open(pick.url, "_blank", "noopener,noreferrer");
  };
  return (
    <article
      data-pick-id={pick.id}
      className={`group/tile relative grid overflow-hidden rounded-2xl border border-neutral-200 ${PAPER} shadow-sm sm:grid-cols-2`}
      {...menuHandlers(openMenu, pick)}
    >
      {/* 왼쪽 쪽: 그림 — 크기·비율이 달라도 종이 안에 다 보이게 */}
      <div className="relative flex flex-col border-b border-neutral-200 px-5 pt-7 pb-6 sm:border-r sm:border-b-0 sm:px-7 sm:shadow-[inset_-16px_0_18px_-18px_rgba(0,0,0,0.25)]">
        <span aria-hidden className="pointer-events-none absolute top-3 left-1/2 z-10 h-5 w-16 -translate-x-1/2 -rotate-2 bg-amber-200/70 shadow-sm" />
        <button type="button" onClick={open} aria-label={`${pickLabel(pick)} 크게 보기`} className="flex h-56 w-full items-center justify-center sm:h-72">
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob
            <img src={src} alt="" className="max-h-full max-w-full bg-white object-contain shadow-md ring-1 ring-black/5" />
          ) : (
            <span className="text-sm text-neutral-400">{pickLabel(pick)}</span>
          )}
        </button>
        {pick.width && pick.height && (
          <span className="absolute bottom-2 left-3 font-mono text-[10px] text-neutral-400">
            {pick.width} × {pick.height}
          </span>
        )}
      </div>
      {/* 오른쪽 쪽: 목록 */}
      <div className="flex min-w-0 flex-col gap-1 px-4 pt-4 pb-5 sm:px-6 sm:pt-6">
        <div className="flex flex-wrap items-center gap-1.5 pr-8">{heading}</div>
        <time dateTime={stampOf(pick)} className="text-xs whitespace-nowrap text-neutral-500 tabular-nums">
          🕒 {stampText(stampOf(pick))}
        </time>
        <ChangeList pick={pick} title={changesTitle} />
        {pick.memo && <p className="mt-1 text-xs text-neutral-600">📝 {pick.memo}</p>}
        {foot}
      </div>
      <PickMenuButton pick={pick} className="absolute top-2 right-2 h-7 w-7 text-sm sm:opacity-0 sm:group-hover/tile:opacity-100 sm:focus-visible:opacity-100" />
    </article>
  );
}

/** ✅ 컨펌 자료: 📖 노트(기본) · ▦ 카드 */
export function ConfirmNotes({ picks, tasks, onView }: { picks: Pick[]; tasks: PlanTask[]; onView: (p: Pick) => void }) {
  const [mode, setMode] = useState<"note" | "card">("note");
  if (!picks.length) return <Empty stage="confirm" />;
  const sorted = [...picks].sort((a, b) => stampOf(b).localeCompare(stampOf(a)));
  // 작업마다 몇 번째 컨펌인지 (오래된 것부터 1차)
  const nth = new Map<string, number>();
  const seen = new Map<string, number>();
  for (const p of [...sorted].reverse()) {
    const k = p.taskId ?? "";
    const n = (seen.get(k) ?? 0) + 1;
    seen.set(k, n);
    nth.set(p.id, n);
  }
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="보기 모양" className="flex gap-0.5 self-end rounded-full bg-neutral-100 p-0.5 text-xs">
        {(
          [
            ["note", "📖 노트"],
            ["card", "▦ 카드"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={mode === k}
            onClick={() => setMode(k)}
            className={`rounded-full px-3 py-1 ${mode === k ? "bg-white font-medium shadow-sm" : "text-neutral-500 hover:text-neutral-900"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {mode === "card" ? (
        <StageCards stage="confirm" picks={picks} tasks={tasks} onView={onView} />
      ) : (
        sorted.map((p) => {
          const task = tasks.find((t) => t.id === p.taskId);
          return (
            <NoteSpread
              key={p.id}
              pick={p}
              onView={onView}
              changesTitle="바뀐 점"
              heading={
                <>
                  <TaskChip task={task} />
                  <span className="rounded-full border border-neutral-300 px-2 py-0.5 text-xs text-neutral-600">✅ {nth.get(p.id)}차 컨펌</span>
                </>
              }
            />
          );
        })
      )}
    </div>
  );
}

// ---------- 🏁 최종본 버전 관리 (D54 · D55) ----------

/** 버전 줄의 작은 표지 — 누르면 아래 노트가 그 버전으로 */
function VersionTab({ pick, label, latest, selected, onSelect }: { pick: Pick; label: string; latest: boolean; selected: boolean; onSelect: () => void }) {
  const src = useObjectUrl(pick.thumb);
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${label}${pick.approved ? " 확정본" : latest ? " 최신" : ""} 보기`}
      onClick={onSelect}
      className={`relative block h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-white transition sm:h-24 sm:w-32 ${
        selected ? "ring-2 ring-neutral-900 ring-offset-2" : "opacity-70 ring-1 ring-neutral-200 hover:opacity-100"
      }`}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full items-center justify-center text-xs text-neutral-400">{pickLabel(pick)}</span>
      )}
      <span className="absolute top-1 left-1 flex gap-1">
        <span className="rounded-full bg-white/95 px-1.5 py-0.5 text-[11px] font-bold text-neutral-900 shadow-sm">{label}</span>
        {pick.approved && <span className="rounded-full bg-neutral-900 px-1.5 py-0.5 text-[11px] text-white shadow-sm">⭐</span>}
        {latest && !pick.approved && <span className="rounded-full bg-emerald-500 px-1.5 py-0.5 text-[11px] text-white shadow-sm">최신</span>}
      </span>
    </button>
  );
}

function UploadVersion({ busy, onFiles }: { busy: boolean; onFiles: (f: File[]) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => ref.current?.click()}
        className="ml-auto shrink-0 rounded-full bg-neutral-900 px-3 py-1 text-xs font-medium text-white hover:bg-neutral-700 disabled:opacity-50"
      >
        {busy ? "올리는 중…" : "＋ 새 버전 올리기"}
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        aria-label="새 버전 사진"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
}

function FinalGroup({
  task,
  ps,
  busy,
  onView,
  onUpload,
}: {
  task?: PlanTask;
  ps: Pick[];
  busy: boolean;
  onView: (p: Pick) => void;
  onUpload: (files: File[]) => void;
}) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const ids = ps.map((p) => p.id);
  // 처음엔 ⭐ 확정본, 없으면 최신
  const cur = ps.find((p) => p.id === pickedId) ?? ps.find((p) => p.approved) ?? ps[ps.length - 1];
  const n = ps.indexOf(cur) + 1;
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-neutral-50/60 p-3 sm:p-4">
      <header className="flex items-center gap-2">
        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: task ? colorOf(task.color) : "#d4d4d4" }} aria-hidden />
        <h2 className="truncate font-semibold">{task ? task.name : <span className="font-normal text-neutral-500">작업 없음</span>}</h2>
        <span className="shrink-0 text-sm text-neutral-400">버전 {ps.length}개</span>
        <UploadVersion busy={busy} onFiles={onUpload} />
      </header>
      <ol
        // 처음엔 최신 버전이 보이게 오른쪽 끝으로 (폰에서 넘치면)
        ref={(el) => {
          if (el && !el.dataset.init) {
            el.dataset.init = "1";
            el.scrollLeft = el.scrollWidth;
          }
        }}
        className="flex items-center gap-2 overflow-x-auto px-1 py-2"
        aria-label={`${task?.name ?? "작업 없음"} 버전`}
      >
        {ps.map((p, i) => (
          <li key={p.id} className="flex items-center gap-2">
            {i > 0 && (
              <span className="text-neutral-300" aria-hidden>
                →
              </span>
            )}
            <VersionTab pick={p} label={`v${i + 1}`} latest={i === ps.length - 1} selected={p.id === cur.id} onSelect={() => setPickedId(p.id)} />
          </li>
        ))}
      </ol>
      <NoteSpread
        key={cur.id}
        pick={cur}
        onView={onView}
        changesTitle={n > 1 ? `v${n - 1}에서 바뀐 점` : "처음 버전 — 담은 것"}
        heading={
          <>
            <span className="text-lg font-bold">v{n}</span>
            {cur.approved && <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-xs text-white">⭐ 확정본</span>}
            {n === ps.length && !cur.approved && <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-xs text-white">최신</span>}
            <TaskChip task={task} />
          </>
        }
        foot={
          <button
            type="button"
            aria-pressed={!!cur.approved}
            onClick={() => void setApproved(ids, cur.approved ? null : cur.id)}
            className={`mt-2 w-fit rounded-full border px-3 py-1 text-xs ${cur.approved ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 text-neutral-600 hover:border-neutral-600"}`}
          >
            {cur.approved ? "⭐ 확정 풀기" : "☆ 이 버전을 확정본으로"}
          </button>
        }
      />
    </section>
  );
}

/** 🏁 최종본: 작업별 묶음 · 시간순 v1 → v2 → v3 · 고른 버전이 노트로 펼쳐져요 */
export function FinalVersions({
  picks,
  tasks,
  busy,
  onView,
  onUpload,
}: {
  picks: Pick[];
  tasks: PlanTask[];
  busy: boolean;
  onView: (p: Pick) => void;
  onUpload: (files: File[], taskId: string | null) => void;
}) {
  if (!picks.length) return <Empty stage="final" />;
  const groups = new Map<string, Pick[]>();
  for (const p of picks) {
    const k = p.taskId && tasks.some((t) => t.id === p.taskId) ? p.taskId : "";
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const list = [...groups.entries()].map(([k, ps]) => ({ k, ps: [...ps].sort((a, b) => stampOf(a).localeCompare(stampOf(b))) }));
  list.sort((a, b) => stampOf(b.ps[b.ps.length - 1]).localeCompare(stampOf(a.ps[a.ps.length - 1])));
  return (
    <div className="flex flex-col gap-6">
      {list.map(({ k, ps }) => (
        <FinalGroup key={k || "_none"} task={tasks.find((t) => t.id === k)} ps={ps} busy={busy} onView={onView} onUpload={(f) => onUpload(f, k || null)} />
      ))}
    </div>
  );
}
