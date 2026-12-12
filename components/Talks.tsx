"use client";

// 💬 말풍선 (slices S56 · decisions D86) — 보드에 콕 찍어 남기는 의견
// - TalkPins: 보드 위 말풍선 (확대해도 같은 크기, 끌어서 옮기기) · TalkCard: 눌렀을 때 열리는 대화 칸 · TalkBar: 도구 막대 위 목록
// - 자료에 꽂은 말풍선은 자료를 따라가요: 자리를 "칸 가운데에서 몇 배"로 기억해요

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { BoardItem, Remark, Talk } from "@/lib/types";

export type TalkShow = "open" | "all" | "none";
/** 지금 열린 말풍선. id가 없으면 아직 안 남긴 새 말풍선 */
export type Talking = { id: string | null; spot: Omit<Talk, "id" | "remarks">; text: string; editing?: string };

const REMARK_MAX = 500; // [가정]
const ME = "나";
const TINTS = ["#0369A1", "#B45309", "#15803D", "#BE185D", "#6D28D9", "#B91C1C", "#0F766E"];
const tintOf = (who: string) => (who === ME ? "#171717" : TINTS[[...who].reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length]);
/** "마케팅 팀장 최다은" → 최 */
const initialOf = (who: string) => [...(who.trim().split(/\s+/).pop() || ME)][0];

const turn = (x: number, y: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)] as const;
};

/** 누른 자리에 있는 맨 앞 칸에 꽂아요. 구역은 다른 게 없을 때만 */
export function pinAt(x: number, y: number, items: BoardItem[]): Talking["spot"] {
  const rank = (it: BoardItem) => (it.type === "frame" ? -1 : it.z);
  const hits = items.flatMap((it) => {
    if (it.hidden || it.type === "link" || !it.w || !it.h) return [];
    const [dx, dy] = turn(x - it.x - it.w / 2, y - it.y - it.h / 2, -it.rotate);
    const fx = dx / it.w;
    const fy = dy / it.h;
    return Math.abs(fx) <= 0.5 && Math.abs(fy) <= 0.5 ? [{ it, fx, fy }] : [];
  });
  const top = hits.sort((a, b) => rank(b.it) - rank(a.it))[0];
  return top ? { x, y, on: top.it.id, fx: top.fx, fy: top.fy } : { x, y };
}

/** 지금 보드 어디에 있나. 꽂힌 칸이 없어졌으면 마지막 자리 */
export function spotOf(t: Talking["spot"], items: BoardItem[]): { x: number; y: number; hidden: boolean } {
  const it = t.on ? items.find((s) => s.id === t.on) : undefined;
  if (!it) return { x: t.x, y: t.y, hidden: false };
  const [dx, dy] = turn((t.fx ?? 0) * it.w, (t.fy ?? 0) * it.h, it.rotate);
  return { x: it.x + it.w / 2 + dx, y: it.y + it.h / 2 + dy, hidden: !!it.hidden };
}

/** 칸이 움직였거나 지워졌으면 마지막 자리를 고쳐 둬요. 바뀐 게 없으면 받은 목록 그대로 */
export function settle(talks: Talk[], prev: BoardItem[], next: BoardItem[]): Talk[] {
  let moved = false;
  const out = talks.map((t) => {
    if (!t.on) return t;
    const p = spotOf(t, next.some((s) => s.id === t.on) ? next : prev);
    if (Math.abs(p.x - t.x) < 0.5 && Math.abs(p.y - t.y) < 0.5) return t;
    moved = true;
    return { ...t, x: p.x, y: p.y };
  });
  return moved ? out : talks;
}

/** 방금 · 5분 전 · 3시간 전 · 12월 13일 */
function ago(iso: string, now: number) {
  const m = Math.floor((now - Date.parse(iso)) / 60000);
  if (m < 1) return "방금";
  if (m < 60) return `${m}분 전`;
  if (m < 24 * 60) return `${Math.floor(m / 60)}시간 전`;
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

function Face({ who, small }: { who: string; small?: boolean }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${small ? "h-5 w-5 text-[10px]" : "h-6 w-6 text-xs"}`}
      style={{ background: tintOf(who) }}
      aria-hidden
    >
      {initialOf(who)}
    </span>
  );
}

export function TalkPins({
  talks,
  items,
  talking,
  who,
  show,
  scale,
  still,
  onOpen,
  onMove,
}: {
  talks: Talk[];
  items: BoardItem[];
  talking: Talking | null;
  who: string;
  show: TalkShow;
  scale: number;
  still: boolean; // 다른 도구를 쥐고 있으면 안 눌려요
  onOpen: (t: Talk) => void;
  onMove: (id: string, x: number, y: number) => void;
}) {
  const grab = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null);
  const [pull, setPull] = useState<{ id: string; x: number; y: number } | null>(null); // 끌고 있는 자리
  const draft = talking && !talking.id ? spotOf(talking.spot, items) : null;
  const shape = "absolute flex h-8 min-w-8 -translate-y-full items-center justify-center gap-0.5 rounded-full rounded-bl-sm bg-white p-1 shadow-md";

  return (
    <>
      {talks.map((t) => {
        const on = talking?.id === t.id;
        if (!on && (show === "none" || (show === "open" && t.doneAt))) return null;
        const p = pull?.id === t.id ? { ...pull, hidden: false } : spotOf(t, items);
        if (p.hidden) return null;
        const first = t.remarks[0];
        return (
          <button
            key={t.id}
            type="button"
            data-talk
            aria-label={`${first.who}의 말풍선: ${first.text.slice(0, 40)}${t.doneAt ? " (해결)" : ""}`}
            title={on ? undefined : `${first.who}: ${first.text.slice(0, 80)}`}
            aria-expanded={on}
            className={`${shape} touch-none ${on ? "ring-2 ring-sky-500" : "ring-1 ring-neutral-200 hover:ring-neutral-400"} ${t.doneAt && !on ? "opacity-60" : ""} ${still ? "pointer-events-none" : "cursor-pointer"}`}
            style={{ zIndex: on ? 100002 : 100001, left: p.x * scale, top: p.y * scale }}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.button !== 0) return;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // 붙잡기를 못 해도 누르기는 돼요
              }
              grab.current = { px: e.clientX, py: e.clientY, x: p.x, y: p.y, moved: false };
            }}
            onPointerMove={(e) => {
              const g = grab.current;
              if (!g) return;
              const dx = e.clientX - g.px;
              const dy = e.clientY - g.py;
              if (!g.moved && Math.hypot(dx, dy) < 5) return;
              g.moved = true;
              setPull({ id: t.id, x: g.x + dx / scale, y: g.y + dy / scale });
            }}
            onPointerUp={() => {
              const moved = !!grab.current?.moved;
              if (moved && pull) onMove(t.id, pull.x, pull.y);
              setPull(null);
              // 끌어 옮긴 뒤에 따라오는 클릭은 열기가 아니에요
              setTimeout(() => (grab.current = null), 0);
            }}
            onPointerCancel={() => {
              grab.current = null;
              setPull(null);
            }}
            onClick={() => {
              if (!grab.current?.moved) onOpen(t);
            }}
          >
            {t.doneAt ? <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-xs text-white">✓</span> : <Face who={first.who} />}
            {t.remarks.length > 1 && <span className="pr-1 text-xs font-medium tabular-nums text-neutral-600">{t.remarks.length}</span>}
          </button>
        );
      })}
      {draft && (
        <span data-talk className={`${shape} pointer-events-none ring-2 ring-sky-500`} style={{ zIndex: 100002, left: draft.x * scale, top: draft.y * scale }} aria-hidden>
          <Face who={who} />
        </span>
      )}
    </>
  );
}

const OTHER = "__other"; // 목록의 "직접 쓰기"
const DOCK = 84; // 아래 도구 막대 높이 (px)

export function TalkCard({
  talking,
  talk,
  at,
  box,
  who,
  names,
  onWho,
  onText,
  onSend,
  onEdit,
  onDelete,
  onDone,
  onClose,
}: {
  talking: Talking;
  talk?: Talk;
  at: { x: number; y: number }; // 말풍선 끝이 가리키는 자리 (보드 창 안 px)
  box: { w: number; h: number };
  who: string;
  names: string[]; // 이 프로젝트 담당자 · 전에 쓴 이름
  onWho: (w: string) => void;
  onText: (t: string) => void;
  onSend: () => void;
  onEdit: (r: Remark | null) => void;
  onDelete: (r: Remark) => void;
  onDone: () => void;
  onClose: () => void;
}) {
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [other, setOther] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const count = talk?.remarks.length ?? 0;

  const fresh = !talk || !!talking.editing;
  useEffect(() => {
    // 폰에서 남긴 의견을 열어 볼 때는 자판이 안 올라오게
    if (fresh || window.matchMedia("(hover: hover)").matches) areaRef.current?.focus({ preventScroll: true });
  }, [fresh]);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); // 새 답글이 보이게
  }, [count]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  // 글에 맞춰 칸이 커져요 (네 줄쯤까지)
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  }, [talking.text]);

  // 자리: 넓으면 말풍선 옆, 좁으면 위 · 아래 중 넓은 쪽
  const W = Math.min(300, box.w - 16);
  const y = Math.min(Math.max(at.y, 0), box.h);
  const right = at.x + 44 + W <= box.w - 8;
  const beside = right || at.x - 12 - W >= 8;
  const left = beside ? (right ? Math.max(at.x + 44, 8) : at.x - 12 - W) : Math.min(Math.max(at.x - W / 2, 8), box.w - W - 8);
  const down = y < (box.h - DOCK) / 2;
  const top = Math.max(beside ? y - 32 : y + 10, 8);
  const bottom = Math.max(box.h - y + (beside ? 0 : 42), DOCK);
  const place = down ? { top, maxHeight: box.h - DOCK - top } : { bottom, maxHeight: box.h - bottom - 8 };

  // 폰: 도구 막대 · 자판에 안 가리게 화면 맨 위에 따로 띄워요
  const phone = box.w < 640;
  const card = (
    <div
      data-talk
      role="dialog"
      aria-label={talk ? "말풍선" : "새 말풍선"}
      className={`${phone ? "fixed inset-x-2 top-2 max-h-[50dvh]" : "absolute"} flex touch-pan-y cursor-default flex-col overflow-hidden rounded-2xl bg-white text-sm text-neutral-900 shadow-xl ring-1 ring-neutral-200`}
      style={phone ? { zIndex: 50 } : { zIndex: 100003, left, width: W, ...place }}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.nativeEvent.isComposing) return;
        e.stopPropagation();
        if (talking.editing) onEdit(null);
        else onClose();
      }}
    >
      {talk && (
        <>
          <div className="flex shrink-0 items-center justify-between border-b border-neutral-100 py-1.5 pl-3 pr-1.5">
            <span className="text-xs text-neutral-500">{talk.doneAt ? "✓ 해결한 의견" : `의견 ${count}개`}</span>
            <span className="flex items-center gap-1">
              <button
                type="button"
                onClick={onDone}
                className={`h-7 rounded-full px-2.5 text-xs font-medium ${talk.doneAt ? "text-neutral-700 ring-1 ring-neutral-200 hover:bg-neutral-100" : "bg-emerald-700 text-white hover:bg-emerald-800"}`}
              >
                {talk.doneAt ? "다시 열기" : "✓ 해결"}
              </button>
              <button type="button" aria-label="닫기" onClick={onClose} className="h-7 w-7 rounded-full text-neutral-500 hover:bg-neutral-100">
                ✕
              </button>
            </span>
          </div>
          <div ref={listRef} data-talk-list className="flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain p-3">
            {talk.remarks.map((r, i) => (
              <div key={r.id} className={`flex gap-2 rounded-lg ${talking.editing === r.id ? "bg-sky-50 ring-4 ring-sky-50" : ""}`}>
                <Face who={r.who} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-1.5 text-xs text-neutral-500">
                    <b className="font-semibold text-neutral-900">{r.who}</b>
                    {ago(r.at, now)}
                    {r.edited && " · 고침"}
                  </p>
                  <p className="whitespace-pre-wrap break-words leading-snug">{r.text}</p>
                  <p className="mt-0.5 flex gap-2 text-xs text-neutral-500">
                    <button type="button" onClick={() => onEdit(r)} className="py-0.5 hover:text-neutral-900 hover:underline">
                      고치기
                    </button>
                    <button type="button" onClick={() => onDelete(r)} title={i === 0 ? "말풍선을 통째로 지워요" : undefined} className="py-0.5 hover:text-red-600 hover:underline">
                      {i === 0 && count > 1 ? "모두 지우기" : "지우기"}
                    </button>
                  </p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="flex shrink-0 flex-col gap-1.5 border-t border-neutral-100 p-2 first:border-t-0">
        {talking.editing ? (
          <p className="flex items-center justify-between pl-1 text-xs text-sky-700">
            고치는 중
            <button type="button" onClick={() => onEdit(null)} className="rounded px-1.5 py-0.5 text-neutral-500 hover:bg-neutral-100">
              취소
            </button>
          </p>
        ) : (
          <div className="flex items-center gap-1.5">
            <Face who={who} small />
            {other ? (
              <input
                autoFocus
                value={who === ME ? "" : who}
                maxLength={30}
                placeholder="이름"
                aria-label="누구 말인지 직접 쓰기"
                onChange={(e) => onWho(e.target.value)}
                onBlur={() => {
                  setOther(false);
                  onWho(who.trim() || ME);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    areaRef.current?.focus();
                  }
                }}
                className="h-7 min-w-0 flex-1 rounded-md bg-neutral-100 px-2 text-xs outline-none focus:ring-1 focus:ring-sky-500"
              />
            ) : (
              <select
                value={who}
                aria-label="누구 말인가요?"
                title="누구 말인가요?"
                onChange={(e) => {
                  if (e.target.value === OTHER) {
                    onWho(ME);
                    setOther(true);
                  } else {
                    onWho(e.target.value);
                    areaRef.current?.focus();
                  }
                }}
                className="h-7 min-w-0 max-w-full truncate rounded-md bg-transparent pr-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
              >
                {[...new Set([ME, ...names, who])].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
                <option value={OTHER}>＋ 직접 쓰기</option>
              </select>
            )}
          </div>
        )}
        <div className="flex items-end gap-1.5">
          <textarea
            ref={areaRef}
            value={talking.text}
            rows={1}
            maxLength={REMARK_MAX}
            placeholder={talk ? "답글을 써요" : "의견을 써요"}
            aria-label={talking.editing ? "의견 고치기" : talk ? "답글" : "의견"}
            onChange={(e) => onText(e.target.value)}
            onKeyDown={(e) => {
              // PC는 Enter = 남기기, Shift+Enter = 줄 바꿈 · 폰은 단추로
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || !window.matchMedia("(hover: hover)").matches) return;
              e.preventDefault();
              onSend();
            }}
            className="min-h-9 min-w-0 flex-1 resize-none rounded-xl bg-neutral-100 px-3 py-2 leading-snug outline-none focus:ring-1 focus:ring-sky-500 max-sm:text-base"
          />
          <button
            type="button"
            aria-label={talking.editing ? "고친 글 저장" : "남기기"}
            title={talking.editing ? "저장 (Enter)" : "남기기 (Enter)"}
            disabled={!talking.text.trim()}
            onClick={onSend}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white hover:bg-sky-700 disabled:bg-neutral-200"
          >
            ↑
          </button>
        </div>
        {talking.text.length >= REMARK_MAX && <p className="pl-1 text-xs text-neutral-500">{REMARK_MAX}자까지 쓸 수 있어요</p>}
      </div>
    </div>
  );
  return phone ? createPortal(card, document.body) : card;
}

/** 도구 막대 위: 무엇을 볼지 · 의견 목록 (누르면 그 자리로) */
export function TalkBar({
  talks,
  show,
  tabIndex,
  onShow,
  onGo,
}: {
  talks: Talk[];
  show: TalkShow;
  tabIndex: number;
  onShow: (s: TalkShow) => void;
  onGo: (t: Talk) => void;
}) {
  const left = talks.filter((t) => !t.doneAt);
  const list = [...(show === "open" ? left : show === "all" ? talks : [])].reverse(); // 새 의견부터
  return (
    <div className="flex w-72 max-w-full flex-col gap-1.5">
      <div className="flex rounded-lg bg-neutral-100 p-0.5" role="group" aria-label="보여 줄 말풍선">
        {(
          [
            ["open", `남은 것 ${left.length}`],
            ["all", `모두 ${talks.length}`],
            ["none", "숨기기"],
          ] as const
        ).map(([s, label]) => (
          <button
            key={s}
            type="button"
            tabIndex={tabIndex}
            aria-pressed={show === s}
            onClick={() => onShow(s)}
            className={`h-7 flex-1 whitespace-nowrap rounded-md text-xs ${show === s ? "bg-white font-semibold text-neutral-900 shadow-sm" : "text-neutral-600"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {list.length > 0 ? (
        <div className="flex max-h-40 flex-col overflow-y-auto" role="list" aria-label="말풍선 목록">
          {list.map((t) => (
            <div key={t.id} role="listitem">
              <button type="button" tabIndex={tabIndex} onClick={() => onGo(t)} className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left hover:bg-neutral-100">
                <Face who={t.remarks[0].who} small />
                <span className={`min-w-0 flex-1 truncate text-xs ${t.doneAt ? "text-neutral-500 line-through" : "text-neutral-800"}`}>{t.remarks[0].text}</span>
                {t.remarks.length > 1 && <span className="shrink-0 text-xs tabular-nums text-neutral-500">답글 {t.remarks.length - 1}</span>}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="px-1.5 py-1 text-xs text-neutral-500">{show === "none" ? "말풍선을 숨겼어요" : "보드를 누르면 그 자리에 의견을 남겨요"}</p>
      )}
    </div>
  );
}
