// 🚶 사용자 흐름: 폰 · 태블릿 · 노트북 · PC에서 같은 일을 끝까지 해 봐요
// 자세한 기능 검사(보드 · 스티커 · 백업 등 90여 가지)는 원래 있던 run.mjs가 해요 → npm run test:regression
import path from "node:path";
import { expect, makeProject, openSample, settle, test } from "./help.mjs";

const PHOTO = path.join(import.meta.dirname, "../../../public/about/images/moru.webp"); // 저장소에 있는 그림
const find = async (page, word) => {
  await page.goto("/");
  await settle(page);
  await page.locator("[data-bigbox] input").first().fill(word);
};

test("새 프로젝트를 만들고, 새로고침해도 남아 있어요", async ({ page }) => {
  await makeProject(page, "가을 전시 포스터");
  await page.reload();
  await expect(page.getByRole("heading", { name: "가을 전시 포스터" })).toBeVisible();
  await page.goto("/");
  await expect(page.locator("main").getByText("가을 전시 포스터").filter({ visible: true }).first()).toBeVisible();
});

test("이미지를 담고 초성으로 다시 찾아요", async ({ page }) => {
  await makeProject(page, "가을 전시 포스터");
  await page.getByRole("button", { name: /추가하기|자료 추가/ }).filter({ visible: true }).first().click();
  const box = page.getByRole("dialog", { name: "자료 추가" });
  await box.locator("#add-any").setInputFiles(PHOTO);
  await box.getByRole("button", { name: "프로젝트에 저장" }).click();
  await expect(page.locator("[data-pick-id]")).toHaveCount(1);
  await find(page, "ㄱㅇ");
  await expect(page.getByText(/‘ㄱㅇ’/).first()).toBeVisible();
  await expect(page.locator("main").getByText("가을 전시 포스터").filter({ visible: true }).first()).toBeVisible();
});

test("깨진 이미지는 담지 않고 이유를 알려 줘요", async ({ page }) => {
  await makeProject(page, "가을 전시 포스터");
  await page.getByRole("button", { name: /추가하기|자료 추가/ }).filter({ visible: true }).first().click();
  const box = page.getByRole("dialog", { name: "자료 추가" });
  await box.locator("#add-any").setInputFiles({ name: "깨진 그림.png", mimeType: "image/png", buffer: Buffer.from("not an image") });
  await box.getByRole("button", { name: "프로젝트에 저장" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("깨진 그림.png");
});

test("찾는 말이 없으면 없다고 알려 줘요", async ({ page }) => {
  await openSample(page);
  await find(page, "없는말없는말");
  await expect(page.locator("main")).toContainText(/없어요|0개/);
});

test("진행 상태를 바꾸면 새로고침해도 그대로예요", async ({ page }) => {
  await openSample(page);
  await page.getByRole("button", { name: /^진행 상태:/ }).first().click();
  await page.getByRole("menuitemradio", { name: "보류", exact: true }).click();
  await expect(page.getByRole("button", { name: "진행 상태: 보류" }).first()).toBeVisible();
  await page.waitForTimeout(800); // 저장
  await page.reload();
  await expect(page.getByRole("button", { name: "진행 상태: 보류" }).first()).toBeVisible();
});

test("자료 · 보드 · 일정을 오가도 자료가 그대로예요", async ({ page }) => {
  await openSample(page);
  const n = await page.locator("[data-pick-id]").count();
  await page.getByRole("tab", { name: /보드/ }).click();
  await page.locator("[data-board-item]").first().waitFor();
  await page.getByRole("tab", { name: /일정/ }).click();
  await expect(page.getByText(/2026년 12월/).first()).toBeVisible();
  await page.getByRole("tab", { name: /자료$/ }).click();
  await expect(page.locator("[data-pick-id]")).toHaveCount(n);
});

test("키보드만으로 새 프로젝트를 만들고, Esc로 창을 닫아요", async ({ page }, info) => {
  test.skip(/폰|태블릿/.test(info.project.name), "키보드가 있는 화면에서만");
  await page.goto("/");
  await settle(page);
  const make = page.locator("main").getByRole("button", { name: /새 프로젝트/ }).first();
  const box = page.getByRole("dialog", { name: "새 프로젝트 만들기" });
  await make.focus();
  await page.keyboard.press("Enter");
  await box.waitFor();
  await page.keyboard.press("Escape");
  await expect(box).toBeHidden();
  await make.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.type("Keyboard");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/drawer\//);
});
