// 📣 소식 카드: 쓰던 사람의 PC · 폴더폰에는 '칸을 창으로 떼기', 폰 세로에는 안 떠요: node tests/browser/news-panels.mjs [그림 폴더]
import { chromium } from "playwright";
import { URL0 } from "./lib.mjs";
const out = process.argv[2] === "chrome" ? process.argv[3] : process.argv[2];
const b = await chromium.launch({ channel: "chrome", args: ["--disable-blink-features=AutomationControlled"] });
let bad = 0;
for (const [w, h, seen, want] of [[1280, 800, "2026-12-boards", "칸을 창으로 떼기"], [690, 829, "2026-12-boards", "칸을 창으로 떼기"], [390, 780, "2026-12-boards", ""], [390, 780, "2026-12-mood", "보드 여러 개"], [1280, 800, "2026-12-mood", "보드 여러 개"], [1280, 800, "2026-12-panels", ""], [1280, 800, "", ""]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: "ko-KR", deviceScaleFactor: 2 });
  await ctx.addInitScript((s) => { Object.defineProperty(navigator, "webdriver", { get: () => false }); if (s && !localStorage.getItem("repick:news")) { localStorage.setItem("repick:news", s); localStorage.setItem("repick:samples-started", "1"); localStorage.setItem("repick:film-intro", "done"); } }, seen);
  const page = await ctx.newPage();
  await page.goto(URL0 + "/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(4000);
  const got = (await page.locator("[data-news] h2").innerText({ timeout: 500 }).catch(() => "")) || "";
  const good = got === want;
  if (!good) bad++;
  console.log(good ? "✅" : "❌", `${w}px · 본 소식 ${seen || "없음(처음)"} →`, got || "안 뜸");
  if (out && got === "칸을 창으로 떼기") { await page.keyboard.press("Escape"); await page.waitForTimeout(600); await page.screenshot({ path: `${out}/news-${w}.png` }); await page.locator("[data-news]").screenshot({ path: `${out}/news-card-${w}.png` }); }
  await ctx.close();
}
// [확인] · [소식 그만 보기] · 다시 켜기 (D356)
{
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: "ko-KR" });
  await ctx.addInitScript(() => { Object.defineProperty(navigator, "webdriver", { get: () => false }); if (!localStorage.getItem("repick:news")) { localStorage.setItem("repick:news", "2026-12-mood"); localStorage.setItem("repick:samples-started", "1"); } });
  const page = await ctx.newPage(), card = page.locator("[data-news]");
  const ok = (n, v) => { if (!v) bad++; console.log(v ? "✅" : "❌", n); };
  const go = async (u = "/") => { await page.goto(URL0 + u, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(3500); const c = page.getByRole("button", { name: "도움말 닫기" }); if (u === "/" && (await c.isVisible().catch(() => false))) await c.click(); };
  await go(); ok("그림이 보임", await card.locator("img").evaluate((i) => i.naturalWidth > 400));
  await card.getByRole("button", { name: "확인" }).click(); ok("[확인]으로 닫힘", !(await card.isVisible()));
  await go(); ok("본 소식은 다시 안 뜸", (await card.locator("h2").textContent({ timeout: 500 }).catch(() => "")) !== "보드 여러 개");
  if (!(await card.isVisible())) { await page.evaluate(() => localStorage.setItem("repick:news", "2026-12-mood")); await go(); }
  await card.getByRole("button", { name: "소식 그만 보기" }).click(); await page.getByText("새 기능 소식을 껐어요").waitFor();
  await page.evaluate(() => localStorage.setItem("repick:news", "2026-12-mood")); await go(); ok("꺼 두면 안 뜸", !(await card.isVisible()));
  await go("/?help=guide"); const sw = page.getByRole("switch", { name: /새 기능 소식/ }); await sw.click(); ok("다시 켜짐", (await sw.getAttribute("aria-checked")) === "true");
  await go(); ok("꺼 둔 동안의 소식은 안 뜸", !(await card.isVisible()));
  await ctx.close();
}
await b.close();
console.log(bad ? `실패 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
