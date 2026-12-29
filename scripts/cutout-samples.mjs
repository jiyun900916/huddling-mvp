// ✂️ 대문 05 체험 사진 만들기: 예시 보드에서 [배경 지우기]를 실제로 돌린 결과를 저장해요.
// 개발 서버를 켜고: SITE=http://localhost:3001 node scripts/cutout-samples.mjs
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { openKeep, sampleBoard } from "../tests/browser/lib.mjs";
const OUT = fileURLToPath(new URL("../public/samples/moru/cut", import.meta.url)); // lib.mjs가 실행 위치를 옮겨서 절대 주소로
fs.mkdirSync(OUT, { recursive: true });
const { ctx, page } = await openKeep("chrome");
await sampleBoard(page, true);
const r = await page.locator('[data-board-type="pick"]').filter({ has: page.locator('[aria-label*="지금 원두 파우치"]') }).first().boundingBox();
await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
await page.locator("button", { hasText: /^배경 지우기$/ }).first().click();
const box = page.locator("[data-cut]"), ready = () => page.locator('[data-cut][aria-busy="false"]').waitFor({ timeout: 60000 });
await ready();
for (const [mode, name] of [["물건만", "03"], ["그림자까지", "03-shadow"]]) {
  await box.locator("button", { hasText: mode }).first().click(); await page.waitForTimeout(1500); await ready();
  const [dl] = await Promise.all([page.waitForEvent("download"), box.getByRole("button", { name: "PNG로 내보내기" }).click()]);
  const info = await sharp(await dl.path()).webp({ quality: 86, alphaQuality: 95 }).toFile(`${OUT}/${name}.webp`);
  console.log("✅", name, info.width, info.height, info.size);
}
await ctx.close();
