"use client";

// 🎁 내 자료를 3개 담으면 한 번만 물어요 (사용자: 설명서는 익숙해지면 필요 없어요): "예시는 이제 정리할까요?" (D240 · 사용자)
// [그대로 두기] [숨기기] [지우기] — 답하면 다시 묻지 않아요. 저절로 지우지는 않아요 (따라 해보기에서 다시 생기고, 고친 걸 잃을 수 있어서)

import type { Drawer, Pick } from "@/lib/types";
import { listPicks } from "@/lib/store";
import { askUser } from "./DoneAsk";
import { removeSamplesTrying } from "./SampleShelf";
import { showUndo } from "./Undo";
import { tourShown } from "./tourReset";
import { useHiddenSamples } from "./useHiddenSamples";
import { isMine } from "./sampleDrawer";


export default function SampleHideAsk({ drawers, picks }: { drawers: Drawer[]; picks: Pick[] }) {
  const [hidden, change] = useHiddenSamples();
  const samples = drawers.filter((d) => d.sample).map((d) => d.id);
  const sampleSet = new Set(samples);
  // 내가 담은 자료: 예시에서 온 것이 아니고, 예시에만 들어 있지도 않은 것
  // ⑥ (D243 · 사용자 검토표): "내 자료 3개"는 언제 뜰지 짐작하기 어려워서 → 첫 내 프로젝트를 만들고 홈에 오면, 보이는 예시가 있을 때 한 번
  const mine = drawers.some(isMine) && samples.some((id) => !hidden.ids.includes(id)) && !hidden.band;
  void picks;
  const touched = hidden.ids.length > 0 || hidden.band; // 이미 숨겨 본 사람은 알아요
  if (!mine || !samples.length || touched || hidden.asked || tourShown.size) return null;
  const answer = (hide: boolean) => {
    void change(hide ? { ids: samples, band: true, asked: true } : { ...hidden, asked: true });
    // 숨기기는 껐다 켤 수 있어요 — 다시 켜는 곳을 알려요 (사용자: "숨기기를 눌렀을때 다시 켜는 방법 안내가 필요해")
    if (hide) showUndo("예시를 숨겼어요. 위의 [예시 표시 설정]에서 다시 켤 수 있어요.", () => change({ ...hidden, asked: true }));
  };
  // 지우기: 예시는 중요하지 않으니 바로 지워요. 예시 안에 내가 직접 넣은 자료가 있을 때만 한 번 물어요 (사용자)
  const remove = async () => {
    const gone = sampleSet;
    const mineIn = (await listPicks()).filter((p) => !p.origin && p.drawerIds.length > 0 && p.drawerIds.every((id) => gone.has(id))).length;
    if (mineIn && !(await askUser({ title: "예시를 삭제할까요?", more: `예시 안에 직접 넣은 자료 ${mineIn}개도 같이 삭제돼요. 내 프로젝트와 그 안의 자료는 그대로예요. 남기려면 먼저 내 프로젝트로 복사하거나 옮겨 주세요.`, no: "취소", yes: "같이 삭제" }))) return;
    await removeSamplesTrying();
    await change({ ...hidden, asked: true });
    showUndo("예시를 삭제했어요. 내 프로젝트와 자료는 그대로예요.", () => {}, "");
  };
  return (
    <div
      role="dialog"
      aria-label="예시 숨기기"
      data-toast
      data-ask="3"
      data-hush
      data-lift className="fixed inset-x-0 bottom-5 z-40 mx-auto flex w-[calc(100%-2rem)] max-w-md flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl bg-inverse px-4 py-3 text-sm text-white shadow-lg"
    >
      <span className="min-w-0">
        내 프로젝트가 있어요. <b className="font-semibold">예시는 이제 정리할까요?</b>
      </span>
      <span className="flex shrink-0 gap-1.5">
        <button type="button" onClick={() => answer(false)} className="rounded-lg px-3 py-1.5 font-medium text-white/80 hover:bg-white/10 hover:text-white">
          그대로 두기
        </button>
        <button type="button" onClick={() => void remove()} className="rounded-lg px-3 py-1.5 font-medium text-white/80 hover:bg-white/10 hover:text-white">
          예시 삭제
        </button>
        <button type="button" onClick={() => answer(true)} className="rounded-lg bg-white/15 px-3 py-1.5 font-medium hover:bg-white/25">
          숨기기
        </button>
      </span>
    </div>
  );
}
