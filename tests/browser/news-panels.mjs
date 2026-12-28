// 📣 새 소식 (D362): 저절로 안 뜨고 · 점 · 목록 · 버튼 옆 이름표 · 끄기 · 묻는 칸은 하나씩. node tests/browser/news-panels.mjs [그림 폴더]
import { chromium } from "playwright";
import { URL0 } from "./lib.mjs";
const out = process.argv[2] === "chrome" ? process.argv[3] : process.argv[2];
const b = await chromium.launch({ channel: "chrome" });
let bad = 0;
const ok = (n, v, more = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, more); };
const start = async (w, h, seen, extra = {}) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: "ko-KR", deviceScaleFactor: 2, hasTouch: w < 600 });
  await ctx.addInitScript(({ seen, extra }) => { if (seen && !localStorage.getItem("repick:news")) { localStorage.setItem("repick:news", seen); localStorage.setItem("repick:film-intro", "done"); localStorage.setItem("repick:tool-guide", "done"); for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v); } }, { seen, extra });
  const page = await ctx.newPage();
  const go = async (u = "/") => { await page.goto(URL0 + u, { waitUntil: "domcontentloaded" }); await page.locator("[data-app-side], [data-app-tabs], [data-board-tabs]").first().waitFor({ state: "attached", timeout: 60000 }); await page.waitForTimeout(1500); await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }); };
  const dot = () => page.locator("[data-news-dot]:visible").count();
  return { ctx, page, go, dot };
};
const pc = async () => {
  const { ctx, page, go, dot } = await start(1280, 800, "2026-12-mood");
  await go(); ok("PC: 들어와도 아무것도 안 뜸", !(await page.locator("[role=dialog], [data-news]").count())); ok("PC: 메뉴에 점", (await dot()) === 1);
  const b1 = page.getByRole("button", { name: /^새 소식/ }); if (out) await page.screenshot({ path: `${out}/n-pc-dot.png` });
  await b1.click(); const list = page.locator("[data-news]"); await list.waitFor(); await page.waitForTimeout(500);
  ok("PC: 소식 3개 · 그림 보임", (await list.locator("li").count()) === 3 && (await list.locator("img").evaluateAll((i) => i.every((x) => x.naturalWidth > 100)))); ok("PC: 열면 점이 없어짐", !(await dot()));
  if (out) await page.screenshot({ path: `${out}/n-pc-list.png` });
  await page.keyboard.press("Escape"); ok("PC: Esc로 닫고 누른 버튼으로", !(await list.count()) && (await b1.evaluate((e) => e === document.activeElement)));
  await b1.click(); await b1.click(); ok("PC: 다시 누르면 닫힘", !(await list.count()));
  await go("/?sample=moru"); await page.waitForURL(/drawer/, { timeout: 60000 }); const id = page.url().split("/drawer/")[1].split("?")[0];
  await go(`/drawer/${id}?view=board`); const tag = page.locator("[data-news-tag]"); await tag.first().waitFor({ timeout: 20000 }); ok("보드: ＋ 옆 이름표", /새 기능 · 보드 생성 5개까지/.test(await tag.first().innerText()));
  await page.getByRole("button", { name: /^(편집하기|옮기기 · 꾸미기)$/ }).first().click(); await page.waitForTimeout(800); await page.locator("[data-side-panel] [role=tab]", { hasText: "레이어" }).click(); await page.waitForTimeout(800);
  if (out) await page.screenshot({ path: `${out}/n-pc-board.png` });
  await page.getByRole("button", { name: "레이어 창으로 떼기" }).click(); await page.waitForTimeout(300);
  await page.getByRole("button", { name: "새 보드", exact: true }).click(); await page.waitForTimeout(1500); ok("보드: 써 보면 이름표가 없어짐", !(await tag.count()));
  await go(`/drawer/${id}?view=board`); ok("보드: 다시 와도 없음", !(await tag.count())); await ctx.close();
};
const phone = async () => {
  const { ctx, page, go, dot } = await start(390, 780, "2026-12-boards"); await go(); ok("폰: 못 쓰는 소식(창 떼기)만 있으면 점 없음", !(await dot())); await ctx.close();
  const p = await start(390, 780, "2026-12-mood"); await p.go(); ok("폰: [더 보기]에 점", (await p.dot()) === 1); if (out) await p.page.screenshot({ path: `${out}/n-ph-dot.png` });
  await p.page.getByRole("button", { name: /더 보기/ }).last().click(); await p.page.waitForTimeout(300); if (out) await p.page.screenshot({ path: `${out}/n-ph-more.png` }); await p.page.getByRole("menuitem", { name: /새 소식/ }).click(); const list = p.page.locator("[data-news]"); await list.waitFor(); await p.page.waitForTimeout(500);
  ok("폰: 소식 2개 (창 떼기 빠짐)", (await list.locator("li").count()) === 2); if (out) await p.page.screenshot({ path: `${out}/n-ph-list.png` });
  await list.getByRole("button", { name: "닫기" }).click(); ok("폰: 닫으면 [더 보기]로", await p.page.evaluate(() => /더 보기/.test(document.activeElement?.textContent ?? ""))); await p.ctx.close();
};
const rest = async () => {
  const n = await start(1280, 800, ""); await n.go(); ok("처음 온 사람: 점 · 창 없음", !(await n.dot()) && !(await n.page.locator("[role=dialog]").count())); await n.go(); ok("처음 온 사람: 다시 와도 점 없음", !(await n.dot())); await n.ctx.close();
  const o = await start(1280, 800, "2026-12-mood", { "repick:news-off": "1" }); await o.go(); ok("꺼 두면 점 없음", !(await o.dot()));
  await o.go("/?help=guide"); const sw = o.page.getByRole("switch", { name: /새 기능 표시/ }); await sw.click(); ok("다시 켜짐", (await sw.getAttribute("aria-checked")) === "true"); await o.go(); ok("꺼 둔 동안의 소식은 안 알림", !(await o.dot())); await o.ctx.close();
  // 💬 묻는 칸은 하나씩: 진짜 CSS에 묻는 칸을 셋 넣어 봐요
  const q = await start(1280, 800, "2026-12-mood"); await q.go();
  const see = (html) => q.page.evaluate((h) => { const d = document.createElement("div"); d.innerHTML = h; document.body.append(d); const r = [...d.querySelectorAll("[data-ask]")].filter((e) => getComputedStyle(e).display !== "none").map((e) => e.dataset.ask).join(); d.remove(); return r; }, html);
  const A = (n, t = "") => `<div data-ask="${n}" ${t}>${n}</div>`;
  ok("묻는 칸 셋 → 백업만", (await see(A(1) + A(2) + A(3, "data-toast"))) === "1"); ok("둘 → 앞의 것만", (await see(A(2) + A(3, "data-toast"))) === "2"); ok("하나면 그대로", (await see(A(3, "data-toast"))) === "3"); ok("저장 알림이 뜨면 기다림", (await see(A(3, "data-toast") + "<p data-toast>저장</p>")) === ""); await q.ctx.close();
};
await Promise.all([pc, phone, rest].map((f) => f().catch((e) => ok(f.name + " 멈춤", false, e.message.slice(0, 300)))));
await b.close();
console.log(bad ? `실패 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
