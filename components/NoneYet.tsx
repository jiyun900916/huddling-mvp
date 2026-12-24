"use client";

// 볼 자료가 없을 때 (D123): 종류 아이콘 크게 + "아직 비어 있어요" + [＋ 추가하기 ▾]. 홈 · 프로젝트 화면이 같이 써요

import Icon, { IconText } from "./Icon";
import { useState } from "react";
import { useRouter } from "next/navigation";
import AddMenu from "./AddMenu";
import { listDrawers } from "@/lib/store";
import { createSampleDrawer } from "./sampleDrawer";
import { tellUser } from "./DoneAsk";
import { PICK_STAGES, type Drawer, type PickStage } from "@/lib/types";

type Stage = PickStage | "doc" | "all";

/** 크게 보이는 종류 아이콘 (전체는 📚) */
const iconOf = (stage: Stage) => (stage === "all" ? "all" : (PICK_STAGES.find(([k]) => k === stage)?.[1] ?? "doc"));

const hintOf = (stage: Stage) =>
  stage === "all" ? "홈에서 링크나 캡처를 붙여 넣어도 돼요" : stage === "doc" ? "한글 · 엑셀 · 워드 · PPT · PDF · 구글 문서 링크" : "이미 담은 사진은 [⋮] [:next:] [:tag:] 자료 정보에서 바꿔요";

/** 홈 칸 안: 글 + 버튼. 전체 · 미지정은 drawerId 대신 into를 줘요 */
export default function NoneYet({ stage, drawerId, into, hint, onAllTime }: { stage: Stage; drawerId?: string; into?: Drawer[]; hint?: boolean; onAllTime?: () => void }) {
  // 🗓️ 고른 기간에 없을 뿐이면 비었다고 하지 않아요 (D140)
  if (onAllTime)
    return (
      <>
        <span aria-hidden className="text-4xl leading-none text-neutral-500">
          <Icon name="cal" />
        </span>
        <p>이 기간에는 없어요</p>
        <button type="button" onClick={onAllTime} className="rounded-lg bg-neutral-500 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-neutral-600">
          전체 기간 보기
        </button>
      </>
    );
  return (
    <>
      <span aria-hidden data-none-icon className="text-4xl leading-none text-neutral-500">
        <Icon name={iconOf(stage)} />
      </span>
      <p>
        {/* 빈 프로젝트 (D212): 저장이 안 된 게 아니라 아직 담은 게 없다고 */}
        {drawerId && stage === "all" ? "아직 담은 자료가 없어요" : "아직 비어 있어요"}
        {hint && <span className="block text-xs text-neutral-500"><IconText>{hintOf(stage)}</IconText></span>}
      </p>
      {(drawerId || !!into?.length) && <AddMenu key={stage} drawerId={drawerId} into={into} stage={stage} />}
    </>
  );
}

/** 프로젝트 화면: 점선 상자 안에 */
export function NoneBox({ stage, drawerId }: { stage: Stage; drawerId?: string }) {
  // 🌱 막 만든 빈 프로젝트 (2026-12-24 흐름도 개선 2): 다음 할 일 = 첫 자료 담기. 방법을 펼쳐 두고, 예시 구경 길도 작게
  if (drawerId && stage === "all")
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-neutral-300 px-3 py-10 text-center text-sm text-neutral-500">
        <p className="text-base font-semibold text-neutral-900">첫 자료를 담아 보세요</p>
        <AddMenu drawerId={drawerId} stage="all" listed />
        <SampleLink />
      </div>
    );
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-neutral-300 px-3 py-10 text-center text-sm text-neutral-500">
      <NoneYet stage={stage} drawerId={drawerId} hint />
    </div>
  );
}

/** 🗺️ 보드 탭인데 자료가 없을 때 (D208): 홈으로 돌아가라는 느낌 대신, 여기서 바로 시작하게.
 *  [자료 추가하기 ▾] 또는 [빈 보드 시작하기] (자료 없이 글 · 도형 · 포스트잇부터) */
export function BoardStart({ drawerId, onBlank }: { drawerId: string; onBlank: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-neutral-300 px-3 py-12 text-center">
      <span aria-hidden className="text-4xl leading-none text-neutral-500">
        <Icon name="board" />
      </span>
      <p className="text-base font-semibold text-neutral-900">첫 번째 보드를 만들어 보세요</p>
      <p className="text-sm text-neutral-500">이미지를 담거나 메모를 붙여 아이디어를 정리할 수 있어요.</p>
      <div className="mt-1 flex flex-wrap items-start justify-center gap-2">
        <div className="w-auto [&>div]:w-auto">
          <AddMenu drawerId={drawerId} stage="all" />
        </div>
        <button type="button" onClick={onBlank} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-4 text-sm font-medium text-neutral-800 hover:border-neutral-600">
          <Icon name="board" /> 빈 보드 시작하기
        </button>
      </div>
    </div>
  );
}


/** 예시 하나 열기 — 이미 있으면 그 예시로, 없으면 만들어서 (몇 초) */
function SampleLink() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const have = (await listDrawers()).find((d) => d.sample);
      router.push(`/drawer/${have ? have.id : await createSampleDrawer()}`);
    } catch {
      setBusy(false);
      void tellUser("예시를 열지 못했어요. 잠시 뒤 다시 눌러 주세요.");
    }
  };
  return (
    <button type="button" onClick={go} disabled={busy} className="inline-flex min-h-11 items-center gap-1 px-2 text-sm text-neutral-600 underline-offset-4 hover:text-ink hover:underline disabled:opacity-60">
      {busy ? "예시 여는 중…" : "예시 프로젝트 보기 ›"}
    </button>
  );
}
