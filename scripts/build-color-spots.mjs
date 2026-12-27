// 🎨 소개 화면 "색이 나온 자리" 그림 만들기 (2026-12-27): 사진마다 네 색이 있는 자리를 투명 그림 한 장(가로 4칸)으로
// 사진이나 색을 바꿨을 때만: node scripts/build-color-spots.mjs  → public/samples/moru/spots/*.webp
import fs from "node:fs";
import sharp from "sharp";
const COLORS = ["#19382C", "#4D2C21", "#E56926", "#FAF1DD"];
const LIMIT = [15, 15, 30, 13]; // 이만큼 비슷하면 같은 색 (Lab 거리)
const LIGHT = [0.45, 0.45, 0.35, 0.8]; // 그늘 · 햇빛 차이는 덜 따져요
const N = 480;
const lab = (rgb) => {
  const [r, g, b] = rgb.map((v) => ((v /= 255) > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92));
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
const want = COLORS.map((h) => lab([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))));
const dir = "public/samples/moru";
fs.mkdirSync(`${dir}/spots`, { recursive: true });
for (const f of ["01", "06", "10", "03"]) {
  const d = await sharp(`${dir}/${f}.webp`).resize(N, N, { fit: "cover" }).removeAlpha().raw().toBuffer();
  const out = Buffer.alloc(N * 4 * N * 4);
  for (let i = 0; i < N * N; i++) {
    const p = lab([d[i * 3], d[i * 3 + 1], d[i * 3 + 2]]);
    let own = -1, near = 1;
    want.forEach((t, j) => {
      const e = Math.hypot((p[0] - t[0]) * LIGHT[j], p[1] - t[1], p[2] - t[2]) / LIMIT[j];
      if (e < near) [near, own] = [e, j];
    });
    if (own >= 0) out[(Math.floor(i / N) * N * 4 + own * N + (i % N)) * 4 + 3] = 255;
  }
  // 칸마다 따로 부드럽게 (옆 칸으로 번지지 않게)
  const whole = sharp(out, { raw: { width: N * 4, height: N, channels: 4 } });
  const parts = await Promise.all(COLORS.map(async (_, j) => ({ left: j * N, top: 0, input: await whole.clone().extract({ left: j * N, top: 0, width: N, height: N }).blur(2.2).png().toBuffer() })));
  const r = await sharp({ create: { width: N * 4, height: N, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(parts).webp({ quality: 40, alphaQuality: 60 }).toFile(`${dir}/spots/${f}.webp`);
  console.log(f, Math.round(r.size / 1024) + "KB");
}
