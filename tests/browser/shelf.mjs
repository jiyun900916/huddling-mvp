// 🎞️ 무채색 필름통 · ＋ 문서 추가 (D113 · D114)
import { openKeep } from "./lib.mjs";
const site = process.env.SITE || "http://localhost:3000";
for (const n of (process.argv[2] || "chrome").split(",")) {
  const { ctx, page, errs } = await openKeep(n, site);
  const ok = (name, v, x = "") => console.log(v ? "OK  " : "FAIL", name, x);
  try {
    await page.getByRole("button", { name: "카페 브랜딩" }).first().click();
    await page.waitForURL(/drawer/, { timeout: 60000 });
    await page.waitForTimeout(3000);
    const project = page.url();
    await page.goto(site);
    await page.waitForTimeout(2500);
    const help = page.getByRole("button", { name: "도움말 닫기" });
    if (await help.isVisible()) await help.click();
    const sec = page.locator("section[id^=shelf-]").nth(1);
    for (const s of await sec.locator("select").all()) if ((await s.innerHTML()).includes("문서")) await s.selectOption("doc");
    await page.waitForTimeout(800);
    await sec.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `shelf-${n}.png` });
    ok("없어요 안내", await sec.getByText(/문서가 없어요/).isVisible());
    ok("회색 필름통", (await sec.locator('[style*="grayscale"]').count()) === 1);
    ok("문서 추가하기 버튼", await sec.getByRole("button", { name: "＋ 문서 추가" }).isVisible());
    ok("홈에 가져오기도 나란히", await sec.getByRole("button", { name: /다른 프로젝트에서 가져오기/ }).isVisible());
    await sec.getByLabel("문서 파일 고르기").setInputFiles({ name: "견적서.txt", mimeType: "text/plain", buffer: Buffer.from("안녕하세요 견적서입니다") });
    await page.waitForTimeout(2500);
    ok("담으면 바로 보임", (await sec.innerText()).includes("문서 1") && (await sec.locator('[style*="grayscale"]').count()) === 0);
    // 프로젝트 화면: 문서를 비우고 "아직 문서가 없어요" 아래 버튼으로 담기
    await page.evaluate(() => new Promise((done) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction("picks", "readwrite"); const s = t.objectStore("picks"); s.getAll().onsuccess = (e) => e.target.result.filter((p) => p.kind === "file").forEach((p) => s.delete(p.id)); t.oncomplete = () => { r.result.close(); done(); }; }; }));
    await page.goto(project);
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: /^📄 문서/ }).first().click();
    const box = page.locator(".border-dashed", { hasText: "문서가 없어요" }); // 가운데 빈 화면
    const add = box.getByRole("button", { name: "＋ 문서 추가" });
    ok("프로젝트 화면에도 버튼", await add.isVisible());
    await add.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `empty-doc-${n}.png` });
    // 📂 펼쳐서 가져오기 (D116): 다른 프로젝트에 문서를 하나 만들어 두고 가져왔다가 되돌려요
    const bring = box.getByRole("button", { name: /다른 프로젝트에서 가져오기/ });
    await bring.click();
    await page.getByText(/다른 프로젝트에 문서 자료가 없어요/).waitFor();
    ok("가져올 게 없을 때 안내", true);
    await page.evaluate(() => new Promise((done) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction(["picks", "drawers"], "readwrite"); const ps = t.objectStore("picks"), ds = t.objectStore("drawers"); ds.getAll().onsuccess = (e) => { const d = e.target.result[0]; ds.put({ ...d, id: "other", name: "다른 일", order: 9, sample: undefined }); }; ps.getAll().onsuccess = (e) => { const p = e.target.result[0]; ps.put({ ...p, id: "otherdoc", kind: "file", fileName: "기획서.txt", title: "기획서.txt", memo: "", file: new Blob(["기획"], { type: "text/plain" }), thumb: null, image: null, url: null, stage: undefined, drawerIds: ["other"] }); }; t.oncomplete = () => { r.result.close(); done(); }; }; }));
    await page.reload();
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: /^📄 문서/ }).first().click();
    await bring.click();
    const choice = page.getByRole("checkbox", { name: /기획서/ });
    await choice.waitFor();
    await choice.click();
    await page.getByRole("button", { name: "가져오기", exact: true }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `bring-${n}.png` });
    const head = page.getByRole("button", { name: /다른 일/ });
    await head.click();
    ok("프로젝트 접기", (await choice.count()) === 0);
    await head.click();
    await page.getByRole("button", { name: "가져오기", exact: true }).click();
    await page.waitForTimeout(1200);
    ok("펼쳐서 가져오기", (await add.count()) === 0 && (await page.getByText("기획서.txt").first().isVisible()));
    await page.getByRole("button", { name: "되돌리기" }).first().click();
    await add.waitFor();
    ok("가져오기 되돌리기", true);
    // 위쪽 줄의 ⋮ 도 같은 목록을 펼쳐요
    await page.getByRole("button", { name: "다른 프로젝트에서 가져오기", exact: true }).first().click();
    await page.getByRole("region", { name: "다른 프로젝트에서 가져오기" }).getByRole("checkbox", { name: /기획서/ }).waitFor();
    await page.screenshot({ path: `bar-${n}.png` });
    ok("위쪽 ⋮ 로 펼치기", true);
    // [정렬 ▾] [보기 ▾] [필터 ▾] (D118): 보기는 기억해요
    const panel = page.getByRole("region", { name: "다른 프로젝트에서 가져오기" });
    await panel.getByLabel("보기", { exact: true }).selectOption("list");
    await page.waitForTimeout(400);
    const tall = async () => (await panel.getByRole("checkbox", { name: /기획서/ }).boundingBox()).height;
    ok("목록으로 보기", (await tall()) < 60);
    await page.screenshot({ path: `list-${n}.png` });
    await page.reload();
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: /^📄 문서/ }).first().click();
    await page.getByRole("button", { name: "다른 프로젝트에서 가져오기", exact: true }).first().click();
    await panel.getByRole("checkbox", { name: /기획서/ }).waitFor();
    await page.waitForTimeout(400);
    ok("새로고침해도 목록 그대로", (await tall()) < 60);
    await panel.getByRole("button", { name: /찾기/ }).click();
    const dlg = page.getByRole("dialog", { name: "다른 자료 가져오기" });
    await dlg.getByRole("checkbox").first().waitFor();
    ok("찾기 창도 목록", (await dlg.getByLabel("보기", { exact: true }).inputValue()) === "list");
    const rows = () => dlg.getByRole("checkbox").count();
    const every = await rows();
    await dlg.getByLabel("필터", { exact: true }).selectOption("doc");
    ok("필터로 문서만", every >= 1 && (await rows()) === 1);
    await dlg.getByLabel("필터", { exact: true }).selectOption("final");
    ok("필터에 맞는 게 없을 때", (await rows()) === 0);
    await dlg.getByLabel("필터", { exact: true }).selectOption("all");
    await dlg.getByLabel("정렬", { exact: true }).selectOption("name");
    ok("정렬 바꾸기", (await rows()) === every);
    await page.screenshot({ path: `find-${n}.png` });
    await dlg.getByLabel("정렬", { exact: true }).selectOption("recent");
    await dlg.getByLabel("보기", { exact: true }).selectOption("grid");
    ok("찾기 창에서 미리보기로", (await dlg.getByRole("checkbox").first().boundingBox()).height > 60);
    await dlg.getByRole("button", { name: "닫기" }).click();
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), add.click()]);
    await chooser.setFiles({ name: "계약서.txt", mimeType: "text/plain", buffer: Buffer.from("계약서입니다") });
    await page.getByText("계약서.txt").first().waitFor();
    ok("프로젝트 화면에서 담기", (await add.count()) === 0);
    // 네 종류 모두 비우고: 프로젝트 화면 · 홈에 같은 두 버튼이 나와야 해요
    await page.evaluate(() => new Promise((done) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction("picks", "readwrite"); const s = t.objectStore("picks"); s.getAll().onsuccess = (e) => e.target.result.filter((p) => !p.drawerIds.includes("other")).slice(0).forEach((p) => s.delete(p.id)); t.oncomplete = () => { r.result.close(); done(); }; }; }));
    await page.goto(project);
    await page.waitForTimeout(2500);
    for (const [icon, what] of [["📌", "레퍼런스"], ["✅", "시안"], ["🏁", "최종본"], ["📄", "문서"]]) {
      await page.getByRole("button", { name: new RegExp(`^${icon} ${what}`) }).first().click();
      const b = page.locator(".border-dashed", { hasText: "없어요" });
      await b.waitFor();
      ok(`비어 있을 때 두 버튼 · ${what}`, (await b.getByRole("button", { name: `＋ ${what} 추가` }).isVisible()) && (await b.getByRole("button", { name: /다른 프로젝트에서 가져오기/ }).isVisible()));
    }
    { const b = page.locator(".border-dashed", { hasText: "없어요" }); const [x, y] = await Promise.all([b.getByRole("button", { name: "＋ 문서 추가" }).boundingBox(), b.getByRole("button", { name: /가져오기/ }).boundingBox()]); ok("두 버튼 나란히", Math.abs(x.y + x.height / 2 - y.y - y.height / 2) < 4 && y.x > x.x); }
    // 아무것도 없는 프로젝트: 프로젝트 화면 [전체] · 홈 줄
    await page.getByRole("button", { name: /^전체/ }).first().click();
    const none = page.locator(".border-dashed", { hasText: "아직 비어 있어요" });
    ok("빈 프로젝트 화면에 두 버튼", (await none.getByRole("button", { name: "＋ 레퍼런스 추가" }).isVisible()) && (await none.getByRole("button", { name: /가져오기/ }).isVisible()));
    await page.screenshot({ path: `none-${n}.png` });
    await page.goto(site);
    await page.waitForTimeout(2500);
    const row = page.locator("section[id^=shelf-]", { hasText: "카페 브랜딩" }).last();
    await row.getByRole("button", { name: /다른 프로젝트에서 가져오기/ }).click();
    await row.getByText("다른 일").waitFor();
    await row.scrollIntoViewIfNeeded();
    ok("홈 빈 프로젝트에서 펼치기", true);
    // 홈 줄 도구: 그림만 · 올리면 설명, 폰은 글자 (D118)
    const tip = row.getByText("모두 펼치기", { exact: true });
    const word = row.getByText("펼치기", { exact: true });
    if (await page.evaluate(() => matchMedia("(hover: none)").matches)) ok("폰은 글자로", await word.isVisible());
    else {
      ok("평소엔 그림만", !(await word.isVisible()) && !(await tip.isVisible()));
      await row.getByRole("button", { name: /펼치기/ }).hover({ force: true });
      ok("올리면 설명", await tip.isVisible());
      await page.screenshot({ path: `tip-${n}.png` });
    }
    await page.screenshot({ path: `none-home-${n}.png` });
    ok("가로 넘침 없음", await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  } catch (e) {
    ok("필름통 검사", false, String(e).split("\n")[0]);
    await page.screenshot({ path: `shelf-fail-${n}.png` });
  }
  if (errs.some((e) => e.startsWith("PAGEERROR"))) console.log(errs.join("\n"));
  await ctx.close();
}
