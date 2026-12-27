// 🧪 기능별 검사를 세 개씩 나란히 (2026-12-27): SITE=http://localhost:3005 node tests/browser/more.mjs [파일 이름,이름] [chrome|iphone]
// 기본 검사(run.mjs) 다음에 돌려요. 실패한 것만 자세히 보여 줘요
import { spawn } from "node:child_process";
import path from "node:path";
const BOTH = ["mood-one", "landing-film", "landing-filter", "landing-find", "search-words", "search-back", "search-count", "search-same", "search-ways", "todo-count", "boards", "board-out", "pick-send", "project-out", "share-files", "film-real", "nav-pick"];
const ONE = ["about-still", "news-panels", "board-continue"]; // board-continue 는 project-out 이 만든 파일을 써요
const [only, dev] = process.argv.slice(2);
const want = only && only !== "all" ? only.split(",") : null;
const list = [...BOTH.flatMap((f) => [[f, "chrome"], [f, "iphone"]]), ["panel-float", "chrome"], ["panel-fold", "android"], ["add-default", "iphone"], ["add-default", "android"]].filter(([f, e]) => (!want || want.includes(f)) && (!dev || dev === e));
const tail = ONE.filter((f) => (!want || want.includes(f)) && (!dev || dev === "chrome")).map((f) => [f, "chrome"]);
let bad = 0;
const run = ([f, e]) => new Promise((done) => {
  const t0 = Date.now();
  const c = spawn(process.execPath, [path.join(import.meta.dirname, `${f}.mjs`), ...(f === "about-still" ? [] : [e])], { env: process.env });
  let out = "";
  const timer = setTimeout(() => c.kill(), 240_000);
  c.stdout.on("data", (d) => (out += d));
  c.stderr.on("data", (d) => (out += d));
  c.on("close", (code) => {
    clearTimeout(timer);
    const no = out.split("\n").filter((l) => l.includes("❌"));
    const fail = code !== 0 || no.length > 0;
    if (fail) bad++;
    console.log(`${fail ? "❌" : "✅"} ${f} · ${e} (${Math.round((Date.now() - t0) / 1000)}초)${fail ? "\n   " + (no.length ? no : out.split("\n").slice(-8)).join("\n   ").slice(0, 900) : ""}`);
    done();
  });
});
const go = async (jobs) => { const q = [...jobs]; await Promise.all([0, 1, 2].map(async () => { while (q.length) await run(q.shift()); })); };
await go(list);
await go(tail);
console.log(bad ? `\n${bad}가지를 살펴봐야 해요` : "\n모두 통과했어요");
process.exit(bad ? 1 : 0);
