// ⬇️ 모든 내려받기가 끊기거나 깨지지 않는지 (D381): SITE=http://localhost:3001 node tests/browser/save-safe.mjs chrome|safari|android|iphone [그림 둘 폴더]
// 보드 파일 · 보드 이미지 · 프로젝트 ZIP · 고른 자료(원본 · ZIP) · 문서 하나. 일부러 원본을 못 읽게 하고 ZIP의 한 글자를 바꿔요
// 받는 주소가 12초 뒤에도, 창을 닫은 뒤에도 살아 있는지 봐요 (느린 기기 · 저장할 곳을 고르는 동안)
import fs from "node:fs"; import JSZip from "jszip"; import { openKeep, openMoru, sampleBoard } from "./lib.mjs";
const [, , dev = "chrome", out] = process.argv, phone = ["android", "iphone"].includes(dev); const { ctx, page, errs } = await openKeep(dev, process.env.SITE || "http://localhost:3001"); page.setDefaultTimeout(20000);
let bad = 0; const W = (n) => page.waitForTimeout(n), ok = (n, v, m = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, v ? "" : String(m).slice(0, 300)); }, shot = (n) => out && page.screenshot({ path: `${out}/save-${dev}-${n}.png` });
await ctx.addInitScript(() => {
  window.deaf = false; window.zipHurt = 0; window.given = [];
  const read = Blob.prototype.arrayBuffer, cut = Blob.prototype.slice, click = HTMLAnchorElement.prototype.click; let big = null;
  Blob.prototype.slice = function (...a) { const b = cut.apply(this, a); if (window.zipHurt > 0 && this.type === "application/zip" && b.size > 2e4 && this !== big) { big = this; window.zipHurt--; b.hurt = true; } return b; };
  Blob.prototype.arrayBuffer = async function () { if (window.deaf) throw new DOMException("못 읽음", "NotFoundError"); const a = await read.call(this); if (this.hurt) new Uint8Array(a)[a.byteLength >> 1] ^= 1; return a; };
  addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none}"; document.head.append(s); }); // 개발할 때만 뜨는 표시가 폰에서 버튼을 가려요
  HTMLAnchorElement.prototype.click = function () { if (this.download) window.given.push({ url: this.href, name: this.download }); return click.call(this); };
});
await page.reload(); // 위 장치는 새로 연 화면부터 붙어요
let got = 0; page.on("download", () => got++);
const agree = async () => { const b = page.getByRole("button", { name: /^확인 후/ }); await W(500); if (await b.isVisible().catch(() => false)) await b.click(); };
const take = async (name, go) => { const [f] = await Promise.all([page.waitForEvent("download", { timeout: 45000 }), go()]); await f.saveAs(name); return fs.readFileSync(name); };
const none = async (label, go, seen) => { await W(700); const was = got; await go(); for (let i = 0; i < 150 && got === was && !(await seen.isVisible().catch(() => false)); i++) await W(200); await W(400); const said = await seen.isVisible().catch(() => false); ok(`${label}: 온전하지 않으면 내려받지 않고 알림`, got === was && said, `받음 ${got - was} · 알림 ${said}`); };
const zipGood = async (b) => { const z = await JSZip.loadAsync(b, { checkCRC32: true }).catch(() => null); return z && Object.values(z.files).filter((f) => !f.dir).length; };
const alive = async (part) => { const r = await page.evaluate(async () => { const o = []; for (const g of window.given) o.push([g.name, await fetch(g.url).then((r) => r.blob()).then((b) => b.size, () => 0)]); return o; }); ok(`${part}: 받는 주소가 그대로 살아 있음 (${r.length}개)`, r.length && r.every((x) => x[1] > 0), r.filter((x) => !x[1]).map((x) => x[0]).join(", ")); };
const set = (k, v) => page.evaluate(([k, v]) => { window[k] = v; }, [k, v]), ask = page.getByRole("alertdialog");
try {
  await sampleBoard(page, false); await W(800);
  // 보드 파일
  const board = await take("s.repick", () => page.getByRole("button", { name: "보드 내보내기" }).click().then(agree)); ok("보드 파일이 열림", JSON.parse(board).board.items.length > 0);
  await set("deaf", true); await none("보드 파일", () => page.getByRole("button", { name: "보드 내보내기" }).click().then(agree), ask); await shot("board-fail"); await set("deaf", false); if (await ask.isVisible()) await ask.getByRole("button").last().click();
  // 보드 이미지: 받자마자 창을 닫아요
  await page.getByRole("button", { name: "이미지로 내보내기" }).click(); const im = page.getByRole("dialog", { name: "보드를 이미지로" }), down = im.getByRole("button", { name: /저장|내려받기|다운로드|내보내기/ }).last(); await im.locator("img").first().waitFor({ timeout: 45000 });
  const png = await take("s.png", () => down.click().then(agree)); ok("보드 이미지가 열림", png.toString("latin1", 1, 4) === "PNG" && png.subarray(-12).includes("IEND")); await page.keyboard.press("Escape"); await im.waitFor({ state: "detached" });
  // 프로젝트 ZIP
  const d = page.getByRole("dialog", { name: "프로젝트 내보내기" }), open = async () => { await page.getByRole("button", { name: "프로젝트 백업" }).filter({ visible: true }).first().click(); await page.getByRole("button", { name: /^프로젝트 내보내기/ }).click(); await d.waitFor(); await d.getByRole("checkbox").nth(2).waitFor(); }, send = () => d.getByRole("button", { name: "내보내기", exact: true }).click().then(agree);
  await open(); await d.getByRole("checkbox", { name: /이미지/ }).uncheck(); await set("zipHurt", 1); const z = await take("s1.zip", send); const n = await zipGood(z); ok(`프로젝트 ZIP: 한 번 깨지면 다시 묶어서 온전함 (${n}개)`, n > 5 && (await page.evaluate(() => window.zipHurt)) === 0);
  await d.waitFor({ state: "detached" }); await open(); await d.getByRole("checkbox", { name: /이미지/ }).uncheck(); await set("zipHurt", 99); await none("프로젝트 ZIP", send, d.getByRole("alert")); await shot("zip-fail"); await set("zipHurt", 0); await page.keyboard.press("Escape");
  await W(12000); await alive("보드 · 프로젝트");
  // 고른 자료
  await page.goto(new URL("/", page.url()).href); await W(1500); await page.getByRole("searchbox").or(page.locator("input[type=text], input:not([type])")).first().fill("파우치"); await W(2500);
  const cards = page.locator("[aria-label='내 자료'] > li"); await cards.first().waitFor();
  const pick = async () => { const c = cards.first(); await c.scrollIntoViewIfNeeded(); const b = await c.boundingBox();
    if (!phone) { await page.mouse.move(b.x + b.width / 2, b.y + 60); await page.mouse.down(); await W(700); await page.mouse.up(); }
    else await c.locator("button, a").first().evaluate(async (el, [x, y]) => { const t = { identifier: 1, target: el, clientX: x, clientY: y }, fire = (k, l) => { const e = new Event(k, { bubbles: true, cancelable: true }); Object.assign(e, { touches: l, changedTouches: [t] }); el.dispatchEvent(e); }; fire("touchstart", [t]); await new Promise((r) => setTimeout(r, 700)); fire("touchend", []); }, [b.x + b.width / 2, b.y + 60]);
    await W(400); for (const i of [1, 2]) await cards.nth(i).getByRole("checkbox").click(); await page.getByRole("toolbar", { name: "고른 자료 정리" }).getByRole("button", { name: "다운로드" }).click(); await agree(); await s.waitFor(); await s.getByRole("radio").first().waitFor(); };
  const s = page.getByRole("dialog", { name: "고른 자료 다운로드" }), go = () => s.getByRole("button", { name: "다운로드" }).click();
  await pick(); const was = got; await go(); for (let i = 0; i < 40 && got < was + 3; i++) await W(100); ok("고른 자료 원본 3개가 다 옴", got === was + 3, got - was);
  await pick(); await set("deaf", true); await none("고른 자료", go, s.getByRole("alert")); await shot("pick-fail"); await set("deaf", false); await s.getByRole("radio").nth(1).check({ force: true }); ok("그 자리에서 ZIP으로 다시 받기", (await zipGood(await take("s2.zip", go))) === 3);
  // 문서 하나
  await page.getByRole("searchbox").or(page.locator("input[type=text], input:not([type])")).first().fill("pdf"); await W(2500);
  await cards.locator("button, a").first().click(); const v = page.getByRole("button", { name: "내려받기" }).filter({ visible: true }).first(); await v.waitFor(); await W(1500);
  const doc = await take("s.pdf", () => v.click().then(agree)); ok("문서가 열림", doc.length > 500 && (doc.toString("latin1", 0, 4) === "%PDF" || doc.toString("latin1", 0, 2) === "PK"), doc.length);
  await set("deaf", true); await none("문서", () => v.click().then(agree), ask); await shot("doc-fail"); await set("deaf", false);
  await W(5000); await alive("고른 자료 · 문서");
  ok("오류 없음", !errs.length, errs.slice(0, 3).join("\n"));
} catch (e) { bad++; console.log("❌ 멈춤", String(e).slice(0, 2500)); await shot("stop"); }
await ctx.close(); console.log(bad ? `❌ ${dev} ${bad}개` : `✅ ${dev} 모두 통과`); process.exit(bad ? 1 : 0);
