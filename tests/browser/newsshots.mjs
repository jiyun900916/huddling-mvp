// 📣 새 기능 소식 그림 찍기 (D356): 진짜 화면 420×220 + 누를 곳에 노란 테두리. node tests/browser/newsshots.mjs <저장 폴더> [boards|panels]
// 개발 서버를 켜고 해요. 새 소식을 만들 때는 아래에 하나 더해요
import fs from "node:fs";
import { ENV, SEEN_GUIDES, URL0, sampleBoard } from "./lib.mjs";
const [out, only] = process.argv.slice(2);
const W = 420, H = 220;
const btn = (page, name) => page.getByRole("button", { name, exact: true });
const SHOTS = {
  boards: { w: 820, async go(page) {
    for (const n of ["시안 모음", "레퍼런스"]) {
      await btn(page, "새 보드").click(); await page.waitForTimeout(800); await page.keyboard.press("Escape");
      await page.locator("[data-board-tabs] button[aria-label$=' 관리']").last().click(); await page.getByRole("menuitem", { name: "이름 바꾸기" }).click();
      await page.getByRole("textbox", { name: "보드 이름" }).fill(n); await page.keyboard.press("Enter"); await page.waitForTimeout(500);
    }
    await page.getByRole("tab", { name: "전체 보드" }).click(); await page.waitForTimeout(1500);
    const t = await page.locator("[data-board-tabs]").first().boundingBox();
    await page.mouse.move(t.x + 300, t.y + 300); await page.mouse.wheel(0, 960); await page.waitForTimeout(900); // 사진이 보이게 조금 내려요
    const u = await page.locator("[data-board-tabs]").first().boundingBox();
    return { x: u.x, y: u.y, on: btn(page, "새 보드") };
  } },
  panels: { w: 1280, async go(page) {
    await page.locator("[data-side-panel] [role=tab]", { hasText: "레이어" }).click(); await page.waitForTimeout(1200);
    const on = btn(page, "레이어 창으로 떼기"), r = await on.boundingBox();
    return { x: r.x + r.width + 76 - 588, y: r.y - 24, on, w: 588 };
  } },
};
const [launch, opt] = ENV.chrome, b = await launch();
await Promise.all(Object.entries(SHOTS).filter(([k]) => !only || k === only).map(async ([k, s]) => {
  const ctx = await b.newContext({ ...opt, locale: "ko-KR", viewport: { width: s.w, height: 900 }, deviceScaleFactor: 3 });
  await ctx.addInitScript(SEEN_GUIDES);
  const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  await page.goto(URL0 + "/"); await page.waitForTimeout(2500);
  await btn(page, "도움말 닫기").click({ timeout: 2000 }).catch(() => {});
  await sampleBoard(page, true); await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const { x, y, on, w = W } = await s.go(page), r = await on.boundingBox();
  await page.evaluate(([l, t]) => { const e = document.createElement("i"); e.style.cssText = `position:fixed;z-index:9999;left:${l - 18}px;top:${t - 18}px;width:36px;height:36px;box-sizing:border-box;border:3px solid var(--color-yellow-500);border-radius:10px`; document.body.append(e); }, [r.x + r.width / 2, r.y + r.height / 2]);
  await page.mouse.move(5, 5); await page.waitForTimeout(400);
  if (process.env.FULL) await page.screenshot({ path: `${out}/full-${k}.png` });
  const png = (await page.screenshot({ clip: { x, y, width: w, height: (w * H) / W } })).toString("base64");
  const webp = await page.evaluate(async (d) => { const i = new Image(); i.src = "data:image/png;base64," + d; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; c.getContext("2d").drawImage(i, 0, 0); return c.toDataURL("image/webp", 0.86).split(",")[1]; }, png);
  fs.writeFileSync(`${out}/${k}.webp`, Buffer.from(webp, "base64")); fs.writeFileSync(`${out}/${k}.png`, Buffer.from(png, "base64")); console.log("✅", k, webp.length);
  await ctx.close();
}));
await b.close();
