// 🧪 브라우저 검사 한 번에 (D115)
//   node tests/browser/run.mjs            빠른 검사: 크롬 · 사파리 · 아이폰
//   node tests/browser/run.mjs all        모두: 여섯 가지 + 스티커
//   node tests/browser/run.mjs safari     하나만 (chrome edge firefox safari iphone android)
//   node tests/browser/run.mjs live       배포된 사이트로 빠른 검사 (all live 처럼 같이 써도 돼요)
import { spawnSync } from "node:child_process";
import path from "node:path";
import { RESULT } from "./where.mjs";

const NAMES = ["chrome", "edge", "firefox", "safari", "iphone", "android"];
const args = process.argv.slice(2);
const bad = args.filter((a) => !["all", "live", ...NAMES].includes(a));
if (bad.length) {
  console.log(`모르는 말이에요: ${bad.join(", ")} (쓸 수 있는 말: all, live, ${NAMES.join(", ")})`);
  process.exit(1);
}
const all = args.includes("all");
const picked = NAMES.filter((n) => args.includes(n));
const envs = all ? NAMES : picked.length ? picked : ["chrome", "safari", "iphone"];
const site = args.includes("live") ? "https://huddling-mvp-jet.vercel.app" : process.env.SITE || "http://localhost:3000";
try {
  await fetch(site);
} catch {
  console.log(`${site} 이 안 열려요. 먼저 npm run dev 로 앱을 켜 주세요.`);
  process.exit(1);
}

const jobs = [];
for (const n of envs) {
  jobs.push(["기본", "basic.mjs", n], ["필름통", "shelf.mjs", n]);
  if (all) jobs.push(["스티커", "stickers.mjs", n]);
}
if (all) jobs.push(["스티커 모두 풀기", "unpack.mjs", "chrome"]);

let failed = 0;
for (const [label, file, n] of jobs) {
  const r = spawnSync(process.execPath, [path.join(import.meta.dirname, file), n], { encoding: "utf8", timeout: 300_000, env: { ...process.env, SITE: site } });
  const lines = `${r.stdout ?? ""}\n${r.stderr ?? ""}`.split("\n");
  const ok = lines.filter((l) => /(^|\s)OK\s/.test(l)).length;
  const no = lines.filter((l) => /(^|\s)(FAIL|ERR)\s|PAGEERROR/.test(l));
  const broke = r.status !== 0 || !ok; // 검사가 중간에 멈춤
  if (no.length || broke) failed++;
  console.log(`${no.length || broke ? "❌" : "✅"} ${n} · ${label}: ${ok}개 통과${no.length ? ` · ${no.length}개 안 됨` : ""}${broke ? " · 검사가 중간에 멈췄어요" : ""}`);
  for (const l of no) console.log("   " + l.slice(0, 220));
  if (broke && !no.length) console.log("   " + lines.filter(Boolean).slice(-6).join("\n   ").slice(0, 600));
}
console.log(failed ? `\n${failed}가지를 살펴봐야 해요. 화면 사진은 ${RESULT} 에 있어요.` : "\n모두 통과했어요.");
process.exit(failed ? 1 : 0);
