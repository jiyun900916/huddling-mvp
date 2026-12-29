// ⏳ 백업 진행 막대 (D379): SITE=http://localhost:3001 node tests/browser/backup-bar.mjs chrome|safari|android|iphone [그림 둘 폴더] — 사진 읽기를 일부러 늦춰서 막대가 차는 모습을 봐요
import fs from "node:fs"; import { openKeep, openMoru, URL0 } from "./lib.mjs";
const [, , dev = "chrome", out] = process.argv; const { ctx, page, errs } = await openKeep(dev), phone = ["android", "iphone"].includes(dev); page.setDefaultTimeout(12000);
let bad = 0; const W = (n) => page.waitForTimeout(n), press = (l) => (phone ? l.tap() : l.click()), ok = (n, v, m = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, v ? "" : m); };
await ctx.addInitScript(() => { const was = Blob.prototype.arrayBuffer; window.slow = 0; Blob.prototype.arrayBuffer = async function () { if (window.slow) await new Promise((r) => setTimeout(r, window.slow)); return was.call(this); }; addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none}"; document.head.append(s); }); });
await openMoru(page); await W(1500); await page.goto(URL0); await W(2500);
const bar = page.locator("[data-backup]"), cell = page.getByRole("progressbar", { name: "백업 진행" }), shot = (n) => out && page.screenshot({ path: `${out}/bar-${dev}-${n}.png` });
const go = async () => { await press(page.getByRole("button", { name: "프로젝트 백업", exact: true }).filter({ visible: true }).first()); await press(page.getByRole("button", { name: /전체 프로젝트 백업/ })); const d = page.getByRole("dialog").or(page.getByRole("alertdialog")).filter({ hasText: "예상 파일 크기" }).first(); await d.waitFor(); await W(300); await press(d.getByRole("button", { name: "프로젝트 백업" })); };
await page.evaluate(() => { window.slow = 80; }); let got = 0; page.on("download", () => got++);
await go(); await bar.waitFor(); const seen = []; for (let i = 0; i < 6; i++) { seen.push(Number(await cell.getAttribute("aria-valuenow"))); if (i === 3) await shot("run"); await W(300); }
ok("막대가 차오름", seen.at(-1) > seen[0] && seen.every((v, i) => !i || v >= seen[i - 1]), seen.join()); ok("담은 용량을 말함", /MB 중 /.test(await bar.innerText()), await bar.innerText());
const b = await bar.getByRole("button", { name: "취소" }).boundingBox(); ok("취소 단추 크기", b.height >= (phone ? 44 : 32), JSON.stringify(b));
await press(bar.getByRole("button", { name: "취소" })); await bar.waitFor({ state: "detached" }); await W(800); ok("취소하면 파일이 안 생김", got === 0);
ok("취소는 백업한 것으로 적지 않음", !(await page.evaluate(() => new Promise((r) => { const o = indexedDB.open("repick"); o.onsuccess = () => { const g = o.result.transaction("settings").objectStore("settings").get("lastBackupAt"); g.onsuccess = () => { o.result.close(); r(g.result?.value ?? null); }; }; }))));
await page.evaluate(() => { window.slow = 10; }); const [f] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), go()]); await page.locator('[data-backup="done"]').waitFor(); await W(300); await shot("done");
const t = await bar.innerText(), size = fs.statSync(await f.path()).size; ok("끝나면 파일 이름과 크기", t.includes(f.suggestedFilename()) && t.includes(`${(size / 1e6).toFixed(1)}MB`), t + size);
const r = await bar.boundingBox(), vw = page.viewportSize().width; ok("좌우 여백이 같음", Math.abs(r.x - (await page.evaluate(() => document.body.getBoundingClientRect().width)) + r.x + r.width) <= 1, JSON.stringify([r, vw]));
await press(bar.getByRole("button", { name: "닫기" })); await W(300); ok("닫힘", !(await bar.count()));
await page.setViewportSize({ width: 320, height: 640 }); await go(); await page.locator('[data-backup="done"]').waitFor(); await W(200); ok("320px 넘치지 않음", await bar.evaluate((e) => e.scrollWidth <= e.clientWidth && document.documentElement.scrollWidth <= 320)); await shot("320"); await W(6500); ok("6초 뒤 저절로 사라짐", !(await bar.count()));
ok("콘솔 오류 없음", !errs.filter((e) => !/vercel-scripts/.test(e)).length, errs[0]); await ctx.close(); console.log(bad ? `❌ ${bad}개` : "모두 ✅"); process.exit(bad ? 1 : 0);
