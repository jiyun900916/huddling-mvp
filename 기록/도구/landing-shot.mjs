// 대문(홈) 사진 찍기 — 처음 들어온 사람 화면을 PC · 폰으로, 첫 화면과 아래까지 전체를 찍어요.
// 쓰는 법: node landing-shot.mjs <주소> <저장 폴더> <이름>
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const [base, outDir, label] = process.argv.slice(2);
if (!base || !outDir) throw new Error("주소와 저장 폴더를 넣어 주세요");
mkdirSync(outDir, { recursive: true });
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9333 + Math.floor(Math.random() * 500);
const profile = join(tmpdir(), `repick-shoot-${Date.now()}`);
const chrome = spawn(CHROME, [`--headless=new`, `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", "--lang=ko-KR", "about:blank"], { stdio: "ignore" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await wait(200);
  }
  throw new Error("크롬을 켜지 못했어요");
}

const ws = new WebSocket(await target());
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let seq = 0;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
});
const send = (method, params = {}) =>
  new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
const js = async (expr) => (await send("Runtime.evaluate", { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true })).result?.value;

await send("Page.enable");
await send("Runtime.enable");

const PC = { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 3, mobile: true };
async function size(m) {
  await send("Emulation.setDeviceMetricsOverride", m);
  await send("Emulation.setTouchEmulationEnabled", { enabled: m.mobile });
}
async function go(url, ms = 5000) {
  await send("Page.navigate", { url });
  await wait(ms);
}
const shots = [];
async function shot(name, note) {
  const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  writeFileSync(join(outDir, `${name}.png`), Buffer.from(data, "base64"));
  shots.push({ name, note });
  console.log("찍음", name, note ?? "");
}
// 글자로 버튼 찾아 누르기 (없으면 false)
const click = (sel, text) =>
  js(`const el=[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.offsetParent!==null && e.textContent.trim().includes(${JSON.stringify(text)})); if(!el) return false; el.click(); return true;`);
// 예시를 만드는 로딩 표시(“만드는 중” · “%”)가 사라질 때까지 기다리기 (최대 40초)
async function waitLoaded() {
  for (let i = 0; i < 40; i++) {
    const busy = await js(`return [...document.querySelectorAll('body *')].some(e=>e.offsetParent!==null && e.children.length===0 && /만드는 중|불러오는 중|^\\d{1,3}%$/.test(e.textContent.trim()));`);
    if (!busy) return;
    await wait(1000);
  }
}
// 처음 오면 뜨는 안내 창 닫기 (닫기 버튼 · Esc)
async function closeIntro() {
  for (let i = 0; i < 3; i++) {
    const closed = await js(`const d=[...document.querySelectorAll('[role=dialog]')].find(e=>e.offsetParent!==null); if(!d) return false; const b=[...d.querySelectorAll('button')].find(x=>/닫기|close/i.test(x.getAttribute('aria-label')||'')||x.textContent.trim()==='×'||x.textContent.trim()==='닫기'); if(b) b.click(); else document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})); return true;`);
    if (!closed) return;
    await wait(700);
  }
}
const hideDev = () => js(`const s=document.createElement('style'); s.textContent='nextjs-portal,[data-nextjs-toast],#__next-build-watcher{display:none!important}'; document.head.append(s); return true;`);
async function full(name, note) {
  const h = await js(`return Math.ceil(document.documentElement.scrollHeight)`);
  const m = await js(`return {w:innerWidth}`);
  const cur = m.w > 600 ? PC : PHONE;
  await send("Emulation.setDeviceMetricsOverride", { ...cur, height: Math.min(h, 12000) });
  await wait(1500);
  await shot(name, note);
  await size(cur);
}
try {
  for (const [dev, tag] of [[PC, "pc"], [PHONE, "phone"]]) {
    await size(dev);
    await go(base + "/", 9000);
    await waitLoaded();
    await closeIntro();
    await hideDev();
    await js(`scrollTo(0,0); return true;`);
    await wait(800);
    await shot(`${tag}-1-첫화면`, "들어오자마자 보이는 화면");
    await full(`${tag}-2-전체`, "아래까지 전체");
  }
  writeFileSync(join(outDir, "shots.json"), JSON.stringify({ label, base, shots }, null, 2));
} finally {
  ws.close();
  chrome.kill();
  await wait(800);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
