"use client";

// 묻기 · 알리기 창 (decisions D132 · D136) — layout에 한 번 두고 어디서든 불러요. 브라우저 기본 창(alert · confirm)에는 ✕를 넣을 수 없어서 이걸 써요
// - askUser(): 네/아니요 · tellUser(): 알리기 · askIfDone(): 🔒 완료한 프로젝트에 넣기 바로 전에
// [넣기]를 누르면 상태를 진행 중으로 먼저 바꿔요. "완료"만 해당하고, 보류 · 미완성 마무리는 그냥 넣어요

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import CloseX from "./CloseX";
import { BTN_DANGER, BTN_MAIN, BTN_TEXT } from "./ui";
import { listDrawers, setDrawerStatus } from "@/lib/store";
import { isDone, type Drawer } from "@/lib/types";

type Answer = "no" | "yes" | "reopened"; // reopened = 완료 → 진행 중으로 바꿨어요 (되돌릴 때 완료로 돌려놔요)
type Question = { title: string; more?: ReactNode; yes: string; no?: string; danger?: boolean }; // danger: 되돌리기 어려운 일. 버튼은 옅은 빨강 (D332 · 예전 D240을 바꿈) // no가 없으면 알리기만
type Ask = Question & { answer: (yes: boolean) => void; from?: HTMLElement | null }; // from: 연 버튼 (닫으면 초점이 돌아가요)
let tell: ((a: Ask) => void) | null = null;

export const askUser = (q: Question) => new Promise<boolean>((answer) => (tell ? tell({ ...q, answer, from: document.activeElement as HTMLElement | null }) : answer(false)));
export const tellUser = (title: string) => askUser({ title, yes: "확인" });

/** 넣어도 될까요? 완료가 아니면 묻지 않고 바로 "yes" */
export async function askIfDone(drawerId: string): Promise<Answer> {
  const drawer = (await listDrawers()).find((d) => d.id === drawerId);
  if (!isDone(drawer)) return "yes";
  const yes = await askUser({
    title: "완료한 프로젝트인데 넣을까요?",
    more: (
      <>
        <b className="font-medium text-primary">{drawer!.name}</b> 프로젝트의 상태를 진행 중으로 바꾸고 넣어요.
      </>
    ),
    no: "취소",
    yes: "진행 중으로 바꾸고 추가",
  });
  if (!yes) return "no";
  await setDrawerStatus(drawerId, "doing");
  return "reopened";
}

/** 🔗 할 일에서 정해진 프로젝트 상태로 바꿔요 (D246). '완료'만은 저절로 바꾸지 않고 먼저 물어요 (D409). 바꿨으면 true */
export async function followTodos(drawerId: string, want: Drawer["status"] | null): Promise<boolean> {
  if (!want) return false;
  if (want === "done" && !(await askUser({ title: "할 일이 모두 끝났어요", more: "프로젝트도 완료로 바꿀까요? 나중에 다시 바꿀 수 있어요.", no: "그대로 두기", yes: "프로젝트 완료" }))) return false;
  await setDrawerStatus(drawerId, want);
  return true;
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
  const now = useRef<Ask | null>(null); // 지금 떠 있는 질문 (키를 받을 때 봐요)
  useLayoutEffect(() => {
    now.current = ask;
    return () => {
      if (ask?.from?.isConnected) ask.from.focus({ preventScroll: true });
    };
  }, [ask]);
  // 앱이 켜질 때 한 번만 걸어요 → 나중에 열린 어떤 창보다 먼저 받아서, Esc로 이 질문만 닫혀요 (D332)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const q = now.current;
      if (!q) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        q.answer(false);
        setAsk(null);
      } else if (e.key === "Tab") {
        const all = [...(boxRef.current?.querySelectorAll("button") ?? [])];
        const at = all.indexOf(document.activeElement as HTMLButtonElement);
        e.preventDefault();
        all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  if (!ask) return null;
  const say = (yes: boolean) => {
    ask.answer(yes);
    setAsk(null);
  };
  return (
    <div className="fixed inset-0 z-[98] flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => {
        e.stopPropagation(); // 아래에 열린 메뉴가 같이 닫히지 않게
        if (e.target === e.currentTarget) say(false);
      }}>
      <div ref={boxRef} role="alertdialog" aria-modal="true" aria-labelledby="done-ask" aria-describedby={ask.more ? "done-ask-more" : undefined} className="w-full max-w-sm rounded-2xl bg-white p-5 text-left text-primary shadow-xl">
        <div className="flex items-start gap-2">
          <h2 id="done-ask" className="min-w-0 flex-1 break-keep font-semibold [overflow-wrap:anywhere]">
            {ask.title}
          </h2>
          <CloseX onClose={() => say(false)} className="-mr-2 -mt-1" />
        </div>
        {ask.more && (
          <p id="done-ask-more" className="mt-2 break-keep text-sm leading-relaxed text-secondary">
            {ask.more}
          </p>
        )}
        <div className="mt-5 flex gap-2">
          {ask.no && (
            <button type="button" autoFocus onClick={() => say(false)} className={`${BTN_TEXT} shrink-0`}>
              {ask.no}
            </button>
          )}
          <button type="button" autoFocus={!ask.no} onClick={() => say(true)} className={`${ask.danger ? BTN_DANGER : BTN_MAIN} min-w-0 flex-1`}>
            {ask.yes}
          </button>
        </div>
      </div>
    </div>
  );
}
