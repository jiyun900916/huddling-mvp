// 📸 소개 페이지 슬라이드 사진 다시 찍기 (사용자 2026-12-21): 장면마다 그 기능이 통째로 들어오게 1.6 : 1로 찍어요
// 쓰는 법: SITE=http://localhost:3001 node tests/browser/_aboutshots.mjs [저장 폴더] [장면 번호들 예: 1,4]
//   저장 폴더를 안 주면 public/about/images/app 에 바로 써요 (01-project.webp …, 1200 × 750)
import path from "node:path";
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
// 검사 도구(playwright)는 tests/browser 에 설치돼 있어요. 다른 작업 폴더에서 돌리면 원래 저장소 것을 써요
const pw = (() => { try { return require("playwright"); } catch { return require("C:/dev/huddling-mvp/tests/browser/node_modules/playwright"); } })();
const { chromium } = pw;
const sharp = require(path.resolve(import.meta.dirname, "../../node_modules/sharp"));
const SITE = process.env.SITE ?? "http://localhost:3001";
const OUT = process.argv[2] || path.resolve(import.meta.dirname, "../../public/about/images/app");
const ONLY = (process.argv[3] || "1,2,3,4,5").split(",").map(Number);
const R = 1.6, PAD = 20;
fs.mkdirSync(OUT, { recursive: true });

const b = await chromium.launch({ channel: "chrome" });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "ko-KR" });
await ctx.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
const page = await ctx.newPage();
const W = (t = 800) => page.waitForTimeout(t);
// 개발 서버 표시 · 떠 있는 빠른 메뉴는 사진에 안 나오게
const hide = () => page.addStyleTag({ content: "nextjs-portal,[data-nextjs-toast]{display:none!important} html{scrollbar-gutter:auto!important;scrollbar-width:none!important} *{caret-color:transparent!important}" });

/** 상자 여러 개를 감싸는 칸 → 1.6 : 1로 넓히기(모자란 쪽을 늘려요) → 화면 안으로 */
async function frameOf(locs, { pad = PAD, grow = "both" } = {}) {
  const boxes = [];
  for (const l of locs) { const bb = await l.boundingBox(); if (bb) boxes.push(bb); }
  let x0 = Math.min(...boxes.map((v) => v.x)) - pad, y0 = Math.min(...boxes.map((v) => v.y)) - pad;
  let x1 = Math.max(...boxes.map((v) => v.x + v.width)) + pad, y1 = Math.max(...boxes.map((v) => v.y + v.height)) + pad;
  let w = x1 - x0, h = y1 - y0;
  if (w / h > R) { const nh = w / R; y0 -= grow === "down" ? 0 : (nh - h) / 2; h = nh; }
  else { const nw = h * R; x0 -= grow === "right" ? 0 : (nw - w) / 2; w = nw; }
  const vp = page.viewportSize();
  x0 = Math.max(0, Math.min(x0, vp.width - w)); y0 = Math.max(0, Math.min(y0, vp.height - h));
  return { x: Math.round(x0), y: Math.round(y0), width: Math.round(w), height: Math.round(h) };
}
/** 찍을 때만: 주인공(locs)만 보이고 나머지는 감춰요 → 사진 가장자리에 잘린 물건이 안 걸려요 */
async function only(locs) {
  for (const l of locs) await l.evaluate((e) => e.setAttribute("data-keep", ""));
  await page.addStyleTag({ content: "body{visibility:hidden!important}[data-keep]{visibility:visible!important}" });
  await W(300);
}
async function save(name, clip) {
  const buf = await page.screenshot({ clip });
  await sharp(buf).resize(1200, 750).webp({ quality: 82 }).toFile(path.join(OUT, name));
  console.log("찍음", name, JSON.stringify(clip));
}

// 모루 커피 예시 열기
await page.goto(SITE + "/?sample=moru");
await page.waitForURL(/\/drawer\//, { timeout: 90000 });
await page.waitForFunction(() => !document.body.innerText.includes("만드는 중"), null, { timeout: 90000 }).catch(() => {});
await W(3000); await hide();
const drawerUrl = page.url().split("?")[0];
await page.keyboard.press("Escape");

if (ONLY.includes(1)) {
  // 01 필요한 자료를 한곳에: 종류 탭 + 최종본 줄
  await page.evaluate(() => scrollTo(0, 0));
  const tabs = page.getByRole("group", { name: "자료 종류로 보기" });
  await tabs.scrollIntoViewIfNeeded(); await page.evaluate(() => scrollBy(0, -120)); await W();
  const fin = page.locator('section[aria-label="최종본"]').first();
  const cards = fin.locator("img");
  const list = [tabs, fin.getByRole("heading").first()];
  for (let i = 0; i < (await cards.count()); i++) list.push(cards.nth(i));
  // 양옆 · 아래 여백은 같게(P), 남는 높이는 위 여백으로 (사용자 2026-12-21)
  const bx = []; for (const l of list) { const bb = await l.boundingBox(); if (bb) bx.push(bb); }
  const L = Math.min(...bx.map((v) => v.x)), Rt = Math.max(...bx.map((v) => v.x + v.width));
  const T = Math.min(...bx.map((v) => v.y)), B = Math.max(...bx.map((v) => v.y + v.height));
  let P = 28; while ((Rt - L + 2 * P) / R - (B - T) - P < P + 16) P += 2; // 위 여백이 옆보다 16px 이상 넉넉해질 때까지
  const w1 = Rt - L + 2 * P, h1 = w1 / R;
  const clip1 = { x: Math.round(L - P), y: Math.round(B + P - h1), width: Math.round(w1), height: Math.round(h1) };
  console.log("01 여백 옆·아래", P, "위", Math.round(T - clip1.y));
  await only([tabs, fin]);
  await page.addStyleTag({ content: 'section[aria-label="최종본"] *{border-color:transparent!important}' });
  await save("01-project.webp", clip1);
}
if (ONLY.includes(2)) {
  // 02 작업 과정을 한눈에: 시안 → 노트, 하루치 시안 묶음 하나
  await page.setViewportSize({ width: 1040, height: 1000 });
  await page.goto(drawerUrl); await W(2500); await hide();
  await page.getByRole("group", { name: "자료 종류로 보기" }).getByRole("button", { name: /시안/ }).click(); await W();
  const note = page.getByRole("group", { name: "보기 모양" }).getByRole("button", { name: /노트/ });
  if (await note.count()) await note.click(); await W(1200);
  const day = page.locator('section[aria-label$=" 시안"]').first();
  await day.evaluate((e) => e.scrollIntoView({ block: "start" })); await page.evaluate(() => scrollBy(0, -40)); await W();
  const clip2 = await frameOf([day], { pad: 24 });
  await only([day]);
  // 사진에서만: 하루치 묶음 바깥 테두리 · 바탕은 지워요 (사용자 2026-12-21: "테두리선 지워줬으면")
  await day.evaluate((e) => { e.style.borderColor = "transparent"; e.style.background = "transparent"; e.style.boxShadow = "none"; });
  await W(200);
  await save("02-stage.webp", clip2);
  await page.setViewportSize({ width: 1440, height: 900 });
}
if (ONLY.includes(3)) {
  // 03 생각을 자유롭게 펼쳐서: 보드의 디자인 시스템 칸 + 바로 아래 시안 한 줄
  await page.goto(drawerUrl + "?view=board"); await W(4000); await hide();
  for (let i = 0; i < 2; i++) { await page.getByRole("button", { name: "축소", exact: true }).click(); await W(400); }
  await page.addStyleTag({ content: '[role=toolbar][aria-label="편집 도구"],[aria-label="확대 · 축소"]{visibility:hidden!important}' });
  const frame = page.locator('[data-board-type="frame"]').first();
  await frame.scrollIntoViewIfNeeded(); await W();
  const fb = await frame.boundingBox();
  const below = page.locator('[data-board-type="pick"]').filter({ has: page.locator("img") });
  const row = [];
  for (const l of await below.all()) { const bb = await l.boundingBox(); if (bb && bb.y > fb.y + fb.height && bb.y < fb.y + fb.height + 60) row.push(l); }
  console.log("보드 아래 줄", row.length);
  const keepTop = Math.max(...(await Promise.all(row.map(async (l) => { const bb = await l.boundingBox(); return bb.y + bb.height; }))));
  for (const l of await page.locator("[data-board-item]").all()) { const bb = await l.boundingBox(); if (bb && bb.y > keepTop) await l.evaluate((e) => (e.style.visibility = "hidden")); }
  await frame.evaluate((e) => e.scrollIntoView({ block: "center" })); await W();
  // 점선 칸을 가운데에, 양옆 여백 같게 · 위는 이름표까지 · 아래 시안 줄이 다 들어올 때까지 여백을 늘려요 (사용자 2026-12-21)
  const f3 = await frame.boundingBox();
  const rowB = Math.max(...(await Promise.all(row.map(async (l) => { const bb = await l.boundingBox(); return bb.y + bb.height; }))));
  const rowL = Math.min(...(await Promise.all(row.map(async (l) => (await l.boundingBox()).x))));
  const rowR = Math.max(...(await Promise.all(row.map(async (l) => { const bb = await l.boundingBox(); return bb.x + bb.width; }))));
  const L3 = Math.min(f3.x, rowL), R3 = Math.max(f3.x + f3.width, rowR), top3 = f3.y - 44; // 위에 붙은 이름표 자리
  let P3 = 32; while ((R3 - L3 + 2 * P3) / R < rowB + 32 - top3) P3 += 2;
  const w3 = R3 - L3 + 2 * P3, h3 = w3 / R;
  const y3 = top3 - Math.max(0, (h3 - (rowB + 32 - top3)) / 2); // 남는 높이는 위아래 반씩
  console.log("03 여백 옆", P3);
  await save("03-board.webp", { x: Math.round(L3 - P3), y: Math.round(y3), width: Math.round(w3), height: Math.round(h3) });
}
if (ONLY.includes(4)) {
  // 04 필요한 순간 다시 찾기: '로고' 검색 결과 첫 줄
  await page.goto(SITE + "/"); await W(2500); await hide(); await page.keyboard.press("Escape");
  const q = page.getByRole("textbox", { name: "전체에서 찾기" });
  await q.fill("로고"); await q.press("Enter"); await W(2500);
  // 카드 3장이 통째로, 양옆 여백 같게 (사용자 2026-12-21)
  const h = page.locator("h3", { hasText: /찾은 자료|일치하는 자료|관련 자료/ }).first();
  const grid = h.locator("xpath=following-sibling::*[1]");
  const cards = grid.locator(":scope > *");
  await h.evaluate((e) => e.scrollIntoView({ block: "center" })); await W();
  const c = []; for (let i = 0; i < 3; i++) c.push(await cards.nth(i).boundingBox());
  const hb = await h.boundingBox();
  const L4 = c[0].x, R4 = c[2].x + c[2].width, T4 = hb.y, B4 = Math.max(...c.map((v) => v.y + v.height));
  let P4 = 28; while ((R4 - L4 + 2 * P4) / R < B4 - T4 + 2 * P4) P4 += 2;
  const w4 = R4 - L4 + 2 * P4, h4 = w4 / R, y4 = T4 - (h4 - (B4 - T4)) / 2;
  const keep = [h]; for (let i = 0; i < 3; i++) keep.push(cards.nth(i));
  await only(keep);
  console.log("04 여백 옆", P4);
  await save("04-search.webp", { x: Math.round(L4 - P4), y: Math.round(y4), width: Math.round(w4), height: Math.round(h4) });
}
if (ONLY.includes(5)) {
  // 05 다음 프로젝트에도 활용하기: 자료 3개 고르고 [복사] → 어디에 복사할까요?
  await page.goto(drawerUrl); await W(2500); await hide();
  await page.getByRole("button", { name: "선택", exact: true }).first().click(); await W();
  const boxes = page.getByRole("checkbox");
  for (let i = 0; i < 3; i++) { await boxes.nth(i).click(); await W(250); }
  await page.getByRole("button", { name: /^복사/ }).first().click(); await W(700); // 딤 · 창이 다 나타날 때까지
  // 사진에서만: 카드 3장을 화면 가운데(창 바로 위)로 옮겨요 → 카드와 창이 위아래 가운데 정렬 (사용자 2026-12-21)
  {
    const f = page.locator('section[aria-label="최종본"]').first(), im = f.locator("img");
    const a = await im.nth(0).boundingBox(), z = await im.nth(Math.min(2, (await im.count()) - 1)).boundingBox();
    const dx = page.viewportSize().width / 2 - (a.x + z.x + z.width) / 2;
    // 카드 아래쪽이 창 뒤로 살짝 겹치게 둬요 (사용자 2026-12-21: 겹친 게 더 나아요)
    await f.evaluate((e, dx) => { e.style.transform = `translateX(${dx}px)`; }, dx); await W(300);
  }
  // 가까이 (사용자 2026-12-21): 고른 최종본 카드 3장 + 복사 창 + 아래 막대만
  const fin5 = page.locator('section[aria-label="최종본"]').first();
  const imgs5 = fin5.locator("img"); const keep5 = [page.locator("[data-toast]").first()];
  for (let i = 0; i < Math.min(3, await imgs5.count()); i++) keep5.push(imgs5.nth(i));
  // 좌우 여백 같게 (사용자 2026-12-21): 내용 왼쪽 끝 ~ 오른쪽 끝 + 양옆 P, 높이는 1.6 : 1에서 나오는 만큼 위아래 반씩
  const bx5 = []; for (const l of keep5) { const bb = await l.boundingBox(); if (bb) bx5.push(bb); }
  const L5 = Math.min(...bx5.map((v) => v.x)), R5 = Math.max(...bx5.map((v) => v.x + v.width));
  const T5 = Math.min(...bx5.map((v) => v.y)), B5 = Math.max(...bx5.map((v) => v.y + v.height));
  let P5 = 56; while ((R5 - L5 + 2 * P5) / R < B5 - T5 + 2 * 20) P5 += 2;
  const w5 = R5 - L5 + 2 * P5, h5 = w5 / R, y5 = Math.min(T5 - (h5 - (B5 - T5)) / 2, page.viewportSize().height - h5);
  console.log("05 여백 왼쪽", Math.round(P5), "오른쪽", Math.round(P5), "x", Math.round(L5 - P5));
  await save("05-copy.webp", { x: Math.round(L5 - P5), y: Math.round(y5), width: Math.round(w5), height: Math.round(h5) });
}
await b.close();
