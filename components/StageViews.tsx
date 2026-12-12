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
import { markOpened, renameTopic, setApproved } from "@/lib/store";
import { PICK_STAGES, TOPIC_MAX, type Pick, type PickStage, type PlanTask } from "@/lib/types";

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

/** 📌 레퍼런스: 주제 제목별 묶음 (주제 없음은 맨 아래) */
export function RefGroups({ drawerId, picks, onView }: { drawerId: string; picks: Pick[]; onView: (p: Pick) => void }) {
  const groups = new Map<string, Pick[]>();
  for (const p of picks) {
    const k = p.topic ?? "";
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const keys = [...groups.keys()].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b, "ko")));
  if (!picks.length) return <Empty stage="ref" />;
  return (
    <div className="flex flex-col gap-6">
      {keys.length === 1 && keys[0] === "" && (
        <p className="rounded-xl bg-neutral-50 px-4 py-3 text-sm text-neutral-500">
          💡 사진 [⋯] → <b>🏷️ 자료 정보</b>에서 주제 제목(예: 포스터 숫자 레이아웃)을 붙이면 주제별로 묶여요. 아래 ✏️로 한꺼번에 붙여도 돼요.
        </p>
      )}
      {keys.map((k) => (
        <section key={k || "_none"} className="flex flex-col gap-2">
          <TopicTitle drawerId={drawerId} topic={k} count={groups.get(k)!.length} />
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
        {task ? (
          <span className="inline-flex w-fit max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: `${colorOf(task.color)}33` }}>
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: colorOf(task.color) }} aria-hidden />
            <span className="truncate">{task.name}</span>
          </span>
        ) : (
          <span className="text-xs text-neutral-400">작업 없음</span>
        )}
        <time dateTime={stampOf(pick)} className="text-[11px] whitespace-nowrap text-neutral-600 tabular-nums sm:text-xs">
          🕒 {stampText(stampOf(pick))}
        </time>
        {pick.memo && <p className="line-clamp-2 text-xs text-neutral-700">📝 {pick.memo}</p>}
      </div>
      <PickMenuButton pick={pick} className="absolute top-1.5 right-1.5 h-7 w-7 text-sm sm:opacity-0 sm:group-hover/tile:opacity-100 sm:focus-visible:opacity-100" />
    </article>
  );
}

/** ✅ 컨펌 자료 · 🏁 최종본: 시간순 카드 (최신 위) */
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

// ---------- 🏁 최종본 버전 관리 (D54) ----------

function VersionCard({
  pick,
  label,
  latest,
  onApprove,
  onView,
}: {
  pick: Pick;
  label: string;
  latest: boolean;
  onApprove: () => void;
  onView: (p: Pick) => void;
}) {
  const src = useObjectUrl(pick.thumb);
  const openMenu = usePickMenu();
  const on = !!pick.approved;
  const open = () => {
    void markOpened(pick.id);
    if (pick.kind === "image") onView(pick);
    else window.open(pick.url, "_blank", "noopener,noreferrer");
  };
  return (
    <article
      data-pick-id={pick.id}
      className={`group/tile relative flex w-44 shrink-0 flex-col overflow-hidden rounded-xl border bg-white sm:w-52 ${on ? "border-neutral-900 shadow-md ring-2 ring-neutral-900" : "border-neutral-200"}`}
      {...menuHandlers(openMenu, pick)}
    >
      <button type="button" onClick={open} aria-label={`${label} 크게 보기`} className="relative block aspect-[4/3] w-full overflow-hidden bg-neutral-100">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob
          <img src={src} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full items-center justify-center text-sm text-neutral-400">{pickLabel(pick)}</span>
        )}
        <span className="absolute top-1.5 left-1.5 flex gap-1">
          <span className="rounded-full bg-white/95 px-2 py-0.5 text-xs font-bold text-neutral-900 shadow-sm">{label}</span>
          {on && <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-xs font-medium text-white shadow-sm">⭐ 확정본</span>}
          {latest && !on && <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-xs font-medium text-white shadow-sm">최신</span>}
        </span>
      </button>
      <div className="flex flex-col gap-1 p-2.5">
        <time dateTime={stampOf(pick)} className="text-[11px] whitespace-nowrap text-neutral-600 tabular-nums sm:text-xs">
          🕒 {stampText(stampOf(pick))}
        </time>
        {pick.memo && <p className="line-clamp-2 text-xs text-neutral-700">📝 {pick.memo}</p>}
        <button
          type="button"
          aria-pressed={on}
          onClick={onApprove}
          className={`mt-0.5 w-fit rounded-full border px-2 py-0.5 text-xs ${on ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 text-neutral-600 hover:border-neutral-600"}`}
        >
          {on ? "⭐ 확정 풀기" : "☆ 확정본으로"}
        </button>
      </div>
      <PickMenuButton pick={pick} className="absolute top-1.5 right-1.5 h-7 w-7 text-sm sm:opacity-0 sm:group-hover/tile:opacity-100 sm:focus-visible:opacity-100" />
    </article>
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

/** 🏁 최종본: 작업별 묶음 · 시간순 v1 → v2 → v3 · 최신 · ⭐ 확정본 */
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
      {list.map(({ k, ps }) => {
        const task = tasks.find((t) => t.id === k);
        const ids = ps.map((p) => p.id);
        return (
          <section key={k || "_none"} className="flex flex-col gap-2 rounded-2xl border border-neutral-200 bg-neutral-50/60 p-3">
            <header className="flex items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: task ? colorOf(task.color) : "#d4d4d4" }} aria-hidden />
              <h2 className="truncate font-semibold">{task ? task.name : <span className="font-normal text-neutral-500">작업 없음</span>}</h2>
              <span className="shrink-0 text-sm text-neutral-400">버전 {ps.length}개</span>
              <UploadVersion busy={busy} onFiles={(f) => onUpload(f, k || null)} />
            </header>
            <ol
              // 처음엔 최신 버전이 보이게 오른쪽 끝으로 (폰에서 넘치면)
              ref={(el) => {
                if (el && !el.dataset.init) {
                  el.dataset.init = "1";
                  el.scrollLeft = el.scrollWidth;
                }
              }}
              className="flex items-stretch gap-2 overflow-x-auto pb-1"
              aria-label={`${task?.name ?? "작업 없음"} 버전`}>
              {ps.map((p, i) => (
                <li key={p.id} className="flex items-center gap-2">
                  {i > 0 && <span className="text-neutral-300" aria-hidden>→</span>}
                  <VersionCard
                    pick={p}
                    label={`v${i + 1}`}
                    latest={i === ps.length - 1}
                    onApprove={() => void setApproved(ids, p.approved ? null : p.id)}
                    onView={onView}
                  />
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
