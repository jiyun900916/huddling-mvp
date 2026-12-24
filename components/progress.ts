// ⏳ 불러오는 정도 (D119): 시간으로 꾸민 숫자가 아니라 정말 끝난 일만 세요
// 앱 준비 10% → 목록 읽기 30%까지 → 사진을 꺼낼 때 · 풀 때마다 100%까지. 화면 숫자는 그 목표를 따라 차올라요 (D280)
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const SETTLE = 300; // 이만큼 새 일이 없으면 끝
const SLOW = 500; // 이보다 오래 걸릴 때만 아이콘 · %를 띄워요 (globals.css .loading-late와 같은 값)

let screens = 0; // 떠 있는 회색 칸 화면 수
let on = false;
let startedAt = 0;
const steps = [0, 0]; // [끝난 것, 전체]
const photos = [0, 0];
const paints = [0, 0]; // 나눠 그리기 묶음 (D280)
const job = [0, 0]; // 화면 열기가 아닌 긴 일 (예시 만들기 등): 처음부터 전체 수를 알아요 (D281)
let jobLabel = "";
let best = 0; // 실제로 끝난 만큼 (목표) — 숫자가 거꾸로 가지 않게
let shown = 0; // 화면 숫자: 목표를 따라 차올라요. 목표보다 앞서지 않아요 (D280)
let closing = false; // 일은 다 끝났고, 화면 숫자가 100%까지 차오르는 중
let round = 0; // 숫자를 0부터 다시 셀 때마다 +1 — 앞 회차에 시작한 일이 늦게 끝나도 이번 회차에 세지 않아요
const counted = new Set<string>(); // 이번 회차에 이미 다 센 그림 — 목록을 다시 읽어 같은 그림이 또 와도 전체 수에 더하지 않아요
let ticker: ReturnType<typeof setInterval> | undefined;
const TICK = 16; // 한 화면 그리기마다 (약 60번/초)
let timer: ReturnType<typeof setTimeout> | undefined;
const subs = new Set<() => void>();

function tell() {
  if (on) {
    // 진행률 배분 (D280): 앱 준비 0~10 · 데이터 조회 10~25 · 화면 그리기 25~55 · 사진 꺼내기 · 풀기 55~100
    const part = (c: number[]) => (c[1] ? Math.min(c[0], c[1]) / c[1] : 1);
    const now = job[1]
      ? 95 * part(job) + (job[0] >= job[1] ? 5 * part(photos) : 0) // 긴 일: 일 95% + 끝난 뒤 사진 5% (D281)
      : screens
        ? 10 + 15 * (steps[1] ? part(steps) : 0)
        : paints[1] || photos[1]
          ? 25 + 30 * part(paints) + 45 * (photos[1] ? part(photos) : paints[0] < paints[1] ? 0 : 1)
          : best;
    best = Math.max(best, Math.floor(now));
    clearTimeout(timer);
    if (!screens && photos[0] === photos[1] && paints[0] === paints[1] && job[0] === job[1]) timer = setTimeout(finish, SETTLE);
    run();
  }
  for (const f of subs) f();
}

/** 화면 숫자가 목표를 따라가요: 차이가 작으면 1%씩, 크면 차이의 1/4씩 — 실제 진행 속도를 따라가고, 앞서지는 않아요 */
function run() {
  if (ticker) return;
  ticker = setInterval(() => {
    if (shown < best) {
      shown = Math.min(best, shown + Math.max(1, Math.ceil((best - shown) / 4)));
      for (const f of subs) f();
    } else {
      clearInterval(ticker);
      ticker = undefined;
      if (closing) setTimeout(end, 150); // 100%를 잠깐 보여 주고 사라져요
    }
  }, TICK);
}

/** 일이 다 끝났어요 → 목표 100%, 다 차오르면 end */
function finish() {
  if (!on) return;
  closing = true;
  best = 100;
  run();
  for (const f of subs) f();
}

/** 숫자를 0부터 다시 세요 */
function reset() {
  round++;
  counted.clear();
  closing = false;
  best = 0;
  shown = 0;
  steps.fill(0);
  photos.fill(0);
  paints.fill(0);
  job.fill(0);
  jobLabel = "";
}

function end() {
  if (!closing) return; // 그사이 새 일이 시작됐어요
  on = false;
  clearTimeout(timer);
  reset();
  tell();
}

/** 회색 칸 화면이 떠 있는 동안. 돌려준 함수를 부르면 내려가요 */
export function holdLoading() {
  if (!on) {
    on = true;
    startedAt = Date.now();
    setTimeout(tell, SLOW + 20); // 느려지면 그때 띄우게 다시 봐요
  } else if (closing) {
    // 앞 화면이 100%로 끝나는 참에 새 화면이 열리면, 앞의 100%를 지우고 처음부터 세요 (D280)
    // (아직 읽는 중이면 지우지 않아요 — 회색 화면이 잠깐 내려갔다 다시 떠도 세던 수를 잃지 않게)
    clearTimeout(timer);
    reset();
  }
  screens++;
  tell();
  return () => {
    screens--;
    tell();
  };
}

/** 할 일 하나를 세기 시작해요. 돌려준 함수를 부르면 끝난 걸로 세요 (두 번 불러도 한 번만) */
const noop = (skip?: boolean) => void skip;
const track = (count: number[], key?: string) => {
  if (key && counted.has(key)) return noop; // 이번 회차에 이미 센 그림 (목록을 다시 읽어 또 온 것)
  count[1]++;
  closing = false; // 끝내는 중에 새 일이 오면 전체 수에 더해 계속 세요
  const mine = round;
  let left = true;
  tell();
  /** skip = 화면에서 빠져서 안 불러도 되는 것 (끝난 걸로 세지 않아요) */
  return (skip = false) => {
    if (!left) return;
    left = false;
    if (mine !== round) return; // 앞 회차에 시작한 일 — 0부터 다시 센 뒤라 세지 않아요
    if (skip) count[1]--;
    else {
      count[0]++;
      if (key) counted.add(key);
    }
    tell();
  };
};

/** 목록 읽기 하나. key = 무엇을 읽는지 — 같은 회차에 다시 읽으면(저장 뒤 재조회) 새 일로 더하지 않아요 (D280) */
export function loadStep<T>(work: Promise<T>, key?: string): Promise<T> {
  // 같은 회차에 이미 읽기 시작한 것이면 세지 않아요 (개발 모드에서 화면이 두 번 열릴 때 · 저장 뒤 재조회)
  if (key && counted.has(`읽기 ${key}`)) return work;
  if (key) counted.add(`읽기 ${key}`);
  const done = track(steps);
  return work.finally(() => done());
}

/** 사진 한 장의 한 단계. 불러오는 중일 때만 세요. key = 어느 그림의 어느 단계인지 (같은 그림을 두 번 세지 않게) */
export const loadPhoto = (key?: string) => (on ? track(photos, key) : noop);

/**
 * 🧩 나눠 그리기 (점진적 렌더링, D280): 불러오는 중에 긴 목록을 chunk개씩 나눠 그려요.
 * 한 번에 다 그리면 그동안 화면이 멈춰 숫자가 안 올라요 — 나눠 그리면 묶음을 그릴 때마다 숫자가 올라요.
 * 불러오는 중이 아니면(이미 열린 화면에서 자료가 바뀔 때) 한 번에 다 그려요. 돌려준 수만큼만 그리면 돼요.
 */
export function usePaced(total: number, chunk: number): number {
  const [n, setN] = useState(() => (on ? Math.min(total, chunk) : total));
  const marks = useRef<((skip?: boolean) => void)[] | null>(null);
  const armed = useRef(false); // 처음 목록이 생겼을 때 한 번만 나눠 그려요
  useEffect(
    () => () => {
      marks.current?.forEach((m) => m(true));
      marks.current = null;
      armed.current = false; // (개발 모드에서 두 번 열릴 때 다시 나눠 그리게)
    },
    [],
  );
  useEffect(() => {
    if (!armed.current && total > 0) {
      armed.current = true;
      if (on && total > chunk) {
        // 묶음 수만큼 '화면 그리기'로 세요
        marks.current = Array.from({ length: Math.ceil(total / chunk) }, () => track(paints));
        if (n !== chunk) return setN(chunk); // 첫 묶음부터
      }
    }
    if (n >= total) {
      marks.current?.forEach((m) => m());
      marks.current = null;
      return;
    }
    if (!marks.current) return setN(total); // 불러오는 중이 아니면 한 번에
    marks.current.shift()?.(); // 이번 묶음이 화면에 올라갔어요
    let t: ReturnType<typeof setTimeout> | undefined;
    // 한 번 화면에 그려 낸(숫자도 바뀐) 다음에 다음 묶음
    const f = requestAnimationFrame(() => (t = setTimeout(() => setN((x) => Math.min(total, x + chunk)), 0)));
    return () => {
      cancelAnimationFrame(f);
      clearTimeout(t);
    };
  }, [n, total, chunk]);
  return Math.min(n, total);
}

const listen = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};

/**
 * ⏳ 화면 열기가 아닌 긴 일 (D281): 예시 만들기처럼 몇 초 넘게 걸리는 일도 가운데 %로 보여 줘요.
 * total = 처음부터 아는 전체 단계 수. 단계가 끝날 때마다 tick(), 실패하거나 멈추면 end().
 * 다 끝나고 화면에 새로 뜬 사진까지 풀려야 100%예요 — 중간에 100%가 뜨지 않아요.
 */
export function startJob(total: number, label: string) {
  if (!on) {
    on = true;
    startedAt = Date.now();
    setTimeout(tell, SLOW + 20);
  } else if (closing) {
    clearTimeout(timer);
    reset();
  }
  job[0] = 0;
  job[1] = Math.max(1, total);
  jobLabel = label;
  closing = false;
  const mine = round;
  tell();
  return {
    tick() {
      if (mine !== round || job[0] >= job[1]) return;
      job[0]++;
      tell();
    },
    end() {
      if (mine !== round) return;
      job[0] = job[1];
      tell();
    },
  };
}

export const useLoadLabel = () => useSyncExternalStore(listen, () => jobLabel || "불러오는 중", () => "불러오는 중");
export const useLoadPercent = () => useSyncExternalStore(listen, () => shown, () => 0);
/** 회색 칸은 내려갔지만 사진을 아직 꺼내는 중 */
/** 예시 만들기 같은 긴 일이 도는 중 — 가운데 큰 표시 대신 아래 작은 막대로 보여요 (처음 로딩 · 화면을 가리지 않게) */
export const useJobRunning = () => useSyncExternalStore(listen, () => on && job[1] > 0, () => false);
export const useLoadingPhotos = () => useSyncExternalStore(listen, () => on && !screens && (photos[1] > 0 || job[1] > 0 || closing) && Date.now() - startedAt > SLOW, () => false);
