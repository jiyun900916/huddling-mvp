// 🔓 대문 '로그인하면' 칸 (D394): node tests/browser/landing-gain.mjs chrome|safari|android|iphone
import { open, URL0 } from "./lib.mjs";
const env = process.argv[2] || "chrome", phone = ["android", "iphone"].includes(env);
const { b, page } = await open(env, URL0); page.setDefaultTimeout(15000); let bad = 0;
const ok = (n, v, more = "") => { console.log(v ? "✅" : "❌", n, v ? "" : more); if (!v) bad++; };
const go = async () => { await page.goto(URL0 + "/?about"); await page.locator("[data-gain]").waitFor(); await page.waitForTimeout(1500); };
await go(); const g = page.locator("[data-gain]"), s = g.locator("[data-step]"), btn = g.locator("button[aria-pressed]");
const mid = () => g.locator("[data-panel]").evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
for (let i = 0; i < 3; i++) { await mid(); await page.waitForTimeout(150); }
await page.evaluate(() => scrollBy({ top: -2000, behavior: "instant" })); await page.waitForTimeout(500); await mid();
// 매 순간 단계와 흰 줄 개수를 세요
const r = await page.evaluate(() => new Promise((done) => {
  const s = document.querySelector("[data-step]"), steps = []; let lines = 0, drift = 0; const t0 = performance.now();
  const f = () => {
    const b = s.getBoundingClientRect(); if (steps.at(-1) !== s.dataset.step) steps.push(s.dataset.step);
    lines = Math.max(lines, new Set([...s.querySelectorAll("[data-layer]")].map((l) => { const i = l.querySelector("img").getBoundingClientRect(); drift = Math.max(drift, Math.abs(i.left + i.width / 2 - b.left - b.width / 2)); return Math.round(l.lastElementChild.getBoundingClientRect().left - b.left); }).filter((x) => x > 0 && x < b.width - 1)).size);
    if (performance.now() - t0 < 7000) requestAnimationFrame(f); else done({ steps: steps.join(","), lines, drift });
  }; f();
}));
ok("하나씩 차례로 체크되고 멈춤", r.steps.endsWith("-1,0,1,2,3"), r.steps);
ok("지나가는 줄은 언제나 하나", r.lines === 1, String(r.lines)); ok("움직이는 동안 사진은 제자리", r.drift < 1.5, String(r.drift));
const hs = []; for (let i = 0; i < 4; i++) { await btn.nth(i).click(); await page.waitForTimeout(1300); hs.push(Math.round((await g.boundingBox()).height)); }
ok("눌러서 다시 보기", (await s.getAttribute("data-step")) === "3"); ok("단계를 바꿔도 높이 그대로", new Set(hs).size === 1, hs.join());
for (const w of phone ? [0] : [320, 640, 768, 1366, 1920]) {
  if (w) { await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(400); }
  const z = await s.evaluate((e) => ({ sq: [...e.querySelectorAll("img")].every((i) => { const q = i.getBoundingClientRect(); return Math.abs(q.width - q.height) < 1; }), over: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
  ok(`${w || "폰"}: 사진이 늘어나지 않음 · 옆으로 안 밀림`, z.sq && z.over <= 0, JSON.stringify(z));
}
ok("누르는 곳 44px 이상", await btn.evaluateAll((l) => l.every(((b) => { const a = getComputedStyle(b, "::after"), t = a.position === "absolute" ? parseFloat(a.height) || 0 : 0; return Math.max(b.getBoundingClientRect().height, t) >= (matchMedia("(pointer: coarse)").matches ? 43.5 : (b.matches(".tap") || b.className.includes("after:-inset-y-1") ? 24 : 43.5)); }))));
await mid(); await page.waitForTimeout(800); await btn.nth(1).focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(200);
ok("키보드로 고르고 설명을 읽어 줌", (await s.getAttribute("data-step")) === "1" && (await g.locator("[aria-live]").textContent()).includes("필요한 부분"));
await page.emulateMedia({ reducedMotion: "reduce" }); await go(); await mid(); await page.waitForTimeout(1500);
ok("움직임 줄이기: 처음부터 끝 모습", (await s.getAttribute("data-step")) === "3");
await g.getByRole("link", { name: "회원가입" }).click(); await page.waitForURL(/\/login/); ok("회원가입으로 이동", page.url().includes("step=start"), page.url());
console.log(bad ? `❌ ${bad}개` : "끝"); await b.close(); process.exit(bad ? 1 : 0);
