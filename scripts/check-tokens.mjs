// 🎨 토큰 검사 (D332): npm run check:tokens — 브라우저 없이 1초면 끝나요
// 1) 함께 쓰는 색 짝의 대비  2) 문서 · 소개 페이지가 토큰과 같은지  3) 화면 코드에 토큰 색을 HEX로 또 적었는지 · 예전 색 이름이 남았는지
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { PAIRS, ROOT, contrast, readTokens } from "./tokens.mjs";

const { list, value } = readTokens();
const bad = [];
for (const [name, a, b, min] of PAIRS) {
  const r = contrast(value(a), value(b));
  if (r < min) bad.push(`대비가 모자라요: ${name} — ${a} / ${b} = ${r.toFixed(2)} (기준 ${min})`);
}
const sync = spawnSync(process.execPath, [path.join(ROOT, "scripts/build-tokens.mjs"), "--check"], { encoding: "utf8" });
if (sync.status) bad.push(sync.stdout.trim() || sync.stderr.trim());

// 사용자가 고르는 색(스티커 · 포스트잇 · 도형)과 로고 원본은 토큰이 아니에요
const CONTENT = /(Stickers|StickerTint|NoteTape|NoteColors|Decor|Shapes|SystemFace|StyleGuideFace|RepickMark|sampleProjects|ColorUses|DocFile)\.tsx?$/;
const hexes = new Set(list.map((t) => t.raw.toUpperCase()).filter((v) => /^#[0-9A-F]{6}$/.test(v) && v !== "#FFFFFF"));
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(dir, e.name)] : []));
for (const file of [...walk(path.join(ROOT, "components")), ...walk(path.join(ROOT, "app"))]) {
  const where = path.relative(ROOT, file);
  fs.readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    if (!CONTENT.test(file)) for (const h of line.match(/#[0-9a-fA-F]{6}\b/g) ?? []) if (hexes.has(h.toUpperCase())) bad.push(`토큰 색을 또 적었어요: ${where}:${i + 1} ${h}`);
    const old = line.match(/\b(?:bg|text|border|ring|outline|accent|divide)-(?:ink|neutral-\d+|sky-\d+|slate-\d+)\b/);
    if (old && !CONTENT.test(file)) bad.push(`예전 색 이름이에요: ${where}:${i + 1} ${old[0]}`);
    if (/\b(?:disabled|has-\[:disabled\]):opacity-/.test(line)) bad.push(`비활성을 흐리게 만들었어요 (disabled만 주면 공통 규칙이 실버로 바꿔요): ${where}:${i + 1}`);
    if (/\bbg-(?:disabled|silver-\d+)\b/.test(line)) bad.push(`실버는 비활성 전용이에요: ${where}:${i + 1}`);
    if (/\bbg-(brand|yellow)-500\b/.test(line) && /\btext-white\b/.test(line.match(/"[^"]*\bbg-(?:brand|yellow)-500\b[^"]*"/)?.[0] ?? "")) bad.push(`연보라 · 노랑 위 흰 글자예요: ${where}:${i + 1}`);
  });
}
console.log(bad.length ? bad.map((x) => `❌ ${x}`).join("\n") : `✅ 토큰 ${list.length}개 · 색 짝 ${PAIRS.length}개 모두 기준을 넘어요. 문서와 소개 페이지도 같아요`);
process.exit(bad.length ? 1 : 0);
