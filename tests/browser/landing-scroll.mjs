// 🧭 대문 스크롤바 · 보이는 위치 · 고른 색 테두리 (D386): node tests/browser/landing-scroll.mjs chrome|safari|android|iphone
import { openKeep, openMoru, URL0 } from "./lib.mjs";
const env = process.argv[2] || "chrome", phone = ["android", "iphone"].includes(env);
const { ctx, page } = await openKeep(env, URL0); page.setDefaultTimeout(15000); let bad = 0;
const ok = (n, v, more = "") => { console.log(v ? "✅" : "❌", n, v ? "" : more); if (!v) bad++; };
const see = () => page.evaluate(() => { const m = [...document.querySelectorAll(".page-pad")].find((x) => x.getClientRects().length), r = document.documentElement, b = m.getBoundingClientRect(), s = getComputedStyle(m); return { gap: innerWidth - Math.round(r.getBoundingClientRect().width), bar: getComputedStyle(r).scrollbarWidth, on: "landing" in r.dataset, pl: parseFloat(s.paddingLeft), pr: Math.round(innerWidth - b.right + parseFloat(s.paddingRight)), over: r.scrollWidth - innerWidth }; });
for (const w of phone ? [0] : [1024, 1366, 1920]) {
  if (w) await page.setViewportSize({ width: w, height: 800 });
  await page.goto(URL0 + "/?about"); await page.getByText("리픽 쓰기 전과 후").first().waitFor(); await page.waitForTimeout(1200);
  const a = await see(), n = w || "폰"; ok(`${n}: 대문 스크롤바 자리 없음`, a.on && a.gap === 0, JSON.stringify(a)); ok(`${n}: 좌우 여백 같음 · 옆으로 안 밀림`, Math.abs(a.pl - a.pr) <= 1 && a.over <= 0, JSON.stringify(a));
  if (!phone) { await page.keyboard.press("End"); await page.waitForTimeout(900); ok(`${n}: 키보드로 내려감`, (await page.evaluate(() => scrollY)) > 3000); }
}
if (!phone) await page.setViewportSize({ width: 1366, height: 900 });
// 보이는 위치: 넓은 사진은 좌우, 꼭 맞는 사진은 단추 없음
await page.evaluate(() => scrollTo(0, 0)); const cov = page.getByRole("radiogroup", { name: "바닷빛 문화축제 표지" }), pos = () => page.getByRole("group", { name: "보이는 위치" }).first();
await cov.scrollIntoViewIfNeeded(); await page.waitForTimeout(6500); await cov.getByRole("radio").nth(2).check(); await page.getByRole("group", { name: "프로젝트에 담은 사진" }).getByRole("button", { name: "사진 6" }).click(); await page.waitForTimeout(700);
const img = page.locator('img[src*="tide/04"][style*="object-position"]').first(), at = [];
for (const n of ["왼쪽", "오른쪽"]) { await pos().getByRole("button", { name: n }).click(); await page.waitForTimeout(800); at.push(await img.evaluate((i) => getComputedStyle(i).objectPosition)); } ok("넓은 사진: 왼쪽 · 오른쪽으로 움직임", at[0] === "0% 50%" && at[1] === "100% 50%", at.join(" / "));
await cov.getByRole("radio").nth(3).check(); await page.waitForTimeout(700); ok("꼭 맞는 사진: 위치 단추 없음", (await pos().getByRole("button").count()) === 0);
// 프로젝트로 가면 스크롤바가 돌아오고, 일정 막대 색은 너비에 따라
await openMoru(page); await page.waitForTimeout(900); const b = await see(); ok("프로젝트 화면은 대문 표시가 꺼짐", !b.on, JSON.stringify(b)); if (!phone) ok("프로젝트 화면은 스크롤바 그대로", b.bar !== "none", JSON.stringify(b));
await page.goto(page.url().split("?")[0] + "?view=plan"); const bar = page.locator("div[style*='--fill']").first(); await bar.waitFor(); await page.waitForTimeout(600);
const c = await bar.evaluate((e) => { const s = getComputedStyle(e), p = document.createElement("i"); p.style.background = s.getPropertyValue(innerWidth < 640 ? "--fill-phone" : "--fill"); document.body.append(p); const want = getComputedStyle(p).backgroundColor; p.remove(); return [s.backgroundColor, want, s.getPropertyValue("--fill") !== s.getPropertyValue("--fill-phone")]; }); ok("일정 막대: 폰은 또렷하게 · PC는 옅게", c[0] === c[1] && c[2], c.join(" / "));
console.log(bad ? `❌ ${bad}개` : "끝"); await ctx.close(); process.exit(bad ? 1 : 0);
