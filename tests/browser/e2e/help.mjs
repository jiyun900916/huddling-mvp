// 검사 공통: 처음 안내는 본 걸로 하고, 날짜를 멈추고, 주요 화면을 열어요
import { test as raw, expect } from "@playwright/test";
import { SEEN_GUIDES } from "../seen.mjs";
export { expect };

/** 날짜가 바뀌어도 같은 화면이 나오게 2026-12-15 10시에서 시작해요. 시계는 흘러가야 해요 — 멈추면 자료를 담은 시각이 모두 같아져 보드 순서가 매번 섞여요 */
const NOW = new Date("2026-12-15T10:00:00+09:00");
const OUTSIDE = /Failed to load resource|ERR_|CORS|favicon/; // 바깥 주소(글꼴 등)를 못 받은 것은 앱의 오류가 아니에요

export const test = raw.extend({
  page: async ({ page }, go) => {
    const errors = [];
    page.on("console", (m) => m.type() === "error" && !OUTSIDE.test(m.text()) && errors.push(m.text().slice(0, 300)));
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
    await page.addInitScript(SEEN_GUIDES);
    await page.clock.install({ time: NOW });
    await go(page);
    expect(errors, "화면에서 난 오류").toEqual([]);
  },
});

export async function settle(page) {
  await page.waitForLoadState("load");
  await page.evaluate(() => document.fonts.ready);
  const help = page.getByRole("button", { name: "도움말 닫기" });
  await help.waitFor({ timeout: 2500 }).then(() => help.click(), () => {}); // 처음 온 사람에게만 뜨는 도움말
  // 보이는 그림이 다 그려질 때까지
  await page.waitForFunction(() => [...document.images].every((i) => i.complete || i.loading === "lazy"), null, { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(600);
}
/** 예시 '모루 커피 리뉴얼'을 열고 주소를 돌려줘요 */
export async function openSample(page) {
  await page.goto("/?sample=moru");
  await page.waitForURL(/\/drawer\//, { timeout: 40_000 });
  await page.locator("[data-pick-id]").first().waitFor({ timeout: 40_000 });
  await settle(page);
  return new URL(page.url()).pathname;
}
/** ＋ 자료 추가 창을 열어요. 폰은 아래 가운데 [담기] */
export async function openAdd(page) {
  await page.getByRole("button", { name: /추가하기|자료 추가|^담기$/ }).filter({ visible: true }).first().click();
  const box = page.getByRole("dialog", { name: "자료 추가" });
  await box.waitFor();
  return box;
}
/** 창의 파일 칸(무엇이든 받는 칸)에 넣고 [담기] */
export const putFiles = (box, files) => box.locator("input[type=file]:not([accept])").setInputFiles(files);
export const saveAdd = (box) => box.getByRole("button", { name: "자료 담기" }).click();
export const SCREENS = {
  홈: async (page) => { await page.goto("/"); await settle(page); },
  프로젝트: async (page) => void (await openSample(page)),
  보드: async (page) => { await page.goto((await openSample(page)) + "?view=board"); await page.locator("[data-board-item]").first().waitFor(); await settle(page); },
  일정: async (page) => { await page.goto((await openSample(page)) + "?view=plan"); await settle(page); },
  소개: async (page) => { await page.goto("/about"); await settle(page); },
};
/** 새 프로젝트를 만들고 그 화면까지 가요 */
export async function makeProject(page, name) {
  await page.goto("/");
  await settle(page);
  await page.locator("main").getByRole("button", { name: /새 프로젝트/ }).first().click();
  const box = page.getByRole("dialog", { name: "새 프로젝트 만들기" });
  await box.getByLabel("프로젝트 이름").fill(name);
  await box.getByRole("button", { name: "만들기", exact: true }).click();
  await page.waitForURL(/\/drawer\//);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await settle(page);
}
