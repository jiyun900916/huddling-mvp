// 👁 사진 속 낱말 읽기 (D202) — 로그인 전에는 브라우저 안 AI(CLIP)로, 로그인 뒤에는 서버 AI로 바꿀 자리.
// 아직 안 읽은 캡처를 하나씩 조용히 읽어서 pick.seen 에 낱말을 붙여요 (파라솔 · 등대 …). 사진은 밖으로 안 나가요.
// AI 파일(약 90MB)은 처음 한 번만 받아요. 데이터 아끼기 모드면 안 해요.
import { listPicks, liveBlob, onStoreChange, setPickSeen } from "./store";
import { pickSeen } from "./seeWords";

let started = false;
let busy = false;
let stopped = false; // AI를 못 불러왔으면 이번에는 그만 (다음에 앱을 열 때 다시)
let worker: Worker | null = null;
const waiting = new Map<string, (r: number[] | null) => void>();

function ask(id: string, blob: Blob): Promise<number[] | null> {
  if (!worker) {
    worker = new Worker("/ai/see-worker.js", { type: "module" });
    worker.onmessage = (e: MessageEvent<{ id: string; scores?: number[]; error?: string }>) => {
      waiting.get(e.data.id)?.(e.data.scores ?? null);
      waiting.delete(e.data.id);
    };
  }
  return new Promise((ok) => {
    waiting.set(id, ok);
    worker!.postMessage({ id, blob });
  });
}

async function run() {
  if (busy || stopped) return;
  busy = true;
  try {
    for (;;) {
      const next = (await listPicks()).find((p) => p.kind === "image" && !p.deletedAt && p.seen === undefined && (p.thumb || p.image));
      if (!next) break;
      const scores = await ask(next.id, await liveBlob((next.thumb ?? next.image)!));
      if (!scores) {
        stopped = true;
        break;
      }
      await setPickSeen(next.id, pickSeen(scores));
    }
  } finally {
    busy = false;
  }
}

/** 앱을 열면 한 번 불러요 */
export function startSeeing() {
  if (started || typeof window === "undefined" || typeof Worker === "undefined") return;
  started = true;
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
  let t: ReturnType<typeof setTimeout> | undefined;
  const later = (ms: number) => {
    clearTimeout(t);
    t = setTimeout(() => void run(), ms);
  };
  onStoreChange(() => later(2500));
  later(5000);
}
