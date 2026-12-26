"use client";
// 🎚️ 켜고 끄기 (D332): 누르는 즉시 바뀌는 설정에만 써요. [만들기]를 눌러야 적용되는 것은 체크 상자로
// 꺼진 색은 neutral-500 — 흰 바탕과 3:1이 넘어야 스위치가 있는 게 보여요
import type { ReactNode } from "react";

export default function Switch({ on, onFlip, children, className = "" }: { on: boolean; onFlip: () => void; children: ReactNode; className?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onFlip} className={`inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm text-secondary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus ${className}`}>
      <span aria-hidden className={`h-5 w-9 shrink-0 rounded-full p-0.5 transition-colors ${on ? "bg-selected-strong" : "bg-gray-500"}`}>
        <span className={`block h-4 w-4 rounded-full bg-white transition-transform motion-reduce:transition-none ${on ? "translate-x-4" : ""}`} />
      </span>
      {children}
    </button>
  );
}
