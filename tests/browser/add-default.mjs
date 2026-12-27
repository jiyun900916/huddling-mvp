// ＋ 자료 추가 "저장할 곳" 기본값: 내 프로젝트가 없으면 새 프로젝트 · 있으면 최근 내 프로젝트 · 예시는 저절로 안 고름 (D344). node tests/browser/add-default.mjs iphone|android [사진 폴더]
import { openKeep } from "./lib.mjs";
import { readFileSync } from "node:fs";
const env = process.argv[2] ?? "iphone", shots = process.argv[3], site = process.env.SITE || "http://localhost:3001";
const { ctx, page, errs } = await openKeep(env, site);
let bad = 0; const ok = (n, v, more = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, v ? "" : more); };
const W = (t = 700) => page.waitForTimeout(t), pic = (n) => shots && page.screenshot({ path: `${shots}/add-${n}-${env}.png` });
const dlg = page.getByRole("dialog", { name: "자료 추가" }), name = dlg.getByLabel("새 프로젝트 이름"), saveBtn = dlg.getByRole("button", { name: "프로젝트에 저장" });
const home = async () => { await page.goto(site + "/"); await W(1800); };
const open = async () => { await page.locator("[data-app-tabs]").getByText("담기", { exact: true }).click(); await dlg.waitFor(); await W(900); };
const file = { name: "간판.webp", mimeType: "image/webp", buffer: readFileSync(new URL("../../public/news/boards-1.webp", import.meta.url)) };
try {
  // 예시를 하나 열어 본 뒤에도 예시가 기본값이면 안 돼요
  await page.locator("[data-app-tabs]").getByText("더 보기").click(); await W(400); await page.getByRole("menuitem", { name: "모루 커피 리뉴얼" }).click(); await page.waitForURL(/drawer/, { timeout: 60000 }); await W(1500);
  await home(); await open();
  ok("예시만 있으면 새 프로젝트가 기본값", await name.isVisible()); await pic("new");
  ok("자판이 저절로 안 올라옴", await name.evaluate((e) => document.activeElement !== e));
  await dlg.getByRole("button", { name: "있는 프로젝트에서 고르기" }).click(); await W(400);
  const row = dlg.getByRole("button", { name: "＋ 새 프로젝트" }); ok("목록에서도 새 프로젝트가 골라진 모습", /bg-selected/.test(await row.getAttribute("class")) && !(await dlg.locator('[role=option][aria-selected=true]').count())); await pic("list");
  await row.click(); await W(300); ok("누르면 이름 칸으로", await name.evaluate((e) => document.activeElement === e));
  await dlg.locator("input[type=file]").last().setInputFiles(file); await W(600); await saveBtn.click(); await W(400);
  ok("이름이 비면 알려 줌", /이름을 적어/.test(await dlg.getByRole("alert").innerText()));
  await name.fill("가게 간판"); await pic("filled"); await saveBtn.click(); await page.waitForURL(/drawer/, { timeout: 30000 }); await W(1500);
  ok("새 프로젝트에 담김", (await page.getByText("가게 간판").count()) > 0 && (await page.locator("main img").count()) > 0);
  await home(); await open(); ok("다음엔 최근 내 프로젝트가 기본값", (await dlg.getByRole("button", { name: /가게 간판/ }).count()) === 1 && !(await name.count())); await pic("mine");
  await dlg.getByRole("button", { name: /가게 간판/ }).click(); await W(300); await dlg.getByRole("option", { name: /모루/ }).click(); ok("예시는 직접 고르면 됨", (await dlg.getByRole("button", { name: /모루 커피/ }).count()) === 1);
  const real = errs.filter((e) => !/_vercel|favicon|resource blob/.test(e)); ok("오류 없음", !real.length, real.join(" | "));
} catch (e) { bad++; console.log("❌ 멈춤", String(e).slice(0, 500)); await pic("err"); }
await ctx.close(); process.exit(bad ? 1 : 0);
