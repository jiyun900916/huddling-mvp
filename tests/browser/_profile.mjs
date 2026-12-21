// 프로젝트 화면을 열 때 어떤 부품이 시간을 쓰는지 (CPU 10배 느리게) — 확인용
const { chromium } = (await import("playwright")).default;
const SITE = process.env.SITE || "http://localhost:3001";
const b = await chromium.launch({ channel: "chrome" });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
const p = await ctx.newPage();
await p.goto(SITE); await p.waitForTimeout(4000);
await p.keyboard.press("Escape");
for (const n of ["도움말 닫기", "닫기"]) { const x = p.getByRole("button", { name: n }).first(); if (await x.isVisible().catch(() => false)) await x.click(); }
await p.getByRole("button", { name: /예시 보기$/ }).first().click();
await p.waitForTimeout(8000);
const href = await p.locator('a[href*="/drawer/"]').first().getAttribute("href");
const cdp = await ctx.newCDPSession(p);
await cdp.send("Profiler.enable");
await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 10 });
await cdp.send("Profiler.start");
await p.goto(SITE + href + (process.env.VIEW ? "?view=" + process.env.VIEW : ""));
await p.waitForTimeout(9000);
const { profile } = await cdp.send("Profiler.stop");
// 부품(대문자로 시작하는 함수) 단위로 '자기 + 아래' 시간 합치기
const byId = new Map(profile.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const self = new Map();
const dts = profile.timeDeltas;
profile.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (dts[i] ?? 0)));
const total = new Map();
for (const [id, t] of self) {
  const seen = new Set();
  let cur = id;
  while (cur) {
    const fn = byId.get(cur).callFrame.functionName;
    if (/^[A-Z][A-Za-z0-9]+$/.test(fn) && !seen.has(fn)) { seen.add(fn); total.set(fn, (total.get(fn) ?? 0) + t); }
    cur = parent.get(cur);
  }
}
console.log([...total].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([f, t]) => `${(t / 1000).toFixed(0).padStart(6)}ms ${f}`).join("\n"));
await b.close();
