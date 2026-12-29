// ◇ 도형 (slices S43 · decisions D74 · D160): 선 · 네모 · 동그라미 · 마름모 · 사다리꼴 · 평행사변형 · 다각형 · 별
import type { Pick } from "@/lib/types";
import { channelTable, cropBox, isPlain, saturateOf } from "@/lib/adjust";
import { NOISE_MATRIX, noiseFreq, shadowRgba, type Effects, type Shadow } from "@/lib/effects";
import { useId } from "react";
import { GradientArea, GradientDef } from "./GradientFill";
import { isLine } from "@/lib/boardGeo";
import type { ShapeItem, ShapeKind, ShapeStyle } from "@/lib/types";
import { splitAlpha } from "@/lib/color";
import { fillOf } from "@/lib/shapeFill";
import { isOpen, sidesOf, shapePath } from "@/lib/shapePath";
import { SHAPE_NAMES } from "@/lib/shapeNames";
import Icon from "./Icon";
import NoteColors from "./NoteColors";
import PaintBar from "./PaintBar";
import { SideNum } from "./Num";
import { INK_COLORS, dashOf } from "./Stickers";
import StrokeBar from "./StrokeBar";
import { GROUP_TITLE, ICON_BTN, SEG, SEG_OFF, SEG_ON } from "./ui";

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

/** ✨ 도형 그림자 필터 (lib/effects.ts) — 모양 그대로 · 퍼짐(spread)까지. -d = 바깥쪽 · -i = 안쪽 */
function ShadowDefs({ id, fx }: { id: string; fx: Effects }) {
  const grow = (s: Shadow, inner: boolean) => {
    if (!s.spread) return null;
    const dilate = inner ? s.spread < 0 : s.spread > 0; // 안쪽은 퍼질수록 안으로 (모양을 줄여요)
    return <feMorphology in="SourceAlpha" operator={dilate ? "dilate" : "erode"} radius={Math.abs(s.spread)} result="a" />;
  };
  return (
    <>
      {fx.drop && (
        <filter id={`${id}-d`} x="-100%" y="-100%" width="300%" height="300%" colorInterpolationFilters="sRGB">
          {grow(fx.drop, false)}
          <feOffset in={fx.drop.spread ? "a" : "SourceAlpha"} dx={fx.drop.x} dy={fx.drop.y} result="o" />
          <feGaussianBlur in="o" stdDeviation={fx.drop.blur / 2} result="b" />
          <feFlood floodColor={shadowRgba(fx.drop)} />
          <feComposite in2="b" operator="in" result="s" />
          <feMerge><feMergeNode in="s" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      )}
      {fx.inner && (
        <filter id={`${id}-i`} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
          {grow(fx.inner, true)}
          <feOffset in={fx.inner.spread ? "a" : "SourceAlpha"} dx={fx.inner.x} dy={fx.inner.y} result="o" />
          <feGaussianBlur in="o" stdDeviation={fx.inner.blur / 2} result="b" />
          <feComposite in="SourceAlpha" in2="b" operator="out" result="hole" />
          <feFlood floodColor={shadowRgba(fx.inner)} />
          <feComposite in2="hole" operator="in" result="s" />
          <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="s" /></feMerge>
        </filter>
      )}
    </>
  );
}

/** 도형 그림. 칸 크기 그대로 그려서 늘려도 선 굵기가 안 변해요. hit = 눌리는 넓은 투명 테두리 */
export function ShapeArt({ kind, color: full, size, dash, fill, fillColor, noLine, w, h, hit, radius, sides, ratio, lean, corners, loops, gradient, fx, imageFill, imageUrl, imageRatio }: ShapeStyle & { w: number; h: number; hit?: boolean; radius?: number; fx?: Effects; imageUrl?: string | null; imageRatio?: number }) {
  const gid = `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { hex: color, alpha } = splitAlpha(full); // 선의 불투명도 (화살촉과 겹친 자리가 진해지지 않게 묶어서, D82)
  const area = fillOf({ kind, color: full, size, fill, fillColor, loops });
  const line = { fill: "none", stroke: color, strokeWidth: size, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const tip = 12 + size * 2; // 화살촉 길이
  const inset = size / 2;
  const body = (p: React.SVGProps<SVGElement>) => {
    const a = p as Record<string, unknown>;
    if (kind === "rect" && !corners) return <rect x={inset} y={inset} width={Math.max(w - size, 1)} height={Math.max(h - size, 1)} rx={radius ?? 6} {...a} />;
    if (kind === "ellipse") return <ellipse cx={w / 2} cy={h / 2} rx={Math.max(w - size, 1) / 2} ry={Math.max(h - size, 1) / 2} {...a} />;
    if (!isLine(kind)) return <path d={shapePath({ kind, radius, sides, ratio, lean, corners, loops }, w, h, inset)} fillRule="evenodd" {...a} />;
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
      {(fx?.drop || fx?.inner) && <defs><ShadowDefs id={gid} fx={fx} /></defs>}
      {fx?.texture && (
        <defs>
          {/* 텍스처: 굽이치는 무늬로 가장자리를 밀어 거칠게 */}
          <filter id={`${gid}-t`} x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency={0.25 / Math.max(1, fx.texture.size)} numOctaves="2" seed="7" />
            <feDisplacementMap in="SourceGraphic" scale={fx.texture.strength} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      )}
      <g filter={fx?.texture ? `url(#${gid}-t)` : undefined}>
      <g filter={fx?.drop ? `url(#${gid}-d)` : undefined}>
      <g filter={fx?.inner ? `url(#${gid}-i)` : undefined}>
      {area && imageFill && imageUrl && (
        <>
          <defs>
            <clipPath id={`${gid}-m`}>{body({})}</clipPath>
            {!isPlain(imageFill.adjust) && (
              <filter id={`${gid}-a`} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
                <feComponentTransfer>
                  <feFuncR type="table" tableValues={channelTable(imageFill.adjust!, 0)} />
                  <feFuncG type="table" tableValues={channelTable(imageFill.adjust!, 1)} />
                  <feFuncB type="table" tableValues={channelTable(imageFill.adjust!, 2)} />
                </feComponentTransfer>
                <feColorMatrix type="saturate" values={String(saturateOf(imageFill.adjust!))} />
              </filter>
            )}
            {imageFill.fit === "tile" && (() => {
              const tw = (w * (imageFill.tile ?? 25)) / 100;
              const th = tw / (imageRatio || 1);
              return (
                <pattern id={`${gid}-p`} patternUnits="userSpaceOnUse" width={tw} height={th}>
                  <image href={imageUrl} width={tw} height={th} preserveAspectRatio="none" />
                </pattern>
              );
            })()}
          </defs>
          <g clipPath={`url(#${gid}-m)`} filter={isPlain(imageFill.adjust) ? undefined : `url(#${gid}-a)`}>
            {imageFill.fit === "tile" ? (
              <rect width={w} height={h} fill={`url(#${gid}-p)`} />
            ) : imageFill.fit === "crop" ? (
              (() => {
                const b = cropBox(imageFill.crop, imageRatio ?? 1, w, h);
                return <image href={imageUrl} x={b.x} y={b.y} width={b.w} height={b.h} preserveAspectRatio="none" />;
              })()
            ) : (
              <image href={imageUrl} width={w} height={h} preserveAspectRatio={imageFill.fit === "fit" ? "xMidYMid meet" : "xMidYMid slice"} />
            )}
          </g>
        </>
      )}
      {area && !imageFill && gradient && (gradient.kind === "linear" || gradient.kind === "radial") && (
        <>
          <defs><GradientDef id={gid} g={gradient} w={w} h={h} /></defs>
          {body({ fill: `url(#${gid})` })}
        </>
      )}
      {area && !imageFill && gradient && (gradient.kind === "angular" || gradient.kind === "diamond") && (
        <>
          <defs><clipPath id={`${gid}-c`}>{body({})}</clipPath></defs>
          <g clipPath={`url(#${gid}-c)`}><GradientArea id={gid} g={gradient} w={w} h={h} /></g>
        </>
      )}
      {area && !gradient && !imageFill && body({ fill: area })}
      {area && imageFill && !imageUrl && body({ fill: "#E5E5E5" })}
      {fx?.glass && (
        <>
          {/* 유리: 흰빛 + 왼위에서 비치는 가장자리 빛 (뒤 흐림은 보드 칸이 해요) */}
          <defs>
            <clipPath id={`${gid}-gc`}>{body({})}</clipPath>
            <linearGradient id={`${gid}-gl`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff" stopOpacity={fx.glass.light / 100} />
              <stop offset="45%" stopColor="#fff" stopOpacity={fx.glass.light / 1000} />
              <stop offset="100%" stopColor="#fff" stopOpacity={fx.glass.light / 250} />
            </linearGradient>
          </defs>
          {body({ fill: `rgba(255,255,255,${fx.glass.tint / 100})` })}
          <g clipPath={`url(#${gid}-gc)`}>{body({ fill: "none", stroke: `url(#${gid}-gl)`, strokeWidth: 3 })}</g>
        </>
      )}
      {fx?.noise && (area || fx.glass) && (
        <>
          <defs>
            <clipPath id={`${gid}-nc`}>{body({})}</clipPath>
            <filter id={`${gid}-n`} x="0" y="0" width="1" height="1">
              <feTurbulence type="fractalNoise" baseFrequency={noiseFreq(fx.noise)} numOctaves="3" stitchTiles="stitch" />
              <feColorMatrix values={NOISE_MATRIX} />
            </filter>
          </defs>
          <g clipPath={`url(#${gid}-nc)`} opacity={fx.noise.amount / 100}>
            <rect width={w} height={h} filter={`url(#${gid}-n)`} style={{ mixBlendMode: "overlay" }} />
          </g>
        </>
      )}
      </g>
      {!noLine && <g opacity={alpha / 100}>{body({ ...line, strokeDasharray: dashOf(dash, size) })}</g>}
      </g>
      </g>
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
export function ShapeBar({ value, onChange, tabIndex, drawn, onDelete, photos, onLive, onUpload, stack }: { value: ShapeStyle; onChange: (patch: Partial<ShapeItem>) => void; tabIndex?: number; drawn?: boolean; onDelete?: () => void; photos?: Pick[]; onLive?: (patch: Partial<ShapeItem>) => void | false; onUpload?: (f: File) => void; stack?: boolean }) {
  const box = value as Partial<ShapeItem>;
  const line = isLine(value.kind);
  // 이미 그린 도형은 같은 무리 안에서만 모양을 바꿔요 (면이 있는 도형끼리 · 선 ↔ 화살표). 그리기 전에는 도구 막대 목록에서 골라요 (D160)
  const kinds = drawn && value.kind !== "free" ? SHAPE_GROUPS.flat().map(([k]) => k).filter((k) => isLine(k) === line) : [];
  const shapes = kinds.length > 0 && (
    <div className={`${SEG} ${stack ? "flex-wrap self-start" : ""}`} role="group" aria-label="모양">
      {kinds.map((k) => (
        <button
          key={k}
          type="button"
          tabIndex={tabIndex}
          aria-label={SHAPE_NAMES[k]}
          title={SHAPE_NAMES[k]}
          aria-pressed={value.kind === k}
          onClick={() => onChange({ kind: k })}
          className={`flex h-7 w-8 items-center justify-center rounded-md pointer-coarse:h-10 pointer-coarse:w-10 ${value.kind === k ? SEG_ON : SEG_OFF}`}
        >
          <ShapeIcon kind={k} className="h-4 w-4" />
        </button>
      ))}
    </div>
  );
  const sides = !drawn && (value.kind === "polygon" || value.kind === "star") && (
    <SideNum kind={value.kind} value={sidesOf(value)} tabIndex={tabIndex} onSet={(sides) => onChange({ sides })} />
  );
  const stroke = <StrokeBar wrap={stack} size={value.size} dash={value.dash} tabIndex={tabIndex} onChange={onChange} />;
  const del = onDelete && (
    <button type="button" onClick={onDelete} aria-label="도형 삭제" title="삭제 (Delete)" className={ICON_BTN}>
      <Icon name="trash" />
    </button>
  );
  const paint =
    line || isOpen(value) ? (
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="도형 색">
        <NoteColors ink size="h-6 w-6" base={INK_COLORS} value={value.color} what={(n) => `도형 색 ${n}`} tabIndex={tabIndex} onPick={(color) => onChange({ color })} />
      </div>
    ) : (
      <PaintBar grad photos={drawn ? photos : undefined} onLive={onLive} onUpload={onUpload} boxRatio={box.w && box.h ? box.w / box.h : 1} value={value} fillColor={fillOf(value)} base={INK_COLORS} tabIndex={tabIndex} onChange={onChange} />
    );
  // 🎛 꾸미기 패널 안: 위에서 아래로 묶음마다 제목 (2026-12-25)
  if (stack)
    return (
      <div className="flex flex-col gap-5" role="group" aria-label="도형 꾸미기">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-primary">도형</h3>
          {del}
        </div>
        {(shapes || sides) && (
          <section className="flex flex-col gap-2" aria-label="모양">
            <h4 className={GROUP_TITLE}>모양</h4>
            {shapes}
            {sides}
          </section>
        )}
        <section className="flex flex-col gap-2" aria-label="선 굵기">
          <h4 className={GROUP_TITLE}>선 굵기 · 모양</h4>
          <div className="flex flex-wrap items-center gap-2">{stroke}</div>
        </section>
        <section className="flex flex-col gap-2" aria-label="색">
          <h4 className={GROUP_TITLE}>색</h4>
          {paint}
        </section>
      </div>
    );
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start" role="toolbar" aria-label="도형 막대">
      {shapes}
      {sides}
      {stroke}
      {del}
      {paint}
    </div>
  );
}
