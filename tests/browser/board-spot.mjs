// 🔭 보던 자리로 다시 열기 (D372): node tests/browser/board-spot.mjs chrome|android
import { openKeep, sampleBoard } from "./lib.mjs";
const [, , dev = "chrome"] = process.argv, phone = dev !== "chrome";
const { ctx, page, errs } = await openKeep(dev);
const W = (n) => page.waitForTimeout(n);
let bad = 0;
const ok = (name, v, more = "") => (console.log(v ? "✅" : "❌", name, more), v || bad++);
const at = () => page.evaluate(() => { const f = document.querySelector('[data-board-type="frame"]').getBoundingClientRect(), b = document.querySelector('[role=region][aria-label="보드"]').getBoundingClientRect(); return [f.left - b.left, f.top - b.top, f.width].map(Math.round); });
const near = (a, b, d = 4) => a.every((v, i) => Math.abs(v - b[i]) <= d);
const again = async () => { await page.reload(); await page.locator("[data-board-item]").first().waitFor(); await W(2500); };
await sampleBoard(page, false); await W(1500);
const first = await at(); await again();
ok("안 움직였으면 처음 화면 그대로", near(await at(), first), JSON.stringify([first, await at()]));
await page.getByRole("button", { name: "확대", exact: true }).or(page.locator('button[title^="확대"], button[aria-label^="확대"]')).first().click(); await W(400);
const b = await page.locator('[role=region][aria-label="보드"]').boundingBox();
await page.mouse.move(b.x + b.width / 2, b.y + 200); await page.mouse.wheel(0, 120); await W(1200);
const moved = await at(); ok("움직여짐", !near(moved, first), JSON.stringify(moved)); await again();
ok("보던 자리로 다시 열림", near(await at(), moved), JSON.stringify(await at()));
await page.getByRole("button", { name: "전체 보기", exact: true }).first().click(); await W(1500);
ok("[전체 보기] = 처음 화면", near(await at(), first), JSON.stringify(await at())); await again();
ok("그다음엔 처음 화면으로 열림", near(await at(), first), JSON.stringify(await at()));
if (!phone) {
  await page.mouse.move(b.x + b.width / 2, b.y + 200); await page.mouse.wheel(0, 120); await W(1200);
  await page.setViewportSize({ width: 820, height: 900 }); await again();
  ok("창 크기가 많이 달라지면 전체가 보이게", await page.evaluate(() => { const v = document.querySelector('[role=region][aria-label="보드"]').getBoundingClientRect(); return [...document.querySelectorAll("[data-board-item]")].every((e) => { const r = e.getBoundingClientRect(); return r.left >= v.left - 2 && r.right <= v.right + 2 && r.top >= v.top - 2 && r.bottom <= v.bottom + 2; }); }));
}
ok("오류 없음", !errs.length, errs[0] ?? "");
await ctx.close(); process.exit(bad ? 1 : 0);
