const { chromium } = (await import("playwright")).default;
const SITE = process.env.SITE || "http://localhost:3001";
const b = await chromium.launch({ channel: "chrome" });
const p = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
await p.goto(SITE); await p.waitForTimeout(4000);
await p.keyboard.press("Escape");
for (const n of ["도움말 닫기", "닫기"]) { const x = p.getByRole("button", { name: n }).first(); if (await x.isVisible().catch(() => false)) await x.click(); }
await p.getByRole("button", { name: /예시 보기$/ }).first().click();
await p.waitForTimeout(8000);
const href = await p.locator('a[href*="/drawer/"]').first().getAttribute("href");
const out = async (label) => {
  await p.waitForTimeout(5000);
  const log = await p.evaluate(() => window.__load().log);
  const t0 = Number(log[0]?.split(" ")[0] || 0);
  const late = log.filter((l) => Number(l.split(" ")[0]) - t0 > 30);
  console.log(`■ ${label}: 그림 등록 ${log.length}칸, 처음 묶음 뒤 늦게 ${late.length}칸`);
  for (const l of late.slice(0, 6)) console.log("   늦게: " + (Number(l.split(" ")[0]) - t0) + "ms " + l.split(" ").slice(1, 5).join(" "));
};
await p.reload(); await out("홈");
await p.goto(SITE + href); await out("프로젝트");
await b.close();
process.exit(0);
const log = [];
const t0 = Number(log[0]?.split(" ")[0] || 0);
console.log(log.map((l) => { const [t, ...r] = l.split(" "); return (Number(t) - t0) + "ms " + r.join(" "); }).filter((l, i, a) => i < 3 || i > a.length - 12).join("\n"));
await b.close();
