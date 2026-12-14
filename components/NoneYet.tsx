"use client";

// 볼 자료가 없을 때 (D123): 종류 아이콘 크게 + "아직 비어 있어요" + [＋ 추가하기 ▾]. 홈 · 프로젝트 화면이 같이 써요

import Icon, { IconText } from "./Icon";
import AddMenu from "./AddMenu";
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
        <span aria-hidden className="text-4xl leading-none text-neutral-400">
          <Icon name="cal" />
        </span>
        <p>이 기간에는 없어요</p>
        <button type="button" onClick={onAllTime} className="rounded-full bg-neutral-500 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-neutral-600">
          전체 기간 보기
        </button>
      </>
    );
  return (
    <>
      <span aria-hidden data-none-icon className="text-4xl leading-none text-neutral-400">
        <Icon name={iconOf(stage)} />
      </span>
      <p>
        아직 비어 있어요
        {hint && <span className="block text-xs text-neutral-400"><IconText>{hintOf(stage)}</IconText></span>}
      </p>
      {(drawerId || !!into?.length) && <AddMenu key={stage} drawerId={drawerId} into={into} stage={stage} />}
    </>
  );
}

/** 프로젝트 화면: 점선 상자 안에 */
export function NoneBox({ stage, drawerId }: { stage: Stage; drawerId?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-neutral-300 px-3 py-10 text-center text-sm text-neutral-500">
      <NoneYet stage={stage} drawerId={drawerId} hint />
    </div>
  );
}
