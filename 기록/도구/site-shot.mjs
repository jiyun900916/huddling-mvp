// 참고 사이트 사진 찍기 — PC 첫 화면 · PC 전체(최대 7000px) · 폰 첫 화면
// 쓰는 법: node site-shot.mjs <저장 폴더> <이름=주소> ...
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const [outDir] = process.argv.slice(2);
if (!outDir) throw new Error("주소와 저장 폴더를 넣어 주세요");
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
async function shot(name, clip) {
  const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 80, captureBeyondViewport: !!clip, ...(clip ? { clip } : {}) });
  writeFileSync(join(outDir, `${name}.jpg`), Buffer.from(data, "base64"));
  console.log("찍음", name);
}
// 쿠키 · 알림 창은 가장 덜 동의하는 쪽(거절 · 닫기)만 눌러요
const dismiss = () => js(`for (const el of document.querySelectorAll('button,[role=button]')) { const t=(el.textContent||'').trim().toLowerCase(); if (/^(reject|reject all|decline|deny|necessary only|only necessary|close|×|✕|dismiss|no thanks)$/.test(t)) { try{el.click()}catch{} } } return true;`);
try {
  for (const pair of process.argv.slice(3)) {
    const at = pair.indexOf("=");
    const nm = pair.slice(0, at), url = pair.slice(at + 1);
    try {
      await size({ ...PC, deviceScaleFactor: 1 });
      await go(url, 7000);
      await dismiss();
      await wait(800);
      await shot(`${nm}-pc-1-첫화면`);
      // 아래까지 한 번 내려서 늦게 뜨는 그림을 불러와요
      const H = await js(`let h=0; for(let i=0;i<40;i++){ window.scrollTo(0, i*800); await new Promise(r=>setTimeout(r,250)); h=document.documentElement.scrollHeight; if(i*800>h) break;} window.scrollTo(0,0); await new Promise(r=>setTimeout(r,600)); return document.documentElement.scrollHeight;`);
      await shot(`${nm}-pc-2-전체`, { x: 0, y: 0, width: 1440, height: Math.min(H || 900, 7000), scale: 0.5 });
      await size(PHONE);
      await go(url, 6000);
      await dismiss();
      await wait(600);
      await shot(`${nm}-phone-1-첫화면`);
    } catch (e) {
      console.log("못 찍음", nm, e.message);
    }
  }
} finally {
  ws.close();
  chrome.kill();
  await wait(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
