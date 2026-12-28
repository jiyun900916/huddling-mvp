// 🔁 내보낸 보드로 이어서 작업하기: 프로젝트 ZIP 속 보드 파일 → 자료가 하나도 없는 새 브라우저의 새 프로젝트에 불러와 옮기기 · 글 고치기 · 더하기 · 되돌리기 · 새로고침
// 먼저 project-out.mjs가 p-file.zip을 만들어 둬야 해요: node tests/browser/board-continue.mjs chrome|safari|firefox [사진 폴더]
import { openKeep } from "./lib.mjs";
import JSZip from "jszip";
import fs from "node:fs";
const env = process.argv[2] ?? "chrome", P = process.argv[3];
const zip = await JSZip.loadAsync(fs.readFileSync("p-file.zip"));
fs.writeFileSync("go-on.repick", await zip.file(/\.repick$/)[0].async("nodebuffer"));
const src = JSON.parse(fs.readFileSync("go-on.repick", "utf8"));
const { ctx, page, errs } = await openKeep(env, process.env.SITE || "http://localhost:3001");
let bad = 0; const ok = (n, v, m = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, v ? "" : m); };
const wait = (ms) => page.waitForTimeout(ms), shot = async (n) => P && page.screenshot({ path: `${P}/c${n}-${env}.png` });
const db = (store) => page.evaluate((s) => new Promise((res) => { indexedDB.open("repick").onsuccess = (e) => { const g = e.target.result.transaction(s).objectStore(s).getAll(); g.onsuccess = () => { e.target.result.close(); res(g.result.map((r) => (s === "picks" ? { id: r.id, drawerIds: r.drawerIds, image: !!r.image, file: !!r.file } : r))); }; }; }), store);
const board = async () => (await db("boards")).find((r) => location0.endsWith(r.drawerId))?.more?.[0];
let location0 = "";
const at = (id) => page.locator(`[data-board-item="${id}"]`).first().boundingBox();
try {
  await page.getByRole("button", { name: /새 프로젝트/ }).first().click(); await wait(800); await shot(0);
  const name = page.getByRole("textbox", { name: /이름/ }).first(); await name.fill("이어서 작업"); await name.press("Enter"); await wait(1500);
  if (!/drawer\//.test(page.url())) { const b = page.getByRole("button", { name: /만들기|저장/ }).last(); if (await b.isVisible().catch(() => false)) await b.click(); await wait(1500); }
  if (!/drawer\//.test(page.url())) await page.getByRole("link", { name: /이어서 작업/ }).first().click();
  await page.waitForURL(/drawer\//); location0 = new URL(page.url()).pathname;
  await page.getByRole("tab", { name: /보드/ }).click(); await wait(1000); await shot(1);
  await page.getByRole("button", { name: "빈 보드 시작하기" }).click(); await page.locator("[data-board-tabs]").waitFor(); await wait(800);
  await page.getByLabel("보드 파일 고르기").setInputFiles("go-on.repick");
  await page.waitForFunction(() => document.querySelectorAll("[data-board-tabs] [role=tab]").length === 2); await wait(3000); await shot(2);
  let b = await board(); const n0 = b.items.length;
  ok(`새 프로젝트에 보드가 들어옴 (${n0}개)`, n0 === src.board.items.length, `${n0} ${src.board.items.length}`);
  const picks = (await db("picks")).filter((p) => p.drawerIds.some((d) => location0.endsWith(d)));
  ok(`자료도 함께 들어옴 (${picks.length}개)`, picks.length === src.picks.length && b.items.filter((i) => i.type === "pick").every((i) => picks.some((p) => p.id === i.pickId)));
  ok("사진이 모두 보임", await page.evaluate(() => [...document.querySelectorAll("[data-board-item] img")].every((i) => i.complete && i.naturalWidth > 0)));
  const e = page.getByRole("button", { name: "편집하기" }).first(); if (await e.isVisible().catch(() => false)) await e.click(); await wait(600);
  const inView = async (list, top = 330) => { for (const it of list) { const q = await at(it.id); if (q && q.y > top && q.y + q.height < 700 && q.x > 60) return it; } };
  const loose = b.items.filter((i) => !i.group && !i.locked && !i.hidden);
  // 옮기기
  const pic = await inView(loose.filter((i) => i.type === "pick")); let q = await at(pic.id);
  await page.mouse.move(q.x + q.width / 2, q.y + q.height / 2); await page.mouse.down(); await page.mouse.move(q.x + q.width / 2 - 90, q.y + q.height / 2 + 40, { steps: 10 }); await page.mouse.up(); await wait(1200);
  const spot = async (id) => { const i = (await board()).items.find((x) => x.id === id); return i && [Math.round(i.x), Math.round(i.y)].join(); };
  const was = `${Math.round(pic.x)},${Math.round(pic.y)}`; const moved = await spot(pic.id); ok("자료 옮기기", moved !== was, moved); await shot(3);
  await page.keyboard.press("Control+z"); await wait(1200); ok("되돌리기", (await spot(pic.id)) === was, await spot(pic.id));
  await page.keyboard.press("Control+y"); await wait(1200); ok("다시 하기", (await spot(pic.id)) === moved, await spot(pic.id));
  await page.keyboard.press("Escape"); await wait(200); await page.keyboard.press("Escape"); await wait(300);
  await wait(1200); // 메뉴 줄이 접히며 화면이 움직여요. 멈춘 뒤에 자리를 재요
  // 글 고치기
  const txt = loose.find((i) => i.type === "text" && i.text.startsWith("따뜻하고")); q = await at(txt.id);
  await page.mouse.dblclick(q.x + Math.min(20, q.width / 2), q.y + q.height / 2); await wait(600);
  await shot("3b"); ok("두 번 누르면 글상자가 열림", (await page.getByLabel("글상자 글").filter({ visible: true }).count()) === 1, JSON.stringify(q)); await page.keyboard.press("End"); await page.keyboard.type(" 고침"); await page.keyboard.press("Escape"); await wait(1200);
  ok("글 고치기", (await board()).items.find((x) => x.id === txt.id)?.text.includes("고침"), (await board()).items.find((x) => x.id === txt.id)?.text);
  await page.keyboard.press("Escape"); await wait(300);
  // 새로 더하기
  const box = await page.locator("[data-board-tabs]").boundingBox();
  await page.keyboard.press("t"); await wait(300); await page.mouse.click(box.x + 90, box.y + 330); await wait(500); await page.keyboard.type("새 글"); await page.keyboard.press("Escape"); await wait(1200);
  ok("새 글 더하기", (await board()).items.some((x) => x.type === "text" && x.text === "새 글")); await shot(4);
  // 새로고침
  const now = JSON.stringify((await board()).items); await page.reload(); await page.locator("[data-board-item]").first().waitFor(); await wait(3000);
  b = await board(); ok("새로고침해도 그대로", JSON.stringify(b.items) === now);
  ok("화면에도 고친 글과 새 글이 보임", (await page.locator("[data-board-item]").filter({ hasText: "고침" }).count()) > 0 && (await page.locator("[data-board-item]").filter({ hasText: "새 글" }).count()) > 0); await shot(5);
  // 고친 보드를 다시 내보내기
  const [f] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "보드 내보내기" }).click()]); await f.saveAs("go-on2.repick");
  ok("고친 것을 다시 내보내기", JSON.parse(fs.readFileSync("go-on2.repick", "utf8")).board.items.some((i) => i.text === "새 글"));
  ok("오류 없음", !errs.length, errs.slice(0, 3).join("\n"));
} catch (e) { bad++; console.log("❌ 멈춤", String(e).slice(0, 500)); if (P) await page.screenshot({ path: `${P}/c-멈춤-${env}.png` }); }
await ctx.close(); console.log(bad ? `실패 ${bad}` : "모두 통과"); process.exit(bad ? 1 : 0);
