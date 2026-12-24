// 예시 짐(public/samples/<예시>/pack.json) 만들기 — 예시 파일을 바꾸면 다시 돌려 주세요.
// 쓰는 법: (개발 서버를 켜 둔 채) node 기록/도구/sample-pack.mjs [주소=http://localhost:3001]
import { spawn } from "node:child_process";
import { writeFileSync, rmSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const base = process.argv[2] ?? "http://localhost:3001";
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9333 + Math.floor(Math.random() * 500);
const profile = join(tmpdir(), `repick-pack-${Date.now()}`);
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) {
  try { wsUrl = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === "page")?.webSocketDebuggerUrl; } catch {}
  if (!wsUrl) await wait(200);
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let seq = 0;
const pending = new Map();
ws.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) (pending.get(m.id)(m), pending.delete(m.id)); });
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, (m) => (m.error ? rej(new Error(m.error.message)) : res(m.result))); ws.send(JSON.stringify({ id, method, params })); });
const js = async (expr) => { const r = await send("Runtime.evaluate", { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? "오류"); return r.result.value; };

await send("Page.enable");
await send("Page.navigate", { url: `${base}/drafts/sample-pack` });
for (let i = 0; i < 120; i++) { if (await js(`return !!window.__packSample`).catch(() => false)) break; await wait(500); }
const keys = readdirSync("public/samples");
for (const key of keys) {
  const pack = await js(`return await window.__packSample(${JSON.stringify(key)})`);
  writeFileSync(`public/samples/${key}/pack.json`, JSON.stringify(pack));
  console.log(key, `사진 ${Object.keys(pack.img).length} · 문서 ${Object.keys(pack.doc).length}`, Math.round(JSON.stringify(pack).length / 1024) + "KB");
}
ws.close();
chrome.kill();
await wait(500);
try { rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(0);
