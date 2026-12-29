// 🛡️ 백업 깨짐 (D380): SITE=http://localhost:3001 node tests/browser/backup-safe.mjs chrome|safari|android|iphone [그림 둘 폴더]
// 일부러 깨뜨려요: 묶은 파일의 한 글자를 바꾸기 · 원본을 못 읽게 하기 · 받은 파일을 망가뜨려 불러오기
import fs from "node:fs"; import { openKeep, openMoru, URL0 } from "./lib.mjs";
const [, , dev = "chrome", out] = process.argv; const { ctx, page, errs } = await openKeep(dev), phone = ["android", "iphone"].includes(dev); page.setDefaultTimeout(15000);
let bad = 0; const W = (n) => page.waitForTimeout(n), press = (l) => (phone ? l.tap() : l.click()), ok = (n, v, m = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, v ? "" : String(m).slice(0, 250)); }, shot = (n) => out && page.screenshot({ path: `${out}/safe-${dev}-${n}.png` });
await ctx.addInitScript(() => {
  window.hurt = 0; window.deaf = 0; window.titles = [];
  const cut = Blob.prototype.slice, read = Blob.prototype.arrayBuffer; let big = null;
  Blob.prototype.slice = function (...a) { const b = cut.apply(this, a); if (window.hurt > 0 && this.size > 3e5 && this.type === "application/octet-stream" && b.size > 1e5 && this !== big) { big = this; window.hurt--; b.hurt = true; } return b; };
  Blob.prototype.arrayBuffer = async function () { if (window.deaf > 0 && this.size === window.deafSize) { window.deaf--; throw new DOMException("못 읽음", "NotFoundError"); } const a = await read.call(this); if (this.hurt) new Uint8Array(a)[a.byteLength >> 1] ^= 1; return a; };
  addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none}"; document.head.append(s); new MutationObserver(() => { const t = document.querySelector("[data-backup] p")?.textContent; if (t && window.titles.at(-1) !== t) window.titles.push(t); }).observe(document.body, { childList: true, subtree: true, characterData: true }); });
});
await openMoru(page); await W(1500); await page.goto(URL0); await W(3500);
let got = []; page.on("download", (d) => got.push(d)); const ask = page.getByRole("alertdialog"), done = page.locator('[data-backup="done"]');
const menu = () => press(page.getByRole("button", { name: "프로젝트 백업", exact: true }).filter({ visible: true }).first());
const go = async () => { await page.evaluate(() => { window.titles = []; }); await menu(); await press(page.getByRole("button", { name: /전체 프로젝트 백업/ })); const d = page.getByRole("dialog").or(ask).filter({ hasText: "예상 파일 크기" }).first(); await d.waitFor(); await W(300); await press(d.getByRole("button", { name: "프로젝트 백업" })); };
const titles = () => page.evaluate(() => window.titles.join(" > ")), last = () => page.evaluate(() => new Promise((r) => { const o = indexedDB.open("repick"); o.onsuccess = () => { const g = o.result.transaction("settings").objectStore("settings").get("lastBackupAt"); g.onsuccess = () => { o.result.close(); r(g.result?.value ?? null); }; }; }));
// 1. 세 번 다 깨지면: 내려받지 않고 알려요
await page.evaluate(() => { window.hurt = 3; }); await go(); await ask.filter({ hasText: "만들지 못했어요" }).waitFor({ timeout: 30000 }); ok("계속 깨지면 내려받지 않음", !got.length); ok("어느 자료인지 말함", /문제가 된 자료: \S/.test(await ask.innerText()), await ask.innerText()); ok("백업한 것으로 적지 않음", !(await last())); await shot("fail"); await press(ask.getByRole("button", { name: "확인" }));
// 2. 한 번 깨지면: 알리고 다시 만들어요
await page.evaluate(() => { window.hurt = 1; }); await go(); await done.waitFor({ timeout: 30000 }); await W(300); let t = await titles(); ok("깨졌다고 알리고 다시 만듦", /깨진 부분이 있어 다시 만드는 중/.test(t) && /다시 만들어서 깨진 곳이 없어요$/.test(t), t); ok("파일은 하나만 받음", got.length === 1, got.length); await shot("again"); ok("백업한 날짜를 적음", !!(await last()));
// 3. 원본을 몇 번 못 읽어도 다시 읽어서 다 담아요
const size = await page.evaluate(() => new Promise((r) => { const o = indexedDB.open("repick"); o.onsuccess = () => { const g = o.result.transaction("picks").objectStore("picks").getAll(); g.onsuccess = () => { o.result.close(); r(Math.max(...g.result.map((p) => p.image?.size ?? 0))); }; }; }));
await W(6200); got = []; await page.evaluate((n) => { window.deafSize = n; window.deaf = 3; }, size); await go(); await done.waitFor({ timeout: 30000 }); t = await titles(); ok("못 읽은 원본은 다시 읽음", /깨진 곳 없이 만들었어요$/.test(t) && !(await ask.count()), t); await W(500); const good = fs.readFileSync(await got[0].path());
// 4. 끝내 못 읽으면 몰래 빼지 않고 물어요
await W(6200); got = []; await page.evaluate(() => { window.deaf = 999; }); await go(); await ask.filter({ hasText: "읽지 못했어요" }).waitFor({ timeout: 30000 }); ok("빠지는 자료를 먼저 물음", !got.length && !!(await ask.getByRole("button", { name: "빼고 받기" }).count())); await shot("ask"); await press(ask.getByRole("button", { name: "그만두기" })); await W(500); ok("그만두면 파일 없음", !got.length); await page.evaluate(() => { window.deaf = 0; });
// 5. 받은 파일 불러오기: 멀쩡한 것 · 한 글자 깨진 것 · 목록이 깨진 것 · 잘린 것
const dlg = page.getByRole("dialog", { name: "백업 불러오기" }), load = async (buf) => { await page.getByLabel("백업 파일 선택").setInputFiles({ name: "검사.repick", mimeType: "application/octet-stream", buffer: buf }); await dlg.waitFor(); await dlg.getByText("파일을 읽는 중").waitFor({ state: "detached" }); await W(400); const s = await dlg.innerText(); return s; }, close = async () => { await press(dlg.getByRole("button", { name: "닫기" })); await dlg.waitFor({ state: "detached" }); };
const flip = (at) => { const b = Buffer.from(good); b[at] ^= 1; return b; };
t = await load(good); ok("멀쩡한 파일은 그대로라고 말함", t.includes("깨진 곳 없이 백업한 그대로예요"), t); await close();
t = await load(flip(good.length - 5000)); ok("안내가 버튼보다 위", (await dlg.getByRole("alert").boundingBox()).y < (await dlg.getByRole("button", { name: "불러오기", exact: true }).boundingBox()).y); ok("깨진 자료를 말함", /원본이 깨졌어요: \S/.test(t), t); await shot("broken"); await press(dlg.getByRole("button", { name: /다른 방법/ })); ok("깨진 파일로는 전부 바꾸기 막음", await dlg.getByRole("button", { name: /전부 바꾸기/ }).isDisabled());
const blobs = () => page.evaluate(() => new Promise((r) => { const o = indexedDB.open("repick"); o.onsuccess = () => { const g = o.result.transaction("picks").objectStore("picks").getAll(); g.onsuccess = () => { o.result.close(); r(g.result.filter((p) => !p.deletedAt).reduce((n, p) => n + !!p.thumb + !!p.image + !!p.file, 0)); }; }; })); const before = await blobs();
await press(dlg.getByRole("button", { name: "불러오기", exact: true })); await dlg.getByText(/맞췄어요|되살렸어요/).waitFor(); ok("깨진 것이 지금 자료를 덮지 않음", (await blobs()) === before, `${before} → ${await blobs()}`); await press(dlg.getByRole("button", { name: "확인" })); await page.waitForLoadState(); await W(3000);
t = await load(flip(200)); ok("목록이 깨지면 열지 않음", t.includes("백업 파일이 깨져 있어서 열 수 없어요"), t); await close(); t = await load(good.subarray(0, good.length - 10)); ok("끝이 잘리면 열지 않음", /끝까지 받아지지 않았어요/.test(t), t); await close();
ok("콘솔 오류 없음", !errs.filter((e) => !/vercel-scripts/.test(e)).length, errs[0]); await ctx.close(); console.log(bad ? `❌ ${bad}개` : "모두 ✅"); process.exit(bad ? 1 : 0);
