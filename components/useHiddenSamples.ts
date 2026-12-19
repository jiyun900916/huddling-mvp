"use client";

// 🎁 홈에서 숨긴 예시 (D235): 제목 줄 · 예시 줄 · 맨 아래 예시 칸이 같은 값을 봐요
import { useCallback, useEffect, useState } from "react";
import { getHiddenSamples, setHiddenSamples, type HiddenSamples } from "@/lib/store";

const EVENT = "repick:hidden-samples";

export function useHiddenSamples() {
  const [hidden, setHidden] = useState<HiddenSamples>({ ids: [], band: false });
  useEffect(() => {
    const load = () => void getHiddenSamples().then(setHidden).catch(() => {});
    load();
    window.addEventListener(EVENT, load);
    return () => window.removeEventListener(EVENT, load);
  }, []);
  const change = useCallback(async (h: HiddenSamples) => {
    setHidden(h);
    await setHiddenSamples(h);
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [hidden, change] as const;
}
