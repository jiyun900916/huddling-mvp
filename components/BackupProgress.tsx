"use client";

// 💾 백업하는 중 (D379, 사용자: "백업할때 백업진행중인것도 보여줘 파일내려받듣이")
// - 막대는 실제로 담은 용량만큼 차요. 시간으로 꾸민 숫자가 아니에요
// - 취소하면 파일을 만들지 않아요. 다 만들면 파일 이름과 크기를 잠깐 보여 줘요
// - 브라우저가 파일을 끝까지 저장했는지는 알 수 없어서 "다운로드에서 확인해 주세요"라고 말해요
import { useSyncExternalStore } from "react";
import Icon from "./Icon";

type Phase = "make" | "check" | "again";
type Now = { done: number; total: number; stop: boolean; phase: Phase; title?: string; file?: string } | null;
let now: Now = null;
let hide: ReturnType<typeof setTimeout> | undefined;
const subs = new Set<() => void>();
const set = (n: Now) => { clearTimeout(hide); now = n; subs.forEach((f) => f()); };

/** 백업 하나. at()이 false면 취소한 거예요 */
export function startBackup() {
  set({ done: 0, total: 0, stop: false, phase: "make" });
  return {
    at: (done: number, total: number, phase: Phase) => {
      const stop = !!now?.stop;
      if (!stop) set({ done, total, stop, phase });
      return !stop;
    },
    finish: (file: string, size: number, title: string) => {
      set({ done: size, total: size, stop: false, phase: "check", file, title });
      hide = setTimeout(() => set(null), 6000);
    },
    end: () => set(null),
  };
}

export const sizeText = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)}GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}MB` : `${n ? Math.max(1, Math.round(n / 1e3)) : 0}KB`);
const listen = (f: () => void) => { subs.add(f); return () => void subs.delete(f); };

export default function BackupProgress() {
  const n = useSyncExternalStore(listen, () => now, () => null);
  const pct = !n ? 0 : n.file ? 100 : n.total ? Math.min(99, Math.floor((n.done / n.total) * 100)) : 0; // 100%는 파일이 나왔을 때만
  // 🛡️ 다 만든 뒤 원본과 맞춰 보고, 다르면 다시 만든다고 알려요 (D380)
  const title = !n ? "" : n.title ?? (n.phase === "again" ? "깨진 부분이 있어 다시 만드는 중" : n.phase === "check" ? "깨진 곳이 없는지 확인 중" : "백업 파일 만드는 중");
  return (
    <>
      {/* 화면 읽기에는 시작과 끝만. 숫자가 바뀔 때마다 읽지 않게 */}
      <p role="status" className="sr-only">{n?.file ? `${title}. ${n.file}` : title}</p>
      {n && (
        <div data-lift data-backup={n.file ? "done" : "run"} className="fixed inset-x-0 bottom-4 z-[70] mx-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-inverse px-4 py-3 text-sm text-white shadow-lg">
          <div className="flex min-h-8 items-center gap-2 pointer-coarse:min-h-11">
            {n.file && <Icon name="check" className="size-5 shrink-0" />}
            <p className="min-w-0 flex-1 font-medium">{title}</p>
            {n.file ? (
              <button type="button" aria-label="닫기" onClick={() => set(null)} className="-mr-2 grid size-8 shrink-0 place-items-center rounded-full outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white pointer-coarse:size-11">✕</button>
            ) : (
              <>
                <span className="tabular-nums">{pct}%</span>
                <button type="button" onClick={() => now && set({ ...now, stop: true })} className="-mr-1 min-h-8 shrink-0 rounded-lg px-3 font-medium text-white outline-none ring-1 ring-white/30 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white pointer-coarse:min-h-11">취소</button>
              </>
            )}
          </div>
          {!n.file && (
            <div role="progressbar" aria-label="백업 진행" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white transition-[width] motion-reduce:transition-none" style={{ width: `${pct}%` }} />
            </div>
          )}
          <p className={`${n.file ? "" : "mt-2"} flex gap-1 text-xs text-white/80`}>
            {n.file ? <><span className="min-w-0 truncate">{n.file}</span><span className="shrink-0">· {sizeText(n.total)} · 다운로드에서 확인해 주세요</span></> : n.total ? <span className="tabular-nums">{sizeText(n.total)} 중 {sizeText(n.done)}</span> : "자료를 읽는 중"}
          </p>
        </div>
      )}
    </>
  );
}
