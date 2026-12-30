// 🔑 로그인하면 열리는 기능 (D376): 예시는 누구나, 내 프로젝트는 로그인하면. 진짜 Supabase에는 아무것도 보내지 않아요
// 쓰기: SUPABASE_URL=http://localhost:3399 로 켠 개발 서버 → SITE=http://localhost:3002 node tests/browser/member.mjs chrome|android [그림 둘 폴더]
import { openKeep, openMoru, URL0 } from "./lib.mjs";
import { startMock } from "./auth-mock.mjs";
const [, , dev = "chrome", out] = process.argv;
const mock = await startMock(), { ctx, page, errs } = await openKeep(dev), phone = dev === "android";
page.setDefaultTimeout(12000);
await ctx.addInitScript(() => addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none}"; document.head.append(s); })); // 개발 서버의 N 표시가 폰에서 단추를 덮어요
let bad = 0;
const W = (n) => page.waitForTimeout(n), press = (l) => (phone ? l.tap() : l.click());
const ok = (n, v, more = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, v ? "" : more); };
const shot = (n) => out && page.screenshot({ path: `${out}/member-${dev}-${n}.png` });
const btn = (name) => page.getByRole("button", { name, exact: true }).filter({ visible: true }).first();
const ask = page.getByRole("dialog", { name: /로그인하면 열려요/ });
const asked = (ms = 3000) => ask.waitFor({ timeout: ms }).then(() => true, () => false);
const later = async () => { if (await ask.isVisible()) await press(ask.getByRole("button", { name: "닫기" })); await W(300); };
const board = async () => {
  if (!(await page.locator("[data-board-item]").count())) await press(page.getByRole("tab", { name: /보드/ }).first());
  await page.locator("[data-board-item]").first().waitFor(); await W(2500);
  if (await btn("편집하기").isVisible().catch(() => false)) await press(btn("편집하기"));
  await W(1000); await btn("나중에").click({ timeout: 1000 }).catch(() => {});
};
const systems = () => page.locator('[data-board-type="style"]').count();
const cutMenu = async () => { // 사진을 오른쪽 클릭 · 꾹 눌러 [배경 지우기]
  await page.keyboard.press("Escape"); await W(400);
  if (phone) { // 폰은 사진이 화면 밖일 수 있어서 그 사진에 바로
    const got = await page.evaluate(() => { const el = [...document.querySelectorAll('[data-board-type="pick"]')].find((e) => e.querySelector("img")?.naturalWidth > 200); el?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 150, clientY: 400 })); return !!el; });
    await W(500); if (got) await press(page.getByRole("menuitem", { name: "배경 지우기", exact: true })); return got;
  }
  const at = await page.evaluate(() => { for (const el of document.querySelectorAll('[data-board-type="pick"]')) { const i = el.querySelector("img"), r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (i?.naturalWidth > 200 && x > 20 && y > 160 && x < innerWidth - 20 && y < innerHeight - 160 && document.elementFromPoint(x, y)?.closest("[data-board-item]") === el) return [x, y]; } return null; });
  if (!at) return false;
  await page.evaluate(([x, y]) => document.elementFromPoint(x, y).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: y })), at); await W(500);
  await press(page.getByRole("menuitem", { name: "배경 지우기", exact: true })); return true;
};
// ✨ 효과는 PC에서만 눌러 봐요 (오른쪽 칸)
let photo = null;
const fxBtn = (n = "바깥쪽 그림자") => page.getByRole("region", { name: "효과" }).getByRole("button", { name: n, exact: true }).first();
const choose = async () => {
  await page.keyboard.press("Escape"); await W(400);
  const hit = await page.evaluate((want) => { for (const el of document.querySelectorAll('[data-board-type="pick"]')) { if (want && el.dataset.boardItem !== want) continue; const i = el.querySelector("img"), r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (i?.naturalWidth > 200 && document.elementFromPoint(x, y)?.closest("[data-board-item]") === el) return { id: el.dataset.boardItem, x, y }; } return null; }, photo);
  if (!hit) return false;
  photo = hit.id; await page.mouse.click(hit.x, hit.y); await W(900);
  if (!(await fxBtn().isVisible().catch(() => false))) await page.getByRole("tab", { name: /꾸미기/ }).first().click({ timeout: 3000 }).catch(() => {});
  return fxBtn().waitFor({ timeout: 4000 }).then(() => true, () => false);
};
const fxOn = async (n) => (await fxBtn(n).getAttribute("aria-pressed")) === "true";
await openMoru(page); await board();
if (!phone) { ok("예시: 효과 칸 열림", await choose()); await fxBtn().click(); await W(500); ok("예시: 효과는 그냥 켜짐", (await fxOn()) && !(await ask.count())); await page.keyboard.press("Escape"); }
await press(btn("디자인 시스템")); await W(3000); await btn("나중에").click({ timeout: 1500 }).catch(() => {});
ok("예시: 디자인 시스템은 그냥 됨", (await systems()) > 0 && !(await ask.count()));
await press(btn("분위기 바꾸기")); ok("예시: 분위기도 그냥 됨", await page.locator("[data-mood-pick]").waitFor().then(() => true, () => false)); await W(1500);

const id = page.url().match(/drawer\/([^/?#]+)/)[1];
await page.evaluate((id) => new Promise((done, no) => { const o = indexedDB.open("repick"); o.onerror = no; o.onsuccess = () => { const t = o.result.transaction("drawers", "readwrite"), s = t.objectStore("drawers"), g = s.get(id); g.onsuccess = () => { const { sample, ...d } = g.result; void sample; s.put(d); }; t.oncomplete = () => { o.result.close(); done(); }; }; }), id);
await page.reload(); await board(); await W(1500);
const n0 = await systems();
ok("내 프로젝트: 만든 것은 그대로 보임", n0 > 0);
await press(btn("디자인 시스템")); ok("로그인 전: 디자인 시스템 → 안내", (await asked()) && (await systems()) === n0); await W(400); await shot("ask");
ok("안내: 초점이 창 안 · 단추 44px", await ask.evaluate((el) => el.contains(document.activeElement) && [...el.querySelectorAll("a,button")].every(((b) => { const a = getComputedStyle(b, "::after"), t = a.position === "absolute" ? parseFloat(a.height) || 0 : 0; return Math.max(b.getBoundingClientRect().height, t) >= (matchMedia("(pointer: coarse)").matches ? 43.5 : (b.matches(".tap") || b.className.includes("after:-inset-y-1") ? 24 : 43.5)); }))));
await page.keyboard.press("Escape"); await W(300); ok("Esc로 닫힘", !(await ask.count()));
await press(btn("분위기 바꾸기")); ok("로그인 전: 분위기 → 안내", (await asked()) && !(await page.locator("[data-mood-pick]").count())); await later();
if (!phone) {
  ok("같은 사진 고름", await choose()); await fxBtn("노이즈").click(); ok("로그인 전: 효과 켜기 → 안내", (await asked()) && !(await fxOn("노이즈"))); await later();
  ok("안내를 닫아도 고른 것이 그대로", await fxBtn().isVisible());
  await fxBtn().click(); await W(500); ok("로그인 전: 켜 둔 효과는 끌 수 있음", !(await fxOn()) && !(await ask.count()));
  await btn("자르기").click(); ok("로그인 전: 자르기는 그냥 됨", (await page.getByRole("toolbar", { name: "자르기" }).waitFor({ timeout: 4000 }).then(() => true, () => false)) && !(await ask.count())); await page.keyboard.press("Escape"); await W(400);
  for (const n of ["스타일 추출", "틀로 정리"]) { await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await W(300); await page.keyboard.press("Control+a"); await W(700); await btn(n).click(); ok(`로그인 전: ${n} → 안내`, (await asked()) && (await systems()) === n0); await later(); }
  const up = page.locator('[data-board-type="style"]').getByRole("button", { name: "업데이트" }).first(); await page.keyboard.press("Escape"); await up.evaluate((e) => e.click()).catch(() => {}); ok("로그인 전: 디자인 시스템 업데이트 → 안내", await asked()); await later(); await page.reload(); await board(); await W(800);
}
ok("사진 찾음", await cutMenu()); ok("로그인 전: 배경 지우기 → 안내", (await asked()) && !(await page.locator("[data-cut]").count()));
await shot("cut");
// 🎁 [예시로 체험하기] (D397): 예시 보드에서 그 기능이 바로 열리고, 뒤로 오면 내 프로젝트
await press(ask.getByRole("button", { name: "예시로 체험하기" })); await page.waitForURL((u) => /view=board/.test(u.href) && !u.href.includes(id), { timeout: 60000 }).catch(() => {});
ok("예시로 체험하기: 배경 지우기 창", await page.locator("[data-cut]").waitFor({ timeout: 30000 }).then(() => true, () => false)); await W(1500); await shot("try"); ok("예시에서는 안 막음", !(await ask.count()));
await page.goto(`${URL0}/drawer/${id}?view=board`); await board(); await W(800); await cutMenu(); await asked();
await press(ask.getByRole("link", { name: "로그인" })); await page.waitForURL(/login/);
await press(page.getByRole("button", { name: /Google로 로그인/ }));
await page.waitForURL(/step=agree/);
await page.waitForFunction(() => { const e = document.querySelector("main button"); return e && Object.keys(e).some((k) => k.startsWith("__reactProps")); }); await W(500); // 화면이 움직일 준비가 된 뒤에
await page.getByLabel("모두 동의해요").check(); await press(page.getByRole("button", { name: "동의하고 가입하기" })); await page.getByRole("heading", { name: "가입이 끝났어요" }).waitFor(); await shot("agreed"); await press(page.getByRole("button", { name: "시작하기" }));
ok("로그인하면 하던 프로젝트로", await page.waitForURL(new RegExp(`drawer/${id}`)).then(() => true, () => false), page.url());
await page.locator("[data-board-item]").first().waitFor(); ok("보드로 돌아옴", true);
ok("로그인하고 오면 배경 지우기 창까지 열림 (D397)", await page.locator("[data-cut]").waitFor({ timeout: 9000 }).then(() => true, () => false)); await shot("resume"); await page.reload(); await board(); ok("한 번만 열림", !(await page.locator("[data-cut]").count()));
await press(btn("분위기 바꾸기")); ok("로그인 뒤: 분위기 열림", (await page.locator("[data-mood-pick]").waitFor().then(() => true, () => false)) && !(await ask.count()));
await page.reload(); await board(); await W(800);
if (!phone) { const n1 = await systems(); ok("로그인 뒤: 사진 고름", await choose()); await fxBtn().click(); await W(600); ok("로그인 뒤: 효과 켜짐", (await fxOn()) && !(await ask.count())); await page.keyboard.press("Escape"); await btn("디자인 시스템").click(); await W(3500); ok("로그인 뒤: 디자인 시스템 만들어짐", (await systems()) > n1 && !(await ask.count()), `${n1} → ${await systems()}`); await page.reload(); await board(); await W(800); }
ok("사진 찾음 2", await cutMenu()); ok("로그인 뒤: 배경 지우기 열림", await page.locator("[data-cut]").waitFor().then(() => true, () => false)); await shot("open");

// 다른 탭에서 로그아웃 · 다시 로그인하면 열어 둔 보드도 바로 따라가요 (D394)
await page.reload(); await board(); await W(800);
const jar = await ctx.cookies(), tab = await ctx.newPage(); await tab.goto(URL0 + "/profile"); await tab.getByRole("button", { name: "로그아웃" }).filter({ visible: true }).first().click(); await tab.waitForFunction(() => localStorage.getItem("repick-signed") === "0"); await W(800);
await press(btn("분위기 바꾸기")); ok("다른 탭에서 로그아웃 → 안내", (await asked()) && !(await page.locator("[data-mood-pick]").count())); await later();
await ctx.addCookies(jar); await tab.reload(); await tab.waitForFunction(() => localStorage.getItem("repick-signed") === "1").catch(() => {}); await W(800); await tab.close();
await page.goto(URL0 + "/profile"); const sw = page.getByRole("switch", { name: /소식/ }); await sw.waitFor();
const was = await sw.getAttribute("aria-checked"); await press(sw); await page.getByText(/보내지 않을게요|이메일로 보낼게요/).waitFor(); await shot("news");
ok("소식 받기가 바뀌고 저장됨", (await sw.getAttribute("aria-checked")) !== was && String(mock.users.get("minji@example.com").meta.news) === (await sw.getAttribute("aria-checked")));
await page.reload(); await sw.waitFor(); ok("새로고침해도 그대로", (await sw.getAttribute("aria-checked")) !== was);
await page.setViewportSize({ width: 320, height: 700 }); await W(500); ok("320px 넘치지 않음", await page.evaluate(() => document.documentElement.scrollWidth <= 320));
const real = errs.filter((e) => !/vercel-scripts|status of 4(00|01)/.test(e)); ok("콘솔 오류 없음", !real.length, real.slice(0, 3).join("\n"));
await ctx.close(); mock.close(); console.log(bad ? `❌ ${bad}개` : "모두 ✅"); process.exit(bad ? 1 : 0);
