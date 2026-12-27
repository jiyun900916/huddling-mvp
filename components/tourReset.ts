"use client";

// 🧭 따라 하기를 시작하면 화면의 거르기 · 검색 · 보기를 처음 상태로 (D239)
// 내 설정은 그대로 두고, 지금 열린 화면과 연습 동안 보이는 것만 바꿔요.
import { useEffect } from "react";

const EVENT = "repick:tour-reset";
let at = 0;
/** 연습하는 동안 숨겼어도 보여 줄 예시 */
export const tourShown = new Set<string>();

/** 홈 프로젝트 목록이 있어야 하는 연습 중인지: 처음 온 사람의 홈에는 목록이 없어서 연습 동안만 예시 목록을 보여 줘요 (2026-12-27) */
let listOn = false;
export const tourListOn = () => listOn;
export function watchTourList(fn: () => void) {
  window.addEventListener("repick:hidden-samples", fn);
  return () => window.removeEventListener("repick:hidden-samples", fn);
}

export function resetForTour(sampleIds: string[], list = false) {
  listOn = list;
  at = Date.now();
  tourShown.clear();
  for (const id of sampleIds) if (id) tourShown.add(id);
  window.dispatchEvent(new Event(EVENT));
  window.dispatchEvent(new Event("repick:hidden-samples"));
}

export function endTourShow() {
  listOn = false;
  if (!tourShown.size) return;
  tourShown.clear();
  window.dispatchEvent(new Event("repick:hidden-samples"));
}

/** 따라 하기 하는 중인지 (1-6): 처음 온 사람의 기본 예시 3개는 연습이 끝난 뒤에 만들어요 */
let running = false;
let afterTour: (() => void) | null = null;
export function setTourRunning(on: boolean) {
  running = on;
  if (on || !afterTour) return;
  const fn = afterTour;
  afterTour = null;
  fn();
}
export const tourRunning = () => running;
/** 연습 중이면 끝난 뒤에, 아니면 바로 */
export function whenNoTour(fn: () => void) {
  // 첫 화면이 Remote보다 먼저 그려질 수 있어서, 주소의 ?tour= 도 봐요
  if (running || new URLSearchParams(window.location.search).has("tour")) afterTour = fn;
  else fn();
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
