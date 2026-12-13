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
    ok("비어 있어요 안내", await sec.getByText("아직 비어 있어요").isVisible());
    ok("회색 필름통", (await sec.locator('[style*="grayscale"]').count()) === 1);
    const more = (l) => l.getByRole("button", { name: /추가하기/ }); // 어디서나 [＋ 추가하기 ▾] (D123)
    await more(sec).click();
    ok("추가하기 → 문서 추가 · 가져오기", (await sec.getByRole("button", { name: /문서 추가/ }).isVisible()) && (await sec.getByRole("button", { name: /프로젝트에서 가져오기/ }).isVisible()));
    await sec.getByLabel("문서 파일 고르기").setInputFiles({ name: "견적서.txt", mimeType: "text/plain", buffer: Buffer.from("안녕하세요 견적서입니다") });
    await page.waitForTimeout(2500);
    ok("담으면 카드도 보임", (await sec.locator("[data-pick-id]").count()) > 0);
    ok("담으면 바로 보임", (await sec.innerText()).includes("문서 1") && (await sec.locator('[style*="grayscale"]').count()) === 0);
    // 프로젝트 화면: 문서를 비우고 "아직 비어 있어요" 아래 버튼으로 담기
    await page.evaluate(() => new Promise((done) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction("picks", "readwrite"); const s = t.objectStore("picks"); s.getAll().onsuccess = (e) => e.target.result.filter((p) => p.kind === "file").forEach((p) => s.delete(p.id)); t.oncomplete = () => { r.result.close(); done(); }; }; }));
    await page.goto(project);
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: /^📄 문서/ }).first().click();
    const box = page.locator(".border-dashed", { hasText: "아직 비어 있어요" }); // 가운데 빈 화면
    const add = more(box);
    ok("프로젝트 화면에도 버튼", await add.isVisible());
    await add.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `empty-doc-${n}.png` });
    // 📂 펼쳐서 가져오기 (D116): 다른 프로젝트에 문서를 하나 만들어 두고 가져왔다가 되돌려요
    const bring = async () => { await add.click(); await box.getByRole("button", { name: /프로젝트에서 가져오기/ }).click(); };
    await bring();
    await page.getByText(/다른 프로젝트에 문서 자료가 없어요/).waitFor();
    ok("가져올 게 없을 때 안내", true);
    await page.evaluate(() => new Promise((done) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction(["picks", "drawers"], "readwrite"); const ps = t.objectStore("picks"), ds = t.objectStore("drawers"); ds.getAll().onsuccess = (e) => { const d = e.target.result[0]; ds.put({ ...d, id: "other", name: "다른 일", order: 9, sample: undefined }); }; ps.getAll().onsuccess = (e) => { const p = e.target.result[0]; ps.put({ ...p, id: "otherdoc", kind: "file", fileName: "기획서.txt", title: "기획서.txt", memo: "", file: new Blob(["기획"], { type: "text/plain" }), thumb: null, image: null, url: null, stage: undefined, drawerIds: ["other"] }); }; t.oncomplete = () => { r.result.close(); done(); }; }; }));
    await page.reload();
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: /^📄 문서/ }).first().click();
    await bring();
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
    // 위쪽 줄도 같은 버튼 · 같은 목록
    const barTake = async () => { await more(page).first().click(); await page.getByRole("button", { name: /프로젝트에서 가져오기/ }).click(); };
    await barTake();
    await page.getByRole("region", { name: "다른 프로젝트에서 가져오기" }).getByRole("checkbox", { name: /기획서/ }).waitFor();
    await page.screenshot({ path: `bar-${n}.png` });
    ok("위쪽 줄에서 펼치기", true);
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
    await barTake();
    await panel.getByRole("checkbox", { name: /기획서/ }).waitFor();
    await page.waitForTimeout(400);
    ok("새로고침해도 목록 그대로", (await tall()) < 60);
    await panel.getByRole("button", { name: /찾기/ }).click();
    const dlg = page.getByRole("dialog", { name: "다른 자료 가져오기" });
    await dlg.getByRole("checkbox").first().waitFor();
    await page.waitForTimeout(400); // 기억한 보기를 읽는 동안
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
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), add.click().then(() => box.getByRole("button", { name: /문서 추가/ }).click())]);
    await chooser.setFiles({ name: "계약서.txt", mimeType: "text/plain", buffer: Buffer.from("계약서입니다") });
    await page.getByText("계약서.txt").first().waitFor();
    ok("프로젝트 화면에서 담기", (await add.count()) === 0);
    // 네 종류 모두 비우고: 프로젝트 화면 · 홈에 같은 버튼이 나와야 해요
    await page.evaluate(() => new Promise((done) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction("picks", "readwrite"); const s = t.objectStore("picks"); s.getAll().onsuccess = (e) => e.target.result.filter((p) => !p.drawerIds.includes("other")).slice(0).forEach((p) => s.delete(p.id)); t.oncomplete = () => { r.result.close(); done(); }; }; }));
    await page.goto(project);
    await page.waitForTimeout(2500);
    for (const [icon, what] of [["📌", "레퍼런스"], ["✅", "시안"], ["🏁", "최종본"], ["📄", "문서"]]) {
      await page.getByRole("button", { name: new RegExp(`^${icon} ${what}`) }).first().click();
      const b = page.locator(".border-dashed", { hasText: "아직 비어 있어요" });
      await b.waitFor();
      await more(b).click();
      ok(`비어 있을 때 추가하기 · ${what}`, (await b.getByRole("button", { name: new RegExp(`${what} 추가`) }).isVisible()) && (await b.getByRole("button", { name: /프로젝트에서 가져오기/ }).isVisible()));
    }
    // 아무것도 없는 프로젝트: 프로젝트 화면 [전체] · 홈 줄
    await page.getByRole("button", { name: /^전체/ }).first().click();
    const none = page.locator(".border-dashed", { hasText: "아직 비어 있어요" });
    await more(none).click();
    ok("빈 프로젝트 화면에서 추가하기", (await none.getByRole("button", { name: /레퍼런스 추가/ }).isVisible()) && (await none.getByRole("button", { name: /가져오기/ }).isVisible()));
    await page.screenshot({ path: `none-${n}.png` });
    await page.goto(site);
    await page.waitForTimeout(2500);
    const row = page.locator("section[id^=shelf-]", { hasText: "카페 브랜딩" }).last();
    // 홈에서도 네 종류 글 · 버튼이 똑같아요 (자료가 하나도 없는 프로젝트)
    for (const [k, what, icon] of [["ref", "레퍼런스", "📌"], ["confirm", "시안", "✅"], ["final", "최종본", "🏁"], ["doc", "문서", "📄"], ["all", "전체", "📚"]]) {
      await row.getByLabel(/종류$/).selectOption(k);
      ok(`홈 안내 글 · ${what}`, (await row.getByText("아직 비어 있어요").isVisible()) && (await row.locator("[data-none-icon]").innerText()).trim() === icon && (await more(row).isVisible()));
    }
    await more(row).click();
    await row.getByRole("button", { name: /프로젝트에서 가져오기/ }).click();
    await row.getByText("다른 일").waitFor();
    await row.scrollIntoViewIfNeeded();
    ok("홈 빈 프로젝트에서 펼치기", true);
    await page.screenshot({ path: `none-home-${n}.png` });
    // 홈 줄 도구: 평소 그림만 → 올리면 옆으로 늘어나며 글자 → 누르면 바뀜 → 떠나면 다시 그림만. 폰은 켜져 있을 때 글자 (D125)
    const whole = page.locator("section[id^=shelf-]").first(); // 전체 줄 (자료가 있어요)
    const touch = await page.evaluate(() => matchMedia("(hover: none)").matches);
    const calm = async () => { await page.mouse.move(2, 2); await page.waitForTimeout(450); };
    const width = async (l) => Math.round((await l.boundingBox()).width);
    for (const [off, on, word, word2] of [[/메모 보이기/, /메모 숨기기/, "메모 보기", "메모 숨기기"], [/펼치기$/, /접기$/, "펼치기", "접기"]]) {
      const b = whole.getByRole("button", { name: off });
      const c = whole.getByRole("button", { name: on });
      await calm();
      const small = await width(b);
      ok(`평소엔 그림만 · ${word}`, small < 40, small);
      if (!touch) {
        await b.hover();
        await page.waitForTimeout(450);
        ok(`올리면 글자 · ${word}`, (await width(b)) > small + 20 && (await b.innerText()).includes(word));
      }
      await b.click();
      await page.waitForTimeout(450);
      ok(`누르면 바뀜 · ${word2}`, (await width(c)) > small + 15 && (await c.innerText()).includes(word2));
      await calm();
      ok(touch ? `폰은 켜면 글자 · ${word2}` : `떠나면 그림만 · ${word2}`, touch ? (await width(c)) > small + 15 : (await width(c)) === small, await width(c));
      await c.click();
      await calm();
    }
    const face = whole.locator("label.tool");
    await whole.getByLabel(/종류$/).selectOption("ref");
    await calm(); // 마우스를 올리지 않아도
    ok("고른 필터는 이름이 늘 보임", (await face.locator(".tool-word").innerText()) === "레퍼런스" && (await width(face)) > 60);
    for (const [k, icon] of [["ref", "📌"], ["confirm", "✅"], ["final", "🏁"], ["doc", "📄"]]) {
      await whole.getByLabel(/종류$/).selectOption(k);
      ok(`필터 그림이 ${icon}`, (await face.locator("[data-mark]").innerText()).trim() === icon);
    }
    await whole.getByLabel(/종류$/).selectOption({ label: "전체 보기" });
    await calm();
    ok("전체 보기면 다시 깔때기", (await face.locator("[data-mark]").count()) === 0 && (await width(face)) < 40);
    // 줄 보기와 묶음 보기는 내용이 같아요 (D122)
    const cafe = page.locator("section[id^=shelf-]", { hasText: "카페 브랜딩" }).last();
    const bundle = page.locator("li[data-drawer-id]", { hasText: "카페 브랜딩" });
    const count = (l) => l.evaluate((e) => e.innerText.match(/\d+ · 문서 \d+/)?.[0]);
    await cafe.getByLabel(/종류$/).selectOption("doc");
    const want = await count(cafe);
    await page.getByRole("button", { name: /묶음 보기/ }).click();
    await bundle.waitFor();
    ok("묶음 보기도 같은 필터", !!want && (await count(bundle)) === want, want);
    await page.screenshot({ path: `bundle-${n}.png` });
    await bundle.getByLabel(/종류$/).selectOption("all");
    await page.getByRole("button", { name: /줄 보기/ }).last().click();
    ok("묶음에서 바꾼 필터가 줄에도", !(await count(cafe)));
    ok("가로 넘침 없음", await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  } catch (e) {
    ok("필름통 검사", false, String(e).split("\n")[0]);
    await page.screenshot({ path: `shelf-fail-${n}.png` });
  }
  if (errs.some((e) => e.startsWith("PAGEERROR"))) console.log(errs.join("\n"));
  await ctx.close();
}
