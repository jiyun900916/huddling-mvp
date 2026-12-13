// ⏳ 불러오는 정도 (D119): 시간으로 꾸민 숫자가 아니라 정말 끝난 일만 세요
// 앱 준비 10% → 목록 읽기 30%까지 → 사진을 한 장 꺼낼 때마다 100%까지
import { useSyncExternalStore } from "react";

const SETTLE = 300; // 이만큼 새 일이 없으면 끝
const SLOW = 500; // 이보다 오래 걸릴 때만 아이콘 · %를 띄워요 (globals.css .loading-late와 같은 값)

let screens = 0; // 떠 있는 회색 칸 화면 수
let on = false;
let startedAt = 0;
const steps = [0, 0]; // [끝난 것, 전체]
const photos = [0, 0];
let best = 0; // 숫자가 거꾸로 가지 않게
let timer: ReturnType<typeof setTimeout> | undefined;
const subs = new Set<() => void>();

function tell() {
  if (on) {
    const now = screens ? 10 + (steps[1] ? (20 * steps[0]) / steps[1] : 0) : photos[1] ? 30 + (70 * photos[0]) / photos[1] : best;
    best = Math.max(best, Math.floor(now));
    clearTimeout(timer);
    if (!screens && photos[0] === photos[1]) timer = setTimeout(end, SETTLE);
  }
  for (const f of subs) f();
}

function end() {
  on = false;
  best = 0;
  steps.fill(0);
  photos.fill(0);
  tell();
}

/** 회색 칸 화면이 떠 있는 동안. 돌려준 함수를 부르면 내려가요 */
export function holdLoading() {
  if (!on) {
    on = true;
    startedAt = Date.now();
    setTimeout(tell, SLOW + 20); // 느려지면 그때 띄우게 다시 봐요
  }
  screens++;
  tell();
  return () => {
    screens--;
    tell();
  };
}

/** 할 일 하나를 세기 시작해요. 돌려준 함수를 부르면 끝난 걸로 세요 (두 번 불러도 한 번만) */
const track = (count: number[]) => {
  count[1]++;
  let left = true;
  tell();
  /** skip = 화면에서 빠져서 안 불러도 되는 것 (끝난 걸로 세지 않아요) */
  return (skip = false) => {
    if (!left) return;
    left = false;
    if (skip) count[1]--;
    else count[0]++;
    tell();
  };
};

/** 목록 읽기 하나 */
export function loadStep<T>(work: Promise<T>): Promise<T> {
  const done = track(steps);
  return work.finally(() => done());
}

/** 사진 한 장. 불러오는 중일 때만 세요 */
export const loadPhoto = () => (on ? track(photos) : (skip?: boolean) => void skip);

const listen = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};

export const useLoadPercent = () => useSyncExternalStore(listen, () => best, () => 0);
/** 회색 칸은 내려갔지만 사진을 아직 꺼내는 중 */
export const useLoadingPhotos = () => useSyncExternalStore(listen, () => on && !screens && photos[1] > 0 && Date.now() - startedAt > SLOW, () => false);
