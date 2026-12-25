"use client";

// ✂️ 자르기 화면 (2026-12-25): 원본 전체를 어둡게, 크롭 상자 안만 밝게
// - 상자의 모서리 4 · 변 4를 끌면 보이는 범위가 바뀌어요 (사진은 제자리, Shift = 비율 그대로)
// - 상자 안을 끌면 사진이 움직여요 (상자는 제자리)
// - 화살표: 사진 옮기기 1칸 (Shift 10칸) · Enter 완료 · Esc 취소
import { useRef } from "react";
import { dragEdge, dragImage, type Rect } from "@/lib/crop";
import { useObjectUrl } from "./useObjectUrl";
import type { Pick } from "@/lib/types";

const EDGES: [number, number][] = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];
const CURSOR: Record<string, string> = { "-1,-1": "nwse-resize", "1,1": "nwse-resize", "1,-1": "nesw-resize", "-1,1": "nesw-resize", "0,-1": "ns-resize", "0,1": "ns-resize", "-1,0": "ew-resize", "1,0": "ew-resize" };

export default function CropLayer({
  pick,
  scale,
  img,
  box,
  onChange,
  onDone,
}: {
  pick: Pick;
  scale: number;
  img: Rect;
  box: Rect;
  onChange: (img: Rect, box: Rect) => void;
  onDone: (save: boolean) => void;
}) {
  const url = useObjectUrl(pick.image ?? pick.thumb);
  const drag = useRef<{ x: number; y: number; img: Rect; box: Rect; edge?: [number, number] } | null>(null);
  const px = (r: Rect) => ({ left: r.x * scale, top: r.y * scale, width: r.w * scale, height: r.h * scale });
  const start = (e: React.PointerEvent, edge?: [number, number]) => {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, img, box, edge };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.x) / scale;
    const dy = (e.clientY - d.y) / scale;
    if (d.edge) onChange(d.img, dragEdge(d.box, d.img, d.edge, dx, dy, e.shiftKey ? d.box.w / d.box.h : undefined));
    else onChange(dragImage(d.img, d.box, dx, dy), d.box);
  };
  const end = () => (drag.current = null);
  // 상자 안 사진: 원본과 같은 자리에 두고 상자 밖은 잘라요
  const inner = { left: (img.x - box.x) * scale, top: (img.y - box.y) * scale, width: img.w * scale, height: img.h * scale };
  return (
    <>
      {/* 바깥을 누르면 완료 (자르기 중엔 다른 것을 고르지 않아요) */}
      <div className="absolute inset-0" style={{ zIndex: 100000 }} onPointerDown={(e) => (e.stopPropagation(), onDone(true))} aria-hidden />
      <div
        className="absolute"
        style={{ ...px(img), zIndex: 100001 }}
        onPointerDown={(e) => e.stopPropagation()}
        aria-hidden
      >
        {url && (
          // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob
          <img src={url} alt="" draggable={false} className="pointer-events-none h-full w-full select-none" />
        )}
        <span className="absolute inset-0 bg-black/55" />
      </div>
      <div
        role="application"
        aria-label="자르기: 모서리를 끌어 범위를, 안을 끌어 위치를 바꿔요. 화살표로 사진 옮기기, Enter 완료, Esc 취소"
        tabIndex={0}
        autoFocus
        className="absolute cursor-move touch-none outline-none ring-2 ring-white"
        style={{ ...px(box), zIndex: 100002 }}
        onPointerDown={(e) => start(e)}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter") return (e.preventDefault(), onDone(true));
          if (e.key === "Escape") return (e.preventDefault(), onDone(false));
          const k = e.shiftKey ? 10 : 1;
          const d = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[e.key];
          if (!d) return;
          e.preventDefault();
          onChange(dragImage(img, box, d[0], d[1]), box);
        }}
      >
        <span className="pointer-events-none absolute inset-0 overflow-hidden">
          {url && (
            // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob
            <img src={url} alt="" draggable={false} className="absolute max-w-none select-none" style={inner} />
          )}
          {/* 3등분 안내선 */}
          <span className="absolute inset-y-0 left-1/3 w-px bg-white/50" />
          <span className="absolute inset-y-0 left-2/3 w-px bg-white/50" />
          <span className="absolute inset-x-0 top-1/3 h-px bg-white/50" />
          <span className="absolute inset-x-0 top-2/3 h-px bg-white/50" />
        </span>
        {EDGES.map((edge) => {
          const corner = edge[0] && edge[1];
          return (
            <span
              key={edge.join()}
              aria-hidden
              onPointerDown={(e) => start(e, edge)}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
              className="absolute flex touch-none items-center justify-center after:absolute after:-inset-3"
              style={{
                left: `${(edge[0] + 1) * 50}%`,
                top: `${(edge[1] + 1) * 50}%`,
                transform: "translate(-50%, -50%)",
                cursor: CURSOR[edge.join()],
                width: corner ? 16 : edge[0] ? 6 : 24,
                height: corner ? 16 : edge[1] ? 6 : 24,
              }}
            >
              <span className={`block h-full w-full bg-white shadow ring-1 ring-black/30 ${corner ? "rounded-sm" : "rounded-full"}`} />
            </span>
          );
        })}
      </div>
    </>
  );
}
