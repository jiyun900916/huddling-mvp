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
  cutout: { w: 1280, async go(page) { // 배경을 지운 사진을 크게 보며 막대의 [배경 지우기]까지
    const img = page.locator('[data-board-type="pick"]').filter({ has: page.locator('[aria-label*="크래프트"], [aria-label*="파우치"]') });
    const one = img.filter({ has: page.locator(`[aria-label*="${process.env.PIC ?? "지금 원두 파우치"}"]`) }).first(), r = await one.boundingBox();
    await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await page.waitForTimeout(700);
    await btn(page, "배경 지우기").first().click(); await page.locator('[data-cut][aria-busy="false"]').waitFor({ timeout: 60000 }); await page.waitForTimeout(500);
    await page.locator("[data-cut] button", { hasText: /^적용$/ }).click(); await page.waitForTimeout(2500);
    await page.getByRole("button", { name: /크기 고르기/ }).click(); await page.getByRole("menuitem", { name: /고른 것에 맞추기/ }).click(); await page.waitForTimeout(1500);
    for (let k = 0; k < 2; k++) { await btn(page, "축소").click(); await page.waitForTimeout(300); }
    const on = page.locator("button", { hasText: "배경 지우기" }).first(), a = await on.boundingBox(), v = await page.getByRole("region", { name: "보드", exact: true }).boundingBox(), q = await one.boundingBox();
    await page.mouse.move(v.x + 60, v.y + 200); await page.mouse.wheel(q.x + q.width / 2 - (a.x + a.width / 2), q.y - v.y - 12); await page.waitForTimeout(900);
    return { x: a.x + a.width / 2 - 340, y: a.y - 14, on, w: 680, all: true };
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
  const { x, y, on, w = W, all } = await s.go(page), r = await on.boundingBox();
  await page.evaluate(([l, t, bw, bh]) => { const e = document.createElement("i"); e.style.cssText = `position:fixed;z-index:9999;left:${l - bw / 2}px;top:${t - bh / 2}px;width:${bw}px;height:${bh}px;box-sizing:border-box;border:3px solid var(--color-yellow-500);border-radius:10px`; document.body.append(e); }, [r.x + r.width / 2, r.y + r.height / 2, all ? r.width + 8 : 36, all ? r.height + 8 : 36]);
  await page.mouse.move(5, 5); await page.waitForTimeout(400);
  if (process.env.FULL) await page.screenshot({ path: `${out}/full-${k}.png` });
  const png = (await page.screenshot({ clip: { x, y, width: w, height: (w * H) / W } })).toString("base64");
  const webp = await page.evaluate(async (d) => { const i = new Image(); i.src = "data:image/png;base64," + d; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; c.getContext("2d").drawImage(i, 0, 0); return c.toDataURL("image/webp", 0.86).split(",")[1]; }, png);
  fs.writeFileSync(`${out}/${k}.webp`, Buffer.from(webp, "base64")); fs.writeFileSync(`${out}/${k}.png`, Buffer.from(png, "base64")); console.log("✅", k, webp.length);
  await ctx.close();
}));
await b.close();
