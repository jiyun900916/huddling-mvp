"use client";

// ⏫ 담는 중 (D212): 여러 파일을 담을 때 "3개 중 2개 담는 중 · 지금 파일 이름 · [취소]"
// 취소하면 지금 파일까지만 담고 멈춰요 (이미 담은 것은 그대로). 오래 걸리는 파일은 시간 제한으로 건너뛰어요.

import { useSyncExternalStore } from "react";

type Now = { total: number; done: number; name: string; cancelled: boolean } | null;
let now: Now = null;
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());

/** 담기 시작: 돌려준 것으로 한 개씩 세고, 끝나면 end(). cancelled()로 취소했는지 봐요 */
export function startUpload(total: number) {
  now = { total, done: 0, name: "", cancelled: false };
  tell();
  return {
    at: (name: string) => {
      if (now) now = { ...now, name };
      tell();
    },
    step: () => {
      if (now) now = { ...now, done: now.done + 1 };
      tell();
    },
    cancelled: () => !!now?.cancelled,
    end: () => {
      now = null;
      tell();
    },
  };
}

/** 한 파일이 이 시간보다 오래 걸리면 멈춘 걸로 보고 다음으로 넘어가요 [가정] */
export const FILE_TIMEOUT = 90_000;
export class TooSlowError extends Error {
  constructor() {
    super("시간이 너무 오래 걸려 건너뜀");
  }
}
export function withTimeout<T>(job: Promise<T>, ms = FILE_TIMEOUT): Promise<T> {
  return new Promise<T>((ok, no) => {
    const t = setTimeout(() => no(new TooSlowError()), ms);
    job.then(
      (v) => {
        clearTimeout(t);
        ok(v);
      },
      (e) => {
        clearTimeout(t);
        no(e);
      },
    );
  });
}

export default function UploadProgress() {
  const n = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => now,
    () => null,
  );
  if (!n || n.total < 1) return null;
  const pct = Math.round((n.done / n.total) * 100);
  return (
    <div role="status" aria-label="담는 중" data-lift className="fixed inset-x-0 bottom-4 z-[70] mx-auto flex w-[calc(100%-1rem)] max-w-md flex-col gap-1.5 rounded-2xl bg-neutral-900 px-4 py-3 text-sm text-white shadow-lg">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate">
          {n.cancelled ? "멈추는 중… (지금 파일까지만 담아요)" : `${n.total}개 중 ${Math.min(n.done + 1, n.total)}번째 담는 중`}
          {n.name && <span className="text-neutral-500"> · {n.name}</span>}
        </span>
        {!n.cancelled && n.total > 1 && (
          <button
            type="button"
            onClick={() => {
              if (now) now = { ...now, cancelled: true };
              tell();
            }}
            className="shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium text-white ring-1 ring-white/30 hover:bg-white/10"
          >
            취소
          </button>
        )}
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/15" aria-hidden>
        <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
