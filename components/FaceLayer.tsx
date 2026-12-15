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

/** of[면] = 묶음 (합친 것 가운데 가장 큰 면의 번호) · fill[묶음] = 면 색 · line[묶음] = 선 색 (없으면 null) · late = 선을 칠한 차례 */
export interface FaceStep {
  of: number[];
  fill: (string | null)[];
  line: (string | null)[];
  late: number[];
}
export const firstStep = (plan: Plan): FaceStep => ({ of: plan.faces.map((_, i) => i), fill: plan.faces.map((f) => f.fill), line: plan.faces.map((f) => (f.owner.noLine ? null : f.owner.color)), late: [] });
/** 두 묶음을 하나로. 큰 쪽의 색을 따라가요 */
export function joinFaces(plan: Plan, step: FaceStep, a: number, b: number): FaceStep {
  const size = (g: number) => plan.faces.reduce((s, f, i) => s + (step.of[i] === g ? f.area : 0), 0);
  const [keep, gone] = size(a) >= size(b) ? [a, b] : [b, a];
  return { ...step, of: step.of.map((g) => (g === gone ? keep : g)) };
}

/** null = 선 지우기. color가 null이면 [색 없음] */
export type Brush = { part: "fill" | "line"; color: string | null } | null;
/** 면 또는 선 칠하기. 그대로면 null */
export function paintFace(step: FaceStep, g: number, { part, color }: NonNullable<Brush>): FaceStep | null {
  if (step[part][g] === color) return null;
  const next = { ...step, [part]: step[part].map((c, i) => (i === g ? color : c)) };
  // 이웃과 같이 쓰는 선에도 방금 고른 색이 보이게 맨 앞으로. 선을 없앤 면은 이웃의 선을 가리지 않아요
  return part === "line" ? { ...next, late: color ? [...step.late.filter((i) => i !== g), g] : step.late.filter((i) => i !== g) } : next;
}
/** 뒤에서 앞으로: 원래 앞뒤 → 선을 칠한 차례 */
export function stackOf(plan: Plan, step: FaceStep): { g: number; z: number }[] {
  const top = Math.max(...plan.faces.map((f) => f.owner.z));
  return [...new Set(step.of)].map((g) => ({ g, z: step.late.includes(g) ? top : plan.faces[g].owner.z })).sort((a, b) => a.z - b.z || step.late.indexOf(a.g) - step.late.indexOf(b.g));
}

export function FaceLayer({ plan, step, brush, scale, still, toBoard, onJoin, onPaint }: { plan: Plan; step: FaceStep; brush: Brush; scale: number; still: boolean; toBoard: ToBoard; onJoin: (a: number, b: number) => void; onPaint: (g: number) => void }) {
  const teams = useMemo(() => stackOf(plan, step).map(({ g }) => ({ g, rings: outlineOf(plan, step.of, g) })), [plan, step]);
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
          const color = step.line[g];
          const line = color ? splitAlpha(color) : null;
          const hue = brush?.color ?? null;
          const d = rings.map((r) => path(r, "Z")).join("");
          const on = face === g && !wall;
          return (
            <g key={g} data-face={g}>
              <path d={d} fillRule="evenodd" fill={step.fill[g] ?? "#ffffff"} />
              {on && <path d={d} fillRule="evenodd" fill={brush?.part === "fill" && hue ? hue : "#0ea5e9"} fillOpacity={brush?.part === "fill" && hue ? 0.45 : 0.12} />}
              {line && <path d={d} stroke={line.hex} strokeOpacity={line.alpha / 100} strokeWidth={owner.size * scale} strokeDasharray={dashOf(owner.dash, owner.size * scale)} />}
            </g>
          );
        })}
        {walls.map((w) => (
          <g key={`${w.a}-${w.b}`} data-wall={`${w.a}-${w.b}`}>
            {/* 칠할 때는 진짜 선 색이 보이게 얇은 점만 */}
            {!brush && <path d={wallPath(w)} stroke="#ffffff" strokeWidth={5} />}
            <path d={wallPath(w)} stroke="#0ea5e9" strokeWidth={brush ? 1.5 : 2.5} strokeDasharray={brush ? "0.5 9" : "1 5"} />
          </g>
        ))}
        {brush?.part === "line" &&
          teams.filter((t) => t.g === face).map((t) => (
            <path key="edge" d={t.rings.map((r) => path(r, "Z")).join("")} stroke={brush.color ?? "#0ea5e9"} strokeOpacity={0.6} strokeWidth={4} strokeDasharray={brush.color ? undefined : "4 7"} />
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
  const [last, setLast] = useState<Record<"fill" | "line", string | null>>({ fill: INK_COLORS[1][0], line: INK_COLORS[0][0] }); // 마지막에 쓴 색
  const PARTS = [["fill", "면 칠하기"], ["line", "선 칠하기"]] as const;
  const btn = "h-8 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium";
  const seg = (on: boolean) => `h-7 whitespace-nowrap rounded-md px-2.5 text-xs font-medium ${on ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500"}`;
  const pick = (color: string | null) => {
    if (!brush) return;
    setLast({ ...last, [brush.part]: color });
    onBrush({ ...brush, color });
  };
  return (
    <div data-face-bar role="toolbar" aria-label="면 나누기 막대" className="flex min-w-0 basis-full flex-wrap items-center gap-1.5">
      <div className="flex items-center rounded-lg bg-neutral-100 p-0.5" role="group" aria-label="면 나누기에서 할 일">
        <button type="button" aria-pressed={!brush} onClick={() => onBrush(null)} className={seg(!brush)}>
          선 지우기
        </button>
        {PARTS.map(([part, name]) => (
          <button key={part} type="button" aria-pressed={brush?.part === part} onClick={() => onBrush({ part, color: last[part] })} className={seg(brush?.part === part)}>
            {name}
          </button>
        ))}
      </div>
      {brush ? (
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label={brush.part === "line" ? "선 색" : "면 색"}>
          <NoteColors key={brush.part} ink size="h-6 w-6" base={INK_COLORS} value={brush.color} what={(n) => `${brush.part === "line" ? "선" : "면"} 색 ${n}`} onNone={() => pick(null)} onPick={pick} />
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
