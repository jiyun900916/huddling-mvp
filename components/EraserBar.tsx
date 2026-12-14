"use client";

// 지우개 설정 칸 (D164): 통째로 지우기 안내 + 한꺼번에 지우기 (한 번 더 물어봐요)
import { useState } from "react";

export type WipeWhat = "ink" | "all";
const WHAT: Record<WipeWhat, string> = { ink: "펜 선", all: "꾸민 것" };

export function EraserBar({ count, tabIndex, onAsk, onWipe }: { count: Record<WipeWhat, number>; tabIndex: number; onAsk: () => void; onWipe: (what: WipeWhat) => void }) {
  const [ask, setAsk] = useState<WipeWhat | null>(null);
  const btn = "h-8 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium disabled:opacity-40";
  if (ask && count[ask])
    return (
      <div className="flex flex-wrap items-center justify-center gap-1.5" role="group" aria-label="한꺼번에 지우기 확인">
        <span className="px-1 text-xs text-neutral-700">
          {WHAT[ask]} {count[ask]}개를 모두 지울까요?
          {ask === "all" && <span className="text-neutral-500"> 자료와 구역은 남아요</span>}
        </span>
        <button
          type="button"
          tabIndex={tabIndex}
          onClick={() => {
            onWipe(ask);
            setAsk(null);
          }}
          className={`${btn} bg-red-600 text-white hover:bg-red-700`}
        >
          모두 지우기
        </button>
        <button type="button" tabIndex={tabIndex} onClick={() => setAsk(null)} className={`${btn} text-neutral-600 hover:bg-neutral-100`}>
          취소
        </button>
      </div>
    );
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      <span className="px-1 text-xs text-neutral-500">누르거나 문지르면 통째로 지워요</span>
      {(["ink", "all"] as const).map((k) => (
        <button key={k} type="button" tabIndex={tabIndex} disabled={!count[k]} onClick={() => { onAsk(); setAsk(k); }} className={`${btn} border border-neutral-200 text-neutral-700 hover:bg-neutral-100`}>
          {WHAT[k]} 모두 지우기 <span className="tabular-nums text-neutral-400">{count[k]}</span>
        </button>
      ))}
    </div>
  );
}
