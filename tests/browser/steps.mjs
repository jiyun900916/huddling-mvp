// 🪜 몇 명이 어디까지 왔는지 (D358): 실제 사이트 주소인 척하고 개발 서버를 열어, 무엇을 몇 번 보내는지 봐요.
// /api/taps는 막아 두어서 진짜 통계에는 더해지지 않아요. node tests/browser/steps.mjs
import { chromium } from "playwright";
import { build } from "esbuild";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { rmSync } from "node:fs";
const LIVE = "https://huddling-mvp-jet.vercel.app";
const FROM = process.env.SITE ?? "http://localhost:3001";
let bad = 0;
const ok = (name, yes, more = "") => (console.log(`${yes ? "✅" : "❌"} ${name}${yes ? "" : ` ${more}`}`), yes || bad++);

// 1) 받는 곳: 정해 둔 이름만, 40개씩
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const out = path.join(root, "tests/browser/.steps-route.mjs");
await build({ entryPoints: [path.join(root, "app/api/taps/route.ts")], bundle: true, format: "esm", platform: "node", outfile: out, alias: { "@": root }, logLevel: "error" });
const { POST } = await import(pathToFileURL(out).href);
rmSync(out);
const real = globalThis.fetch;
let rpc = [];
globalThis.fetch = async (_u, o) => (rpc.push(JSON.parse(o.body)), new Response(null, { status: 204 }));
const post = async (b) => ((rpc = []), (await POST(new Request("http://x/api/taps", { method: "POST", body: JSON.stringify(b) }))).status);
await post({ screen: "홈", device: "PC", taps: { "비밀 프로젝트": 2, 보드: 1 }, people: ["비밀 프로젝트", "보드"], steps: ["들어옴", "해킹"], today: "들어옴" });
ok("모르는 이름 · 단계는 안 보냄", !/비밀|해킹/.test(JSON.stringify(rpc)) && rpc[0].p_taps["단계 · 들어옴"] === 1 && rpc[0].p_taps["사람 · 보드"] === 1 && rpc[0].p_taps["오늘 · 들어옴"] === 1, JSON.stringify(rpc));
ok("예전 모양(taps만)도 받음", (await post({ screen: "소개", device: "폰", taps: { 브랜드: 1 } })) === 204 && rpc.length === 1);
ok("화면이 틀리면 거절", (await post({ screen: "x", device: "PC", steps: ["들어옴"] })) === 400 && !rpc.length);
await post({ screen: "홈", device: "폰", from: "스레드" });
ok("채널 이름은 받음", rpc[0]?.p_taps["유입 · 스레드"] === 1, JSON.stringify(rpc));
await post({ screen: "홈", device: "폰", from: "나쁜 글" });
ok("모르는 채널은 안 보냄", !rpc.length, JSON.stringify(rpc));
globalThis.fetch = real;

// 2) 보내는 곳
const browser = await chromium.launch({ channel: "chrome", args: ["--host-resolver-rules=MAP huddling-mvp-jet.vercel.app 127.0.0.1:9"] }) // 새어 나가도 진짜 사이트에는 안 닿게;
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.addInitScript(() => {
  Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
  try { localStorage.setItem("repick:news-off", "1"); } catch {}
});
let sent = [];
await context.route(`${LIVE}/**`, async (r) => {
  const u = new URL(r.request().url());
  if (u.pathname === "/api/taps" && r.request().method() === "POST") return sent.push(r.request().postDataJSON()), r.fulfill({ status: 204 });
  if (u.pathname.startsWith("/_vercel")) return r.fulfill({ status: 200, body: "" });
  const res = await r.fetch({ url: FROM + u.pathname + u.search, headers: { ...r.request().headers(), host: new URL(FROM).host, origin: FROM } }).catch(() => null);
  return res ? r.fulfill({ response: res }) : r.abort();
});
// 개발 서버는 이 연결이 되어야 화면이 움직여요
await context.routeWebSocket(/_next/, (ws) => {
  const to = new WebSocket(ws.url().replace(LIVE.replace("https", "wss"), FROM.replace("http", "ws")));
  to.binaryType = "arraybuffer";
  const wait = [];
  to.onopen = () => wait.splice(0).forEach((m) => to.send(m));
  to.onmessage = (e) => ws.send(typeof e.data === "string" ? e.data : Buffer.from(e.data));
  to.onerror = () => {};
  ws.onMessage((m) => (to.readyState === 1 ? to.send(m) : wait.push(m)));
  ws.onClose(() => to.close());
});
const page = await context.newPage();
page.setDefaultTimeout(8000);
page.on("pageerror", (e) => console.log("  화면 오류:", e.message.slice(0, 200)));
const steps = () => sent.flatMap((b) => b.steps ?? []);
const go = async (p = "/") => ((sent = []), await page.goto(LIVE + p, { waitUntil: "load" }), await page.waitForTimeout(3500));
const mark = (f) => page.evaluate(`(() => { const m = JSON.parse(localStorage.getItem("repick:steps")); (${f})(m); localStorage.setItem("repick:steps", JSON.stringify(m)); })()`);

await go();
ok("처음 열면 들어옴 한 번", steps().join() === "들어옴" && sent[0].today === "들어옴", JSON.stringify(sent));
await go();
ok("같은 날 다시 열면 안 보냄", !steps().length && !sent.some((b) => b.today), JSON.stringify(sent));
const from = () => sent.flatMap((b) => b.from ?? []).join();
await go("/?tour=board-mood&utm_source=threads&utm_medium=social&utm_campaign=x&utm_content=secret");
ok("홍보 링크로 오면 채널 이름만 한 번", from() === "스레드" && !/secret|social/.test(JSON.stringify(sent)), JSON.stringify(sent));
await go("/?utm_source=threads");
ok("같은 날 같은 채널은 다시 안 셈", !from(), JSON.stringify(sent));
await go("/?utm_source=my-secret");
ok("목록에 없는 채널은 안 보냄", !from() && !/secret/.test(JSON.stringify(sent)), JSON.stringify(sent));
await mark(`(m) => { m.first = m.day = "2026-01-01"; }`);
await go();
ok("다른 날이면 다시 옴 한 번", steps().join() === "다시 옴", JSON.stringify(sent));

const put = (n) => page.evaluate(async (n) => {
  const db = await new Promise((y, x) => { const q = indexedDB.open("repick"); q.onsuccess = () => y(q.result); q.onerror = () => x(q.error); });
  const t = db.transaction(["drawers", "picks"], "readwrite");
  const at = (d) => new Date(Date.now() - d * 864e5).toISOString();
  t.objectStore("drawers").put({ id: "mine1", name: "시험", createdAt: at(3), updatedAt: at(3), deletedAt: null });
  if (!n) t.objectStore("picks").clear();
  for (let i = 0; i < n; i++) t.objectStore("picks").put({ id: `p${i}`, type: "link", url: `https://example.com/${i}`, title: `t${i}`, memo: "", drawerIds: ["mine1"], createdAt: at(i), updatedAt: at(i), deletedAt: null });
  await new Promise((y) => (t.oncomplete = y));
  db.close();
}, n);
await put(1);
await go();
ok("내 프로젝트가 있으면 시작함", steps().join() === "시작함", JSON.stringify(sent));
await put(2);
await go();
ok("이틀 넘게 담았으면 사용자", steps().join() === "사용자", JSON.stringify(sent));
await mark(`(m) => { m.day = "2026-01-02"; }`);
await put(0); // 화면을 열 때는 빈 프로젝트로 (시험 자료는 모양이 덜 갖춰져서)
await go("/drawer/mine1");
ok("다음 날에는 오늘 · 사용자만", !steps().length && sent[0]?.today === "사용자", JSON.stringify(sent));
sent = [];
const board = page.getByRole("tab", { name: "보드" }).or(page.getByRole("link", { name: "보드", exact: true })).or(page.getByRole("button", { name: "보드", exact: true })).first();
await board.click({ timeout: 5000 }).catch(async (e) => (console.log((await page.locator("body").innerText()).slice(0, 600)), Promise.reject(e)));
await page.waitForTimeout(800);
ok("자료 화면에서 누르면 써 봄", steps().join() === "써 봄", JSON.stringify(sent));
const people = sent.flatMap((b) => b.people ?? []);
ok("누른 버튼은 사람 수에도 하루 한 번", people.length === 1, JSON.stringify(sent));
ok("보낸 것에 자료 · 번호가 없음", !/mine1|시험|example|p0/.test(JSON.stringify(sent)));

await page.evaluate(() => { localStorage.setItem("repick:record", "no"); localStorage.removeItem("repick:steps"); });
await go("/?utm_source=instagram");
ok("기록을 끄면 아무것도 안 보내고 안 적음", !sent.length && !(await page.evaluate(() => localStorage.getItem("repick:steps"))), JSON.stringify(sent));
await page.goto(`${LIVE}/?help=faq`);
await page.getByLabel("질문 검색").fill("이용 기록");
await page.locator("button, summary").filter({ hasText: "이용 기록을 모아요" }).first().click();
await page.getByRole("button", { name: "기록 허용" }).first().waitFor();
await page.getByRole("button", { name: "기록 허용" }).first().click();
await page.waitForTimeout(500);
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
await page.getByRole("button", { name: "기록 끄기" }).first().click();
ok("도움말에서 끄면 적어 둔 단계도 지움", !(await page.evaluate(() => localStorage.getItem("repick:steps"))));
await browser.close();
console.log(bad ? `❌ ${bad}개` : "모두 ✅");
process.exit(bad ? 1 : 0);
