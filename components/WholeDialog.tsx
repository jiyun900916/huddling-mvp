"use client";

// 전체 고치기 (D140): 🗓️ 볼 기간 + 🎨 필름통 색. 하루라도 걸치는 프로젝트는 모두 들어가요

import { useEffect, useState } from "react";
import CloseX from "./CloseX";
import ColorUses from "./ColorUses";
import { CAN_GRAY, canLook } from "./Film";
import Icon from "./Icon";
import { periodLabel } from "./ProjectInfo";
import { dayOf, drawerIn, periodName, picksIn, unitAt, unitOf, type Period } from "@/lib/period";
import type { Drawer, Pick } from "@/lib/types";

export default function WholeDialog({
  now,
  nowColor,
  picks,
  drawers,
  onSave,
  onClose,
}: {
  now: Period | null;
  nowColor: string | null;
  picks: Pick[];
  drawers: Drawer[];
  onSave: (period: Period | null, color: string | null) => void;
  onClose: () => void;
}) {
  const today = dayOf(new Date());
  const [range, setRange] = useState<Period | null>(now);
  const [free, setFree] = useState(!!now && !unitOf(now)); // 날짜를 직접 고르는 중
  const [color, setColor] = useState<string | null>(nowColor);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const inside = range ? picksIn(picks, drawers, range) : picks;
  const rows = range
    ? drawers.map((d) => ({ d, n: inside.filter((p) => p.drawerIds.includes(d.id)).length, hit: drawerIn(d, range) })).filter((r) => r.hit || r.n > 0)
    : [];
  const unit = range && !free ? unitOf(range) : null;
  const tab = !range ? "all" : (unit ?? "free");
  // 단위를 바꾸면: 보던 기간에 오늘이 있으면 오늘 기준, 아니면 보던 기간의 첫날 기준
  const base = !range || (today >= range.from && today <= range.to) ? today : range.from;
  const tabs: [typeof tab, string, () => Period | null][] = [
    ["all", "전체", () => null],
    ["week", "주", () => unitAt("week", base)],
    ["month", "달", () => unitAt("month", base)],
    ["year", "년", () => unitAt("year", base)],
    ["free", "직접", () => range ?? unitAt("month", today)],
  ];
  const current = unit && range && today >= range.from && today <= range.to;
  const nowWord = { week: "이번 주", month: "이번 달", year: "올해" };
  const arrow = "grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg text-neutral-600 hover:bg-neutral-100";
  const field = "h-11 min-w-0 flex-1 rounded-xl border border-neutral-300 px-2 text-base outline-none focus:border-neutral-900 sm:text-sm";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="전체 고치기" className="flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-2xl bg-white text-sm shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
          <h2 className="text-lg font-semibold">전체 고치기</h2>
          <CloseX onClose={onClose} className="-mr-2" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-5">
          <h3 className="font-medium">볼 기간</h3>
          <div role="radiogroup" aria-label="기간 단위" className="grid grid-cols-5 gap-1 rounded-xl bg-neutral-100 p-1">
            {tabs.map(([key, label, make]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={tab === key}
                onClick={() => {
                  setFree(key === "free");
                  setRange(make());
                }}
                className={`h-9 rounded-lg ${tab === key ? "bg-white font-medium shadow-sm" : "text-neutral-500 hover:text-neutral-900"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {range && unit && (
            <div className="flex items-center justify-between">
              <button type="button" aria-label="이전" onClick={() => setRange(unitAt(unit, range.from, -1))} className={arrow}>
                ‹
              </button>
              <div aria-live="polite" className="text-center">
                <p className="text-base font-semibold">{periodName(range)}</p>
                {current ? (
                  <p className="text-xs text-neutral-500">{nowWord[unit]}</p>
                ) : (
                  <button type="button" onClick={() => setRange(unitAt(unit, today))} className="text-xs text-sky-700 hover:underline">
                    {nowWord[unit]}로 가기
                  </button>
                )}
              </div>
              <button type="button" aria-label="다음" onClick={() => setRange(unitAt(unit, range.from, 1))} className={arrow}>
                ›
              </button>
            </div>
          )}
          {range && tab === "free" && (
            <div className="flex items-center gap-2">
              <input type="date" aria-label="시작일" value={range.from} onChange={(e) => e.target.value && setRange({ from: e.target.value, to: range.to > e.target.value ? range.to : e.target.value })} className={field} />
              <span className="text-neutral-400">–</span>
              <input type="date" aria-label="마지막 날" value={range.to} onChange={(e) => e.target.value && setRange({ from: range.from < e.target.value ? range.from : e.target.value, to: e.target.value })} className={field} />
            </div>
          )}
          {range && (
            <div>
              <p className="mb-1 text-neutral-500">
                자료 {inside.length}개 <span className="text-neutral-400">· 하루라도 걸치면 함께 보여요</span>
              </p>
              <ul aria-label="이 기간의 프로젝트" className="-mx-2">
                {rows.map(({ d, n }) => (
                  <li key={d.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5">
                    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: d.color }} />
                    <span className="min-w-0 flex-1 truncate">{d.name}</span>
                    <span className="shrink-0 text-xs text-neutral-400">{drawerIn(d, range) === null ? "기간 없음 · 담은 날로" : periodLabel(d)}</span>
                    <span className="w-7 shrink-0 text-right text-neutral-600">{n}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-2 flex items-center border-t border-neutral-100 pt-4">
            <h3 className="font-medium">필름통 색</h3>
            {color && (
              <button type="button" onClick={() => setColor(null)} className="ml-auto text-neutral-500 hover:text-neutral-900 hover:underline">
                기본 회색으로
              </button>
            )}
          </div>
          <ColorUses value={color} onPick={setColor} />
          <div aria-label="필름통 미리보기" role="img" className="mx-auto flex h-20 w-40 shrink-0 items-center justify-center rounded-xl text-lg font-bold" style={canLook(color ?? CAN_GRAY, !!color)}>
            전체
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-neutral-100 px-5 py-3">
          <button type="button" onClick={onClose} className="h-11 rounded-xl px-4 text-neutral-600 hover:bg-neutral-100">
            취소
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(range, color);
              onClose();
            }}
            className="h-11 rounded-xl bg-neutral-900 px-6 font-medium text-white hover:bg-neutral-700"
          >
            저장
          </button>
        </div>
      </div>
    </div>
  );
}

/** 이름 옆: 기간을 정했으면 [2026.12 ✕], 아니면 연필 (필름통 연필이 안 보이는 곳에서만) */
export function PeriodTool({ period, onEdit, onClear, pencil = "" }: { period: Period | null; onEdit: () => void; onClear: () => void; pencil?: string }) {
  if (!period)
    return (
      <button type="button" onClick={onEdit} aria-label="전체 기간 · 색 고치기" title="기간 · 색 고치기" className={`-ml-1 h-8 w-8 shrink-0 place-items-center rounded-full text-sm text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 ${pencil}`}>
        <Icon name="edit" />
      </button>
    );
  return (
    <span className="flex h-8 shrink-0 items-center rounded-full bg-neutral-900 text-xs text-white">
      <button type="button" onClick={onEdit} aria-label={`${periodName(period)}만 보는 중 · 기간 바꾸기`} className="h-full rounded-l-full pl-3 pr-1 hover:underline">
        <Icon name="cal" /> {periodName(period, true)}
      </button>
      <button type="button" onClick={onClear} aria-label="전체 기간 보기" title="전체 기간 보기" className="h-full rounded-r-full pl-1.5 pr-3 text-neutral-300 hover:text-white">
        ✕
      </button>
    </span>
  );
}
