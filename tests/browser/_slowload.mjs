// 느린 기기 흉내 (CPU 10배 느리게) 로 로딩 숫자가 어떻게 차오르는지 녹화 — 확인용
const { chromium } = (await import("playwright")).default;
const OUT = "C:/dev/huddling-mvp/submit/_slow";
const SITE = process.env.SITE || "http://localhost:3001";
const RATE = Number(process.env.RATE || 10);
const b = await chromium.launch({ channel: "chrome" });
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
const p = await ctx.newPage();
// 1) 보통 속도로 예시 자료를 한 번 만들어 둬요
await p.goto(SITE); await p.waitForTimeout(6000);
await ctx.addInitScript(() => { window.__lt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration); }).observe({ type: "longtask", buffered: true }); } catch {} });
const cdp = await ctx.newCDPSession(p);
const watch = async (label, go) => {
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
  const log = [];
  const t0 = Date.now();
  const iv = setInterval(async () => {
    const v = await p.evaluate(() => { const e = [...document.querySelectorAll("[data-load-percent]")].find((x) => getComputedStyle(x.closest(".fixed")).opacity !== "0"); const grays = document.querySelectorAll('[role=status][aria-label*="불러오는 중"]').length; const g = [...document.querySelectorAll(".fixed .rounded-full")].some((x) => /불러오는 중/.test(x.textContent) && getComputedStyle(x.closest(".fixed")).opacity !== "0"); const st = window.__load?.(); const lt = (window.__lt || []).splice(0).map((x) => Math.round(x)).join(","); return location.pathname.slice(0, 8) + " 회색" + grays + " " + (lt ? "[멈춤 " + lt + "ms] " : "") + (e ? e.textContent : g ? "글자만" : "-") + (st ? ` [${st.closing ? "끝내는중 " : ""}화면${st.screens} 목록${st.steps.join("/")} 사진${st.photos.join("/")} 목표${st.best}]` : ""); }).catch(() => "?");
    if (log.at(-1)?.[1] !== v) log.push([Date.now() - t0, v]);
  }, 40);
  await go();
  // 0.25초마다 가운데 로딩 표시 쪽을 찍어요
  const shots = [];
  for (let i = 0; i < (process.env.NOSHOT ? 0 : 40); i++) {
    const t = Date.now() - t0;
    const f = `${OUT}/${label.replace(/\s/g, "")}-${String(i).padStart(2, "0")}.jpg`;
    await p.screenshot({ path: f, quality: 70, clip: { x: 340, y: 200, width: 600, height: 400 } }).catch(() => {});
    shots.push([t, f]);
    if (t > 14000) break;
    await p.waitForTimeout(250);
  }
  if (process.env.NOSHOT) await p.waitForTimeout(13000);
  clearInterval(iv);
  console.log("SHOTS " + JSON.stringify(shots));
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  console.log(`\n■ ${label} (CPU ${RATE}배 느리게)`);
  console.log(log.map(([t, v]) => `${(t / 1000).toFixed(2)}초 ${v}`).join("\n"));
};
if (!process.env.ONLY_PROJECT) await watch("홈 새로고침", () => p.reload());
await p.waitForTimeout(1500);
await watch("프로젝트 열기", async () => {
  // 처음엔 예시가 없을 수 있어요: 둘러보기 예시 하나를 눌러 만들어요
  if (!(await p.locator('a[href*="/drawer/"]').count())) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    for (const n of ["도움말 닫기", "닫기"]) { const x = p.getByRole("button", { name: n }).first(); if (await x.isVisible().catch(() => false)) await x.click(); }
    await p.keyboard.press("Escape");
    await p.getByRole("button", { name: /예시 보기$/ }).first().click();
    await p.locator('a[href*="/drawer/"]').first().waitFor({ timeout: 60000 });
    await p.waitForTimeout(3000);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
  }
  const href = await p.locator('a[href*="/drawer/"]').first().getAttribute("href");
  console.log("열 프로젝트", href);
  await p.goto(SITE + href + (process.env.VIEW ? "?view=" + process.env.VIEW : ""), { waitUntil: "commit" });
});
await ctx.close();
await b.close();
