"use client";

// 🎨 분위기를 바꾼 사진 (2026-12-27): 원본 Blob + 바꾼 색 → 다시 칠한 Blob. 한 번 만든 것은 기억해 둬요
import { useEffect, useState } from "react";
import { moodKey, type Mood } from "@/lib/mood";
import { paintBlob, type Painted } from "@/lib/moodPaint";
import { liveBlob } from "@/lib/store";

const KEEP = 80; // 기억해 둘 사진 수 (작은 그림 기준) [가정]
const ids = new WeakMap<Blob, number>();
let last = 0;
const idOf = (b: Blob) => ids.get(b) ?? (ids.set(b, ++last), last);

type Wait = { ok: (p: Painted) => void; no: (e: Error) => void };
let worker: Worker | null | undefined;
const waits = new Map<number, Wait>();
let count = 0;
function helper(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    if (typeof OffscreenCanvas === "undefined") throw new Error("old browser");
    worker = new Worker(new URL("../lib/mood.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<{ n: number; made?: Painted }>) => {
      const w = waits.get(data.n);
      waits.delete(data.n);
      if (data.made) w?.ok(data.made);
      else w?.no(new Error("paint"));
    };
    worker.onerror = () => {
      worker = null; // 일꾼을 못 쓰면 화면에서 직접 칠해요
      for (const w of waits.values()) w.no(new Error("worker"));
      waits.clear();
    };
  } catch {
    worker = null;
  }
  return worker;
}
async function run(blob: Blob, mood: Mood, max: number): Promise<Painted> {
  const live = await liveBlob(blob);
  const w = helper();
  if (w)
    try {
      return await new Promise<Painted>((ok, no) => {
        const n = ++count;
        waits.set(n, { ok, no });
        w.postMessage({ n, blob: live, mood, max });
      });
    } catch {
      // 아래에서 한 번 더
    }
  return paintBlob(live, mood, max);
}

const made = new Map<string, Promise<Painted>>();
let line: Promise<unknown> = Promise.resolve();
/** 다시 칠하기. 한 번에 한 장씩, wanted가 false면 건너뛰어요 (색을 빨리 바꿔 볼 때 지나간 색은 만들지 않게) */
export function moodBlob(blob: Blob, mood: Mood, { max = 1600, wanted = () => true }: { max?: number; wanted?: () => boolean } = {}): Promise<Painted | null> {
  const key = `${idOf(blob)} ${max} ${moodKey(mood)}`;
  const had = made.get(key);
  if (had) return had;
  const job = line.then(() => {
    const again = made.get(key);
    if (again) return again;
    if (!wanted()) return null;
    const p = run(blob, mood, max);
    if (max <= 1600) {
      made.set(key, p);
      p.catch(() => made.delete(key));
      while (made.size > KEEP) made.delete(made.keys().next().value!);
    }
    return p;
  });
  line = job.catch(() => {});
  return job;
}

/** 분위기를 바꾼 사진. 만드는 동안과 실패했을 때는 원본을 보여요 */
export function useMood(blob: Blob | null | undefined, mood: Mood | undefined, max?: number): Blob | null | undefined {
  const key = blob && mood ? moodKey(mood) : "";
  const [got, setGot] = useState<{ from: Blob; key: string; blob: Blob | null } | null>(null);
  useEffect(() => {
    if (!blob || !mood) return;
    let live = true;
    moodBlob(blob, mood, { max, wanted: () => live }).then(
      (p) => live && p && setGot({ from: blob, key, blob: p.blob }),
      () => {},
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mood는 key로 견줘요
  }, [blob, key]);
  if (!key || !blob) return blob;
  if (got?.from !== blob) return blob;
  return got.blob ?? blob; // 색을 바꾸는 동안은 앞에 만든 것을 그대로 (깜빡이지 않게)
}
