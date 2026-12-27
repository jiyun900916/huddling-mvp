// 🎨 사진 파일 하나를 분위기 색으로 다시 칠해요 (화면 · 일꾼 어디서나)
import { moodPixels, type Mood } from "./mood";

export type MoodAsk = { n: number; blob: Blob; mood: Mood; max: number };
/** blob이 없으면 그 색이 없는 사진이에요 (원본 그대로 써요) */
export type Painted = { blob: Blob | null; share: number };
const LEAST = 0.006; // 이만큼도 안 칠해지면 '없는 사진' [가정]

export async function paintBlob(blob: Blob, mood: Mood, max: number): Promise<Painted> {
  const bmp = await createImageBitmap(blob);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k));
  const h = Math.max(1, Math.round(bmp.height * k));
  const c = typeof OffscreenCanvas === "undefined" ? Object.assign(document.createElement("canvas"), { width: w, height: h }) : new OffscreenCanvas(w, h);
  const x = c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | null;
  if (!x) throw new Error("no canvas");
  x.imageSmoothingQuality = "high";
  x.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const made = moodPixels(x.getImageData(0, 0, w, h).data, w, h, mood);
  if (made.share < (mood.only ? LEAST / 20 : LEAST)) // 누른 물건은 작아도 돼요
    return { blob: null, share: made.share };
  x.putImageData(new ImageData(made.data, w, h), 0, 0);
  const out = "convertToBlob" in c ? await c.convertToBlob({ type: "image/webp", quality: 0.92 }) : await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/webp", 0.92));
  if (!out) throw new Error("no image");
  return { blob: out, share: made.share };
}
