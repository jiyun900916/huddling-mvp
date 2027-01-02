"use client";

// 📂 가져올 자료 고르기: [정렬 ▾] [보기 ▾] [필터 ▾] (D118). [필요한 자료 담기] 창(BringDialog)이 써요 (D131)

import { useEffect, useState } from "react";
import Icon from "./Icon";
import { DocPreview, TypeIcon, isDoc } from "./DocFile";
import { stageOf, stampOf, stampText } from "./PickInfo";
import { pickLabel } from "./PickTile";
import { CheckDot } from "./Selecting";
import { SORTS } from "./pickSort";
import ToolSelect from "./ToolSelect";
import { useObjectUrl } from "./useObjectUrl";
import { getDocViews, getShelfSorts, setDocView, setShelfSort, type PickSort } from "@/lib/store";
import { PICK_STAGES, type Pick, type PickStage } from "@/lib/types";

type View = "grid" | "list";
export type Kind = PickStage | "doc" | "all";
const KEY = "bring"; // 정렬 · 보기를 기억하는 자리 (프로젝트마다가 아니라 하나로)

const TOOL = "rounded-lg px-2 py-1.5 text-sm text-secondary hover:bg-hover max-sm:min-h-11"; // 폰은 손가락으로 누르기 쉽게 44px (D236)
const VIEWS: [View, string][] = [
  ["grid", "미리보기"],
  ["list", "목록"],
];
/** 필터 목록: 홈과 📂 가져오기가 같이 써요 (D124) */
export const KINDS: [Kind, string][] = [["all", "전체 보기"], ...PICK_STAGES.map(([k, , name]) => [k, name] as [Kind, string]), ["doc", "문서"]];
export const kindName = (k: Kind) => (k === "all" ? "" : k === "doc" ? "문서" : PICK_STAGES.find(([s]) => s === k)![2]);
export const ofKind = (p: Pick, k: Kind) => k === "all" || (isDoc(p) ? "doc" : stageOf(p)) === k;

/** 정렬 · 보기 · 필터. 정렬과 보기는 다음에 열 때도 그대로, 필터는 열 때마다 지금 보던 종류부터예요 */
export function useChoiceTools(start: Kind) {
  const [view, setView] = useState<View>("grid");
  const [sort, setSort] = useState<PickSort>("recent");
  const [kind, setKind] = useState<Kind>(start);
  useEffect(() => {
    let alive = true;
    void Promise.all([getDocViews(), getShelfSorts()]).then(([views, sorts]) => {
      if (!alive) return;
      if (views[KEY] === "list") setView("list");
      if (sorts[KEY]) setSort(sorts[KEY]);
    });
    return () => {
      alive = false;
    };
  }, []);
  const bar = (
    <div role="group" aria-label="정렬 · 보기 · 필터" className="flex flex-wrap items-center">
      <ToolSelect
        name="정렬"
        value={sort}
        options={SORTS}
        changed={sort !== "recent"}
        className={TOOL}
        onPick={(v) => {
          setSort(v);
          void setShelfSort(KEY, v);
        }}
      />
      <ToolSelect
        name="보기"
        value={view}
        options={VIEWS}
        className={TOOL}
        onPick={(v) => {
          setView(v);
          void setDocView(KEY, v);
        }}
      />
      <ToolSelect name="필터" value={kind} options={KINDS} changed={kind !== "all"} mark={kind} className={TOOL} onPick={setKind} />
    </div>
  );
  return { bar, view, sort, kind };
}

export function Choices({ picks, view, chosen, onToggle, className = "", small }: { small?: boolean; picks: Pick[]; view: View; chosen: string[]; onToggle: (id: string) => void; className?: string }) {
  return (
    <ul className={`${view === "grid" ? `grid gap-2 ${small ? "grid-cols-4 sm:grid-cols-7" : "grid-cols-3 sm:grid-cols-5"}` : "flex flex-col gap-0.5"} ${className}`}>
      {picks.map((p) => (
        <li key={p.id}>{view === "grid" ? <Card pick={p} on={chosen.includes(p.id)} onClick={() => onToggle(p.id)} /> : <Row pick={p} on={chosen.includes(p.id)} onClick={() => onToggle(p.id)} />}</li>
      ))}
    </ul>
  );
}

type One = { pick: Pick; on: boolean; onClick: () => void };

/** ☰ 한 줄: 네모 칸 · 종류 · 이름 · 날짜 (그림은 안 불러와요) */
function Row({ pick, on, onClick }: One) {
  const stage = PICK_STAGES.find(([k]) => k === stageOf(pick))!;
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={`${pickLabel(pick)} 선택`}
      title={pickLabel(pick)}
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-focus ${on ? "bg-info" : "hover:bg-hover"}`}
    >
      <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-bold ${on ? "border-blue-600 bg-blue-600 text-white" : "border-default bg-white text-transparent"}`}>
        ✓
      </span>
      {isDoc(pick) ? (
        <TypeIcon pick={pick} />
      ) : (
        <span className="w-6 shrink-0 text-center" title={stage[2]}>
          <Icon name={stage[1]} />
        </span>
      )}
      <span className="min-w-0 flex-1 truncate text-primary">{pickLabel(pick)}</span>
      <span className="shrink-0 text-xs tabular-nums text-tertiary">{stampText(stampOf(pick)).slice(0, 10)}</span>
    </button>
  );
}

/** ▦ 미리보기 카드 */
function Card({ pick, on, onClick }: One) {
  const src = useObjectUrl(pick.thumb);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={`${pickLabel(pick)} 선택`}
      title={pickLabel(pick)}
      onClick={onClick}
      className={`relative block aspect-square w-full overflow-hidden rounded-lg bg-muted outline-none focus-visible:ring-2 focus-visible:ring-focus ${on ? "ring-4 ring-blue-600" : "ring-1 ring-black/5"}`}
    >
      {isDoc(pick) ? (
        <DocPreview pick={pick} />
      ) : src ? (
        // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full items-center justify-center p-2 text-xs text-tertiary">
          <span className="line-clamp-3">{pickLabel(pick)}</span>
        </span>
      )}
      {isDoc(pick) && (
        <span className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-white/95 px-1.5 py-1 text-left text-xs leading-tight text-secondary">
          <TypeIcon pick={pick} />
          <span className="line-clamp-2 min-w-0 break-all">{pickLabel(pick)}</span>
        </span>
      )}
      <CheckDot on={on} />
    </button>
  );
}
