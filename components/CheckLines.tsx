"use client";

// ✓ 처리 기록 목록 (decisions D186) — 노트 '받은 수정 요청'부터 써요
// - ○ 누르면 ✓ + 실선 + 바로 아래 ↳ 어떻게 처리했는지 한 줄
// - 줄마다 꼬리표: 누가 · 언제 (처리하면 처리한 사람 · 때도). 기본은 보이고 [꼬리표 숨기기]로 감춰요 — 기록은 남아요
// - 꼬리표 숨기기는 목록 종류(kind)마다 따로 기억해요

import { useEffect, useState } from "react";
import { ToolArrow } from "./ToolSelect";
import Icon from "./Icon";
import { showUndo } from "./Undo";
import {
  getCheckNames,
  getHideCheckTags,
  setCheckNames,
  setHideCheckTags,
} from "@/lib/store";
import {
  CHANGES_MAX,
  CHANGE_LEN,
  CHECK_BY_LEN,
  type CheckLine,
} from "@/lib/types";

const ME = "나";
const UNKNOWN = "모름";
const NONE = "없음"; // 지시한 사람이 정말 없어요 (내가 챙길 것)
const BLANK = ""; // 공란 — 표시하고 싶지 않을 때
const WHO_SUGGEST = [
  BLANK,
  NONE,
  UNKNOWN,
  "클라이언트",
  "팀장",
  "동료",
  "관계자",
];
const DONE_SUGGEST = ["나", "클라이언트", "팀장", "동료", "관계자"];
/** 목록에 보이는 이름: 나 = 내가 챙길 것, 모름 = 누가 했는지 몰라도 챙길 것 */
const whoOption = (n: string) =>
  n === BLANK
    ? "— (선택 안 함)"
    : n === NONE
      ? "요청자 없음 · 직접 관리" // D245 사용자 점검
      : n === UNKNOWN
        ? "모름"
        : n;
/** 꼬리표: 지시한 사람이 있으면 이름만, 없음(나)이면 시간만, 모름이면 ? 하나 — 글자는 최소로 */
export const askTag = (by: string): { label: string; who: React.ReactNode } =>
  by === BLANK
    ? { label: "", who: "" }
    : by === NONE || by === ME
      ? {
          label: "",
          who: <span className="font-normal text-neutral-500">없음</span>,
        }
      : by === UNKNOWN
        ? {
            label: "",
            who: (
              <span
                title="출처 모름 — 요청이 정말 있었는지 확실치 않아요"
                aria-label="출처 모름"
                className="rounded-full bg-neutral-200 px-1.5 font-semibold text-neutral-600"
              >
                ?
              </span>
            ),
          }
        : { label: "", who: by };
let savedNames: string[] = []; // 직접 쓴 이름 (모든 목록에서 같이)
const OTHER = "__other";
export let lastWho = BLANK;
export const setLastWho = (w: string) => {
  lastWho = w;
}; // 마지막으로 고른 사람 — 다음 줄에도 그대로

const pad = (n: number) => String(n).padStart(2, "0");
/** "12.17 14:20" — 올해가 아니면 "2025.12.17 14:20" */
export function tagTime(iso: string) {
  const d = new Date(iso);
  const day = `${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return d.getFullYear() === new Date().getFullYear()
    ? day
    : `${d.getFullYear()}.${day}`;
}

/** 꼬리표 숨기기 (목록 종류마다) */
export function useHideTags(kind: string): [boolean, (h: boolean) => void] {
  const [all, setAll] = useState<Record<string, boolean>>({});
  useEffect(() => {
    let alive = true;
    getHideCheckTags()
      .then((v) => alive && v && setAll(v))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const set = (h: boolean) => {
    const next = { ...all, [kind]: h };
    setAll(next);
    void setHideCheckTags(next);
  };
  return [!!all[kind], set];
}

export function Tag({
  who,
  at,
  label,
}: {
  who: React.ReactNode;
  at?: string; // 없으면 시간은 빼요 (예전 기록)
  label: string;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1 text-[11px] leading-7 whitespace-nowrap text-neutral-500 tabular-nums">
      {label && <span>{label}</span>}
      {who && <span className="font-medium text-neutral-500">{who}</span>}
      {who && at ? "· " : ""}
      {at && tagTime(at)}
    </span>
  );
}

/** 💊 추가 줄의 알약 버튼 (D217): 둥근 짙은 칩 · ＋ 글자 · 펼치면 표준 화살표(ToolArrow). 아이콘 · 글자 세로 가운데 */
const PILL = "relative inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full bg-[#F2F5F9] px-2.5 text-[11px] font-medium leading-none text-ink hover:bg-[#E8EDF4]";
/** 비어 있으면 마우스를 올렸을 때만 (폰은 늘) — 값이 있으면 늘 보여요 */
// 📅 👤 비어 있는 기한 · 요청자는 아이콘만 (사용자 2026-12-21, D288). 글씨는 PC는 마우스를 올렸을 때, 폰은 눌렀을 때(고르는 동안) 보여요
const ICON_PILL = "group/pill relative inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#F2F5F9] text-neutral-600 hover:bg-[#E8EDF4] hover:text-ink";
const PILL_TIP = "pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-neutral-800 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow transition-opacity [@media(hover:hover)]:group-hover/pill:opacity-100 group-focus-within/pill:opacity-100";
const HIT = "absolute -inset-2.5 h-[calc(100%+20px)] w-[calc(100%+20px)] cursor-pointer opacity-0"; // 누르는 칸 44px (D278)
const PEEK = "[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/add:opacity-100 [@media(hover:hover)]:group-focus-within/add:opacity-100";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
/** 📅 언제까지: 누르면 달력. 지났는데 안 끝났으면 빨강 */
export function Due({
  due,
  done,
  onDue,
  quiet,
  pill,
}: {
  due?: string;
  done: boolean;
  onDue: (d: string) => void;
  quiet?: boolean;
  pill?: boolean; // 추가 줄: 알약 버튼 (D217)
}) {
  const late = !done && !!due && due < today();
  const [, m, d] = (due ?? "").split("-");
  const picker = (
    <input
      type="date"
      aria-label="기한 설정"
      value={due ?? ""}
      onChange={(e) => onDue(e.target.value)}
      onClick={(e) => e.currentTarget.showPicker?.()}
      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
    />
  );
  if (pill && !due)
    return (
      <label className={`${ICON_PILL} ${PEEK}`}>
        <Icon name="cal" className="h-3.5 w-3.5" />
        <span aria-hidden className={PILL_TIP}>기한 설정</span>
        <input type="date" aria-label="기한 설정" value="" onChange={(e) => onDue(e.target.value)} onClick={(e) => e.currentTarget.showPicker?.()} className={HIT} />
      </label>
    );
  if (pill)
    return (
      <label className={`${PILL} tabular-nums`}>
        {`${Number(m)}.${Number(d)}까지`}
        {picker}
      </label>
    );
  return (
    <label
      className={`relative shrink-0 cursor-pointer rounded px-1 text-[11px] leading-6 whitespace-nowrap tabular-nums hover:bg-black/5 ${
        due
          ? done
            ? "text-neutral-500"
            : late
              ? "bg-red-50 font-semibold text-red-600"
              : "bg-amber-50 font-medium text-amber-700"
          : `text-neutral-500 ${quiet ? "sm:opacity-0 sm:group-hover/line:opacity-100 sm:focus-within:opacity-100" : ""}`
      }`}
    >
      {due
        ? late
          ? `${Number(m)}.${Number(d)} 기한 초과`
          : `${Number(m)}.${Number(d)}까지`
        : "＋ 기한 설정"}
      <input
        type="date"
        aria-label="기한 설정"
        value={due ?? ""}
        onChange={(e) => onDue(e.target.value)}
        onClick={(e) => e.currentTarget.showPicker?.()}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </label>
  );
}

/** 누가: 고르기 · 직접 쓰기 */
export function WhoPick({
  value,
  names,
  label,
  onPick,
  className = "",
  done = false,
  pill,
}: {
  pill?: boolean; // 추가 줄: 알약 버튼 (D217)
  done?: boolean; // 처리한 사람 고르기면 짧은 이름으로
  value: string;
  names: string[];
  label: string;
  onPick: (w: string) => void;
  className?: string;
}) {
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  if (typing)
    return (
      <input
        autoFocus
        aria-label={`${label} 직접 쓰기`}
        placeholder="이름"
        maxLength={CHECK_BY_LEN}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        onBlur={() => {
          const w = text.trim();
          if (
            w &&
            !WHO_SUGGEST.includes(w) &&
            !DONE_SUGGEST.includes(w) &&
            !savedNames.includes(w)
          ) {
            savedNames = [w, ...savedNames];
            void setCheckNames(savedNames);
          }
          onPick(w || value);
          setTyping(false);
        }}
        className="h-6 w-20 shrink-0 rounded bg-neutral-100 px-1.5 text-xs outline-none focus:ring-1 focus:ring-sky-500"
      />
    );
  const choose = (v: string) => {
    if (v === OTHER) {
      setText("");
      setTyping(true);
    } else onPick(v);
  };
  const opts = (
    <>
      {[...new Set([...names, value])].map((n) => (
        <option key={n} value={n}>
          {done ? n : whoOption(n)}
        </option>
      ))}
      <option value={OTHER}>직접 쓰기…</option>
    </>
  );
  if (pill && !value)
    return (
      <label className={`${ICON_PILL} ${PEEK}`}>
        <Icon name="person" className="h-3.5 w-3.5" />
        <span aria-hidden className={`${PILL_TIP} left-auto right-0 translate-x-0`}>{label} 선택</span>
        <select aria-label={`${label} 선택`} value={value} onChange={(e) => choose(e.target.value)} className={HIT}>
          {opts}
        </select>
      </label>
    );
  if (pill)
    return (
      <label className={PILL}>
        {whoOption(value).replace(/ \(.*\)$/, "")}
        <ToolArrow />
        <select aria-label={label} title={label} value={value} onChange={(e) => choose(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
          {opts}
        </select>
      </label>
    );
  return (
    <select
      aria-label={label}
      title={label}
      value={value}
      onChange={(e) => {
        if (e.target.value === OTHER) {
          setText("");
          setTyping(true);
        } else onPick(e.target.value);
      }}
      className={`h-6 max-w-24 shrink-0 truncate rounded bg-transparent text-xs hover:bg-black/5 ${className}`}
    >
      {[...new Set([...names, value])].map((n) => (
        <option key={n} value={n}>
          {done ? n : whoOption(n)}
        </option>
      ))}
      <option value={OTHER}>직접 쓰기…</option>
    </select>
  );
}

/** 고를 수 있는 이름: 지시한 사람(names) · 처리한 사람(doers). 직접 쓴 이름은 모든 목록에서 같이 */
export function usePeople(used: string[], who = BLANK) {
  const [known, setKnown] = useState<string[]>(savedNames);
  useEffect(() => {
    let alive = true;
    getCheckNames()
      .then((v) => {
        if (!alive || !v) return;
        savedNames = [...new Set([...savedNames, ...v])];
        setKnown(savedNames);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const people = used.filter(
    (n) => n && n !== NONE && n !== UNKNOWN && n !== ME,
  );
  return {
    names: [...new Set([...WHO_SUGGEST, ...known, ...people, who])],
    doers: [...new Set([...DONE_SUGGEST, ...known, ...people])],
  };
}

export default function CheckLines({
  kind,
  title,
  lines: stored,
  onSave,
  hint = "예: 제목 글씨 더 크게 (Enter)",
  addLabel = "요청 추가",
  doneLabel = "요청",
}: {
  kind: string; // 꼬리표 숨기기를 따로 기억하는 이름 (note · todo · board)
  title: string;
  lines: CheckLine[];
  onSave: (next: CheckLine[]) => Promise<void> | void;
  hint?: string;
  addLabel?: string;
  doneLabel?: string;
}) {
  const [lines, setLines] = useState<CheckLine[]>(stored);
  const [seen, setSeen] = useState(JSON.stringify(stored));
  const [draft, setDraft] = useState("");
  const [who, setWho] = useState(lastWho);
  const [due, setDue] = useState("");
  const [adding, setAdding] = useState(false); // ＋ 요청 추가를 눌렀어요
  const [showDone, setShowDone] = useState(false); // 완료한 것 펼치기
  const [editing, setEditing] = useState<{
    id: string;
    part: "text" | "how";
  } | null>(null);
  const [editText, setEditText] = useState("");
  const [hide, setHide] = useHideTags(kind);
  if (JSON.stringify(stored) !== seen) {
    // 다른 곳(백업 · 다른 탭)에서 바뀌면 따라가요
    setSeen(JSON.stringify(stored));
    setLines(stored);
  }
  const save = (next: CheckLine[]) => {
    setLines(next);
    setSeen(JSON.stringify(next));
    void onSave(next);
  };
  const { names, doers } = usePeople(
    lines.flatMap((l) => [l.by, l.done?.by ?? ""]),
    who,
  );
  const toggle = (l: CheckLine) => {
    if (l.done) {
      const was = l.done;
      save(lines.map((x) => (x.id === l.id ? { ...x, done: undefined } : x)));
      showUndo("처리 표시를 뺐어요", () =>
        save(lines.map((x) => (x.id === l.id ? { ...x, done: was } : x))),
      );
    } else {
      save(
        lines.map((x) =>
          x.id === l.id
            ? { ...x, done: { by: ME, at: new Date().toISOString(), how: "" } }
            : x,
        ),
      );
      setShowDone(true); // 완료한 쪽으로 옮겨 가요 — 바로 ↪ 처리 내용을 적게
      setEditing({ id: l.id, part: "how" });
      setEditText("");
    }
  };
  const commit = () => {
    if (!editing) return;
    const { id, part } = editing;
    setEditing(null);
    if (part === "text") {
      if (!editText.trim()) return;
      save(
        lines.map((x) =>
          x.id === id
            ? { ...x, text: editText.trim().slice(0, CHANGE_LEN) }
            : x,
        ),
      );
    } else
      save(
        lines.map((x) =>
          x.id === id && x.done
            ? {
                ...x,
                done: { ...x.done, how: editText.trim().slice(0, CHANGE_LEN) },
              }
            : x,
        ),
      );
  };
  const drop = (l: CheckLine) => {
    const at = lines.findIndex((x) => x.id === l.id);
    save(lines.filter((x) => x.id !== l.id));
    showUndo("적어 둔 한 줄을 삭제했어요", () => {
      const next = lines.filter((x) => x.id !== l.id);
      next.splice(at, 0, l);
      save(next);
    });
  };
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) commit();
    if (e.key === "Escape") setEditing(null);
  };
  const field =
    "h-7 min-w-0 flex-1 rounded bg-white/70 px-1 text-base outline-none ring-1 ring-sky-400 sm:text-sm";
  const open = lines.filter((l) => !l.done);
  const closed = lines.filter((l) => l.done);
  const setDueOf = (id: string, d: string) =>
    save(lines.map((x) => (x.id === id ? { ...x, due: d || undefined } : x)));
  const box = (l: CheckLine) => (
    <button
      type="button"
      role="checkbox"
      aria-checked={!!l.done}
      aria-label={`${l.text} ${l.done ? "처리함" : "남음"}`}
      onClick={() => toggle(l)}
      className={`mt-1.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] leading-none ${
        l.done
          ? "border-emerald-600 bg-emerald-600 text-white"
          : "border-neutral-400 bg-white hover:border-neutral-700"
      }`}
    >
      {l.done ? "✓" : ""}
    </button>
  );
  const text = (l: CheckLine) =>
    editing?.id === l.id && editing.part === "text" ? (
      <input
        autoFocus
        aria-label="요청 수정"
        value={editText}
        maxLength={CHANGE_LEN}
        onChange={(e) => setEditText(e.target.value)}
        onKeyDown={keys}
        onBlur={commit}
        className={field}
      />
    ) : (
      <button
        type="button"
        title="눌러서 수정"
        onClick={() => {
          setEditing({ id: l.id, part: "text" });
          setEditText(l.text);
        }}
        className="min-w-0 flex-1 text-left text-sm leading-7 break-words text-neutral-800 hover:text-neutral-500"
      >
        {l.text}
      </button>
    );
  const x = (l: CheckLine) => (
    <button
      type="button"
      aria-label={`${l.text} 삭제`}
      onClick={() => drop(l)}
      className="shrink-0 px-1 text-xs leading-7 text-neutral-300 hover:text-neutral-900 sm:opacity-0 sm:group-hover/line:opacity-100 sm:focus-visible:opacity-100"
    >
      ✕
    </button>
  );
  return (
    <section aria-label={title} className="flex flex-col">
      <div className="flex items-center gap-2 leading-7">
        <p className="text-sm font-semibold text-neutral-800">
          {title}{" "}
          {lines.length > 0 && (
            <span className="ml-1 text-xs font-semibold text-emerald-700">
              {open.length ? `${open.length}개 남음` : "모두 처리함"}
            </span>
          )}
        </p>
        {lines.length > 0 && (
          <button
            type="button"
            onClick={() => setHide(!hide)}
            aria-pressed={hide}
            className="ml-auto rounded px-1.5 text-[11px] text-neutral-500 hover:bg-black/5 hover:text-neutral-600"
          >
            {hide ? "태그 보이기" : "태그 숨기기"}
          </button>
        )}
        {lines.length < CHANGES_MAX && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className={`${lines.length ? "" : "ml-auto"} rounded px-1.5 text-xs text-neutral-600 hover:bg-black/5`}
          >
            ＋ {addLabel}
          </button>
        )}
      </div>
      <ul className="flex flex-col">
        {open.map((l) => (
          <li
            key={l.id}
            className="group/line flex min-h-8 items-start gap-2.5"
          >
            {box(l)}
            {text(l)}
            <Due
              due={l.due}
              done={false}
              quiet
              onDue={(d) => setDueOf(l.id, d)}
            />
            {!hide && <Tag {...askTag(l.by)} at={l.at} />}
            {x(l)}
          </li>
        ))}
      </ul>
      {(adding || !lines.length) && lines.length < CHANGES_MAX && (
        <form
          className="group/add flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            save([
              ...lines,
              {
                id: crypto.randomUUID(),
                text: draft.trim().slice(0, CHANGE_LEN),
                by: who,
                at: new Date().toISOString(),
                ...(due ? { due } : {}),
              },
            ]);
            setDraft("");
            setDue("");
            setAdding(true); // 이어서 더 적게
          }}
        >
          <span
            aria-hidden
            className="h-4 w-4 shrink-0 rounded-full border border-dashed border-neutral-300"
          />
          <input
            autoFocus={adding}
            aria-label={`${title} 한 줄 추가`}
            value={draft}
            maxLength={CHANGE_LEN}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
            placeholder={lines.length ? "＋ 한 줄 더 (Enter)" : hint}
            className="h-7 min-w-48 flex-1 bg-transparent text-base outline-none placeholder:text-neutral-400 sm:min-w-40 sm:text-sm"
          />
          {/* 칸이 좁으면 안내 글이 잘리지 않게, 기한 · 요청자는 아랫줄 오른쪽으로 내려가요 (사용자 2026-12-21) */}
          <span className="ml-auto flex shrink-0 items-center gap-2">
          <Due due={due || undefined} done={false} onDue={setDue} pill />
          <WhoPick
            pill
            label="요청자"
            value={who}
            names={names}
            className="text-neutral-500"
            onPick={(w) => {
              setWho(w);
              lastWho = w;
            }}
          />
          </span>
        </form>
      )}
      {closed.length > 0 && (
        <div className="mt-1.5 flex flex-col border-t border-neutral-200 pt-1">
          <button
            type="button"
            aria-expanded={showDone}
            onClick={() => setShowDone(!showDone)}
            className="flex h-8 items-center text-left text-xs text-neutral-600"
          >
            완료한 {doneLabel}{" "}
            <span className="ml-1 font-semibold">{closed.length}</span>
            <span className="ml-auto flex items-center gap-1 text-[11px] text-neutral-500">
              {showDone ? "접기" : "펼치기"} <ToolArrow up={showDone} />
            </span>
          </button>
          {showDone && (
            <ul className="flex flex-col pb-1">
              {closed.map((l) => (
                <li key={l.id} className="group/line flex flex-col pb-1">
                  <div className="flex min-h-8 items-start gap-2.5">
                    {box(l)}
                    {text(l)}
                    {!hide && l.done && (
                      <Tag
                        label=""
                        at={l.done.at}
                        who={
                          <WhoPick
                            label="누가 처리했나요?"
                            done
                            value={l.done.by}
                            names={doers}
                            className="font-medium text-neutral-600"
                            onPick={(w) =>
                              save(
                                lines.map((y) =>
                                  y.id === l.id && y.done
                                    ? { ...y, done: { ...y.done, by: w } }
                                    : y,
                                ),
                              )
                            }
                          />
                        }
                      />
                    )}
                    {x(l)}
                  </div>
                  <div className="-mt-1 flex items-start gap-1 pl-6.5">
                    <span
                      aria-hidden
                      className="text-xs leading-6 text-emerald-700"
                    >
                      ↪
                    </span>
                    {editing?.id === l.id && editing.part === "how" ? (
                      <input
                        autoFocus
                        aria-label={`${l.text} 처리 내용`}
                        placeholder="요청을 어떻게 반영했는지 (비워도 돼요 · Enter)"
                        value={editText}
                        maxLength={CHANGE_LEN}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={keys}
                        onBlur={commit}
                        className={`${field} h-6 text-xs placeholder:text-neutral-400 sm:text-xs`}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditing({ id: l.id, part: "how" });
                          setEditText(l.done?.how ?? "");
                        }}
                        className={`min-w-0 flex-1 text-left text-xs leading-6 break-words ${l.done?.how ? "text-emerald-700" : "text-neutral-500"} hover:opacity-70`}
                      >
                        {l.done?.how || "＋ 처리 내용 적기"}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
