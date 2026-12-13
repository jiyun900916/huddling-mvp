"use client";

// ＋ 추가 공통 버튼 (D116): [＋ 레퍼런스 추가 | ⋮]. ⋮을 누르면 📂 다른 프로젝트 목록이, 프로젝트를 누르면 그 안의 자료가 펼쳐져요
// 복사본이 아니라 같은 자료를 이 프로젝트에도 넣어요 (D98)

import { useEffect, useState } from "react";
import AddHere from "./AddHere";
import AddPicks from "./AddPicks";
import { Choices, kindName, ofKind, useChoiceTools } from "./PickChoices";
import { sortPicks } from "./pickSort";
import { ToolArrow } from "./ToolSelect";
import { showUndo } from "./Undo";
import { listDrawers, listPicks, movePicks, onStoreChange, putBackDrawers } from "@/lib/store";
import { PICK_STAGES, type Pick, type PickStage } from "@/lib/types";

type Group = { id: string; name: string; color: string; picks: Pick[] };

/**
 * ＋ 추가 · 📂 가져오기. 펼치는 내용은 같고 모양만 둘이에요.
 * - 위쪽 줄: 한 덩어리 [＋ 문서 추가 | ⋮] (줄바꿈되는 flex-wrap 줄 안에 넣어요)
 * - 가운데 빈 화면(wide): 나란히 [＋ 문서 추가] [📂 다른 프로젝트에서 가져오기 ▾]
 */
export default function AddMenu({ drawerId, stage, wide }: { drawerId: string; stage: PickStage | "doc" | "all"; wide?: boolean }) {
  const [open, setOpen] = useState(false);
  const [finding, setFinding] = useState(false);
  const to = stage === "all" ? "ref" : stage;
  const what = to === "doc" ? "문서" : PICK_STAGES.find(([k]) => k === to)![2];
  const panel = (
    <>
      {open && <Groups key={stage} drawerId={drawerId} stage={stage} onFind={() => setFinding(true)} />}
      {finding && <AddPicks drawerId={drawerId} onClose={() => setFinding(false)} />}
    </>
  );
  if (wide)
    return (
      <div className="flex w-full flex-wrap items-center justify-center gap-2">
        <AddHere drawerId={drawerId} stage={to} what={what} />
        <button
          type="button"
          aria-expanded={open}
          aria-label="다른 프로젝트에서 가져오기"
          title="다른 프로젝트에서 가져오기"
          onClick={() => setOpen(!open)}
          className="flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2 text-sm text-neutral-700 hover:border-neutral-700"
        >
          <span aria-hidden>📂</span>
          <span>
            <span className="max-sm:hidden">다른 프로젝트에서 </span>가져오기
          </span>
          <ToolArrow up={open} />
        </button>
        {panel}
      </div>
    );
  const tone = "text-neutral-700 hover:bg-neutral-100";
  return (
    <>
      <div className="flex items-stretch overflow-hidden rounded-full border border-neutral-300 text-sm">
        <AddHere drawerId={drawerId} stage={to} what={what} className={`py-1.5 pl-3.5 pr-3 ${tone}`} />
        <button
          type="button"
          aria-expanded={open}
          aria-label="다른 프로젝트에서 가져오기"
          title="다른 프로젝트에서 가져오기"
          onClick={() => setOpen(!open)}
          className={`border-l border-neutral-300 px-3 py-1.5 ${open ? "bg-neutral-100 " : ""}${tone}`}
        >
          ⋮
        </button>
      </div>
      {panel}
    </>
  );
}

function Groups({ drawerId, stage, onFind }: { drawerId: string; stage: PickStage | "doc" | "all"; onFind: () => void }) {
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
        <button type="button" onClick={onFind} title="모든 종류에서 글자로 찾아 골라요" className="shrink-0 rounded-full px-2 py-0.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">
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
    </section>
  );
}
