// 📝 자료 추가에서 적은 메모가 사진 · 문서 · 링크에 모두 남는지 (2027-01-03 QA: 사진만 메모가 빠졌어요)
// node tests/browser/add-memo.mjs chrome|iphone
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const pic = fs.readFileSync(fileURLToPath(new URL("../../public/samples/moru/look-d2.webp", import.meta.url)));
const pic2 = fs.readFileSync(fileURLToPath(new URL("../../public/signup/" + fs.readdirSync(fileURLToPath(new URL("../../public/signup/", import.meta.url))).find((f) => f.endsWith(".webp")), import.meta.url)));
const { openKeep, URL0 } = await import("./lib.mjs");
const name = process.argv[2] ?? "chrome";
const { ctx, page, errs } = await openKeep(name); // 저장 폴더가 있는 창으로 (사파리 엔진은 임시 창에서 사진 파일을 저장하지 못해요)
let bad = 0;
const ok = (t, pass, more = "") => { if (!pass) bad++; console.log(`${pass ? "✅" : "❌"} ${t}${more ? ` — ${more}` : ""}`); };
// 저장된 그대로 읽어요 (화면 말고 저장소)
const saved = () => page.evaluate(async () => {
  const out = [];
  for (const { name } of await indexedDB.databases()) {
    const db = await new Promise((r, j) => { const q = indexedDB.open(name); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); });
    if (db.objectStoreNames.contains("picks")) out.push(...await new Promise((r) => { const q = db.transaction("picks").objectStore("picks").getAll(); q.onsuccess = () => r(q.result); }));
    db.close();
  }
  return out.map((p) => ({ kind: p.kind, memo: p.memo, name: p.fileName ?? "", stage: p.stage ?? "ref" }));
});
const dlg = page.getByRole("dialog", { name: "자료 추가" });
const add = async (memo, files, link) => {
  await page.getByRole("button", { name: /추가하기|자료 추가|^담기$/ }).filter({ visible: true }).first().click();
  await dlg.waitFor();
  await page.waitForTimeout(500);
  const fresh = dlg.getByLabel("새 프로젝트 이름");
  if (await fresh.isVisible()) await fresh.fill("메모 검사");
  if (files) await dlg.locator("input[type=file]:not([accept])").setInputFiles(files);
  if (link) { await dlg.getByRole("button", { name: /링크/ }).first().click(); await dlg.locator("#add-link").fill(link); }
  await dlg.locator("#add-memo").fill(memo);
  await dlg.getByRole("button", { name: "자료 담기" }).click();
  await dlg.waitFor({ state: "hidden", timeout: 30000 });
  await page.waitForTimeout(1200);
};
try {
  // 내 프로젝트를 하나 만들고 시작해요 (처음엔 홈의 만들기 칸, 아니면 창)
  const inline = page.getByRole("region", { name: "새 프로젝트 만들기" });
  if (!(await inline.isVisible())) await page.locator("main").getByRole("button", { name: /새 프로젝트/ }).first().click();
  await page.getByLabel("프로젝트 이름").filter({ visible: true }).first().fill("메모 검사");
  await page.getByRole("button", { name: "만들기", exact: true }).filter({ visible: true }).first().click();
  await page.waitForURL(/drawer/, { timeout: 30000 }); await page.waitForTimeout(2000);
  await add("청록 타일 배경", [{ name: "a.webp", mimeType: "image/webp", buffer: pic }]);
  let ps = await saved();
  ok("사진 1장: 메모가 저장돼요", ps.some((p) => p.kind === "image" && p.memo === "청록 타일 배경"), JSON.stringify(ps));
  await page.locator("[data-pick-id] img").first().click();
  await page.waitForTimeout(1200);
  ok("미리보기에도 메모가 보여요", (await page.getByText("청록 타일 배경").filter({ visible: true }).count()) > 0 && !(await page.getByText("아직 메모가 없어요").filter({ visible: true }).count()));
  await page.screenshot({ path: `add-memo-${name}.png` });
  await page.keyboard.press("Escape"); await page.waitForTimeout(600);
  await add("함께 담은 셋", [{ name: "b.webp", mimeType: "image/webp", buffer: pic2 }, { name: "견적.txt", mimeType: "text/plain", buffer: Buffer.from("견적서") }], "https://example.com/memo-check");
  ps = await saved();
  for (const [k, t] of [["image", "사진"], ["file", "문서"], ["link", "링크"]]) ok(`함께 담기 · ${t}: 메모가 저장돼요`, ps.some((p) => p.kind === k && p.memo === "함께 담은 셋"));
  await page.reload(); await page.waitForTimeout(1500);
  ps = await saved();
  ok("새로고침해도 메모 4개가 그대로예요", ps.filter((p) => ["청록 타일 배경", "함께 담은 셋"].includes(p.memo)).length === 4);
  ok("오류 없음", !errs.length, errs.join(" / "));
} catch (e) { bad++; console.log("❌ 멈춤", String(e).slice(0, 500)); await page.screenshot({ path: `add-memo-${name}-stop.png` }); }
await ctx.close();
console.log(bad ? `${bad}개 실패` : "모두 통과");
process.exit(bad ? 1 : 0);
