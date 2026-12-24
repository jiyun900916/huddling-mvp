// 리픽 타임랩스 사진 찍기 — 컴퓨터에 있는 크롬을 화면 없이 켜서(헤드리스) 같은 화면을 같은 크기로 찍어요.
// 쓰는 법: node shoot.mjs <주소 예: http://localhost:3200> <저장 폴더> <시점 이름>
// 찍는 화면: 01 홈(PC) · 02 프로젝트 자료(PC) · 03 시안 노트(PC) · 04 보드(PC) · 05 홈(폰) · 06 보드(폰)
// 그 시점에 없는 화면은 건너뛰어요. 새로 설치하는 것 없이 Node 22에 든 WebSocket으로 크롬과 이야기해요.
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

try {
  // 01 홈 (처음 들어온 사람 화면 — 예시가 만들어질 시간을 줘요)
  await size(PC);
  await go(base + "/", 9000);
  await hideDev();
  await closeIntro();
  await waitLoaded();
  await wait(1500);
  await js("window.scrollTo(0,0); return 1");
  await shot("01-home-pc");

  // 02 프로젝트 — 예시 프로젝트 하나 열기 (모루 커피가 있으면 그것)
  let href = await js(`const a=[...document.querySelectorAll('a[href^="/drawer/"]')]; const m=a.find(x=>x.textContent.includes('모루'))||a.find(x=>x.textContent.trim().length>1)||a[0]; return m? m.getAttribute('href'):null;`);
  // 예전 버전: 예시가 저절로 안 생겨요 → 예시 버튼 · 카드를 눌러 만들어요
  if (!href) {
    const made = await js(`const els=[...document.querySelectorAll('button,a,[role=button]')].filter(e=>e.offsetParent!==null); const t=els.find(e=>/모루|카페 브랜딩|카페/.test(e.textContent)&&e.textContent.length<30)||els.find(e=>/예시 (드로어|프로젝트) ?만들기|예시 만들기/.test(e.textContent))||els.find(e=>/예시/.test(e.textContent)&&!/숨기|삭제|설정/.test(e.textContent)); if(!t) return false; t.click(); return true;`);
    if (made) {
      await wait(9000);
      await closeIntro();
      href = await js(`if(location.pathname.startsWith('/drawer/')) return location.pathname; const a=[...document.querySelectorAll('a[href^="/drawer/"]')]; const m=a.find(x=>x.textContent.includes('모루'))||a[0]; return m? m.getAttribute('href'):null;`);
      if (!href) { await go(base + "/", 5000); href = await js(`const a=[...document.querySelectorAll('a[href^="/drawer/"]')]; const m=a.find(x=>x.textContent.includes('모루'))||a[0]; return m? m.getAttribute('href'):null;`); }
    }
  }
  if (href) {
    await go(base + href, 6000);
    await hideDev();
    await shot("02-project-pc");
    // 03 시안 노트 (예전 이름: 컨펌 자료)
    const staged = (await click("button", "시안")) || (await click("button", "컨펌"));
    if (staged) {
      await wait(1500);
      const ok = await js(`const a=document.querySelector('article[data-note-id], article'); if(!a) return false; a.scrollIntoView({block:'center'}); return true;`);
      if (ok) {
        await wait(800);
        await shot("03-note-pc");
      }
    }
    // 04 보드
    await go(base + href, 5000);
    const board = (await js(`const t=[...document.querySelectorAll('[role=tab],button,a')].find(e=>e.offsetParent!==null && /^\S{0,3}\s?보드$/.test(e.textContent.trim())); if(!t){ location.href=location.pathname+'?view=board'; return true;} t.click(); return true;`)) ;
    if (board) {
      await wait(3500);
      await hideDev();
      await js(`const b=document.querySelector('[aria-label="보드"]'); if(b) b.scrollIntoView({block:'start'}); return 1`);
      await wait(600);
      await shot("04-board-pc");
    }
  }

  // 05 · 06 폰
  await size(PHONE);
  await go(base + "/", 5000);
  await hideDev();
  await closeIntro();
  await waitLoaded();
  await shot("05-home-phone");
  if (href) {
    await go(base + href, 5000);
    const board = await js(`const t=[...document.querySelectorAll('[role=tab],button,a')].find(e=>e.offsetParent!==null && /^\S{0,3}\s?보드$/.test(e.textContent.trim())); if(!t){ location.href=location.pathname+'?view=board'; return true;} t.click(); return true;`);
    if (board) {
      await wait(3500);
      await shot("06-board-phone");
    }
  }
  writeFileSync(join(outDir, "shots.json"), JSON.stringify({ label, shots }, null, 2));
} finally {
  ws.close();
  chrome.kill();
  await wait(500);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {}
}
