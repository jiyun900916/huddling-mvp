// 💧 사진의 어디에서 나온 색인지 (2026-12-27 사용자 "색 출처"): 화면 자리 ↔ 원본 사진 자리 · 원 안의 색 · 비슷한 색 찾기
// - 자르기 · 회전 · 뒤집기 · 도형으로 자른 사진까지 같은 계산으로 원본 자리를 찾아요
// - 사진은 브라우저 안에서만 읽어요. 원본은 바꾸지 않아요
import { centerCrop, imageRect } from "./crop";
import { photoSize } from "./mask";
import { rgbToHex, type Rgb } from "./color";
import type { ColorSpot, Pick, PickItem } from "./types";

export type Photo = { it: PickItem; pick: Pick; ratio: number };
type P2 = [number, number];
const turn = (x: number, y: number, deg = 0): P2 => {
  const r = (deg * Math.PI) / 180;
  return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
};
const flip = (on?: boolean) => (on ? -1 : 1);

/** 보드 자리 → 원본 사진 자리(0~1). 사진 칸 밖이거나 잘려서 안 보이는 곳이면 null */
export function toImage({ it, ratio }: Photo, bx: number, by: number, anywhere = false): P2 | null {
  let [x, y] = turn(bx - it.x - it.w / 2, by - it.y - it.h / 2, -it.rotate);
  x *= flip(it.flipX);
  y *= flip(it.flipY);
  if (!anywhere && (Math.abs(x) > it.w / 2 || Math.abs(y) > it.h / 2)) return null;
  const { rect, x: px, y: py } = inner(it, ratio, x, y);
  const u = (px - rect.x) / rect.w;
  const v = (py - rect.y) / rect.h;
  return anywhere || (u >= 0 && v >= 0 && u <= 1 && v <= 1) ? [u, v] : null;
}
/** 칸 가운데 기준 자리에서 사진이 놓인 네모 (도형으로 자른 사진은 사진 칸 기준으로 바꿔서) */
function inner(it: PickItem, ratio: number, x: number, y: number) {
  const m = it.mask;
  if (m) {
    const s = photoSize(m, it.w, it.h);
    [x, y] = turn(x - m.dx * it.w, y - m.dy * it.h, -(m.rotate ?? 0));
    return { rect: imageRect({ x: -s.w / 2, y: -s.h / 2, w: s.w, h: s.h }, centerCrop(ratio, s.w / s.h), ratio), x: x * flip(m.flipX), y: y * flip(m.flipY) };
  }
  return { rect: imageRect({ x: -it.w / 2, y: -it.h / 2, w: it.w, h: it.h }, it.crop ?? centerCrop(ratio, it.w / it.h), ratio), x, y };
}
/** 원본 사진 자리(0~1) → 보드 자리와, 원본 짧은 변의 보드 길이 */
export function toBoardAt({ it, ratio }: Photo, u: number, v: number): { x: number; y: number; side: number; seen: boolean } {
  const { rect } = inner(it, ratio, 0, 0);
  let [x, y]: P2 = [rect.x + u * rect.w, rect.y + v * rect.h];
  const m = it.mask;
  if (m) {
    [x, y] = turn(x * flip(m.flipX), y * flip(m.flipY), m.rotate ?? 0);
    x += m.dx * it.w;
    y += m.dy * it.h;
  }
  const seen = Math.abs(x) <= it.w / 2 && Math.abs(y) <= it.h / 2;
  [x, y] = turn(x * flip(it.flipX), y * flip(it.flipY), it.rotate);
  return { x: x + it.x + it.w / 2, y: y + it.y + it.h / 2, side: Math.min(rect.w, rect.h), seen };
}

// ---------- 사진 읽기 (크게: 색 찍기 · 작게: 비슷한 색 찾기) ----------
export type Shot = { w: number; h: number; data: Uint8ClampedArray; canvas: HTMLCanvasElement };
const BIG = 900;
const SMALL = 300;
const KEEP = 10; // 큰 사진은 최근 것만 기억 (메모리)
const big = new Map<string, Promise<Shot | null>>();
const small = new Map<string, Promise<(Shot & { lab: Float32Array }) | null>>();
const keyOf = (p: Pick) => `${p.id}-${(p.image ?? p.thumb)?.size ?? 0}`;
async function read(p: Pick, max: number): Promise<Shot | null> {
  const blob = p.image ?? p.thumb;
  if (!blob) return null;
  try {
    const bmp = await createImageBitmap(blob);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * k));
    canvas.height = Math.max(1, Math.round(bmp.height * k));
    const x = canvas.getContext("2d", { willReadFrequently: true });
    if (!x) return null;
    x.fillStyle = "#fff"; // 투명한 곳은 흰 종이로 봐요
    x.fillRect(0, 0, canvas.width, canvas.height);
    x.imageSmoothingQuality = "high";
    x.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    return { w: canvas.width, h: canvas.height, data: x.getImageData(0, 0, canvas.width, canvas.height).data, canvas };
  } catch {
    return null;
  }
}
/** 다시 칠한 사진처럼 저장돼 있지 않은 그림 읽기 */
export const shotOfBlob = (blob: Blob) => read({ image: blob } as Pick, BIG);
export function shotOf(p: Pick): Promise<Shot | null> {
  const k = keyOf(p);
  const had = big.get(k);
  if (had) {
    big.delete(k); // 방금 쓴 것을 뒤로
    big.set(k, had);
    return had;
  }
  const made = read(p, BIG);
  big.set(k, made);
  while (big.size > KEEP) big.delete(big.keys().next().value!);
  return made;
}
function smallOf(p: Pick) {
  const k = keyOf(p);
  let had = small.get(k);
  if (!had) {
    had = read(p, SMALL).then((s) => {
      if (!s) return null;
      const lab = new Float32Array(s.w * s.h * 3);
      for (let i = 0, j = 0; j < lab.length; i += 4, j += 3) lab.set(labOf(s.data[i], s.data[i + 1], s.data[i + 2]), j);
      return { ...s, lab };
    });
    small.set(k, had);
  }
  return had;
}

type Lab = [number, number, number];
const LIN = Float32Array.from({ length: 256 }, (_, i) => (i / 255 > 0.04045 ? ((i / 255 + 0.055) / 1.055) ** 2.4 : i / 255 / 12.92));
const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
export function labOf(r: number, g: number, b: number): Lab {
  const [R, G, B] = [LIN[r], LIN[g], LIN[b]];
  const x = f((R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047);
  const y = f(R * 0.2126 + G * 0.7152 + B * 0.0722);
  const z = f((R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export const labOfHex = (h: string): Lab => labOf(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16));

/** 한 점의 색 */
export function pixelAt(s: Shot, u: number, v: number): string {
  const i = (Math.min(s.h - 1, Math.max(0, Math.floor(v * s.h))) * s.w + Math.min(s.w - 1, Math.max(0, Math.floor(u * s.w)))) * 4;
  return rgbToHex([s.data[i], s.data[i + 1], s.data[i + 2]]);
}
/** 원 안에서 가장 많은 색 (r = 짧은 변을 1로 본 반지름) */
export function colorIn(s: Shot, u: number, v: number, r: number): string {
  const R = Math.max(1, r * Math.min(s.w, s.h));
  const [cx, cy] = [u * s.w, v * s.h];
  const bins = new Map<number, [number, number, number, number]>();
  for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(s.h - 1, cy + R); y++)
    for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(s.w - 1, cx + R); x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > R * R) continue;
      const i = (y * s.w + x) * 4;
      const [a, b, c] = [s.data[i], s.data[i + 1], s.data[i + 2]];
      const k = ((a >> 5) << 10) | ((b >> 5) << 5) | (c >> 5);
      const e = bins.get(k);
      if (e) {
        e[0] += a;
        e[1] += b;
        e[2] += c;
        e[3]++;
      } else bins.set(k, [a, b, c, 1]);
    }
  // 칸 경계에서 갈라진 비슷한 색은 하나로 합쳐요
  const list = [...bins.values()].sort((a, b) => b[3] - a[3]);
  const sets: { sum: [number, number, number, number]; lab: Lab }[] = [];
  for (const e of list) {
    const rgb = [e[0] / e[3], e[1] / e[3], e[2] / e[3]].map(Math.round) as Rgb;
    const lab = labOf(...rgb);
    const near = sets.find((q) => Math.hypot((q.lab[0] - lab[0]) * 0.7, q.lab[1] - lab[1], q.lab[2] - lab[2]) < 14);
    if (near) near.sum = near.sum.map((n, i) => n + e[i]) as typeof near.sum;
    else sets.push({ sum: [...e], lab });
  }
  const top = sets.sort((a, b) => b.sum[3] - a.sum[3])[0];
  if (!top) return pixelAt(s, Math.min(0.999, Math.max(0, u)), Math.min(0.999, Math.max(0, v)));
  return rgbToHex([0, 1, 2].map((i) => Math.round(top.sum[i] / top.sum[3])) as Rgb);
}

export type Found = { photo: Photo; share: number; hit: Uint8Array; w: number; h: number; spot: ColorSpot; near: number };
/** 이 색이 있는 사진들 (많이 나온 것부터). 그늘 · 햇빛 차이는 덜 따져요 [가정: 기준값은 모루 예시로 맞췄어요] */
export async function findColor(hex: string, photos: Photo[]): Promise<Found[]> {
  const t = labOfHex(hex);
  const vivid = Math.hypot(t[1], t[2]) > 45;
  const [lim, light] = vivid ? [30, 0.35] : t[0] > 60 ? [9, 0.9] : [15, 0.45];
  const all = await Promise.all(
    photos.map(async (photo): Promise<Found | null> => {
      const s = await smallOf(photo.pick);
      if (!s) return null;
      const n = s.w * s.h;
      const hit = new Uint8Array(n);
      let count = 0;
      // hit = 얼마나 비슷한지 0~255. 경계는 서서히 (가장자리가 계단처럼 깨져 보이지 않게)
      for (let j = 0, i = 0; j < n; j++, i += 3) {
        const d = Math.hypot((s.lab[i] - t[0]) * light, s.lab[i + 1] - t[1], s.lab[i + 2] - t[2]);
        if (d < lim) count++;
        hit[j] = d < lim ? 255 : d < lim * 1.6 ? Math.round((255 * (lim * 1.6 - d)) / (lim * 0.6)) : 0;
      }
      if (count / n < (vivid ? 0.0015 : 0.015)) return null;
      // 원 안이 가장 고르게 이 색인 자리 (눈에 잘 띄게 가운데 쪽 · 보이는 곳만)
      const R = Math.max(2, Math.round(Math.min(s.w, s.h) * (count / n < 0.01 ? 0.02 : 0.05))); // 아주 작은 색은 좁게 봐요
      let best = Infinity;
      let at: P2 = [0.5, 0.5];
      for (let y = R; y < s.h - R; y += 2)
        for (let x = R; x < s.w - R; x += 2) {
          if (hit[y * s.w + x] < 255) continue;
          let e = 0;
          for (let a = -1; a < 2; a++)
            for (let b = -1; b < 2; b++) {
              const i = ((y + a * R) * s.w + x + b * R) * 3;
              e += Math.hypot((s.lab[i] - t[0]) * Math.max(light, 0.6), s.lab[i + 1] - t[1], s.lab[i + 2] - t[2]);
            }
          e = e / 9 + 6 * Math.hypot(x / s.w - 0.5, y / s.h - 0.5);
          if (e < best && toBoardAt(photo, (x + 0.5) / s.w, (y + 0.5) / s.h).seen) {
            best = e;
            at = [(x + 0.5) / s.w, (y + 0.5) / s.h];
          }
        }
      if (best === Infinity) return null; // 잘려서 안 보이는 곳에만 있어요
      return { photo, share: count / n, hit, w: s.w, h: s.h, spot: { pickId: photo.pick.id, x: at[0], y: at[1], r: 0.05 }, near: best };
    }),
  );
  return all.filter((v): v is Found => !!v).sort((a, b) => a.near - b.near);
}
