// 🙂 오른쪽 위 계정 자리 · 이메일 하나뿐일 때 바로 가기 (D393). 개발 서버(진짜 Supabase 설정)에서. 아무것도 보내지 않아요
// 쓰기: SITE=http://localhost:3001 node tests/browser/account.mjs chrome | android | safari | iphone
import { open, URL0 } from "./lib.mjs";
const who = process.argv[2] || "chrome", phone = /android|iphone/.test(who), { b, page, errs } = await open(who);
let bad = 0; const ok = (n, v, more = "") => { if (!v) bad++; console.log(`${v ? "✅" : "❌"} ${n} ${v ? "" : more}`); };
const DIR = process.env.PICS; const clean = () => page.addStyleTag({ content: "nextjs-portal,[data-remote]{display:none}" });
const shot = async (n) => { if (!DIR) return; await clean(); await page.waitForTimeout(500); await page.screenshot({ path: `${DIR}/${who}-${n}.png` }); };
const h1 = (t) => page.getByRole("heading", { level: 1, name: t, exact: true }).waitFor({ timeout: 15000 }).then(() => true, () => false);
const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
const acc = page.locator("[data-account]");
await page.addInitScript(() => addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.append(s); })); // 개발용 표시가 버튼을 가리지 않게
const ready = () => page.waitForFunction(() => document.body.dataset.nav === "on"); // 메뉴까지 켜진 뒤에 눌러요 (켜지기 전에 화면을 옮기면 React가 다시 그리며 알려요)
let calls = 0; page.on("request", (r) => { if (r.method() === "GET" && r.url().endsWith("/api/auth")) calls++; });

await page.goto(URL0 + "/"); await acc.waitFor(); await page.waitForFunction(() => localStorage.getItem("repick-signed") === "0", null, { timeout: 15000 });
ok("로그인 전: 오른쪽 위 [로그인]", (await acc.innerText()).trim() === "로그인" && (await acc.isVisible()));
const box = await acc.boundingBox(), vw = page.viewportSize().width; const bar = await page.locator("[data-guestbar]").getByRole("button", { name: "프로젝트 백업", exact: true }).boundingBox(); ok(phone ? "저장 점과 메뉴 사이" : "맨 오른쪽 위", box.y < 60 && (phone ? box.x + box.width <= bar.x : box.x >= bar.x + bar.width && vw - box.x - box.width < 40), JSON.stringify([box, bar]));
if (phone) ok("손가락 44px", box.width >= 44 && (await acc.evaluate((e) => { const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return [-21, 21].every((d) => e.contains(document.elementFromPoint(x, y + d))); })), JSON.stringify(box));
if (!phone) ok("왼쪽 메뉴에는 없음", !(await page.locator("[data-app-side], nav").getByText(/^ ?(로그인|내 프로필)$/).filter({ visible: true }).count()));
if (DIR) await page.waitForTimeout(2500); await shot("1-home");
const inside = async (n, sel) => { const r = await page.locator(sel).filter({ visible: true }).first().boundingBox(); ok(n, r && r.x >= 0 && r.x + r.width <= vw, JSON.stringify(r)); };
await page.locator("[data-guestbar] span.relative > button").first().click(); await inside("저장 안내 창이 화면 안", '[role="dialog"][aria-label="저장 안내"]'); await shot("2-store"); await page.keyboard.press("Escape");
await page.getByRole("button", { name: "프로젝트 백업", exact: true }).first().click(); await page.waitForTimeout(300); const over = await page.locator("[data-guestbar] .absolute").filter({ visible: true }).evaluateAll((l) => l.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 60 && (r.left < 0 || r.right > innerWidth)).length); ok("백업 창이 화면 안", !over); await shot("3-backup"); await page.keyboard.press("Escape");
calls = 0; await page.reload(); await acc.waitFor(); await page.waitForTimeout(1500); ok("로그인 안 한 사람은 다시 묻지 않음", calls === 0, String(calls));
if (phone) { await page.getByRole("button", { name: /더 보기/ }).click(); ok("폰 [더 보기]에도 로그인", await page.getByRole("menuitem", { name: "로그인", exact: true }).isVisible()); await page.keyboard.press("Escape"); await page.reload(); await acc.waitFor(); }

await ready(); await acc.click(); await page.waitForURL(/\/login\?step=login/); ok("누르면 바로 이메일 칸", (await h1("로그인")) && (await page.getByLabel("이메일", { exact: true }).isVisible()) && !(await page.getByText("가입할 때 쓴 방법").count()) && !(await page.getByRole("button", { name: "다른 방법으로" }).count())); await page.waitForTimeout(800); await shot("4-login");
await page.getByRole("button", { name: "가입하기" }).click(); ok("가입도 바로", (await h1("회원가입")) && (await page.getByLabel("비밀번호", { exact: true }).isVisible()) && (await page.getByRole("link", { name: "나중에 하기" }).isVisible()));
await page.getByRole("button", { name: "이용약관 보기" }).click(); ok("약관 요약은 약관과 같은 말", (await page.getByText("원래의 권리자에게 있으며").isVisible()) && !(await page.getByText(/원래 주인|멈출 수 있어요/).count())); await page.getByRole("button", { name: "이용약관 접기" }).scrollIntoViewIfNeeded(); await shot("5-signup");
await page.getByRole("button", { name: "로그인", exact: true }).click(); ok("다시 로그인으로", await h1("로그인"));
await page.goto(URL0 + "/login?step=login&oops=used"); ok("오래된 링크 안내도 보임", await page.getByText("이미 확인했거나 오래된 링크예요").waitFor({ timeout: 8000 }).then(() => true, () => false));
await page.goto(URL0 + "/login?step=forgot"); await page.getByRole("button", { name: "로그인으로" }).click(); ok("비밀번호 찾기 → 로그인", await h1("로그인"));

// 새로고침 없이 돌아와도 위쪽 막대가 그대로 (앞 화면의 숨김이 남던 버그)
const fixed = () => page.evaluate(() => JSON.stringify(["[data-guestbar]", "[data-account]", "[data-app-side]", "[data-app-tabs]", "[data-remote]"].map((q) => { const r = document.querySelector(q)?.getBoundingClientRect(); return r ? [r.x, r.y, r.width, r.height].map(Math.round) : 0; })));
const barOk = async () => { await page.waitForURL((u) => u.pathname === "/"); await ready(); await page.waitForTimeout(500); return (await acc.isVisible()) && (await page.locator("[data-guestbar]").getByRole("button", { name: "프로젝트 백업", exact: true }).isVisible()); };
await page.goto(URL0 + "/"); await ready(); await page.waitForTimeout(1500); const spot0 = await fixed(); const bg0 = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
for (let i = 1; i <= 3; i++) { await ready(); await acc.click(); await page.waitForURL(/login/); await h1("로그인"); ok(`로그인 화면에는 막대 없음 ${i}`, !(await acc.isVisible())); await page.goBack(); ok(`뒤로 와도 막대 있음 ${i}`, (await barOk()) && (await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === bg0); const spot = await fixed(); ok(`고정 자리가 그대로 ${i}`, spot === spot0, spot0 + " → " + spot); }

// 로그인한 척 (서버 답만 바꿔요)
await page.route("**/api/auth", (r) => r.request().method() === "GET" ? r.fulfill({ json: { me: { email: "minji@example.com", ways: ["email"], agreed: true, news: false }, ways: ["email"] } }) : r.fulfill({ json: { ok: true } }));
await page.goto(URL0 + "/"); await acc.waitFor(); await page.waitForTimeout(800); await page.evaluate(() => localStorage.removeItem("repick-signed")); await page.reload(); await page.waitForFunction(() => document.querySelector("[data-account]")?.getAttribute("aria-label") === "내 프로필", null, { timeout: 15000 }).catch(() => {});
ok("로그인하면 내 프로필 그림", (await acc.getAttribute("aria-label")) === "내 프로필"); await shot("6-member"); await ready(); await acc.click(); await page.waitForURL(/profile/); ok("누르면 내 프로필", await h1("내 프로필"));
await page.getByRole("link", { name: "리픽 홈" }).filter({ visible: true }).first().click(); ok("프로필 → 홈: 막대와 프로필 그림이 바로 보임", await barOk()); await ready(); await acc.click(); await page.waitForURL(/profile/); await h1("내 프로필");
await page.getByRole("button", { name: "로그아웃" }).click(); await page.getByText("로그인하지 않았어요").waitFor(); await page.unroute("**/api/auth"); await page.goto(URL0 + "/"); await acc.waitFor(); ok("로그아웃하면 다시 [로그인]", (await acc.innerText()).trim() === "로그인");
await page.setViewportSize({ width: 320, height: 640 }); await page.waitForTimeout(500); ok("320px 넘치지 않음", (await fits()) && (await acc.evaluate((e) => e.getBoundingClientRect().right <= innerWidth))); await shot("7-320");
const real = errs.filter((e) => !/va\.vercel-scripts|status of 4(00|01|29)/.test(e)); ok("콘솔 오류 없음", !real.length, real.slice(0, 3).join("\n"));
await b.close(); console.log(bad ? `❌ ${bad}개` : "모두 ✅"); process.exit(bad ? 1 : 0);
