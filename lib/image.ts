// 캡처 이미지 다듬기 (slices S7 · decisions D4 · D11) — 브라우저 안에서만 해요. 이미지는 밖으로 안 나가요.
// - 원본: 긴 쪽 2000px까지 줄여요. 아주 긴 세로 캡처는 가로 폭 기준(2000px)으로 줄여요.
// - 썸네일: 가로 400px (세로가 아주 길면 위쪽만 잘라서)
// - 지문: 원래 파일 내용의 SHA-256 (같은 이미지 알아보기, S8에서 써요)

const ORIGINAL_MAX = 2000; // D11
const THUMB_MAX = 400; // D11
const TALL_RATIO = 2.5; // 세로가 가로의 2.5배 넘으면 "아주 긴 세로 캡처" [가정]
const CANVAS_MAX_H = 16000; // 브라우저 캔버스 한계 안쪽 [가정]

export interface PreparedImage {
  image: Blob;
  thumb: Blob;
  imageHash: string;
  width: number;
  height: number;
}

export function isImageFile(f: Blob | null | undefined): f is Blob {
  return !!f && f.type.startsWith("image/") && !f.type.includes("svg");
}

async function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  // 웹피가 되면 웹피(가벼움), 안 되면(사파리 등) JPEG
  const webp = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.88));
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.88));
  if (!jpeg) throw new Error("이미지를 만들지 못했어요.");
  return jpeg;
}

function draw(bitmap: ImageBitmap, w: number, h: number, cropH = h): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = Math.min(h, cropH);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("이미지를 그리지 못했어요.");
  ctx.fillStyle = "#fff"; // 투명 PNG는 흰 바탕으로
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h); // 캔버스 밖(아래쪽)은 잘려요
  return canvas;
}

async function sha256(file: Blob): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function prepareImage(file: Blob): Promise<PreparedImage> {
  const bitmap = await createImageBitmap(file);
  try {
    const { width: W, height: H } = bitmap;
    const tall = H > W * TALL_RATIO;

    // 원본
    const s = tall ? Math.min(1, ORIGINAL_MAX / W) : Math.min(1, ORIGINAL_MAX / Math.max(W, H));
    const w = Math.max(1, Math.round(W * s));
    const h = Math.max(1, Math.round(H * s));
    const image = await toBlob(draw(bitmap, w, h, CANVAS_MAX_H));

    // 썸네일: 가로 400px 기준, 세로는 가로의 1.5배까지만 (카드에 위쪽이 보이게)
    const ts = Math.min(1, THUMB_MAX / Math.max(W, tall ? W : H));
    const tw = Math.max(1, Math.round(W * ts));
    const th = Math.max(1, Math.round(H * ts));
    const thumb = await toBlob(draw(bitmap, tw, th, Math.round(tw * 1.5)));

    return { image, thumb, imageHash: await sha256(file), width: w, height: Math.min(h, CANVAS_MAX_H) };
  } finally {
    bitmap.close();
  }
}
