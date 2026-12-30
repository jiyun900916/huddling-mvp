// 🕘 대문 위쪽(결과 없이 시작) · 찾기 탭 키보드 · 최근/추천 검색어 펼침 칸. node tests/browser/search-words.mjs chrome|iphone [사진 폴더]
import { openKeep, openMoru } from "./lib.mjs";
const env = process.argv[2] || "chrome", P = process.argv[3], U = process.env.SITE || "http://localhost:3001";
const { ctx, page, errs } = await openKeep(env, U); page.setDefaultTimeout(9000); let bad = 0;
await ctx.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false })); await page.reload(); // 처음 온 사람처럼 예시가 저절로 담기게
const ok = (n, v, x = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, x); };
const box = page.locator("[data-bigbox] input:not([type=file])").first(), W = page.locator("[data-words]"), pic = async (n) => { if (P) await page.screenshot({ path: `${P}/words-${env}-${n}.png`, scale: "css" }); };
await box.waitFor({ timeout: 20000 }); await page.waitForTimeout(3000);
ok("대문: 검색창 빈 채로 시작", (await box.inputValue()) === "" && !(await page.locator("[data-found]").count())); await pic("landing");
await box.click(); await page.waitForTimeout(300); ok("대문: 추천이 두 번 안 보임", !(await W.getByText("추천 검색어").count()));
await page.getByRole("button", { name: "오렌지", exact: true }).first().click(); await page.waitForTimeout(3500);
ok("대문: 낱말을 누르면 결과", (await page.locator("[data-found]").count()) > 0, await page.locator("[data-found]").count()); await pic("landing-hit");
if (env === "chrome") { const t = page.getByRole("tab"); await t.first().focus(); await page.keyboard.press("ArrowRight"); ok("탭: 화살표로 옮김", (await page.getByRole("tab", { selected: true }).innerText()) === "검색 방법"); await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight"); ok("탭: 끝에서 처음으로", (await page.getByRole("tab", { selected: true }).innerText()) === "검색되는 자료"); }
await openMoru(page); await page.waitForTimeout(3500); await page.evaluate(() => localStorage.setItem("repick:madeOnce", "1")); await page.goto(U); await page.waitForTimeout(2500);
await box.click(); await page.waitForTimeout(400); const g = W.getByRole("group", { name: "추천 검색어" }), ideas = await g.getByRole("button").allInnerTexts(); ok("추천 검색어 나옴", ideas.length > 1, ideas.join(", "));
for (const w of ideas) { await box.fill(w); await page.waitForTimeout(700); ok(`추천 ‘${w}’ → 결과 있음`, (await page.locator("[data-found]").count()) > 1, await page.locator("[data-found]").count()); }
for (const w of ["견적서", "크라프트"]) { await box.fill(w); await box.press("Enter"); await page.waitForTimeout(500); }
await box.fill("간판"); await page.waitForTimeout(2800); await box.fill(""); await page.waitForTimeout(500); // Enter 없이 2초
const rec = async () => (await W.locator("li").allInnerTexts()).map((t) => t.trim()); let r = await rec(); ok("최근 검색어 (새것부터 · Enter 없이 본 것도)", r[0] === "간판" && r[1] === "크라프트" && r[2] === "견적서", r.join(", ")); await page.waitForTimeout(P ? 2500 : 0); await pic("open");
ok("소식 카드가 안 가림", !(await page.locator("[data-news]").isVisible().catch(() => false)));
const small = await W.getByRole("button").evaluateAll((l) => l.filter((b) => { const q = b.getBoundingClientRect(); return !((b) => { const a = getComputedStyle(b, "::after"), t = a.position === "absolute" ? parseFloat(a.height) || 0 : 0; return Math.max(b.getBoundingClientRect().height, t) >= (matchMedia("(pointer: coarse)").matches ? 43.5 : (b.matches(".tap") || b.className.includes("after:-inset-y-1") ? 24 : 43.5)); })(b) || q.width < 24; }).length); ok("누르는 칸 44px", !small, small);
const b = await W.boundingBox(), q = await page.locator("[data-bigbox]").boundingBox(); ok("검색창과 폭 같음", Math.abs(b.width - q.width) < 1.5 && Math.abs(b.x - q.x) < 1.5);
await W.getByRole("button", { name: /‘크라프트’ 삭제/ }).click(); await page.waitForTimeout(400); r = await rec(); ok("하나만 삭제 · 칸은 열린 채", !r.includes("크라프트") && r.includes("견적서"), r.join(", "));
if (env === "chrome") { await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter"); await page.waitForTimeout(700); ok("화살표 · Enter로 고르기", (await box.inputValue()) === r[1], await box.inputValue()); await box.fill(""); await box.click(); await page.waitForTimeout(300); await page.keyboard.press("Escape"); await page.waitForTimeout(300); ok("Esc로 닫힘", !(await W.count())); await box.click(); await page.waitForTimeout(300); }
r = await rec(); await W.locator("li button[data-word]").first().click(); await page.waitForTimeout(800); ok("누르면 바로 찾음", (await box.inputValue()) === r[0] && (await page.locator("[data-found]").count()) > 0 && !(await W.count()));
await box.fill(""); await box.click(); await page.waitForTimeout(400); await W.getByRole("button", { name: "전체 삭제" }).click(); await page.waitForTimeout(400); ok("전체 삭제", !(await W.getByText("최근 검색어").count()) && !(await rec()).length);
await page.reload(); await page.waitForTimeout(2500); await box.click(); await page.waitForTimeout(400); ok("새로 고쳐도 지워진 채", !(await W.getByText("최근 검색어").count()));
for (const w of env === "chrome" ? [320, 768] : []) { await page.setViewportSize({ width: w, height: 800 }); await page.waitForTimeout(300); ok(`${w}px 옆으로 안 밀림`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
const real = errs.filter((e) => !/Failed to load resource blob:/.test(e)); ok("오류 없음", !real.length, real.slice(0, 2).join(" | ")); console.log(bad ? `실패 ${bad}` : "모두 통과"); await ctx.close(); process.exit(bad ? 1 : 0);
