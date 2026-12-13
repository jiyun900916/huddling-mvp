"use client";

// ☑ 여러 개 골라 정리하기 (slices S29 · decisions D27 · D98)
// - [☑ 선택]을 누르면 카드마다 ✓ 덮개가 생겨요 (카드의 [⋮] 자리를 대신 그려요 → PickMenuButton)
// - 하나라도 고르면: [새 프로젝트 만들기] [기존 프로젝트에 담기] 중에 정해요 (D128)
// - 아래 막대: 빼기(프로젝트 안에서만) · 🗑️ 지우기
// - 큰 창으로 찾아 가며 골라도 고른 것은 남아요. Esc나 화면을 옮기면 끝나요

import { usePathname, useRouter } from "next/navigation";
import { Suspense, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { bringPicks, deletePicks, listDrawers, listPicks, movePicks, putBackDrawers, restorePicks, setDrawerStatus, undoBring, type BringTo } from "@/lib/store";
import { isDone, type Drawer, type Pick } from "@/lib/types";
import { askIfDone } from "./DoneAsk";
import Icon from "./Icon";
import { pickLabel } from "./PickTile";
import { showUndo } from "./Undo";

interface Sel {
  on: boolean;
  ids: Set<string>;
  start: (id?: string) => void;
  toggle: (id: string) => void;
  stop: () => void;
  put: (ids: Set<string>) => void;
}
const Ctx = createContext<Sel>({ on: false, ids: new Set(), start: () => {}, toggle: () => {}, stop: () => {}, put: () => {} });
export const useSelecting = () => useContext(Ctx);

/** ✓ 동그라미 */
export function CheckDot({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-bold shadow ${on ? "border-sky-500 bg-sky-500 text-white" : "border-white bg-white/70 text-transparent"}`}
    >
      ✓
    </span>
  );
}

/** 고르는 중인 카드를 덮는 칸: 누르면 ✓ */
export function SelectCover({ pick }: { pick: Pick }) {
  const { ids, toggle } = useSelecting();
  const on = ids.has(pick.id);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={`${pickLabel(pick)} 고르기`}
      data-select-id={pick.id}
      data-no-hold
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(pick.id);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      className={`absolute inset-0 z-20 cursor-pointer rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 ${on ? "bg-sky-500/20 ring-4 ring-inset ring-sky-500" : "hover:bg-black/10"}`}
    >
      <CheckDot on={on} />
    </button>
  );
}

export function SelectButton({ className = "", label = "선택" }: { className?: string; label?: string }) {
  const { on, start, stop } = useSelecting();
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => (on ? stop() : start())}
      className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${on ? "bg-sky-600 font-medium text-white" : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"} ${className}`}
    >
      {on ? "✓ 고르는 중" : <><Icon name="select" />{` ${label}`}</>}
    </button>
  );
}

/** 한 묶음(찾은 결과 · 프로젝트 제목 · 종류)을 한 번에 고르기 (D129). 고르는 중일 때만 나와요 */
export function SelectGroup({ list, label = "모두 선택" }: { list: Pick[]; label?: string }) {
  const { on, ids, put } = useSelecting();
  if (!on || !list.length) return null;
  const all = list.every((p) => ids.has(p.id));
  return (
    <button
      type="button"
      onClick={() => put(all ? new Set([...ids].filter((id) => !list.some((p) => p.id === id))) : new Set([...ids, ...list.map((p) => p.id)]))}
      className={`shrink-0 rounded-full px-3 py-1 text-sm ring-1 ring-inset ${all ? "bg-sky-600 text-white ring-sky-600" : "bg-white text-sky-700 ring-sky-300 hover:bg-sky-50"}`}
    >
      {all ? "선택 해제" : label}
    </button>
  );
}

export default function SelectingProvider({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(false);
  const [ids, setIds] = useState<Set<string>>(() => new Set());
  const start = useCallback((id?: string) => {
    setOn(true);
    setIds(new Set(id ? [id] : []));
  }, []);
  const stop = useCallback(() => {
    setOn(false);
    setIds(new Set());
  }, []);
  const toggle = useCallback(
    (id: string) =>
      setIds((was) => {
        const next = new Set(was);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    [],
  );
  const value = useMemo(() => ({ on, ids, start, toggle, stop, put: setIds }), [on, ids, start, toggle, stop]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {on && (
        <Suspense fallback={null}>
          <SelectBar />
        </Suspense>
      )}
    </Ctx.Provider>
  );
}

function SelectBar() {
  const { ids, stop } = useSelecting();
  const path = usePathname();
  const router = useRouter();
  const from = useRef(path);
  const here = /^\/drawer\/([^/]+)/.exec(path)?.[1]; // 지금 보는 프로젝트
  const [open, setOpen] = useState<"" | "new" | "old" | "delete">("");
  const [drawers, setDrawers] = useState<Drawer[]>([]);
  const [name, setName] = useState("");
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const n = ids.size;
  const [picks, setPicks] = useState<Pick[]>([]);
  const others = drawers.filter((d) => d.id !== here);
  useEffect(() => {
    void listDrawers().then(setDrawers);
    void listPicks().then(setPicks);
  }, []);

  useEffect(() => {
    if (from.current !== path) stop();
  }, [path, stop]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("[aria-modal]")) return;
      if (open) setOpen("");
      else stop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, stop]);

  const run = async (job: () => Promise<void | false>) => {
    if (busy) return;
    setBusy(true);
    setFail("");
    try {
      if ((await job()) === false) return setBusy(false); // 안 하기로 했어요
      stop();
    } catch (e) {
      setFail(e instanceof Error && /공간/.test(e.message) ? e.message : "저장하지 못했어요. 다시 눌러 주세요.");
      setBusy(false);
    }
  };
  /** 복사해서 담아요 (원본은 그대로, 미지정 자료만 그대로 옮겨요). 새 프로젝트면 그리로 가요 (D131) */
  const putInto = (to: BringTo) =>
    run(async () => {
      const live = new Set(drawers.map((d) => d.id));
      const items = picks.filter((p) => ids.has(p.id)).map((p) => ({ id: p.id, from: (here && p.drawerIds.includes(here) ? here : p.drawerIds.find((d) => live.has(d))) ?? null }));
      const asked = "id" in to ? await askIfDone(to.id) : "yes"; // 🔒 완료한 프로젝트 (D132)
      if (asked === "no") return false;
      const done = await bringPicks(items, to);
      if (done.isNew) router.push(`/drawer/${done.drawer.id}`);
      showUndo(`${n}개를 ‘${done.drawer.name}’에 담았어요`, async () => {
        await undoBring(done);
        if (asked === "reopened") await setDrawerStatus(done.drawer.id, "done");
        if (done.isNew) router.push("/");
      });
    });

  const btn = "flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-2.5 text-sm hover:bg-white/15 disabled:opacity-40 disabled:hover:bg-transparent sm:px-3";

  return (
    <div data-toast className="fixed inset-x-0 bottom-4 z-[60] mx-auto flex w-[calc(100%-1rem)] max-w-xl flex-col gap-2">
      {n > 0 && open === "new" && (
        <form
          aria-label="새 프로젝트 만들기"
          className="flex gap-1.5 rounded-2xl bg-white p-2 text-neutral-900 shadow-xl ring-1 ring-neutral-200"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) void putInto({ name });
          }}
        >
          <input
            autoFocus
            aria-label="새 프로젝트 이름"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            placeholder="새 프로젝트 이름"
            className="h-10 min-w-0 flex-1 rounded-lg border border-neutral-200 px-3 text-base outline-none focus:border-neutral-900 sm:text-sm"
          />
          <button type="submit" disabled={!name.trim() || busy} className="whitespace-nowrap rounded-lg bg-neutral-900 px-3 text-sm text-white disabled:opacity-40">
            {n}개로 만들기
          </button>
        </form>
      )}
      {n > 0 && open === "old" && (
        <ul aria-label="담을 프로젝트 고르기" className="max-h-[50vh] overflow-y-auto rounded-2xl bg-white p-1 text-sm text-neutral-900 shadow-xl ring-1 ring-neutral-200">
          {others.map((d) => (
            <li key={d.id}>
              <button type="button" disabled={busy} onClick={() => void putInto({ id: d.id })} className="flex h-10 w-full items-center gap-2 rounded-lg px-3 text-left hover:bg-neutral-100">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: d.color }} aria-hidden />
                <span className="truncate">{d.name}</span>
                {isDone(d) && <span className="ml-auto shrink-0 text-xs text-neutral-400">완료</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* 하나라도 고르면: 새 프로젝트로 만들지, 있는 프로젝트에 담을지 정해요 (D128) */}
      {n > 0 && open !== "delete" && (
        <div role="group" aria-label="어디에 담을까요?" className="grid grid-cols-2 gap-2">
          {(
            [
              ["new", "＋ 새 프로젝트 만들기"],
              ["old", "기존 프로젝트에 담기"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-expanded={open === k}
              disabled={k === "old" && !others.length}
              onClick={() => setOpen(open === k ? "" : k)}
              className={`h-11 whitespace-nowrap rounded-2xl text-sm font-medium shadow-lg ring-1 ring-neutral-200 disabled:text-neutral-300 ${open === k ? "bg-neutral-200 text-neutral-900" : "bg-white text-neutral-800 hover:bg-neutral-100"}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div role="toolbar" aria-label="고른 자료 정리" className="flex items-center gap-0.5 rounded-2xl bg-neutral-900 p-1.5 pl-3 text-white shadow-lg">
        {open === "delete" ? (
          <>
            <span className="min-w-0 flex-1 text-sm">{fail || `${n}개를 지울까요?`}</span>
            <button type="button" onClick={() => setOpen("")} className={btn}>
              취소
            </button>
            <button
              type="button"
              autoFocus
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const list = [...ids];
                  await deletePicks(list);
                  showUndo(`${n}개를 지웠어요`, () => restorePicks(list));
                })
              }
              className="h-10 rounded-xl bg-red-600 px-4 text-sm font-medium hover:bg-red-500"
            >
              지우기
            </button>
          </>
        ) : (
          <>
            <span role="status" className="min-w-0 flex-1 truncate text-sm tabular-nums">
              {fail || (n ? `${n}개` : "자료를 눌러 골라요")}
            </span>
            {here && (
              <button
                type="button"
                disabled={!n}
                title="이 프로젝트에서만 빼요. 자료는 남아요"
                onClick={() =>
                  void run(async () => {
                    const was = await movePicks([...ids], { drop: here });
                    showUndo(`${n}개를 이 프로젝트에서 뺐어요`, () => putBackDrawers(was));
                  })
                }
                className={btn}
              >
                빼기
              </button>
            )}
            <button type="button" disabled={!n} aria-label="지우기" title="지우기" onClick={() => setOpen("delete")} className={btn}>
              <Icon name="trash" />
            </button>
            <button type="button" aria-label="선택 끝내기" title="선택 끝내기 (Esc)" onClick={stop} className={btn}>
              ✕
            </button>
          </>
        )}
      </div>
    </div>
  );
}
