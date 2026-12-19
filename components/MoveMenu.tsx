"use client";

// ⇄ 홈(전체 보기)의 [자료 옮기기 ⌄] (D228)
// 홈에서 할 일은 프로젝트끼리 자료를 주고받는 것 — 사진 · 문서 · 링크 · 캡처 올리기는 [＋ 새 프로젝트]와 프로젝트 안 [＋ 추가하기]에서
// - 새 프로젝트에 담기 · 기존 프로젝트에 담기 — 복사 (자료가 있던 프로젝트에 남아요)
// - 다른 프로젝트로 이동하기 — 자료가 있던 프로젝트에서 빠져요

import { useEffect, useRef, useState } from "react";
import Icon, { type IconName } from "./Icon";
import BringDialog from "./BringDialog";
import { useTouch } from "./camera";
import { ToolArrow } from "./ToolSelect";

export default function MoveMenu() {
  const [step, setStep] = useState<"closed" | "menu" | "new" | "old" | "move">("closed");
  const [toRight, setToRight] = useState(false);
  const touch = useTouch();
  const boxRef = useRef<HTMLDivElement>(null);
  const open = step === "menu";

  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !boxRef.current?.contains(e.target as Node)) setStep("closed");
    };
    window.addEventListener("mousedown", away);
    window.addEventListener("keydown", away);
    return () => {
      window.removeEventListener("mousedown", away);
      window.removeEventListener("keydown", away);
    };
  }, [open]);

  const item = touch
    ? "flex w-full items-center gap-4 rounded-2xl px-4 py-3 text-left text-base text-neutral-900 active:bg-neutral-100 [&_svg]:text-xl"
    : "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-neutral-800 hover:bg-neutral-100";
  const line = (icon: IconName, name: string, sub: string) => (
    <>
      <span aria-hidden className="shrink-0">
        <Icon name={icon} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span>{name}</span>
        <span className="text-xs text-neutral-500">{sub}</span>
      </span>
    </>
  );

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={(e) => {
          const at = e.currentTarget.getBoundingClientRect();
          setToRight(at.right < 288 + 8 && innerWidth - at.left > at.right);
          setStep(open ? "closed" : "menu");
        }}
        className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-sm font-medium text-neutral-800 hover:border-neutral-500 hover:bg-neutral-50"
      >
        <span aria-hidden>⇄</span> 자료 옮기기
        <ToolArrow up={open} />
      </button>
      {open && (
        <div
          role="group"
          aria-label="자료 옮기기"
          className={`absolute top-full z-50 mt-1.5 w-max max-w-72 border border-neutral-200 bg-white shadow-lg ${touch ? "min-w-56 rounded-3xl p-2" : "rounded-xl p-1"} ${toRight ? "left-0" : "right-0"}`}
        >
          <button type="button" aria-label="새 프로젝트에 담기" onClick={() => setStep("new")} className={item}>
            {line("folder", "새 프로젝트에 담기", "복사해서 새 프로젝트를 만들어요")}
          </button>
          <button type="button" aria-label="기존 프로젝트에 담기" onClick={() => setStep("old")} className={item}>
            {line("move", "기존 프로젝트에 담기", "복사해서 있는 프로젝트에 더해요")}
          </button>
          <div className={touch ? "mx-4 my-1 h-px bg-neutral-200" : "mx-2 my-1 h-px bg-neutral-100"} />
          <button type="button" aria-label="다른 프로젝트로 이동하기" onClick={() => setStep("move")} className={item}>
            {line("out", "다른 프로젝트로 이동하기", "자료가 있던 프로젝트에서는 빠져요")}
          </button>
        </div>
      )}
      {(step === "new" || step === "old" || step === "move") && <BringDialog fixed={step} onClose={() => setStep("closed")} />}
    </div>
  );
}
