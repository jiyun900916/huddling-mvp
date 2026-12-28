// 🧪 브라우저 검사 공통 (D115): 매번 새 창 · 새 저장소로 열어서 내 자료는 건드리지 않아요
import fs from "node:fs";
import { BROWSERS, RESULT } from "./where.mjs";
import { SEEN_GUIDES } from "./seen.mjs";
process.env.PLAYWRIGHT_BROWSERS_PATH = BROWSERS;
fs.mkdirSync(RESULT, { recursive: true });
process.chdir(RESULT); // 화면 사진 · 임시 기록은 여기로
const { webkit, firefox, chromium, devices } = (await import("playwright")).default;
// 사파리만: 화면을 옮기며 놓아준 그림 주소(blob)를 콘솔에 남겨요. 그림이 안 보이는 오류가 아니에요
const oldBlob = (m) => /^Failed to load resource/.test(m.text()) && /blob:/.test(m.text() + (m.location()?.url ?? ""));
export const URL0 = process.env.SITE || "http://localhost:3000";
const PC = { viewport: { width: 1280, height: 800 } };
export const ENV = {
  chrome: [() => chromium.launch({ channel: "chrome" }), PC],
  edge: [() => chromium.launch({ channel: "msedge" }), PC],
  safari: [() => webkit.launch(), PC],
  iphone: [() => webkit.launch(), devices["iPhone 13"]],
  android: [() => chromium.launch({ channel: "chrome" }), devices["Pixel 7"]],
  firefox: [() => firefox.launch(), PC],
};
export async function open(name) {
  const [launch, opt] = ENV[name];
  const b = await launch();
  const ctx = await b.newContext({ ...opt, locale: "ko-KR", acceptDownloads: true });
  await ctx.addInitScript(SEEN_GUIDES);
  if (/localhost|127\.0\.0\.1/.test(URL0)) await ctx.route("**/_vercel/**", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "" })); // 방문자 수 파일은 배포된 사이트에만 있어요
  const page = await ctx.newPage();
  const errs = [];
  page.on("console", (m) => m.type() === "error" && !oldBlob(m) && errs.push((m.text() + " " + (m.location()?.url ?? "")).slice(0, 300)));
  page.on("pageerror", (e) => errs.push("PAGEERROR " + String(e).slice(0, 300)));
  page.setDefaultTimeout(12000);
  return { b, ctx, page, errs, ver: b.version() };
}
export const buttons = (page) => page.evaluate(() => [...document.querySelectorAll("button,a,input,[role=button],[role=dialog],[role=tab]")].filter((e) => e.getClientRects().length).map((e) => (e.getAttribute("role") || e.tagName).toLowerCase() + ":" + (e.getAttribute("aria-label") || e.placeholder || e.textContent || "").trim().slice(0, 50)).join(" | "));
// 🎞️ 처음 안내(담기 움직임 + 3단계) · 🧰 도구 안내 판은 이미 본 걸로 (2026-12-24) — 일반 검사는 예시를 누르면 바로 예시 화면으로 가요
export { SEEN_GUIDES } from "./seen.mjs";
// 보통 창처럼: 저장 폴더가 있는 새 프로필
export async function openKeep(name, url = URL0) {
  const [, opt] = ENV[name];
  const type = { safari: webkit, iphone: webkit, firefox, chrome: chromium, edge: chromium, android: chromium }[name];
  const dir = "prof-" + name + "-" + Date.now() + "-" + process.pid; fs.rmSync(dir, { recursive: true, force: true });
  const o = { ...opt, locale: "ko-KR", acceptDownloads: true, ...(type === chromium ? { channel: name === "edge" ? "msedge" : "chrome" } : {}) };
  if (type === firefox) delete o.isMobile;
  const ctx = await type.launchPersistentContext(dir, o);
  await ctx.addInitScript(SEEN_GUIDES);
  if (/localhost|127\.0\.0\.1/.test(url)) await ctx.route("**/_vercel/**", (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: "" })); // 방문자 수 파일은 배포된 사이트에만 있어요
  const close = ctx.close.bind(ctx); ctx.close = async () => { await close(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }; // 임시 기록은 바로 지워요
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  const errs = []; page.on("console", (m) => m.type() === "error" && !oldBlob(m) && errs.push((m.text() + " " + (m.location()?.url ?? "")).slice(0, 300))); page.on("pageerror", (e) => errs.push("PAGEERROR " + String(e).slice(0, 300)));
  page.setDefaultTimeout(15000);
  { const mv = page.mouse.move.bind(page.mouse); let at = [0, 0]; page.mouse.move = async (x, y, o) => { const n = o?.steps ?? 1; for (let i = 1; i <= n; i++) { await mv(at[0] + ((x - at[0]) * i) / n, at[1] + ((y - at[1]) * i) / n); if (n > 1) await page.waitForTimeout(40); } at = [x, y]; }; }
  await page.goto(url, { waitUntil: "load" }); await page.waitForTimeout(2500);
  const c = page.getByRole("button", { name: "도움말 닫기" }); if (await c.isVisible().catch(() => false)) await c.click();
  return { ctx, page, errs };
}
export async function sampleBoard(page, edit = true) {
  await openMoru(page); await page.waitForTimeout(4000);
  await page.getByRole("tab", { name: /보드/ }).click(); await page.locator("[data-board-item]").first().waitFor(); await page.waitForTimeout(1000);
  const b = page.getByRole("button", { name: "편집하기" }).first(); if (edit && (await b.isVisible())) await b.click();
}

/** 🎁 예시 자료가 든 파일을 내려받을 때 뜨는 안내에서 [확인 후 내려받기] (D174). 안 뜨면 그냥 지나가요 */
/** 홈 예시가 접혀 있으면 펼쳐요 (D177: 프로젝트가 있으면 예시는 맨 아래 한 줄로 접혀요) */
/** 모루 커피 예시 열기 (D242): 내 프로젝트가 있으면 맨 아래 예시 칸 버튼 · 없으면 아래 '예시 프로젝트 미리보기' 카드 */
export async function openMoru(page) {
  await openSamples(page);
  const b = page.locator("section#samples").getByRole("button", { name: "모루 커피 리뉴얼" }).first();
  if (await b.isVisible().catch(() => false)) await b.click();
  else {
    // 처음엔 예시가 없어요: 둘러보기 칸에서 눌러 만들면 아래로 내려와요
    // 🎞️ 먼저 둘러보기 (2026-12-25): 예시 선택 판에서 모루를 고르고 [이 예시 열기]
    if (await openFromBrowse(page)) return;
    // 내 프로젝트가 있으면 예시는 [예시 둘러보기 ›] 한 줄 → 창에서 골라요 (2026-12-24 예시 입구 정리)
    const line = page.getByRole("button", { name: /^예시 둘러보기/ }).first();
    const make0 = page.getByRole("tab", { name: /^모루 커피 리뉴얼/ });
    await line.or(make0).first().waitFor({ timeout: 20000 }).catch(() => {}); // 새 저장소면 예시 칸이 조금 늦게 그려져요
    if (await line.isVisible().catch(() => false)) {
      await line.click();
      await page.getByRole("dialog", { name: "예시 둘러보기" }).getByRole("button", { name: /^모루 커피 리뉴얼/ }).first().click();
      await page.waitForURL(/drawer/, { timeout: 90000 });
      return;
    }
    const card = page.getByRole("link", { name: /모루 커피 리뉴얼 프로젝트 열기$/ }).first();
    if (await card.waitFor({ timeout: 15000 }).then(() => true, () => false)) await card.click();
    else {
      const id = await page.locator("section[id^=shelf-]", { hasText: "모루 커피 리뉴얼" }).first().getAttribute("id");
      await page.goto(new URL(`/drawer/${id.replace("shelf-", "")}`, page.url()).href);
    }
  }
  await page.waitForURL(/drawer/, { timeout: 60000 });
}
/** 첫 화면 둘러보기 칸에서 모루 커피 리뉴얼 열기 (없으면 false) */
export async function openFromBrowse(page, name = /^모루 커피 리뉴얼/) {
  // 🏠 새 홈 (2026-12-25): 예시 카드 [예시 모루 커피 리뉴얼 브랜딩 · 자료 27 열기]
  const label = new RegExp("^예시 " + name.source.replace(/^\^/, "") + ".* 열기$");
  const card = page.locator("#sample-cards").getByRole("button", { name: label }).or(page.locator("#sample-cards").getByRole("link", { name: label }));
  if (await card.first().waitFor({ timeout: 8000 }).then(() => true, () => false)) {
    await card.first().scrollIntoViewIfNeeded();
    await card.first().click();
    await page.waitForURL(/drawer/, { timeout: 90000 });
    return true;
  }
  const tab = page.getByRole("tab", { name });
  if (!(await tab.first().waitFor({ timeout: 8000 }).then(() => true, () => false))) return false;
  await tab.first().scrollIntoViewIfNeeded();
  if ((await tab.first().getAttribute("aria-selected")) !== "true") await tab.first().click();
  const go = page.getByRole("tabpanel").getByRole("link", { name: /이 예시 열기/ }).or(page.getByRole("tabpanel").getByRole("button", { name: /이 예시 열기/ }));
  await go.first().click({ timeout: 90000 });
  await page.waitForURL(/drawer/, { timeout: 90000 });
  return true;
}
export async function openSamples(page) {
  const bar = page.locator("section#samples > button[aria-expanded='false']");
  if (await bar.isVisible().catch(() => false)) await bar.click();
}

export async function okSample(page) {
  // 예시 안내 (D174) 또는 백업 확인 창 (D206: 종류별 수 · 크기 · 예시 안내를 한 창에)
  const a = page.getByRole("alertdialog", { name: /예시 자료가 들어 있어요|백업할 자료를 확인하세요|고른 프로젝트를 백업할까요/ });
  if (await a.waitFor({ timeout: 4000 }).then(() => true, () => false)) await a.getByRole("button", { name: /확인 후 내려받기|프로젝트 백업/ }).click();
}
