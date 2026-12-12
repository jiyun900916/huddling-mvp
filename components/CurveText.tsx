"use client";

// 〰️ 선을 따라 휘는 글자 (slices S48 · decisions D78): 위로 볼록 · 아래로 볼록 · 물결 · 동그라미 · 직접 그은 선
import { useId, useLayoutEffect, useRef, useState } from "react";
import { curveLine } from "@/lib/boardGeo";
import { fontOf, nearestWeight } from "@/lib/fonts";
import { plainText } from "@/lib/noteText";
import type { CurveKind, TextItem } from "@/lib/types";

/** [모양, 이름, 작은 그림] */
export const CURVES: [CurveKind, string, string][] = [
  ["arch", "위로 볼록", "M3 15C7 5 17 5 21 15"],
  ["dip", "아래로 볼록", "M3 9C7 19 17 19 21 9"],
  ["wave", "물결", "M3 12c3-7 6-7 9 0s6 7 9 0"],
  ["circle", "동그라미", "M12 4a8 8 0 1 1-.01 0"],
];

export default function CurveText({ item, text, scale }: { item: TextItem; text: string; scale: number }) {
  const id = useId().replace(/:/g, "");
  const pathRef = useRef<SVGPathElement>(null);
  const ruler = useRef<SVGTextElement>(null);
  const [fit, setFit] = useState(1); // 글이 선보다 길면 잘리지 않게 글자를 줄여요
  const words = plainText(text).replace(/\s*\n\s*/g, " ").trim();
  const shown = words || "글을 써요";
  const d = item.curve ? curveLine(item.curve, item.w, item.h, item.size) : "";
  const font = { fontFamily: fontOf(item.font).family, fontWeight: nearestWeight(item.font, item.weight) };

  useLayoutEffect(() => {
    const measure = () => {
      const line = pathRef.current?.getTotalLength() ?? 0;
      const len = ruler.current?.getComputedTextLength() ?? 0;
      setFit(line && len > line * 0.98 ? (line * 0.98) / len : 1);
    };
    measure();
    document.fonts?.addEventListener("loadingdone", measure); // 글꼴이 늦게 오면 다시 재요
    return () => document.fonts?.removeEventListener("loadingdone", measure);
  }, [d, shown, item.size, item.font, item.weight]);

  const middle = item.curve?.kind === "circle" || item.align === "center";
  const right = !middle && item.align === "right";
  return (
    <svg viewBox={`0 0 ${item.w} ${item.h}`} width={item.w * scale} height={item.h * scale} className="block overflow-visible" aria-hidden>
      <path ref={pathRef} id={id} d={d} fill="none" />
      <text ref={ruler} fontSize={item.size} style={{ ...font, visibility: "hidden" }}>
        {shown}
      </text>
      <text fontSize={item.size * fit} fill={item.color} opacity={words ? 1 : 0.3} style={{ ...font, textDecoration: item.strike ? "line-through" : undefined }}>
        <textPath href={`#${id}`} startOffset={middle ? "50%" : right ? "100%" : "0%"} textAnchor={middle ? "middle" : right ? "end" : "start"}>
          {shown}
        </textPath>
      </text>
    </svg>
  );
}
