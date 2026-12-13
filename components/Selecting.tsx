"use client";

// ☑ 여러 개 골라 정리하기 (slices S29 · decisions D27 · D98)
// - [☑ 선택]을 누르면 카드마다 ✓ 덮개가 생겨요 (카드의 [⋮] 자리를 대신 그려요 → PickMenuButton)
// - 아래 막대: 모두 · 📁 프로젝트에 넣기 · 빼기(프로젝트 안에서만) · 🗑️ 지우기
// - 큰 창으로 찾아 가며 골라도 고른 것은 남아요. Esc나 화면을 옮기면 끝나요

import { usePathname } from "next/navigation";
import { Suspense, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createDrawer, deleteDrawer, deletePicks, listDrawers, movePicks, putBackDrawers, restorePicks } from "@/lib/store";
import type { Drawer, Pick } from "@/lib/types";
import { pickLabel } from "./PickTile";
import { showUndo } from "./Undo";

interface Sel {
  on: boolean;
  ids: Set<string>;
  start: (id?: string) => void;
  toggle: (id: string) => void;
  stop: () => void;
}
const Ctx = createContext<Sel>({ on: false, ids: new Set(), start: () => {}, toggle: () => {}, stop: () => {} });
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

export function SelectButton({ className = "" }: { className?: string }) {
  const { on, start, stop } = useSelecting();
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => (on ? stop() : start())}
      className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${on ? "bg-sky-600 font-medium text-white" : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"} ${className}`}
    >
      {on ? "✓ 고르는 중" : "☑ 선택"}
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
  const value = useMemo(() => ({ on, ids, start, toggle, stop }), [on, ids, start, toggle, stop]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {on && (
        <Suspense fallback={null}>
          <SelectBar onAll={setIds} />
        </Suspense>
      )}
    </Ctx.Provider>
  );
}

function SelectBar({ onAll }: { onAll: (ids: Set<string>) => void }) {
  const { ids, stop } = useSelecting();
  const path = usePathname();
  const from = useRef(path);
  const here = /^\/drawer\/([^/]+)/.exec(path)?.[1]; // 지금 보는 프로젝트
  const [open, setOpen] = useState<"" | "into" | "delete">("");
  const [drawers, setDrawers] = useState<Drawer[]>([]);
  const [name, setName] = useState("");
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const n = ids.size;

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

  const run = async (job: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setFail("");
    try {
      await job();
      stop();
    } catch {
      setFail("저장하지 못했어요. 다시 눌러 주세요.");
      setBusy(false);
    }
  };
  const putInto = (d: Drawer, isNew = false) =>
    run(async () => {
      const was = await movePicks([...ids], { add: d.id });
      showUndo(`${n}개를 ‘${d.name}’에 넣었어요`, async () => {
        await putBackDrawers(was);
        if (isNew) await deleteDrawer(d.id);
      });
    });
  const makeNew = () => {
    const want = name.trim();
    if (!want) return;
    const known = drawers.some((d) => d.name.toLowerCase() === want.toLowerCase());
    void createDrawer(want)
      .then((d) => putInto(d, !known))
      .catch(() => setFail("만들지 못했어요. 다시 눌러 주세요."));
  };

  /** 지금 화면에 있는 것 모두. 이미 다 골랐으면 풀어요 (옮겨 온 앞 화면이 숨어서 남아 있을 수 있어 보이는 것만 세요) */
  const all = () => {
    const seen = [...document.querySelectorAll<HTMLElement>("[data-select-id]")].filter((el) => el.getClientRects().length > 0).map((el) => el.dataset.selectId!);
    const whole = seen.length > 0 && seen.every((id) => ids.has(id));
    onAll(whole ? new Set([...ids].filter((id) => !seen.includes(id))) : new Set([...ids, ...seen]));
  };
  const btn = "flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-2.5 text-sm hover:bg-white/15 disabled:opacity-40 disabled:hover:bg-transparent sm:px-3";

  return (
    <div data-toast className="fixed inset-x-0 bottom-4 z-[60] mx-auto flex w-[calc(100%-1rem)] max-w-xl flex-col gap-2">
      {open === "into" && (
        <div role="group" aria-label="넣을 프로젝트 고르기" className="flex max-h-[50vh] flex-col self-center overflow-hidden rounded-2xl bg-white text-sm text-neutral-900 shadow-xl ring-1 ring-neutral-200 max-sm:w-full sm:w-80">
          <form
            className="flex gap-1.5 border-b border-neutral-100 p-2"
            onSubmit={(e) => {
              e.preventDefault();
              makeNew();
            }}
          >
            <input
              aria-label="새 프로젝트 이름"
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
              placeholder="＋ 새 프로젝트 이름"
              className="h-9 min-w-0 flex-1 rounded-lg border border-neutral-200 px-3 text-base outline-none focus:border-neutral-900 sm:text-sm"
            />
            <button type="submit" disabled={!name.trim() || busy} className="rounded-lg bg-neutral-900 px-3 text-white disabled:opacity-40">
              만들기
            </button>
          </form>
          <ul className="overflow-y-auto p-1">
            {drawers
              .filter((d) => d.id !== here)
              .map((d) => (
                <li key={d.id}>
                  <button type="button" disabled={busy} onClick={() => void putInto(d)} className="flex h-10 w-full items-center gap-2 rounded-lg px-3 text-left hover:bg-neutral-100">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} aria-hidden />
                    <span className="truncate">{d.name}</span>
                  </button>
                </li>
              ))}
          </ul>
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
            <button type="button" onClick={all} title="지금 화면에 있는 것 모두 고르기 · 다시 누르면 풀기" className={btn}>
              모두
            </button>
            <button
              type="button"
              disabled={!n}
              aria-expanded={open === "into"}
              onClick={() => {
                setOpen(open ? "" : "into");
                void listDrawers().then(setDrawers);
              }}
              className={btn}
            >
              📁 <span className="max-sm:hidden">프로젝트에 </span>넣기
            </button>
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
              🗑️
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
