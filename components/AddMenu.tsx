"use client";

// ＋ 추가 공통 버튼 (D116 · D123 · D211): 앱 어디서나 [＋ 추가하기 ▾]
// → 이미지 올리기 · 문서 올리기 · 링크 붙여넣기 · 캡처 붙여넣기 · 다른 프로젝트에서 가져오기 (메뉴마다 한 줄 설명)
// 📂 가져오기를 고르면 [필요한 자료 담기] 창이 떠요 (D131) · 홈에서는 따로 있던 [프로젝트에 담기]가 여기로 들어왔어요 (D223)

import { useEffect, useRef, useState } from "react";
import Icon, { type IconName } from "./Icon";
import AddDialog from "./AddDialog";
import AddHere from "./AddHere";
import BringDialog from "./BringDialog";
import PasteItem from "./PasteItem";
import PickDialog, { type Incoming } from "./PickDialog";
import { usePickInfo } from "./PickMenu";
import { addFiles } from "./addFiles";
import { shootInto, useTouch } from "./camera";
import { kindName } from "./PickChoices";
import { ToolArrow } from "./ToolSelect";
import { isDone, type Drawer, type PickStage } from "@/lib/types";

type Stage = PickStage | "doc" | "all";
const TALL = 290; // 폰에서 목록이 가장 길 때의 높이
/** "전체"를 보는 중에 추가하면 레퍼런스로 담아요 */
const toOf = (stage: Stage) => (stage === "all" ? "ref" : stage);

/**
 * - main: 이 화면의 핵심 버튼 (폰은 가운데 [담기]가 핵심이라 선 버튼 그대로)
 * - bar: 프로젝트 화면 위쪽 줄 (flex-wrap 줄 안에 넣어요)
 * - 아니면 가운데 빈 화면
 * - 전체 · 미지정에서는 drawerId 대신 into를 줘요 → 고른 다음 어느 프로젝트에 넣을지 골라요
 */
/** listed = 빈 프로젝트 화면: 단추 없이 담기 방법을 처음부터 펼쳐 둬요 (2026-12-24 흐름도 개선 2) */
export default function AddMenu({ drawerId, into = [], stage, bar, main, listed }: { drawerId?: string; into?: Drawer[]; stage: Stage; bar?: boolean; main?: boolean; listed?: boolean }) {
  // 메뉴 → (전체라면 프로젝트 고르기) → 파일 고르기 또는 가져올 목록
  const [step, setStep] = useState<"closed" | "menu" | "addTo" | "shootTo" | "takeTo" | "take" | "bring">("closed");
  const [target, setTarget] = useState(drawerId);
  const [addStage, setAddStage] = useState<Stage>(stage); // 전체 · 미지정에서 프로젝트를 고른 뒤 올릴 종류
  const [pasted, setPasted] = useState<Incoming | null>(null); // 붙여 넣은 링크 · 캡처
  const [dialog, setDialog] = useState(false); // ＋ 자료 추가 창 (2026-12-25 시안: 메뉴 대신 창 하나)
  const onPasted = (one: Incoming) => {
    setStep("closed");
    setPasted(one);
  };
  const to = toOf(stage);
  const what = kindName(to);
  const touch = useTouch(); // 폰 · 태블릿은 카메라 · 사진 · 파일을 크게, 나머지는 줄 아래에
  const item = touch
    ? "flex w-full items-center gap-4 rounded-2xl px-4 py-3 text-left text-base text-primary active:bg-muted [&_svg]:text-xl"
    : "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left max-sm:px-2 text-sm text-primary hover:bg-hover";
  const open = step !== "closed";
  const [up, setUp] = useState(false); // 아래 자리가 모자라면 버튼 위로 떠요
  const [toRight, setToRight] = useState(false);
  /** 메뉴 한 줄: 아이콘 · 이름 · 보조 설명 (D211) */
  const line = (icon: IconName, name: string, sub: string) => (
    <>
      <span aria-hidden className="shrink-0">
        <Icon name={icon} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span>{name}</span>
        <span className="text-xs text-tertiary">{sub}</span>
      </span>
    </>
  );
  const imageName = to === "ref" ? "이미지 올리기" : `${what} 올리기`;
  const imageSub = to === "ref" ? "사진과 디자인 작업물" : `${what}으로 담아요 · 사진 · PDF`;
  const openInfo = usePickInfo();
  const shoot = (id: string) => {
    setStep("closed");
    shootInto(async (photo) => {
      const first = await addFiles([photo], { drawerId: id, stage: to });
      if (!first || to === "ref") return first;
      openInfo(first); // 시안 · 최종본은 어떤 작업인지 골라요
    });
  };
  const pasteAs = (icon: IconName, name: string, sub: string) =>
    to === "ref" && (
      <PasteItem className={item} helpClass="px-3 py-1.5" onUrl={(url, memo) => onPasted({ kind: "link", url, memo })} onImage={(file) => onPasted({ kind: "image", file })} label={name}>
        {line(icon, name, sub)}
      </PasteItem>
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
      // 따라 하기 안내창([예시 링크 넣기] 등)을 눌러도 메뉴는 그대로 (1-5)
      if (!(e instanceof KeyboardEvent) && (e.target as Element | null)?.closest?.("[data-tour-ui]")) return;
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
  const box = listed
    ? "w-full max-w-sm rounded-xl border border-default bg-white p-1 text-left"
    : `absolute z-50 ${up ? "bottom-full mb-1.5" : "top-full mt-1.5"} w-max max-w-72 border border-default bg-white shadow-lg ${touch ? "min-w-56 rounded-3xl p-2" : "rounded-xl p-1 max-sm:max-w-48"} ${bar ? (toRight ? "left-0" : "right-0") : "left-1/2 -translate-x-1/2"}`;

  return (
    <div ref={boxRef} className={bar ? "contents" : "flex w-full flex-col items-center gap-2"}>
      <div className={listed ? "flex w-full justify-center" : "relative"}>
        {!listed && <button
          type="button"
          data-add-main={bar ? undefined : ""}
          aria-expanded={open}
          onClick={(e) => {
            const at = e.currentTarget.getBoundingClientRect();
            setUp(touch && innerHeight - at.bottom < TALL && at.top > TALL);
            // 막대 메뉴: 왼쪽 자리가 모자라면 버튼 왼쪽에 맞춰 오른쪽으로 펼쳐요 (화면 밖 잘림 막기)
            const mw = touch || innerWidth >= 640 ? 288 : 192;
            setToRight(at.right < mw + 8 && innerWidth - at.left > at.right);
            setDialog(true);
          }}
          className={`flex items-center gap-1.5 pointer-coarse:min-h-11 whitespace-nowrap rounded-lg border border-default bg-white text-sm font-medium text-primary hover:border-control hover:bg-hover ${bar ? "px-3.5 py-1.5" : "px-4 py-2"} ${main ? "sm:border-transparent sm:bg-action sm:text-on-action sm:hover:border-transparent sm:hover:bg-action-hover" : ""}`}
        >
          ＋ 추가하기
          <ToolArrow up={open} />
        </button>}
        {(step === "menu" || (listed && (step === "closed" || step === "take"))) && (
          <div role="group" aria-label="추가하기" className={box}>
            {touch && to !== "doc" && (
              <button type="button" aria-label="카메라" onClick={() => (drawerId ? shoot(drawerId) : setStep("shootTo"))} className={item}>
                {line("camera", "카메라", "찍어서 바로 담기")}
              </button>
            )}
            {to !== "doc" &&
              (drawerId ? (
                <AddHere drawerId={drawerId} stage={to} what={what} onStart={() => setStep("closed")} onAdded={() => setStep("closed")} className={item} label={imageName}>
                  {line("image", imageName, imageSub)}
                </AddHere>
              ) : (
                <button
                  type="button"
                  aria-label={imageName}
                  onClick={() => {
                    setAddStage(stage);
                    setStep("addTo");
                  }}
                  className={item}
                >
                  {line("image", imageName, imageSub)}
                </button>
              ))}
            {drawerId ? (
              <AddHere drawerId={drawerId} stage="doc" what="문서" tellDoc={stage !== "doc"} onStart={() => setStep("closed")} onAdded={() => setStep("closed")} className={item} label="문서 올리기">
                {line("doc", "문서 올리기", "PDF, 워드, 엑셀 등")}
              </AddHere>
            ) : (
              <button
                type="button"
                aria-label="문서 올리기"
                onClick={() => {
                  setAddStage("doc");
                  setStep("addTo");
                }}
                className={item}
              >
                {line("doc", "문서 올리기", "PDF, 워드, 엑셀 등")}
              </button>
            )}
            {pasteAs("link", "링크 붙여넣기", "웹사이트와 참고 자료")}
            {pasteAs("copy", "캡처 붙여넣기", "복사한 이미지와 화면")}
            <div className={touch ? "mx-4 my-1 h-px bg-gray-200" : "mx-2 my-1 h-px bg-muted"} />
            <button type="button" aria-label="다른 프로젝트에서 가져오기" onClick={() => (drawerId ? take(drawerId) : setStep("bring"))} className={item}>
              {line("folder", "다른 프로젝트에서 가져오기", "기존 자료 재사용")}
            </button>
          </div>
        )}
        {(step === "addTo" || step === "shootTo" || step === "takeTo") && (
          <div role="group" aria-label="넣을 프로젝트" className={`max-h-56 overflow-y-auto ${box}`}>
            <button type="button" onClick={() => setStep("menu")} className={`${item} text-xs text-tertiary`}>
              ‹ 어느 프로젝트에 넣을까요?
            </button>
            {into.map((d) => {
              const name = (
                <>
                  <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: d.color }} />
                  <span className="min-w-0 truncate">{d.name}</span>
                  {isDone(d) && <span className="shrink-0 text-xs text-tertiary">완료</span>}
                </>
              );
              return step === "addTo" ? (
                <AddHere key={d.id} drawerId={d.id} stage={toOf(addStage)} what={addStage === "doc" ? "문서" : what} onStart={() => setStep("closed")} onAdded={() => setStep("closed")} className={item}>
                  {name}
                </AddHere>
              ) : (
                <button key={d.id} type="button" onClick={() => (step === "shootTo" ? shoot(d.id) : take(d.id))} className={item}>
                  {name}
                </button>
              );
            })}
          </div>
        )}
      </div>
      {dialog && <AddDialog drawerId={drawerId} stage={stage} onClose={() => setDialog(false)} />}
      {pasted && <PickDialog incoming={pasted} into={drawerId} onClose={() => setPasted(null)} onSaved={() => setPasted(null)} />}
      {step === "take" && target && <BringDialog into={target} start={stage} onClose={() => setStep("closed")} />}
      {/* 🏠 홈: 예전 [프로젝트에 담기]와 같은 창 — 넣을 곳(새 · 기존 프로젝트)은 창 안에서 골라요 (D223) */}
      {step === "bring" && <BringDialog onClose={() => setStep("closed")} />}
    </div>
  );
}
