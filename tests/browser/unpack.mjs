import { openKeep, sampleBoard } from "./lib.mjs";
import fs from "fs";
const n = process.argv[2] || "chrome";
const src = fs.readFileSync(new URL("../../components/OfficeStickers.tsx", import.meta.url), "utf8");
const defs = [...src.matchAll(/name: "(of-[a-z0-9]+)", label: "[^"]+", group: "[^"]+", w: (\d+), h: (\d+)/g)].map((m) => [m[1], +m[2], +m[3]]);
defs.push(["n2", 70, 70], ["la", 70, 70], ["date", 190, 100]);
if (process.env.LOOK > 1) defs.splice(0, defs.findIndex((d) => d[0] === "of-wtable")); console.log(defs.length);
const { ctx, page, errs } = await openKeep(n, process.env.SITE || "http://localhost:3000");
await page.setViewportSize({ width: 1700, height: 3300 });
await sampleBoard(page); await page.getByRole("button", { name: /^꾸미기 · 이미지/ }).first().click(); await page.getByRole("menuitemradio", { name: "스티커" }).click(); await page.locator("[data-dock-panel]").getByRole("button", { name: "급해요 붙이기" }).click(); await page.waitForTimeout(1500);
let x = 20, y = 20, row = 0; const items = defs.map(([name, w, h], i) => { if (x + w > 1000) { x = 20; y += row + 30; row = 0; } const it = { id: "q" + i, type: "sticker", name, x, y, w, h, rotate: i === 3 ? 12 : 0, z: i + 1, ...(i === 5 ? { flipX: true } : {}), ...(name === "of-todo" ? { checks: [0, 2] } : {}) }; x += w + 30; row = Math.max(row, h); return it; });
await page.evaluate((js) => new Promise((ok) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction("boards", "readwrite"); const s = t.objectStore("boards"); const q = s.getAll(); q.onsuccess = () => { const b = q.result[0]; b.items = JSON.parse(js); s.put(b); }; t.oncomplete = () => { r.result.close(); ok(); }; }; }), JSON.stringify(items));
await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction("picks", "readwrite"); t.objectStore("picks").getAll().onsuccess = (e) => e.target.result.slice(1).forEach((p) => t.objectStore("picks").delete(p.id)); t.oncomplete = () => { r.result.close(); ok(); }; }; }));
await page.reload(); await page.waitForTimeout(3500);
const b = page.getByRole("button", { name: "편집하기" }).first(); if (await b.isVisible()) await b.click();
const bd = page.getByRole("region", { name: "보드", exact: true });
await page.waitForTimeout(500); await bd.screenshot({ path: `u1-${n}.png` });
if (process.env.LOOK) { console.log(errs); await ctx.close(); process.exit(); }
for (let i = 0; i < defs.length; i++) { await page.locator(`[data-board-item="q${i}"] [role=button]`).first().focus(); await page.waitForTimeout(80); await page.getByRole("button", { name: /도형 풀기/ }).click(); await page.waitForTimeout(150); await page.keyboard.press("Escape"); await page.waitForTimeout(80); }
await page.waitForTimeout(3500); { const left = await page.locator('[data-board-type="sticker"]').count(); console.log(left ? "FAIL" : "OK  ", "스티커 모두 풀기 · 남은 스티커", left, "조각", await page.locator("[data-board-item]").count()); }
await page.mouse.move(5, 5); await bd.screenshot({ path: `u2-${n}.png` });
console.log(errs); await ctx.close();
