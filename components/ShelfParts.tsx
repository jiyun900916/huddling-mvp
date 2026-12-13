"use client";

// 🧱 줄 보기와 📔 묶음 보기가 같이 쓰는 조각 (D122) — 보기 방식만 다르고 종류 · 장수 · 고정 · 정보는 늘 같아요

import { KINDS, kindName, ofKind } from "./PickChoices";
import { StatusPill, periodLabel } from "./ProjectInfo";
import ToolSelect from "./ToolSelect";
import { setDrawerPinned, type ShelfStage } from "@/lib/store";
import type { Drawer, Pick } from "@/lib/types";

/** 홈에 보이는 한 묶음: 📚 전체 · 프로젝트 · 📂 미지정 */
export type ShelfData = {
  id: string;
  name: string;
  icon?: string; // 프로젝트가 아닐 때
  drawer?: Drawer; // 프로젝트일 때
  into?: Drawer[]; // 프로젝트가 아닐 때: ＋ 추가로 넣을 수 있는 프로젝트들
  picks: Pick[];
  stage: ShelfStage; // 🏷️ 고른 종류 (D56)
  onStage: (id: string, stage: ShelfStage) => void;
};

/** 고른 종류만 남긴 자료 */
export const keepStage = (picks: Pick[], stage: ShelfStage) => (stage === "all" ? picks : picks.filter((p) => ofKind(p, stage)));

/** "17" · "17 · 문서 0" */
export const ShelfCount = ({ total, kept, stage }: { total: number; kept: number; stage: ShelfStage }) => (
  <span className="shrink-0 text-sm text-neutral-400">
    {total}
    {stage !== "all" && (
      <span className="text-neutral-600">
        {" "}
        · {kindName(stage)} {kept}
      </span>
    )}
  </span>
);

/** 📌 맨 위에 고정 */
export function PinButton({ drawer: { id, name, pinnedAt } }: { drawer: Drawer }) {
  const pinned = !!pinnedAt;
  return (
    <button
      type="button"
      aria-pressed={pinned}
      aria-label={pinned ? `${name} 고정 풀기` : `${name} 맨 위에 고정`}
      title={pinned ? "고정 풀기" : "맨 위에 고정"}
      onClick={() => void setDrawerPinned(id, !pinned)}
      className={`shrink-0 rounded-full px-1.5 py-0.5 text-sm hover:bg-neutral-100 ${pinned ? "" : "opacity-30 grayscale hover:opacity-70"}`}
    >
      📌
    </button>
  );
}

// 조용하게 (D32): 평소엔 연한 회색, 그 칸에 마우스를 올리면 조금 진하게,
// 기본값에서 바꿔 둔 것(메모 켜짐 · 고른 종류 · 펼침)만 늘 진하게
export const shelfTool = (on = false) =>
  `tool flex h-8 shrink-0 items-center rounded-full px-2 text-sm transition-colors disabled:opacity-40 has-[:disabled]:opacity-40 ${
    on
      ? "bg-neutral-100 font-medium text-neutral-900"
      : "text-neutral-400 group-hover/head:text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:text-neutral-900 disabled:hover:bg-transparent"
  }`;

/** 평소엔 그림만, 올리면 "필터", 고르면 그 종류의 그림 + 이름이 늘 (D124 · D125). 빈 프로젝트에서도 무엇을 추가할지 고를 수 있게 켜 둬요 (D116) */
export const StageFilter = ({ id, name, drawer, picks, stage, onStage }: ShelfData) => (
  <ToolSelect
    iconOnly
    name="필터"
    label={`${name} 종류`}
    value={stage}
    options={KINDS}
    changed={stage !== "all"}
    disabled={!picks.length && !drawer}
    onPick={(v) => onStage(id, v)}
    className={shelfTool(stage !== "all")}
  />
);

/** 이름표에 보이는 정보: 상태 · 기간만 (D63) — 협업 · 담당자 · 설명은 프로젝트 화면에서 */
export function ShelfInfo({ drawer }: { drawer: Drawer }) {
  const period = periodLabel(drawer);
  return (
    <>
      {drawer.status && <StatusPill status={drawer.status} />}
      {period && <p className="truncate text-neutral-500">🗓️ {period}</p>}
    </>
  );
}
