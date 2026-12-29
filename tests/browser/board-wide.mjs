// ↔️ 세로로 쌓인 채 저장된 보드도 넓은 화면에서는 옆으로 (D371): node tests/browser/board-wide.mjs [그림 둘 폴더]
import { openKeep, sampleBoard } from "./lib.mjs";
const [, , out] = process.argv;
const { ctx, page, errs } = await openKeep("chrome");
const W = (n) => page.waitForTimeout(n);
let bad = 0;
const ok = (name, v, more = "") => (console.log(v ? "✅" : "❌", name, more), v || bad++);
const box = () => page.evaluate(() => { const r = [...document.querySelectorAll('[data-board-type="pick"], [data-board-type="frame"], [data-board-type="style"]')].map((e) => e.getBoundingClientRect()); const p = [...document.querySelectorAll('[data-board-type="pick"]')].map((e) => e.getBoundingClientRect()); let hit = 0; p.forEach((a, i) => p.slice(i + 1).forEach((b) => (hit += a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1))); const w = Math.max(...r.map((v) => v.right)) - Math.min(...r.map((v) => v.left)), h = Math.max(...r.map((v) => v.bottom)) - Math.min(...r.map((v) => v.top)); return { ratio: +(w / h).toFixed(2), n: p.length, hit }; });
await page.setViewportSize({ width: 620, height: 900 });
await sampleBoard(page);
await page.getByRole("button", { name: "디자인 시스템", exact: true }).first().click(); await W(3500); // 칸 밖 위쪽에 하나 더 + 세로로 저장
await page.getByRole("button", { name: "나중에" }).click({ timeout: 1500 }).catch(() => {});
await page.keyboard.press("Escape"); await W(1500);
const was = await box(); if (out) await page.screenshot({ path: `${out}/wide-before.png` });
ok("좁은 화면은 세로로", was.ratio < 1, JSON.stringify(was));
await page.setViewportSize({ width: 1366, height: 768 }); await page.reload(); await W(5000);
const now = await box(); if (out) await page.screenshot({ path: `${out}/wide-after.png` });
ok("넓은 화면은 옆으로 · 겹치지 않음", now.ratio > 1.5 && now.n === was.n && now.hit <= was.hit, JSON.stringify(now));
// 놓을 곳 고르기: 상하좌우 + 대각선
const edit = async () => { await page.getByRole("button", { name: "편집하기" }).first().click(); await W(1200); await page.getByRole("button", { name: "나중에" }).click({ timeout: 800 }).catch(() => {}); };
await edit();
const where = (want) => page.evaluate((want) => { const f = document.querySelector('[data-board-type="frame"]').getBoundingClientRect(), t = document.querySelector('[data-board-type="style"]').getBoundingClientRect(), top = Math.min(f.top, t.top) + 2, bot = Math.max(f.bottom, t.bottom) - 2; const v = { left: 0, right: 0, up: 0, down: 0 }; for (const e of document.querySelectorAll('[data-board-type="pick"]')) { const r = e.getBoundingClientRect(); if (r.bottom <= top + 2) v.up++; else if (r.top >= bot - 2 && (want.length > 1 || r.right > f.left + 2 && r.left < f.right - 2 || want[0] === "down")) v.down++; else if (r.right <= f.left + 2) v.left++; else if (r.left >= f.right - 2) v.right++; } return v; }, want);
const WANT = { "위": ["up"], "아래": ["down"], "왼쪽": ["left"], "오른쪽": ["right"], "왼쪽 위": ["left", "up"], "오른쪽 위": ["right", "up"], "왼쪽 아래": ["left", "down"], "오른쪽 아래": ["right", "down"] };
await page.getByRole("button", { name: "자동 정리" }).first().click(); await W(300); // 고르는 동안 메뉴는 열려 있어요
const menu = page.getByRole("menu", { name: "정리할 모양" });
for (const [n, want] of Object.entries(WANT)) {
  await page.getByRole("group", { name: "디자인 시스템에서 자료 놓을 곳" }).getByRole("button", { name: n, exact: true }).click(); await W(1300);
  const v = await box(), w = await where(want);
  if (out) await page.screenshot({ path: `${out}/wide-${want.join("-")}.png` });
  ok(n, want.every((k) => w[k] > 0) && !v.hit && v.ratio > 1.2 && (want.length > 1 || Object.entries(w).every(([k, c]) => k === want[0] || !c)), JSON.stringify({ ...v, ...w }));
}
// 하나라도 직접 옮기면 그대로 있어야 해요
for (const [n, want] of Object.entries(WANT).slice(4)) {
  await menu.getByRole("button", { name: n, exact: true }).click(); await W(300);
  await menu.getByRole("button", { name: "모서리만" }).click(); await W(1200);
  const v = await box(), m = await page.evaluate(() => { const f = document.querySelector('[data-board-type="frame"]').getBoundingClientRect(), t = document.querySelector('[data-board-type="style"]').getBoundingClientRect(), top = Math.min(f.top, t.top) + 1, bot = Math.max(f.bottom, t.bottom) - 1; const r = [...document.querySelectorAll('[data-board-type="pick"]')].map((e) => e.getBoundingClientRect()).filter((r) => !(r.left >= f.left && r.right <= f.right && r.top >= f.top && r.bottom <= f.bottom)); return { left: r.every((r) => r.right <= f.left + 1), right: r.every((r) => r.left >= f.right - 1), up: r.every((r) => r.bottom <= top + 1), down: r.every((r) => r.top >= bot - 1) }; });
  if (out) await page.screenshot({ path: `${out}/corner-${want.join("-")}.png` });
  ok(`${n} 모서리만`, want.every((k) => m[k]) && !v.hit, JSON.stringify({ ...v, ...m }));
  await menu.getByRole("button", { name: "함께 채우기" }).click(); await W(300);
}
await page.keyboard.press("Escape"); await W(500);
const it = page.locator('[data-board-type="pick"]').last(), r = await it.boundingBox();
await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); await page.mouse.move(r.x + r.width / 2 + 60, r.y + r.height / 2 + 40, { steps: 6 }); await page.mouse.up(); await W(1500);
const at = () => page.evaluate(() => { const l = [...document.querySelectorAll('[data-board-type="pick"]')], f = document.querySelector('[data-board-type="frame"]').getBoundingClientRect(); return l.map((e) => { const r = e.getBoundingClientRect(); return [((r.left - f.left) / f.width) * 30, ((r.top - f.top) / f.width) * 30].map(Math.round).join(); }).sort().join(" "); });
const a = await at(); await page.setViewportSize({ width: 1366, height: 768 }); await page.reload(); await W(5000);
ok("옮긴 자리는 그대로", a === (await at()));
ok("오류 없음", !errs.length, errs[0] ?? "");
await ctx.close(); process.exit(bad ? 1 : 0);
