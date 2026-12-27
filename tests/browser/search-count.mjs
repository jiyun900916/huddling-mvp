// 🔎 찾기: 적힌 개수 = 실제로 보이는 개수. node tests/browser/search-count.mjs chrome|iphone [사진 폴더]
import { openKeep, openMoru } from "./lib.mjs"; const env = process.argv[2] || "chrome", P = process.argv[3], U = process.env.SITE || "http://localhost:3001";
const { ctx, page, errs } = await openKeep(env, U); page.setDefaultTimeout(12000); let bad = 0; const ok = (n, v, x = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, x); };
await openMoru(page); await page.waitForTimeout(4000); await page.goto(U); await page.waitForTimeout(2500); const box = page.locator("main input").filter({ visible: true }).first(); const num = (t) => +(t.match(/(\d+)개/)?.[1] ?? -1);
const seen = () => page.locator("[data-found]").count(); const line = () => page.locator("main [role=status]", { hasText: "’" }).first().innerText();
for (const w of ["오렌지", "로고", "견적서", "크라프트", "포스터"]) {
  await box.fill(w); await page.waitForTimeout(1500); const all = page.getByRole("button", { name: /모두 보기/ }); let said = null; if (await all.count()) { said = num(await all.first().innerText()); await all.first().click(); await page.waitForTimeout(700); }
  const total = num(await line()), n = await seen(); ok(`${w}: 모두 보기 ${said ?? "-"} = 줄 ${total} = 보임 ${n}`, total === n && (said === null || said === n)); if (P) await page.screenshot({ path: `${P}/search-${env}-${w}.png`, fullPage: true, scale: "css" });
  const tabs = page.getByRole("group", { name: "어디서 찾을지" }).getByRole("button"); const boards = +(await tabs.nth(2).innerText()).match(/\d+/)[0], plans = +(await tabs.nth(3).innerText()).match(/\d+/)[0]; console.log("  보드", boards, "일정", plans);
  if (w === "오렌지") ok("오렌지: 예시의 보드 · 일정에서도 찾음", boards > 0 && plans > 0);
  const kinds = page.getByRole("group", { name: "찾은 자료 종류" }).getByRole("button"); for (let i = 1; i < (await kinds.count()); i++) { const k = await kinds.nth(i).innerText(); await kinds.nth(i).click(); await page.waitForTimeout(150); const c = +k.match(/\d+/)[0], tab = +(await tabs.nth(0).innerText()).match(/\d+/)[0]; if ((await seen()) !== c || tab !== c) ok(`${w} · ${k.replace(/\s+/g, " ")}`, false, `보임 ${await seen()} · 탭 ${tab}`); } await kinds.nth(0).click();
}
{ const real = errs.filter((e) => !/Failed to load resource blob:/.test(e)); errs.length = 0; errs.push(...real); } /* 사파리만: 지나간 그림 주소 */ ok("오류 없음", !errs.length, errs.slice(0, 2).join(" | ")); console.log(bad ? `실패 ${bad}` : "모두 통과"); await ctx.close(); process.exit(bad ? 1 : 0);
