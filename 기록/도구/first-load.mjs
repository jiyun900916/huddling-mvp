// 처음 들어올 때 예시 3개를 만드는 시간 재기 — 느린 컴퓨터 · 느린 인터넷 흉내
// 쓰는 법: node first-load.mjs <주소> [CPU 느림 배수=6] [사진 저장 이름]
// 저장소는 엿보기만 하고 바로 닫아요 (열어 두면 앱이 저장소를 못 열고 기다려요)
// 잰 것: 첫 예시 · 세 예시 다 만든 시간, 화면이 굳은 가장 긴 시간과 굳은 시간 합 (50ms 넘는 긴 일)
import { spawn } from "node:child_process";
import { writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const [url, rateArg, shotName] = process.argv.slice(2);
const RATE = Number(rateArg ?? 6);
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9333 + Math.floor(Math.random() * 500);
const profile = join(tmpdir(), `repick-load-${Date.now()}`);
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=ko-KR", "about:blank"], { stdio: "ignore" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) {
  try {
    wsUrl = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === "page")?.webSocketDebuggerUrl;
  } catch {}
  if (!wsUrl) await wait(200);
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let seq = 0;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) (pending.get(m.id)(m), pending.delete(m.id));
});
const send = (method, params = {}) => new Promise((res, rej) => {
  const id = ++seq;
  pending.set(id, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result)));
  ws.send(JSON.stringify({ id, method, params }));
});
const js = async (expr) => (await send("Runtime.evaluate", { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true })).result?.value;

await send("Page.enable");
await send("Network.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
await send("Emulation.setCPUThrottlingRate", { rate: RATE });
// 느린 인터넷: 내려받기 10Mbps · 지연 60ms
await send("Network.emulateNetworkConditions", { offline: false, latency: 60, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8 });
// 자동 검사 표시를 끄고 (예시를 만들게), 긴 일 기록을 처음부터 켜요
await send("Page.addScriptToEvaluateOnNewDocument", { source: `
Object.defineProperty(navigator,'webdriver',{get:()=>false});
window.__long=[];window.__t0=performance.now();
try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__long.push([e.startTime,e.duration]);}).observe({type:'longtask',buffered:true});}catch{}
` });

const t0 = Date.now();
await send("Page.navigate", { url });
const count = () => js(`return await new Promise(r=>{const q=indexedDB.open('repick');q.onupgradeneeded=()=>q.transaction.abort();q.onerror=()=>r([0,0]);q.onsuccess=()=>{const db=q.result;db.onversionchange=()=>db.close();if(!db.objectStoreNames.contains('drawers')){db.close();return r([0,0]);}const tx=db.transaction(['drawers','settings']);const g=tx.objectStore('drawers').getAll();const k=tx.objectStore('settings').getAllKeys();tx.oncomplete=()=>{db.close();const s=g.result.filter(d=>d.sample&&!d.deletedAt);r([s.filter(d=>!d.building).length,s.length,k.result.filter(x=>String(x).startsWith('sampleRest:')).length])};tx.onerror=()=>{db.close();r([0,0,0])};};});`).catch(() => [0, 0]);
let first = null, all = null, full = null, shotTaken = false;
const marks = [];
for (let i = 0; i < 600; i++) {
  await wait(500);
  const [done, , rest] = (await count()) ?? [0, 0, 0];
  const sec = (Date.now() - t0) / 1000;
  if (done >= 1 && first == null) first = sec;
  if (shotName && !shotTaken && sec > Number(process.env.SHOT_AT ?? 6)) {
    // 만드는 도중의 화면 한 장
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(`${shotName}-도중.png`, Buffer.from(data, "base64"));
    shotTaken = true;
  }
  if (i % 10 === 0) marks.push(`${sec.toFixed(0)}초:${done}`);
  if (done >= 3 && all == null) all = sec;
  if (done >= 3 && !rest) { full = sec; break; } // 원본 사진 · 문서까지 다
}
// 원본으로 다 바뀌었는지: 그림이 아직 썸네일과 같은 크기인 예시 사진 수 · 문서 수
const swap = await js(`return await new Promise(r=>{const q=indexedDB.open('repick');q.onsuccess=()=>{const db=q.result;const g=db.transaction('picks').objectStore('picks').getAll();g.onsuccess=()=>{db.close();const p=g.result.filter(x=>x.origin&&!x.deletedAt);r({사진:p.filter(x=>x.kind==='image').length,아직썸네일:p.filter(x=>x.kind==='image'&&x.image.size===x.thumb.size).length,문서:p.filter(x=>x.kind==='file').length})}}})`).catch((e) => String(e));
console.log(JSON.stringify(swap));
const long = (await js(`return window.__long`)) ?? [];
const total = long.reduce((s, [, d]) => s + d, 0);
const max = long.reduce((m, [, d]) => Math.max(m, d), 0);
// 50ms 넘는 일 가운데 실제로 막은 시간(50ms 뺀 나머지)의 합 = Total Blocking Time
const tbt = long.reduce((s, [, d]) => s + Math.max(0, d - 50), 0);
const res = await send("Runtime.evaluate", { expression: "performance.getEntriesByType('resource').filter(r=>r.name.includes('/samples/')).reduce((s,r)=>s+r.transferSize,0)", returnByValue: true });
const when = await js(`const r=performance.getEntriesByType('resource');const by={};for(const e of r){const m=e.name.match(/\\/samples\\/(\\w+)\\//);if(!m)continue;const k=m[1];by[k]??=[1e9,0];by[k][0]=Math.min(by[k][0],e.startTime);by[k][1]=Math.max(by[k][1],e.responseEnd)}const js_=r.filter(e=>/\\.js/.test(e.name)).reduce((m,e)=>Math.max(m,e.responseEnd),0);const nav=performance.getEntriesByType('navigation')[0];return {예시받기:Object.fromEntries(Object.entries(by).map(([k,[a,b]])=>[k,(a/1000).toFixed(1)+'~'+(b/1000).toFixed(1)+'초'])),js받기끝:(js_/1000).toFixed(1),화면준비:(nav.domContentLoadedEventEnd/1000).toFixed(1),불러오기끝:(nav.loadEventEnd/1000).toFixed(1),긴일앞50초:+(window.__long.filter(([t])=>t<50000).reduce((s,[,d])=>s+d,0)/1000).toFixed(1)}`);
console.log(JSON.stringify(when));
if (process.env.LIST) console.log((await js(`return performance.getEntriesByType('resource').filter(e=>e.startTime<56000&&!e.name.includes('/samples/')).sort((a,b)=>b.duration-a.duration).slice(0,15).map(e=>(e.startTime/1000).toFixed(1)+'~'+(e.responseEnd/1000).toFixed(1)+' '+Math.round(e.transferSize/1024)+'KB '+e.name.replace(location.origin,'').slice(0,90)).join('\\n')`)));
console.log(JSON.stringify({ CPU느림: `${RATE}배`, 첫예시_초: first, 세예시_초: all, 원본까지_초: full, 가장긴멈춤_초: +(max / 1000).toFixed(2), 굳은시간합_초: +(tbt / 1000).toFixed(1), 긴일_개수: long.length, 긴일합_초: +(total / 1000).toFixed(1), 받은예시_MB: +(res.result.value / 1048576).toFixed(1), 흐름: marks.join(" ") }));
// 프로젝트 화면 여는 시간 (예시 하나 열기)
if (process.env.OPEN) {
  const id = await js(`return await new Promise(r=>{const q=indexedDB.open('repick');q.onsuccess=()=>{const db=q.result;const g=db.transaction('drawers').objectStore('drawers').getAll();g.onsuccess=()=>{db.close();r(g.result.find(d=>d.sample&&!d.deletedAt)?.id)}}})`);
  for (const view of ["", "?view=board"]) {
    const t1 = Date.now();
    await send("Page.navigate", { url: new URL(`/drawer/${id}${view}`, url).href });
    let shown = null;
    for (let i = 0; i < 120 && shown == null; i++) { await wait(250); if (await js(`return !!document.querySelector('main [role=tablist]')`).catch(() => false)) shown = (Date.now() - t1) / 1000; }
    console.log(JSON.stringify({ 프로젝트화면: view || "자료", 보이기까지_초: shown }));
  }
}
ws.close();
chrome.kill();
await wait(500);
try { rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(0);
