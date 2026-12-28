// 🖼️ 가입 화면 왼쪽에 쓰는 리픽 실제 화면 찍기 (D352). 화면 모양이 크게 바뀌면 다시 돌려요
// 쓰기: SITE=http://localhost:3001 node tests/browser/loginshots.mjs → public/signup/*.webp
import { fileURLToPath } from "node:url"; import fs from "node:fs";
import { open, openMoru, SEEN_GUIDES, URL0 } from "./lib.mjs";
const OUT = fileURLToPath(new URL("../../public/signup/", import.meta.url));
const { b } = await open("chrome");
const ctx = await b.newContext({ viewport: { width: 1120, height: 760 }, deviceScaleFactor: 2, locale: "ko-KR" }); await ctx.addInitScript(SEEN_GUIDES);
const page = await ctx.newPage(); page.setDefaultTimeout(9000);
const plain = () => page.addStyleTag({ content: "nextjs-portal,[data-remote],[data-guestbar]{display:none!important}" });
const closeAll = async () => { for (let k = 0; k < 3 && (await page.getByRole("dialog").count()); k++) { await page.keyboard.press("Escape"); await page.waitForTimeout(500); } };
const save = async (n) => {
  await page.mouse.move(0, 0); await page.evaluate(() => document.activeElement?.blur()); await page.waitForTimeout(500);
  const png = (await page.screenshot()).toString("base64");
  const webp = await page.evaluate(async (s) => { const i = new Image(); i.src = "data:image/png;base64," + s; await i.decode(); const c = document.createElement("canvas"); c.width = 1680; c.height = 1140; const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(i, 0, 0, 1680, 1140); return c.toDataURL("image/webp", 0.86).split(",")[1]; }, png);
  fs.writeFileSync(OUT + n + ".webp", Buffer.from(webp, "base64")); console.log(n, Math.round(fs.statSync(OUT + n + ".webp").size / 1024) + "KB");
};
await page.goto(URL0); await page.waitForTimeout(2500); await closeAll(); await openMoru(page); await page.waitForTimeout(3000); await plain(); await save("items");
await page.getByRole("tab", { name: /보드/ }).first().click(); await page.locator("[data-board-item]").first().waitFor(); await page.waitForTimeout(2000); await save("board");
await page.getByRole("tab", { name: /일정/ }).first().click(); await page.waitForTimeout(2000); await save("cal");
await page.goto(URL0); await page.waitForTimeout(2500); await closeAll(); await plain();
const box = page.getByPlaceholder(/찾기|찾아|검색/).filter({ visible: true }).first(); await box.fill("오렌지"); await page.waitForTimeout(2000); await save("find");
await b.close();
