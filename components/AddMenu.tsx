"use client";

// ＋ 추가 공통 버튼 (D116 · D123): 앱 어디서나 [＋ 추가하기 ▾] → 📄 문서 추가 · 📂 프로젝트에서 가져오기
// 📂 가져오기를 고르면 [필요한 자료 담기] 창이 떠요 (D131)

import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import AddHere from "./AddHere";
import BringDialog from "./BringDialog";
import PasteItem from "./PasteItem";
import PickDialog, { type Incoming } from "./PickDialog";
import { kindName } from "./PickChoices";
import { ToolArrow } from "./ToolSelect";
import { PICK_STAGES, isDone, type Drawer, type PickStage } from "@/lib/types";

type Stage = PickStage | "doc" | "all";
/** "전체"를 보는 중에 추가하면 레퍼런스로 담아요 */
const toOf = (stage: Stage) => (stage === "all" ? "ref" : stage);
const iconOf = (stage: Stage) => PICK_STAGES.find(([k]) => k === toOf(stage))?.[1] ?? "doc";

/**
 * - bar: 프로젝트 화면 위쪽 줄 (flex-wrap 줄 안에 넣어요)
 * - 아니면 가운데 빈 화면
 * - 전체 · 미지정에서는 drawerId 대신 into를 줘요 → 고른 다음 어느 프로젝트에 넣을지 골라요
 */
export default function AddMenu({ drawerId, into = [], stage, bar }: { drawerId?: string; into?: Drawer[]; stage: Stage; bar?: boolean }) {
  // 메뉴 → (전체라면 프로젝트 고르기) → 파일 고르기 또는 가져올 목록
  const [step, setStep] = useState<"closed" | "menu" | "addTo" | "takeTo" | "take">("closed");
  const [target, setTarget] = useState(drawerId);
  const [pasted, setPasted] = useState<Incoming | null>(null); // 붙여 넣은 링크 · 캡처
  const onPasted = (one: Incoming) => {
    setStep("closed");
    setPasted(one);
  };
  const to = toOf(stage);
  const what = kindName(to);
  const item = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left max-sm:px-2 text-sm text-neutral-800 hover:bg-neutral-100";
  const open = step !== "closed";
  const addLabel = (
    <>
      <Icon name={iconOf(stage)} /> {what} 추가
    </>
  );
  const take = (id: string) => {
    setTarget(id);
    setStep("take");
  };

  // 메뉴 밖을 누르거나 Esc면 닫아요 (가져올 목록은 그대로 둬요)
  const boxRef = useRef<HTMLDivElement>(null);
  const inMenu = open && step !== "take";
  useEffect(() => {
    if (!inMenu) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !boxRef.current?.contains(e.target as Node)) setStep("closed");
    };
    window.addEventListener("mousedown", away);
    window.addEventListener("keydown", away);
    return () => {
      window.removeEventListener("mousedown", away);
      window.removeEventListener("keydown", away);
    };
  }, [inMenu]);
  // 메뉴는 화면을 밀지 않고 위에 떠요
  const box = `absolute top-full z-30 mt-1.5 w-max max-w-64 rounded-xl border border-neutral-200 bg-white p-1 shadow-lg max-sm:max-w-48 ${bar ? "right-0" : "left-1/2 -translate-x-1/2"}`;

  return (
    <div ref={boxRef} className={bar ? "contents" : "flex w-full flex-col items-center gap-2"}>
      <div className="relative">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setStep(open ? "closed" : "menu")}
          className={`flex items-center gap-1.5 whitespace-nowrap rounded-full bg-neutral-500 text-sm font-medium text-white hover:bg-neutral-600 ${bar ? "px-3.5 py-1.5" : "px-4 py-2"}`}
        >
          ＋ 추가하기
          <ToolArrow up={open} />
        </button>
        {step === "menu" && (
          <div role="group" aria-label="추가하기" className={box}>
            {to === "ref" && (
              <PasteItem className={item} helpClass="px-3 py-1.5" onUrl={(url) => onPasted({ kind: "link", url })} onImage={(file) => onPasted({ kind: "image", file })}>
                <Icon name="clip" /> 링크 · 캡처 붙여 넣기
              </PasteItem>
            )}
            {drawerId ? (
              <AddHere drawerId={drawerId} stage={to} what={what} onAdded={() => setStep("closed")} className={item}>
                {addLabel}
              </AddHere>
            ) : (
              <button type="button" onClick={() => setStep("addTo")} className={item}>
                {addLabel}
              </button>
            )}
            <button type="button" onClick={() => (drawerId ? take(drawerId) : setStep("takeTo"))} className={item}>
              <span aria-hidden><Icon name="folder" /></span> 프로젝트에서 가져오기
            </button>
          </div>
        )}
        {(step === "addTo" || step === "takeTo") && (
          <div role="group" aria-label="넣을 프로젝트" className={`max-h-56 overflow-y-auto ${box}`}>
            <button type="button" onClick={() => setStep("menu")} className={`${item} text-xs text-neutral-500`}>
              ‹ 어느 프로젝트에 넣을까요?
            </button>
            {into.map((d) => {
              const name = (
                <>
                  <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: d.color }} />
                  <span className="min-w-0 truncate">{d.name}</span>
                  {isDone(d) && <span className="shrink-0 text-xs text-neutral-400">완료</span>}
                </>
              );
              return step === "addTo" ? (
                <AddHere key={d.id} drawerId={d.id} stage={to} what={what} onAdded={() => setStep("closed")} className={item}>
                  {name}
                </AddHere>
              ) : (
                <button key={d.id} type="button" onClick={() => take(d.id)} className={item}>
                  {name}
                </button>
              );
            })}
          </div>
        )}
      </div>
      {pasted && <PickDialog incoming={pasted} into={drawerId} onClose={() => setPasted(null)} onSaved={() => setPasted(null)} />}
      {step === "take" && target && <BringDialog into={target} start={stage} onClose={() => setStep("closed")} />}
    </div>
  );
}
