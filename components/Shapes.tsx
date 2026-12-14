// ◇ 도형 (slices S43 · decisions D74 · D160): 선 · 네모 · 동그라미 · 마름모 · 사다리꼴 · 평행사변형 · 다각형 · 별
import { isLine } from "@/lib/boardGeo";
import type { ShapeItem, ShapeKind, ShapeStyle } from "@/lib/types";
import { splitAlpha, withAlpha } from "@/lib/color";
import { sidesOf, shapePath } from "@/lib/shapePath";
import { SHAPE_NAMES } from "@/lib/shapeNames";
import Icon from "./Icon";
import NoteColors from "./NoteColors";
import PaintBar from "./PaintBar";
import { SideNum } from "./Num";
import { INK_COLORS, dashOf } from "./Stickers";
import StrokeBar from "./StrokeBar";

/** 목록 차례: 선 | 기본 | 변의 수를 바꾸는 도형. [모양, 단축키] */
export const SHAPE_GROUPS: [ShapeKind, string][][] = [
  [["line", ""], ["arrow", "Shift+L"]],
  [["rect", "R"], ["ellipse", "O"], ["diamond", ""], ["trapezoid", ""], ["parallelogram", ""]],
  [["polygon", ""], ["star", ""]],
];

/** 모양 그림 (목록 · 도구 막대 · 모양 바꾸기). 다각형은 목록에서 삼각형으로 보여요 */
export function ShapeIcon({ kind, className = "h-5 w-5" }: { kind: ShapeKind; className?: string }) {
  const flat = kind === "trapezoid" || kind === "parallelogram";
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {kind === "line" ? (
        <path d="M5 19L19 5" />
      ) : kind === "arrow" ? (
        <path d="M5 19L19 5M11 5h8v8" />
      ) : (
        <path d={shapePath({ kind, radius: kind === "rect" ? 1.5 : 0 }, 18, flat ? 13 : 17)} transform={`translate(3 ${flat ? 5.5 : 3.5})`} />
      )}
    </svg>
  );
}
export const DEFAULT_SHAPE: ShapeStyle = { kind: "rect", color: INK_COLORS[1][0], size: 6 };

/** 보이는 면 색 (없으면 null). 예전에 [채우기]한 도형은 선 색을 연하게 */
const fillOf = (s: ShapeStyle) => (isLine(s.kind) ? null : (s.fillColor ?? (s.fill ? withAlpha(splitAlpha(s.color).hex, 18) : null)));

/** 도형 그림. 칸 크기 그대로 그려서 늘려도 선 굵기가 안 변해요. hit = 눌리는 넓은 투명 테두리 */
export function ShapeArt({ kind, color: full, size, dash, fill, fillColor, noLine, w, h, hit, radius, sides, ratio, lean, corners }: ShapeStyle & { w: number; h: number; hit?: boolean; radius?: number }) {
  const { hex: color, alpha } = splitAlpha(full); // 선의 불투명도 (화살촉과 겹친 자리가 진해지지 않게 묶어서, D82)
  const area = fillOf({ kind, color: full, size, fill, fillColor });
  const line = { fill: "none", stroke: color, strokeWidth: size, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const tip = 12 + size * 2; // 화살촉 길이
  const inset = size / 2;
  const body = (p: React.SVGProps<SVGElement>) => {
    const a = p as Record<string, unknown>;
    if (kind === "rect" && !corners) return <rect x={inset} y={inset} width={Math.max(w - size, 1)} height={Math.max(h - size, 1)} rx={radius ?? 6} {...a} />;
    if (kind === "ellipse") return <ellipse cx={w / 2} cy={h / 2} rx={Math.max(w - size, 1) / 2} ry={Math.max(h - size, 1) / 2} {...a} />;
    if (!isLine(kind)) return <path d={shapePath({ kind, radius, sides, ratio, lean, corners }, w, h, inset)} {...a} />;
    const y = h / 2;
    const end = w - inset;
    // 화살촉은 파선이어도 끊지 않아요
    return (
      <>
        <path d={`M${inset} ${y}H${end}`} {...a} />
        {kind === "arrow" && <path d={`M${end - tip} ${y - tip * 0.6}L${end} ${y}L${end - tip} ${y + tip * 0.6}`} {...a} strokeDasharray={undefined} />}
      </>
    );
  };
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="block h-full w-full overflow-visible" aria-hidden>
      {area && body({ fill: area })}
      {!noLine && <g opacity={alpha / 100}>{body({ ...line, strokeDasharray: dashOf(dash, size) })}</g>}
      {hit &&
        body({
          fill: area ? "transparent" : "none",
          stroke: "transparent",
          strokeWidth: Math.max(size, 24),
          style: { pointerEvents: area ? "all" : "stroke", cursor: "grab" },
        })}
    </svg>
  );
}

/** 도형 고르기 · 고른 도형 바꾸기 (도구 막대와 위 막대가 같이 써요) */
export function ShapeBar({ value, onChange, tabIndex, drawn, onDelete }: { value: ShapeStyle; onChange: (patch: Partial<ShapeItem>) => void; tabIndex?: number; drawn?: boolean; onDelete?: () => void }) {
  const line = isLine(value.kind);
  // 이미 그린 도형은 같은 무리 안에서만 모양을 바꿔요 (면이 있는 도형끼리 · 선 ↔ 화살표). 그리기 전에는 도구 막대 목록에서 골라요 (D160)
  const kinds = drawn ? SHAPE_GROUPS.flat().map(([k]) => k).filter((k) => isLine(k) === line) : [];
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start" role="toolbar" aria-label="도형 막대">
      {kinds.length > 0 && <div className="flex items-center rounded-lg bg-neutral-100 p-0.5" role="group" aria-label="모양">
        {kinds.map((k) => (
          <button
            key={k}
            type="button"
            tabIndex={tabIndex}
            aria-label={SHAPE_NAMES[k]}
            title={SHAPE_NAMES[k]}
            aria-pressed={value.kind === k}
            onClick={() => onChange({ kind: k })}
            className={`flex h-7 w-8 items-center justify-center rounded-md ${value.kind === k ? "bg-white shadow-sm" : ""}`}
          >
            <ShapeIcon kind={k} className="h-4 w-4" />
          </button>
        ))}
      </div>}
      {!drawn && (value.kind === "polygon" || value.kind === "star") && (
        <SideNum kind={value.kind} value={sidesOf(value)} tabIndex={tabIndex} onSet={(sides) => onChange({ sides })} />
      )}
      <StrokeBar size={value.size} dash={value.dash} tabIndex={tabIndex} onChange={onChange} />
      {onDelete && (
        <button type="button" onClick={onDelete} aria-label="도형 지우기" title="지우기 (Delete)" className="flex h-7 w-7 items-center justify-center rounded-md text-sm hover:bg-neutral-100">
          <Icon name="trash" />
        </button>
      )}
      {line ? (
        <div className="flex flex-wrap items-center justify-center gap-1" role="group" aria-label="도형 색">
          <NoteColors ink size="h-6 w-6" base={INK_COLORS} value={value.color} what={(n) => `도형 색 ${n}`} tabIndex={tabIndex} onPick={(color) => onChange({ color })} />
        </div>
      ) : (
        <PaintBar value={value} fillColor={fillOf(value)} base={INK_COLORS} tabIndex={tabIndex} onChange={onChange} />
      )}
    </div>
  );
}
