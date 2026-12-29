"use client";

// 🔎 찾기 결과의 작은 보드 그림 (D240 · 사용자: "그 영역만 캡처해서 보여 주고 누르면 그 보드로").
// 화면을 찍지 않고 보드에 저장된 칸 정보(자리 · 크기 · 사진 · 글)로 그려요 — 빠르고, 보드를 고치면 바로 바뀌어요.
// 펜 선 · 연결선 · 스타일 가이드처럼 복잡한 것은 빼거나 단순한 네모로 보여요 [가정: 알아보기엔 충분]

import { useObjectUrl } from "./useObjectUrl";
import { useCut } from "./useCut";
import { useMood } from "./useMood";
import type { PickCut } from "@/lib/cut";
import type { Mood } from "@/lib/mood";
import type { BoardItem, Pick } from "@/lib/types";

export type Box = { x: number; y: number; w: number; h: number };
const W = 128; // 그림 크기 (px)
const H = 96;

function PickFace({ pick, mood, cut }: { pick?: Pick; mood?: Mood; cut?: PickCut }) {
  const painted = useMood(pick?.thumb, mood);
  const clear = useCut(pick?.image ?? pick?.thumb, cut, mood);
  const src = useObjectUrl(clear ?? painted);
  // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob
  return src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <span className="block h-full w-full bg-gray-300" />;
}

export default function BoardPeek({ items, at, picks, paper }: { items: BoardItem[]; at: Box; picks: Map<string, Pick>; paper?: string }) {
  // 찾은 칸 둘레로 넉넉히 (가로:세로 = 4:3)
  const pad = Math.max(at.w, at.h, 240) * 0.9;
  let vw = at.w + pad * 2;
  let vh = at.h + pad * 2;
  if (vw / vh > W / H) vh = (vw * H) / W;
  else vw = (vh * W) / H;
  const vx = at.x + at.w / 2 - vw / 2;
  const vy = at.y + at.h / 2 - vh / 2;
  const k = W / vw;
  const near = items
    .filter((it) => !it.hidden && it.type !== "link" && it.type !== "ink" && it.x < vx + vw && it.x + it.w > vx && it.y < vy + vh && it.y + it.h > vy)
    .sort((a, b) => (a.type === "frame" ? -1 : 0) - (b.type === "frame" ? -1 : 0) || a.z - b.z)
    .slice(0, 40);
  return (
    <span aria-hidden className="relative block shrink-0 overflow-hidden rounded-lg border border-default" style={{ width: W, height: H, background: paper ?? "#FAFAFA" }}>
      {near.map((it) => {
        const st: React.CSSProperties = { left: (it.x - vx) * k, top: (it.y - vy) * k, width: Math.max(2, it.w * k), height: Math.max(2, it.h * k), transform: it.rotate ? `rotate(${it.rotate}deg)` : undefined, opacity: (it.opacity ?? 100) / 100 };
        if (it.type === "pick")
          return (
            <span key={it.id} className={`absolute overflow-hidden rounded-[2px] ${it.cut ? "" : "bg-white shadow-sm"}`} style={st}>
              <PickFace pick={picks.get(it.pickId)} mood={it.mood} cut={it.cut} />
            </span>
          );
        if (it.type === "text")
          return (
            <span key={it.id} className="absolute overflow-hidden rounded-[2px] p-px text-[5px] leading-[6px] text-primary" style={{ ...st, background: it.bg ?? "transparent" }}>
              {it.text.slice(0, 60)}
            </span>
          );
        if (it.type === "frame") return <span key={it.id} className="absolute rounded-[3px] border border-dashed border-control" style={st} />;
        if (it.type === "shape") return <span key={it.id} className="absolute rounded-[2px] border" style={{ ...st, borderColor: it.noLine ? "transparent" : it.color, background: it.fillColor ?? "transparent" }} />;
        if (it.type === "tape") return <span key={it.id} className="absolute" style={{ ...st, background: it.color, opacity: 0.7 }} />;
        return <span key={it.id} className="absolute rounded-[2px] bg-press" style={st} />;
      })}
      {/* 찾은 곳 */}
      <span className="absolute rounded-[3px] ring-2 ring-yellow-500" style={{ left: (at.x - vx) * k - 2, top: (at.y - vy) * k - 2, width: at.w * k + 4, height: at.h * k + 4 }} />
    </span>
  );
}
