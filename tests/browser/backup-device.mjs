// 📦→📱 다른 기기에서 백업 되살리기: node tests/browser/backup-device.mjs chrome:iphone,iphone:chrome,chrome:safari [사진 폴더]
// 기기마다 저장소가 따로인 새 브라우저. 만든 것과 되살린 것을 사진 속 내용(sha256)까지 하나하나 견줘요
import fs from "node:fs";
import { openKeep, okSample, openMoru, URL0 } from "./lib.mjs";
const pairs = (process.argv[2] || "chrome:iphone,iphone:chrome,chrome:safari").split(","), DIR = process.argv[3];
let bad = 0; const ok = (n, v, x = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, x); };
export const dump = (page) => page.evaluate(async () => {
  const db = await new Promise((y, n) => { const r = indexedDB.open("repick"); r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); });
  const out = {}; for (const s of ["picks", "drawers", "boards", "assets", "settings"]) out[s] = await new Promise((y) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => y(q.result); }); db.close();
  const hex = async (b) => { try { return b.size + ":" + [...new Uint8Array(await crypto.subtle.digest("SHA-256", await b.arrayBuffer()))].slice(0, 8).map((x) => x.toString(16)).join(""); } catch (e) { return "못 읽음 " + e; } };
  const walk = async (v) => v instanceof Blob ? hex(v) : Array.isArray(v) ? Promise.all(v.map(walk)) : v && typeof v === "object" ? Object.fromEntries(await Promise.all(Object.keys(v).sort().filter((k) => v[k] !== undefined && v[k] !== null).map(async (k) => [k, await walk(v[k])]))) : v;
  const res = {}; for (const s in out) res[s] = Object.fromEntries(await Promise.all(out[s].filter((x) => !x.deletedAt).map(async (x) => [x.id ?? x.drawerId ?? x.key, await walk(x)]))); return res; });
for (const pair of pairs) {
  const [from, to] = pair.split(":"); console.log(`\n── ${from} → ${to}`);
  const a = await openKeep(from), file = `move-${from}-${to}.repick`;
  await openMoru(a.page); await a.page.waitForTimeout(3000); const moru = a.page.url().split("?")[0];
  // 내 자료 더하기: 사진 · 문서 · 링크 · 메모
  const add = async (f) => { await a.page.getByRole("button", { name: /추가하기|자료 추가|^담기$/ }).filter({ visible: true }).first().click(); const d = a.page.getByRole("dialog", { name: "자료 추가" }); await d.locator("input[type=file]:not([accept])").setInputFiles(f); await d.getByRole("button", { name: "자료 담기" }).click(); await d.waitFor({ state: "detached", timeout: 60000 }); await a.page.waitForTimeout(1500); };
  if (DIR) await add(fs.readdirSync(DIR).slice(0, 6).map((f) => `${DIR}/${f}`));
  await add({ name: "견적서.txt", mimeType: "text/plain", buffer: Buffer.from("견적 12만원 · 한글 확인 🍊") });
  // 보드에서 하나 움직여 저장
  await a.page.goto(moru + "?view=board"); await a.page.locator("[data-board-item]").first().waitFor(); await a.page.waitForTimeout(3000);
  await a.page.goto(URL0 + "/"); await a.page.waitForTimeout(2000);
  const was = await dump(a.page);
  const [d] = await Promise.all([a.page.waitForEvent("download", { timeout: 60000 }), a.page.getByRole("button", { name: /^(프로젝트 )?백업$/ }).first().click().then(() => a.page.getByRole("button", { name: "전체 프로젝트 백업" }).click()).then(() => okSample(a.page))]);
  await d.saveAs(file); console.log("  파일", d.suggestedFilename(), (fs.statSync(file).size / 1048576).toFixed(1) + "MB", "자료", Object.keys(was.picks).length); await a.ctx.close();
  const b = await openKeep(to); ok("새 기기는 비어 있음", Object.keys((await dump(b.page)).picks).length === 0);
  await b.page.getByLabel("백업 파일 선택").setInputFiles(file); const box = b.page.getByRole("dialog", { name: "백업 불러오기" });
  const go = box.getByRole("button", { name: "불러오기", exact: true }); await go.waitFor({ timeout: 60000 }); await b.page.screenshot({ path: `move-${from}-${to}-1.png` }); await go.click();
  await box.getByRole("status").filter({ hasText: /어요\./ }).waitFor({ timeout: 90000 }); const said = (await box.getByRole("status").filter({ hasText: /어요\./ }).innerText()).trim(); await b.page.screenshot({ path: `move-${from}-${to}-2.png` });
  const now = await dump(b.page); ok("끝났다는 말", said.includes(`${Object.keys(was.picks).length}개`), said);
  for (const s of ["picks", "drawers", "boards", "assets", "settings"]) {
    const ids = Object.keys(was[s]).filter((k) => k !== "persistAsked"), gone = ids.filter((k) => !(k in now[s])), diff = ids.filter((k) => k in now[s] && JSON.stringify(was[s][k]) !== JSON.stringify(now[s][k]));
    const what = diff.slice(0, 5).map((k) => k + " " + Object.keys({ ...was[s][k], ...now[s][k] }).filter((f) => JSON.stringify(was[s][k][f]) !== JSON.stringify(now[s][k][f])).map((f) => `${f}: ${JSON.stringify(was[s][k][f])?.slice(0, 60)} → ${JSON.stringify(now[s][k][f])?.slice(0, 60)}`).join(" / "));
    ok(`${s} ${ids.length}개 그대로`, !gone.length && !diff.length, [gone.length && "없음: " + gone.slice(0, 6), ...what].filter(Boolean).join(" | ")); }
  await box.getByRole("button", { name: "확인" }).click(); await b.page.waitForTimeout(3000); await b.page.screenshot({ path: `move-${from}-${to}-home.png` });
  await b.page.goto(moru + "?view=board"); await b.page.locator("[data-board-item]").first().waitFor(); await b.page.waitForTimeout(3500); await b.page.screenshot({ path: `move-${from}-${to}-board.png` });
  const broke = await b.page.evaluate(() => [...document.images].filter((i) => i.getClientRects().length && i.complete && !i.naturalWidth).length); ok("안 보이는 그림 0", broke === 0, String(broke));
  // 한 번 더 불러와도 두 배가 되지 않나
  await b.page.goto(URL0 + "/"); await b.page.waitForTimeout(1500); await b.page.getByLabel("백업 파일 선택").setInputFiles(file); await box.getByRole("button", { name: "불러오기", exact: true }).click({ timeout: 60000 }); await box.getByRole("status").filter({ hasText: /어요\./ }).waitFor({ timeout: 90000 });
  const twice = await dump(b.page); ok("두 번 불러와도 자료 수 그대로", Object.keys(twice.picks).length === Object.keys(was.picks).length, (await box.getByRole("status").filter({ hasText: /어요\./ }).innerText()).trim());
  ok("오류 없음", !a.errs.length && !b.errs.length, [...a.errs, ...b.errs].slice(0, 3).join(" | ")); await b.ctx.close(); fs.rmSync(file, { force: true });
}
console.log(bad ? `\n❌ ${bad}개` : "\n✅ 모두 통과"); process.exit(bad ? 1 : 0);
