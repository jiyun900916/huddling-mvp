import { openKeep, sampleBoard } from "./lib.mjs";
const site = process.env.SITE || "http://localhost:3000";
for (const n of (process.argv[2] || "chrome").split(",")) {
  const { ctx, page, errs } = await openKeep(n, site);
  const ok = (name, v, x = "") => console.log(n, v ? "OK  " : "FAIL", name, x);
  try {
    const phone = /iphone|android/.test(n);
    if (!phone) await page.setViewportSize({ width: 1400, height: 1100 });
    await sampleBoard(page);
    const panelBtn = page.getByRole("button", { name: /^꾸미기 · 이미지/ }).first();
    if ((await panelBtn.getAttribute("tabindex")) === "-1" || !(await panelBtn.isVisible().catch(() => false))) { await page.getByRole("button", { name: /도구 막대|선택 \(V\)/ }).first().click(); await page.waitForTimeout(600); }
    await panelBtn.click(); await page.getByRole("menuitemradio", { name: "스티커" }).click(); await page.locator("[data-dock-panel]").getByRole("button", { name: "급해요 붙이기", exact: true }).click(); await page.waitForTimeout(1200);
    const put = async (items) => {
      await page.evaluate((js) => new Promise((ok) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction(["boards", "picks"], "readwrite"); const s = t.objectStore("boards"); const q = s.getAll(); q.onsuccess = () => { const b = q.result[0]; b.items = JSON.parse(js); s.put(b); }; t.objectStore("picks").getAll().onsuccess = (e) => e.target.result.slice(1).forEach((p) => t.objectStore("picks").delete(p.id)); t.oncomplete = () => { r.result.close(); ok(); }; }; }), JSON.stringify(items));
      await page.reload(); await page.waitForTimeout(3000); const b = page.getByRole("button", { name: "편집하기" }).first(); if (await b.isVisible()) await b.click(); await page.waitForTimeout(500); for (let z = page.getByRole("button", { name: "나중에" }); await z.count(); ) await z.first().click(); if (phone) { const hide = page.getByRole("button", { name: /도구 막대 숨기기|숨기기/ }).first(); if (await hide.isVisible()) await hide.click(); }
    };
    const get = async (id) => { await page.waitForTimeout(1100); return (await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const q = r.result.transaction("boards").objectStore("boards").getAll(); q.onsuccess = () => { ok(q.result.flatMap((b) => b.items)); r.result.close(); }; }; }))).find((s) => s.id === id); };
    const mid = async (loc) => { await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const st = (name, x, y, w, h, extra = {}) => ({ id: name, type: "sticker", name, x, y, w, h, rotate: 0, z: 2, ...extra });
    await put([st("of-agenda", 20, phone ? 300 : 60, 270, 230), st("of-book", 330, phone ? 300 : 60, 320, 270, { z: 3 }), st("of-month", 690, phone ? 300 : 60, 250, 250, { z: 4, date: "2026.12.13" })]);
    const it = (id) => page.locator(`[data-board-item="${id}"]`);
    // 표
    await it("of-agenda").locator("[role=button]").first().focus(); await page.waitForTimeout(300);
    if (!phone) { const [gx, gy] = await mid(it("of-agenda").locator('[data-grip="row-1"]')); await page.mouse.move(gx, gy); await page.mouse.down(); await page.mouse.move(gx, gy + 30, { steps: 5 }); await page.mouse.up(); let a = await get("of-agenda"); ok("줄 끌어 높이", a.rows?.[1] >= 60 && a.h > 250, JSON.stringify(a.rows) + " h" + a.h);
      const [cx, cy] = await mid(it("of-agenda").locator('[data-grip="col-0"]')); await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 20, cy, { steps: 5 }); await page.mouse.up(); a = await get("of-agenda"); ok("줄 끌어 너비", a.cols?.[0] >= 80, JSON.stringify(a.cols)); }
    await page.getByRole("button", { name: "▦ 칸 맞추기" }).click(); await page.waitForTimeout(300);
    await page.getByRole("button", { name: "모두 고르기" }).click(); await page.waitForTimeout(200);
    if (!phone) { await page.getByRole("button", { name: "높이 똑같이" }).click(); const a = await get("of-agenda"); ok("높이 똑같이", new Set(a.rows).size === 1, JSON.stringify(a.rows)); await page.screenshot({ path: `v1-${n}.png` }); await page.getByRole("button", { name: "고르기 풀기" }).last().click(); await it("of-agenda").locator('[data-cell="2"]').click(); await it("of-agenda").locator('[data-cell="4"]').click(); }
    await page.getByRole("button", { name: /^오른쪽 맞춤/ }).last().click(); let a = await get("of-agenda"); ok("칸 정렬", a.cells?.[2]?.a === "right" && a.cells?.[4]?.a === "right", JSON.stringify(a.cells));
    const h = page.getByLabel("줄 높이"); await h.fill("50"); await h.press("Enter"); a = await get("of-agenda"); ok("높이 숫자", a.rows?.[0] === 50 && a.rows?.[1] === 50, JSON.stringify(a.rows));
    await page.getByRole("button", { name: "＋ 줄" }).click(); a = await get("of-agenda"); ok("줄 넣기", a.rows.length === 5); await page.getByRole("button", { name: "− 줄" }).click(); a = await get("of-agenda"); ok("줄 빼기", a.rows.length === 4);
    await page.getByRole("button", { name: "끝", exact: true }).click();
    // 조각 색
    await page.getByRole("button", { name: "조각마다 색" }).click(); await page.waitForTimeout(300);
    const pick = async (loc, fx = 0.5, fy = 0.5) => { if (phone) { await loc.evaluate((e) => e.scrollIntoView({ block: "center" })); await page.waitForTimeout(400); } const b = await loc.boundingBox(); await page.mouse.click(b.x + b.width * fx, b.y + b.height * fy); await page.waitForTimeout(350); };
    const sw = async (label, color) => { await page.getByRole("button", { name: `${label} 색 ${color}`, exact: true }).first().click(); };
    await pick(it("of-agenda").locator('[data-word="2"] text').first()); await page.screenshot({ path: `v2-${n}.png` }); await sw("글씨", "빨강"); a = await get("of-agenda"); ok("글씨 하나 색", !!a.tints?.w2?.f && Object.keys(a.tints).length === 1, JSON.stringify(a.tints));
    await pick(it("of-agenda").locator("svg").first(), 0.6, 0.03); await sw("면", "초록"); a = await get("of-agenda"); ok("도형 하나 색", Object.keys(a.tints).length === 2, JSON.stringify(a.tints));
    await page.getByRole("button", { name: "글씨 모두" }).click(); await page.waitForTimeout(300); await sw("글씨", "보라"); a = await get("of-agenda"); ok("글씨 모두 색", Object.keys(a.tints).filter((k) => k[0] === "w").length === 9, Object.keys(a.tints).join());
    await page.getByRole("button", { name: "여러 개", exact: true }).click(); await pick(it("of-agenda").locator('[data-word="1"] text').first()); { const c0 = await page.locator("[data-prop-bar]").getByText(/^\d+개$/).textContent(); ok("여러 개: 또 누르면 빠짐", c0 === "8개", c0); await pick(it("of-agenda").locator('[data-word="1"] text').first()); const c1 = await page.locator("[data-prop-bar]").getByText(/^\d+개$/).textContent(); ok("여러 개: 누르면 더해짐", c1 === "9개", c1); }
    await page.getByRole("button", { name: "하나씩", exact: true }).click(); await pick(it("of-agenda").locator('[data-word="3"] text').first()); { const c0 = await page.locator("[data-prop-bar]").getByText(/^\d+개$/).textContent(); ok("하나씩", c0 === "1개", c0); }
    { if (phone) { await it("of-agenda").evaluate((e) => e.scrollIntoView({ block: "center" })); await page.waitForTimeout(400); } const bx = await it("of-agenda").locator("[data-tint-pad]").boundingBox(); await page.mouse.move(bx.x + 4, bx.y + bx.height * 0.24); await page.mouse.down(); await page.mouse.move(bx.x + bx.width * 0.28, bx.y + bx.height - 4, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(400); await page.screenshot({ path: `v5-${n}.png` }); const c0 = await page.locator("[data-prop-bar]").getByText(/^\d+개$/).textContent(); ok("끌어서 네모로", c0 === "4개", c0); }
    await page.screenshot({ path: `v3-${n}.png` }); await page.getByRole("button", { name: "끝", exact: true }).click();
    // 별점 · 달력
    const tapAt = async (loc) => { await loc.scrollIntoViewIfNeeded(); await pick(loc); };
    await tapAt(it("of-book").locator('[data-check="3"]')); let b = await get("of-book"); ok("별점 4개", b.checks?.join() === "0,1,2,3", JSON.stringify(b.checks));
    await tapAt(it("of-month").locator('[data-check="20"]')); b = await get("of-month"); ok("달력 동그라미", b.checks?.join() === "20");
    await it("of-month").locator("[role=button]").first().focus(); await page.getByRole("button", { name: "다음 달" }).click(); b = await get("of-month"); ok("다음 달", b.date === "2027.01", b.date); ok("달력 글", (await it("of-month").locator('[data-word="0"] text').textContent()) === "2027년 1월");
    await page.reload(); await page.waitForTimeout(3000); const c = await it("of-agenda").locator('[data-word="2"] text').first().evaluate((e) => getComputedStyle(e).fill); ok("새로고침 뒤 색", /139, 92, 246/.test(c), c); await page.screenshot({ path: `v4-${n}.png` });
  } catch (e) { console.log(n, "ERR", String(e).slice(0, 500)); await page.screenshot({ path: `verr-${n}.png` }); }
  console.log(n, "errs", JSON.stringify(errs)); await ctx.close();
}
