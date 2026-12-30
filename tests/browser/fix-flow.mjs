// 🔧 사용성 평가로 고친 것 (D397): 초성 붙여 쓰기 · 똑같은 일정 먼저 · 자료 화면 Ctrl+V · 무드보드 뒤 자동 정리 · 되돌리면 보던 크기 · 백업 보드 수 · 로그인하고 와도 편집 그대로
// node tests/browser/fix-flow.mjs chrome|android [사진 폴더] (로그인 부분은 길만 봐요: 로그인 화면에 갔다가 돌아와요)
import { openKeep, openMoru, okSample } from "./lib.mjs";
const env = process.argv[2] || "chrome", P = process.argv[3], U = process.env.SITE || "http://localhost:3001";
const { ctx, page, errs } = await openKeep(env, U); page.setDefaultTimeout(10000);
let bad = 0; const ok = (n, v, x = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, x); };
const shot = (n) => P && page.screenshot({ path: `${P}/fix-${env}-${n}.png`, scale: "css" });
const step = async (n, f) => { if (process.env.ONLY && !process.env.ONLY.includes(n)) return; try { await f(); } catch (e) { ok(n, false, String(e).slice(0, 260)); await shot("fail-" + n); } };
const paste = (kind) => page.evaluate(async (k) => { const dt = new DataTransfer(); if (k === "image") { const c = document.createElement("canvas"); c.width = c.height = 60; c.getContext("2d").fillStyle = "#c33"; c.getContext("2d").fillRect(0, 0, 60, 60); dt.items.add(new File([await new Promise((r) => c.toBlob(r))], "a.png", { type: "image/png" })); } else dt.setData("text", "https://example.com/a"); (document.activeElement ?? document.body).dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); }, kind);
await openMoru(page); await page.waitForTimeout(3000); const DR = page.url().split("?")[0], phone = env !== "chrome";
await step("붙여넣기", async () => {
  await paste("image"); const d = page.getByRole("dialog").first(); await d.waitFor(); ok("자료 화면 Ctrl+V: 캡처 담는 창", true); await page.waitForTimeout(500); await shot("paste"); await page.keyboard.press("Escape"); await d.waitFor({ state: "hidden" });
  await page.getByRole("button", { name: /자료 추가$|^[＋+]? ?담기$/ }).filter({ visible: true }).first().click(); await page.getByRole("tablist", { name: "담을 것" }).waitFor(); await page.waitForTimeout(400); await paste("image");
  ok("추가 창 Ctrl+V: 파일 목록에", await page.getByRole("list", { name: "담을 파일" }).getByRole("listitem").count() === 1); await shot("paste-dialog"); await paste("link"); await page.waitForTimeout(300); ok("추가 창 Ctrl+V: 링크 칸으로", (await page.getByLabel("링크 주소").inputValue()) === "https://example.com/a"); await page.keyboard.press("Escape");
});
await step("보드", async () => {
  await page.goto(DR + "?view=board"); await page.locator("[data-board-item]").first().waitFor(); await page.waitForTimeout(2500); const b = page.getByRole("button", { name: "편집하기" }).first(); if (await b.isVisible()) await b.click(); await page.waitForTimeout(600);
  const zoom = async () => parseInt(await page.getByRole("button", { name: /% · 크기 고르기/ }).first().getAttribute("aria-label")), tidy = () => page.getByRole("button", { name: "자동 정리" }).first().click(), grid = () => page.getByRole("menuitem", { name: /^그리드/ }).first().click(), n = () => page.locator("[data-board-item]").count();
  const z0 = await zoom(); await tidy(); await grid(); await page.waitForTimeout(2200); const z1 = await zoom(); await page.keyboard.press("Escape"); await page.keyboard.press("Control+z"); await page.waitForTimeout(1200); const z2 = await zoom(); ok("되돌리면 보던 크기로", z0 === z2 && z0 !== z1, `${z0} → ${z1} → ${z2}`); await page.keyboard.press("Control+y"); await page.waitForTimeout(1200); ok("다시 하면 정리한 크기로", (await zoom()) === z1); await page.keyboard.press("Control+z"); await page.waitForTimeout(1000);
  await page.getByRole("button", { name: /무드보드로 정리/ }).first().click(); await page.waitForTimeout(1000); await tidy(); const head = await page.getByRole("menu", { name: "정리할 모양" }).innerText(); ok("무드보드 뒤에도 자료 수가 보임", !/전체 0개/.test(head), head.split("\n")[0]); await grid();
  const ask = page.getByRole("alertdialog").or(page.getByRole("dialog")).filter({ hasText: "무드보드로 맞춘 자료" }).first(); await ask.waitFor(); await page.waitForTimeout(400); await shot("mood-ask"); await ask.getByRole("button", { name: "그대로 두기" }).click(); await page.waitForTimeout(800); ok("그대로 두기: 안내 없이 그대로", !(await page.getByText("정리할 자료가 없어요").count()));
  await tidy(); await grid(); await ask.waitFor(); await ask.getByRole("button", { name: "풀고 정리" }).click(); await page.waitForTimeout(2200); ok("풀고 정리됨", (await page.getByRole("toolbar", { name: /간격 막대/ }).count()) > 0 && (await n()) > 5); await shot("mood-done"); await page.keyboard.press("Escape");
  // 편집하다 로그인하러 갔다가 돌아오면
  const it = page.locator("[data-board-item]").nth(3); await it.click({ force: true }).catch(() => {}); await page.waitForTimeout(300);
  await page.locator('a[href^="/login"]').filter({ visible: true }).first().click(); await page.waitForURL(/login/); await page.waitForTimeout(1200); await page.goBack(); await page.locator("[data-board-item]").first().waitFor(); await page.waitForTimeout(2500); ok("로그인 화면에 다녀와도 편집 그대로", await page.getByRole("button", { name: "편집 끝내기" }).first().isVisible()); await shot("back");
  await page.goto(U); await page.waitForTimeout(1500); await page.goto(DR + "?view=board"); await page.locator("[data-board-item]").first().waitFor(); await page.waitForTimeout(2000); ok("그다음에 열면 보기로", await page.getByRole("button", { name: "편집하기" }).first().isVisible());
});
await step("검색", async () => {
  await page.goto(U); await page.waitForTimeout(2500); const box = page.locator("[data-bigbox] input:not([type=file])").first(), tabs = page.getByRole("group", { name: "어디서 찾을지" }).getByRole("button");
  const nums = async (w) => { await box.fill(w); await page.waitForTimeout(1300); const all = page.getByRole("button", { name: /모두 보기/ }).first(); if (await all.count()) { await all.click(); await page.waitForTimeout(500); } return (await tabs.count()) ? (await tabs.allInnerTexts()).map((t) => +t.match(/\d+/)[0]) : [0, 0, 0, 0]; };
  const a = await nums("ㅁㄹ ㅋㅍ"), b = await nums("ㅁㄹㅋㅍ"); ok("ㅁㄹㅋㅍ = ㅁㄹ ㅋㅍ", b[1] > 0 && b[1] >= a[1] && b[2] >= a[2], `${a} / ${b}`); await shot("cho");
  const c = await nums("라벨 · 파우치"); const top = page.locator("[data-top-hits] [data-found]"); console.log("  ", JSON.stringify(await top.allInnerTexts())); ok("똑같은 일정이 맨 위", c[3] > 0 && (await top.count()) > 0 && (await top.allInnerTexts()).every((t) => /라벨 · 파우치/.test(t)), String(c)); ok("엉뚱한 안내 없음", !(await page.getByText("모든 말이 다 맞는 자료는 없어요").count())); await shot("same");
  const d = await nums("로고"); ok("한 낱말은 자료 먼저", d[1] > 0 && !(await top.count()));
});
await step("백업", async () => {
  await page.evaluate(() => new Promise((r) => indexedDB.databases().then((l) => { const o = indexedDB.open(l[0].name); o.onsuccess = () => { const s = o.result.transaction("boards", "readwrite").objectStore("boards"), g = s.getAll(); g.onsuccess = () => { const b = g.result[0]; b.more = [1, 2].map((i) => ({ id: "x" + i, name: "보드 " + i, items: b.items.slice(0, 1), updatedAt: new Date().toISOString() })); s.put(b).onsuccess = () => r(1); }; }; })));
  await page.goto(U); await page.waitForTimeout(2500); await page.getByRole("button", { name: /백업/ }).filter({ visible: true }).first().click(); await page.waitForTimeout(500); if (P) await shot("bk-menu");
  await page.getByRole("button", { name: /전체 프로젝트 백업/ }).or(page.getByRole("menuitem", { name: /전체 프로젝트 백업/ })).first().click(); const dlg = page.getByRole("alertdialog", { name: /백업할 자료/ }); await dlg.waitFor(); const n1 = +(await dlg.innerText()).match(/보드 (\d+)개/)[1];
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 40000 }), dlg.getByRole("button", { name: /내려받기|프로젝트 백업/ }).click()]); const path = await file.path(); await page.waitForTimeout(1500); await page.keyboard.press("Escape");
  await page.getByLabel("백업 파일 선택").setInputFiles({ name: "b.repick", mimeType: "application/octet-stream", buffer: (await import("node:fs")).readFileSync(path) }); const t = page.getByText(/자료 \d+개 · 프로젝트 \d+개 · 보드 \d+개/).first(); await t.waitFor({ timeout: 40000 }); const n2 = +(await t.innerText()).match(/보드 (\d+)개/)[1]; ok("백업 보드 수: 내려받기 = 불러오기", n1 === 3 && n2 === 3, `${n1} / ${n2}`); await shot("backup");
});
ok("오류 없음", !errs.length, errs.slice(0, 2).join(" | ")); console.log(bad ? `실패 ${bad}` : "모두 통과"); await ctx.close(); process.exit(bad ? 1 : 0);
