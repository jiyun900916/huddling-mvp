// 🧗 어려운 상황: 긴 이름 · 자료 많음 · 저장 실패 · 두 번 누르기 · 지우고 되돌리기 · 사진 실패 · 겹친 창 · 200% 확대
import path from "node:path";
import { expect, makeProject, openSample, settle, test } from "./help.mjs";

const PHOTO = path.join(import.meta.dirname, "../../../public/about/images/moru.webp");
const LONG = "가나다라마바사아자차카타파하를 모두 담은 긴 브랜드 리뉴얼 프로젝트 이름".slice(0, 40);
const noSideScroll = async (page) => expect(await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)), "옆으로 밀림").toBe(0);
const openAdd = async (page) => {
  await page.getByRole("button", { name: /추가하기|자료 추가/ }).filter({ visible: true }).first().click();
  return page.getByRole("dialog", { name: "자료 추가" });
};

test("자료가 하나도 없을 때: 다음에 할 일을 알려 줘요", async ({ page }) => {
  await makeProject(page, "빈 프로젝트");
  await expect(page.locator("[data-pick-id]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /추가하기|자료 추가/ }).filter({ visible: true }).first()).toBeVisible();
  await noSideScroll(page);
});

test("긴 프로젝트 이름과 긴 파일 이름이 화면을 밀지 않아요", async ({ page }) => {
  await makeProject(page, LONG);
  const box = await openAdd(page);
  await box.locator("#add-any").setInputFiles({ name: "final_FINAL_very_long_file_name_without_any_space_2026_12_26_v3_수정본의수정본.txt", mimeType: "text/plain", buffer: Buffer.from("메모") });
  await noSideScroll(page);
  await box.getByRole("button", { name: "프로젝트에 저장" }).click();
  await expect(page.locator("[data-pick-id]")).toHaveCount(1);
  await noSideScroll(page);
  await page.goto("/");
  await settle(page);
  await noSideScroll(page);
});

test("[만들기]를 빠르게 두 번 눌러도 하나만 생겨요", async ({ page }) => {
  await page.goto("/");
  await settle(page);
  await page.locator("main").getByRole("button", { name: /새 프로젝트/ }).first().click();
  const box = page.getByRole("dialog", { name: "새 프로젝트 만들기" });
  await box.getByLabel("프로젝트 이름").fill("두 번");
  await box.getByRole("button", { name: "만들기", exact: true }).dblclick();
  await page.waitForURL(/\/drawer\//);
  await settle(page);
  const n = await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const q = r.result.transaction("drawers").objectStore("drawers").getAll(); q.onsuccess = () => { ok(q.result.filter((d) => d.name === "두 번").length); r.result.close(); }; }; }));
  expect(n).toBe(1);
});

test("저장하지 못하면 알려 주고, 적은 이름은 남아 있어요", async ({ page }) => {
  await page.goto("/");
  await settle(page);
  await page.locator("main").getByRole("button", { name: /새 프로젝트/ }).first().click();
  const box = page.getByRole("dialog", { name: "새 프로젝트 만들기" });
  await box.getByLabel("프로젝트 이름").fill("저장 실패");
  await page.evaluate(() => { for (const k of ["put", "add"]) IDBObjectStore.prototype[k] = () => { throw new DOMException("full", "QuotaExceededError"); }; });
  await box.getByRole("button", { name: "만들기", exact: true }).click();
  await expect(box.getByRole("alert")).not.toBeEmpty();
  await expect(box.getByLabel("프로젝트 이름")).toHaveValue("저장 실패");
});

test("사진을 못 불러와도 배치와 버튼이 그대로예요", async ({ page }) => {
  await page.route("**/about/images/*.webp", (r) => r.abort());
  await page.goto("/");
  await settle(page);
  await noSideScroll(page);
  await expect(page.locator("#sample-cards").getByText("모루 커피 리뉴얼")).toBeVisible();
});

test("자료 60개를 담아도 배치가 유지되고 다시 찾아요", async ({ page }, info) => {
  test.skip(!/폰|노트북/.test(info.project.name), "좁은 화면과 넓은 화면만");
  await makeProject(page, "자료 많음");
  const box = await openAdd(page);
  await box.locator("#add-any").setInputFiles(Array.from({ length: 60 }, (_, i) => ({ name: `회의록 ${i + 1}.txt`, mimeType: "text/plain", buffer: Buffer.from(`회의 ${i + 1}`) })));
  await box.getByRole("button", { name: "프로젝트에 저장" }).click();
  await expect(page.getByText(/자료 60개|60/).first()).toBeVisible({ timeout: 60_000 });
  await noSideScroll(page);
  await page.goto("/");
  await settle(page);
  await page.locator("[data-bigbox] input").first().fill("회의록 57");
  await expect(page.locator("main").getByText(/회의록 57/).filter({ visible: true }).first()).toBeVisible();
});

test("창 위에 묻는 창이 떠도 Esc는 위의 창만 닫아요", async ({ page }) => {
  await makeProject(page, "겹친 창");
  const box = await openAdd(page);
  await box.locator("#add-any").setInputFiles({ name: "깨진 그림.png", mimeType: "image/png", buffer: Buffer.from("x") });
  await box.getByRole("button", { name: "프로젝트에 저장" }).click();
  await page.getByRole("alertdialog").waitFor();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toBeHidden();
  await expect(box).toBeVisible();
});

test("자료를 지우고 되돌려요", async ({ page }, info) => {
  test.skip(/폰|태블릿/.test(info.project.name), "올려야 보이는 메뉴라 마우스 화면에서만 (폰은 꾹 누르기 → test:regression)");
  await makeProject(page, "지우기");
  const box = await openAdd(page);
  await box.locator("#add-any").setInputFiles(PHOTO);
  await box.getByRole("button", { name: "프로젝트에 저장" }).click();
  const card = page.locator("[data-pick-id]");
  await expect(card).toHaveCount(1);
  await card.hover();
  await card.getByRole("button", { name: "자료 메뉴" }).click();
  await page.getByRole("menuitem", { name: /선택|삭제|휴지통/ }).first().click();
  const bar = page.locator("[data-toast]").getByRole("button", { name: "삭제" }).or(page.getByRole("button", { name: "삭제", exact: true })).first();
  await bar.click();
  const ask = page.getByRole("alertdialog");
  if (await ask.waitFor({ timeout: 2000 }).then(() => true, () => false)) await ask.getByRole("button", { name: /삭제|옮기기/ }).last().click();
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "되돌리기" }).click();
  await expect(card).toHaveCount(1);
});

test("200%로 확대해도 옆으로 밀리지 않아요", async ({ page }, info) => {
  test.skip(!/노트북/.test(info.project.name), "한 번이면 충분해요");
  await page.setViewportSize({ width: 640, height: 400 }); // 1280 × 800을 200%로 확대한 것과 같아요
  const at = await openSample(page);
  for (const url of [at, `${at}?view=plan`, `${at}?view=board`, "/", "/about"]) {
    await page.goto(url);
    await settle(page);
    await noSideScroll(page);
  }
});
