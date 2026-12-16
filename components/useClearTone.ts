"use client";
// 투명한 그림 뒤에 깔 바탕 (흰 로고는 어두운 바탕, 검은 로고는 흰 바탕) — 저장된 원본은 투명한 채로예요
import { useEffect, useState } from "react";
import { clearTone, DARK_BACK, type ClearTone } from "@/lib/image";

export function backFor(tone: ClearTone | null | undefined): string | undefined {
  return tone === "light" ? DARK_BACK : tone === "dark" ? "#fff" : undefined;
}

export function useClearTone(blob: Blob | null | undefined): ClearTone | null {
  const [got, setGot] = useState<{ blob: Blob; tone: ClearTone | null } | null>(null);
  useEffect(() => {
    if (!blob) return;
    let alive = true;
    void clearTone(blob).then((tone) => alive && setGot({ blob, tone }));
    return () => {
      alive = false;
    };
  }, [blob]);
  return got && got.blob === blob ? got.tone : null;
}
