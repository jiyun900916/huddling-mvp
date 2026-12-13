"use client";

// 묻기 · 알리기 창 (decisions D132 · D136) — layout에 한 번 두고 어디서든 불러요. 브라우저 기본 창(alert · confirm)에는 ✕를 넣을 수 없어서 이걸 써요
// - askUser(): 네/아니요 · tellUser(): 알리기 · askIfDone(): 🔒 완료한 프로젝트에 넣기 바로 전에
// [넣기]를 누르면 상태를 진행 중으로 먼저 바꿔요. "완료"만 해당하고, 보류 · 미완성 마무리는 그냥 넣어요

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import CloseX from "./CloseX";
import { listDrawers, setDrawerStatus } from "@/lib/store";
import { isDone } from "@/lib/types";

type Answer = "no" | "yes" | "reopened"; // reopened = 완료 → 진행 중으로 바꿨어요 (되돌릴 때 완료로 돌려놔요)
type Question = { title: string; more?: ReactNode; yes: string; no?: string; danger?: boolean }; // no가 없으면 알리기만
type Ask = Question & { answer: (yes: boolean) => void };
let tell: ((a: Ask) => void) | null = null;

export const askUser = (q: Question) => new Promise<boolean>((answer) => (tell ? tell({ ...q, answer }) : answer(false)));
export const tellUser = (title: string) => askUser({ title, yes: "확인" });

/** 넣어도 될까요? 완료가 아니면 묻지 않고 바로 "yes" */
export async function askIfDone(drawerId: string): Promise<Answer> {
  const drawer = (await listDrawers()).find((d) => d.id === drawerId);
  if (!isDone(drawer)) return "yes";
  const yes = await askUser({
    title: "완료한 프로젝트인데 넣을까요?",
    more: (
      <>
        <b className="font-medium text-neutral-900">{drawer!.name}</b> 프로젝트의 상태를 진행 중으로 바꾸고 넣어요.
      </>
    ),
    no: "취소",
    yes: "진행 중으로 바꾸고 넣기",
  });
  if (!yes) return "no";
  await setDrawerStatus(drawerId, "doing");
  return "reopened";
}

export default function DoneAskHost() {
  const [ask, setAsk] = useState<Ask | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    tell = (next) =>
      setAsk((was) => {
        was?.answer(false);
        return next;
      });
    return () => {
      tell = null;
    };
  }, []);
  useLayoutEffect(() => {
    if (!ask) return; // 창이 뜨는 순간부터 키를 받아요
    const before = document.activeElement as HTMLElement | null;
    // 뒤에 열린 창보다 먼저 받아요 (Esc로 이 질문만 닫히게)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        ask.answer(false);
        setAsk(null);
      } else if (e.key === "Tab") {
        const all = [...(boxRef.current?.querySelectorAll("button") ?? [])];
        const at = all.indexOf(document.activeElement as HTMLButtonElement);
        e.preventDefault();
        all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      before?.focus?.();
    };
  }, [ask]);
  if (!ask) return null;
  const say = (yes: boolean) => {
    ask.answer(yes);
    setAsk(null);
  };
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => {
        e.stopPropagation(); // 아래에 열린 메뉴가 같이 닫히지 않게
        if (e.target === e.currentTarget) say(false);
      }}>
      <div ref={boxRef} role="alertdialog" aria-modal="true" aria-labelledby="done-ask" aria-describedby={ask.more ? "done-ask-more" : undefined} className="w-full max-w-sm rounded-2xl bg-white p-5 text-left text-neutral-900 shadow-xl">
        <div className="flex items-start gap-2">
          <h2 id="done-ask" className="min-w-0 flex-1 break-keep font-semibold [overflow-wrap:anywhere]">
            {ask.title}
          </h2>
          <CloseX onClose={() => say(false)} className="-mr-2 -mt-1" />
        </div>
        {ask.more && (
          <p id="done-ask-more" className="mt-2 break-keep text-sm leading-relaxed text-neutral-600">
            {ask.more}
          </p>
        )}
        <div className="mt-5 flex gap-2">
          {ask.no && (
            <button type="button" autoFocus onClick={() => say(false)} className="h-11 shrink-0 rounded-xl px-4 text-sm text-neutral-600 hover:bg-neutral-100">
              {ask.no}
            </button>
          )}
          <button type="button" autoFocus={!ask.no} onClick={() => say(true)} className={`h-11 min-w-0 flex-1 whitespace-nowrap rounded-xl px-3 text-sm font-medium text-white ${ask.danger ? "bg-red-600 hover:bg-red-700" : "bg-neutral-900 hover:bg-neutral-700"}`}>
            {ask.yes}
          </button>
        </div>
      </div>
    </div>
  );
}
