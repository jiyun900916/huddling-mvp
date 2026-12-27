// 🎨 app/tokens.css → 소개 페이지 토큰 + 문서 표 + 가이드 목록 (D332). 손으로 고치지 말고 `npm run tokens` (dev · build 때도 저절로 돌아요)
//   node scripts/build-tokens.mjs --check  → 만들어 둔 것이 토큰과 같은지만 봐요
import fs from "node:fs";
import path from "node:path";
import { PAIRS, ROOT, contrast, readTokens } from "./tokens.mjs";

const { list, value } = readTokens();
const show = (t) => (t.raw.startsWith("var(") ? `\`${t.raw.slice(6, -1)}\` ${value(t.name)}` : `\`${t.raw}\``);
const table = (head, rows) => [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");

const about = `/* 자동으로 만든 파일이에요. 고치지 마세요 — 원본: app/tokens.css · 만들기: npm run tokens */\n:root {\n${list.map((t) => `  --${t.name}: ${t.raw};`).join("\n")}\n}\n`;

const groups = [...new Set(list.map((t) => t.group))];
const doc = groups
  .map((g) => `### ${g}\n\n${table(["토큰", "값", "쓰임"], list.filter((t) => t.group === g && !/--(line-height|font-weight)$/.test(t.name)).map((t) => {
    const lh = list.find((x) => x.name === `${t.name}--line-height`)?.raw, fw = list.find((x) => x.name === `${t.name}--font-weight`)?.raw;
    return [`\`--${t.name}\``, show(t) + (lh ? ` · 줄 높이 ${lh}${fw ? ` · 굵기 ${fw}` : ""}` : ""), t.use];
  }))}`)
  .join("\n\n");
const ratio = table(["자리", "글자 · 선", "바탕", "대비", "기준"], PAIRS.map(([n, a, b, min]) => {
  const r = contrast(value(a), value(b));
  return [n, `\`--${a}\``, `\`--${b}\``, `${r.toFixed(2)} : 1${r < min ? " **모자람**" : ""}`, `${min} : 1`];
}));

const DOC = path.join(ROOT, "docs", "design-system.md");
const put = (text, key, body) => {
  const [a, b] = [`<!-- 자동:${key} 시작 -->`, `<!-- 자동:${key} 끝 -->`];
  if (!text.includes(a) || !text.includes(b)) throw Error(`docs/design-system.md에 ${a} 자리가 없어요`);
  return text.slice(0, text.indexOf(a) + a.length) + `\n\n${body}\n\n` + text.slice(text.indexOf(b));
};
// 가이드(/design)가 읽는 목록: 이름 · 값 · 쓰임 · 함께 쓰는 색 짝
const json = JSON.stringify({ note: "자동으로 만든 파일이에요. 원본: app/tokens.css", tokens: list.map((t) => ({ name: t.name, group: t.group, use: t.use, value: value(t.name), ref: t.raw.startsWith("var(") ? t.raw.slice(6, -1) : null })), pairs: PAIRS }, null, 1) + "\n";
const files = [
  [path.join(ROOT, "app", "design", "tokens.json"), json],
  [path.join(ROOT, "public", "about", "tokens.css"), about],
  [DOC, put(put(fs.readFileSync(DOC, "utf8"), "토큰", doc), "대비", ratio)],
];
let stale = 0;
for (const [file, body] of files) {
  const now = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  if (now.replace(/\r\n/g, "\n") === body) continue;
  stale++;
  if (process.argv.includes("--check")) console.log(`❌ ${path.relative(ROOT, file)}이 토큰과 달라요. npm run tokens`);
  else fs.writeFileSync(file, body), console.log(`🎨 ${path.relative(ROOT, file)} 다시 만들었어요`);
}
if (process.argv.includes("--check") && stale) process.exit(1);
