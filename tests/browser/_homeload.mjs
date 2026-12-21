// 홈 첫 방문(새 브라우저)에서 로딩 수가 어떻게 늘어나는지 — 확인용
const { chromium } = (await import("playwright")).default;
const SITE = process.env.SITE || "http://localhost:3001";
const b = await chromium.launch({ channel: "chrome" });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
const p = await ctx.newPage();
await p.addInitScript(() => { window.__emits = 0; });
const t0 = Date.now();
await p.goto(SITE, { waitUntil: "commit" });
if (process.env.SAMPLE) {
  await p.waitForTimeout(4000);
  await p.keyboard.press("Escape");
  for (const n of ["도움말 닫기", "닫기"]) { const x = p.getByRole("button", { name: n }).first(); if (await x.isVisible().catch(() => false)) await x.click(); }
  await p.getByRole("button", { name: /예시 보기$/ }).first().click();
  console.log("예시 만들기 누름 " + ((Date.now() - t0) / 1000).toFixed(2));
  await p.locator('a[href*="/drawer/"]').first().waitFor({ timeout: 60000 });
  await p.waitForTimeout(8000);
  console.log("프로젝트 생김 " + ((Date.now() - t0) / 1000).toFixed(2) + " → 새로고침");
  await p.reload({ waitUntil: "commit" });
}
let last = "";
while (Date.now() - t0 < Number(process.env.MS || 10000)) {
  const v = await p.evaluate(() => JSON.stringify(window.__load?.() ?? null)).catch(() => "?");
  if (v !== last) { console.log(((Date.now() - t0) / 1000).toFixed(2) + "초 " + v); last = v; }
  await p.waitForTimeout(50);
}
await b.close();
