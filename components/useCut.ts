"use client";

// ✂️ 배경을 지운 사진 (D370): 원본 + 저장해 둔 모양 → 투명한 그림. 한 번 만든 것은 기억해 둬요
import { useEffect, useState } from "react";
import { CUT_SIDE, runCut, type CutAnswer, type CutAsk, type CutMask, type CutPlan, type CutSeen, type PickCut } from "@/lib/cut";
import { bitmapOf } from "@/lib/image";
import { moodKey, type Mood } from "@/lib/mood";
import { blobKey, liveBlob } from "@/lib/store";
import { moodBlob } from "./useMood";

const KEEP = 40; // 기억해 둘 사진 수 [가정]
const BIG = 16_000_000; // 내보내는 PNG의 가장 큰 화소 수: 폰에서 멈추지 않게 [가정]

let worker: Worker | null | undefined;
const waits = new Map<number, { ok: (a: CutAnswer) => void; no: (e: Error) => void }>();
let count = 0;
function helper(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL("../lib/cut.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<{ n: number; got?: CutAnswer }>) => {
      const w = waits.get(data.n);
      waits.delete(data.n);
      if (data.got) w?.ok(data.got);
      else w?.no(new Error("cut"));
    };
    worker.onerror = () => {
      worker = null; // 일꾼을 못 쓰면 다음부터 화면에서 직접 해요
      for (const w of waits.values()) w.no(new Error("worker"));
      waits.clear();
    };
  } catch {
    worker = null;
  }
  return worker;
}
const ask = (a: CutAsk): Promise<CutAnswer> => {
  const w = helper();
  if (!w) return new Promise((ok, no) => setTimeout(() => { try { ok(runCut(a)); } catch (e) { no(e as Error); } }, 20));
  return new Promise((ok, no) => {
    const n = ++count;
    waits.set(n, { ok, no });
    w.postMessage({ n, ask: a });
  });
};

type Pixels = { d: Uint8ClampedArray; w: number; h: number };
/** 사진을 픽셀로. fit = 긴 쪽 px (없으면 원래 크기, 아주 크면 BIG까지) */
async function pixelsOf(blob: Blob, fit?: number): Promise<Pixels> {
  const bmp = await bitmapOf(await liveBlob(blob));
  const k = Math.min(1, fit ? fit / Math.max(bmp.width, bmp.height) : Math.sqrt(BIG / (bmp.width * bmp.height)));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  const x = c.getContext("2d", { willReadFrequently: true });
  if (!x) throw new Error("no canvas");
  x.imageSmoothingQuality = "high";
  x.fillStyle = "#fff"; // 이미 투명한 그림도 흰 바탕에서 따요
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return { d: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
}
async function blobOf(d: Uint8ClampedArray, w: number, h: number, type: string): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(d), w, h), 0, 0);
  const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, type, 0.92)); // 웹피를 못 만드는 사파리는 저절로 PNG예요
  if (!b) throw new Error("no image");
  return b;
}

function packMask(m: CutMask): string {
  const c = document.createElement("canvas");
  c.width = m.w;
  c.height = m.h;
  const d = new ImageData(m.w, m.h);
  for (let i = 0; i < m.A.length; i++) d.data.set([m.A[i], m.S[i], 0, 255], i * 4);
  c.getContext("2d")!.putImageData(d, 0, 0);
  return c.toDataURL("image/png");
}
async function openMask(src: string): Promise<CutMask> {
  if (!src.startsWith("data:image/png")) throw new Error("mask"); // 받은 보드 파일에 다른 주소가 있어도 열지 않아요
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  const n = c.width * c.height;
  const m = { A: new Uint8Array(n), S: new Uint8Array(n), w: c.width, h: c.height };
  for (let i = 0; i < n; i++) [m.A[i], m.S[i]] = [d[i * 4], d[i * 4 + 1]];
  return m;
}

/** 고치는 동안 쓰는 책상: 사진 한 장을 열어 두고 고칠 때마다 다시 보여 줘요 */
export async function openCut(blob: Blob) {
  const id = ++count;
  const px = await pixelsOf(blob, CUT_SIDE);
  const open = () => ask({ op: "open", id, ...px });
  await open().catch(open); // 일꾼이 안 되면 화면에서 한 번 더
  const maskOf = async (plan: CutPlan) => (await ask({ op: "mask", id, plan })).mask!;
  return {
    w: px.w,
    h: px.h,
    raw: px.d,
    view: async (plan: CutPlan): Promise<CutSeen> => (await ask({ op: "view", id, plan })).seen!,
    save: async (plan: CutPlan): Promise<PickCut> => ({ ...plan, mask: packMask(await maskOf(plan)) }),
    png: async (plan: CutPlan): Promise<Blob> => {
      const [m, big] = [await maskOf(plan), await pixelsOf(blob)];
      const { d } = await ask({ op: "paint", ...big, m, dark: plan.shadow ? plan.dark / 100 : 0 });
      return blobOf(d!, big.w, big.h, "image/png");
    },
    close: () => void ask({ op: "close", id }).catch(() => {}),
  };
}
export type CutDesk = Awaited<ReturnType<typeof openCut>>;
/** 내보낼 PNG의 크기 */
export function pngSize(w: number, h: number): [number, number] {
  const k = Math.min(1, Math.sqrt(BIG / (w * h)));
  return [Math.round(w * k), Math.round(h * k)];
}

const made = new Map<string, Promise<Blob>>();
let line: Promise<unknown> = Promise.resolve();
const ids = new WeakMap<Blob, number>();
const nameOf = (b: Blob) => `${blobKey(b) ?? ids.get(b) ?? (ids.set(b, ++count), count)} ${b.size}`;
const cutKey = (blob: Blob, cut: PickCut, mood: Mood | undefined, max: number) => `${nameOf(blob)} ${max} ${cut.shadow ? cut.dark : ""} ${mood ? moodKey(mood) : ""} ${cut.mask}`;

/** 원본 → (분위기 색) → 배경을 지운 그림. 한 번에 한 장씩 */
export function cutBlob(blob: Blob, cut: PickCut, mood?: Mood, max = CUT_SIDE): Promise<Blob> {
  const key = cutKey(blob, cut, mood, max);
  const had = made.get(key);
  if (had) return had;
  const job = line.then(async () => {
    const from = (mood && (await moodBlob(blob, mood, { max }).catch(() => null))?.blob) || blob;
    const [m, px] = await Promise.all([openMask(cut.mask), pixelsOf(from, max)]);
    const { d } = await ask({ op: "paint", ...px, m, dark: cut.shadow ? cut.dark / 100 : 0 });
    return blobOf(d!, px.w, px.h, "image/webp");
  });
  made.set(key, job);
  job.catch(() => made.delete(key));
  while (made.size > KEEP) made.delete(made.keys().next().value!);
  line = job.catch(() => {});
  return job;
}

/** 배경을 지운 사진. undefined = 지운 사진이 아니에요 · null = 만드는 중 · 실패하면 원본을 보여요 */
export function useCut(blob: Blob | null | undefined, cut: PickCut | undefined, mood?: Mood): Blob | null | undefined {
  const key = blob && cut ? cutKey(blob, cut, mood, CUT_SIDE) : "";
  const [got, setGot] = useState<{ key: string; blob: Blob } | null>(null);
  useEffect(() => {
    if (!blob || !cut) return;
    let live = true;
    cutBlob(blob, cut, mood).then(
      (b) => live && setGot({ key, blob: b }),
      () => live && setGot({ key, blob }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 사진 · 모양 · 색은 key로 견줘요
  }, [key]);
  if (!key) return undefined;
  return got?.blob ?? null; // 다시 고치는 동안은 앞에 만든 것을 그대로
}
