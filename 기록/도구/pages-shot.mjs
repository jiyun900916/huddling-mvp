// 리픽 화면 기록 — 화면마다 PC · 폰 사진을 찍어 "어디까지 만들었는지" 남겨요.
// 쓰는 법: node pages-shot.mjs <주소> <저장 폴더> <이름>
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
  const cur = (await js(`return innerWidth`)) > 600 ? PC : PHONE;
  await send("Emulation.setDeviceMetricsOverride", { ...cur, height: Math.min(h, 14000) });
  await wait(1500);
  await shot(name, note);
  await size(cur);
  await wait(500);
}
const top = async () => { await js(`scrollTo(0,0); return 1`); await wait(600); };
const esc = () => js(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})); document.activeElement?.blur?.(); return 1`);
const clickSel = (sel) => js(`const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.offsetParent!==null); if(!e) return false; e.click(); return true;`);
async function safe(name, fn) { try { await fn(); } catch (e) { console.log("건너뜀", name, e.message); } }

try {
  for (const [dev, d] of [[PC, "PC"], [PHONE, "폰"]]) {
    const n = (k, t) => `${k}-${t}-${d}`;
    await size(dev);
    // ── 홈
    await go(base + "/", 9000);
    await waitLoaded(); await closeIntro(); await hideDev(); await top();
    await shot(n("01", "홈-첫화면"), "처음 들어온 사람 화면");
    await full(n("02", "홈-전체"), "홈 아래까지");
    await safe("찾기", async () => {
      await js(`const i=[...document.querySelectorAll('input')].find(e=>e.offsetParent!==null && /찾기/.test(e.placeholder||'')); if(!i) return false; i.focus(); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(i,'오렌지'); i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); return true;`);
      await wait(2500);
      await shot(n("03", "홈-찾기-오렌지"), "검색: 오렌지");
    });
    await go(base + "/", 5000); await closeIntro();
    await safe("묶음 보기", async () => {
      if (await click("button", "묶음 보기")) { await wait(1500); await full(n("04", "홈-묶음보기"), "예시 프로젝트 묶음 보기"); }
    });
    const href = await js(`const a=[...document.querySelectorAll('a[href^="/drawer/"]')]; const m=a.find(x=>x.textContent.includes('모루'))||a[0]; return m? m.getAttribute('href'):null;`);
    if (dev === PC) await safe("백업 메뉴", async () => { await go(base + "/", 5000); await closeIntro(); await top(); if (await click("button", "프로젝트 백업")) { await wait(800); await shot(n("05", "홈-백업메뉴"), "프로젝트 백업 메뉴"); } });
    if (dev === PHONE) await safe("폰 메뉴", async () => { await go(base + "/", 5000); await closeIntro(); await top(); const ok = await js(`const h=document.querySelector('header'); const b=h&&[...h.querySelectorAll('button')].filter(e=>e.offsetParent!==null).pop(); if(!b) return false; b.click(); return true;`); if (ok) { await wait(800); await shot(n("05", "홈-메뉴"), "폰 위쪽 메뉴(≡)"); } });
    // ── 리모컨 (오른쪽 아래 R)
    await safe("리모컨", async () => { await go(base + "/", 5000); await closeIntro(); if (await clickSel('[aria-label="프로젝트 리모컨"]')) { await wait(900); await shot(n("06", "리모컨-열림"), "오른쪽 아래 R 버튼 누른 모습"); } });
    // ── 소개 페이지
    await safe("소개", async () => { await go(base + "/about", 5000); await top(); await shot(n("07", "소개-첫화면"), "/about 리픽 소개"); await full(n("08", "소개-전체"), "/about 전체"); });
    if (!href) continue;
    // ── 프로젝트
    await go(base + href, 6000); await hideDev(); await closeIntro(); await top();
    await shot(n("10", "프로젝트-자료"), "모루 커피 리뉴얼 · 자료 탭");
    await full(n("11", "프로젝트-자료-전체"), "자료 탭 아래까지");
    await safe("추가하기", async () => { await top(); if (await click("button", "추가하기")) { await wait(900); await shot(n("12", "프로젝트-추가하기메뉴"), "추가하기 메뉴"); await esc(); } });
    await safe("자료 열기", async () => {
      await go(base + href, 5000); await closeIntro();
      const ok = await js(`const t=[...document.querySelectorAll('[data-pick-id]')].find(e=>e.offsetParent!==null); if(!t) return false; t.scrollIntoView({block:'center'}); (t.querySelector('button,img')||t).click(); return true;`);
      if (ok) { await wait(1500); await shot(n("13", "자료-열어보기"), "자료 하나 눌러 연 모습"); }
    });
    await safe("시안 노트", async () => {
      await go(base + href, 5000); await closeIntro();
      if ((await click("button", "시안")) || (await click("button", "컨펌"))) {
        await wait(1500);
        await js(`const a=document.querySelector('article[data-note-id], article'); if(a) a.scrollIntoView({block:'center'}); return 1`);
        await wait(800);
        await shot(n("14", "시안-노트"), "시안만 보기 · 노트");
      }
    });
    await safe("보드", async () => {
      await go(base + href + "?view=board", 6000); await hideDev(); await closeIntro(); await top();
      await shot(n("15", "보드-보기"), "보드 탭");
      if (await click("button", "편집하기")) { await wait(1500); await shot(n("16", "보드-편집"), "보드 편집하기 누른 모습"); }
    });
    await safe("일정", async () => {
      await go(base + href + "?view=plan", 6000); await hideDev(); await closeIntro(); await top();
      await shot(n("17", "일정"), "일정 탭"); await full(n("18", "일정-전체"), "일정 탭 아래까지");
    });
    await safe("도움말", async () => {
      await go(base + href, 5000); await closeIntro();
      if (await clickSel('[aria-label="프로젝트 리모컨"]')) {
        await wait(700);
        const ok = await js(`const e=[...document.querySelectorAll('button,a')].find(e=>e.offsetParent!==null && /도움말|사용 방법/.test((e.getAttribute('aria-label')||'')+e.textContent)); if(!e) return false; e.click(); return true;`);
        if (ok) { await wait(1200); await shot(n("19", "도움말"), "도움말 창"); }
      }
    });
  }
  writeFileSync(join(outDir, "shots.json"), JSON.stringify({ label, base, shots }, null, 2));
} finally {
  ws.close();
  chrome.kill();
  await wait(800);
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
}
