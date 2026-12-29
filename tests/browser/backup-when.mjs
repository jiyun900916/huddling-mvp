// 💾 백업 날짜 (D378): 전체 백업과 프로젝트 하나의 백업을 따로 말하는지: SITE=http://localhost:3001 node tests/browser/backup-when.mjs chrome|android [그림 둘 폴더]
import { openKeep, openMoru, URL0 } from "./lib.mjs";
const [, , dev = "chrome", out] = process.argv; const { ctx, page, errs } = await openKeep(dev), phone = dev === "android"; page.setDefaultTimeout(12000);
let bad = 0; const W = (n) => page.waitForTimeout(n), press = (l) => (phone ? l.tap() : l.click()), ok = (n, v, m = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, v ? "" : m); };
await ctx.addInitScript(() => addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none}"; document.head.append(s); }));
await openMoru(page); await W(2000);
// 전체 백업은 며칠 전에 했고, 그 뒤에 이 프로젝트를 만든 셈
await page.evaluate(() => new Promise((done) => { const o = indexedDB.open("repick"); o.onsuccess = () => { const t = o.result.transaction("settings", "readwrite"); t.objectStore("settings").put({ key: "lastBackupAt", value: "2026-12-19T17:03:00.000Z" }); t.oncomplete = () => { o.result.close(); done(); }; }; }));
await page.goto(URL0); await W(2500);
const menu = async () => { await page.keyboard.press("Escape"); await press(page.getByRole("button", { name: "프로젝트 백업", exact: true }).filter({ visible: true }).first()); await W(400); };
const ask = page.getByRole("alertdialog").or(page.getByRole("dialog")).filter({ hasText: "예상 파일 크기" }).first(), text = async () => (await ask.waitFor(), (await ask.innerText()).replace(/\s*\n\s*/g, " "));
const one = async () => { await menu(); await press(page.getByRole("button", { name: /프로젝트 선택해서 백업/ })); await W(500); const g = page.getByRole("group", { name: "프로젝트 백업" }); await press(g.locator("label", { hasText: "모루 커피" }).or(g.getByRole("checkbox", { name: /모루 커피/ })).first()); await W(300); await press(g.getByRole("button", { name: /^1개 백업/ })); return text(); };
let t = await one(); if (out) await page.screenshot({ path: `${out}/backup-${dev}-1.png` });
ok("새 프로젝트: 아직 없다고 말함", /이 프로젝트 백업 아직 없어요/.test(t), t); ok("전체 백업에 없다고 말함", /전체 백업 2026\.12\.20 02:03 · 이 프로젝트는 없음/.test(t), t);
const [file] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), press(ask.getByRole("button", { name: "프로젝트 백업" }))]); ok("파일이 내려받아짐", /\.repick$/.test(file.suggestedFilename())); await W(1500);
await page.reload(); await W(2500); t = await one(); if (out) await page.screenshot({ path: `${out}/backup-${dev}-2.png` });
const d = new Date(), day = `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; ok("새로고침해도 방금 백업한 때", t.includes(`이 프로젝트 백업 ${day}`) && /그 뒤 바뀐 자료 0개/.test(t), t); ok("전체 백업 날짜는 그대로", t.includes("2026.12.20 02:03"), t);
await page.keyboard.press("Escape"); await W(400); if (await ask.isVisible()) await press(ask.getByRole("button", { name: "취소" }));
await menu(); await press(page.getByRole("button", { name: /전체 프로젝트 백업/ })); t = await text(); ok("전체 백업 창은 전체 날짜만", /전체 백업 2026\.12\.20 02:03/.test(t) && !/이 프로젝트/.test(t), t);
ok("콘솔 오류 없음", !errs.filter((e) => !/vercel-scripts/.test(e)).length, errs[0]); await ctx.close(); console.log(bad ? `❌ ${bad}개` : "모두 ✅"); process.exit(bad ? 1 : 0);
