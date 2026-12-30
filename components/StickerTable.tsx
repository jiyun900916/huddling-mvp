"use client";

// ▦ 표가 든 스티커: 줄 높이 · 칸 너비 · 칸마다 정렬 (slices S65 · decisions D105)
// - TableGrips: 스티커 위에 얹는 것 — 줄을 끌어 높이 · 너비 바꾸기, [칸 고르기]를 켜면 칸을 눌러 고르기
// - TableBar: 위 막대 — 높이 · 너비 숫자 · 똑같이 · 정렬 · 줄 넣고 빼기. 고른 칸이 없으면 모든 칸

import { useRef } from "react";
import type { StickerItem } from "@/lib/types";
import { COL_MIN, ROW_MIN, layoutOf, officeOf, type Layout } from "./OfficeStickers";
import { Num } from "./Num";

const ROW_MAX = 400;
const ROWS_MAX = 20;
type Grid = Partial<Pick<StickerItem, "rows" | "cols" | "cells" | "words" | "checks">>;

const gaps = (list: number[]) => list.slice(1).map((v, i) => v - list[i]);
const clampRow = (n: number) => Math.round(Math.min(Math.max(n, ROW_MIN), ROW_MAX));
/** 글 칸 번호 → [가로 몇 번째, 세로 몇 번째]. 세로줄 이름(월 · 화 …)은 세로가 −1 */
const spotOf = (t: Layout, at: number): [number, number] => {
  const n = t.xs.length - 1;
  return at < t.first ? [at - (t.first - n), -1] : [(at - t.first) % n, Math.floor((at - t.first) / n)];
};
/** 고를 수 있는 글 칸 번호들 (제목은 빼고) */
const cellsOf = (item: StickerItem, t: Layout) => {
  const from = officeOf.get(item.name)?.table?.heads ? t.first - (t.xs.length - 1) : t.first;
  return Array.from({ length: t.slots.length - from }, (_, i) => from + i);
};

/** j번째 세로줄을 by만큼 옮기기: 왼쪽이 넓어지면 오른쪽이 그만큼 좁아져요 (스티커 너비는 그대로) */
function slideCol(cols: number[], j: number, by: number): number[] {
  const move = Math.min(Math.max(by, COL_MIN - cols[j]), cols[j + 1] - COL_MIN);
  return cols.map((w, i) => Math.round(i === j ? w + move : i === j + 1 ? w - move : w));
}

export function TableGrips({ item, scale, picked, onPick, onLive, onEnd }: { item: StickerItem; scale: number; picked: number[] | null; onPick: (at: number[]) => void; onLive: (patch: Grid) => void; onEnd: () => void }) {
  const def = officeOf.get(item.name)!;
  const t = layoutOf(def, item);
  const k = (item.w / t.w) * scale; // 스티커 칸 → 화면 px
  const hold = useRef<{ x: number; y: number; row: number; col: number; rows: number[]; cols: number[] } | null>(null);
  const rows = gaps(t.ys);
  const cols = gaps(t.xs);

  const down = (e: React.PointerEvent, row: number, col: number) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    hold.current = { x: e.clientX, y: e.clientY, row, col, rows, cols };
  };
  const move = (e: React.PointerEvent) => {
    const h = hold.current;
    if (!h) return;
    e.stopPropagation();
    // 돌린 스티커면 손 움직임을 스티커 방향으로 바꿔서 재요
    const rad = (-item.rotate * Math.PI) / 180;
    const [dx, dy] = [e.clientX - h.x, e.clientY - h.y];
    const along = ((item.flipX ? -1 : 1) * (dx * Math.cos(rad) - dy * Math.sin(rad))) / k;
    const below = ((item.flipY ? -1 : 1) * (dx * Math.sin(rad) + dy * Math.cos(rad))) / k;
    if (h.row >= 0) onLive({ rows: h.rows.map((v, i) => (i === h.row ? clampRow(v + below) : v)) });
    else onLive({ cols: slideCol(h.cols, h.col, along) });
  };
  const up = (e: React.PointerEvent) => {
    if (!hold.current) return;
    e.stopPropagation();
    hold.current = null;
    onEnd();
  };
  const grip = (key: string, row: number, col: number, style: React.CSSProperties) => (
    <span
      key={key}
      role="presentation"
      data-no-shot
      data-grip={key}
      title={row >= 0 ? "끌어서 줄 높이 바꾸기" : "끌어서 칸 너비 바꾸기"}
      onPointerDown={(e) => down(e, row, col)}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      className={`group/gr absolute z-[2] flex items-center justify-center ${row >= 0 ? "cursor-row-resize" : "cursor-col-resize"}`}
      style={style}
    >
      <span className={`pointer-events-none rounded-full bg-blue-600 opacity-0 group-hover/gr:opacity-100 group-active/gr:opacity-100 ${row >= 0 ? "h-0.5 w-full" : "h-full w-0.5"}`} />
    </span>
  );
  const big = Math.min(...rows) * k >= 14; // 너무 작게 보이면 글씨를 누르기 어려워서 줄 잡기를 빼요 (막대의 숫자로)
  const [x0, x1, y0, y1] = [t.xs[0] * k, t.xs[t.xs.length - 1] * k, t.ys[0] * k, t.ys[t.ys.length - 1] * k];

  return (
    <>
      {picked &&
        cellsOf(item, t).map((at) => {
          const [c, r] = spotOf(t, at);
          const on = picked.includes(at);
          const top = r < 0 ? t.slots[at].y : t.ys[r];
          const bottom = r < 0 ? t.ys[0] : t.ys[r + 1];
          return (
            <button
              key={at}
              type="button"
              data-no-shot
              data-cell={at}
              aria-label={`${c + 1}번째 칸${r < 0 ? " 이름" : `, ${r + 1}번째 줄`}`}
              aria-pressed={on}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.key !== "Escape" && e.stopPropagation()}
              onClick={() => onPick(on ? picked.filter((n) => n !== at) : [...picked, at])}
              className={`absolute z-[1] rounded-sm ${on ? "bg-blue-600/25 ring-2 ring-inset ring-blue-600" : "bg-blue-600/5 ring-1 ring-inset ring-blue-400/50 hover:bg-blue-600/15"}`}
              style={{ left: t.xs[c] * k, top: top * k, width: cols[c] * k, height: (bottom - top) * k }}
            />
          );
        })}
      {big && rows.map((_, i) => grip(`row-${i}`, i, -1, { left: x0, top: t.ys[i + 1] * k - 4, width: x1 - x0, height: 8 }))}
      {big && cols.slice(1).map((_, i) => grip(`col-${i}`, -1, i, { left: t.xs[i + 1] * k - 4, top: y0, width: 8, height: y1 - y0 }))}
    </>
  );
}

type AlignKind = "left" | "hcenter" | "right" | "top" | "vmiddle" | "bottom";

export function TableBar({ item, picked, onPick, onGrid, align }: { item: StickerItem; picked: number[] | null; onPick: (at: number[] | null) => void; onGrid: (patch: Grid) => void; align: (onAlign: (k: AlignKind) => void) => React.ReactNode }) {
  const def = officeOf.get(item.name)!;
  const t = layoutOf(def, item);
  const rows = gaps(t.ys);
  const cols = gaps(t.xs);
  const btn = "h-8 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs font-medium text-secondary hover:bg-hover";
  if (!picked)
    return (
      <button type="button" onClick={() => onPick([])} title="표의 칸을 골라 높이 · 너비 · 정렬을 맞춰요" className={btn}>
        ▦ 칸 맞추기
      </button>
    );

  const all = cellsOf(item, t);
  const used = picked.filter((at) => all.includes(at));
  const target = used.length ? used : all;
  const spots = target.map((at) => spotOf(t, at));
  const inRows = [...new Set(spots.map(([, r]) => r))].filter((r) => r >= 0);
  const inCols = [...new Set(spots.map(([c]) => c))];
  const same = (list: number[], at: number[]) => (at.length && at.every((i) => Math.round(list[i]) === Math.round(list[at[0]])) ? Math.round(list[at[0]]) : null);
  const mean = (list: number[], at: number[]) => at.reduce((s, i) => s + list[i], 0) / at.length;

  const setWidth = (n: number) => {
    let next = cols;
    for (const c of inCols) {
      const w = Math.max(COL_MIN, n);
      next = c < next.length - 1 ? slideCol(next, c, w - next[c]) : slideCol(next, c - 1, next[c] - w);
    }
    onGrid({ cols: next });
  };
  const onAlign = (kind: AlignKind) => {
    const cells = { ...item.cells };
    const h = { left: "left", hcenter: "center", right: "right" } as const;
    const v = { top: "top", vmiddle: "middle", bottom: "bottom" } as const;
    for (const at of target) cells[at] = { ...cells[at], ...(kind in h ? { a: h[kind as keyof typeof h] } : { v: v[kind as keyof typeof v] }) };
    onGrid({ cells });
  };

  return (
    <div className="flex basis-full flex-wrap items-center gap-1.5" role="toolbar" aria-label="표 칸 맞추기">
      <span className="rounded-full bg-info px-2 py-1 text-xs text-blue-700">{used.length ? `▦ ${used.length}칸` : "▦ 모든 칸"}</span>
      <button type="button" onClick={() => onPick(used.length === all.length ? [] : all)} className={btn}>
        {used.length === all.length ? "선택 해제" : "모두 선택"}
      </button>
      {inRows.length > 0 && <Num label="줄 높이" face="↕" value={same(rows, inRows)} onSet={(n) => onGrid({ rows: rows.map((v, i) => (inRows.includes(i) ? clampRow(n) : v)) })} />}
      <button type="button" disabled={inRows.length < 2} title={inRows.length < 2 ? "두 줄 이상 고르면 맞출 수 있어요" : undefined} onClick={() => onGrid({ rows: rows.map((v, i) => (inRows.includes(i) ? clampRow(mean(rows, inRows)) : v)) })} className={btn}>
        높이 똑같이
      </button>
      {cols.length > 1 && (
        <>
          <Num label="칸 너비" face="↔" value={same(cols, inCols)} onSet={setWidth} />
          <button type="button" disabled={inCols.length < 2} title={inCols.length < 2 ? "두 칸 이상 고르면 맞출 수 있어요" : undefined} onClick={() => onGrid({ cols: cols.map((v, i) => (inCols.includes(i) ? mean(cols, inCols) : v)) })} className={btn}>
            너비 똑같이
          </button>
        </>
      )}
      {align(onAlign)}
      {!def.dated && (
        <>
          <button type="button" disabled={rows.length >= ROWS_MAX} title={rows.length >= ROWS_MAX ? "줄을 더 늘릴 수 없어요" : undefined} onClick={() => onGrid({ rows: [...rows, rows[rows.length - 1]] })} className={btn}>
            ＋ 줄
          </button>
          <button
            type="button"
            disabled={rows.length < 2}
           title={rows.length < 2 ? "줄이 하나는 있어야 해요" : "맨 아랫줄을 빼요"}
            onClick={() => {
              const left = t.slots.length - cols.length;
              onPick(used.filter((at) => at < left));
              onGrid({ rows: rows.slice(0, -1), ...(item.words ? { words: item.words.slice(0, left) } : {}), ...(item.checks ? { checks: item.checks.filter((n) => n < (rows.length - 1) * (def.table?.marks ?? 1)) } : {}) });
            }}
            className={btn}
          >
            − 줄
          </button>
        </>
      )}
      <button type="button" onClick={() => onPick(null)} className="tap h-8 pointer-coarse:h-9 rounded-lg bg-action px-3 text-xs font-medium text-on-action hover:bg-action-hover">
        끝
      </button>
    </div>
  );
}
