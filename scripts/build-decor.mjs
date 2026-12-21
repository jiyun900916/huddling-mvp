// 🎀 꾸밈 SVG → 앱 코드 (D295)
// public/decor/{tape,masking-tape,sticker,ribbon}/*.svg 를 읽어 lib/decor-art.ts 로 묶어요.
// 앱은 이 그림을 노트 사진 위 SVG 안에 그대로 넣어 그려요 (파일을 <img>로 붙이면 기울일 때 깨져서).
//   npm run decor  (npm run dev · npm run build 때도 저절로 돌아요)
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "public", "decor");
const OUT = path.join(ROOT, "lib", "decor-art.ts");
const KINDS = ["tape", "masking-tape", "sticker", "ribbon"];

const art = {};
for (const kind of KINDS) {
  const dir = path.join(SRC, kind);
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".svg")).sort()) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*\.svg$/.test(f)) throw Error(`이름 규칙에 안 맞아요 (영문 소문자 · 낱말 사이 -): ${kind}/${f}`);
    const svg = fs.readFileSync(path.join(dir, f), "utf8");
    const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
    if (!vb) throw Error(`viewBox="0 0 너비 높이"가 없어요: ${kind}/${f}`);
    const body = svg
      .replace(/^[\s\S]*?<svg[^>]*>/, "")
      .replace(/<\/svg>\s*$/, "")
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/>\s+</g, "><")
      .trim();
    if (/<script|on\w+=/i.test(body)) throw Error(`스크립트는 넣을 수 없어요: ${kind}/${f}`);
    art[`${kind}/${f.slice(0, -4)}`] = { w: +vb[1], h: +vb[2], body };
  }
}
const ts = `// ⚠️ 자동으로 만든 파일이에요 — 직접 고치지 말고 public/decor/ 의 SVG를 고친 뒤 \`npm run decor\`
// (scripts/build-decor.mjs, D295)
export const DECOR_ART: Record<string, { w: number; h: number; body: string }> = ${JSON.stringify(art, null, 2)};
`;
if (!fs.existsSync(OUT) || fs.readFileSync(OUT, "utf8") !== ts) fs.writeFileSync(OUT, ts);
console.log(`꾸밈 SVG ${Object.keys(art).length}개 → lib/decor-art.ts`);
