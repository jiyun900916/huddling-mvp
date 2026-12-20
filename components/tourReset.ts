"use client";

// 🧭 따라 하기를 시작하면 화면의 거르기 · 검색 · 보기를 처음 상태로 (D239)
// 내 설정은 그대로 두고, 지금 열린 화면과 연습 동안 보이는 것만 바꿔요.
import { useEffect } from "react";

const EVENT = "repick:tour-reset";
let at = 0;
/** 연습하는 동안 숨겼어도 보여 줄 예시 */
export const tourShown = new Set<string>();

export function resetForTour(sampleIds: string[]) {
  at = Date.now();
  tourShown.clear();
  for (const id of sampleIds) if (id) tourShown.add(id);
  window.dispatchEvent(new Event(EVENT));
  window.dispatchEvent(new Event("repick:hidden-samples"));
}

export function endTourShow() {
  if (!tourShown.size) return;
  tourShown.clear();
  window.dispatchEvent(new Event("repick:hidden-samples"));
}

/** 방금 연습을 시작했나요 (불러온 설정이 늦게 와서 덮지 않게) */
export const tourJustStarted = () => Date.now() - at < 4000;

/** 연습이 시작되면 fn을 불러요. 막 시작했을 때 새로 열린 화면도 (화면이 바뀌는 사이) */
export function useTourReset(fn: () => void) {
  useEffect(() => {
    if (Date.now() - at < 4000) fn();
    window.addEventListener(EVENT, fn);
    return () => window.removeEventListener(EVENT, fn);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 한 번만 걸어요
  }, []);
}
