// 📅 거꾸로인 기간은 저장 안 함 · 🧰 업무별 기본 할 일 · 🧹 정리하면 다 보이게 · 무드보드 개수 (D384)
// node tests/browser/dates-steps.mjs chrome|android|iphone|safari [그림 폴더]
import { readFileSync } from "node:fs";
import { openKeep, openMoru } from "./lib.mjs";
const env = process.argv[2] || "chrome", P = process.argv[3], U = process.env.SITE || "http://localhost:3001"; let bad = 0; const ok = (n, v, x = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, x); };
const { ctx, page, errs } = await openKeep(env, U); page.setDefaultTimeout(12000); const pc = env === "chrome" || env === "safari";
const hush = () => page.addStyleTag({ content: "nextjs-portal{display:none!important}" }), shot = async (n) => P && page.screenshot({ path: `${P}/d-${env}-${n}.png` });
await openMoru(page); const base = page.url().split("?")[0], id = base.split("/drawer/")[1];
const db = (store, key) => page.evaluate(([store, key]) => new Promise((done) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const q = r.result.transaction(store).objectStore(store).get(key); q.onsuccess = () => { r.result.close(); done(q.result ?? null); }; }; }), [store, key]);
const task = async (name) => (await db("settings", `schedule:${id}`))?.value.tasks.find((t) => t.name === name);
const seen = () => page.evaluate(() => { const st = document.querySelector("[data-board-item]"); let v = st; while (v && getComputedStyle(v).overflow === "visible") v = v.parentElement; const B = v.getBoundingClientRect(); const all = [...document.querySelectorAll("[data-board-item]")].filter((e) => e.querySelector("img")).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 4); return [all.length, all.filter((r) => r.bottom > B.bottom + 1 || r.top < B.top - 1 || r.right > B.right + 1 || r.left < B.left - 1).length]; });
// 평가에서 한 그대로: 내 새 프로젝트에 사진 3 · 문서 4 → 모두 화면 안. 문서도 세요 (구역 · 글 칸 말고 자료 칸 모두)
if (process.argv[4] === "seven") {
  const S = "../../public/samples/moru/", at = (f) => new URL(S + f, import.meta.url).pathname.replace(/^\/([A-Z]:)/i, "$1"), region = page.getByLabel("새 프로젝트 만들기", { exact: true }).last();
  await page.goto(U + "/"); await page.waitForTimeout(2000); await hush(); await page.getByRole("button", { name: /새 프로젝트/ }).first().click(); await region.waitFor(); const more = region.getByRole("button", { name: /더 추가/ }); if (await more.isVisible().catch(() => false)) await more.click();
  await page.locator("[data-addways] input[accept='image/*']").first().setInputFiles(["01.webp", "04.webp", "18.webp"].map((f) => ({ name: f, mimeType: "image/webp", buffer: readFileSync(at(f)) }))); /* 윈도우 사파리 검사 브라우저는 webp 형식을 비워 넘겨요 */ const put = page.getByLabel("넣을 자료").locator("li"); for (let i = 0; i < 40 && (await put.count()) < 3; i++) await page.waitForTimeout(250); await page.locator("[data-addways] input[type=file]:not([accept='image/*'])").first().setInputFiles(["d1.pptx", "d2.pdf", "d4.xlsx", "d5.docx"].map(at)); for (let i = 0; i < 40 && (await put.count()) < 7; i++) await page.waitForTimeout(250); ok("새 프로젝트에 자료 7개를 고름", (await put.count()) === 7, `${await put.count()}개`);
  await page.getByLabel("프로젝트 이름").first().fill("일곱"); await page.getByRole("button", { name: "만들기", exact: true }).click(); await page.waitForURL(/drawer/); await page.waitForTimeout(3000); await page.goto(page.url().split("?")[0] + "?view=board"); await page.locator("[data-board-item]").first().waitFor(); await page.waitForTimeout(3000); await hush();
  const eb = page.getByRole("button", { name: "편집하기" }).first(); if (await eb.isVisible()) await eb.click(); await page.waitForTimeout(600);
  for (const m of ["그리드", "갤러리"]) { await page.getByRole("button", { name: "자동 정리" }).first().click(); await page.getByRole("menuitem", { name: new RegExp("^" + m) }).first().click(); await page.waitForTimeout(2200); await shot("tidy-seven-" + m);
    const r = await page.evaluate(() => { let v = document.querySelector("[data-board-item]"); while (v && getComputedStyle(v).overflow === "visible") v = v.parentElement; const B = v.getBoundingClientRect(), all = [...document.querySelectorAll("[data-board-item]")].filter((e) => e.matches("[aria-label*='화살표로 옮기기']") || e.querySelector("[aria-label*='화살표로 옮기기']")).filter((e) => !/글상자/.test((e.getAttribute("aria-label") ?? "") + (e.querySelector("[aria-label]")?.getAttribute("aria-label") ?? ""))).map((e) => e.getBoundingClientRect()); return [all.length, all.filter((r) => r.bottom > B.bottom || r.top < B.top || r.left < B.left || r.right > B.right).length]; });
    ok(`새 프로젝트 자료 7개 ${m}: 모두 화면 안`, r[0] === 7 && !r[1], `자료 ${r[0]} · 밖 ${r[1]} · ${parseInt(await page.getByRole("button", { name: /% · 크기 고르기/ }).first().getAttribute("aria-label"))}%`); }
  await ctx.close(); process.exit(bad ? 1 : 0);
}
await page.goto(base + "?view=plan"); await page.getByRole("button", { name: /일정 추가/ }).first().waitFor(); await page.waitForTimeout(1500); await hush();
const old = (await db("settings", `schedule:${id}`))?.value.tasks ?? []; const oldRows = await page.locator("[data-todo], li").filter({ hasText: "시안 만들기" }).count();
// 🧰 업무별: 만들 때
await page.getByRole("button", { name: /일정 추가/ }).first().click(); const dlg = page.getByRole("dialog", { name: "기간에 일 추가" }); await dlg.getByLabel("새 일정 이름").fill("촬영 하루");
ok("처음엔 업무도 기본 할 일도 안 고름", !(await dlg.getByRole("checkbox").isChecked()) && !(await dlg.getByRole("group", { name: "업무" }).locator("[aria-pressed=true]").count()));
await dlg.getByRole("checkbox").check(); const kinds = dlg.getByRole("group", { name: "업무" }).getByRole("button"); ok("업무 다섯 가지", (await kinds.allInnerTexts()).join() === "일반,디자인,기획,촬영,개발", (await kinds.allInnerTexts()).join());
await kinds.filter({ hasText: "촬영" }).click(); await shot("add"); if (!pc) ok("손가락 44px", (await kinds.first().boundingBox()).height >= 43.5);
await dlg.getByRole("button", { name: /일정 추가/ }).click(); const side = page.locator("#plan-side"); await side.getByText("일정 수정").waitFor(); await page.waitForTimeout(400);
const list = async () => (await side.locator("li").allInnerTexts()).map((t) => t.split("\n")[0].trim()).filter((t) => /하기$|받기$|만들기$/.test(t));
const same = async (n, want) => { const l = await list(); ok(n, l.join() === want, l.join(" · ")); };
await same("촬영 할 일", "장소 확인하기,촬영 준비하기,결과 확인하기");
{ const b = side.getByRole("button", { name: /^장소 확인하기 진행/ }); await b.scrollIntoViewIfNeeded(); await page.waitForTimeout(400); await b.click(); } /* 스크롤하면 목록이 닫혀요 */ await page.getByRole("menuitemradio", { name: "완료", exact: true }).click(); await page.waitForTimeout(400);
const pick = async (n) => { await side.getByRole("group", { name: "업무" }).getByRole("button", { name: n, exact: true }).click(); await page.waitForTimeout(400); };
await pick("개발"); await same("개발로 바꾸면", "기능 만들기,테스트하기,배포 확인하기"); ok("완료 표시가 안 섞임", !(await side.getByRole("button", { name: /진행 상황: 완료$/ }).count()));
await pick("기획"); await same("기획", "자료 조사하기,내용 검토하기,최종안 확정하기"); await pick("일반"); await same("일반", "작업 준비하기,검토하기,마무리하기"); await pick("디자인"); await same("디자인", "시안 만들기,컨펌 받기,최종본 확정하기");
await pick("촬영"); ok("돌아오면 완료 표시도 그대로", (await side.getByRole("button", { name: "장소 확인하기 진행 상황: 완료" }).count()) === 1); await side.scrollIntoViewIfNeeded(); await shot("side");
// 📅 일정 날짜
const d = (w, e) => side.getByLabel(`${w} ${e}`); await side.getByRole("button", { name: /실제 추가/ }).click(); await page.waitForTimeout(400);
for (const [w, k] of [["계획", "plan"], ["실제", "actual"]]) {
  await d(w, "시작일").fill("2026-12-30"); await d(w, "종료일").fill("2026-12-31"); await page.waitForTimeout(400); const was = JSON.stringify((await task("촬영 하루"))[k]);
  await d(w, "종료일").fill("2026-12-29"); await page.waitForTimeout(400); ok(`${w}: 거꾸로면 이유가 보임`, (await side.getByText("종료일은 시작일과 같거나 뒤여야 해요. 아직 저장되지 않았어요").count()) === 1); ok(`${w}: 저장 안 됨`, JSON.stringify((await task("촬영 하루"))[k]) === was, was);
  if (k === "plan") { await d(w, "종료일").scrollIntoViewIfNeeded(); await shot("wrong"); }
  await d(w, "종료일").fill("2026-12-30"); await page.waitForTimeout(400); const t = (await task("촬영 하루"))[k]; ok(`${w}: 하루짜리는 저장`, t.start === "2026-12-30" && t.end === "2026-12-30" && !(await side.getByText("종료일은 시작일과").count()));
}
await d("계획", "시작일").fill("2027-01-10"); await d("계획", "종료일").fill("2027-01-12"); await page.waitForTimeout(400); const mv = (await task("촬영 하루")).plan; ok("시작일부터 뒤로 옮겨도 됨", mv.start === "2027-01-10" && mv.end === "2027-01-12", JSON.stringify(mv));
await page.reload(); await page.waitForTimeout(2000); await hush(); const now = (await db("settings", `schedule:${id}`)).value.tasks; ok("새로고침해도 그대로 · 예전 일정 안 바뀜", now.find((t) => t.name === "촬영 하루").steps === "shoot" && JSON.stringify(now.filter((t) => t.name !== "촬영 하루")) === JSON.stringify(old), `예전 ${old.length}개`);
// 📅 프로젝트 기간
const before = await db("drawers", id); await page.goto(base); await page.waitForTimeout(1800); await hush(); await page.getByRole("button", { name: "상세 정보 펼치기" }).first().click(); await page.getByRole("button", { name: /정보 수정|정보 적기/ }).first().click(); const info = page.getByRole("dialog", { name: /프로젝트 정보/ });
await info.getByLabel("시작일").fill("2027-01-04"); await info.getByLabel("마감일").fill("2026-12-30"); await info.getByRole("button", { name: "저장", exact: true }).click(); await page.waitForTimeout(500);
ok("프로젝트: 거꾸로면 저장 안 하고 이유", (await info.count()) === 1 && (await info.getByText("마감일은 시작일과 같거나 뒤여야 해요").isVisible())); ok("프로젝트: 마감일 칸으로", await info.getByLabel("마감일").evaluate((e) => e === document.activeElement)); await shot("info"); const mid = await db("drawers", id); ok("프로젝트: 원래 기간 그대로", mid.periodStart === before.periodStart && mid.periodEnd === before.periodEnd);
await info.getByLabel("마감일").fill("2027-01-04"); await info.getByRole("button", { name: "저장", exact: true }).click(); await page.waitForTimeout(900); const aft = await db("drawers", id); ok("프로젝트: 하루짜리는 저장", aft.periodStart === "2027-01-04" && aft.periodEnd === "2027-01-04");
// 🧹 보드
await page.goto(base + "?view=board"); await page.locator("[data-board-item]").first().waitFor(); await page.waitForTimeout(2500); await hush(); const eb = page.getByRole("button", { name: "편집하기" }).first(); if (await eb.isVisible()) await eb.click(); await page.waitForTimeout(800);
const out = seen;
const zoomOf = async () => parseInt(await page.getByRole("button", { name: /% · 크기 고르기/ }).first().getAttribute("aria-label")); const tidy = async (m) => { await page.getByRole("button", { name: "자동 정리" }).first().click(); await page.getByRole("menuitem", { name: new RegExp("^" + m) }).first().click(); await page.waitForTimeout(2200); };
const names = env === "chrome" ? ["그리드", "갤러리", "콜라주", "타임라인", "벤토"] : ["그리드"];
for (const m of names) { await tidy(m); const [n, o] = await out(); const z = await zoomOf(); await shot("tidy-" + names.indexOf(m)); if (!o) { ok(`${m}: 모두 화면 안`, n > 0, `${z}%`); continue; } const more = page.getByText(/아래에 더 있어요/); ok(`${m}: 넘치면 읽히는 크기로 위부터 + 알림`, (await more.count()) === 1 && (!pc || z === 25), `그림 ${n} · 밖 ${o} · ${z}%`); await more.locator("xpath=ancestor::*[.//button][1]").getByRole("button", { name: "전체 보기", exact: true }).click(); await page.waitForTimeout(1200); const [, o2] = await out(); ok(`${m}: [전체 보기]로 다 보임`, !o2, `밖 ${o2} · ${await zoomOf()}%`); if (m === "그리드") await shot("tidy-all"); }
if (env === "chrome") { const c = page.getByRole("button", { name: "취소", exact: true }).first(); await c.click(); await page.waitForTimeout(900); await page.keyboard.press("Escape"); await page.getByRole("button", { name: /무드보드로 정리/ }).first().click(); await page.waitForTimeout(700); const t = await page.getByText(/무드보드로 정리했어요/).first().innerText(); ok("무드보드: 문서가 섞이면 자료", /^자료 \d+개를/.test(t), t); await shot("mood"); }
if (process.argv[4] !== "seven" && pc) { const { spawnSync } = await import("node:child_process"); const r = spawnSync(process.execPath, [process.argv[1], env, P ?? "", "seven"], { encoding: "utf8", env: { ...process.env } }); process.stdout.write(r.stdout); if (r.status && !/❌/.test(r.stdout)) console.log("❌ 자료 7개 검사가 켜지지 못함", (r.stderr ?? "").split("\n").find((l) => /Error|closed/.test(l)) ?? ""); if (r.status) bad++; }
ok("오류 없음", !errs.length, errs.slice(0, 2).join(" | ")); console.log(bad ? `실패 ${bad}` : "모두 통과"); await ctx.close(); process.exit(bad ? 1 : 0);
