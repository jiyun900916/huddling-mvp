"use client";

// ◇ 면 나누기 화면 (decisions D165): 조각 사이 선을 눌러 합치고, 조각마다 칠하고, [적용]하면 따로 떨어져요
import { useMemo, useRef, useState } from "react";
import { insideRings, outlineOf, wallsOf, type Plan, type Wall } from "@/lib/faces";
import { splitAlpha } from "@/lib/color";
import type { Pt } from "@/lib/shapePath";
import { lineGap } from "@/lib/sides";
import { COVER, Z, grabPointer, type ToBoard } from "./DrawLayers";
import NoteColors from "./NoteColors";
import { INK_COLORS, dashOf } from "./Stickers";

const REACH = { mouse: 9, touch: 20 };

/** of[면] = 묶음 (합친 것 가운데 가장 큰 면의 번호) · fill[묶음] = 색 */
export interface FaceStep {
  of: number[];
  fill: (string | null)[];
}
export const firstStep = (plan: Plan): FaceStep => ({ of: plan.faces.map((_, i) => i), fill: plan.faces.map((f) => f.fill) });
/** 두 묶음을 하나로. 큰 쪽의 색을 따라가요 */
export function joinFaces(plan: Plan, step: FaceStep, a: number, b: number): FaceStep {
  const size = (g: number) => plan.faces.reduce((s, f, i) => s + (step.of[i] === g ? f.area : 0), 0);
  const [keep, gone] = size(a) >= size(b) ? [a, b] : [b, a];
  return { ...step, of: step.of.map((g) => (g === gone ? keep : g)) };
}

type Brush = { color: string | null } | null; // null = 선 지우기

export function FaceLayer({ plan, step, brush, scale, still, toBoard, onJoin, onPaint }: { plan: Plan; step: FaceStep; brush: Brush; scale: number; still: boolean; toBoard: ToBoard; onJoin: (a: number, b: number) => void; onPaint: (g: number) => void }) {
  const teams = useMemo(() => [...new Set(step.of)].map((g) => ({ g, rings: outlineOf(plan, step.of, g) })), [plan, step.of]);
  const walls = useMemo(() => wallsOf(plan, step.of), [plan, step.of]);
  const [wall, setWall] = useState<Wall | null>(null);
  const [face, setFace] = useState<number | null>(null);
  const down = useRef(false);
  const look = (e: React.PointerEvent) => {
    const [x, y] = toBoard(e);
    let best: Wall | null = null;
    if (!brush) {
      let least = (e.pointerType === "mouse" ? REACH.mouse : REACH.touch) / scale;
      for (const w of walls)
        for (const l of w.lines) {
          const d = lineGap(l, [x, y]);
          if (d < least) [best, least] = [w, d];
        }
    }
    const on = teams.find((t) => insideRings(t.rings, [x, y]))?.g ?? null;
    setWall(best);
    setFace(on);
    return { wall: best, face: on };
  };
  const path = (line: Pt[], end = "") => `M${line.map(([x, y]) => `${Math.round(x * scale * 100) / 100} ${Math.round(y * scale * 100) / 100}`).join("L")}${end}`;
  const wallPath = (w: Wall) => w.lines.map((l) => path(l)).join("");
  const clear = () => {
    setWall(null);
    setFace(null);
  };
  return (
    <div
      className={`${COVER} ${still ? "pointer-events-none" : brush ? "cursor-cell" : wall ? "cursor-pointer" : ""}`}
      style={Z}
      onPointerDown={(e) => {
        if (!grabPointer(e)) return;
        down.current = true;
        look(e);
      }}
      onPointerMove={look}
      onPointerUp={(e) => {
        if (!down.current) return;
        down.current = false;
        const hit = look(e);
        if (hit.wall) onJoin(hit.wall.a, hit.wall.b);
        else if (brush && hit.face !== null) onPaint(hit.face);
        if (hit.wall || e.pointerType !== "mouse") clear();
      }}
      onPointerCancel={() => {
        down.current = false;
        clear();
      }}
      onPointerLeave={() => !down.current && clear()}
      aria-label="면 나누기 판 (조각 사이 선을 누르면 합쳐져요)"
    >
      <div className="pointer-events-none absolute bg-white/60" style={{ inset: "-500%" }} aria-hidden />
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {teams.map(({ g, rings }) => {
          const { owner } = plan.faces[g];
          const line = splitAlpha(owner.color);
          const d = rings.map((r) => path(r, "Z")).join("");
          const on = face === g && !wall;
          return (
            <g key={g} data-face={g}>
              <path d={d} fillRule="evenodd" fill={step.fill[g] ?? "#ffffff"} />
              {on && <path d={d} fillRule="evenodd" fill={brush?.color ?? "#0ea5e9"} fillOpacity={brush?.color ? 0.45 : 0.12} />}
              {!owner.noLine && <path d={d} stroke={line.hex} strokeOpacity={line.alpha / 100} strokeWidth={owner.size * scale} strokeDasharray={dashOf(owner.dash, owner.size * scale)} />}
            </g>
          );
        })}
        {walls.map((w) => (
          <g key={`${w.a}-${w.b}`} data-wall={`${w.a}-${w.b}`}>
            <path d={wallPath(w)} stroke="#ffffff" strokeWidth={5} />
            <path d={wallPath(w)} stroke="#0ea5e9" strokeWidth={2.5} strokeDasharray="1 5" />
          </g>
        ))}
        {wall && (
          <>
            <path d={wallPath(wall)} stroke="#ffffff" strokeWidth={11} />
            <path d={wallPath(wall)} stroke="#ef4444" strokeWidth={5} />
          </>
        )}
      </svg>
    </div>
  );
}

export function FaceBar({ count, brush, canBack, onBrush, onBack, onCancel, onApply }: { count: number; brush: Brush; canBack: boolean; onBrush: (b: Brush) => void; onBack: () => void; onCancel: () => void; onApply: () => void }) {
  const [last, setLast] = useState<string | null>(INK_COLORS[1][0]); // 마지막에 쓴 색
  const btn = "h-8 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium";
  const seg = (on: boolean) => `h-7 whitespace-nowrap rounded-md px-2.5 text-xs font-medium ${on ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500"}`;
  const pick = (color: string | null) => {
    setLast(color);
    onBrush({ color });
  };
  return (
    <div data-face-bar role="toolbar" aria-label="면 나누기 막대" className="flex min-w-0 basis-full flex-wrap items-center gap-1.5">
      <div className="flex items-center rounded-lg bg-neutral-100 p-0.5" role="group" aria-label="면 나누기에서 할 일">
        <button type="button" aria-pressed={!brush} onClick={() => onBrush(null)} className={seg(!brush)}>
          선 지우기
        </button>
        <button type="button" aria-pressed={!!brush} onClick={() => onBrush({ color: last })} className={seg(!!brush)}>
          칠하기
        </button>
      </div>
      {brush ? (
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="면 색">
          <NoteColors ink size="h-6 w-6" base={INK_COLORS} value={brush.color} what={(n) => `면 색 ${n}`} onNone={() => pick(null)} onPick={pick} />
        </div>
      ) : (
        <span className="px-1 text-xs text-neutral-500">점선을 누르면 두 면이 합쳐져요</span>
      )}
      <div className="ml-auto flex items-center gap-1.5">
        <button type="button" disabled={!canBack} onClick={onBack} title="되돌리기 (Ctrl+Z)" className={`${btn} border border-neutral-200 text-neutral-700 hover:bg-neutral-100 disabled:opacity-40`}>
          되돌리기
        </button>
        <button type="button" onClick={onCancel} title="Esc" className={`${btn} border border-neutral-200 text-neutral-700 hover:bg-neutral-100`}>
          취소
        </button>
        <button type="button" onClick={onApply} title="Enter" className={`${btn} bg-neutral-900 text-white hover:bg-neutral-700`}>
          적용 · {count}조각
        </button>
      </div>
    </div>
  );
}
