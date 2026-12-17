// 🚀 Vercel 배포 기다리기 (D198-2): 푸시 전에 찍어 둔 사이트 모습이 바뀔 때까지 5초마다 확인하고, 진행 화면에 몇 초째인지 보여 줘요
//   node tests/browser/vercel-wait.mjs mark   → 푸시 전에 지금 모습 기억
//   node tests/browser/vercel-wait.mjs wait   → 바뀔 때까지 기다림 (최대 6분)
import fs from "node:fs";
import path from "node:path";
import { RESULT } from "./where.mjs";
import { setStage } from "./stage.mjs";
const SITE = "https://huddling-mvp-jet.vercel.app/";
const MARK = path.join(RESULT, "vercel-mark.txt");
const sig = async () => {
  const h = await (await fetch(SITE + "?v=" + Date.now(), { cache: "no-store" })).text();
  return [...h.matchAll(/\/_next\/static\/[^"']+/g)].map((m) => m[0]).sort().join("|");
};
const mode = process.argv[2];
if (mode === "mark") { fs.mkdirSync(RESULT, { recursive: true }); fs.writeFileSync(MARK, await sig()); console.log("📍 지금 사이트 모습 기억"); process.exit(0); }
const before = fs.existsSync(MARK) ? fs.readFileSync(MARK, "utf8") : "";
const t0 = Date.now();
setStage("vercel", "run", "새 버전 만드는 중 · 0초째");
while (Date.now() - t0 < 360_000) {
  await new Promise((r) => setTimeout(r, 5000));
  const sec = Math.round((Date.now() - t0) / 1000);
  let now = "";
  try { now = await sig(); } catch {}
  if (now && now !== before) { setStage("vercel", "ok", `새 버전 올라감 · ${sec}초 걸림`); console.log(`✅ Vercel 새 버전 올라감 (${sec}초)`); process.exit(0); }
  setStage("vercel", "run", `새 버전 만드는 중 · ${sec}초째 (보통 1~2분)`);
}
setStage("vercel", "bad", "6분이 지나도 안 바뀌었어요");
console.log("❌ 6분이 지나도 사이트가 안 바뀌었어요"); process.exit(1);
