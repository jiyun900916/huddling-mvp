// 📱 폰 · 폴더폰의 오른쪽 칸 (D349): node tests/browser/panel-fold.mjs [그림 둘 폴더]
// 폰 세로 = 움직이지 않는 아래 창 · 폰 가로와 펼친 폴더폰 = 붙이기와 떼기 · 접으면 다시 아래 창
import { openKeep, openMoru } from "./lib.mjs";
const out = process.argv[2] === "android" ? process.argv[3] : process.argv[2];
const { ctx, page, errs } = await openKeep("android");
const W = (n) => page.waitForTimeout(n);
let bad = 0;
const ok = (name, v, more = "") => (console.log(v ? "✅" : "❌", name, more), v || bad++);
const shot = (n) => out && page.screenshot({ path: `${out}/fold-${n}.png` });
await openMoru(page);
await page.getByRole("tab", { name: /보드/ }).first().tap();
await W(2000);
await page.getByRole("button", { name: "편집하기" }).first().tap();
await W(800);
await page.getByRole("button", { name: "디자인 시스템", exact: true }).first().tap();
await W(2500);
await page.getByRole("button", { name: "나중에" }).tap({ timeout: 2500 }).catch(() => {});
await page.getByRole("button", { name: "분위기 바꾸기", exact: true }).first().tap();
const mood = page.locator("[data-mood-pick]");
const win = page.locator('[data-float="mood"]');
await mood.waitFor();
await W(900);
ok("폰 세로: 아래 창이고 떼는 단추가 없음", (await mood.getAttribute("role")) === "dialog" && !(await page.getByRole("button", { name: /창으로 떼기/ }).count()));
await mood.getByRole("button", { name: /으로 칠하기$/ }).first().tap();
await W(500);
const picked = () => mood.getByRole("button", { name: /으로 칠하기$/ }).first().getAttribute("aria-pressed");
for (const [name, width, height] of [["폴더폰 펼침 세로", 690, 829], ["폴더폰 펼침 가로", 829, 690], ["폰 가로", 844, 390]]) {
  await page.setViewportSize({ width, height });
  await W(1200);
  ok(`${name}: 오른쪽 칸에 붙음 · 고른 색 그대로`, (await page.locator("#dock-panel [data-mood-pick]").count()) === 1 && (await picked()) === "true");
  await shot(`${width}-dock`);
  const b = await page.getByRole("button", { name: "분위기 창으로 떼기" }).boundingBox();
  ok(`${name}: 떼는 단추가 44px`, b.width >= 44 && b.height >= 44, `${b.width}×${b.height}`);
  await page.getByRole("button", { name: "분위기 창으로 떼기" }).tap();
  await W(900);
  const f = await win.boundingBox();
  ok(`${name}: 창이 화면 안에 있음`, f.x >= 0 && f.y >= 0 && f.x + f.width <= width && f.y + f.height <= height, JSON.stringify(f));
  await shot(`${width}-float`);
  ok(`${name}: 옆으로 넘치지 않음`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (width !== 844) await page.getByRole("button", { name: "분위기 오른쪽에 붙이기" }).tap();
}
await page.setViewportSize({ width: 412, height: 839 }); // 뗀 채로 접기
await W(1200);
ok("접으면 다시 아래 창 · 고른 색 그대로", !(await win.count()) && (await mood.getAttribute("role")) === "dialog" && (await picked()) === "true");
await shot("412");
ok("오류 없음", !errs.length, errs.slice(0, 2).join(" "));
console.log(bad ? `실패 ${bad}` : "모두 통과");
await ctx.close();
