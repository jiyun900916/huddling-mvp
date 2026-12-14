"use client";

// 🧽 한 변만 지우기 판 (decisions D166): 가까운 변이 빨간 점선으로 보이고, 누르면 그 변만 사라져요
import { useMemo, useRef, useState } from "react";
import { lineGap, sidesOfShape, type Side } from "@/lib/sides";
import type { BoardItem, ShapeItem } from "@/lib/types";
import { COVER, ERASER_CURSOR, Z, grabPointer, type ToBoard } from "./DrawLayers";

const REACH = { mouse: 12, touch: 24 }; // 선에서 이만큼 떨어져도 잡아요 (px)

const nearPath = (s: Side, k: number) => `M${s.line.map(([x, y]) => `${x * k} ${y * k}`).join("L")}`;

export function SideEraser({ items, scale, toBoard, onCut, onMiss }: { items: BoardItem[]; scale: number; toBoard: ToBoard; onCut: (side: Side) => void; onMiss: () => void }) {
  const [near, setNear] = useState<Side | null>(null);
  const down = useRef<{ x: number; y: number } | null>(null);
  // 선이 없는 도형은 지울 변이 안 보여서 빼요
  const sides = useMemo(() => items.filter((it): it is ShapeItem => it.type === "shape" && !it.hidden && !it.noLine).sort((a, b) => b.z - a.z).flatMap(sidesOfShape), [items]);
  const find = (e: React.PointerEvent) => {
    const at = toBoard(e);
    let best: Side | null = null;
    let least = (e.pointerType === "mouse" ? REACH.mouse : REACH.touch) / scale;
    for (const s of sides) {
      const d = Math.max(lineGap(s.line, [at[0], at[1]]) - s.item.size / 2, 0);
      if (d < least) [best, least] = [s, d];
    }
    return best;
  };
  return (
    <div
      className={COVER}
      style={{ ...Z, cursor: ERASER_CURSOR }}
      onPointerDown={(e) => {
        if (!grabPointer(e)) return;
        down.current = { x: e.clientX, y: e.clientY };
        setNear(find(e));
      }}
      onPointerMove={(e) => {
        const next = find(e);
        if (next !== near) setNear(next);
      }}
      onPointerUp={(e) => {
        if (!down.current) return;
        down.current = null;
        const s = find(e); // 누른 채 옮기면 뗀 자리의 변
        if (s) onCut(s);
        else onMiss();
        setNear(null);
      }}
      onPointerCancel={() => {
        down.current = null;
        setNear(null);
      }}
      onPointerLeave={() => !down.current && setNear(null)}
      aria-label="한 변 지우기 판 (지울 변을 눌러요)"
    >
      {near && sides.includes(near) && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {/* 빨간 도형에서도 보이게: 흰 테두리 + 빨간 점선 */}
          <path d={nearPath(near, scale)} stroke="#ffffff" strokeWidth={Math.max(near.item.size * scale, 4) + 8} />
          <path data-near-side d={nearPath(near, scale)} stroke="#ef4444" strokeWidth={Math.max(near.item.size * scale, 4) + 1} strokeDasharray="1 10" />
        </svg>
      )}
    </div>
  );
}
