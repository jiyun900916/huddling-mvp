"use client";

// 🔎 보드 · 일정까지 찾기 (D240 · 사용자: "보드에서만 · 일정에서만 찾고 싶을 수도 있잖아")
// 자료(픽)는 lib/search.ts 장부로 찾고, 여기서는 보드에 적은 글과 일정을 찾아요.
// 결과마다 상태를 같이 보여요 (사용자: "진행 중인지 끝난 건지 표기는 해 줘야 돼")
//   - 보드 글: 그 프로젝트의 상태 · 할 일: 할 일의 진행 상황 · 일: 기간과 오늘을 견줘서

import { useEffect, useState } from "react";
import { getBoard, getSchedule } from "@/lib/store";
import type { BoardItem, Drawer, WorkState } from "@/lib/types";
import type { Box } from "./BoardPeek";
import { hasChosung, isChosungOnly, stripParticle, termsOf } from "@/lib/search";
import { closestWords, squash } from "@/lib/searchText";
import { KNOWN_WORDS, similarWords } from "@/lib/similar";

export type BoardHit = { drawerId: string; drawerName: string; itemId: string; what: string; text: string; state: WorkState | null; at: Box; items: BoardItem[]; paper?: string; sub?: string; hit?: string };
export type PlanHit = { drawerId: string; drawerName: string; key: string; what: "일" | "할 일"; text: string; day?: string; taskId?: string; when: string; state: WorkState; hit?: string };

/** 친 말과 똑같은 이름인가요 (띄어쓰기 · 가운뎃점은 안 봐요): '연말 인쇄 검수' 일정처럼. 이런 것은 맨 위에 보여요 (D397) */
export const isSame = (text: string, query: string) => !!squash(query) && squash(text) === squash(query);

/** 낱말이 모두 들어 있으면 맞아요. 조사는 떼고, 초성만 친 말은 초성으로 */
export function textHas(text: string, query: string): boolean {
  const low = text.toLowerCase();
  return termsOf(query)
    .every((t) => {
      if (isChosungOnly(t)) return hasChosung(text, t);
      const w = (stripParticle(t) ?? t).toLowerCase();
      return low.includes(w);
    });
}

/** 같은 뜻 말이 글 속에 있나요? 한글은 두 글자부터, 영어는 낱말 첫머리부터 (짧은 줄임말은 그 낱말 그대로만) */
const hasLike = (low: string, w: string) => {
  const k = w.toLowerCase();
  if (/[가-힣]/.test(k)) return k.length >= 2 && low.includes(k);
  return low.split(/[^a-z0-9]+/).some((x) => (k.length >= 4 ? x.startsWith(k) : x === k));
};
/** 자료 찾기와 똑같이 너그럽게 (2026-12-27 사용자: "초성, 오타, 영문으로 써도 알아보기로 했잖아").
 *  맞으면 글 속에서 실제로 맞은 말(형광펜 자리)을, 아니면 null */
export function findIn(text: string, query: string, wide = true): string | null {
  if (textHas(text, query)) return query;
  if (!wide) return null;
  const low = text.toLowerCase();
  const hits: string[] = [];
  for (const t of termsOf(query)) {
    const own = stripParticle(t) ?? t;
    const hit = textHas(text, t) ? own : [...similarWords(t), ...similarWords(own)].find((w) => hasLike(low, w));
    if (!hit) return null;
    hits.push(hit);
  }
  return hits.length ? hits.join(" ") : null;
}

const md = (d: string) => `${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}`;
const today = () => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
};

type Loaded = { drawer: Drawer; board: Awaited<ReturnType<typeof getBoard>>; plan: Awaited<ReturnType<typeof getSchedule>> };

/** fix: 자료 찾기가 고쳐 준 말 (fhrh → 로고) · exact: [정확히 일치만] · asTyped: [친 말 그대로 찾기] · empty: 자료에서는 하나도 못 찾음
 * 보드 · 일정은 찾기를 시작할 때 한 번 불러 두고, 치는 동안은 그걸로 찾아요 */
export function useFindMore(query: string, drawers: Drawer[], { fix, exact, asTyped, empty }: { fix?: string; exact?: boolean; asTyped?: boolean; empty?: boolean } = {}) {
  const on = query.trim().length > 0;
  const [loaded, setLoaded] = useState<Loaded[] | null>(null);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    Promise.all(drawers.map(async (drawer) => ({ drawer, board: await getBoard(drawer.id).catch(() => ({ drawerId: drawer.id, items: [], updatedAt: "" })), plan: await getSchedule(drawer.id).catch(() => ({ tasks: [], days: {} })) })))
      .then((all) => alive && setLoaded(all))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [on, drawers]);

  if (!on || !loaded) return { waiting: on, boards: [] as BoardHit[], plans: [] as PlanHit[], fix: undefined as { from: string; to: string } | undefined };
  const first = search(loaded, [query, ...(fix && !exact ? [fix] : [])], !exact);
  if (first.boards.length || first.plans.length || !empty || fix || exact || asTyped || /\s/.test(query.trim())) return { ...first, waiting: false, fix: undefined };
  // 자료엔 없고 보드 · 일정에만 있는 말의 오타 · 한/영 전환 (tjstpt → 선셋)
  const words = new Map<string, number>();
  for (const { board, plan } of loaded)
    for (const text of [...[board, ...(board.more ?? [])].flatMap((b) => b.items.map((it) => (it.type === "text" ? it.text : ""))), ...plan.tasks.map((t) => t.name), ...Object.values(plan.days).flatMap((l) => l.map((c) => c.text))])
      for (const w of (text ?? "").toLowerCase().split(/[^\p{L}\p{N}]+/u)) if (w.length >= 2) words.set(w, (words.get(w) ?? 0) + 1);
  for (const w of closestWords(query.trim(), words, KNOWN_WORDS).slice(0, 6)) {
    const next = search(loaded, [w], true);
    if (next.boards.length || next.plans.length) return { ...next, waiting: false, fix: { from: query.trim(), to: w } };
  }
  return { ...first, waiting: false, fix: undefined };
}

function search(loaded: Loaded[], queries: string[], wide: boolean) {
  const find = (text: string) => {
    for (const q of queries) {
      const hit = findIn(text, q, wide);
      if (hit) return hit;
    }
    return undefined;
  };
  const boards: BoardHit[] = [];
  const plans: PlanHit[] = [];
  const now = today();
  for (const { drawer, board: first, plan } of loaded) {
    const base = { drawerId: drawer.id, drawerName: drawer.name };
    const pstate = drawer.status ?? null;
    for (const [sub, board] of [[undefined, first] as const, ...(first.more ?? []).map((m) => [m.id, m] as const)]) { // 🗂 더한 보드까지
    for (const it of board.items) {
      if (it.hidden) continue;
      const pair: [string, string] | null =
        it.type === "text" ? [it.bg ? (it.lined ? "메모지" : "포스트잇") : "글상자", it.text] : it.type === "frame" ? ["구역", it.name] : it.type === "link" && it.label ? ["선 글", it.label] : null;
      const hit = pair?.[1] ? find(pair[1]) : undefined;
      if (pair && hit) boards.push({ ...base, hit, itemId: it.id, what: pair[0], text: pair[1].replace(/^[☐☑] /gm, "").trim(), state: pstate, at: { x: it.x, y: it.y, w: it.w, h: it.h }, items: board.items, paper: board.paper, sub });
    }
    for (const t of board.comments ?? []) {
      const said = t.remarks.map((r) => r.text).join(" / ");
      const on = t.on ? board.items.find((x) => x.id === t.on) : null;
      const at = on ? { x: on.x, y: on.y, w: on.w, h: on.h } : { x: t.x - 20, y: t.y - 20, w: 40, h: 40 };
      const hit = said ? find(said) : undefined;
      if (hit) boards.push({ ...base, hit, itemId: t.id, what: t.doneAt ? "말풍선 · 해결함" : "말풍선", text: said, state: pstate, at, items: board.items, paper: board.paper, sub });
    }
    }
    for (const task of plan.tasks) {
      const hit = task.name ? find(task.name) : undefined;
      if (!hit) continue;
      const r = task.actual ?? task.plan;
      const state: WorkState = !r ? "todo" : now < r.start ? "todo" : now > r.end ? "done" : "doing";
      plans.push({ ...base, hit, key: task.id, what: "일", text: task.name, taskId: task.id, day: r?.start, when: r ? (r.start === r.end ? md(r.start) : `${md(r.start)} – ${md(r.end)}`) : "날짜 없음", state });
    }
    for (const [day, list] of Object.entries(plan.days)) {
      for (const c of list) {
        const hit = c.text ? find(c.text) : undefined;
        if (hit) plans.push({ ...base, hit, key: c.id, what: "할 일", text: c.text, day, taskId: c.taskId, when: md(day), state: c.state ?? (c.done ? "done" : "todo") });
      }
    }
  }
  plans.sort((a, b) => (b.day ?? "").localeCompare(a.day ?? ""));
  return { boards, plans };
}
