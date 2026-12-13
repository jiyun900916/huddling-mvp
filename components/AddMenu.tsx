"use client";

// ＋ 추가 공통 버튼 (D116 · D123): 앱 어디서나 [＋ 추가하기 ▾] → 📄 문서 추가 · 📂 프로젝트에서 가져오기
// 📂 가져오기를 고르면 다른 프로젝트 목록이, 프로젝트를 누르면 그 안의 자료가 펼쳐져요
// 복사본이 아니라 같은 자료를 이 프로젝트에도 넣어요 (D98)

import { useEffect, useRef, useState } from "react";
import AddHere from "./AddHere";
import AddPicks from "./AddPicks";
import { Choices, kindName, ofKind, useChoiceTools } from "./PickChoices";
import { sortPicks } from "./pickSort";
import { ToolArrow } from "./ToolSelect";
import { showUndo } from "./Undo";
import { listDrawers, listPicks, movePicks, onStoreChange, putBackDrawers } from "@/lib/store";
import { PICK_STAGES, type Drawer, type Pick, type PickStage } from "@/lib/types";

type Stage = PickStage | "doc" | "all";
/** "전체"를 보는 중에 추가하면 레퍼런스로 담아요 */
const toOf = (stage: Stage) => (stage === "all" ? "ref" : stage);
const iconOf = (stage: Stage) => PICK_STAGES.find(([k]) => k === toOf(stage))?.[1] ?? "📄";

type Group = { id: string; name: string; color: string; picks: Pick[] };

/**
 * - bar: 프로젝트 화면 위쪽 줄 (flex-wrap 줄 안에 넣어요)
 * - 아니면 가운데 빈 화면
 * - 전체 · 미지정에서는 drawerId 대신 into를 줘요 → 고른 다음 어느 프로젝트에 넣을지 골라요
 */
export default function AddMenu({ drawerId, into = [], stage, bar }: { drawerId?: string; into?: Drawer[]; stage: Stage; bar?: boolean }) {
  // 메뉴 → (전체라면 프로젝트 고르기) → 파일 고르기 또는 가져올 목록
  const [step, setStep] = useState<"closed" | "menu" | "addTo" | "takeTo" | "take">("closed");
  const [target, setTarget] = useState(drawerId);
  const to = toOf(stage);
  const what = kindName(to);
  const item = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left max-sm:px-2 text-sm text-neutral-800 hover:bg-neutral-100";
  const open = step !== "closed";
  const addLabel = (
    <>
      <span aria-hidden>{iconOf(stage)}</span> {what} 추가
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
              <span aria-hidden>📂</span> 프로젝트에서 가져오기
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
                  <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
                  <span className="min-w-0 truncate">{d.name}</span>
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
      {step === "take" && target && <Groups key={stage} drawerId={target} stage={stage} />}
    </div>
  );
}

/** 📂 다른 프로젝트 목록 → 자료 골라 가져오기 */
function Groups({ drawerId, stage }: { drawerId: string; stage: Stage }) {
  const [finding, setFinding] = useState(false);
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [fail, setFail] = useState(false);
  const { bar, view, sort, kind } = useChoiceTools(stage);

  useEffect(() => {
    let alive = true;
    const load = () =>
      Promise.all([listPicks(), listDrawers()])
        .then(([all, drawers]) => {
          if (!alive) return;
          const picks = all.filter((p) => !p.drawerIds.includes(drawerId) && ofKind(p, kind));
          const live = new Set(drawers.map((d) => d.id));
          const list = [
            ...drawers.map((d) => ({ id: d.id, name: d.name, color: d.color, picks: picks.filter((p) => p.drawerIds.includes(d.id)) })),
            { id: "none", name: "미지정", color: "#a3a3a3", picks: picks.filter((p) => !p.drawerIds.some((d) => live.has(d))) },
          ].filter((g) => g.picks.length);
          setGroups(list);
          if (list.length === 1) setOpenId(list[0].id); // 하나뿐이면 바로 펼쳐요
        })
        .catch(() => alive && setGroups([]));
    void load();
    const off = onStoreChange(() => void load());
    return () => {
      alive = false;
      off();
    };
  }, [drawerId, kind]);

  const put = async () => {
    try {
      const was = await movePicks(chosen, { add: drawerId });
      setChosen([]);
      showUndo(`${chosen.length}개를 가져왔어요`, () => putBackDrawers(was));
    } catch {
      setFail(true);
    }
  };

  if (!groups) return null;
  return (
    <section aria-label="다른 프로젝트에서 가져오기" className="my-1 w-full basis-full overflow-hidden rounded-xl border border-neutral-200 bg-white text-left">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-neutral-100 px-4 py-2 text-sm">
        <h3 className="mr-auto min-w-0 truncate font-medium text-neutral-800">📂 다른 프로젝트</h3>
        <div className="order-last -ml-2 w-full sm:order-none sm:ml-0 sm:w-auto">{bar}</div>
        <button type="button" onClick={() => setFinding(true)} title="모든 종류에서 글자로 찾아 골라요" className="shrink-0 rounded-full px-2 py-0.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">
          🔍 찾기
        </button>
      </div>
      {!groups.length && <p className="px-4 py-5 text-center text-sm text-neutral-500">다른 프로젝트에 {kindName(kind) || "가져올"} 자료가 없어요</p>}
      <ul className="divide-y divide-neutral-100">
        {groups.map((g) => (
          <li key={g.id}>
            <button
              type="button"
              aria-expanded={openId === g.id}
              onClick={() => setOpenId(openId === g.id ? null : g.id)}
              className="flex w-full items-center gap-2 px-4 py-3 text-sm text-neutral-800 hover:bg-neutral-50"
            >
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: g.color }} />
              <span className="min-w-0 truncate">{g.name}</span>
              <span className="text-neutral-400">{g.picks.length}</span>
              <span className="ml-auto">
                <ToolArrow up={openId === g.id} />
              </span>
            </button>
            {openId === g.id && (
              <Choices picks={sortPicks(g.picks, sort)} view={view} chosen={chosen} onToggle={(id) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))} className="max-h-80 overflow-y-auto px-4 pb-4 pt-1" />
            )}
          </li>
        ))}
      </ul>
      {groups.length > 0 && <div className="flex items-center gap-2 border-t border-neutral-100 px-4 py-2.5">
        <span className={`min-w-0 flex-1 text-xs ${fail ? "text-red-600" : "text-neutral-500"}`}>
          {fail ? "저장하지 못했어요. 다시 눌러 주세요." : chosen.length ? `${chosen.length}개 골랐어요` : "원래 있던 프로젝트에도 그대로 있어요"}
        </span>
        <button type="button" disabled={!chosen.length} onClick={() => void put()} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-40">
          가져오기
        </button>
      </div>}
      {finding && <AddPicks drawerId={drawerId} onClose={() => setFinding(false)} />}
    </section>
  );
}
