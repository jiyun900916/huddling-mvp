// 🔗 할 일이 모두 끝나도 프로젝트를 저절로 완료하지 않고 물어봐요 (D409)
// node tests/browser/todo-finish.mjs chrome|iphone [사진 폴더]
import { openKeep, URL0 } from "./lib.mjs";
const env = process.argv[2] ?? "chrome", P = process.argv[3];
const { ctx, page, errs } = await openKeep(env);
let bad = 0;
const ok = (t, v, more = "") => { if (!v) bad++; console.log(`${v ? "✅" : "❌"} ${t}${v ? "" : ` — ${more}`}`); };
const wait = (n = 600) => page.waitForTimeout(n);
const ask = page.getByRole("alertdialog").filter({ hasText: "할 일이 모두 끝났어요" });
try {
  const inline = page.getByRole("region", { name: "새 프로젝트 만들기" });
  if (!(await inline.isVisible())) await page.locator("main").getByRole("button", { name: /새 프로젝트/ }).first().click();
  await page.getByLabel("프로젝트 이름").filter({ visible: true }).first().fill("완료 검사");
  await page.getByRole("button", { name: "만들기", exact: true }).filter({ visible: true }).first().click();
  await page.waitForURL(/drawer/, { timeout: 30000 });
  const base = page.url().split("?")[0], id = base.split("/drawer/")[1];
  const status = () => page.evaluate((id) => new Promise((r) => { const q = indexedDB.open("repick"); q.onsuccess = () => { const g = q.result.transaction("drawers").objectStore("drawers").get(id); g.onsuccess = () => { q.result.close(); r(g.result?.status ?? "없음"); }; }; }), id);
  await page.goto(base + "?view=plan");
  const box = page.getByRole("textbox", { name: "할 일 더하기" }).filter({ visible: true }).first();
  await box.waitFor(); await wait(1000);
  for (const t of ["첫째 일", "둘째 일"]) { await box.fill(t); await box.press("Enter"); await wait(); }
  await page.getByRole("group", { name: "일정 보기" }).getByRole("button", { name: "할 일" }).click(); await wait(900);
  const tick = async (t) => { const c = page.getByRole("checkbox", { name: `${t} 완료` }); if (!(await c.isVisible().catch(() => false))) await page.locator("button[aria-expanded=false]", { hasText: "완료한 작업" }).first().click(); await c.click(); await wait(); };
  const was = await status();
  await tick("첫째 일");
  ok("하나만 끝내면 묻지 않고 상태도 그대로", !(await ask.isVisible()) && (await status()) === was, await status());
  await tick("둘째 일");
  ok("모두 끝내면 물어봐요", await ask.isVisible());
  ok("묻는 동안 아직 완료가 아니에요", (await status()) !== "done", await status());
  if (P) await page.screenshot({ path: `${P}/todo-finish-${env}.png` });
  await ask.getByRole("button", { name: "그대로 두기" }).click(); await wait();
  ok("[그대로 두기]: 프로젝트는 그대로", (await status()) === was, await status());
  await tick("둘째 일"); // 다시 풀기
  await tick("둘째 일");
  await page.keyboard.press("Escape"); await wait();
  ok("Esc로 닫아도 완료되지 않아요", !(await ask.isVisible()) && (await status()) !== "done", await status());
  await tick("둘째 일"); await tick("둘째 일");
  await ask.getByRole("button", { name: "프로젝트 완료" }).click(); await wait();
  ok("[프로젝트 완료]: 완료로 바뀌어요", (await status()) === "done", await status());
  // 여러 개 한 번에 → 되돌리기
  await tick("첫째 일"); await tick("둘째 일");
  const mid = await status(); ok("할 일을 다시 풀면 완료도 풀려요", mid !== "done", mid);
  const many = async () => { await page.getByRole("button", { name: "여러 개 선택" }).filter({ visible: true }).first().click(); await page.getByRole("button", { name: "모두", exact: true }).filter({ visible: true }).first().click(); await page.getByRole("button", { name: "고른 할 일 상태 바꾸기" }).click(); await page.getByRole("menu", { name: "진행 상태" }).getByRole("menuitemradio", { name: "완료" }).click(); await wait(); };
  await many(); ok("여러 개를 한 번에 끝내도 물어봐요", await ask.isVisible());
  await ask.getByRole("button", { name: "프로젝트 완료" }).click(); await wait();
  ok("한 번에 끝내고 완료", (await status()) === "done", await status());
  await page.getByRole("button", { name: /되돌리기/ }).first().click(); await wait(900);
  ok("되돌리면 프로젝트 상태도 돌아와요", (await status()) === mid, `${mid} → ${await status()}`);
  ok("오류 없음", !errs.length, errs.slice(0, 2).join(" | "));
} catch (e) { bad++; console.log("❌ 멈춤", String(e).slice(0, 400)); await page.screenshot({ path: `todo-finish-${env}-stop.png` }); }
await ctx.close(); console.log(bad ? `${bad}개 실패` : "모두 통과"); process.exit(bad ? 1 : 0);
