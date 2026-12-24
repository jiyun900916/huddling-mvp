"use client";

// 썸네일 비율 (가로 ÷ 세로) — 드로어 화면(S6)과 🧱 줄 보기(S5)가 같이 써요
// 캡처는 저장할 때 크기를 알고, 링크 썸네일은 한 번 재서 기억해요

import { useEffect, useState } from "react";
import type { Pick } from "@/lib/types";
import { liveBlob } from "@/lib/store";
import { isDoc } from "./DocFile";
import { bitmapOf } from "@/lib/image";

export const DEFAULT_RATIO = 4 / 3; // 썸네일이 없거나 아직 모를 때

// 썸네일 비율 (가로 ÷ 세로). 캡처는 저장할 때 크기를 알고, 링크 썸네일은 한 번 재서 기억해요
const ratioCache = new Map<string, number>();
export function useRatios(picks: Pick[]) {
  const [, bump] = useState(0);
  useEffect(() => {
    let alive = true;
    for (const p of picks) {
      if (ratioCache.has(p.id) || !p.thumb || (p.width && p.height)) continue;
      liveBlob(p.thumb)
        .then((b) => bitmapOf(b))
        .then((b) => {
          ratioCache.set(p.id, b.width / b.height);
          b.close();
          if (alive) bump((n) => n + 1);
        })
        .catch(() => ratioCache.set(p.id, DEFAULT_RATIO));
    }
    return () => {
      alive = false;
    };
  }, [picks]);
  return (p: Pick) => {
    if (isDoc(p)) return 0.78; // 📄 서류 = 세로 종이 (D60)
    if (p.width && p.height) return p.width / Math.min(p.height, p.width * 1.5); // 긴 캡처는 썸네일처럼 위쪽만
    return ratioCache.get(p.id) ?? DEFAULT_RATIO;
  };
}

