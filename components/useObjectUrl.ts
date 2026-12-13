"use client";

import { useEffect, useState } from "react";
import { liveBlob } from "@/lib/store";
import { loadPhoto } from "./progress";

/** 저장된 그림(Blob) → <img>에 넣을 주소. 사파리에서 그림이 사라지지 않게 먼저 꺼내 둬요 (D112) */
export function useObjectUrl(blob: Blob | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    let gone = false;
    let u = "";
    const done = loadPhoto(); // ⏳ 몇 % (D119)
    void liveBlob(blob).finally(() => done()).then((b) => {
      if (gone) return;
      u = URL.createObjectURL(b);
      setUrl(u);
    });
    return () => {
      gone = true;
      done(true);
      if (u) setTimeout(() => URL.revokeObjectURL(u), 3000); // 새 그림으로 바뀔 때까지는 남겨 둬요
    };
  }, [blob]);
  return blob ? url : null;
}
