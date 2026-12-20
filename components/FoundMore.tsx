"use client";

// 🔎 찾기 결과의 보드 글 · 일정 묶음 (D240). 누르면 그 보드 칸 · 일정 날로 가요. 상태를 같이 보여요

import Link from "next/link";
import { useState } from "react";
import Icon from "./Icon";
import { StateIcon, stateName } from "./WorkState";
import type { BoardHit, PlanHit } from "./findMore";
import type { Pick, WorkState } from "@/lib/types";
import BoardPeek from "./BoardPeek";

const PER = 6; // 보드 결과는 한 화면에 6개씩, 모두 작은 그림과 함께 (사용자: 나머지는 다음 쪽으로)

function State({ state }: { state: WorkState | null }) {
  if (!state) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-700">
      <StateIcon state={state} size={12} /> {stateName(state)}
    </span>
  );
}

const row = "flex w-full items-start gap-3 rounded-xl border border-neutral-200 bg-white px-3.5 py-3 text-left hover:border-neutral-400";

export default function FoundMore({ boards, plans, first, picks }: { boards: BoardHit[]; plans: PlanHit[]; first: boolean; picks: Map<string, Pick> }) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(boards.length / PER));
  const at = Math.min(page, pages - 1);
  const onPage = boards.slice(at * PER, at * PER + PER);
  // 이 쪽의 결과를 보드별로 묶어요 (프로젝트마다 보드가 하나)
  const groups = [...onPage.reduce((m, h) => m.set(h.drawerId, [...(m.get(h.drawerId) ?? []), h]), new Map<string, BoardHit[]>()).values()];
  return (
    <>
      {boards.length > 0 && (
        <>
          <h3 className={`text-sm font-semibold text-neutral-700 ${first ? "mt-1" : "mt-4 border-t border-neutral-200 pt-4"}`}>보드에서 찾은 글 {boards.length}개 · 포스트잇 · 글상자 · 구역 · 말풍선</h3>
          {groups.map((list) => (
            <div key={list[0].drawerId} className="flex flex-col gap-2">
              <p className="flex items-center gap-1.5 text-xs text-neutral-500">
                <Icon name="board" /> <span className="truncate font-medium text-neutral-700">{list[0].drawerName}</span> 보드 · {boards.filter((b) => b.drawerId === list[0].drawerId).length}곳
                <State state={list[0].state} />
              </p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {list.map((h) => {
                  return (
                    <li key={h.drawerId + h.itemId}>
                      <Link href={`/drawer/${h.drawerId}?view=board&item=${encodeURIComponent(h.itemId)}`} className={`${row} items-center`}>
                        <BoardPeek items={h.items} at={h.at} picks={picks} paper={h.paper} />
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-3 whitespace-pre-line text-sm text-neutral-900">{h.text}</span>
                          <span className="mt-1 block text-xs text-neutral-500">{h.what}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {pages > 1 && (
            <nav aria-label="보드 결과 쪽" className="flex items-center justify-center gap-2 text-sm">
              <button type="button" disabled={at === 0} onClick={() => setPage(at - 1)} className="rounded-lg border border-neutral-200 px-3 py-1.5 text-neutral-700 hover:border-neutral-500 disabled:opacity-40">
                이전
              </button>
              <span className="text-neutral-500">
                {at + 1} / {pages}
              </span>
              <button type="button" disabled={at === pages - 1} onClick={() => setPage(at + 1)} className="rounded-lg border border-neutral-200 px-3 py-1.5 text-neutral-700 hover:border-neutral-500 disabled:opacity-40">
                다음
              </button>
            </nav>
          )}
        </>
      )}
      {plans.length > 0 && (
        <>
          <h3 className={`text-sm font-semibold text-neutral-700 ${first && boards.length === 0 ? "mt-1" : "mt-4 border-t border-neutral-200 pt-4"}`}>일정 · 할 일 {plans.length}개</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {plans.map((h) => (
              <li key={h.drawerId + h.key}>
                <Link
                  // 할 일은 수정 창 대신 할 일 목록의 그 줄로 (5-2) · 일정은 그 일정을 골라 둬요
                  href={h.what === "할 일" ? `/drawer/${h.drawerId}?view=plan&todo=${encodeURIComponent(h.key)}` : `/drawer/${h.drawerId}?view=plan${h.day ? `&day=${h.day}` : ""}${h.taskId ? `&task=${encodeURIComponent(h.taskId)}` : ""}`}
                  className={row}
                >
                  <span className="mt-0.5 text-lg leading-none text-neutral-500">
                    <Icon name="cal" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-sm text-neutral-900">{h.text}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-neutral-500">
                      <span>{h.when}</span>· <span className="truncate">{h.drawerName}</span>· {h.what === "일" ? "일정" : "할 일"}
                      <State state={h.state} />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
