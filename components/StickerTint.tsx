"use client";

// 🎨 스티커 조각 색: 글씨 · 도형을 하나하나 눌러 따로 색 바꾸기 (slices S65 · decisions D109)
// 스티커를 풀지 않고도 돼요. 조각마다 이름표를 붙여서 { 이름표: 색 }만 저장해요.

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { StickerItem } from "@/lib/types";
import NoteColors from "./NoteColors";

type Tints = NonNullable<StickerItem["tints"]>;
const SHAPES = "rect, circle, ellipse, path, text";
const seen = (paint: string) => paint !== "none" && paint !== "transparent" && !/^rgba\(.*, 0\)$/.test(paint);

/**
 * 그림 속 조각들을 이름표로 묶어요.
 * w2 = 3번째 글 칸 · c1.0 = 2번째 ☐ 칸의 첫 조각(체크하면 c1+.0 — 체크한 색과 안 한 색이 따로) · 5 = 바탕의 6번째 조각
 * 칸 안에서 따로 세기 때문에 줄을 넣고 빼거나 체크해도 다른 조각의 색이 밀리지 않아요
 */
export function partsOf(svg: SVGSVGElement, checks: number[] = []): Map<string, SVGGraphicsElement[]> {
  const out = new Map<string, SVGGraphicsElement[]>();
  const count = new Map<string, number>();
  for (const el of svg.querySelectorAll<SVGGraphicsElement>(SHAPES)) {
    if (el.closest("defs, filter")) continue;
    const box = el.closest<SVGElement>("[data-word], [data-check], [data-part]");
    if (box?.dataset.word !== undefined) {
      if (el.tagName !== "text") continue; // 누르는 자리
      const key = `w${box.dataset.word}`;
      out.set(key, [...(out.get(key) ?? []), el]);
      continue;
    }
    const at = box?.dataset.check;
    const room = at !== undefined ? `c${at}${checks.includes(Number(at)) ? "+" : ""}.` : box?.dataset.part ? `${box.dataset.part}.` : "";
    const n = count.get(room) ?? 0;
    count.set(room, n + 1);
    out.set(`${room}${n}`, [el]);
  }
  return out;
}

/** 저장한 조각 색을 그림에 입혀요 (전에 입힌 것은 벗기고) */
export function paintParts(svg: SVGSVGElement, tints: Tints | undefined, checks?: number[]) {
  for (const el of svg.querySelectorAll<SVGElement>("[data-tinted]")) {
    el.style.fill = "";
    el.style.stroke = "";
    delete el.dataset.tinted;
  }
  if (!tints) return;
  for (const [key, list] of partsOf(svg, checks)) {
    const t = tints[key];
    if (!t) continue;
    for (const el of list) {
      if (t.f) el.style.fill = t.f;
      if (t.s) el.style.stroke = t.s;
      el.dataset.tinted = "";
    }
  }
}

const artOf = (id: string) => document.querySelector<SVGSVGElement>(`[data-board-item="${CSS.escape(id)}"] [role="button"] svg`);

/** 스티커 위에 덮는 투명한 판: 누른 곳의 조각을 찾고, 고른 조각에 테두리를 보여 줘요 */
export function TintPad({ item, picked, many, onPick }: { item: StickerItem; picked: string[]; many: boolean; onPick: (keys: string[]) => void }) {
  const hold = useRef<{ x: number; y: number; add: boolean } | null>(null);
  const [lasso, setLasso] = useState<[number, number, number, number] | null>(null); // 끌어서 고르는 네모 (화면 자리)
  const [marks, setMarks] = useState<{ vb: string; at: [number, number, number, number][] }>({ vb: "0 0 1 1", at: [] });
  // 그림이 다 칠해진 다음에 재요
  useLayoutEffect(() => {
    const wait = requestAnimationFrame(() => {
      const svg = artOf(item.id);
      const root = svg?.getScreenCTM()?.inverse();
      if (!svg || !root) return;
      const parts = partsOf(svg, item.checks);
      const at = picked.flatMap((k) =>
        (parts.get(k) ?? []).map((el): [number, number, number, number] => {
          const b = el.getBBox();
          const m = root.multiply(el.getScreenCTM()!);
          const p = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
          const [x, y] = [Math.min(...p.map((q) => q.x)), Math.min(...p.map((q) => q.y))];
          return [x - 2, y - 2, Math.max(...p.map((q) => q.x)) - x + 4, Math.max(...p.map((q) => q.y)) - y + 4];
        }),
      );
      setMarks({ vb: svg.getAttribute("viewBox") ?? "0 0 1 1", at });
    });
    return () => cancelAnimationFrame(wait);
  }, [item, picked]);

  return (
    <div
      data-no-shot
      data-tint-pad
      className="absolute inset-0 z-[3] cursor-crosshair touch-none"
      title="색을 바꿀 글씨나 도형을 누르세요"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        hold.current = { x: e.clientX, y: e.clientY, add: many || e.shiftKey };
      }}
      onPointerMove={(e) => {
        const h = hold.current;
        if (!h) return;
        e.stopPropagation();
        if (lasso || Math.hypot(e.clientX - h.x, e.clientY - h.y) > 6) setLasso([Math.min(h.x, e.clientX), Math.min(h.y, e.clientY), Math.abs(e.clientX - h.x), Math.abs(e.clientY - h.y)]);
      }}
      onPointerCancel={() => {
        hold.current = null;
        setLasso(null);
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        const h = hold.current;
        hold.current = null;
        setLasso(null);
        const svg = artOf(item.id);
        if (!svg || !h) return;
        const parts = [...partsOf(svg, item.checks)];
        if (lasso) {
          // 네모 안에 반 넘게 들어온 조각을 모두 (바탕처럼 큰 것은 안 딸려 와요)
          const [x, y, w, t] = lasso;
          const inBox = parts.filter(([, list]) =>
            list.some((el) => {
              const st = getComputedStyle(el);
              if (!seen(st.fill) && !seen(st.stroke)) return false;
              const b = el.getBoundingClientRect();
              const share = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0)) / Math.max(a1 - a0, 1);
              const [sx, sy] = [share(b.left, b.right, x, x + w), share(b.top, b.bottom, y, y + t)];
              return b.width < 1 || b.height < 1 ? sx > 0.5 || (sy > 0.5 && b.width < 1) : sx * sy > 0.5;
            }),
          );
          return onPick([...new Set([...(h.add ? picked : []), ...inBox.map(([k]) => k)])]);
        }
        // 맨 위부터: 투명한 자리는 지나치고 눈에 보이는 조각만
        for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
          const hit = parts.find(([, list]) => list.includes(el as SVGGraphicsElement));
          if (!hit) continue;
          const st = getComputedStyle(el);
          if (!seen(st.fill) && !seen(st.stroke)) continue;
          return onPick(h.add ? (picked.includes(hit[0]) ? picked.filter((k) => k !== hit[0]) : [...picked, hit[0]]) : [hit[0]]);
        }
        if (!h.add) onPick([]);
      }}
    >
      <svg viewBox={marks.vb} className="pointer-events-none block h-full w-full overflow-visible" aria-hidden>
        {marks.at.map(([x, y, w, h], i) => (
          <rect key={i} x={x} y={y} width={w} height={h} rx="3" fill="none" stroke="#0ea5e9" strokeWidth="2" strokeDasharray="5 3" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      {lasso && createPortal(<span data-no-shot className="pointer-events-none fixed z-50 border border-sky-500 bg-sky-500/15" style={{ left: lasso[0], top: lasso[1], width: lasso[2], height: lasso[3] }} />, document.body)}
    </div>
  );
}

const btn = "h-8 whitespace-nowrap rounded-lg border border-neutral-200 px-2.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-40";

/** 위 막대: 고른 조각의 면 색 · 선 색 · 글씨 색 */
export function TintBar({ item, picked, many, base, onMany, onPick, onTint, onEnd }: { item: StickerItem; picked: string[]; many: boolean; base: [string, string][]; onMany: (on: boolean) => void; onPick: (keys: string[]) => void; onTint: (t: Tints | undefined) => void; onEnd: () => void }) {
  const [has, setHas] = useState({ words: false, fill: false, line: false });
  // 그림이 다 칠해진 다음에 재요
  useLayoutEffect(() => {
    const wait = requestAnimationFrame(() => {
      const svg = artOf(item.id);
      if (!svg) return;
      const parts = partsOf(svg, item.checks);
      const els = picked.flatMap((k) => parts.get(k) ?? []);
      const shapes = els.filter((el) => el.tagName !== "text");
      setHas({
        words: els.some((el) => el.tagName === "text"),
        fill: shapes.some((el) => seen(getComputedStyle(el).fill)),
        line: shapes.some((el) => seen(getComputedStyle(el).stroke)),
    });
    });
    return () => cancelAnimationFrame(wait);
  }, [item, picked]);

  const all = (words: boolean) => {
    const svg = artOf(item.id);
    if (svg) onPick([...partsOf(svg, item.checks)].filter(([, list]) => (list[0].tagName === "text") === words && (seen(getComputedStyle(list[0]).fill) || seen(getComputedStyle(list[0]).stroke))).map(([k]) => k));
  };
  /** 글씨 · 면 · 선 중에 맞는 조각에만 칠해요 */
  const paint = (kind: "text" | "f" | "s", color: string) => {
    const svg = artOf(item.id);
    if (!svg) return;
    const parts = partsOf(svg, item.checks);
    const next: Tints = { ...item.tints };
    for (const k of picked) {
      const el = parts.get(k)?.[0];
      if (!el || (el.tagName === "text") !== (kind === "text")) continue;
      const st = getComputedStyle(el);
      if (kind !== "text" && !seen(kind === "f" ? st.fill : st.stroke)) continue;
      next[k] = { ...next[k], [kind === "s" ? "s" : "f"]: color };
    }
    onTint(next);
  };
  const now = (kind: "f" | "s") => {
    const list = picked.map((k) => item.tints?.[k]?.[kind]);
    return list.length && list.every((c) => c && c === list[0]) ? list[0]! : "";
  };
  const row = (kind: "text" | "f" | "s", label: string) => (
    <span className="flex min-w-0 flex-wrap items-center gap-1">
      <span className="whitespace-nowrap text-xs text-neutral-500">{label}</span>
      <NoteColors ink={kind === "s"} grid size="h-6 w-6" base={base} value={now(kind === "s" ? "s" : "f")} what={(n) => `${label} 색 ${n}`} onPick={(c) => paint(kind, c)} />
    </span>
  );
  const rest = () => {
    const next = { ...item.tints };
    for (const k of picked) delete next[k];
    onTint(picked.length && Object.keys(next).length ? next : undefined);
  };

  return (
    <div data-prop-bar className="flex min-w-0 basis-full flex-wrap items-center gap-1.5" role="toolbar" aria-label="조각마다 색">
      <div className="flex rounded-lg border border-neutral-200 p-0.5" role="group" aria-label="고르는 방법">
        {([[false, "하나씩", "누른 것 하나만 골라요"], [true, "여러 개", "누르는 대로 더해져요. 또 누르면 빠져요"]] as const).map(([on, name, tip]) => (
          <button key={name} type="button" aria-pressed={many === on} title={`${tip} · 끌면 네모 안의 것을 모두 골라요`} onClick={() => onMany(on)} className={`h-7 whitespace-nowrap rounded-md px-2 text-xs font-medium ${many === on ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"}`}>
            {name}
          </button>
        ))}
      </div>
      {picked.length > 0 && <span className="rounded-full bg-sky-50 px-2 py-1 text-xs text-sky-700">{picked.length}개</span>}
      <button type="button" onClick={() => all(true)} className={btn}>
        글씨 모두
      </button>
      <button type="button" onClick={() => all(false)} className={btn}>
        도형 모두
      </button>
      {!picked.length && <span className="text-xs text-neutral-500">스티커에서 색을 바꿀 글씨나 도형을 누르거나, 끌어서 한꺼번에 고르세요</span>}
      {picked.length > 0 && has.words && row("text", "글씨")}
      {picked.length > 0 && has.fill && row("f", "면")}
      {picked.length > 0 && has.line && row("s", "선")}
      <button type="button" disabled={!item.tints || (picked.length > 0 && !picked.some((k) => item.tints?.[k]))} onClick={rest} className={btn}>
        {picked.length ? "고른 것 처음 색" : "모두 처음 색"}
      </button>
      <button type="button" onClick={onEnd} className="h-8 rounded-lg bg-neutral-900 px-3 text-xs font-medium text-white hover:bg-neutral-700">
        끝
      </button>
    </div>
  );
}
