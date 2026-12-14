"use client";

// 🧹 직접 나누기 창 (D152): 사진을 여러 장 눌러 고르고 → 이름을 붙여요. 붙인 이름은 언제든 고치고 떼고 옮겨요
// - 여기서 붙인 이름은 [자동 정리 → 나누는 기준 → 직접]에서만 써요. 자료에 적어 둔 정보는 안 바꿔요

import { useEffect, useState } from "react";
import CloseX from "./CloseX";
import { Choices } from "./PickChoices";
import { TOPIC_MAX, type Pick } from "@/lib/types";

const NONE = "이름 없는 자료";
const SMALL = "h-8 shrink-0 whitespace-nowrap rounded-full px-3 text-xs ring-1 ring-inset";

export default function BinDialog({
  list,
  start,
  onName,
  onUndo,
  onClose,
}: {
  list: { pick: Pick; bin?: string }[]; // 보드 위의 자료
  start: string[]; // 먼저 골라 둘 자료
  onName: (picks: string[], bin: string) => void; // 빈 이름 = 떼기
  onUndo: () => void;
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState<string[]>(start);
  const [text, setText] = useState("");
  const [renaming, setRenaming] = useState<{ from: string; to: string } | null>(null);
  const [done, setDone] = useState(0); // 이 창에서 바꾼 횟수
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (renaming) setRenaming(null);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, renaming]);

  const names = [...new Set(list.flatMap((l) => l.bin ?? []))].sort((a, b) => a.localeCompare(b, "ko", { numeric: true }));
  const groups = [...names, ""].map((bin) => ({ bin, picks: list.filter((l) => (l.bin ?? "") === bin).map((l) => l.pick) })).filter((g) => g.picks.length);
  const give = (picks: string[], bin: string) => {
    onName(picks, bin);
    setDone(done + 1);
  };
  const put = (bin: string) => {
    if (!chosen.length) return;
    give(chosen, bin);
    setChosen([]);
    setText("");
  };
  const rename = () => {
    const to = renaming?.to.trim();
    if (renaming && to && to !== renaming.from) give(list.filter((l) => l.bin === renaming.from).map((l) => l.pick.id), to);
    setRenaming(null);
  };
  const n = chosen.length;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 text-left sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="직접 나누기" className="relative flex h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white text-sm text-neutral-900 shadow-xl sm:h-[84dvh] sm:rounded-2xl">
        <div className="border-b border-neutral-100 px-4 pb-3 pt-4">
          <CloseX onClose={onClose} className="absolute right-3 top-3" />
          <h2 className="pr-10 text-base font-semibold">직접 나누기</h2>
          <div className="mt-1 flex min-h-8 items-center gap-2">
            <p className="text-neutral-500">사진을 여러 장 눌러 고르고 이름을 붙여요</p>
            {done > 0 && (
              <button
                type="button"
                onClick={() => {
                  onUndo();
                  setDone(done - 1);
                }}
                className={`${SMALL} ml-auto text-neutral-700 ring-neutral-300 hover:bg-neutral-100`}
              >
                되돌리기
              </button>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
          {groups.map((g) => {
            const ids = g.picks.map((p) => p.id);
            const whole = ids.every((id) => chosen.includes(id));
            return (
              <section key={g.bin || "none"} aria-label={g.bin || NONE} className="pt-4">
                <div className="mb-2 flex min-h-9 items-center gap-2">
                  {renaming && renaming.from === g.bin && g.bin ? (
                    <form
                      className="flex min-w-0 flex-1 items-center gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        rename();
                      }}
                    >
                      <input autoFocus aria-label="이름 고치기" value={renaming.to} maxLength={TOPIC_MAX} onChange={(e) => setRenaming({ ...renaming, to: e.target.value })} className="h-9 min-w-0 flex-1 rounded-lg border border-neutral-300 px-3 text-base outline-none focus:border-neutral-900 sm:max-w-60 sm:text-sm" />
                      <button type="submit" className={`${SMALL} bg-neutral-900 text-white ring-neutral-900`}>저장</button>
                    </form>
                  ) : (
                    <>
                      <h3 className={`min-w-0 truncate font-semibold ${g.bin ? "" : "text-neutral-500"}`}>{g.bin || NONE}</h3>
                      <span className="text-neutral-400">{ids.length}</span>
                      {g.bin && (
                        <>
                          <button type="button" aria-label={`${g.bin} 이름 고치기`} onClick={() => setRenaming({ from: g.bin, to: g.bin })} className={`${SMALL} ml-1 text-neutral-700 ring-neutral-300 hover:bg-neutral-100`}>이름 고치기</button>
                          <button type="button" aria-label={`${g.bin} 없애기`} title="이름만 없애요. 사진은 그대로예요" onClick={() => give(ids, "")} className={`${SMALL} text-neutral-500 ring-transparent hover:bg-neutral-100`}>없애기</button>
                        </>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    aria-label={`${g.bin || NONE} ${whole ? "모두 빼기" : "모두 고르기"}`}
                    onClick={() => setChosen(whole ? chosen.filter((id) => !ids.includes(id)) : [...new Set([...chosen, ...ids])])}
                    className={`${SMALL} ml-auto ${whole ? "bg-sky-600 text-white ring-sky-600" : "text-sky-700 ring-sky-300 hover:bg-sky-50"}`}
                  >
                    {whole ? "모두 빼기" : "모두 고르기"}
                  </button>
                </div>
                <Choices small picks={g.picks} view="grid" chosen={chosen} onToggle={(id) => setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id])} />
              </section>
            );
          })}
        </div>

        <form
          className="flex flex-col gap-2.5 border-t border-neutral-200 p-3 sm:p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) put(text.trim());
          }}
        >
          <div className="flex min-h-8 items-center gap-1.5 overflow-x-auto p-px">
            <span className={`mr-1 shrink-0 font-medium ${n ? "text-sky-700" : "text-neutral-400"}`}>{n ? `${n}개 고름` : "고른 사진 없음"}</span>
            {names.map((name) => (
              <button key={name} type="button" disabled={!n} onClick={() => put(name)} title={`고른 사진을 ${name}으로`} aria-label={`고른 사진을 ${name}에 넣기`} className={`${SMALL} text-neutral-800 ring-neutral-300 enabled:hover:ring-neutral-900 disabled:opacity-40`}>
                {name}
              </button>
            ))}
            {list.some((l) => l.bin && chosen.includes(l.pick.id)) && (
              <button type="button" onClick={() => put("")} className={`${SMALL} text-neutral-500 ring-transparent hover:bg-neutral-100`}>이름 떼기</button>
            )}
          </div>
          <div className="flex gap-2">
            <input aria-label="새 이름" value={text} maxLength={TOPIC_MAX} onChange={(e) => setText(e.target.value)} placeholder="새 이름 (예: 후보 A)" className="h-10 min-w-0 flex-1 rounded-lg border border-neutral-300 px-3 text-base outline-none focus:border-neutral-900 sm:text-sm" />
            <button type="submit" disabled={!n || !text.trim()} className="h-10 shrink-0 rounded-lg bg-neutral-900 px-4 font-medium text-white hover:bg-neutral-700 disabled:opacity-40">
              {n ? `${n}개에 붙이기` : "붙이기"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
