// 🗂 메뉴의 보드 · 일정: 프로젝트가 하나면 바로, 둘 이상이면 고르기 (D343). node tests/browser/nav-pick.mjs chrome|iphone [사진 폴더]
import { openKeep } from "./lib.mjs";
const env = process.argv[2] ?? "chrome", shots = process.argv[3], phone = env === "iphone";
const site = process.env.SITE || "http://localhost:3001";
const { ctx, page, errs } = await openKeep(env, site);
let bad = 0; const ok = (n, v, more = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, v ? "" : more); };
const W = (t = 700) => page.waitForTimeout(t);
const make = async (name) => {
  await page.goto(site + "/?new=1"); const d = page.getByRole("dialog").last(); await d.waitFor(); await W();
  await d.getByRole("textbox").first().fill(name); await d.getByRole("button", { name: /만들기/ }).last().click(); await W(1500);
};
const home = async () => { await page.goto(site + "/"); await W(1800); };
const open = async (what) => {
  if (!phone) return page.locator("[data-app-side]").getByText(what, { exact: true }).click();
  if (what === "일정") return page.locator("[data-app-tabs]").getByText("일정", { exact: true }).click();
  await page.locator("[data-app-tabs]").getByText("더 보기").click(); await W(300);
  await page.getByRole("menuitem", { name: "보드", exact: true }).click();
};
try {
  // 만들기 전: '예시 자료' 아래에 예시 이름 8개가 바로
  if (phone) { await page.locator("[data-app-tabs]").getByText("더 보기").click(); await W(400); }
  const list = phone ? page.getByRole("group", { name: "예시 자료" }) : page.locator("[data-app-side] ul").first();
  ok("만들기 전엔 '예시 자료'", /모루[\s\S]*바닷빛|바닷빛[\s\S]*모루/.test(await list.innerText()) && (await list.innerText()).split("\n").filter((t) => t.trim()).length >= 8 && !(await page.getByText("내 프로젝트", { exact: true }).locator("visible=true").count()), await list.innerText());
  if (shots) await page.screenshot({ path: `${shots}/nav-empty-${env}.png` });
  await list.getByText("오브제 리빙 스토어").click(); await page.waitForURL(/drawer/, { timeout: 60000 }); ok("예시 이름을 누르면 그 예시가 열림", (await page.getByText(/오브제/).count()) > 0);
  await home(); if (phone) { await page.locator("[data-app-tabs]").getByText("더 보기").click(); await W(400); }
  { const t = await list.innerText(); ok("연 뒤에도 순서 그대로", t.indexOf("모루") >= 0 && t.indexOf("모루") < t.indexOf("오브제") && t.indexOf("오브제") < t.indexOf("바닷빛"), t); }
  await make("가게 간판"); await home(); await open("보드"); await W(1800);
  ok("하나면 바로 보드로", /\/drawer\/.+view=board/.test(page.url()), page.url());
  await make("전시 포스터"); await make("아주 길고 긴 이름을 가진 브랜드 리뉴얼 프로젝트"); await home();
  if (phone) { await page.locator("[data-app-tabs]").getByText("더 보기").click(); await W(400); ok("메뉴 이름은 '보드'만", (await page.getByRole("menu").innerText()).split("\n").map((t) => t.trim()).includes("보드")); ok("만든 프로젝트가 목록에", (await page.getByRole("group", { name: "내 프로젝트" }).getByRole("menuitem").count()) === 4); ok("이름은 '프로젝트 자료'", (await page.getByRole("menuitem", { name: "프로젝트 자료" }).count()) === 1); if (shots) await page.screenshot({ path: `${shots}/nav-menu-${env}.png` }); await page.keyboard.press("Escape"); await W(300); }
  await open("보드"); const box = page.getByRole("dialog", { name: "어느 프로젝트의 보드" }); await box.waitFor(); await W();
  ok("내 프로젝트 셋이 모두", (await box.getByRole("link").count()) === 3, await box.innerText());
  ok("예시는 안 섞임", !/모루|예시/.test(await box.innerText()));
  ok("누를 자리 44px 이상", (await box.getByRole("link").evaluateAll((l) => Math.min(...l.map((e) => e.getBoundingClientRect().height)))) >= 44);
  ok("옆으로 안 넘침", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (shots) await page.screenshot({ path: `${shots}/nav-pick-${env}.png` });
  await page.keyboard.press("Escape"); await W(400); ok("Esc로 닫힘", !(await box.count()));
  await open("일정"); const plan = page.getByRole("dialog", { name: "어느 프로젝트의 일정" }); await plan.waitFor(); await plan.getByRole("link", { name: /가게 간판/ }).click(); await W(1800);
  ok("고른 프로젝트의 일정으로", /view=plan/.test(page.url()) && (await page.getByText("가게 간판").count()) > 0, page.url());
  const here = page.url(); await open("일정"); await W(600); ok("프로젝트 안에서는 안 물음", page.url() === here && !(await page.getByRole("dialog", { name: /어느 프로젝트/ }).count()));
  await home(); await open("보드"); await box.waitFor(); ok("최근에 본 것이 맨 위", /가게 간판[\s\S]*최근에 봄/.test(await box.getByRole("link").first().innerText()));
  const real = errs.filter((e) => !/_vercel|favicon/.test(e)); ok("오류 없음", !real.length, real.join(" | "));
} catch (e) { bad++; console.log("❌ 멈춤", String(e).slice(0, 400)); if (shots) await page.screenshot({ path: `${shots}/nav-err-${env}.png` }); }
await ctx.close(); process.exit(bad ? 1 : 0);
