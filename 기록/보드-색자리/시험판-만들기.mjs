// 색 시험판 만들기: node 시험판-만들기.mjs → 시험판.html (사진까지 한 파일에)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import sharp from "sharp"; import { build } from "esbuild";
const H = path.dirname(fileURLToPath(import.meta.url)), R = path.join(H, "../.."), im = {};
for (const k of ["01", "03", "06", "04", "10", "20", "05", "08"]) im[k] = "data:image/webp;base64," + (await sharp(`${R}/public/samples/moru/${k}.webp`).resize(560, 560, { fit: "inside" }).webp({ quality: 84 }).toBuffer()).toString("base64");
const pal = (await build({ entryPoints: [`${H}/색이름.mjs`], bundle: true, format: "iife", globalName: "PAL", minify: true, charset: "utf8", write: false })).outputFiles[0].text;
const t = fs.readFileSync(`${H}/시험판-틀.html`, "utf8").replace("/*TOKENS*/", () => fs.readFileSync(`${R}/public/about/tokens.css`, "utf8")).replace("/*PALNAME*/", () => pal).replace("/*IMAGES*/{}", () => JSON.stringify(im));
fs.writeFileSync(`${H}/시험판.html`, t); console.log(Math.round(t.length / 1024) + "KB");
