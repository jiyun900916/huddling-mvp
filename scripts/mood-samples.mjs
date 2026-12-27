// 🎨 대문 분위기 예시 사진 만들기 (2026-12-27): lib/mood.ts로 미리 칠해 두면 폰에서도 누르자마자 바뀌어요
// 쓰는 법: node --experimental-strip-types scripts/mood-samples.mjs
import fs from "node:fs";
import sharp from "sharp";
import { moodPixels } from "../lib/mood.ts";

const DIR = "public/samples/moru";
const GREEN = "#19382C";
const MOODS = {
  chestnut: { from: GREEN, to: "#5A3020", light: [-1, 2, 2] },
  sunset: { from: GREEN, to: "#D9602A", point: { from: "#E56926", to: "#FAF1DD" }, light: [0, 3, 4] },
  cream: { from: GREEN, to: "#E6CDAA", light: [2, 0, 1] },
};
fs.mkdirSync(`${DIR}/mood`, { recursive: true });
for (const f of ["06", "01", "03"]) {
  const { data, info } = await sharp(`${DIR}/${f}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const [name, mood] of Object.entries(MOODS)) {
    const { data: out } = moodPixels(new Uint8ClampedArray(data), info.width, info.height, mood);
    const made = await sharp(Buffer.from(out.buffer), { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 82 }).toFile(`${DIR}/mood/${f}-${name}.webp`);
    console.log(f, name, `${Math.round(made.size / 1024)}KB`);
  }
}
