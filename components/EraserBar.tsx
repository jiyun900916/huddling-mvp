"use client";

// 지우개 설정 칸 (D164 · D166): 통째로 · 한 변만 + 한꺼번에 지우기 (한 번 더 물어봐요)
import { useState } from "react";

/** 지우개로 무엇을: 통째로 · 도형의 한 변만 */
export type EraseBy = "whole" | "side";
const BY: [EraseBy, string, string][] = [
  ["whole", "통째로", "누르거나 문지른 것을 통째로 지워요"],
  ["side", "한 변만", "도형에서 누른 변만 지워요"],
];
export type WipeWhat = "ink" | "all";
const WHAT: Record<WipeWhat, string> = { ink: "펜 선", all: "꾸민 것" };

export function EraserBar({ by, onBy, count, tabIndex, onAsk, onWipe }: { by: EraseBy; onBy: (by: EraseBy) => void; count: Record<WipeWhat, number>; tabIndex: number; onAsk: () => void; onWipe: (what: WipeWhat) => void }) {
  const [ask, setAsk] = useState<WipeWhat | null>(null);
  const btn = "h-8 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium";
  if (ask && count[ask])
    return (
      <div className="flex flex-wrap items-center justify-center gap-1.5" role="group" aria-label="한꺼번에 지우기 확인">
        <span className="px-1 text-xs text-secondary">
          {WHAT[ask]} {count[ask]}개를 모두 지울까요?
          {ask === "all" && <span className="text-tertiary"> 자료와 구역은 남아요</span>}
        </span>
        <button
          type="button"
          tabIndex={tabIndex}
          onClick={() => {
            onWipe(ask);
            setAsk(null);
          }}
          className={`${btn} bg-action text-on-action hover:bg-action-hover`}
        >
          모두 지우기
        </button>
        <button type="button" tabIndex={tabIndex} onClick={() => setAsk(null)} className={`${btn} text-secondary hover:bg-hover`}>
          취소
        </button>
      </div>
    );
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      <div className="flex items-center rounded-lg bg-muted p-0.5" role="group" aria-label="지우는 방법">
        {BY.map(([k, name, tip]) => (
          <button key={k} type="button" tabIndex={tabIndex} title={tip} aria-pressed={by === k} onClick={() => onBy(k)} className={`h-7 whitespace-nowrap rounded-md px-2.5 text-xs font-medium ${by === k ? "bg-white text-primary shadow-sm" : "text-tertiary"}`}>
            {name}
          </button>
        ))}
      </div>
      {(["ink", "all"] as const).map((k) => (
        <button key={k} type="button" tabIndex={tabIndex} disabled={!count[k]} title={!count[k] ? "지울 것이 없어요" : undefined} onClick={() => { onAsk(); setAsk(k); }} className={`${btn} border border-default text-secondary hover:bg-hover`}>
          {WHAT[k]} 모두 지우기 <span className="tabular-nums text-tertiary">{count[k]}</span>
        </button>
      ))}
    </div>
  );
}
