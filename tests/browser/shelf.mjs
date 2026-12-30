// 🎞️ 무채색 필름통 · ＋ 문서 추가 (D113 · D114)
import { openKeep, openMoru, openSamples } from "./lib.mjs";
const site = process.env.SITE || "http://localhost:3000";
for (const n of (process.argv[2] || "chrome").split(",")) {
  const { ctx, page, errs } = await openKeep(n, site);
  const ok = (name, v, x = "") => console.log(v ? "OK  " : "FAIL", name, x);
  // 💾 자료가 20개를 넘으면 '백업해 둘까요?'가 가운데에 떠서 버튼을 가릴 수 있어요 (D240) → 뜨면 [나중에]
  await page.addLocatorHandler(page.getByRole("dialog", { name: "백업 권유" }), async (d) => { await d.getByRole("button", { name: "나중에" }).click(); });
  try {
    await openMoru(page);
    await page.waitForTimeout(3000);
    const project = page.url();
    // 예시에 문서 다섯 가지 (D169) · 엑셀 안의 표도 보여요
    // 문서는 예시가 보인 뒤에 들어와요 (처음 로딩: 썸네일 먼저) → [문서 5]가 될 때까지 기다려요
    await page.getByRole("button", { name: /^문서\s*5/ }).first().waitFor({ timeout: 45000 }).catch(() => {});
    await page.getByRole("button", { name: /^문서/ }).first().click();
    const docs = ["MORU_작업의뢰서.docx", "MORU_디자인제안.pptx", "MORU_시안회의록.hwpx", "MORU_일정과견적.xlsx", "MORU_수정본검수표.pdf"];
    let seen = 0;
    for (const d of docs) if (await page.getByText(d, { exact: true }).first().waitFor({ timeout: 8000 }).then(() => true, () => false)) seen++;
    ok("예시에 문서 다섯 가지", seen === docs.length, String(seen));
    ok("엑셀 안의 표", await page.getByText("매장 조사").first().waitFor({ timeout: 8000 }).then(() => true, () => false));
    ok("예시만으로는 백업 권유 없음", (await page.getByText("백업해 둘까요?").count()) === 0);
    // 아래 검사는 문서가 없는 데서 시작해요
    await page.evaluate(() => new Promise((done) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction("picks", "readwrite"); const s = t.objectStore("picks"); s.getAll().onsuccess = (e) => e.target.result.filter((p) => p.kind !== "image").forEach((p) => s.delete(p.id)); t.oncomplete = () => { r.result.close(); done(); }; }; }));
    // D234: 예시만 있으면 [전체] 줄이 없어요 → 아래 [전체] 기간 검사를 위해 예시를 내 프로젝트로 바꿔요
    // D245: 내 프로젝트가 하나뿐이면 [전체] 줄도 없어요 → 빈 프로젝트를 하나 더 둬요
    await page.evaluate(() => new Promise((done) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction("drawers", "readwrite"); const s = t.objectStore("drawers"); s.getAll().onsuccess = (e) => { const all = e.target.result; all.forEach((d) => s.put({ ...d, sample: undefined })); if (all[0]) s.put({ ...all[0], sample: undefined, id: crypto.randomUUID(), name: "검사용 빈 프로젝트", order: 999, cover: undefined }); }; t.oncomplete = () => { r.result.close(); done(); }; }; }));
    await page.goto(site);
    await page.waitForTimeout(2500);
    const help = page.getByRole("button", { name: "도움말 닫기" });
    if (await help.isVisible()) await help.click();
    // 리모컨에서 새 프로젝트 · 담기 (D139)
    // 2026-12-25: 리모컨은 동그라미만 (새 프로젝트) · 자료 복사·이동은 홈 전체 자료 칸에서
    for (const [btn, win] of [["새 프로젝트 만들기", "새 프로젝트 만들기"], ["자료 복사·이동", "자료 복사·이동"]]) {
      const remote = page.getByRole("button", { name: "리모컨 · 도움말" }); // 폰에서도 늘 보여요 (D361)
      if (btn === "새 프로젝트 만들기" && !(await remote.isVisible())) await page.locator("main").getByRole("button", { name: /새 프로젝트/ }).first().click();
      else if (btn === "새 프로젝트 만들기") { await remote.click(); await page.waitForTimeout(300); await page.getByRole("button", { name: btn, exact: true }).last().click(); }
      else await page.getByRole("button", { name: new RegExp(btn) }).first().click();
      const win1 = page.getByRole("dialog", { name: win });
      ok(`리모컨 → ${btn}`, await win1.waitFor({ timeout: 8000 }).then(() => true, () => false));
      await win1.getByRole("button", { name: "닫기" }).first().click();
    }
    // 전체를 기간으로 · 색 (D140)
    const allRow = page.locator("#shelf-all");
    const wholeHead = () => allRow.locator("header").innerText();
    const edit = async () => {
      if (n !== "iphone") await allRow.locator('[class*="group/can"]').hover();
      await page.getByRole("button", { name: /전체 기간 · 색 수정|기간 바꾸기/ }).and(page.locator(":visible")).first().click();
    };
    const wd = page.getByRole("dialog", { name: "전체 수정" });
    await edit();
    for (const u of ["주", "달", "년"]) {
      await wd.getByRole("radio", { name: u, exact: true }).click();
      ok(`기간: ${u}`, (await wd.locator("[aria-live]").innerText()).length > 4);
    }
    const span = async (a, b) => {
      await wd.getByRole("radio", { name: "직접" }).click();
      for (const _ of [1, 2]) { await wd.getByLabel("시작일").fill(a); await wd.getByLabel("마지막 날").fill(b); }
      return (await wd.getByRole("list", { name: "이 기간의 프로젝트" }).innerText()).includes("모루 커피 리뉴얼");
    };
    // 예시 기간은 처음 들어온 날 기준: 15일 전 ~ 12일 뒤 (D169 · 모루 새 자료)
    const day = (n) => { const t = new Date(); t.setDate(t.getDate() + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };
    const ym = new RegExp(day(-46).slice(5).replace("-", "\\.")); // 올해 날짜는 연도 없이 "11.01 – 12.01"
    ok("시작일이 마지막 날에 걸치면 보임", await span(day(-46), day(-15)));
    ok("끝나는 날이 첫날에 걸치면 보임", await span(day(12), day(30)));
    ok("안 걸치면 안 보임", !(await span(day(-46), day(-16))));
    await wd.getByRole("button", { name: "저장" }).click();
    await page.waitForTimeout(600);
    ok("기간 표시 · 없으면 안내", ym.test(await wholeHead()) && (await allRow.getByText("이 기간에는 없어요").isVisible()));
    await page.getByRole("button", { name: "전체 기간 보기" }).first().click();
    await page.waitForTimeout(600);
    ok("✕ → 전체 기간", !ym.test(await wholeHead()));
    const sec = page.locator("section[id^=shelf-]").nth(1);
    for (const s of await sec.locator("select").all()) if ((await s.innerHTML()).includes("문서")) await s.selectOption("doc");
    await page.waitForTimeout(800);
    await sec.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `shelf-${n}.png` });
    ok("비어 있어요 안내", await sec.getByText(/아직 비어 있어요|아직 담은 자료가 없어요/).isVisible());
    ok("회색 필름통", (await sec.locator('[style*="grayscale"]').count()) === 1);
    const more = (l) => l.getByRole("button", { name: /추가하기/ }); // 어디서나 [＋ 추가하기 ▾] (D123)
    await more(sec).click();
    const addDlg = page.getByRole("dialog", { name: "자료 추가" }); // 자료 추가 창 (D327)
    ok("추가하기 → 자료 추가 창 · 가져오기", (await addDlg.isVisible()) && (await addDlg.getByRole("button", { name: /프로젝트에서 가져오기/ }).isVisible()));
    await addDlg.locator("input[type=file]:not([accept])").setInputFiles({ name: "견적서.txt", mimeType: "text/plain", buffer: Buffer.from("안녕하세요 견적서입니다") });
    await addDlg.getByRole("button", { name: "자료 담기" }).click();
    await page.waitForTimeout(2500);
    ok("담으면 카드도 보임", (await sec.locator("[data-pick-id]").count()) > 0);
    ok("담으면 바로 보임", (await sec.innerText()).includes("문서 1") && (await sec.locator('[style*="grayscale"]').count()) === 0);
    // 프로젝트 화면: 문서를 비우고 "아직 비어 있어요" 아래 버튼으로 담기
    await page.evaluate(() => new Promise((done) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction("picks", "readwrite"); const s = t.objectStore("picks"); s.getAll().onsuccess = (e) => e.target.result.filter((p) => p.kind === "file").forEach((p) => s.delete(p.id)); t.oncomplete = () => { r.result.close(); done(); }; }; }));
    await page.goto(project);
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: /^문서/ }).first().click();
    const box = page.locator(".border-dashed", { hasText: /아직 비어 있어요|아직 담은 자료가 없어요/ }); // 가운데 빈 화면
    const add = more(box);
    ok("프로젝트 화면에도 버튼", await add.isVisible());
    await add.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `empty-doc-${n}.png` });
    // 📂 펼쳐서 가져오기 (D116): 다른 프로젝트에 문서를 하나 만들어 두고 가져왔다가 되돌려요
    const bring = async () => { await add.click(); await page.getByRole("dialog", { name: "자료 추가" }).getByRole("button", { name: /프로젝트에서 가져오기/ }).click(); };
    await bring();
    const dlg = page.getByRole("dialog", { name: "필요한 자료 담기" }); // 한 창을 어디서나 (D131)
    await dlg.getByText("가져올 다른 자료가 없어요").waitFor();
    await dlg.getByRole("button", { name: "닫기" }).click();
    ok("가져올 게 없을 때 안내", true);
    await page.evaluate(() => new Promise((done) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction(["picks", "drawers"], "readwrite"); const ps = t.objectStore("picks"), ds = t.objectStore("drawers"); ds.getAll().onsuccess = (e) => { const d = e.target.result[0]; ds.put({ ...d, id: "other", name: "다른 일", order: 9, sample: undefined }); }; ps.getAll().onsuccess = (e) => { const p = e.target.result[0]; ps.put({ ...p, id: "otherdoc", kind: "file", fileName: "기획서.txt", title: "기획서.txt", memo: "", file: new Blob(["기획"], { type: "text/plain" }), thumb: null, image: null, url: null, stage: undefined, drawerIds: ["other"] }); }; t.oncomplete = () => { r.result.close(); done(); }; }; }));
    await page.reload();
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: /^문서/ }).first().click();
    await bring();
    const choice = dlg.getByRole("checkbox", { name: /기획서/ });
    await choice.waitFor(); // 프로젝트가 하나뿐이면 바로 펼쳐져요
    await choice.click();
    await page.screenshot({ path: `bring-${n}.png` });
    const head = dlg.getByRole("checkbox", { name: /다른 일/ });
    await head.click();
    ok("프로젝트를 빼면 고른 것도 풀림", (await choice.count()) === 0 && (await dlg.getByRole("button", { name: "자료를 선택하세요" }).isDisabled()));
    await head.click();
    await choice.click();
    await dlg.getByRole("button", { name: "1개 담기" }).click();
    await page.waitForTimeout(1200);
    ok("골라서 가져오기", (await add.count()) === 0 && (await page.getByText("기획서.txt").first().isVisible()) && (await page.getByRole("heading", { name: "다른 일" }).isVisible()));
    await page.getByRole("button", { name: "되돌리기" }).first().click();
    await add.waitFor();
    ok("가져오기 되돌리기", true);
    // 위쪽 줄도 같은 창. [정렬 ▾] [보기 ▾] [필터 ▾] (D118): 보기는 기억해요
    const barTake = async () => { await more(page).first().click(); await page.getByRole("button", { name: /프로젝트에서 가져오기/ }).click(); await choice.waitFor(); await page.waitForTimeout(400); };
    await barTake();
    ok("위쪽 줄에서 열기", true);
    await dlg.getByLabel("보기", { exact: true }).selectOption("list");
    await page.waitForTimeout(400);
    const tall = async () => (await choice.boundingBox()).height;
    ok("목록으로 보기", (await tall()) < 60);
    await page.screenshot({ path: `list-${n}.png` });
    await page.reload();
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: /^문서/ }).first().click();
    await barTake();
    ok("새로고침해도 목록 그대로", (await tall()) < 60);
    await dlg.getByLabel("필터", { exact: true }).selectOption("final");
    ok("필터에 맞는 게 없을 때", (await choice.count()) === 0);
    await dlg.getByLabel("필터", { exact: true }).selectOption("all");
    await dlg.getByLabel("정렬", { exact: true }).selectOption("name");
    ok("정렬 바꾸기", (await choice.count()) === 1);
    await dlg.getByLabel("정렬", { exact: true }).selectOption("recent");
    await dlg.getByLabel("자료 찾기").fill("ㄱㅎㅅ");
    await page.waitForTimeout(300);
    ok("창 안에서 찾기", (await choice.count()) === 1);
    await dlg.getByLabel("보기", { exact: true }).selectOption("grid");
    ok("미리보기로", (await choice.boundingBox()).height > 60);
    await page.screenshot({ path: `find-${n}.png` });
    await dlg.getByRole("button", { name: "닫기" }).click();
    await add.click(); await addDlg.locator("input[type=file]:not([accept])").setInputFiles({ name: "계약서.txt", mimeType: "text/plain", buffer: Buffer.from("계약서입니다") }); // 자료 추가 창 (D327)
    await addDlg.getByRole("button", { name: "자료 담기" }).click();
    await page.getByText("계약서.txt").first().waitFor();
    await page.getByRole("status", { name: "담는 중" }).waitFor({ state: "detached", timeout: 30000 }).catch(() => {}); // 진행 막대에도 파일 이름이 보여요 (D212) → 다 담을 때까지
    await add.waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
    ok("프로젝트 화면에서 담기", (await add.count()) === 0);
    // 네 종류 모두 비우고: 프로젝트 화면 · 홈에 같은 버튼이 나와야 해요
    await page.evaluate(() => new Promise((done) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction("picks", "readwrite"); const s = t.objectStore("picks"); s.getAll().onsuccess = (e) => e.target.result.filter((p) => !p.drawerIds.includes("other")).slice(0).forEach((p) => s.delete(p.id)); t.oncomplete = () => { r.result.close(); done(); }; }; }));
    await page.goto(project);
    await page.waitForTimeout(2500);
    for (const [, what] of [["ref", "레퍼런스"], ["confirm", "시안"], ["final", "최종본"], ["doc", "문서"]]) {
      await page.getByRole("button", { name: new RegExp(`^${what}`) }).first().click();
      const b = page.locator(".border-dashed", { hasText: /아직 비어 있어요|아직 담은 자료가 없어요/ });
      await b.waitFor();
      await more(b).click();
      ok(`비어 있을 때 추가하기 · ${what}`, (await addDlg.getByRole("button", { name: "문서" }).isVisible()) && (await addDlg.getByRole("button", { name: /프로젝트에서 가져오기/ }).isVisible())); // 자료 추가 창 (D327)
      await page.keyboard.press("Escape"); // 폰은 목록이 위로 떠서 다음 칸을 가려요
    }
    // 아무것도 없는 프로젝트: 프로젝트 화면 [전체] · 홈 줄
    await page.getByRole("button", { name: /^전체/ }).first().click();
    // 막 만든 빈 프로젝트의 [전체]는 담는 방법이 처음부터 펼쳐져 있어요 (2026-12-24 흐름도 개선 2)
    const none = page.locator(".border-dashed", { hasText: "첫 자료를 담아 보세요" });
    await none.waitFor();
    ok("빈 프로젝트 화면에서 추가하기", (await none.getByRole("button", { name: /레퍼런스 추가|^이미지 올리기$|^사진$/ }).first().isVisible()) && (await none.getByRole("button", { name: /가져오기/ }).isVisible()));
    await page.screenshot({ path: `none-${n}.png` });
    await page.goto(site);
    await page.waitForTimeout(2500);
    const row = page.locator("section[id^=shelf-]", { hasText: "모루 커피 리뉴얼" }).last();
    // 홈에서도 네 종류 글 · 버튼이 똑같아요 (자료가 하나도 없는 프로젝트)
    for (const [k, what, icon] of [["ref", "레퍼런스", "ref"], ["confirm", "시안", "draft"], ["final", "최종본", "final"], ["doc", "문서", "doc"], ["all", "전체", "all"]]) {
      await row.getByLabel(/종류$/).selectOption(k);
      ok(`홈 안내 글 · ${what}`, (await row.getByText(/아직 비어 있어요|아직 담은 자료가 없어요/).isVisible()) && (await row.locator(`[data-none-icon] [data-icon=${icon}]`).count()) === 1 && (await more(row).isVisible()));
    }
    await more(row).click();
    await row.getByRole("button", { name: /프로젝트에서 가져오기/ }).click();
    await dlg.getByRole("checkbox", { name: /다른 일/ }).waitFor();
    ok("홈 빈 프로젝트에서 열기", true);
    await page.screenshot({ path: `none-home-${n}.png` });
    await dlg.getByRole("button", { name: "닫기" }).click();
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
    for (const [k, icon] of [["ref", "ref"], ["confirm", "confirm"], ["final", "final"], ["doc", "doc"]]) {
      await whole.getByLabel(/종류$/).selectOption(k);
      ok(`필터 그림이 ${icon}`, (await face.locator(`[data-mark] [data-icon=${icon}]`).count()) === 1);
    }
    await whole.getByLabel(/종류$/).selectOption({ label: "전체 보기" });
    await calm();
    ok("전체 보기면 다시 깔때기", (await face.locator("[data-mark]").count()) === 0 && (await width(face)) < 40);
    // 줄 보기와 묶음 보기는 내용이 같아요 (D122)
    const cafe = page.locator("section[id^=shelf-]", { hasText: "모루 커피 리뉴얼" }).last();
    const bundle = page.locator("li[data-drawer-id]", { hasText: "모루 커피 리뉴얼" });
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
