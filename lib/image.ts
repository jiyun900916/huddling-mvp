// 캡처 이미지 다듬기 (slices S7 · decisions D4 · D11) — 브라우저 안에서만 해요. 이미지는 밖으로 안 나가요.
// - 원본: 긴 쪽 3000px까지 줄여요(D195). 아주 긴 세로 캡처는 가로 폭 기준(3000px)으로 줄여요.
// - 썸네일: 가로 400px (세로가 아주 길면 위쪽만 잘라서)
// - 투명 PNG: 원본은 투명한 채로. 썸네일은 보이는 부분이 밝으면 어두운 바탕, 아니면 흰 바탕에 깔아요 (흰 로고도 보이게)
// - 지문: 원래 파일 내용의 SHA-256 (같은 이미지 알아보기, S8에서 써요)

const ORIGINAL_MAX = 3000; // D11 → D195: 고해상도 화면에서 크게 볼 때도 선명하게 (2000 → 3000)
const THUMB_MAX = 400; // D11
const KEEP_MAX = 8 * 1024 * 1024; // 받은 그대로 두는 파일 크기 한도 (D195) [가정]
const TALL_RATIO = 2.5; // 세로가 가로의 2.5배 넘으면 "아주 긴 세로 캡처" [가정]
const CANVAS_MAX_H = 16000; // 브라우저 캔버스 한계 안쪽 [가정]

export interface PreparedImage {
  image: Blob;
  thumb: Blob;
  imageHash: string;
  lookHash: string; // 🪞 생김새 지문 (D71)
  width: number;
  height: number;
}

export function isImageFile(f: Blob | null | undefined): f is Blob {
  return !!f && (f.type.startsWith("image/") || isSvg(f));
}

// 🖋️ SVG (2026-12-25 사용자: "로고 · 아이콘은 SVG로 많이 쓰는데 안 보이면 안 돼")
// - 받을 때 그림(PNG)으로 바꿔 담아요 → 다른 그림처럼 카드 · 크게 보기 · 비슷한 그림 찾기가 돼요
// - <img>로만 그려요: 이 방식은 SVG 속 코드(스크립트)를 돌리지 않고 바깥 주소도 부르지 않아요 (안전)
// - 선 그림이라 작은 아이콘도 긴 쪽 SVG_SIDE px로 키워서 또렷하게 · 투명한 바탕은 그대로
const SVG_SIDE = 1600; // [가정] 카드 · 크게 보기에 충분한 크기
/** 그림판용 비트맵 — SVG도 돼요 (브라우저 createImageBitmap은 SVG를 못 읽어서) */
export async function bitmapOf(blob: Blob): Promise<ImageBitmap> {
  return createImageBitmap(isSvg(blob) ? await svgToPng(blob, 800) : blob);
}
export function isSvg(f: Blob): boolean {
  return f.type.includes("svg") || (f instanceof File && /\.svg$/i.test(f.name));
}
/** 🧹 SVG 안전하게 정리: 코드(script) · 바깥 내용(foreignObject) · on… 이벤트 · 바깥 주소 링크를 빼요 — 모양은 그대로 */
function cleanSvg(text: string): Document {
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const svg = doc.documentElement;
  if (svg.nodeName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) throw new Error("SVG 파일을 읽지 못했어요.");
  doc.querySelectorAll("script, foreignObject, iframe, object, embed").forEach((e) => e.remove());
  doc.querySelectorAll("*").forEach((e) => {
    for (const a of [...e.attributes]) {
      const n = a.name.toLowerCase();
      const v = a.value.trim().toLowerCase();
      if (n.startsWith("on")) e.removeAttribute(a.name);
      else if ((n === "href" || n.endsWith(":href")) && !(v.startsWith("#") || v.startsWith("data:image/"))) e.removeAttribute(a.name);
      else if (v.includes("javascript:")) e.removeAttribute(a.name);
    }
  });
  return doc;
}
/** 보관할 SVG 원본 (정리한 것) — 화면에서는 이걸 그려서 키워도 안 깨져요 */
export async function cleanSvgBlob(file: Blob): Promise<Blob> {
  return new Blob([new XMLSerializer().serializeToString(cleanSvg(await file.text()))], { type: "image/svg+xml" });
}
export async function svgToPng(file: Blob, side = SVG_SIDE): Promise<Blob> {
  const doc = cleanSvg(await file.text());
  const svg = doc.documentElement;
  // 크기: width · height → 없으면 viewBox → 없으면 정사각
  const num = (v: string | null) => (v && !v.trim().endsWith("%") ? parseFloat(v) : NaN);
  const vb = (svg.getAttribute("viewBox") ?? "").split(/[\s,]+/).map(Number);
  let w = num(svg.getAttribute("width"));
  let h = num(svg.getAttribute("height"));
  if (!(w > 0 && h > 0)) {
    if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) [w, h] = [vb[2], vb[3]];
    else [w, h] = [w > 0 ? w : h > 0 ? h : 512, h > 0 ? h : w > 0 ? w : 512];
  }
  const k = side / Math.max(w, h);
  const W = Math.max(1, Math.round(w * k));
  const H = Math.max(1, Math.round(h * k));
  if (!svg.getAttribute("viewBox")) svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.setAttribute("width", String(W));
  svg.setAttribute("height", String(H));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((ok, no) => {
      img.onload = () => ok();
      img.onerror = () => no(new Error("SVG 그림을 그리지 못했어요."));
      img.src = url;
    });
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d");
    if (!ctx) throw new Error("SVG 그림을 그리지 못했어요.");
    ctx.drawImage(img, 0, 0, W, H);
    const png = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
    if (!png) throw new Error("SVG 그림을 그리지 못했어요.");
    return png;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 밝은 투명 그림을 깔 어두운 바탕 */
export const DARK_BACK = "#262626";
export type ClearTone = "light" | "dark";

/** 투명한 데가 있으면 보이는 부분이 밝은지 어두운지, 다 불투명하면 null */
export function toneOf(d: Uint8ClampedArray): ClearTone | null {
  let clear = 0;
  let n = 0;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 250) clear++;
    if (d[i + 3] < 128) continue;
    n++;
    sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  }
  if (clear < d.length / 4 / 100) return null; // 1%도 안 되면 불투명으로 봐요 [가정]
  return n && sum / n >= 200 ? "light" : "dark"; // 밝기 200/255 넘으면 밝은 그림 [가정]
}

function sampleTone(src: CanvasImageSource, W: number, H: number): ClearTone | null {
  const k = Math.min(1, 96 / Math.max(W, H));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(W * k));
  c.height = Math.max(1, Math.round(H * k));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return toneOf(ctx.getImageData(0, 0, c.width, c.height).data);
}

const tones = new WeakMap<Blob, Promise<ClearTone | null>>();
/** 저장된 그림이 투명한지 (한 번 재면 기억해요) */
export function clearTone(blob: Blob): Promise<ClearTone | null> {
  let t = tones.get(blob);
  if (!t) {
    t = bitmapOf(blob)
      .then((b) => {
        try {
          return sampleTone(b, b.width, b.height);
        } finally {
          b.close();
        }
      })
      .catch(() => null);
    tones.set(blob, t);
  }
  return t;
}

const lows = new WeakMap<Blob, Promise<boolean>>();
/** 그림 아래쪽(메모 띠가 깔리는 곳)에서 진한 글씨가 흰 글씨보다 잘 읽히는지 — 형광 · 노랑 · 하늘색 등도 재요 (한 번 재면 기억해요) */
export function bottomLight(blob: Blob): Promise<boolean> {
  let t = lows.get(blob);
  if (!t) {
    t = bitmapOf(blob)
      .then((b) => {
        try {
          const c = document.createElement("canvas");
          c.width = 24;
          c.height = 8;
          const ctx = c.getContext("2d", { willReadFrequently: true });
          if (!ctx) return false;
          const top = Math.floor(b.height * 0.7); // 아래 30%만 봐요 [가정]
          ctx.drawImage(b, 0, top, b.width, b.height - top, 0, 0, c.width, c.height);
          const d = ctx.getImageData(0, 0, c.width, c.height).data;
          const n = d.length / 4;
          const avg = [0, 1, 2].map((k) => {
            let v = 0;
            for (let i = k; i < d.length; i += 4) v += d[i];
            return v / n;
          });
          // 흰 글씨(어둡게 34% 덮은 바탕)와 진한 글씨(밝게 50% 덮은 바탕) 중 더 잘 읽히는 쪽 (WCAG 대비)
          const lum = (c: number[]) =>
            c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
          const onWhite = 1.05 / (lum(avg.map((v) => v * 0.66)) + 0.05);
          const onDark = (lum(avg.map((v) => v + (255 - v) * 0.5)) + 0.05) / (lum([38, 38, 38]) + 0.05);
          return onDark > onWhite;
        } finally {
          b.close();
        }
      })
      .catch(() => false);
    lows.set(blob, t);
  }
  return t;
}

async function toBlob(canvas: HTMLCanvasElement, alpha = false, q = 0.88): Promise<Blob> {
  // 웹피가 되면 웹피(가벼움 · 투명도 돼요), 안 되면(사파리 등) 투명한 건 PNG, 나머지는 JPEG
  const webp = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", q));
  if (webp && webp.type === "image/webp") return webp;
  if (alpha) {
    const png = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
    if (png) return png;
  }
  const jpeg = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
  if (!jpeg) throw new Error("이미지를 만들지 못했어요.");
  return jpeg;
}

function draw(bitmap: ImageBitmap, w: number, h: number, cropH = h, back: string | null = "#fff"): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = Math.min(h, cropH);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("이미지를 그리지 못했어요.");
  if (back) {
    ctx.fillStyle = back; // 바탕을 깔아요 (null이면 투명한 채로)
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, w, h); // 캔버스 밖(아래쪽)은 잘려요
  return canvas;
}

/** 🪞 생김새 지문 (D71): 8×8로 줄인 색 그림 (칸마다 빨강 · 초록 · 파랑) */
const LOOK = 8;
export const LOOK_LEN = LOOK * LOOK * 6; // 글자 수. 길이가 다르면 예전 방식이라 다시 만들어요
export async function lookHashOf(blob: Blob): Promise<string> {
  const bitmap = await bitmapOf(blob);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = LOOK;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("지문을 못 만들었어요");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, LOOK, LOOK);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, LOOK, LOOK);
    const d = ctx.getImageData(0, 0, LOOK, LOOK).data;
    let hex = "";
    for (let i = 0; i < d.length; i++) if (i % 4 !== 3) hex += d[i].toString(16).padStart(2, "0");
    return hex;
  } finally {
    bitmap.close();
  }
}

const SAME_COLOR = 16; // 칸마다 색 차이 평균 (0~255) [가정] D71
const SAME_SHAPE = 0.95; // 무늬가 겹치는 정도 (1 = 똑같음) [가정] D71
/** 두 그림이 얼마나 닮았나 (클수록 닮음). 색이나 무늬가 다르면 null */
export function lookAlike(a: string, b: string): number | null {
  if (a.length !== LOOK_LEN || b.length !== LOOK_LEN) return null;
  const read = (h: string) => Array.from({ length: LOOK_LEN / 2 }, (_, i) => parseInt(h.slice(i * 2, i * 2 + 2), 16));
  const x = read(a);
  const y = read(b);
  const n = x.length;
  const gap = x.reduce((t, v, i) => t + Math.abs(v - y[i]), 0) / n;
  if (gap > SAME_COLOR) return null;
  // 무늬: 바탕색(평균)을 뺀 나머지가 같이 오르내리나. 흰 화면끼리도 글 자리가 다르면 달라요
  const flat = (v: number[]) => {
    const mean = [0, 1, 2].map((c) => v.reduce((t, w, i) => (i % 3 === c ? t + w : t), 0) / (n / 3));
    return v.map((w, i) => w - mean[i % 3]);
  };
  const p = flat(x);
  const q = flat(y);
  const dot = (u: number[], v: number[]) => u.reduce((t, w, i) => t + w * v[i], 0);
  const size = [Math.sqrt(dot(p, p) / n), Math.sqrt(dot(q, q) / n)];
  if (Math.max(...size) < 2) return 1 - gap / 255; // 둘 다 무늬 없는 단색
  const shape = dot(p, q) / (n * size[0] * size[1] || 1);
  return shape >= SAME_SHAPE ? shape - gap / 255 : null;
}

async function sha256(file: Blob): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** 🧱 너무 큰 그림 (D212): 풀면 메모리가 모자라 브라우저가 멈출 수 있어요 */
export class ImageTooBigError extends Error {}
const MAX_PIXELS = 60_000_000; // 가로×세로 6천만 화소 (약 7700×7700) [가정]
/** 그림을 풀지 않고 크기만 읽어요 */
function sizeOf(file: Blob): Promise<{ w: number; h: number } | null> {
  return new Promise((ok) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      ok({ w: img.naturalWidth, h: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      ok(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

export async function prepareImage(file: Blob): Promise<PreparedImage> {
  if (isSvg(file)) {
    // 🖋️ 원본은 SVG 그대로 (키워도 안 깨지게 · 2026-12-25 사용자) · 썸네일 · 지문 · 크기는 그림으로 바꾼 것에서
    const hash = await sha256(file); // 같은 SVG는 같은 지문 (원래 파일 기준)
    const png = await prepareImage(await svgToPng(file));
    return { ...png, image: await cleanSvgBlob(file), imageHash: hash };
  }
  const size = await sizeOf(file);
  if (size && size.w * size.h > MAX_PIXELS) throw new ImageTooBigError(`그림이 너무 큼 (${size.w}×${size.h}px)`);
  const bitmap = await createImageBitmap(file);
  try {
    const { width: W, height: H } = bitmap;
    const tall = H > W * TALL_RATIO;
    const tone = sampleTone(bitmap, W, H);

    // 원본
    const s = tall ? Math.min(1, ORIGINAL_MAX / W) : Math.min(1, ORIGINAL_MAX / Math.max(W, H));
    const w = Math.max(1, Math.round(W * s));
    const h = Math.max(1, Math.round(H * s));
    // 화질 (D195): 줄일 필요가 없는 PNG · WEBP는 다시 굽지 않고 받은 그대로 둬요 — 작은 글씨 · 선이 뭉개지지 않게.
    // (JPEG는 사진 속 위치 정보 같은 메타데이터를 떼려고 늘 다시 그려요.) 다시 그릴 땐 0.95로 높게.
    const keep = s === 1 && h <= CANVAS_MAX_H && (file.type === "image/png" || file.type === "image/webp") && file.size <= KEEP_MAX;
    const image = keep ? file : await toBlob(draw(bitmap, w, h, CANVAS_MAX_H, tone ? null : "#fff"), !!tone, 0.95);

    // 썸네일: 가로 400px 기준, 세로는 가로의 1.5배까지만 (카드에 위쪽이 보이게)
    const ts = Math.min(1, THUMB_MAX / Math.max(W, tall ? W : H));
    const tw = Math.max(1, Math.round(W * ts));
    const th = Math.max(1, Math.round(H * ts));
    const thumb = await toBlob(draw(bitmap, tw, th, Math.round(tw * 1.5), tone === "light" ? DARK_BACK : "#fff"));

    return { image, thumb, imageHash: await sha256(file), lookHash: await lookHashOf(thumb), width: w, height: Math.min(h, CANVAS_MAX_H) };
  } finally {
    bitmap.close();
  }
}
