// 새 예시 보드 전체 모습 찍기 (확인용): node tests/browser/_boardfull.mjs <저장 파일>
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const pw = (() => { try { return require("playwright"); } catch { return require("C:/dev/huddling-mvp/tests/browser/node_modules/playwright"); } })();
const SITE = process.env.SITE ?? "http://localhost:3001";
const b = await pw.chromium.launch({ channel: "chrome" });
const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, locale: "ko-KR" });
await ctx.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
const page = await ctx.newPage();
await page.goto(SITE + "/?sample=moru");
await page.waitForURL(/\/drawer\//, { timeout: 90000 });
await page.waitForFunction(() => !document.body.innerText.includes("만드는 중"), null, { timeout: 90000 }).catch(() => {});
await page.waitForTimeout(2000);
await page.goto(page.url().split("?")[0] + "?view=board"); await page.waitForTimeout(4000);
// TIDY=그리드 처럼 주면 [편집하기] → [자동 정리] → 그 모양으로 정리한 뒤 찍어요
if (process.env.TIDY) {
  await page.getByRole("button", { name: /편집하기/ }).first().click(); await page.waitForTimeout(800);
  await page.getByRole("button", { name: /자동 정리/ }).first().click(); await page.waitForTimeout(600);
  await page.getByRole("menuitem", { name: new RegExp("^" + process.env.TIDY) }).first().click(); await page.waitForTimeout(5000);
  console.log(await page.locator("body").innerText().then((t) => (t.match(/자료 \d+개를 정리했어요[^\n]*/) || [""])[0]));
}
for (let i = 0; i < 3; i++) { await page.getByRole("button", { name: "축소", exact: true }).click(); await page.waitForTimeout(400); }
await page.waitForTimeout(1500);
await page.screenshot({ path: process.argv[2] });
await b.close();
