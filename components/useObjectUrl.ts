"use client";

import { useEffect, useState } from "react";
import { blobKey, liveBlob } from "@/lib/store";
import { loadPhoto } from "./progress";

/** 저장된 그림(Blob) → <img>에 넣을 주소. 사파리에서 그림이 사라지지 않게 먼저 꺼내 둬요 (D112) */
/** count = false: 로딩 %에 세지 않아요 — 이미 작은 그림이 보이는 뒤에 선명하게 바꾸는 것 (불러오기가 아니라 화질 올리기, D280) */
export function useObjectUrl(blob: Blob | null | undefined, count = true) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    let gone = false;
    let u = "";
    // ⏳ 몇 % (D119 · D280): 한 장을 '꺼내기' · '풀기(디코딩)' 두 칸으로 나눠 세요 — 숫자가 더 촘촘하게 움직여요
    const key = blobKey(blob);
    const skip = (no?: boolean) => void no;
    const got = count ? loadPhoto(key && `${key} 꺼내기`) : skip;
    const painted = count ? loadPhoto(key && `${key} 풀기`) : skip;
    void liveBlob(blob)
      .then(async (b) => {
        got();
        if (gone) return;
        u = URL.createObjectURL(b);
        const img = new Image();
        img.src = u;
        await img.decode().catch(() => {});
        if (!gone) setUrl(u);
      })
      .finally(() => {
        got();
        painted();
      });
    return () => {
      gone = true;
      got(true);
      painted(true);
      if (u) setTimeout(() => URL.revokeObjectURL(u), 3000); // 새 그림으로 바뀔 때까지는 남겨 둬요
    };
  }, [blob, count]);
  return blob ? url : null;
}
