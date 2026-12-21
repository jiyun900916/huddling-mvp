// 넓은 화면 점검 캡처: node tests/browser/wideshots.mjs <저장 폴더> (SITE 기본 localhost:3001)
import path from "node:path";
import { createRequire } from "node:module";
const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const { chromium } = (await import("playwright")).default;
const SITE = process.env.SITE ?? "http://localhost:3001";
const OUT = process.argv[2];
const ALL = { "1920": [1920, 1080], "1440": [1440, 900], "laptop13": [1280, 800], "tablet12": [1024, 1366], "tablet11": [834, 1194], "tablet8": [744, 1133], iphone: [390, 844], iphoneSE: [375, 667], iphoneMax: [430, 932], galaxyS: [360, 780], galaxyUltra: [412, 915], galaxyFlip: [360, 880], flipCover: [320, 340], iphone17: [402, 874], iphoneAir: [420, 912], iphone17ProMax: [440, 956], galaxyS25Ultra: [412, 891], flip7Open: [412, 961], flip7Cover: [360, 398], phoneLandscape: [844, 390] };
const sizes = (process.env.SIZES ?? Object.keys(ALL).join(",")).split(",").map((k) => [k, ...ALL[k]]);
const b = await chromium.launch({ channel: "chrome" });
for (const [tag, w, h] of sizes) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 1100 ? 2 : 1, locale: "ko-KR", isMobile: w < 500, hasTouch: w < 1100 });
  await ctx.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e.message).slice(0, 120)));
  page.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 120)); });
  // 📏 깨지는 곳 찾기: 가로 밀림 · 화면 밖 요소 · 작은 누름 칸(터치) · 넘친 글자
  const check = (name) => page.evaluate(({ touch }) => {
    const W = document.documentElement.clientWidth, out = [];
    if (document.documentElement.scrollWidth > W + 1) out.push(`가로 밀림 ${document.documentElement.scrollWidth - W}px`);
    const label = (el) => (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().replace(/\s+/g, " ").slice(0, 24);
    const visible = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.opacity !== "0"; };
    const inScroller = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === "auto" || o === "scroll" || o === "hidden" || o === "clip") return true; } return false; };
    for (const el of document.querySelectorAll("button, a, input, [role=button], h1, h2, h3, p, img")) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue; // 읽기 프로그램 전용(sr-only)은 빼요
      if (el.closest("[aria-hidden=true], [inert]")) continue; // 닫혀서 숨은 메뉴는 빼요
      if ((r.right > W + 1 || r.left < -1) && !inScroller(el)) out.push(`화면 밖: ${label(el)} (${Math.round(r.left)}~${Math.round(r.right)})`);
      if (touch && el.matches("button, a, [role=button]") && r.top >= 0 && r.bottom <= innerHeight && (Math.max(r.width, parseFloat(getComputedStyle(el, "::before").width) || 0, parseFloat(getComputedStyle(el, "::after").width) || 0) < 44 || Math.max(r.height, parseFloat(getComputedStyle(el, "::before").height) || 0, parseFloat(getComputedStyle(el, "::after").height) || 0) < 44) && !el.closest("[aria-hidden=true]")) out.push(`작은 누름 칸: ${label(el)} ${Math.round(r.width)}×${Math.round(r.height)}`);
      if (el.matches("button, h1, h2, h3") && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).textOverflow !== "ellipsis" && getComputedStyle(el).overflow !== "visible") out.push(`글자 잘림: ${label(el)}`);
    }
    return [...new Set(out)].slice(0, 12);
  }, { touch: w < 1100 });
  const shot = async (name) => {
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT, `${tag}-${name}.jpg`), quality: 80 });
    const found = await check(name);
    // ♿ 접근성 (WCAG 2.2 AA · axe-core): 크기마다 대비 · 이름 · 겹침이 달라질 수 있어요
    if (!process.env.NO_AXE) {
      await page.addScriptTag({ path: AXE }).catch(() => {});
      const ax = await page.evaluate(async () => {
        const r = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } });
        return r.violations.map((v) => `접근성 ${v.id} ${v.nodes.length}곳: ${(v.nodes[0]?.html || "").slice(0, 80)}`);
      }).catch((e) => [`접근성 검사 실패 ${e.message.slice(0, 60)}`]);
      found.push(...ax);
    }
    console.log(found.length ? "⚠" : "✅", tag, name, found.length ? "\n   - " + found.join("\n   - ") : "");
  };
  await page.goto(SITE + "/about");
  await page.getByRole("button", { name: "자동 넘김 멈추기" }).click().catch(() => {});
  await shot("1-about");
  await page.goto(SITE + "/");
  await page.getByText(/보고 있는 예시\s*3/).waitFor({ timeout: 90000 });
  await page.waitForFunction(() => !document.body.innerText.includes("불러오는 중"), null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(3000);
  await page.keyboard.press("Escape");
  const list = page.getByRole("heading", { name: /예시 프로젝트 미리보기/ });
  const top = await list.evaluate((el) => el.getBoundingClientRect().top + window.scrollY - 16);
  await page.evaluate((y) => window.scrollTo(0, y), top);
  await shot("2-home-rows");
  await page.getByRole("button", { name: "묶음 보기" }).click();
  await page.evaluate((y) => window.scrollTo(0, y), top);
  await shot("3-home-bundles");
  await page.goto(SITE + "/?sample=moru");
  await page.waitForURL(/drawer/, { timeout: 60000 });
  await page.waitForTimeout(3000);
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "자료" }).scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, -20));
  await shot("4-project");
  await page.getByRole("button", { name: "시안", exact: true }).click().catch(() => {});
  await shot("5-drafts");
  if (errs.length) console.log("⚠", tag, "콘솔 오류:", [...new Set(errs)].slice(0, 5).join(" | "));
  await ctx.close();
}
await b.close();
