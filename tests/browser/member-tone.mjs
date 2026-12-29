// 🎚 로그인 전 사진 보정 막대 (D376): 안내가 뜨고 값은 그대로, 전에 해 둔 보정은 [초기화]로 풀려요. PC 크롬
// 쓰기: SITE=http://localhost:3001 node tests/browser/member-tone.mjs (개발 서버 · 로그인하지 않은 새 창)
import { openKeep, openMoru } from "./lib.mjs";
const { ctx, page, errs } = await openKeep("chrome"); page.setDefaultTimeout(12000);
let bad = 0; const W = (n) => page.waitForTimeout(n), ok = (n, v, m = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, v ? "" : m); };
const btn = (n) => page.getByRole("button", { name: n, exact: true }).filter({ visible: true }).first();
await openMoru(page); await page.getByRole("tab", { name: /보드/ }).first().click(); await page.locator("[data-board-item]").first().waitFor(); await W(2500);
const id = page.url().match(/drawer\/([^/?#]+)/)[1];
// 내 프로젝트로 바꾸고, 노출을 30 올린 사진 도형 하나만 놓아요
const run = (id, mode) => page.evaluate(([id, mode]) => new Promise((done, no) => { const o = indexedDB.open("repick"); o.onerror = no; o.onsuccess = () => {
  const db = o.result, t = db.transaction(["drawers", "boards"], "readwrite"), bs = t.objectStore("boards"); let out = null;
  bs.openCursor().onsuccess = (e) => { const c = e.target.result; if (!c) return; if (String(c.key) === id) { const v = c.value;
    if (mode === "put") { const p = v.items.find((i) => i.type === "pick"); v.items = [{ id: "tone-1", type: "shape", kind: "rect", x: 100, y: 100, w: 400, h: 300, rotate: 0, z: 1, color: "#262626", size: 1, fill: true, fillColor: "#dddddd", imageFill: { pickId: p.pickId, fit: "fill", adjust: { exposure: 30 } } }]; c.update(v); }
    else out = v.items.find((i) => i.id === "tone-1")?.imageFill?.adjust ?? null; } else c.continue(); };
  if (mode === "put") { const ds = t.objectStore("drawers"), g = ds.get(id); g.onsuccess = () => { const { sample, ...d } = g.result; void sample; ds.put(d); }; }
  t.oncomplete = () => { db.close(); done(out); }; }; }), [id, mode]);
await run(id, "put"); await page.reload(); await page.locator('[data-board-item="tone-1"]').waitFor(); await W(2500);
if (await btn("편집하기").isVisible().catch(() => false)) await btn("편집하기").click(); await W(1000); await btn("나중에").click({ timeout: 1000 }).catch(() => {});
await page.keyboard.press("Escape"); const r = await page.locator('[data-board-item="tone-1"]').boundingBox(); await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await W(900);
const bar = page.getByRole("slider", { name: "노출" }).first(), fx = page.getByRole("region", { name: "효과" }); if (!(await fx.waitFor({ timeout: 2500 }).then(() => true, () => false))) await page.getByRole("tab", { name: /꾸미기/ }).first().click({ timeout: 2000 }).catch(() => {});

await btn("면").click(); await W(500);
await bar.waitFor(); const ask = page.getByRole("dialog", { name: /보정 · 효과는 로그인하면/ });
const face = () => page.getByRole("radio", { name: /^노출/ }).first().innerText();
ok("전에 해 둔 보정이 보임", (await face()).includes("+30"), await face());
await bar.scrollIntoViewIfNeeded(); const b = await bar.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + 20, { steps: 4 }); await page.mouse.up(); await W(500);
ok("막대를 끌면 안내", await ask.isVisible()); await page.keyboard.press("Escape"); await W(400);
ok("안내가 닫힘", !(await ask.count())); ok("값은 그대로", (await face()).includes("+30") && (await run(id, "get"))?.exposure === 30, await face());
await bar.focus(); await page.keyboard.press("ArrowUp"); await W(600); ok("키보드로도 안내", await ask.isVisible()); await page.keyboard.press("Escape"); await W(400); ok("키보드 뒤에도 값 그대로", (await face()).includes("+30"), await face());
await page.getByRole("button", { name: "초기화", exact: true }).first().click(); await W(1500); ok("원래대로는 누구나", !(await ask.count()) && !(await run(id, "get"))?.exposure);
ok("콘솔 오류 없음", !errs.filter((e) => !/vercel-scripts/.test(e)).length, errs[0]);
await ctx.close(); console.log(bad ? `❌ ${bad}개` : "모두 ✅"); process.exit(bad ? 1 : 0);
