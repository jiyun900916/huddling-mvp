"use client";
import { usePaced } from "./progress";
import { AUTO_GRID } from "./ui";

// 🏷️ 모아 보기 — 자료 종류별로 보기 (decisions D53 · slices S26b)
// - StageBar: [전체] [📌 레퍼런스] [✅ 컨펌 자료] [🏁 최종본] + [＋ 추가하기 ▾]
// - RefGroups: 📌 레퍼런스를 주제 제목별 묶음으로 (제목 ✏️ 한 번에 바꾸기)
// - StageCards: ✅ 컨펌 자료 · 🏁 최종본을 시간순 카드로 (작업 · 날짜·시간)

import justifiedLayout from "justified-layout";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import Icon, { IconText } from "./Icon";
import { NoteDecor, decorFields, decorOf, kindLabel, tapeColorOf } from "./NoteTape";
import { ToolArrow } from "./ToolSelect";
import PickTile, { pickLabel } from "./PickTile";
import { useObjectUrl } from "./useObjectUrl";
import { backFor, useClearTone } from "./useClearTone";
import { PickMenuButton, menuHandlers, useEditMemo, usePickInfo, usePickMenu } from "./PickMenu";
import { stageOf, stampOf, stampShort, stampText } from "./PickInfo";
import { colorOf } from "./Schedule";
import { SelectGroup, josa } from "./Selecting";
import { putAt, showUndo } from "./Undo";
import { useRatios } from "./useRatios";
import { openPick } from "./DocFile";
import AddMenu from "./AddMenu";
import { NoneBox } from "./NoneYet";
import CheckLines from "./CheckLines";
import { listPicks, renameTopic, setApproved, setPickDecor, setPickTape, updatePickAsks, updatePickChanges } from "@/lib/store";
import { productOf } from "@/lib/product";
import { CHANGES_MAX, CHANGE_LEN, PICK_STAGES, TOPIC_MAX, type Pick, type PickStage, type PlanTask } from "@/lib/types";
import More from "./More";
import Lead from "./Lead";

export type StageFilter = "all" | PickStage | "doc"; // doc = 📄 서류 (D60)

export function StageBar({
  drawerId,
  stage,
  counts,
  onStage,
  onDocLink,
  children,
}: {
  drawerId: string;
  stage: StageFilter;
  counts: Record<StageFilter, number>;
  onStage: (s: StageFilter) => void;
  onDocLink?: (url: string, name: string) => Promise<boolean>; // 🔗 문서 링크 (D60)
  children?: React.ReactNode; // ☑ 선택
}) {
  const [link, setLink] = useState("");
  const [linkName, setLinkName] = useState("");
  const items: [StageFilter, string][] = [
    ["all", "전체"],
    ...PICK_STAGES.map(([k, icon, name]) => [k, `[:${icon}:] ${name}`] as [StageFilter, string]),
    ["doc", "[:doc:] 문서"],
  ];
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="flex flex-wrap gap-1" role="group" aria-label="자료 종류로 보기">
        {items.map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={stage === k}
            onClick={() => onStage(k)}
            className={`rounded-full px-3 py-1.5 text-sm ${stage === k ? "bg-ink font-medium text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"}`}
          >
            <IconText>{label}</IconText>
            <span className={`ml-1 text-xs ${stage === k ? "text-white/80" : "text-neutral-600"}`}>{counts[k]}</span>
          </button>
        ))}
      </div>
      <span className="ml-auto flex items-center">{children}</span>
      <AddMenu key={stage} drawerId={drawerId} stage={stage} bar />
      {stage === "doc" && onDocLink && (
        <form
          className="flex w-full flex-wrap items-center gap-1.5 rounded-xl border border-neutral-200 bg-white p-2"
          onSubmit={(e) => {
            e.preventDefault();
            void onDocLink(link, linkName).then((ok) => {
              if (ok) {
                setLink("");
                setLinkName("");
              }
            });
          }}
        >
          <span className="text-sm"><Icon name="link" /></span>
          <input
            aria-label="문서 링크"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="Google 문서 · 시트 · 슬라이드 · 드라이브 · 오피스 · 노션 주소"
            className="min-w-0 flex-[2_1_14rem] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-base outline-none focus:border-neutral-900 sm:text-sm"
          />
          <input
            aria-label="문서 이름"
            value={linkName}
            maxLength={100}
            onChange={(e) => setLinkName(e.target.value)}
            placeholder="이름 (예: 견적서 v2)"
            className="min-w-0 flex-[1_1_8rem] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-base outline-none focus:border-neutral-900 sm:text-sm"
          />
          <button type="submit" disabled={!link.trim()} className="rounded-lg bg-ink px-3 py-1.5 text-sm text-white disabled:opacity-40">
            링크 추가
          </button>
        </form>
      )}
    </div>
  );
}

/** 좁은 사진엔 배지를 짧게: "⭐ 키비주얼 v2" → "⭐ v2" · "지하철 광고 · 2차 A안" → "2차 A안" (D59) */
/** 🩹 시안 노트 테이프 자리 (D289): 사진 윗변 가운데에 걸쳐요. 누르는 칸은 위아래로 넓혀 44px 가깝게 (D278) */
const TAPE = "absolute top-0 left-1/2 z-10 h-5 w-16 -translate-x-1/2 -translate-y-1/2 -rotate-2 cursor-pointer before:absolute before:-inset-x-1 before:-inset-y-3 before:content-['']";

const shortLabel = (l: string | null | undefined) => {
  if (!l) return l;
  const star = l.startsWith("[:starOn:] ") ? "[:starOn:] " : ""; // ★ 확정본 표시는 짧게 줄여도 남겨요
  return l.includes(" · ") ? star + l.split(" · ").pop()! : l.replace(/^(\[:starOn:\] )?.* (v\d+)$/, "$1$2");
};

/** 줄 맞춤 한 묶음 (모아 보기와 같은 모양) */
export function JustifiedGroup({
  picks,
  onView,
  labelOf,
  highlight,
  fill,
  rowHeight,
}: {
  picks: Pick[];
  onView: (p: Pick) => void;
  labelOf?: (p: Pick) => string | null | undefined;
  highlight?: string | null;
  /** 한 줄뿐이면 칸 너비를 꽉 채우게 조금 키워요 (최대 1.35배) — 나란히 놓인 묶음 (사용자 2026-12-22) */
  fill?: boolean;
  /** 나란히 놓인 묶음끼리 사진 높이를 맞춰요 */
  rowHeight?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const ratioOf = useRatios(picks);
  const paced = usePaced(picks.length, 8); // 🧩 불러오는 중엔 나눠 그려요 (D280)
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  const raw =
    width > 0
      ? justifiedLayout(picks.map(ratioOf), {
          containerWidth: width,
          containerPadding: 0,
          boxSpacing: 8,
          targetRowHeight: rowHeight ?? rowHeightFor(width), // 화면 너비 따라 부드럽게 (D277)
          targetRowHeightTolerance: 0.25,
        })
      : null;
  const layout = raw && fill ? fillRow(raw, width) : raw;
  return (
    <div ref={ref} className="relative w-full" style={{ height: layout?.containerHeight ?? 0 }}>
      {layout &&
        picks.slice(0, paced).map((p, i) => {
          const b = layout.boxes[i];
          return (
            <PickTile
              key={p.id}
              pick={p}
              mode="box"
              onView={onView}
              label={b.width < 120 ? shortLabel(labelOf?.(p)) : labelOf?.(p)}
              highlight={p.id === highlight}
              style={{ left: b.left, top: b.top, width: b.width, height: b.height }}
            />
          );
        })}
    </div>
  );
}

/** 줄 높이: 화면 너비 따라 100 ~ 200px (D277) */
const rowHeightFor = (w: number) => Math.round(Math.min(200, Math.max(100, 50 + w * 0.08)));

type Laid = { containerHeight: number; boxes: { left: number; top: number; width: number; height: number }[] };
/** 한 줄짜리 배치를 칸 너비에 맞게 키워요 (사이 간격 8px은 그대로, 최대 1.35배) */
function fillRow<T extends Laid>(l: T, width: number): T {
  const b = l.boxes;
  if (!b.length || b.some((x) => x.top !== b[0].top)) return l;
  const sum = b.reduce((s, x) => s + x.width, 0);
  const k = Math.min(1.35, (width - 8 * (b.length - 1)) / sum);
  if (k <= 1) return l;
  let left = 0;
  const boxes = b.map((x) => {
    const w = x.width * k;
    const box = { ...x, left, width: w, height: x.height * k };
    left += w + 8;
    return box;
  });
  return { ...l, boxes, containerHeight: boxes[0].top * 2 + boxes[0].height };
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
          const to = text.trim();
          if (to !== topic)
            void renameTopic(drawerId, topic, to).then((ids) =>
              showUndo(to ? `주제 이름을 ‘${to}’${josa(to)} 바꿨어요` : `‘${topic}’ 주제를 뺐어요`, () => renameTopic(drawerId, to, topic, ids)),
            );
          setEditing(false);
        }}
      >
        <span aria-hidden><Icon name="pin" /></span>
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
        <button type="submit" onMouseDown={(e) => e.preventDefault()} className="rounded-lg bg-ink px-3 py-1 text-sm text-white">
          저장
        </button>
      </form>
    );
  }
  return (
    <h2 className="group/title flex items-center gap-2 font-semibold">
      <span aria-hidden><Icon name="pin" /></span>
      {topic || <span className="font-normal text-neutral-500">주제 없음</span>}
      <span className="text-sm font-normal text-neutral-500">{count}</span>
      <button
        type="button"
        onClick={() => {
          setText(topic);
          setEditing(true);
        }}
        aria-label={topic ? `${topic} 묶음 이름 바꾸기` : "주제 이름 붙이기"}
        title={topic ? "묶음 이름을 한 번에 바꿔요" : "이 사진들에 주제 이름을 붙여요"}
        className="rounded-full px-1.5 text-sm text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 sm:opacity-0 sm:group-hover/title:opacity-100 sm:focus-visible:opacity-100"
      >
        <Icon name="edit" />
      </button>
    </h2>
  );
}

const PAPER = "bg-[#fbfaf6]"; // 📖 노트 종이색 (D55)
/** 줄 노트 배경 — 한 줄 28px (leading-7) */
const RULED = { backgroundImage: "repeating-linear-gradient(to bottom, transparent 0 27px, #e8e4da 27px 28px)" };

/** 📌 레퍼런스: 주제마다 종이 칸 (D53 · D55) — 주제 없음은 맨 아래 */
export function RefGroups({ drawerId, picks, onView }: { drawerId: string; picks: Pick[]; onView: (p: Pick) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(1000);
  const ratioOf = useRatios(picks);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const groups = new Map<string, Pick[]>();
  for (const p of picks) {
    const k = p.topic ?? "";
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const keys = [...groups.keys()].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b, "ko")));
  // 🧩 묶음 상자 너비 = 사진들이 원래 높이로 놓인 너비 (사진 비율로 계산) — 남는 곳은 같은 줄 상자끼리 나눠요
  const H = rowHeightFor(boxW);
  const natural = (ps: Pick[]) => ps.reduce((s, p) => s + ratioOf(p) * H, 0) + 8 * (ps.length - 1);
  // 남는 곳은 사진 너비에 비례해서 나눠 가져요 → 한 줄의 묶음들이 같은 비율로 커져 사진 높이가 맞아요
  // 화면 전체를 한 가지 모양으로 (사용자 2026-12-22): 묶음이 모두 4장 이하면 나란히, 5장 이상 묶음이 하나라도 있으면 모두 한 줄씩
  const side = keys.every((k) => groups.get(k)!.length < 5);
  const flexOf = (ps: Pick[]) => {
    const n = Math.ceil(natural(ps));
    // 줄에 혼자 남아도 사진이 1.35배 넘게 커지지 않을 만큼만 — 남는 곳은 상자 밖에 (폰은 한 줄을 다 써요)
    return { flex: `${n} 1 ${n + 34}px`, maxWidth: boxW >= 640 ? `min(${Math.ceil(n * 1.35) + 34}px, 100%)` : undefined };
  };
  if (!picks.length) return <NoneBox stage="ref" drawerId={drawerId} />;
  return (
    // 🧩 묶음이 모두 작으면 사진 크기만큼만 — 넓은 화면에서 옆으로 나란히 (사용자 2026-12-22, D299)
    <div ref={box} className={side ? "flex flex-wrap gap-4" : "flex flex-col gap-4"}>
      {keys.length === 1 && keys[0] === "" && (
        <p className="w-full rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-500">
          <Icon name="bulb" /> [⋮] <Icon name="next" /> <b><Icon name="infoItalic" /> 자료 정보</b>에서 주제를 붙이면 주제별로 묶여요
        </p>
      )}
      {keys.map((k, i) => (
        <section
          key={k || "_none"}
          style={side ? flexOf(groups.get(k)!) : undefined}
          className={`flex min-w-0 max-w-full flex-col gap-3 rounded-2xl border border-neutral-200 ${PAPER} p-3 shadow-sm sm:p-4`}
        >
          <div className="flex items-center gap-2 border-b border-dashed border-neutral-300 pb-2">
            <span className="font-mono text-xs text-neutral-500 tabular-nums" aria-hidden>
              {k ? String(i + 1).padStart(2, "0") : "—"}
            </span>
            <TopicTitle drawerId={drawerId} topic={k} count={groups.get(k)!.length} />
          </div>
          <JustifiedGroup picks={groups.get(k)!} onView={onView} fill={side} rowHeight={side ? H : undefined} />
        </section>
      ))}
    </div>
  );
}

/** ✏️ 노트에서 바로 고치기 (D182): 누르면 자료 정보(종류 · 작업 · 시간) 창 */
const EDITABLE = "rounded-md outline-none transition hover:bg-neutral-900/5 hover:ring-1 hover:ring-neutral-300 focus-visible:ring-2 focus-visible:ring-neutral-900";
function InfoButton({ pick, label, className = "", children }: { pick: Pick; label: string; className?: string; children: React.ReactNode }) {
  const info = usePickInfo();
  return (
    <button type="button" onClick={() => info(pick)} aria-label={label} title="눌러서 수정" className={`${EDITABLE} ${className}`}>
      {children}
    </button>
  );
}

function TaskChip({ task, pick }: { task?: PlanTask; pick?: Pick }) {
  if (pick) {
    return (
      <InfoButton pick={pick} label={`작업 수정: ${task?.name ?? "작업명 미지정"}`} className="rounded-full">
        <TaskChip task={task} />
      </InfoButton>
    );
  }
  return task ? (
    <span className="inline-flex w-fit max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: `${colorOf(task.color)}33` }}>
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: colorOf(task.color) }} aria-hidden />
      <span className="truncate">{task.name}</span>
    </span>
  ) : (
    <span className="text-xs text-neutral-500">작업명 미지정</span>
  );
}

function StageCard({ pick, task, onView }: { pick: Pick; task?: PlanTask; onView: (p: Pick) => void }) {
  const src = useObjectUrl(pick.thumb);
  const openMenu = usePickMenu();
  const open = () => {
    openPick(pick, onView);
  };
  return (
    <article data-pick-id={pick.id} className="group/tile relative flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white" {...menuHandlers(openMenu, pick)}>
      <button type="button" onClick={open} aria-label={`${pickLabel(pick)} 크게 보기`} className="block aspect-[4/3] w-full overflow-hidden bg-neutral-100">
        {src ? (
          // 사진 전체가 보이게 — 잘리지 않게 (사용자 2026-12-22, D300)
          // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob
          <img src={src} alt="" className="h-full w-full object-contain transition-transform group-hover/tile:scale-[1.02]" />
        ) : (
          <span className="flex h-full items-center justify-center text-sm text-neutral-500">{pickLabel(pick)}</span>
        )}
      </button>
      <div className="flex flex-col gap-1 p-2.5">
        <TaskChip task={task} />
        <time dateTime={stampOf(pick)} title={stampText(stampOf(pick))} className="text-[11px] whitespace-nowrap text-neutral-600 tabular-nums sm:text-xs">
          <Icon name="clock" /> {stampShort(stampOf(pick))}
        </time>
        {!!pick.changes?.length && <p className="text-xs text-neutral-500"><Icon name="write" /> 변경 사항 {pick.changes.length}개</p>}
        {pick.memo && <More className="hang text-xs text-neutral-700"><Lead icon="memo" />{pick.memo}</More>}
      </div>
      <PickMenuButton pick={pick} className="hover-dots absolute top-1.5 right-1.5 h-7 w-7 text-sm" />
    </article>
  );
}

/** ▦ 카드 모양 (D53): 시간순 (최신 위) */
export function StageCards({ stage, picks, tasks, onView }: { stage: PickStage; picks: Pick[]; tasks: PlanTask[]; onView: (p: Pick) => void }) {
  if (!picks.length) return <NoneBox stage={stage} />;
  const sorted = [...picks].sort((a, b) => stampOf(b).localeCompare(stampOf(a)));
  return (
    <div className={`grid ${AUTO_GRID} gap-3`}>
      {sorted.map((p) => (
        <StageCard key={p.id} pick={p} task={tasks.find((t) => t.id === p.taskId)} onView={onView} />
      ))}
    </div>
  );
}

// ---------- 📖 노트 한 장 (D55) ----------

/** ✍️ 바뀐 점 목록: 적고 Enter = 한 줄 추가 · 줄 누르면 고치기 · ✕ 지우기 */
export function ChangeList({ pick, title, hint = "예: 로고 크기 120% → 100% (Enter)" }: { pick: Pick; title: string; hint?: string }) {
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
  const drop = (i: number) => {
    const gone = lines[i];
    save(lines.filter((_, j) => j !== i));
    showUndo("적어 둔 한 줄을 삭제했어요", async () => {
      const now = (await listPicks()).find((p) => p.id === pick.id)?.changes ?? []; // 그사이 더 적은 줄은 그대로
      await updatePickChanges(pick.id, putAt(now, i, gone));
    });
  };
  const commit = () => {
    if (editing === null) return;
    save(lines.map((l, j) => (j === editing ? editText : l)));
    setEditing(null);
  };
  const row = "flex min-h-7 items-start gap-2";
  const num = "w-5 shrink-0 text-right font-mono text-xs leading-7 text-neutral-500 tabular-nums";
  return (
    <section aria-label={title} className="flex flex-col">
      <p className="text-xs leading-7 font-semibold text-neutral-500">
        <Icon name="write" /> {title} <span className="font-normal text-neutral-500">{lines.length}</span>
      </p>
      <div style={RULED}>
        <ol>
          {lines.map((l, i) => (
            <li key={i} className={`group/line ${row}`}>
              <span className={num}>{i + 1}.</span>
              {editing === i ? (
                <input
                  autoFocus
                  aria-label={`${i + 1}번째 변경 사항`}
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
                  title="눌러서 수정"
                  className="min-w-0 flex-1 text-left text-sm leading-7 break-words hover:text-neutral-500"
                >
                  {l}
                </button>
              )}
              <button
                type="button"
                aria-label={`${i + 1}번째 변경 사항 삭제`}
                onClick={() => drop(i)}
                className="shrink-0 px-1 text-xs leading-7 text-neutral-300 hover:text-neutral-900 sm:opacity-0 sm:group-hover/line:opacity-100 sm:focus-visible:opacity-100"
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
              aria-label="변경 사항 한 줄 추가"
              value={draft}
              maxLength={CHANGE_LEN}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={lines.length ? "＋ 한 줄 더 (Enter)" : hint}
              className="h-7 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-neutral-400 sm:text-sm"
            />
          </form>
        )}
      </div>
    </section>
  );
}

/** 📖 펼친 노트: 왼쪽 쪽 = 그림 · 오른쪽 쪽 = 줄 노트 목록 (600px 아래 폰은 위·아래 한 장 — 가로로 돌린 폰은 두 쪽, D301) */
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
  const back = backFor(useClearTone(pick.image));
  const openMenu = usePickMenu();
  const open = () => {
    openPick(pick, onView);
  };
  return (
    <article
      data-note-id={pick.id}
      data-pick-id={pick.id}
      className={`group/tile relative grid overflow-hidden rounded-2xl border border-neutral-200 ${PAPER} shadow-sm min-[600px]:grid-cols-2`}
      {...menuHandlers(openMenu, pick)}
    >
      {/* 왼쪽 쪽: 그림 — 크기·비율이 달라도 종이 안에 다 보이게 */}
      <div className="relative flex flex-col border-b border-neutral-200 px-5 pt-7 pb-6 min-[600px]:border-r min-[600px]:border-b-0 sm:px-7 min-[600px]:shadow-[inset_-16px_0_18px_-18px_rgba(0,0,0,0.25)]">
        {src ? (
          <div className="flex h-56 w-full items-center justify-center sm:h-72 lg:h-[26rem]">
            {/* 🩹 테이프는 사진 윗변에 걸쳐요 — 사진 크기 · 비율이 달라도 늘 같은 자리. 붙이고 뗄 수 있어요 (사용자 2026-12-21, D289) */}
            <span className="group/shot relative flex max-h-full max-w-full">
              <button type="button" onClick={open} aria-label={`${pickLabel(pick)} 크게 보기`} className="flex max-h-full max-w-full">
                {/* eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob */}
                <img src={src} alt="" style={{ background: back }} className="max-h-56 max-w-full bg-white object-contain shadow-md ring-1 ring-black/5 sm:max-h-72 lg:max-h-[26rem]" />
              </button>
              {pick.noTape ? (
                <button
                  type="button"
                  aria-label="테이프 붙이기"
                  title="테이프 붙이기"
                  onClick={() => void setPickTape(pick.id, true)}
                  className={`${TAPE} rounded-[2px] border border-dashed border-amber-500/60 bg-amber-100/30 opacity-0 transition-opacity focus-visible:opacity-100 active:opacity-100 [@media(hover:hover)]:hover:opacity-100`}
                />
              ) : (
                <NoteDecor
                  decor={decorOf(pick)}
                  color={tapeColorOf(pick)}
                  onMove={(d) => void setPickDecor(pick.id, decorFields(d, tapeColorOf(pick), false))}
                  onRemove={() => {
                    void setPickTape(pick.id, false);
                    showUndo(`${kindLabel(decorOf(pick).kind)} 뗐어요`, () => setPickTape(pick.id, true));
                  }}
                />
              )}
            </span>
          </div>
        ) : (
          <button type="button" onClick={open} aria-label={`${pickLabel(pick)} 크게 보기`} className="flex h-56 w-full items-center justify-center sm:h-72 lg:h-[26rem]">
            <span className="text-sm text-neutral-500">{pickLabel(pick)}</span>
          </button>
        )}
      </div>
      {/* 오른쪽 쪽: 목록 */}
      <div className="flex min-w-0 flex-col gap-1 px-4 pt-4 pb-5 sm:px-6 sm:pt-6">
        <div className="flex flex-wrap items-center gap-1.5 pr-8">{heading}</div>
        {/* 순서 (D216): 작업명 · 버전 → 수정 요청(남은 수) → 바뀐 점 → 메모 → 등록일 · 파일 정보. 수정 요청이 가장 먼저 */}
        <CheckLines kind="note" title="수정 요청" hint="앞으로 수정할 내용 (Enter)" lines={pick.asks ?? []} onSave={(next) => updatePickAsks(pick.id, next)} />
        <ChangeList pick={pick} title={changesTitle} hint="이전 시안과 달라진 점 (Enter)" />
        <MemoLine pick={pick} />
        <InfoButton pick={pick} label={`시간 수정: ${stampText(stampOf(pick))}`} className="-ml-1 mt-1 w-fit px-1 py-0.5 text-left">
          <time dateTime={stampOf(pick)} title={stampText(stampOf(pick))} className="text-xs whitespace-nowrap text-neutral-500 tabular-nums">
            <Icon name="clock" /> {stampShort(stampOf(pick))}
            {pick.width && pick.height ? ` · ${pick.width} × ${pick.height}` : pick.fileName ? ` · ${pick.fileName}` : ""}
          </time>
        </InfoButton>
        {foot}
      </div>
      <PickMenuButton pick={pick} className="hover-dots absolute top-2 right-2 h-7 w-7 text-sm" />
    </article>
  );
}

/** 📝 노트 아래 메모 한 줄: 누르면 바로 메모 고치기 (D182). 없으면 [＋ 메모 쓰기] */
function MemoLine({ pick }: { pick: Pick }) {
  const edit = useEditMemo();
  return (
    <button
      type="button"
      onClick={() => edit(pick)}
      title="눌러서 수정"
      aria-label={pick.memo ? `메모 수정: ${pick.memo}` : "메모 쓰기"}
      className={`${EDITABLE} -ml-1 mt-1 w-fit px-1 py-0.5 text-left text-xs ${pick.memo ? "text-neutral-600" : "text-neutral-500"}`}
    >
      {pick.memo ? <><Icon name="memo" /> {pick.memo}</> : "＋ 메모 쓰기 · 작업 중 기억할 내용"}
    </button>
  );
}

// ---------- 📖 노트 넘기기 (D58) ----------

type Dir = "next" | "prev" | null;

/** 📖 노트 넘김 방식 (D291): 부드럽게 바꾸기(기본) · 책처럼 넘기기. 이 브라우저에 기억해요 */
type FlipStyle = "soft" | "book";
const FLIP_KEY = "repick.noteFlip";
const flipSubs = new Set<() => void>();
const readFlip = (): FlipStyle => {
  try {
    return localStorage.getItem(FLIP_KEY) === "book" ? "book" : "soft";
  } catch {
    return "soft";
  }
};
const setFlip = (v: FlipStyle) => {
  try {
    localStorage.setItem(FLIP_KEY, v);
  } catch {}
  flipSubs.forEach((f) => f());
};
const useFlip = () =>
  useSyncExternalStore(
    (f) => {
      flipSubs.add(f);
      return () => flipSubs.delete(f);
    },
    readFlip,
    () => "soft" as FlipStyle,
  );

/** 📖 넘기는 동안 보여 줄 장의 그림 (D290): 똑같이 복사하되 누를 수 없고, 화면 읽기 · 검사에서는 안 보여요 */
function freezePage(el: HTMLElement): HTMLElement {
  const c = el.cloneNode(true) as HTMLElement;
  for (const n of [c, ...c.querySelectorAll<HTMLElement>("[id],[data-note-id],[data-pick-id]")]) {
    n.removeAttribute("id");
    n.removeAttribute("data-note-id");
    n.removeAttribute("data-pick-id");
  }
  c.setAttribute("aria-hidden", "true");
  c.inert = true;
  return c;
}

/**
 * 📖 부드럽게 바꾸기 (D291 · D293): 앞 장을 새 장 위에 겹쳐 두고 천천히 흐려지게 해요 (크로스페이드).
 * 새 장이 갑자기 "띡" 나타나지 않고, 종이는 그대로라 뒤의 회색 종이도 비치지 않아요.
 */
function fadePage(L: HTMLElement, before: HTMLElement) {
  L.replaceChildren();
  const box = document.createElement("div");
  box.className = "swap-out";
  box.style.cssText = "position:absolute;inset:0;overflow:hidden;";
  box.append(before);
  L.append(box);
  const end = () => L.replaceChildren();
  box.addEventListener("animationend", (e) => e.target === box && end());
  window.setTimeout(() => box.isConnected && end(), 900); // 움직임이 안 돌아도 남지 않게
}

/** 장의 한 부분(가로 x ~ x+width)만 잘라 보여 주기 */
function sliceOf(pageEl: HTMLElement, x: number, width: number, w: number): HTMLElement {
  const box = document.createElement("div");
  box.style.cssText = `position:absolute;top:0;bottom:0;left:0;width:${width}px;overflow:hidden;backface-visibility:hidden;`;
  const inner = pageEl.cloneNode(true) as HTMLElement;
  inner.style.cssText += `position:absolute;top:0;left:${-x}px;width:${w}px;margin:0;`;
  box.append(inner);
  return box;
}

const TURN_STRIPS = 8; // 종이를 세로 띠로 나눠 휘게 해요 — 많을수록 부드럽지만 무거워요

/**
 * 📖 책장 넘기기 (D290 · D292). [책처럼]을 고른 두 쪽 펼침(600px 이상)에서. 폰 한 장은 turnSingle (D301).
 * 종이를 세로 띠 여러 개로 나눠 이어 붙이고, 띠마다 조금씩 더 꺾어서 종이가 휘며 넘어가요:
 * 처음엔 바깥 끝이 먼저 들리고(끝을 잡고 넘기듯), 넘어가며 펴지고, 내려앉을 땐 바깥 끝이 살짝 늦게 닿아요.
 * 앞면은 앞 장, 뒷면은 새 장. 그림자 · 회색 그라데이션은 넣지 않아요 (사용자 2026-12-21).
 */
function turnPage(L: HTMLElement, before: HTMLElement, after: HTMLElement, dir: "next" | "prev") {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!window.matchMedia("(min-width: 600px)").matches) return turnSingle(L, before, after, dir);
  L.replaceChildren();
  const w = L.clientWidth;
  const half = w / 2;
  const next = dir === "next";
  const sw = half / TURN_STRIPS;
  // 종이가 내려앉을 쪽: 처음엔 앞 장 그대로, 종이가 반쯤 넘어가면 글자가 빠지고 빈 종이만 남아요
  // — 내려앉는 종이 둘레로 앞 장 · 새 장 글자가 겹쳐 비치지 않게 (잔상 없음)
  const stay = sliceOf(before, next ? 0 : half, half, w);
  stay.style.left = next ? "0" : `${half}px`;
  stay.style.background = "#fbfaf6"; // 노트 종이색 (PAPER)
  stay.style.borderRadius = next ? "16px 0 0 16px" : "0 16px 16px 0";
  (stay.firstElementChild as HTMLElement).classList.add("turn-stay");
  let parent: HTMLElement | null = null;
  let root: HTMLElement | null = null;
  for (let i = 0; i < TURN_STRIPS; i++) {
    const strip = document.createElement("div");
    strip.className = i === 0 ? `turn ${next ? "turn-next" : "turn-prev"}` : `turn-bend ${next ? "bend-next" : "bend-prev"}`;
    const pos = i === 0 ? (next ? `left:${half}px` : `left:${half - sw}px`) : next ? "left:100%" : "left:-100%";
    strip.style.cssText = `position:absolute;top:0;bottom:0;${pos};width:${sw}px;transform-style:preserve-3d;transform-origin:${next ? "left" : "right"} center;`;
    // 앞면: 앞 장의 이 띠 자리. 뒷면: 다 넘어간 뒤 이 띠가 놓이는 자리의 새 장
    const fx = next ? half + i * sw : half - (i + 1) * sw;
    const bx = next ? half - (i + 1) * sw : half + i * sw;
    const front = sliceOf(before, fx, sw + 1, w);
    const back = sliceOf(after, bx, sw + 1, w);
    back.style.transform = "rotateY(180deg)";
    strip.append(front, back);
    if (parent) parent.append(strip);
    else root = strip;
    parent = strip;
  }
  L.append(stay, root!);
  const leaf = root!;
  const done = (e: AnimationEvent) => {
    if (e.target !== leaf) return; // 띠가 꺾이는 움직임이 끝난 건 넘기기 끝이 아니에요
    leaf.removeEventListener("animationend", done);
    L.replaceChildren();
  };
  leaf.addEventListener("animationend", done);
  window.setTimeout(() => leaf.isConnected && L.replaceChildren(), 1500); // 움직임이 안 돌아도 남지 않게
}

/**
 * 📖 폰(한 장) 책장 넘기기 (사용자 2026-12-22, D301): 왼쪽 끝을 책등으로 삼아요.
 * 다음 장 = 지금 장이 왼쪽으로 넘어가 사라지며 아래 새 장이 보여요.
 * 이전 장 = 새 장이 왼쪽에서 넘어와 덮어요. 종이가 책 밖으로 나가 보이지 않게 노트 안만 보여요.
 */
function turnSingle(L: HTMLElement, before: HTMLElement, after: HTMLElement, dir: "next" | "prev") {
  L.replaceChildren();
  const w = L.clientWidth;
  const next = dir === "next";
  const sw = w / TURN_STRIPS;
  const leafOf = next ? before : after;
  const parts: HTMLElement[] = [];
  if (!next) {
    // 새 장이 덮을 때까지 앞 장이 그대로 보이게 깔아 둬요
    const under = sliceOf(before, 0, w, w);
    under.style.background = "#fbfaf6"; // 노트 종이색 (PAPER)
    parts.push(under);
  }
  let parent: HTMLElement | null = null;
  let root: HTMLElement | null = null;
  for (let i = 0; i < TURN_STRIPS; i++) {
    const strip = document.createElement("div");
    strip.className = i === 0 ? `turn ${next ? "turn-next" : "turn-in"}` : `turn-bend ${next ? "bend-next" : "bend-prev"}`;
    strip.style.cssText = `position:absolute;top:0;bottom:0;left:${i === 0 ? "0" : "100%"};width:${sw}px;transform-style:preserve-3d;transform-origin:left center;`;
    strip.append(sliceOf(leafOf, i * sw, sw + 1, w));
    if (parent) parent.append(strip);
    else root = strip;
    parent = strip;
  }
  parts.push(root!);
  L.style.overflow = "hidden";
  L.style.borderRadius = "16px";
  L.append(...parts);
  const leaf = root!;
  const end = () => {
    L.replaceChildren();
    L.style.overflow = "";
    L.style.borderRadius = "";
  };
  const done = (e: AnimationEvent) => {
    if (e.target !== leaf) return;
    leaf.removeEventListener("animationend", done);
    end();
  };
  leaf.addEventListener("animationend", done);
  window.setTimeout(() => leaf.isConnected && end(), 1500); // 움직임이 안 돌아도 남지 않게
}

/** 노트 한 장을 넘겨 보는 틀: 뒤에 겹친 종이 · 넘김 움직임 · ‹ 이전 장 n / N 다음 장 › · 폰 스와이프 */
function FlipBook({ count, index, dir, onGo: goTo, children }: { count: number; index: number; dir: Dir; onGo: (i: number) => void; children: React.ReactNode }) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const page = useRef<HTMLDivElement>(null); // 지금 장
  const layer = useRef<HTMLDivElement>(null); // 📖 넘어가는 종이를 그리는 곳 (D290)
  const old = useRef<HTMLElement | null>(null); // 넘기기 직전 장의 모습
  const flip = useFlip();
  const onGo = (i: number) => {
    if (i < 0 || i >= count || i === index) return;
    const el = page.current?.firstElementChild as HTMLElement | null;
    old.current = el ? freezePage(el) : null;
    goTo(i);
  };
  useLayoutEffect(() => {
    const prev = old.current;
    old.current = null;
    const L = layer.current;
    const cur = page.current?.firstElementChild as HTMLElement | null;
    if (!prev || !dir || !L || !cur) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (readFlip() === "book") turnPage(L, prev, freezePage(cur), dir);
    else fadePage(L, prev);
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps -- 장이 바뀔 때만
  return (
    <div className="mx-auto flex w-full max-w-[1120px] min-w-0 flex-col xl:flex-1">{/* 넓은 화면에서도 펼친 책 비율로 가운데 (사용자 2026-12-22) */}
      <div
        className="relative"
        onPointerDown={(e) => {
          if (e.pointerType !== "mouse") start.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const s0 = start.current;
          start.current = null;
          if (!s0) return;
          const dx = e.clientX - s0.x;
          const dy = e.clientY - s0.y;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) onGo(index + (dx < 0 ? 1 : -1));
        }}
        onPointerCancel={() => (start.current = null)}
      >
        {count > 2 && <div aria-hidden className="absolute inset-x-6 top-4 -bottom-4 rounded-2xl border border-neutral-200 bg-[#e9e5db]" />}
        {count > 1 && <div aria-hidden className="absolute inset-x-3 top-2 -bottom-2 rounded-2xl border border-neutral-200 bg-[#f1eee6]" />}
        <div ref={page} key={index} className={`relative ${dir === "next" ? "page-next" : dir === "prev" ? "page-prev" : ""}`}>
          {children}
        </div>
        <div ref={layer} aria-hidden className="pointer-events-none absolute inset-0 z-20 [perspective:2600px]" />
      </div>
      {count > 1 && (
        <nav aria-label="노트 넘기기" className="relative mt-5 flex flex-wrap items-center justify-center gap-2 text-sm">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onGo(index - 1)}
            className="rounded-full px-3 py-1.5 text-neutral-700 hover:bg-neutral-200/60 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            ‹ 이전 장
          </button>
          <span className="min-w-12 text-center text-neutral-500 tabular-nums" aria-live="polite">
            {index + 1} / {count}
          </span>
          <button
            type="button"
            disabled={index === count - 1}
            onClick={() => onGo(index + 1)}
            className="rounded-full px-3 py-1.5 text-neutral-700 hover:bg-neutral-200/60 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            다음 장 ›
          </button>
          {/* 📖 넘김 방식 고르기 (D291 → D301): 폰에서도 골라요. 좁은 폰은 아래 줄 가운데, 넓으면 오른쪽 */}
          <div role="group" aria-label="노트 넘김 방식" className="flex w-full items-center justify-center gap-1.5 text-xs text-neutral-500 min-[600px]:absolute min-[600px]:right-0 min-[600px]:w-auto">
            <Icon name="read" />
            <div className="flex gap-0.5 rounded-full bg-neutral-100 p-0.5">
              {(
                [
                  ["soft", "부드럽게"],
                  ["book", "책처럼"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={flip === k}
                  onClick={() => setFlip(k)}
                  className={`rounded-full px-3 py-1 ${flip === k ? "bg-white font-medium text-neutral-900 shadow-sm" : "text-neutral-600 hover:text-neutral-900"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </nav>
      )}
    </div>
  );
}

/** 넘겨 볼 장들 중 지금 장 · 넘기기 (처음엔 first) */
function usePages(ps: Pick[], first: Pick) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [dir, setDir] = useState<Dir>(null);
  const note = useSearchParams().get("note"); // ➜ [⋮] › 검토에서 온 버전 (D184)
  const cur = ps.find((p) => p.id === pickedId) ?? ps.find((p) => p.id === note) ?? first;
  const index = ps.indexOf(cur);
  const go = (i: number) => {
    if (i < 0 || i >= ps.length || i === index) return;
    setDir(i > index ? "next" : "prev");
    setPickedId(ps[i].id);
  };
  return { cur, index, dir, go };
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const dayKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}`;
};
const dayLabel = (iso: string) => `${dayKey(iso)} (${"일월화수목금토"[new Date(iso).getDay()]})`;
const hm = (iso: string) => {
  const d = new Date(iso);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

/** 하루치 컨펌 자료: 표지 줄 + 넘겨 보는 노트 */
/**
 * 버전 줄 (사용자 2026-12-22, D302): 보통은 노트 위 가로 줄.
 * 넓은 화면(1280px 이상)은 양옆이 남으니 노트 왼쪽에 세로로 — 버전 칸 + 노트를 한 묶음으로 가운데 [가정: 1280px].
 */
// 더 넓은 화면(1536px 이상)은 버전 칸을 늘 두 줄 너비로: 1장이면 그 칸 가운데, 2장 이상이면 두 줄로 칸을 채워요 (사용자 2026-12-22)
const SIDE_WRAP = "flex flex-col gap-3 xl:mx-auto xl:w-full xl:max-w-[1272px] xl:flex-row xl:items-start xl:gap-4 2xl:max-w-[1408px]";
const sideOl = (n: number) =>
  `mx-auto flex w-full max-w-[1120px] items-center gap-2 overflow-x-auto px-1 py-2 xl:mx-0 xl:max-h-[34rem] xl:w-auto xl:shrink-0 xl:flex-col xl:overflow-x-hidden xl:overflow-y-auto xl:py-1 2xl:w-[272px] ${
    n > 1 ? "2xl:grid 2xl:grid-cols-2 2xl:content-start 2xl:items-start" : "2xl:items-center"
  }`;
const SIDE_LI = "flex items-center gap-2 xl:flex-col";
const SIDE_ARROW = "text-neutral-300 xl:rotate-90 2xl:hidden";
const SIDE_HEAD = "xl:max-w-[1272px] 2xl:max-w-[1408px]";

function ConfirmDay({ ps, tasks, labels, onView }: { ps: Pick[]; tasks: PlanTask[]; labels: Map<string, string>; onView: (p: Pick) => void }) {
  const { cur, index, dir, go } = usePages(ps, ps[ps.length - 1]);
  const at = stampOf(cur);
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-neutral-50/60 p-3 pb-4 sm:p-4" aria-label={`${dayLabel(at)} 시안`}>
      <header className={`mx-auto flex w-full max-w-[1120px] items-center gap-2 ${ps.length > 1 ? SIDE_HEAD : ""}`}>
        <h2 className="font-semibold"><Icon name="cal" /> {dayLabel(at)}</h2>
        <span className="text-sm text-neutral-500">시안 {ps.length}개</span>
      </header>
      <div className={ps.length > 1 ? SIDE_WRAP : "contents"}>
      {ps.length > 1 && (
        <ol
          ref={(el) => {
            if (el && !el.dataset.init) {
              el.dataset.init = "1";
              el.scrollLeft = el.scrollWidth; // 처음 보는 장(마지막)이 보이게
              el.scrollTop = el.scrollHeight; // 넓은 화면(왼쪽 세로)도
            }
          }}
          className={sideOl(ps.length)}
          aria-label="이날 시안"
        >
          {ps.map((p, i) => (
            <li key={p.id} className={SIDE_LI}>
              {i > 0 && (
                <span className={SIDE_ARROW} aria-hidden>
                  <Icon name="next" />
                </span>
              )}
              <VersionTab pick={p} label={hm(stampOf(p))} latest={false} selected={p.id === cur.id} onSelect={() => go(i)} />
            </li>
          ))}
        </ol>
      )}
      <FlipBook count={ps.length} index={index} dir={dir} onGo={go}>
        <NoteSpread
          pick={cur}
          onView={onView}
          changesTitle="변경 사항"
          heading={
            <>
              <TaskChip task={tasks.find((t) => t.id === cur.taskId)} pick={cur} />
              <InfoButton pick={cur} label={`종류 수정: ${labels.get(cur.id) ?? "시안"}`} className="rounded-full">
                <span className="block rounded-full border border-neutral-300 px-2 py-0.5 text-xs text-neutral-600"><Icon name="ok" /> {labels.get(cur.id)}</span>
              </InfoButton>
            </>
          }
        />
      </FlipBook>
      </div>
    </section>
  );
}

/** ✅ 컨펌 자료: 📖 노트(기본, 날짜별 묶음) · ▦ 카드 */
export function ConfirmNotes({ drawerId, picks, tasks, onView }: { drawerId: string; picks: Pick[]; tasks: PlanTask[]; onView: (p: Pick) => void }) {
  const [mode, setMode] = useState<"note" | "card">("note");
  if (!picks.length) return <NoneBox stage="confirm" drawerId={drawerId} />;
  const asc = [...picks].sort((a, b) => stampOf(a).localeCompare(stampOf(b)));
  const labels = confirmRounds(picks);
  // 날짜별 묶음 (최근 날짜 위, 안은 시간순)
  const days = new Map<string, Pick[]>();
  for (const p of asc) {
    const d = dayKey(stampOf(p));
    days.set(d, [...(days.get(d) ?? []), p]);
  }
  const dayList = [...days.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="보기 모양" className="flex gap-0.5 self-end rounded-full bg-neutral-100 p-0.5 text-xs">
        {(
          [
            ["note", "[:read:] 노트"],
            ["card", "▦ 카드"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={mode === k}
            onClick={() => setMode(k)}
            className={`rounded-full px-3 py-1 ${mode === k ? "bg-white font-medium shadow-sm" : "text-neutral-600 hover:text-neutral-900"}`}
          >
            <IconText>{label}</IconText>
          </button>
        ))}
      </div>
      {mode === "card" ? (
        <StageCards stage="confirm" picks={picks} tasks={tasks} onView={onView} />
      ) : (
        dayList.map(([d, ps]) => <ConfirmDay key={d} ps={ps} tasks={tasks} labels={labels} onView={onView} />)
      )}
    </div>
  );
}

// ✅ 차수 계산은 할 일(lib/todos)과 같이 써요 (4-2) → lib/rounds.ts
import { confirmRounds } from "@/lib/rounds";
export { confirmRounds };

/** 🏁 최종본 묶음 열쇠: 같은 일 + 같은 결과물 (D201). 결과물은 직접 적은 이름 → 메모 · 파일 이름에서 자동 */
export function finalKey(p: Pick, tasks: PlanTask[]): string {
  const t = p.taskId && tasks.some((x) => x.id === p.taskId) ? p.taskId : "";
  return `${t}|${productOf(p).replace(/\s+/g, "").toLowerCase()}`; // 띄어쓰기 · 대소문자는 달라도 같은 결과물
}

/** 🏁 버전: 같은 일 · 같은 결과물끼리 시간순 v1 · v2 (D54 → D201) → "세로 현수막 v2" · 확정본이면 "⭐ 세로 현수막 v2"
 *  버전이 하나뿐이면 번호 없이 "세로 현수막" */
export function finalVersions(picks: Pick[], tasks: PlanTask[]): Map<string, string> {
  const groups = new Map<string, Pick[]>();
  for (const p of picks) {
    if (stageOf(p) !== "final") continue;
    const k = finalKey(p, tasks);
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const out = new Map<string, string>();
  for (const [k, ps] of groups) {
    const tk = k.slice(0, k.indexOf("|"));
    const name = productOf(ps[0]) || tasks.find((t) => t.id === tk)?.name || "작업명 미지정";
    // 🏷️ 앞 · 뒤처럼 이름이 붙은 자료가 이어서 오면 한 버전으로 묶어요 (D197) → "리플렛 앞 v2" · "리플렛 뒤 v2"
    const nums: [Pick, number][] = [];
    let n = 0;
    let prev: Pick | null = null;
    for (const p of [...ps].sort((a, b) => stampOf(a).localeCompare(stampOf(b)))) {
      if (!(p.verName && prev?.verName && prev.verName !== p.verName)) n++;
      nums.push([p, n]);
      prev = p;
    }
    for (const [p, i] of nums) out.set(p.id, `${p.approved ? "[:starOn:] " : ""}${name}${p.verName ? ` ${p.verName}` : ""}${n > 1 ? ` v${i}` : ""}`);
  }
  return out;
}

const SECTION_MAX = 12; // 최종본 · 컨펌 칸에 보일 장 수 [가정] D59

/** 🧹 전체 보기의 종류 칸 머리 (D59) */
export function StageHead({ stage, picks, onMore }: { stage: PickStage; picks: Pick[]; onMore: () => void }) {
  const [, icon, name] = PICK_STAGES.find(([k]) => k === stage)!;
  return (
    <div className="flex items-center gap-2 border-b border-neutral-200 pb-2">
      <h2 className="font-semibold">
        <Icon name={icon} /> {name}
      </h2>
      <span className="text-sm text-neutral-500">{picks.length}</span>
      <SelectGroup list={picks} />
      <button type="button" onClick={onMore} className="ml-auto rounded-full px-2.5 py-1 text-sm text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">
        {name}만 보기 <Icon name="next" />
      </button>
    </div>
  );
}

/** 🧹 전체 보기: 🏁 최종본 · ✅ 컨펌 자료 칸 (최근 것부터 12장) */
export function StageSection({
  stage,
  picks,
  tasks,
  highlight,
  onView,
  onMore,
}: {
  stage: "final" | "confirm";
  picks: Pick[];
  tasks: PlanTask[];
  highlight?: string | null;
  onView: (p: Pick) => void;
  onMore: () => void;
}) {
  if (!picks.length) return null;
  const labels =
    stage === "final"
      ? finalVersions(picks, tasks)
      : new Map(
          [...confirmRounds(picks)].map(([id, r]) => {
            const p = picks.find((x) => x.id === id)!;
            const task = tasks.find((t) => t.id === p.taskId);
            return [id, `${task ? `${task.name} · ` : ""}${r.replace(" 시안 · ", " ").replace(" 시안", "")}`];
          }),
        );
  // 작업끼리 모아서 (최근에 손댄 작업 먼저), 작업 안은 v1 → v2 · 1차 → 2차 순서
  const keyOf = (p: Pick) => (stage === "final" ? finalKey(p, tasks) : p.taskId && tasks.some((t) => t.id === p.taskId) ? p.taskId : "");
  const latest = new Map<string, string>();
  for (const p of picks) if (stampOf(p) > (latest.get(keyOf(p)) ?? "")) latest.set(keyOf(p), stampOf(p));
  const shown = [...picks]
    .sort((a, b) => latest.get(keyOf(b))!.localeCompare(latest.get(keyOf(a))!) || keyOf(a).localeCompare(keyOf(b)) || stampOf(a).localeCompare(stampOf(b)))
    .slice(0, SECTION_MAX);
  return (
    <section className="flex flex-col gap-3" aria-label={stage === "final" ? "최종본" : "시안"}>
      <StageHead stage={stage} picks={picks} onMore={onMore} />
      <JustifiedGroup picks={shown} onView={onView} labelOf={(p) => labels.get(p.id)} highlight={highlight} />
      {picks.length > SECTION_MAX && (
        <button type="button" onClick={onMore} className="self-center rounded-full px-3 py-1 text-sm text-neutral-500 hover:bg-neutral-100">
          ＋ {picks.length - SECTION_MAX}장 더 보기
        </button>
      )}
    </section>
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
        <span className="flex h-full items-center justify-center text-xs text-neutral-500">{pickLabel(pick)}</span>
      )}
      <span className="absolute top-1 left-1 flex gap-1">
        <span className="rounded-full bg-white/95 px-1.5 py-0.5 text-[11px] font-bold text-neutral-900 shadow-sm">{label}</span>
        {pick.approved && <span className="rounded-full bg-[#FFF3C4] px-1.5 py-0.5 text-[11px] text-[#6B4A00] shadow-sm"><Icon name="starOn" /></span>}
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
        className="ml-auto shrink-0 rounded-lg bg-ink px-3 py-1 text-xs font-medium text-white hover:bg-ink-soft disabled:opacity-50"
      >
        {busy ? "담는 중…" : "＋ 새 버전 추가"}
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

/**
 * ★ 확정본 배지 (D180): 확정 전엔 회색 테두리 [☆ 확정하기] → 누르면 바로 노란 [★ 확정본].
 * 확정본은 마우스를 올리면(폰은 늘) ⌄가 보이고, 누르면 아래로 [확정 취소]가 펼쳐져요.
 */
function ApproveBadge({ on, onSet }: { on: boolean; onSet: (v: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", away);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", away);
    };
  }, [open]);
  if (!on) {
    return (
      <button
        type="button"
        onClick={() => onSet(true)}
        aria-label="이 버전을 확정본으로"
        className="inline-flex h-6 items-center gap-1 rounded-full border border-neutral-300 px-2 text-xs font-medium leading-none text-neutral-500 hover:border-[#F5B91F] hover:bg-[#FFF8E6] hover:text-[#7A5A00]"
      >
        <Icon name="star" /> 확정하기
      </button>
    );
  }
  return (
    <span ref={box} className="group/approve relative inline-flex">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="확정본 메뉴"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-6 items-center gap-1 rounded-full border border-[#F5D774] bg-[#FFF3C4] px-2 text-xs font-semibold leading-none text-[#6B4A00]"
      >
        <Icon name="starOn" /> 확정본
        <span className={`flex items-center transition-opacity ${open ? "opacity-100" : "opacity-0 group-hover/approve:opacity-100 group-focus-within/approve:opacity-100 pointer-coarse:opacity-100"}`}>
          <ToolArrow up={open} />
        </span>
      </button>
      {open && (
        <span role="menu" aria-label="확정본 메뉴" className="absolute left-0 top-full z-20 mt-1 w-max rounded-xl border border-neutral-200 bg-white p-1 shadow-lg">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSet(false);
            }}
            className="flex w-full items-center gap-1.5 rounded-lg px-3 py-2 text-left text-sm text-neutral-600 hover:bg-neutral-100"
          >
            <Icon name="star" /> 확정 취소
          </button>
        </span>
      )}
    </span>
  );
}

function FinalGroup({
  task,
  product,
  ps,
  busy,
  onView,
  onUpload,
}: {
  task?: PlanTask;
  product: string;
  ps: Pick[];
  busy: boolean;
  onView: (p: Pick) => void;
  onUpload: (files: File[]) => void;
}) {
  const title = product || task?.name || "";
  // 처음엔 ⭐ 확정본, 없으면 최신 · 넘기기 (D58)
  const { cur, index, dir, go } = usePages(ps, ps.find((p) => p.approved) ?? ps[ps.length - 1]);
  const n = index + 1;
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-neutral-50/60 p-3 pb-4 sm:p-4">
      {/* 제목 줄도 노트와 같은 너비로 가운데 — 넓은 화면에서 [＋ 새 버전 추가]만 멀리 떨어지지 않게 (D298 보완) */}
      <header className={`mx-auto flex w-full max-w-[1120px] items-center gap-2 ${SIDE_HEAD}`}>
        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: task ? colorOf(task.color) : "#d4d4d4" }} aria-hidden />
        <h2 className="truncate font-semibold">{title || <span className="font-normal text-neutral-500">작업명 미지정</span>}</h2>
        {product && task && <span className="shrink-0 truncate text-sm text-neutral-500">{task.name}</span>}
        <span className="shrink-0 text-sm text-neutral-500">버전 {ps.length}개</span>
        <UploadVersion busy={busy} onFiles={onUpload} />
      </header>
      <div className={SIDE_WRAP}>
      <ol
        // 처음엔 최신 버전이 보이게 오른쪽 끝으로 (폰에서 넘치면)
        ref={(el) => {
          if (el && !el.dataset.init) {
            el.dataset.init = "1";
            el.scrollLeft = el.scrollWidth;
            el.scrollTop = el.scrollHeight; // 넓은 화면(왼쪽 세로)도
          }
        }}
        className={sideOl(ps.length)}
        aria-label={`${title || "작업명 미지정"} 버전`}
      >
        {ps.map((p, i) => (
          <li key={p.id} className={SIDE_LI}>
            {i > 0 && (
              <span className={SIDE_ARROW} aria-hidden>
                <Icon name="next" />
              </span>
            )}
            <VersionTab pick={p} label={`v${i + 1}`} latest={i === ps.length - 1} selected={p.id === cur.id} onSelect={() => go(i)} />
          </li>
        ))}
      </ol>
      <FlipBook count={ps.length} index={index} dir={dir} onGo={go}>
      <NoteSpread
        pick={cur}
        onView={onView}
        changesTitle={n > 1 ? `v${n - 1}에서 변경 사항` : "처음 버전 — 담은 것"}
        heading={
          <>
            <span className="text-lg font-bold">{cur.verName ? `${cur.verName} ` : ""}v{n}</span>
            <ApproveBadge key={cur.id} on={!!cur.approved} onSet={(v) => void setApproved([cur.id], v)} />
            {n === ps.length && !cur.approved && <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-xs text-white">최신</span>}
            <TaskChip task={task} pick={cur} />
          </>
        }
      />
      </FlipBook>
      </div>
    </section>
  );
}

/** 🏁 최종본: 작업별 묶음 · 시간순 v1 → v2 → v3 · 고른 버전이 노트로 펼쳐져요 */
export function FinalVersions({
  drawerId,
  picks,
  tasks,
  busy,
  onView,
  onUpload,
}: {
  drawerId: string;
  picks: Pick[];
  tasks: PlanTask[];
  busy: boolean;
  onView: (p: Pick) => void;
  onUpload: (files: File[], taskId: string | null, product: string) => void;
}) {
  if (!picks.length) return <NoneBox stage="final" drawerId={drawerId} />;
  // 같은 일 + 같은 결과물끼리 한 묶음 (D201)
  const groups = new Map<string, Pick[]>();
  for (const p of picks) {
    const k = finalKey(p, tasks);
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const list = [...groups.entries()].map(([k, ps]) => ({ k, ps: [...ps].sort((a, b) => stampOf(a).localeCompare(stampOf(b))) }));
  list.sort((a, b) => stampOf(b.ps[b.ps.length - 1]).localeCompare(stampOf(a.ps[a.ps.length - 1])));
  return (
    <div className="flex flex-col gap-6">
      {list.map(({ k, ps }) => {
        const tk = k.slice(0, k.indexOf("|"));
        const product = productOf(ps[0]);
        return <FinalGroup key={k} task={tasks.find((t) => t.id === tk)} product={product} ps={ps} busy={busy} onView={onView} onUpload={(f) => onUpload(f, tk || null, product)} />;
      })}
    </div>
  );
}
