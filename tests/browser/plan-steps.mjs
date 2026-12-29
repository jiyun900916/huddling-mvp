// ☑ 기본 할 일은 고른 일정에만 (D363) · 🔭 보드 첫 화면은 다 보이게 (D364): node tests/browser/plan-steps.mjs chrome|iphone [그림 폴더]
import { openKeep, openMoru, URL0 } from "./lib.mjs";
const env = process.argv[2] || "chrome", P = process.argv[3]; let bad = 0; const ok = (n, v, x = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, x); };
const { ctx, page, errs } = await openKeep(env); page.setDefaultTimeout(15000);
const hush = () => page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await openMoru(page); const base = page.url().split("?")[0], id = base.split("/drawer/")[1];
const tasks = () => page.evaluate((id) => new Promise((done) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const q = r.result.transaction("settings").objectStore("settings").get(`schedule:${id}`); q.onsuccess = () => { r.result.close(); done(q.result?.value?.tasks ?? []); }; }; }), id);
await page.goto(base + "?view=plan"); await page.getByRole("button", { name: "일정 추가" }).first().waitFor(); await page.waitForTimeout(1500); await hush();
const old = await tasks(); ok(`예전 일정 ${old.length}개는 그대로`, old.length > 0 && old.filter((t) => !t.noSteps).length >= 5 /* 매장 조사는 기획이라 기본 할 일이 없어요 (D385) */);
const add = async (name, steps) => { await page.getByRole("button", { name: /일정 추가/ }).first().click(); const box = page.getByLabel("새 일정 이름"); await box.fill(name); const c = page.getByRole("checkbox", { name: /기본 할 일 3개/ }).last(); ok(`${name}: 처음엔 꺼져 있음`, !(await c.isChecked())); if (steps) { await c.check(); await page.getByRole("group", { name: "업무" }).last().getByRole("button", { name: "디자인" }).click(); } if (P && !steps) await page.screenshot({ path: `${P}/p-${env}-add.png` }); await box.press("Enter"); await page.locator("#plan-side").getByText("일정 수정").waitFor(); await page.waitForTimeout(500); };
const side = page.locator("#plan-side"), rows = () => side.locator("li").filter({ hasText: /시안 만들기|컨펌 받기|최종본 확정하기/ }).count();
await add("포스터 교정", false); ok("안 고르면 할 일 0개", (await rows()) === 0);
const c = side.getByRole("checkbox", { name: /기본 할 일/ }); if (P) { await side.scrollIntoViewIfNeeded(); await side.screenshot({ path: `${P}/p-${env}-side.png` }); }
const design = (box) => box.getByRole("group", { name: "업무" }).getByRole("button", { name: "디자인" }).click(); // 처음은 일반 (D384)
await c.check(); await design(side); await page.waitForTimeout(400); ok("나중에 넣으면 3개", (await rows()) === 3);
{ const b = side.getByRole("button", { name: /^시안 만들기 진행/ }); await b.scrollIntoViewIfNeeded(); await page.waitForTimeout(400); await b.click(); } /* 스크롤하면 목록이 닫혀요 */ await page.getByRole("menuitemradio", { name: "완료", exact: true }).click(); await page.waitForTimeout(400); await c.uncheck(); await page.waitForTimeout(400); ok("빼면 0개", (await rows()) === 0);
await c.check(); await page.waitForTimeout(400); ok("다시 넣으면 완료 표시도 그대로", (await rows()) === 3 && (await side.getByRole("button", { name: "시안 만들기 진행 상황: 완료" }).count()) === 1); await c.uncheck();
await add("라벨 시안", true); ok("고르면 3개", (await rows()) === 3);
await page.reload(); await page.waitForTimeout(2500); const now = await tasks(); ok("새로고침해도 그대로", now.length === old.length + 2 && now.find((t) => t.name === "포스터 교정")?.noSteps === true && !now.find((t) => t.name === "라벨 시안")?.noSteps);
// 🔭 보드: 작은 화면 · 큰 화면에서 처음 열기
const sizes = env === "chrome" ? [[1280, 720], [1366, 768], [1440, 900], [1920, 1080]] : [null];
for (const s of sizes) { if (s) await page.setViewportSize({ width: s[0], height: s[1] }); await page.goto(URL0 + "/"); await page.waitForTimeout(800); await page.goto(base + "?view=board"); await page.locator("[data-board-item]").first().waitFor(); await page.waitForTimeout(3000); await hush();
  const r = await page.evaluate(() => { const its = [...document.querySelectorAll("[data-board-item]")].map((e) => e.getBoundingClientRect()); const w = document.querySelector("[data-board-item]").closest(".overflow-hidden")?.getBoundingClientRect(); return { n: its.length, top: Math.min(...its.map((b) => b.top)), dock: document.querySelector("[data-tool-dock] button")?.getBoundingClientRect().top ?? innerHeight, page: [document.documentElement.scrollHeight, innerHeight, Math.round(scrollY)], low: Math.max(...its.map((b) => b.bottom)), left: Math.min(...its.map((b) => b.left)), right: Math.max(...its.map((b) => b.right)), w: w && [w.top, w.bottom, w.left, w.right], z: document.body.innerText.match(/\d+%/)?.[0] }; });
  console.log("  ", s?.join("×") ?? env, JSON.stringify(r)); if (s) ok(`보드 ${s.join("×")}: 옆 · 아래 다 보임`, r.left >= r.w[2] && r.right <= r.w[3] && r.low <= Math.min(r.w[1], r.dock)); if (s) ok(`   페이지 스크롤 없음`, r.page[0] <= r.page[1], r.page.join()); if (P) await page.screenshot({ path: `${P}/b-${env}-${s?.[0] ?? 0}.png` }); }
// 자료가 적은 보드도: 이 프로젝트의 자료를 몇 개만 남기고(시험용 브라우저) 처음 열기 → 맨 아래까지 도구 막대 위에
if (env === "chrome") for (const [w, h, keep] of [[1440, 900, 14], [1920, 1080, 14], [1440, 900, 5]]) {
  await page.setViewportSize({ width: w, height: h }); await page.goto(URL0 + "/"); await page.waitForTimeout(800);
  await page.evaluate(([id, keep]) => new Promise((done) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const tx = r.result.transaction("picks", "readwrite"), st = tx.objectStore("picks"), q = st.getAll(); q.onsuccess = () => q.result.filter((p) => p.drawerIds.includes(id)).forEach((p, i) => i >= keep && st.put({ ...p, drawerIds: p.drawerIds.filter((d) => d !== id) })); tx.oncomplete = () => { r.result.close(); done(); }; }; }), [id, keep]);
  await page.goto(base + "?view=board"); await page.locator("[data-board-item]").first().waitFor(); await page.waitForTimeout(2500); await hush();
  const r = await page.evaluate(() => ({ low: Math.round(Math.max(...[...document.querySelectorAll("[data-board-item]")].map((e) => e.getBoundingClientRect().bottom))), dock: Math.round(document.querySelector("[data-tool-dock] button")?.getBoundingClientRect().top ?? innerHeight - 80), z: parseInt(document.body.innerText.match(/(\d+)%/)?.[1]) }));
  ok(`보드 ${w}×${h} · 자료 ${keep}개: 맨 아래까지 보임`, r.low <= r.dock, JSON.stringify(r)); if (P) await page.screenshot({ path: `${P}/b-fit-${w}-${keep}.png` });
}
ok("오류 없음", !errs.filter((e) => !/vercel-scripts/.test(e)).length, errs.slice(0, 2).join(" | ")); console.log(bad ? `실패 ${bad}` : "모두 통과"); await ctx.close(); process.exit(bad ? 1 : 0);
