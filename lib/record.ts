// 📊 이용 기록 설정 (D333): 허용 = 홈 · 소개 화면 기록(Clarity)까지, 안 함 = 방문 · 버튼 횟수도 안 세요. 안 골랐으면 숫자만 세요.
// 소개 페이지(public/about/script.js)도 같은 이름을 써요.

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

/** null = 고르기 전으로 (숫자만 세요) */
export function setRecordChoice(v: RecordChoice) {
  try {
    if (v) localStorage.setItem(RECORD_KEY, v);
    else localStorage.removeItem(RECORD_KEY);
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

/** 🙋 만든 사람의 기기 표시 (/me에서 켜요). 버튼 횟수는 '만든 사람'으로 따로 세고, 방문자 수와 화면 기록에서는 빼요 */
export const ME_KEY = "repick:me";
export function isMaker(): boolean {
  try {
    return localStorage.getItem(ME_KEY) === "1";
  } catch {
    return false;
  }
}

/** 켜고 끈 결과를 돌려줘요. 저장이 막힌 브라우저면 false */
export function setMaker(on: boolean): boolean {
  try {
    if (on) localStorage.setItem(ME_KEY, "1");
    else localStorage.removeItem(ME_KEY);
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(RECORD_EVENT));
  return true;
}

/** 숫자를 세는 곳: 실제 사이트만. 개발 화면 · 미리보기 배포 · 자동 검사는 빼요 */
export const counting = () => window.location.hostname === SITE_HOST && !navigator.webdriver && recordChoice() !== "no";
