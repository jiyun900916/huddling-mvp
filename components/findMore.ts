"use client";

// 🔎 보드 · 일정까지 찾기 (D240 · 사용자: "보드에서만 · 일정에서만 찾고 싶을 수도 있잖아")
// 자료(픽)는 lib/search.ts 장부로 찾고, 여기서는 보드에 적은 글과 일정을 찾아요.
// 결과마다 상태를 같이 보여요 (사용자: "진행 중인지 끝난 건지 표기는 해 줘야 돼")
//   - 보드 글: 그 프로젝트의 상태 · 할 일: 할 일의 진행 상황 · 일: 기간과 오늘을 견줘서

import { useEffect, useState } from "react";
import { getBoard, getSchedule } from "@/lib/store";
import type { BoardItem, Drawer, WorkState } from "@/lib/types";
import type { Box } from "./BoardPeek";
import { isChosungOnly, stripParticle, toChosung } from "@/lib/search";

export type BoardHit = { drawerId: string; drawerName: string; itemId: string; what: string; text: string; state: WorkState | null; at: Box; items: BoardItem[]; paper?: string };
export type PlanHit = { drawerId: string; drawerName: string; key: string; what: "일" | "할 일"; text: string; day?: string; taskId?: string; when: string; state: WorkState };

/** 낱말이 모두 들어 있으면 맞아요. 조사는 떼고, 초성만 친 말은 초성으로 */
export function textHas(text: string, query: string): boolean {
  const low = text.toLowerCase();
  const cho = toChosung(text);
  return query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .every((t) => {
      if (isChosungOnly(t)) return cho.includes(t);
      const w = (stripParticle(t) ?? t).toLowerCase();
      return low.includes(w);
    });
}

const md = (d: string) => `${Number(d.slice(5, 7))}.${Number(d.slice(8, 10))}`;
const today = () => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
};

type Loaded = { drawer: Drawer; board: Awaited<ReturnType<typeof getBoard>>; plan: Awaited<ReturnType<typeof getSchedule>> };

/** 보드 · 일정은 찾기를 시작할 때 한 번 불러 두고, 치는 동안은 그걸로 찾아요 */
export function useFindMore(query: string, drawers: Drawer[]) {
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

  if (!on || !loaded) return { boards: [] as BoardHit[], plans: [] as PlanHit[] };
  const boards: BoardHit[] = [];
  const plans: PlanHit[] = [];
  const now = today();
  for (const { drawer, board, plan } of loaded) {
    const base = { drawerId: drawer.id, drawerName: drawer.name };
    const pstate = drawer.status ?? null;
    for (const it of board.items) {
      if (it.hidden) continue;
      const pair: [string, string] | null =
        it.type === "text" ? [it.bg ? (it.lined ? "메모지" : "포스트잇") : "글상자", it.text] : it.type === "frame" ? ["구역", it.name] : it.type === "link" && it.label ? ["선 글", it.label] : null;
      if (pair && pair[1] && textHas(pair[1], query)) boards.push({ ...base, itemId: it.id, what: pair[0], text: pair[1].replace(/^[☐☑] /gm, "").trim(), state: pstate, at: { x: it.x, y: it.y, w: it.w, h: it.h }, items: board.items, paper: board.paper });
    }
    for (const t of board.comments ?? []) {
      const said = t.remarks.map((r) => r.text).join(" / ");
      const on = t.on ? board.items.find((x) => x.id === t.on) : null;
      const at = on ? { x: on.x, y: on.y, w: on.w, h: on.h } : { x: t.x - 20, y: t.y - 20, w: 40, h: 40 };
      if (said && textHas(said, query)) boards.push({ ...base, itemId: t.id, what: t.doneAt ? "말풍선 · 해결함" : "말풍선", text: said, state: pstate, at, items: board.items, paper: board.paper });
    }
    for (const task of plan.tasks) {
      if (!task.name || !textHas(task.name, query)) continue;
      const r = task.actual ?? task.plan;
      const state: WorkState = !r ? "todo" : now < r.start ? "todo" : now > r.end ? "done" : "doing";
      plans.push({ ...base, key: task.id, what: "일", text: task.name, taskId: task.id, day: r?.start, when: r ? (r.start === r.end ? md(r.start) : `${md(r.start)} – ${md(r.end)}`) : "날짜 없음", state });
    }
    for (const [day, list] of Object.entries(plan.days)) {
      for (const c of list) {
        if (c.text && textHas(c.text, query)) plans.push({ ...base, key: c.id, what: "할 일", text: c.text, day, taskId: c.taskId, when: md(day), state: c.state ?? (c.done ? "done" : "todo") });
      }
    }
  }
  plans.sort((a, b) => (b.day ?? "").localeCompare(a.day ?? ""));
  return { boards, plans };
}
