// 실제 사이트 화면에 바꿀 모양을 입혀 찍어요 (사이트는 안 바뀌어요). tests/browser/videos 에 복사해서 실행
import { chromium } from "./vlib.mjs";
import { readFileSync } from "node:fs";
const dir = "C:/dev/huddling-mvp-words/기록/대문-시안/디자인비교";
const b = await chromium.launch({ channel: "chrome" });
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); p.setDefaultTimeout(20000); const W = (t) => p.waitForTimeout(t);
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
const esc = async () => { for (let i = 0; i < 4 && (await p.getByRole("dialog").count()); i++) { await p.keyboard.press("Escape"); await W(300); } };
const shot = (k) => p.screenshot({ path: `${dir}/${k}-시안.png` });
const css = () => p.addStyleTag({ content: `:root{--color-brand-500:#FFD84D!important}` });
// 프로젝트 위쪽: 한 줄 머리 + 탭 줄(오른쪽에 그 화면의 버튼)
const head = (view) => p.evaluate((view) => {
  const q = (s) => document.querySelector(s), btn = (t) => [...document.querySelectorAll("main button, main a")].find((e) => e.textContent.replace(/\s+/g, " ").trim().includes(t));
  const hide = (e) => e && (e.style.display = "none");
  hide(q('nav[aria-label="다른 예시"]'));
  const tabs = q('[aria-label="프로젝트 보기"]'), h = q("main h1").closest("header");
  const mine = btn("내 프로젝트 만들기"), ban = btn("예시 삭제")?.parentElement;
  h.style.alignItems = "center";
  const nm = q("main h1 button"); nm.insertAdjacentHTML("beforeend", ' <svg viewBox="0 0 20 20" style="display:inline;width:16px;height:16px;vertical-align:-1px" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8l5 5 5-5"/></svg>'); nm.style.overflow = "visible"; q("main h1").style.overflow = "visible"; q("main h1").style.maxWidth = "none";
  const add = btn("자료 추가") ;
  const right = document.createElement("div"); right.style.cssText = "margin-left:auto;display:flex;gap:8px;align-items:center;flex-shrink:0";
  if (mine) { mine.style.cssText = "background:#fff;color:#20242C;border:1px solid #DCE1E8;height:36px;font-size:13px;padding:0 14px"; right.append(mine); }
  let navy = add; if (!navy) { navy = document.createElement("button"); navy.textContent = "＋ 자료 추가"; navy.style.cssText = "border-radius:8px;font-weight:600"; }
  navy.style.cssText += ";background:#19212D;color:#fff;height:36px;font-size:13px;padding:0 16px;border-radius:8px"; right.append(navy);
  hide(ban);
  const info = q('[aria-label="프로젝트 정보 수정"]'), fold = q('[aria-label^="상세 정보"]'); hide(fold); hide(q("#project-details")); info.style.margin = "0"; hide(q("main header > span.mx-2")); right.append(info); h.append(right);
  const wide = [...h.children].find((c) => c.className.includes?.("min-h-6")); if (wide) wide.style.width = "auto";
  tabs.style.alignItems = "center"; const act = document.createElement("div"); act.style.cssText = "margin-left:auto;display:flex;gap:6px;align-items:center"; tabs.append(act);
  if (view === "자료") hide(btn("추가하기")?.parentElement);
  if (view === "보드") { for (const t of ["자동 정리", "무드보드", "디자인 시스템", "배경", "이미지로 내보내기", "편집"]) { const e = [...document.querySelectorAll("main button")].find((x) => x.textContent.trim().startsWith(t) && !act.contains(x) && !x.closest("[data-board-item]") && x.getBoundingClientRect().height > 20 && !tabs.contains(x)); if (e) { e.style.height = "34px"; act.append(e); } } }
}, view);
if (!process.argv[2]) { await p.goto("https://huddling-mvp-jet.vercel.app/", { waitUntil: "load" }); await W(4000); await esc(); await css(); await W(500); await shot("1홈"); }
await p.goto("https://huddling-mvp-jet.vercel.app/?sample=moru", { waitUntil: "load" }); await p.waitForURL(/drawer/); await W(4000); await esc(); const u = p.url().split("?")[0];
if (!process.argv[2]) { await css(); await head("자료"); await W(600); await shot("2자료"); }
await p.goto(u + "?view=board", { waitUntil: "load" }); await W(4500); await esc();
await p.locator("button", { hasText: "편집하기" }).first().evaluate((e) => e.click()); await W(1500); await esc(); await p.keyboard.press("Escape"); await W(500);
await css(); await head("보드");
await p.evaluate(() => {
  const box = document.querySelector("div.isolate.touch-none"); const bar = box.parentElement.previousElementSibling; if (bar) bar.style.display = "none";
  box.style.height = `${900 - box.getBoundingClientRect().top - 16}px`;
  const d = document.querySelector("#dock-panel"); if (d) { d.parentElement.parentElement.style.width = "64px"; d.style.display = "none"; }
  for (const e of document.querySelectorAll("[role=toolbar] [data-cell] button, [role=toolbar] [data-cell] button *")) if (parseFloat(getComputedStyle(e).fontSize) < 12 && e.textContent.trim()) e.style.fontSize = "12px";
  dispatchEvent(new Event("resize"));
}); await W(900);
await p.locator("button", { hasText: "전체 보기" }).first().evaluate((e) => e.click()); await W(900); await p.keyboard.press("Escape"); await W(400);
for (let i = 0; i < 9; i++) { const z = p.locator("button", { hasText: "전체 보기" }).first().locator("xpath=preceding::button[1]"); if (parseInt(await p.locator("text=/^\\d+%$/").first().textContent()) >= 45) break; await z.evaluate((e) => e.click()); await W(250); }
await p.mouse.move(700, 500); await p.mouse.wheel(0, -190); await W(300); await p.mouse.wheel(0, 0); await p.mouse.move(5, 5); await W(500); await shot("3보드");
console.log("보드 시작", await p.locator("div.isolate.touch-none").first().evaluate((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }), await p.locator("text=/^\\d+%$/").first().textContent());
if (process.argv[2] !== "board") { await p.goto(u + "?view=plan", { waitUntil: "load" }); await W(4000); await esc(); await css(); await head("일정");
await p.addStyleTag({ content: `.cursor-cell{background:#F3F5F8}.cursor-cell.bg-period{background:#fff!important}.cursor-cell.bg-selected{background:#DFEEFF!important}` });
console.log(await p.evaluate(() => { const o = []; for (const e of document.querySelectorAll("main *")) { if (getComputedStyle(e).fontSize !== "11px" || !e.textContent.trim()) continue; o.push(e.className.toString().slice(0, 90) + "|" + Math.round(e.getBoundingClientRect().height)); e.style.fontSize = "13px"; e.style.fontWeight = "500"; e.style.height = "20px"; } return [...new Set(o)]; }));
await W(500); await shot("4일정"); }
const q = await (await b.newContext({ viewport: { width: 1800, height: 640 } })).newPage();
for (const k of ["1홈", "2자료", "3보드", "4일정"]) {
  const im = (n) => `data:image/png;base64,${readFileSync(`${dir}/${k}-${n}.png`).toString("base64")}`;
  await q.setContent(`<body style="margin:0;padding:20px;background:#dfe3e8;font:600 22px sans-serif;display:grid;grid-template-columns:1fr 1fr;gap:16px"><div>실제 사이트<img src="${im("새디자인")}" style="width:100%;display:block;margin-top:8px"></div><div>시안<img src="${im("시안")}" style="width:100%;display:block;margin-top:8px"></div></body>`);
  await W(500); await q.screenshot({ path: `${dir}/시안비교-${k}.png` });
}
console.log("오류", errs); await b.close();
