"use client";

// 🌈 선형 그라데이션 손잡이 (2026-12-25 사용자): 도형을 고르면 시작점 · 끝점이 떠요 → 끌어서 방향 · 길이를 정해요
// - 끄는 동안은 화면에서만 바뀌고, 놓을 때 한 번 저장 (되돌리기 한 번)
// - Shift 누르고 끌면: 화면에 보이는 그대로 정확한 각도(45°씩)에 딱 붙어요 (사용자 2026-12-25)
// - 키보드: 손잡이에 머물러 화살표로 1% (Shift 10%)
// - 점 위치는 칸 비율(0~1)이라 도형을 늘려도 따라와요 · 돌린 도형에서는 대략으로 [가정]
import { useRef, useState } from "react";
import type { Pick, ShapeItem } from "@/lib/types";
import { useObjectUrl } from "./useObjectUrl";
import { angleOf, lineFrac, type Gradient } from "@/lib/gradient";
import { ShapeArt } from "./Shapes";

const clamp = (n: number) => Math.min(1.5, Math.max(-0.5, n)); // 칸 밖으로 조금 나가도 돼요

export default function GradShape({ it, handles, onDone, pick }: { it: ShapeItem; handles: boolean; onDone: (g: Gradient) => void; pick?: Pick }) {
  // 🖼 이미지 채우기: 원본(없으면 작은 그림) · 바둑판 칸 비율은 그림을 읽어서
  const imageUrl = useObjectUrl(pick ? (pick.image ?? pick.thumb ?? null) : null);
  const [imageRatio, setRatio] = useState(1);
  const [draft, setDraft] = useState<Gradient | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const g = draft ?? it.gradient;
  const show = handles && g?.kind === "linear" && !it.imageFill;
  const [x1, y1, x2, y2] = g ? lineFrac(g) : [0, 0, 1, 1];
  const put = (which: 0 | 1, x: number, y: number, base: Gradient, snap = false): Gradient => {
    if (snap) {
      // 고정된 점에서 보이는 크기(칸 단위)로 각도를 재고 45°씩 맞춰요 — 길이는 그대로
      const [fx, fy] = which === 0 ? [x2, y2] : [x1, y1];
      const dx = (x - fx) * it.w, dy = (y - fy) * it.h;
      const len = Math.hypot(dx, dy);
      const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
      x = fx + (Math.cos(a) * len) / it.w;
      y = fy + (Math.sin(a) * len) / it.h;
    }
    const from: [number, number] = which === 0 ? [clamp(x), clamp(y)] : [x1, y1];
    const to: [number, number] = which === 1 ? [clamp(x), clamp(y)] : [x2, y2];
    return { ...base, from, to, angle: angleOf(from[0] * it.w, from[1] * it.h, to[0] * it.w, to[1] * it.h) };
  };
  const at = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] as const;
  };
  const knob = (which: 0 | 1) => {
    const [x, y] = which === 0 ? [x1, y1] : [x2, y2];
    return (
      <button
        type="button"
        aria-label={`그라데이션 ${which === 0 ? "시작점" : "끝점"} (끌거나 화살표로 옮기기 · Shift 끌기는 45°씩)`}
        title={`${which === 0 ? "시작점" : "끝점"} · Shift 끌기 = 45°씩`}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          setDraft(it.gradient ?? null);
        }}
        onPointerMove={(e) => {
          if (!draft) return;
          e.stopPropagation();
          const [px, py] = at(e);
          setDraft(put(which, px, py, draft, e.shiftKey));
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          if (draft) onDone(draft);
          setDraft(null);
        }}
        onKeyDown={(e) => {
          const k = e.shiftKey ? 0.1 : 0.01;
          const d = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[e.key];
          if (!d || !it.gradient) return;
          e.preventDefault();
          e.stopPropagation();
          onDone(put(which, x + d[0], y + d[1], it.gradient));
        }}
        className="pointer-events-auto absolute z-10 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 touch-none rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.35)] outline-none after:absolute after:-inset-3.5 after:rounded-full focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-5 pointer-coarse:w-5"
        style={{ left: `${x * 100}%`, top: `${y * 100}%`, background: which === 0 ? g!.stops[0]?.color : g!.stops.at(-1)?.color, cursor: "grab" }}
      />
    );
  };
  return (
    <div ref={box} className="relative h-full w-full">
      <ShapeArt {...it} gradient={g} hit imageUrl={it.imageFill ? imageUrl : null} imageRatio={imageRatio} />
      {(it.imageFill?.fit === "tile" || it.imageFill?.fit === "crop") && imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" aria-hidden className="hidden" onLoad={(e) => setRatio(e.currentTarget.naturalWidth / Math.max(1, e.currentTarget.naturalHeight))} />
      )}
      {show && (
        <>
          <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
            <line x1={`${x1 * 100}%`} y1={`${y1 * 100}%`} x2={`${x2 * 100}%`} y2={`${y2 * 100}%`} stroke="#fff" strokeWidth={3} />
            <line x1={`${x1 * 100}%`} y1={`${y1 * 100}%`} x2={`${x2 * 100}%`} y2={`${y2 * 100}%`} stroke="var(--color-blue-600)" strokeWidth={1.25} />
          </svg>
          {knob(0)}
          {knob(1)}
        </>
      )}
    </div>
  );
}
