// 🖼️×수백 사진을 아주 많이 넣기: node tests/browser/many-photos.mjs <사진 폴더> [더 넣을 폴더] — 넣기 · 화면 · 보드 · 백업 · 되살리기
import fs from "node:fs";
import { openKeep, okSample, URL0 } from "./lib.mjs";
let bad = 0; const ok = (n, v, x = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, x); };
const { ctx, page, errs } = await openKeep("chrome"); page.setDefaultTimeout(20000);
const sec = (t) => ((Date.now() - t) / 1000).toFixed(1) + "초";
const stat = () => page.evaluate(async () => { const all = await new Promise((y) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const q = r.result.transaction("picks").objectStore("picks").getAll(); q.onsuccess = () => { r.result.close(); y(q.result); }; }; }); const mb = (k) => Math.round(all.reduce((n, p) => n + (p[k]?.size ?? 0), 0) / 1048576); const e = await navigator.storage.estimate(); return { n: all.length, image: mb("image"), thumb: mb("thumb"), used: Math.round(e.usage / 1048576) }; });
const hush = async () => { const b = page.getByRole("dialog", { name: "백업 권유" }).getByRole("button", { name: "나중에" }); if (await b.isVisible().catch(() => false)) await b.click(); };
await page.getByRole("button", { name: "＋ 새 프로젝트 만들기" }).or(page.getByLabel("프로젝트 이름")).first().waitFor();
if (!(await page.getByLabel("프로젝트 이름").first().isVisible().catch(() => false))) await page.getByRole("button", { name: "＋ 새 프로젝트 만들기" }).first().click();
await page.getByLabel("프로젝트 이름").first().fill("사진 많은 프로젝트"); await page.getByRole("button", { name: "만들기", exact: true }).click(); await page.waitForURL(/drawer/); const base = page.url().split("?")[0];
let round = 0, total = 0;
for (const dir of process.argv.slice(2)) {
  round++; const files = fs.readdirSync(dir).map((f) => `${dir}/${f}`); console.log(`\n── ${round}번째: ${files.length}장`);
  await page.goto(base); await page.waitForTimeout(2500); await hush();
  let t = Date.now(); await page.getByRole("button", { name: /추가하기|자료 추가|^담기$/ }).filter({ visible: true }).first().click(); const d = page.getByRole("dialog", { name: "자료 추가" }); await d.locator("input[type=file]:not([accept])").setInputFiles(files); await page.waitForTimeout(1500); await page.screenshot({ path: `many-${round}-add.png` });
  const go = d.getByRole("button", { name: "자료 담기" }); await go.waitFor({ timeout: 120000 }); await go.click({ timeout: 120000 });
  // 다 담길 때까지: 5초마다 수를 봐요. 알림 창이 뜨면 글을 남겨요
  let last = -1, still = 0; for (;;) { await page.waitForTimeout(5000); const n = await page.evaluate(() => new Promise((y) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const q = r.result.transaction("picks").objectStore("picks").count(); q.onsuccess = () => { r.result.close(); y(q.result); }; }; })); if (n === last) { if (++still > 5) break; } else still = 0; last = n; if (n >= total + files.length) break; }
  const says = await page.getByRole("alertdialog").allInnerTexts(); if (says.length) console.log("  알림:", says.join(" | ").replace(/\s+/g, " ").slice(0, 500));
  const s = await stat(); ok(`${files.length}장 담김`, s.n === total + files.length, `${s.n - total}장 · ${sec(t)} · 사진 ${s.image}MB 썸네일 ${s.thumb}MB 저장소 ${s.used}MB`); total = s.n; await page.screenshot({ path: `many-${round}-done.png` });
  for (const [name, url, sel] of [["홈", URL0 + "/", "text=사진 많은 프로젝트"], ["프로젝트 화면", base, "img"], ["보드", base + "?view=board", "[data-board-item]"]]) { t = Date.now(); await page.goto(url); const seen = await page.locator(sel).first().waitFor({ timeout: 60000 }).then(() => true, () => false); const took = sec(t); await page.waitForTimeout(4000); await hush();
    const m = await page.evaluate(() => ({ board: document.querySelectorAll("[data-board-item]").length, broken: [...document.images].filter((i) => i.getClientRects().length && i.complete && !i.naturalWidth).length, heap: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576) })); await page.screenshot({ path: `many-${round}-${name}.png` });
    const frames = await page.evaluate(() => new Promise((y) => { let n = 0, worst = 0, p = performance.now(); const s = p; const f = (x) => { worst = Math.max(worst, x - p); p = x; n++; scrollBy(0, 40); x - s > 2000 ? y({ fps: Math.round(n / 2), worst: Math.round(worst) }) : requestAnimationFrame(f); }; requestAnimationFrame(f); }));
    ok(`${name} 열림`, seen && !m.broken, `${took} ${JSON.stringify({ ...m, ...frames })}`); }
  // 백업
  await page.goto(URL0 + "/"); await page.waitForTimeout(3000); await hush(); t = Date.now();
  const down = page.waitForEvent("download", { timeout: 180000 }).catch(() => null); await page.getByRole("button", { name: /^(프로젝트 )?백업$/ }).first().click(); await page.getByRole("button", { name: "전체 프로젝트 백업" }).click(); await okSample(page);
  const failNote = page.getByText("백업 파일을 만들지 못했어요").waitFor({ timeout: 180000 }).then(() => "실패 안내", () => null);
  const got = await Promise.race([down, failNote]); await page.screenshot({ path: `many-${round}-backup.png` });
  if (!got || got === "실패 안내") { ok("백업 파일 만들기", false, `${sec(t)} · ${got ?? "아무 반응 없음"}`); continue; }
  const file = `many-${round}.repick`; await got.saveAs(file); ok("백업 파일 만들기", true, `${sec(t)} · ${Math.round(fs.statSync(file).size / 1048576)}MB`);
  // 새 브라우저에서 되살리기
  const b = await openKeep("chrome"); t = Date.now(); await b.page.getByLabel("백업 파일 선택").setInputFiles(file); const box = b.page.getByRole("dialog", { name: "백업 불러오기" }); const go2 = box.getByRole("button", { name: "불러오기", exact: true });
  const r = await Promise.race([go2.waitFor({ timeout: 180000 }).then(() => "ok", () => "시간 초과"), box.getByRole("alert").waitFor({ timeout: 180000 }).then(() => "bad", () => "시간 초과")]);
  if (r !== "ok") ok("새 기기에서 열기", false, r + " " + (await box.innerText().catch(() => "")).replace(/\s+/g, " ")); else { const read = sec(t); await go2.click(); await box.getByRole("status").or(box.getByRole("alert")).first().waitFor({ timeout: 180000 }); const n = await b.page.evaluate(() => new Promise((y) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const q = r.result.transaction("picks").objectStore("picks").count(); q.onsuccess = () => { r.result.close(); y(q.result); }; }; })); ok("새 기기에서 되살리기", n === total, `${n}장 · 읽기 ${read} · 모두 ${sec(t)}`); }
  await b.page.screenshot({ path: `many-${round}-restore.png` }); await b.ctx.close(); fs.rmSync(file, { force: true });
}
ok("오류 없음", !errs.length, errs.slice(0, 4).join(" | ")); await ctx.close(); console.log(bad ? `\n❌ ${bad}개` : "\n✅ 모두 통과"); process.exit(bad ? 1 : 0);
