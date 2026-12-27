// 🎯 분위기 바꾸기: 사진에서 누른 물건만 바뀌어요 (D348): node tests/browser/mood-one.mjs chrome|iphone [그림 둘 폴더]
import { openKeep, openMoru } from "./lib.mjs";
const [, , dev = "chrome", out] = process.argv;
const { ctx, page, errs } = await openKeep(dev);
const phone = ["iphone", "android"].includes(dev);
const W = (n) => page.waitForTimeout(n);
const press = (l) => (phone ? l.tap() : l.click());
let bad = 0;
const ok = (name, v, more = "") => (console.log(v ? "✅" : "❌", name, more), v || bad++);
const shot = (n) => out && page.screenshot({ path: `${out}/mb-${dev}-${n}.png` });
await openMoru(page);
await press(page.getByRole("tab", { name: /보드/ }).first());
await W(2500);
await press(page.getByRole("button", { name: "편집하기" }).first());
await W(800);
await press(page.getByRole("button", { name: "디자인 시스템", exact: true }).first());
await W(3000);
await page.getByRole("button", { name: "나중에" }).click({ timeout: 2500 }).catch(() => {});
await press(page.getByRole("button", { name: "분위기 바꾸기" }).first());
const box = page.locator('[data-mood-pick][aria-label="분위기 바꾸기"]');
await box.waitFor();
await W(1500);
ok("처음엔 '바꿀 곳'이 없음", !(await box.getByRole("group", { name: "바꿀 곳" }).count()));
// 봉투 두 개와 컵이 있는 가로 사진 찾기
const find = () => page.evaluate(() => {
  for (const el of document.querySelectorAll("[data-board-item]")) {
    const img = el.querySelector("img");
    if (!img || Math.abs(img.naturalWidth / img.naturalHeight - 1.5) > 0.03) continue;
    const r = img.getBoundingClientRect();
    return { id: el.dataset.boardItem, x: r.left, y: r.top, w: r.width, h: r.height };
  }
});
// 그 사진에서 자리마다 지금 보이는 색
const colors = (id, spots) => page.evaluate(async ([id, spots]) => {
  const img = document.querySelector(`[data-board-item="${id}"] img`);
  await img.decode().catch(() => {});
  const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const x = c.getContext("2d"); x.drawImage(img, 0, 0);
  return spots.map(([u, v]) => [...x.getImageData(Math.round(u * c.width), Math.round(v * c.height), 1, 1).data].slice(0, 3));
}, [id, spots]);
const SPOTS = [[0.31, 0.25], [0.58, 0.25], [0.84, 0.76], [0.5, 0.93], [0.9, 0.47]]; // 누를 봉투 · 옆 봉투 · 컵 · 탁자 · 나무 선반
const moved = (a, b) => a.map((c, i) => Math.hypot(...c.map((v, k) => v - b[i][k])) > 25);
let p = await find();
if (p.y < 60 || p.y + p.h > page.viewportSize().height * (phone ? 0.4 : 0.95)) { await page.evaluate((id) => document.querySelector(`[data-board-item="${id}"]`).scrollIntoView({ block: "center" }), p.id).catch(() => {}); await W(600); p = await find(); }
const first = await colors(p.id, SPOTS);
await press(box.getByRole("button", { name: "스포이드로 바꿀 색 뽑기" }));
await W(500);
await shot("drop");
const at = [p.x + p.w * 0.31, p.y + p.h * 0.25];
if (phone) await page.touchscreen.tap(...at); else { await page.mouse.move(...at); await W(300); await page.mouse.click(...at); }
await box.getByRole("group", { name: "바꿀 곳" }).waitFor({ timeout: 8000 }).catch(() => {});
ok("사진을 누르면 [누른 물건만]이 켜짐", (await box.getByRole("button", { name: "누른 물건만" }).getAttribute("aria-pressed").catch(() => "")) === "true");
await press(box.getByRole("button", { name: /보틀 그린으로 칠하기|딥그린으로 칠하기/ }).first());
await box.getByText(/사진 1장이 바뀌어요/).waitFor({ timeout: 20000 }).catch(() => {});
await W(1200);
let now = moved(first, await colors(p.id, SPOTS));
ok("누른 봉투만 바뀜 (옆 봉투 · 컵 · 탁자 · 선반은 그대로)", now.join() === "true,false,false,false,false", now.join());
await shot("one");
await press(box.getByRole("button", { name: "비슷한 색 모두" }));
await W(6000);
now = moved(first, await colors(p.id, SPOTS));
ok("[비슷한 색 모두]는 옆 봉투까지, 탁자는 그대로", now[0] && now[1] && !now[3], now.join());
await shot("all");
await press(box.getByRole("button", { name: "누른 물건만" }));
await box.getByText(/사진 1장이 바뀌어요/).waitFor({ timeout: 15000 }).catch(() => {});
await W(800);
await press(box.getByRole("button", { name: "적용", exact: true }));
await W(1500);
now = moved(first, await colors(p.id, SPOTS));
ok("적용하면 그대로 남음", now.join() === "true,false,false,false,false", now.join());
await shot("done");
await press(page.getByRole("button", { name: "되돌리기" }).first());
await W(1500);
ok("되돌리면 원래 사진", !moved(first, await colors(p.id, SPOTS)).some(Boolean));
ok("오류 없음", !errs.length, errs.slice(0, 2).join(" "));
console.log(bad ? `실패 ${bad}` : "모두 통과");
await ctx.close();
