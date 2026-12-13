"use client";

// 📂 더 가져오기 (slices S29 · decisions D27 · D98): 다른 곳에 있는 자료를 찾아 골라 이 프로젝트에도 넣어요. 복사본이 아니라 같은 자료예요

import { useEffect, useMemo, useState } from "react";
import { buildDigIndex } from "@/lib/search";
import { listDrawers, listPicks, movePicks, putBackDrawers } from "@/lib/store";
import type { Drawer, Pick } from "@/lib/types";
import { DocPreview, isDoc } from "./DocFile";
import { pickLabel } from "./PickTile";
import { useObjectUrl } from "./useObjectUrl";
import { CheckDot } from "./Selecting";
import { showUndo } from "./Undo";

const SHOWN = 60; // 한 번에 보이는 수 [가정]

export default function AddPicks({ drawer, onClose }: { drawer: Drawer; onClose: () => void }) {
  const [all, setAll] = useState<Pick[] | null>(null);
  const [drawers, setDrawers] = useState<Drawer[]>([]);
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [max, setMax] = useState(SHOWN);
  const [fail, setFail] = useState(false);

  useEffect(() => {
    Promise.all([listPicks(), listDrawers()])
      .then(([ps, ds]) => {
        setAll(ps.filter((p) => !p.drawerIds.includes(drawer.id)));
        setDrawers(ds);
      })
      .catch(() => setAll([]));
  }, [drawer.id]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const index = useMemo(() => buildDigIndex(all ?? [], drawers), [all, drawers]);
  const list = useMemo(() => {
    if (!all || !query.trim()) return all ?? [];
    const byId = new Map(all.map((p) => [p.id, p]));
    return index.search(query).flatMap((id) => byId.get(id) ?? []);
  }, [all, index, query]);

  const put = async () => {
    try {
      const was = await movePicks(chosen, { add: drawer.id });
      onClose();
      showUndo(`${chosen.length}개를 ‘${drawer.name}’에 넣었어요`, () => putBackDrawers(was));
    } catch {
      setFail(true);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="다른 자료 가져오기" className="flex h-[85dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <div className="flex flex-col gap-3 border-b border-neutral-100 p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">다른 자료 가져오기</h2>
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
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {all && !list.length && <p className="py-16 text-center text-sm text-neutral-500">{all.length ? "찾는 게 없어요" : "가져올 다른 자료가 없어요"}</p>}
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {list.slice(0, max).map((p) => (
              <li key={p.id}>
                <Choice pick={p} on={chosen.includes(p.id)} onClick={() => setChosen((c) => (c.includes(p.id) ? c.filter((x) => x !== p.id) : [...c, p.id]))} />
              </li>
            ))}
          </ul>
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
            넣기
          </button>
        </div>
      </div>
    </div>
  );
}

function Choice({ pick, on, onClick }: { pick: Pick; on: boolean; onClick: () => void }) {
  const src = useObjectUrl(pick.thumb);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={`${pickLabel(pick)} 고르기`}
      title={pickLabel(pick)}
      onClick={onClick}
      className={`relative block aspect-square w-full overflow-hidden rounded-lg bg-neutral-100 outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 ${on ? "ring-4 ring-sky-500" : "ring-1 ring-black/5"}`}
    >
      {isDoc(pick) ? (
        <DocPreview pick={pick} />
      ) : src ? (
        // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full items-center justify-center p-2 text-xs text-neutral-500">
          <span className="line-clamp-3">{pickLabel(pick)}</span>
        </span>
      )}
      <CheckDot on={on} />
    </button>
  );
}
