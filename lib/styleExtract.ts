// 🎨 스타일 추출 (decisions D170): 보드에서 고른 자료 → 스타일 가이드 값
// - 도형은 채우기 색(선 · 화살표 · 펜은 선 색), 글상자는 글꼴 · 굵기 · 크기 · 색 → 직접 지정한 색이라 하나도 합치거나 빼지 않아요
// - 사진은 많이 쓰인 색을 4개까지. 서로 비슷한 색, 이미 지정한 색과 비슷한 색은 빼요
// - 대표 이미지: 로고(이름 · 메모 · 작업물에 "로고 · logo · 심볼")가 먼저, 없으면 고른 사진 중 첫 번째
// 사진의 뜻은 몰라요. 색과 이름만 봐요.

import type { BoardItem, Pick, StyleFont, SampleOrigin, StyleImage, TextItem } from "./types";
import { toneOf } from "./image";

export const PHOTO_COLORS = 4;
const MERGE = 14; // 사진 색끼리 이만큼 가까우면 한 색으로 (Lab 거리) [가정 — 만들며 조정]
const NEAR_MINE = 10; // 직접 지정한 색과 이만큼 가까운 사진 색은 빼요

// ---------- 색 계산 ----------
const hex2 = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, "0");
export const toHex = (r: number, g: number, b: number) => `#${hex2(r)}${hex2(g)}${hex2(b)}`.toUpperCase();

/** "#abc" · "#aabbcc" · "#aabbccdd" → "#AABBCC" (아니면 null) */
export function normHex(c: string | null | undefined): string | null {
  if (!c) return null;
  const m = c.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((x) => x + x).join("");
  if (h.length === 8) {
    if (parseInt(h.slice(6), 16) < 26) return null; // 거의 투명한 색은 빼요
    h = h.slice(0, 6);
  }
  return `#${h.toUpperCase()}`;
}

function lab(r: number, g: number, b: number): [number, number, number] {
  const f = (v: number) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const [R, G, B] = [f(r), f(g), f(b)];
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const t = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  return [116 * t(y) - 16, 500 * (t(x) - t(y)), 200 * (t(y) - t(z))];
}
const labOfHex = (h: string) => lab(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16));
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** 사진에서 많이 쓰인 색 (많은 것부터, 비슷한 색은 하나로) */
export async function photoColors(blob: Blob, max = 8): Promise<{ hex: string; n: number }[]> {
  const bmp = await createImageBitmap(blob);
  const S = 56;
  const k = Math.min(1, S / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k));
  const h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true });
  if (!x) return [];
  x.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const d = x.getImageData(0, 0, w, h).data;
  // 저장할 때 투명 PNG는 흰 바탕이 돼요. 테두리가 거의 다 흰색이면 그 흰 바탕은 색으로 치지 않아요 (D170)
  // 흰색: 저장할 때 압축되며 살짝 틀어진 흰색(#FDFDF4 같은)까지
  const white = (i: number) => Math.min(d[i], d[i + 1], d[i + 2]) >= 238 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) <= 14;
  let edge = 0;
  let edgeWhite = 0;
  for (let yy = 0; yy < h; yy++)
    for (let xx = 0; xx < w; xx++) {
      if (yy > 0 && yy < h - 1 && xx > 0 && xx < w - 1) continue;
      const i = (yy * w + xx) * 4;
      if (d[i + 3] < 128) continue;
      edge++;
      if (white(i)) edgeWhite++;
    }
  const onWhite = edge > 0 && edgeWhite / edge >= 0.9;
  const px: { rgb: [number, number, number]; lab: [number, number, number] }[] = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= 128 && !(onWhite && white(i))) px.push({ rgb: [d[i], d[i + 1], d[i + 2]], lab: lab(d[i], d[i + 1], d[i + 2]) });
  if (!px.length) return [];
  // k-평균: 시작점은 서로 먼 점부터 (늘 같은 결과)
  const K = Math.min(8, px.length);
  const cent: number[][] = [px[0].lab];
  while (cent.length < K) {
    let best = px[0];
    let bd = -1;
    for (const p of px) {
      const m = Math.min(...cent.map((q) => dist(p.lab, q)));
      if (m > bd) {
        bd = m;
        best = p;
      }
    }
    cent.push(best.lab);
  }
  let groups: number[] = [];
  for (let it = 0; it < 8; it++) {
    groups = px.map((p) => {
      let gi = 0;
      let gd = Infinity;
      cent.forEach((q, i) => {
        const dd = dist(p.lab, q);
        if (dd < gd) {
          gd = dd;
          gi = i;
        }
      });
      return gi;
    });
    for (let i = 0; i < K; i++) {
      const mine = px.filter((_, j) => groups[j] === i);
      if (mine.length) cent[i] = [0, 1, 2].map((a) => mine.reduce((s, p) => s + p.lab[a], 0) / mine.length);
    }
  }
  const out = cent
    .map((_, i) => {
      const mine = px.filter((_, j) => groups[j] === i);
      if (!mine.length) return null;
      const avg = [0, 1, 2].map((a) => mine.reduce((s, p) => s + p.rgb[a], 0) / mine.length);
      return { hex: toHex(avg[0], avg[1], avg[2]), n: mine.length };
    })
    .filter((v): v is { hex: string; n: number } => !!v)
    // 아주 적은 색(5% 미만)은 빼요: 로고 테두리가 바탕과 섞인 중간색 같은 것
    .filter((v, _, all) => all.length === 1 || v.n >= px.length * 0.05)
    .sort((a, b) => b.n - a.n);
  const kept: { hex: string; n: number }[] = [];
  for (const o of out) {
    const near = kept.find((k2) => dist(labOfHex(k2.hex), labOfHex(o.hex)) < MERGE);
    if (near) near.n += o.n;
    else kept.push(o);
    if (kept.length >= max) break;
  }
  return kept;
}

/** 글상자 · 도형 · 펜에 직접 지정한 색 (나온 차례대로, 똑같은 코드만 하나로) */
export function ownColors(items: BoardItem[], textOf: (it: TextItem) => TextItem): string[] {
  const out: string[] = [];
  const add = (c: string | null | undefined) => {
    const h = normHex(c);
    if (h && !out.includes(h)) out.push(h);
  };
  for (const it of items) {
    if (it.type === "shape") {
      const lineOnly = it.kind === "line" || it.kind === "arrow" || (it.kind === "free" && it.loops?.every((l) => l.open));
      if (lineOnly) add(it.color);
      else if (it.fillColor) add(it.fillColor);
      else if (!it.noLine) add(it.color);
    } else if (it.type === "ink" || it.type === "tape") add(it.color);
    else if (it.type === "text") add(textOf(it).color);
  }
  return out;
}

/** 사진 색 중 쓸 것: 지정한 색과 비슷하지 않은 것을 많은 것부터 4개까지 */
export function pickPhotoColors(cands: { hex: string; n: number }[], mine: string[], max = PHOTO_COLORS): string[] {
  const out: string[] = [];
  const all = [...cands].sort((a, b) => b.n - a.n);
  for (const c of all) {
    if (out.length >= max) break;
    const L = labOfHex(c.hex);
    if (mine.some((m) => dist(labOfHex(m), L) < NEAR_MINE)) continue;
    if (out.some((o) => dist(labOfHex(o), L) < MERGE)) continue;
    out.push(c.hex);
  }
  return out;
}

/** 글상자 → 글꼴 줄 (글꼴 · 굵기 · 크기 · 색이 같으면 한 줄) */
export function fontsOf(items: BoardItem[], textOf: (it: TextItem) => TextItem, plain: (t: string) => string): StyleFont[] {
  const out: StyleFont[] = [];
  for (const it of items) {
    if (it.type !== "text") continue;
    const t = textOf(it);
    const color = normHex(t.color) ?? "#171717";
    const f: StyleFont = { font: t.font, weight: t.weight, size: Math.round(t.size), color, sample: plain(t.text).trim().split("\n")[0].slice(0, 24) || "가나다 Abc" };
    if (!out.some((o) => o.font === f.font && o.weight === f.weight && o.size === f.size && o.color === f.color)) out.push(f);
  }
  return out;
}

const LOGO = /로고|logo|심볼|symbol|\bBI\b|\bCI\b|엠블럼|emblem/i;
export const looksLogo = (p: Pick, label: string) => LOGO.test([label, p.memo, p.topic, p.fileName, p.title].filter(Boolean).join(" "));

/** 대표 이미지: 작게 줄여서 따로 담아 둬요 (원본을 지워도 남게) */
export async function styleImageOf(blob: Blob, pickId: string, logo: boolean, origin?: SampleOrigin): Promise<StyleImage | null> {
  try {
    const bmp = await createImageBitmap(blob);
    const S = 640;
    const k = Math.min(1, S / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * k));
    const h = Math.max(1, Math.round(bmp.height * k));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const x = c.getContext("2d", { willReadFrequently: true });
    if (!x) return null;
    x.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const d = x.getImageData(0, 0, w, h).data;
    const tone = toneOf(d);
    const clear = !!tone;
    // 테두리가 거의 흰색(투명 PNG가 흰 바탕이 된 로고 · 흰 바탕 사진)이거나 아주 길쭉하면 통째로 보여요
    let edge = 0;
    let edgeWhite = 0;
    const step = Math.max(1, Math.round((w + h) / 120));
    const at = (xx: number, yy: number) => {
      const i = (yy * w + xx) * 4;
      edge++;
      if (Math.min(d[i], d[i + 1], d[i + 2]) >= 238 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) <= 14) edgeWhite++;
    };
    for (let xx = 0; xx < w; xx += step) {
      at(xx, 0);
      at(xx, h - 1);
    }
    for (let yy = 0; yy < h; yy += step) {
      at(0, yy);
      at(w - 1, yy);
    }
    const onWhite = edgeWhite / Math.max(1, edge) >= 0.9;
    const ratio = w / h;
    let src = c.toDataURL("image/webp", 0.85);
    if (!src.startsWith("data:image/webp")) src = c.toDataURL("image/png"); // 사파리 옛 버전
    return { src, ratio, fit: logo || clear || onWhite || ratio < 0.6 || ratio > 2.2 ? "contain" : "cover", logo: logo || undefined, clear: clear || undefined, light: tone === "light" || undefined, pickId, ...(origin ? { origin } : {}) }; // 🎁 예시 이미지면 출처도 (D174)
  } catch {
    return null;
  }
}

/** 이름: "모루 스타일 01" — 프로젝트 이름의 첫 낱말 (숫자 · "예시" 빼고, 길면 10자) */
export function styleName(project: string, taken: string[]): string {
  const word =
    project
      .replace(/^예시\s*·\s*/, "")
      .split(/\s+/)
      .find((w) => w && !/^\d+$/.test(w))
      ?.slice(0, 10) ?? "";
  const base = word ? `${word} 스타일` : "스타일 가이드";
  for (let n = 1; ; n++) {
    const name = `${base} ${String(n).padStart(2, "0")}`;
    if (!taken.includes(name)) return name;
  }
}

/** 700 → Bold 처럼 */
export const WEIGHT_NAMES: Record<number, string> = { 100: "Thin", 200: "ExtraLight", 300: "Light", 400: "Regular", 500: "Medium", 600: "SemiBold", 700: "Bold", 800: "ExtraBold", 900: "Black" };
export const weightName = (w: number) => WEIGHT_NAMES[Math.round(w / 100) * 100] ?? String(w);
