// ☑ 찾은 자료 길게 눌러 고르기 → 다운로드 · 공유 (2026-12-27): node tests/browser/pick-send.mjs chrome|iphone|android [사진 폴더]
import { openKeep, openMoru } from "./lib.mjs";
import fs from "node:fs";
const env = process.argv[2] ?? "chrome", P = process.argv[3], phone = env !== "chrome";
const { ctx, page, errs } = await openKeep(env, process.env.SITE || "http://localhost:3001");
const site = new URL(page.url()).origin;
let bad = 0; const ok = (n, v, m = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, v ? "" : m); };
const shot = async (n) => P && page.screenshot({ path: `${P}/${n}-${env}.png` });
try {
  await openMoru(page); await page.waitForTimeout(2500);
  await page.goto(site + "/"); await page.waitForTimeout(1500);
  await page.getByRole("searchbox").or(page.locator("input[type=text], input:not([type])")).first().fill("파우치"); await page.waitForTimeout(1500);
  const cards = page.locator("[aria-label='내 자료'] > li"); await cards.first().waitFor();
  const hold = async (i) => {
    const c = cards.nth(i); await c.scrollIntoViewIfNeeded(); const b = await c.boundingBox(); const x = b.x + b.width / 2, y = b.y + 60;
    if (!phone) { await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up(); return; }
    await c.locator("button, a").first().evaluate(async (el, [x, y]) => {
      const t = { identifier: 1, target: el, clientX: x, clientY: y };
      const fire = (type, list) => { const e = new Event(type, { bubbles: true, cancelable: true }); Object.assign(e, { touches: list, changedTouches: [t] }); el.dispatchEvent(e); };
      fire("touchstart", [t]); await new Promise((r) => setTimeout(r, 700)); fire("touchend", []);
    }, [x, y]);
  };
  const url = page.url();
  ok("누르기 안내", await page.getByText("이미지 누르면 크게 · 프로젝트 누르면 이동 · 길게 누르면 선택").first().isVisible()); await shot("h1-안내");
  for (const i of [1, 0]) { // 그냥 누르면 크게 보기 (사진 · 문서)
    const t = cards.nth(i); await t.scrollIntoViewIfNeeded(); const b = await t.boundingBox(); const x = b.x + b.width / 2, y = b.y + 60;
    if (phone) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
    await page.waitForTimeout(1500);
    ok(`그냥 누르면 크게 보기 ${i ? "사진" : "문서"}`, (await page.locator("[aria-modal=true]").count()) === 1 && !(await page.getByRole("checkbox", { name: / 선택$/ }).count()), page.url());
    await shot(`s0-크게${i}`);
    await page.keyboard.press("Escape"); await page.waitForTimeout(600);
  }
  await hold(0); await page.waitForTimeout(500);
  const bar = page.getByRole("toolbar", { name: "고른 자료 정리" });
  ok("길게 누르면 선택이 켜짐", await bar.isVisible());
  ok("누른 자료가 골라짐", (await page.getByRole("checkbox", { checked: true }).count()) === 1, await page.getByRole("checkbox", { checked: true }).count());
  ok("자료는 안 열림", page.url() === url && !(await page.locator("[aria-modal=true]").count()));
  await cards.nth(1).getByRole("checkbox").click(); await cards.nth(2).getByRole("checkbox").click(); await page.waitForTimeout(300);
  ok("고르는 중 안내", (await page.getByText("누르면 선택 · ✕로 끝내기").count()) === 1);
  await shot("s1-선택");
  const chip = async (n) => { const c = cards.nth(n).locator("a[href*='?pick=']").first(); await c.evaluate((e) => e.scrollIntoView({ block: "center" })); await page.waitForTimeout(300); const b = await c.boundingBox(); const at = [b.x + b.width / 2, b.y + b.height / 2]; if (phone) await page.touchscreen.tap(...at); else await page.mouse.click(...at); await page.waitForTimeout(600); };
  await chip(1); ok("고르는 중엔 프로젝트 이름을 눌러도 이동 안 함", page.url() === url && (await page.getByRole("checkbox", { checked: true }).count()) === 2); await chip(1);
  const box = await bar.evaluate((el) => { const v = innerWidth; return [...el.querySelectorAll("button")].map((b) => { const r = b.getBoundingClientRect(); return [b.textContent.trim() || "✕", Math.round(r.width), Math.round(r.height), r.left >= 0 && r.right <= v]; }); });
  console.log(JSON.stringify(box)); ok("버튼이 화면 안", box.every((b) => b[3]));
  if (phone) ok("버튼 44px", box.every((b) => b[1] >= 44 && b[2] >= 44));
  const sample = async () => { const d = page.getByRole("button", { name: /^확인 후/ }); await d.or(page.getByRole("dialog", { name: /고른 자료/ })).first().waitFor(); if (await d.isVisible()) { await d.click(); await page.getByRole("dialog", { name: /고른 자료/ }).waitFor(); } await page.waitForTimeout(500); };
  await bar.getByRole("button", { name: "다운로드" }).click(); await sample();
  const dlg = page.getByRole("dialog", { name: "고른 자료 다운로드" });
  ok("원본인지 ZIP인지 물음", (await dlg.getByRole("radio").count()) === 2);
  await shot("s2-다운로드");
  await dlg.getByRole("radio").nth(1).check({ force: true }); await page.waitForTimeout(900);
  const [dl] = await Promise.all([page.waitForEvent("download"), dlg.getByRole("button", { name: "다운로드" }).click()]);
  await dl.saveAs("send.zip"); const buf = fs.readFileSync("send.zip");
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])); const names = []; // 맨 끝 목록만 읽어요 (안의 PPT도 zip이라)
  for (let i = buf.readUInt32LE(end + 16), k = 0; k < buf.readUInt16LE(end + 10); k++) { const l = buf.readUInt16LE(i + 28); names.push(buf.subarray(i + 46, i + 46 + l).toString("utf8")); i += 46 + l + buf.readUInt16LE(i + 30) + buf.readUInt16LE(i + 32); }
  console.log(dl.suggestedFilename(), buf.length, names); ok("ZIP 안에 3개", names.length === 3);
  await page.waitForTimeout(500); ok("끝나면 선택이 꺼짐", !(await bar.isVisible()));
  // 공유: 기기 공유 창은 자동으로 못 열어서, 넘긴 파일만 확인해요
  await page.evaluate(() => { navigator.canShare = () => true; navigator.share = async (d) => { window.__sent = d.files.map((f) => f.name + "|" + f.type); }; });
  await hold(0); await page.waitForTimeout(400); await cards.nth(1).getByRole("checkbox").click();
  await bar.getByRole("button", { name: "공유" }).click(); await sample();
  await shot("s3-공유");
  await page.getByRole("dialog", { name: "고른 자료 공유" }).getByRole("button", { name: "공유하기" }).click(); await page.waitForTimeout(500);
  const sent = await page.evaluate(() => window.__sent); console.log(sent); ok("원본 그대로 공유 창에 넘김", sent?.length === 2);
  if (!phone) { await cards.nth(0).click({ button: "right" }); await page.waitForTimeout(400); ok("우클릭 메뉴 그대로", await page.getByRole("menu").first().isVisible()); }
  await page.goto(url); await page.waitForTimeout(1500);
  const again = page.getByRole("searchbox").or(page.locator("input[type=text], input:not([type])")).first(); if (!(await cards.count())) await again.fill("파우치");
  await cards.nth(1).waitFor(); const id = await cards.nth(1).getAttribute("data-pick-id"); await cards.nth(1).locator("a[href*='?pick=']").first().scrollIntoViewIfNeeded();
  { const b = await cards.nth(1).locator("a[href*='?pick=']").first().boundingBox(); const at = [b.x + b.width / 2, b.y - 6]; if (phone) await page.touchscreen.tap(...at); else await page.mouse.click(...at); }
  await page.waitForURL(/\/drawer\/.*pick=/, { timeout: 15000 }); ok("프로젝트 이름을 누르면 그 프로젝트의 그 자료로", page.url().includes(id)); await page.waitForTimeout(2500); await shot("s9-이동");
  ok("오류 없음", !errs.length, errs.slice(0, 3).join("\n"));
} catch (e) { bad++; console.log("❌ 멈춤", String(e).slice(0, 500)); await shot("s-멈춤"); }
await ctx.close(); console.log(bad ? `실패 ${bad}` : "모두 통과"); process.exit(bad ? 1 : 0);
