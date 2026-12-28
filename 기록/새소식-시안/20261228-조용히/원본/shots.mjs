// 시안용 사진: 진짜 화면에 새 표시만 그려 넣어요 (앱은 안 바꿔요)
import { createRequire } from "node:module";
import path from "node:path";
const require = createRequire(path.resolve("tests/browser/x.js"));
const { chromium } = require("playwright");
const out = process.argv[2];
const b = await chromium.launch({ channel: "chrome" });
const pc = { viewport: { width: 1280, height: 800 } }, ph = { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const real = () => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
const page = async (o, live, seed = {}) => { const c = await b.newContext(o); if (live) await c.addInitScript(real); await c.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); }, { "repick:start-samples": "1", ...seed }); const p = await c.newPage(); p.setDefaultTimeout(8000); await p.goto("http://localhost:3001/"); await p.addStyleTag({ content: "nextjs-portal{display:none}" }); return p; };
const shut = async (p) => { await p.waitForTimeout(1500); await p.getByRole("button", { name: /^(도움말 )?닫기$/ }).first().click().catch(() => {}); await p.waitForTimeout(400); };
const DOT = '<span style="width:8px;height:8px;border-radius:9px;background:#2563c9;flex:none"></span>';
await Promise.all([
  (async () => { const p = await page(pc, true, { "repick:news-off": "1" }); await p.waitForTimeout(3000); await p.screenshot({ path: `${out}/now-first.png` }); await shut(p); await p.screenshot({ path: `${out}/new-first.png` }); })(),
  (async () => { const p = await page(pc, true); await shut(p); await p.evaluate(() => localStorage.setItem("repick:news", "2026-12-boards")); await p.reload(); await p.addStyleTag({ content: "nextjs-portal{display:none}" }); await p.waitForTimeout(2500); await p.screenshot({ path: `${out}/now-back.png` });
    await p.evaluate((DOT) => { document.querySelector("[data-news]")?.remove(); const g = [...document.querySelectorAll("[data-app-side] button")].find((x) => /사용 가이드/.test(x.textContent)); const n = g.cloneNode(true); n.lastChild.textContent = " 새 소식"; n.querySelector("svg")?.replaceWith(Object.assign(document.createElement("span"), { innerHTML: '<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M4 8v4l8 3.5v-11z"/><path d="M12 7.5a3 3 0 0 1 0 5M6 12.5V16h2.5v-2.5"/></svg>', style: "display:inline-flex" })); n.insertAdjacentHTML("beforeend", `<span style="margin-left:auto;display:flex">${DOT}</span>`); n.dataset.mock = ""; g.before(n); }, DOT);
    await p.screenshot({ path: `${out}/new-back.png` });
    await p.evaluate(() => { const n = document.querySelector("[data-mock]"); n.style.background = "#DFEEFF"; const r = n.getBoundingClientRect(); document.body.insertAdjacentHTML("beforeend", `<div style="position:fixed;left:${r.right + 10}px;bottom:${innerHeight - r.bottom - 90}px;width:320px;background:#fff;border:1px solid #d9dfe8;border-radius:16px;box-shadow:0 10px 30px #1e2a4426;padding:16px;z-index:99"><b style="font-size:15px">새 소식</b>${[["칸을 창으로 떼기", "panels", "보드"], ["보드 여러 개", "boards", "보드"]].map(([t, i], k) => `<div style="display:flex;gap:12px;align-items:center;margin-top:14px"><img src="/news/${i}.webp" style="width:104px;border-radius:8px;border:1px solid #d9dfe8"><div style="font-size:14px"><b>${t}</b><div style="color:#2563c9;margin-top:4px;font-size:13px">보러 가기 ›</div></div></div>`).join("")}</div>`); });
    await p.screenshot({ path: `${out}/new-open.png` }); })(),
  (async () => { const p = await page(ph, true, { "repick:news-off": "1" }); await shut(p); await p.evaluate(() => { const t = [...document.querySelectorAll("[data-app-tabs] button")].find((x) => /더 보기/.test(x.textContent)); t.style.position = "relative"; t.insertAdjacentHTML("beforeend", '<span style="position:absolute;top:6px;left:calc(50% + 10px);width:9px;height:9px;border-radius:9px;background:#2563c9;border:2px solid #fff;box-sizing:content-box"></span>'); }); await p.screenshot({ path: `${out}/new-phone.png` }); })(),
]);
await b.close();
