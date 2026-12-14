"use client";

// 보드 위를 덮는 도구 판 (slices S42 ~ S44 · decisions D74)
// - 🧽 지우개: 누르거나 문지른 것을 통째로 (D164) · 레이저: 저장 안 되는 빛나는 선 · 올가미: 둘러서 고르기 · ◇ 도형: 끌어서 그리기
// - 자리는 모두 보드 칸 단위예요. scale = 1칸이 몇 px인지

import { useEffect, useRef, useState } from "react";
import { boxHit, inkHit, shapeBox } from "@/lib/boardGeo";
import type { BoardItem, InkItem, ShapeStyle } from "@/lib/types";
import { ShapeArt } from "./Shapes";
import { smoothPath } from "./Stickers";

export type ToBoard = (e: React.PointerEvent) => readonly [number, number];
export const COVER = "board-cover absolute inset-0 touch-none";
export const Z = { zIndex: 100000 };

/** 끌기를 놓치지 않게 손가락(마우스)을 붙잡아요 */
export const grabPointer = (e: React.PointerEvent) => {
  if (e.button !== 0) return false;
  e.stopPropagation();
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {
    // 붙잡기를 못 해도 계속해요
  }
  return true;
};

const ring = (d: number, stroke: string, fill: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${d}' height='${d}'><circle cx='${d / 2}' cy='${d / 2}' r='${d / 2 - 1.5}' fill='${fill}' stroke='${stroke}' stroke-width='1.5'/></svg>`)}") ${d / 2} ${d / 2}, crosshair`;
export const ERASER_CURSOR = ring(22, "#525252", "rgba(255,255,255,0.6)");
const LASER_CURSOR = ring(14, "#ffffff", "#ef4444");
const REACH = 10; // 지우개 반지름 (px)

/** 그 자리(px)에 있는 도형 테두리 · 채운 도형 · 연결선. 지우개 판 아래를 화면에서 바로 찾아요 */
const drawnAt = (x: number, y: number) =>
  document.elementsFromPoint(x, y).flatMap((el) => {
    const link = el.getAttribute("data-board-link");
    const id = link ?? el.closest<HTMLElement>('[data-board-type="shape"]')?.dataset.boardItem;
    return id ? [id] : [];
  });

/** 사진(자료) · 구역은 안 지워요. 빈 곳을 콕 누르면 onMiss */
export function EraserLayer({ items, scale, toBoard, onRub, onErase, onMiss }: { items: BoardItem[]; scale: number; toBoard: ToBoard; onRub: (ids: string[]) => void; onErase: (ids: string[]) => void; onMiss: (x: number, y: number) => void }) {
  const moved = useRef(false);
  /** 펜 선이 하나라도 닿았으면 펜 선만: 포스트잇 위 낙서를 지울 때 포스트잇이 같이 안 지워지게 */
  const chosen = () => {
    const ids = [...hits.current];
    const inks = ids.filter((id) => items.find((s) => s.id === id)?.type === "ink");
    return inks.length ? inks : ids;
  };
  const last = useRef<readonly [number, number] | null>(null);
  const hits = useRef(new Set<string>());
  const rub = (e: React.PointerEvent) => {
    const [x, y] = toBoard(e);
    const [lx, ly] = last.current ?? [x, y];
    if (last.current && Math.hypot(x - lx, y - ly) * scale > 3) moved.current = true;
    last.current = [x, y];
    const reach = REACH / scale;
    const steps = Math.max(1, Math.ceil(Math.hypot(x - lx, y - ly) / reach)); // 빨리 문질러도 안 건너뛰게
    const before = hits.current.size;
    for (const it of items) {
      if (it.hidden || hits.current.has(it.id) || !["ink", "text", "sticker", "tape"].includes(it.type)) continue;
      for (let i = 0; i <= steps; i++) {
        const [px, py] = [lx + ((x - lx) * i) / steps, ly + ((y - ly) * i) / steps];
        if (it.type === "ink" ? inkHit(it as InkItem, px, py, reach) : boxHit(it, px, py)) {
          hits.current.add(it.id);
          break;
        }
      }
    }
    for (let i = 0; i <= steps; i++) for (const id of drawnAt(e.clientX - ((x - lx) * scale * i) / steps, e.clientY - ((y - ly) * scale * i) / steps)) hits.current.add(id);
    if (hits.current.size !== before) onRub(chosen());
  };
  const done = () => {
    if (!last.current) return;
    const [x, y] = last.current;
    last.current = null;
    let ids = chosen();
    if (!ids.length && !moved.current)
      // 안 채운 도형은 안쪽을 콕 눌러도 지워요 (겹쳤으면 작은 것)
      ids = items
        .filter((it) => it.type === "shape" && !it.hidden && boxHit(it, x, y))
        .sort((a, b) => a.w * a.h - b.w * b.h)
        .slice(0, 1)
        .map((it) => it.id);
    hits.current.clear();
    onRub([]);
    if (ids.length) onErase(ids);
    else if (!moved.current) onMiss(x, y);
    moved.current = false;
  };
  return (
    <div
      className={COVER}
      style={{ ...Z, cursor: ERASER_CURSOR }}
      onPointerDown={(e) => grabPointer(e) && rub(e)}
      onPointerMove={(e) => last.current && rub(e)}
      onPointerUp={done}
      onPointerCancel={done}
      onLostPointerCapture={done}
      aria-label="지우개 판 (지울 것을 누르거나 문질러요)"
    />
  );
}

const LASER_STAY = 900; // 손을 뗀 뒤 남아 있는 시간
const LASER_FADE = 500;

export function LaserLayer({ scale, toBoard }: { scale: number; toBoard: ToBoard }) {
  const [lines, setLines] = useState<{ id: number; pts: number[]; off: boolean }[]>([]);
  const now = useRef<number | null>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);
  const later = (ms: number, f: () => void) => {
    const t = setTimeout(() => {
      timers.current.delete(t);
      f();
    }, ms);
    timers.current.add(t);
  };
  const done = () => {
    const id = now.current;
    if (id === null) return;
    now.current = null;
    later(LASER_STAY, () => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, off: true } : l))));
    later(LASER_STAY + LASER_FADE, () => setLines((ls) => ls.filter((l) => l.id !== id)));
  };
  return (
    <div
      className={COVER}
      style={{ ...Z, cursor: LASER_CURSOR }}
      onPointerDown={(e) => {
        if (!grabPointer(e)) return;
        const id = e.timeStamp;
        now.current = id;
        const [x, y] = toBoard(e);
        setLines((ls) => [...ls, { id, pts: [x, y], off: false }]);
      }}
      onPointerMove={(e) => {
        const id = now.current;
        if (id === null) return;
        const [x, y] = toBoard(e);
        setLines((ls) => ls.map((l) => (l.id === id ? { ...l, pts: [...l.pts, x, y] } : l)));
      }}
      onPointerUp={done}
      onPointerCancel={done}
      onLostPointerCapture={done}
      aria-label="레이저 판 (저장되지 않아요)"
    >
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {lines.map((l) => {
          const d = smoothPath(l.pts.map((v) => v * scale));
          return (
            <g key={l.id} data-laser style={{ opacity: l.off ? 0 : 1, transition: `opacity ${LASER_FADE}ms` }}>
              <path d={d} stroke="#ef4444" strokeOpacity={0.3} strokeWidth={14} />
              <path d={d} stroke="#ef4444" strokeWidth={5} />
              <path d={d} stroke="#fff" strokeOpacity={0.85} strokeWidth={1.5} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** 〰️ 글이 따라갈 선 긋기 (D78) */
export function CurveLayer({ scale, toBoard, onDraw }: { scale: number; toBoard: ToBoard; onDraw: (pts: number[]) => void }) {
  const [pts, setPts] = useState<number[] | null>(null);
  return (
    <div
      className={`${COVER} cursor-crosshair`}
      style={Z}
      onPointerDown={(e) => grabPointer(e) && setPts([...toBoard(e)])}
      onPointerMove={(e) => pts && setPts([...pts, ...toBoard(e)])}
      onPointerUp={() => {
        if (pts) onDraw(pts);
        setPts(null);
      }}
      onPointerCancel={() => setPts(null)}
      aria-label="경로 글자 판 (선을 그으면 글이 따라가요)"
    >
      {pts && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <path d={smoothPath(pts.map((v) => v * scale))} fill="none" stroke="#0ea5e9" strokeWidth={2} strokeDasharray="6 5" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}

export function LassoLayer({ scale, toBoard, onLasso }: { scale: number; toBoard: ToBoard; onLasso: (poly: number[], add: boolean) => void }) {
  const [poly, setPoly] = useState<number[] | null>(null);
  return (
    <div
      className={`${COVER} cursor-crosshair`}
      style={Z}
      onPointerDown={(e) => grabPointer(e) && setPoly([...toBoard(e)])}
      onPointerMove={(e) => poly && setPoly([...poly, ...toBoard(e)])}
      onPointerUp={(e) => {
        if (poly) onLasso(poly, e.shiftKey);
        setPoly(null);
      }}
      onPointerCancel={() => setPoly(null)}
      aria-label="올가미 판 (둘러서 여러 개 골라요)"
    >
      {poly && (
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <polygon points={poly.map((v) => v * scale).join(" ")} fill="rgba(14,165,233,0.1)" stroke="#0ea5e9" strokeWidth={2} strokeDasharray="6 5" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
}

export function ShapeLayer({ scale, style, toBoard, onDraw }: { scale: number; style: ShapeStyle; toBoard: ToBoard; onDraw: (box: ReturnType<typeof shapeBox>) => void }) {
  const [d, setD] = useState<[number, number, number, number, boolean] | null>(null);
  const box = d && shapeBox(style.kind, ...d);
  const dragged = d && Math.hypot(d[2] - d[0], d[3] - d[1]) >= 8;
  return (
    <div
      className={`${COVER} cursor-crosshair`}
      style={Z}
      onPointerDown={(e) => {
        if (!grabPointer(e)) return;
        const [x, y] = toBoard(e);
        setD([x, y, x, y, e.shiftKey]);
      }}
      onPointerMove={(e) => d && setD([d[0], d[1], ...toBoard(e), e.shiftKey])}
      onPointerUp={() => {
        if (box) onDraw(box);
        setD(null);
      }}
      onPointerCancel={() => setD(null)}
      aria-label="도형 판 (끌어서 그려요)"
    >
      {box && dragged && (
        <div
          className="pointer-events-none absolute"
          style={{ left: box.x * scale, top: box.y * scale, width: box.w * scale, height: box.h * scale, transform: `rotate(${box.rotate}deg)` }}
        >
          <ShapeArt {...style} w={box.w} h={box.h} />
        </div>
      )}
    </div>
  );
}
