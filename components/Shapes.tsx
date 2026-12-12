// ◇ 도형 (slices S43 · decisions D74): 네모 · 동그라미 · 선 · 화살표
import { isLine } from "@/lib/boardGeo";
import type { ShapeItem, ShapeKind, ShapeStyle } from "@/lib/types";
import NoteColors from "./NoteColors";
import { INK_COLORS } from "./Stickers";

export const SHAPES: [ShapeKind, string][] = [
  ["rect", "네모"],
  ["ellipse", "동그라미"],
  ["line", "선"],
  ["arrow", "화살표"],
];
const SIZES: [number, string][] = [
  [3, "가늘게"],
  [6, "보통"],
  [10, "굵게"],
];
export const DEFAULT_SHAPE: ShapeStyle = { kind: "rect", color: INK_COLORS[1][0], size: 6 };

/** 도형 그림. 칸 크기 그대로 그려서 늘려도 선 굵기가 안 변해요. hit = 눌리는 넓은 투명 테두리 */
export function ShapeArt({ kind, color, size, fill, w, h, hit }: ShapeStyle & { w: number; h: number; hit?: boolean }) {
  const line = { fill: "none", stroke: color, strokeWidth: size, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const tip = 12 + size * 2; // 화살촉 길이
  const inset = size / 2;
  const body = (p: React.SVGProps<SVGElement>) => {
    const a = p as Record<string, unknown>;
    if (kind === "rect") return <rect x={inset} y={inset} width={Math.max(w - size, 1)} height={Math.max(h - size, 1)} rx={6} {...a} />;
    if (kind === "ellipse") return <ellipse cx={w / 2} cy={h / 2} rx={Math.max(w - size, 1) / 2} ry={Math.max(h - size, 1) / 2} {...a} />;
    const y = h / 2;
    const end = w - inset;
    return <path d={`M${inset} ${y}H${end}${kind === "arrow" ? `M${end - tip} ${y - tip * 0.6}L${end} ${y}L${end - tip} ${y + tip * 0.6}` : ""}`} {...a} />;
  };
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="block h-full w-full overflow-visible" aria-hidden>
      {fill && !isLine(kind) && body({ fill: color, fillOpacity: 0.18 })}
      {body(line)}
      {hit &&
        body({
          fill: fill && !isLine(kind) ? "transparent" : "none",
          stroke: "transparent",
          strokeWidth: Math.max(size, 24),
          style: { pointerEvents: fill && !isLine(kind) ? "all" : "stroke", cursor: "grab" },
        })}
    </svg>
  );
}

/** 도형 고르기 · 고른 도형 바꾸기 (도구 막대와 위 막대가 같이 써요) */
export function ShapeBar({ value, onChange, tabIndex, onDelete }: { value: ShapeStyle; onChange: (patch: Partial<ShapeItem>) => void; tabIndex?: number; onDelete?: () => void }) {
  const line = isLine(value.kind);
  // 이미 그린 도형은 같은 무리 안에서만 모양을 바꿔요 (네모 ↔ 동그라미 · 선 ↔ 화살표)
  const kinds = onDelete ? SHAPES.filter(([k]) => isLine(k) === line) : SHAPES;
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start" role="toolbar" aria-label="도형 막대">
      <div className="flex items-center rounded-lg bg-neutral-100 p-0.5" role="group" aria-label="모양">
        {kinds.map(([k, label]) => (
          <button
            key={k}
            type="button"
            tabIndex={tabIndex}
            aria-label={label}
            title={label}
            aria-pressed={value.kind === k}
            onClick={() => onChange({ kind: k })}
            className={`flex h-7 w-9 items-center justify-center rounded-md px-1.5 ${value.kind === k ? "bg-white shadow-sm" : ""}`}
          >
            <svg viewBox="0 0 24 18" className="h-4 w-6" fill="none" stroke="#262626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              {k === "rect" && <rect x="3" y="3" width="18" height="12" rx="1.5" />}
              {k === "ellipse" && <ellipse cx="12" cy="9" rx="9" ry="6.5" />}
              {k === "line" && <path d="M4 14L20 4" />}
              {k === "arrow" && <path d="M4 14L20 4M12.5 4H20v7" />}
            </svg>
          </button>
        ))}
      </div>
      <div className="flex items-center" role="group" aria-label="굵기">
        {SIZES.map(([n, label]) => (
          <button
            key={n}
            type="button"
            tabIndex={tabIndex}
            aria-label={`굵기 ${label}`}
            title={label}
            aria-pressed={value.size === n}
            onClick={() => onChange({ size: n })}
            className={`flex h-7 w-7 items-center justify-center rounded-md ${value.size === n ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"}`}
          >
            <span className="w-4 rounded-full bg-current" style={{ height: 1 + n / 2 }} aria-hidden />
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1" role="group" aria-label="도형 색">
        <NoteColors ink size="h-6 w-6" base={INK_COLORS} value={value.color} what={(n) => `도형 색 ${n}`} tabIndex={tabIndex} onPick={(color) => onChange({ color })} />
      </div>
      {!line && (
        <button
          type="button"
          tabIndex={tabIndex}
          aria-pressed={!!value.fill}
          onClick={() => onChange({ fill: value.fill ? undefined : true })}
          className={`h-7 whitespace-nowrap rounded-lg border px-2 text-xs ${value.fill ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-200 text-neutral-700 hover:bg-neutral-100"}`}
        >
          채우기
        </button>
      )}
      {onDelete && (
        <button type="button" onClick={onDelete} aria-label="도형 지우기" title="지우기 (Delete)" className="flex h-7 w-7 items-center justify-center rounded-md text-sm hover:bg-neutral-100">
          🗑️
        </button>
      )}
    </div>
  );
}
