"use client";

// 📂 더 가져오기 (slices S29 · decisions D27 · D98): 다른 곳에 있는 자료를 찾아 골라 이 프로젝트에도 넣어요. 복사본이 아니라 같은 자료예요

import { useEffect, useMemo, useState } from "react";
import { buildDigIndex } from "@/lib/search";
import { listDrawers, listPicks, movePicks, putBackDrawers } from "@/lib/store";
import type { Drawer, Pick } from "@/lib/types";
import { Choices, ofKind, useChoiceTools } from "./PickChoices";
import { sortPicks } from "./pickSort";
import { showUndo } from "./Undo";

const SHOWN = 60; // 한 번에 보이는 수 [가정]

export default function AddPicks({ drawerId, onClose }: { drawerId: string; onClose: () => void }) {
  const [all, setAll] = useState<Pick[] | null>(null);
  const [drawers, setDrawers] = useState<Drawer[]>([]);
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [max, setMax] = useState(SHOWN);
  const [fail, setFail] = useState(false);
  const { bar, view, sort, kind } = useChoiceTools("all");

  useEffect(() => {
    Promise.all([listPicks(), listDrawers()])
      .then(([ps, ds]) => {
        setAll(ps.filter((p) => !p.drawerIds.includes(drawerId)));
        setDrawers(ds);
      })
      .catch(() => setAll([]));
  }, [drawerId]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const index = useMemo(() => buildDigIndex(all ?? [], drawers), [all, drawers]);
  const list = useMemo(() => {
    if (!all) return [];
    const byId = new Map(all.map((p) => [p.id, p]));
    const found = query.trim() ? index.search(query).flatMap((id) => byId.get(id) ?? []) : all;
    const kept = found.filter((p) => ofKind(p, kind));
    if (sort === "oldest") return kept.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return sortPicks(kept, sort); // 최근순이면 찾은 순서(잘 맞는 것부터) 그대로
  }, [all, index, query, kind, sort]);

  const put = async () => {
    try {
      const was = await movePicks(chosen, { add: drawerId });
      onClose();
      showUndo(`${chosen.length}개를 가져왔어요`, () => putBackDrawers(was));
    } catch {
      setFail(true);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="다른 자료 가져오기" className="flex h-[85dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex flex-col gap-3 border-b border-neutral-100 p-4">
          <div className="flex items-center gap-2">
            <h2 className="mr-auto font-semibold">다른 자료 가져오기</h2>
            <button type="button" onClick={onClose} aria-label="닫기" className="h-8 w-8 rounded-full text-neutral-500 hover:bg-neutral-100">
              ✕
            </button>
          </div>
          <input
            autoFocus
            aria-label="자료 찾기"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setMax(SHOWN);
            }}
            placeholder="🔍 메모 · 프로젝트 이름 · 초성으로 찾기"
            className="h-11 rounded-xl border border-neutral-300 px-4 text-base outline-none focus:border-neutral-900 sm:text-sm"
          />
          <div className="-mx-2 -my-1">{bar}</div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {all && !list.length && <p className="py-16 text-center text-sm text-neutral-500">{all.length ? "찾는 게 없어요" : "가져올 다른 자료가 없어요"}</p>}
          <Choices picks={list.slice(0, max)} view={view} chosen={chosen} onToggle={(id) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))} />
          {list.length > max && (
            <button type="button" onClick={() => setMax(max + SHOWN)} className="mx-auto mt-4 block rounded-full border border-neutral-300 px-4 py-1.5 text-sm hover:border-neutral-700">
              더 보기 ({list.length - max}개)
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 border-t border-neutral-100 px-4 py-3">
          <span className={`min-w-0 flex-1 text-sm ${fail ? "text-red-600" : "text-neutral-500"}`}>
            {fail ? "저장하지 못했어요. 다시 눌러 주세요." : chosen.length ? `${chosen.length}개 골랐어요` : "원래 있던 프로젝트에도 그대로 있어요"}
          </span>
          <button type="button" disabled={!chosen.length} onClick={() => void put()} className="rounded-lg bg-neutral-900 px-5 py-2 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-40">
            가져오기
          </button>
        </div>
      </div>
    </div>
  );
}
