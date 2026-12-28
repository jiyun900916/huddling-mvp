// 📊 이용 기록 설정 (D333): 허용 = 홈 · 소개 화면 기록(Clarity)까지, 안 함 = 방문 · 버튼 횟수도 안 세요. 안 골랐으면 숫자만 세요.
// 소개 페이지(public/about/script.js)도 같은 이름을 써요.

import { STEPS_KEY } from "./steps";

export const RECORD_KEY = "repick:record";
export const RECORD_EVENT = "repick:record";
export type RecordChoice = "yes" | "no" | null;

/** Clarity 프로젝트 번호. 비어 있으면 화면 기록도, 묻는 칸도 없어요 */
export const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID ?? "";

const SITE_HOST = "huddling-mvp-jet.vercel.app";

export function recordChoice(): RecordChoice {
  try {
    const v = localStorage.getItem(RECORD_KEY);
    return v === "yes" || v === "no" ? v : null;
  } catch {
    return null;
  }
}

export function setRecordChoice(v: "yes" | "no") {
  try {
    localStorage.setItem(RECORD_KEY, v);
    if (v === "no") localStorage.removeItem(STEPS_KEY); // 끄면 적어 둔 단계도 지워요 (D358)
  } catch {}
  window.dispatchEvent(new Event(RECORD_EVENT));
}

export function onRecordChange(f: () => void) {
  window.addEventListener(RECORD_EVENT, f);
  window.addEventListener("storage", f);
  return () => {
    window.removeEventListener(RECORD_EVENT, f);
    window.removeEventListener("storage", f);
  };
}

/** 숫자를 세는 곳: 실제 사이트만. 개발 화면 · 미리보기 배포 · 자동 검사는 빼요 */
export const counting = () => window.location.hostname === SITE_HOST && !navigator.webdriver && recordChoice() !== "no";
