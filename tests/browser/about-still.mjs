// 📌 소개 페이지에서 도움말 창이 떠도 R 버튼 · 화면이 옆으로 안 밀리는지 (스크롤 막대가 보이는 상태로): node tests/browser/about-still.mjs [사진 폴더]
import pw from "playwright";
const P = process.argv[2]; let bad = 0;
const b = await pw.chromium.launch({ channel: "chrome", ignoreDefaultArgs: ["--hide-scrollbars"] });
for (const dark of [false, true]) {
  const page = await (await b.newContext({ viewport: { width: 1280, height: 720 }, locale: "ko-KR" })).newPage(); page.setDefaultTimeout(9000);
  await page.goto((process.env.SITE || "http://localhost:3001") + "/about"); await page.waitForTimeout(1500);
  if (dark) { await page.locator("header button").first().click(); await page.waitForTimeout(500); }
  const at = () => page.evaluate(() => [".rr-btn", "header"].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return `${r.x.toFixed(1)}~${r.right.toFixed(1)}`; }).join(" "));
  const a = await at(); await page.locator(".rr-btn").click(); await page.waitForTimeout(600);
  await page.getByRole("button", { name: /질문/ }).or(page.getByRole("link", { name: /질문/ })).last().click(); await page.frameLocator("iframe[title='리픽 도움말']").getByRole("dialog").waitFor(); await page.waitForTimeout(800);
  const c = await at(); if (P) await page.screenshot({ path: `${P}/a-${dark ? "dark" : "light"}.png` });
  await page.frameLocator("iframe[title='리픽 도움말']").getByRole("button", { name: /닫기/ }).first().click(); await page.waitForTimeout(500); const d = await at();
  const v = a === c && a === d; if (!v) bad++; console.log(v ? "✅" : "❌", dark ? "어두운 화면" : "밝은 화면", a, "→", c, "→", d);
}
await b.close(); console.log(bad ? `실패 ${bad}` : "모두 통과"); process.exit(bad ? 1 : 0);
