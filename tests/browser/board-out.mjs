// 📤 보드 내보내기 = 놓인 자리 그대로 다시 불러오기 · 이미지로 내보내기 = 통으로 한 장: node tests/browser/board-out.mjs chrome|iphone|android [사진 폴더]
import { openKeep, sampleBoard } from "./lib.mjs";
import fs from "node:fs";
const env = process.argv[2] ?? "chrome", P = process.argv[3];
const { ctx, page, errs } = await openKeep(env, process.env.SITE || "http://localhost:3001");
let bad = 0; const ok = (n, v, m = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, v ? "" : m); };
const row = () => page.evaluate(() => new Promise((res) => { const id = location.pathname.split("/").pop(); indexedDB.open("repick").onsuccess = (e) => { const g = e.target.result.transaction("boards").objectStore("boards").get(id); g.onsuccess = () => { e.target.result.close(); res(g.result); }; }; }));
const spots = (items) => items.map((it) => [it.type, it.x, it.y, it.w, it.h, it.z ?? 0, it.rotate ?? 0, it.hidden ?? false].join()).sort();
const agree = async () => { const b = page.getByRole("button", { name: /^확인 후/ }); await page.waitForTimeout(500); if (await b.isVisible().catch(() => false)) await b.click(); };
try {
  await sampleBoard(page); await page.waitForTimeout(800);
  const [f] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "보드 내보내기" }).click().then(agree)]);
  await f.saveAs("out.repick"); console.log(f.suggestedFilename(), fs.statSync("out.repick").size);
  if (P) await page.screenshot({ path: `${P}/o1-버튼-${env}.png` });
  const src = JSON.parse(fs.readFileSync("out.repick", "utf8")).board;
  await page.locator('input[aria-label="보드 파일 고르기"]').setInputFiles("out.repick");
  await page.waitForFunction(() => document.querySelectorAll("[data-board-tabs] [role=tab]").length === 2); await page.waitForTimeout(2000);
  const got = (await row()).more[0];
  const a = spots(src.items), b = spots(got.items), diff = a.filter((x, i) => x !== b[i]);
  ok(`불러온 보드의 자리 · 크기 · 순서가 모두 같음 (${a.length}개)`, a.length === b.length && !diff.length, `${a.length} ${b.length} ${diff.slice(0, 3).join(" / ")}`);
  ok("배경도 같음", (src.paper ?? null) === (got.paper ?? null));
  if (P) await page.screenshot({ path: `${P}/o2-불러옴-${env}.png` });
  await page.getByRole("button", { name: "이미지로 내보내기" }).click();
  const d = page.locator("[aria-modal=true]"); await d.waitFor(); await page.waitForTimeout(4000);
  if (P) await page.screenshot({ path: `${P}/o3-이미지창-${env}.png` });
  const [g] = await Promise.all([page.waitForEvent("download"), d.getByRole("button", { name: /저장|내려받기|다운로드/ }).last().click().then(agree)]);
  await g.saveAs("out.png"); const png = fs.readFileSync("out.png"); const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  console.log(g.suggestedFilename(), w, h); ok("이미지 한 장", png.toString("latin1", 1, 4) === "PNG" && w >= 1600);
  if (P) fs.copyFileSync("out.png", `${P}/o4-이미지-${env}.png`);
  ok("오류 없음", !errs.length, errs.slice(0, 3).join("\n"));
} catch (e) { bad++; console.log("❌ 멈춤", String(e).slice(0, 500)); if (P) await page.screenshot({ path: `${P}/o-멈춤-${env}.png` }); }
await ctx.close(); console.log(bad ? `실패 ${bad}` : "모두 통과"); process.exit(bad ? 1 : 0);
