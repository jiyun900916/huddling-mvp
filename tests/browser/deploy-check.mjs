// 🚦 배포 전 검사 — 검사 전용 리픽을 따로 켜서 검사해요 (D198)
//   node tests/browser/deploy-check.mjs            지금 커밋(HEAD)을 검사
//   node tests/browser/deploy-check.mjs <커밋>      그 커밋을 검사
//   node tests/browser/deploy-check.mjs chrome     크롬만 (먼저 배포할 때 — 사파리 · 아이폰은 배포 뒤에)
//
// 1. 그 커밋을 사진 찍듯 따로 꺼내요 (C:\dev\repick-deploy-check — git worktree)
// 2. 거기서 빌드하고 http://localhost:3100 에 검사 전용 리픽을 켜요
// 3. 그 주소로 전체 검사 (크롬 · 사파리 · 아이폰) — 진행 막대를 묶음마다 보여 줘요
// 그동안 http://localhost:3000 에서 화면을 고쳐도 검사에는 영향이 없어요.
// 끝나면 검사 전용 리픽은 끄고, 꺼낸 폴더는 다음 검사 때 다시 써요.
// 📊 움직이는 진행 화면: node tests/browser/progress-server.mjs → http://127.0.0.1:3199
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../..");
const WT = path.resolve(ROOT, "../repick-deploy-check");
const PORT = 3100;
const BROWSERS = ["chrome", "safari", "iphone"];
const args = process.argv.slice(2);
const pick = args.filter((a) => BROWSERS.includes(a));
const rev = args.find((a) => !BROWSERS.includes(a)) || "HEAD";
const KO = { chrome: "크롬", safari: "사파리", iphone: "아이폰" };
const sh = (c, cwd = ROOT) => execSync(c, { cwd, stdio: "pipe", encoding: "utf8" }).trim();

const TOTAL = [["크롬 기본", 33], ["크롬 필름통", 59], ["사파리 기본", 33], ["사파리 필름통", 59], ["아이폰 기본", 33], ["아이폰 필름통", 57]].filter(([n]) => !pick.length || pick.some((b) => n.startsWith(KO[b])));
const ALL = TOTAL.reduce((a, [, n]) => a + n, 0);
const bar = (done) => {
  const p = Math.round((done / ALL) * 100);
  const w = 34, f = Math.round((p / 100) * w);
  return `${"█".repeat(f)}${"░".repeat(w - f)}  ${p}%  검사 ${done}/${ALL}`;
};
const log = (s) => console.log(s);

// 📊 진행 화면에 준비 단계도 보여요 (설치 · 빌드 중엔 검사 0개라 막대 대신 단계 이름)
import { RESULT } from "./where.mjs";
const START = Date.now();
const phase = (last) => { try { fs.mkdirSync(RESULT, { recursive: true }); fs.writeFileSync(path.join(RESULT, "progress.js"), `window.P=${JSON.stringify({ site: "http://localhost:3100", total: ALL, done: 0, last, groups: TOTAL.map(([name, total]) => ({ name, total, ok: 0, bad: 0, state: "wait" })), finished: null, at: Date.now(), start: START })};`); } catch {} };
phase("📸 검사할 커밋 꺼내는 중");
// 1. 커밋 꺼내기
const sha = sh(`git rev-parse --short ${rev}`);
log(`📸 검사할 커밋: ${sha} — ${sh(`git log -1 --format=%s ${rev}`)}`);
if (!fs.existsSync(WT)) sh(`git worktree add --detach "${WT}" ${sha}`);
else sh(`git checkout --detach --force ${sha}`, WT);
// 패키지는 이 폴더에 따로 설치해요 (Next 빌드는 폴더 밖 링크를 못 써요). 패키지 목록이 그대로면 다시 설치하지 않아요
const nm = path.join(WT, "node_modules");
try { if (fs.lstatSync(nm).isSymbolicLink()) fs.rmdirSync(nm); } catch {} // 예전 링크만 지워요 (원래 폴더 패키지는 그대로)
const lockNow = fs.readFileSync(path.join(WT, "package-lock.json"), "utf8");
const stamp = path.join(nm, ".repick-lock");
if (!fs.existsSync(stamp) || fs.readFileSync(stamp, "utf8") !== lockNow) {
  log("📦 검사 전용 리픽 패키지 설치 중… (처음 한 번 · 2~4분)");
  phase("📦 패키지 설치 중 (처음 한 번 · 2~4분)");
  execSync("npm ci --no-audit --no-fund", { cwd: WT, stdio: "ignore" });
  fs.writeFileSync(stamp, lockNow);
}

// 2. 빌드 · 켜기
log("🔨 검사 전용 리픽 빌드 중… (1~2분)");
phase("🔨 검사 전용 리픽 빌드 중 (1~2분)");
execSync("npx next build", { cwd: WT, stdio: "ignore" });
const server = spawn("npx", ["next", "start", "-p", String(PORT)], { cwd: WT, shell: true, stdio: "ignore" });
const stop = () => {
  try {
    if (process.platform === "win32") execSync(`taskkill /pid ${server.pid} /T /F`, { stdio: "ignore" });
    else server.kill();
  } catch {}
};
process.on("exit", stop);
const site = `http://localhost:${PORT}`;
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(site)).ok) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 1000));
}
log(`🟢 검사 전용 리픽: ${site}\n`);
phase("🟢 검사 전용 리픽 켜짐 — 검사 시작");

// 3. 전체 검사 — 묶음이 끝날 때마다 막대
let done = 0, failed = 0;
log(bar(0));
const run = spawn(process.execPath, [path.join(ROOT, "tests/browser/run.mjs"), ...pick], { cwd: ROOT, env: { ...process.env, SITE: site } });
let buf = "";
run.stdout.on("data", (d) => {
  buf += d;
  const lines = buf.split("\n");
  buf = lines.pop();
  for (const l of lines) {
    if (l.startsWith("   ")) { log(l); continue; } // ❌ 자세한 이유
    const m = l.match(/^(✅|❌) (\w+) · (\S+):/);
    if (!m) continue;
    const name = KO[m[2]] + " " + m[3];
    done += TOTAL.find(([n]) => n === name)?.[1] ?? 0;
    if (m[1] === "❌") failed++;
    log(`${m[1]} ${l.slice(2).trim()}`);
    log(bar(done));
  }
});
const code = await new Promise((r) => run.on("close", r));
stop();
log(failed || code ? `\n❌ ${failed}묶음을 살펴봐야 해요 — 배포하지 않아요` : `\n✅ 모두 통과 — 커밋 ${sha}를 배포해도 돼요`);
process.exit(failed || code ? 1 : 0);
