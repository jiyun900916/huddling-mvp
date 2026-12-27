// ♿ 접근성: axe-core로 WCAG 2.2 AA(2.0 · 2.1 포함)를 화면 크기마다 검사해요
// - 이미 알고 있는 문제는 a11y-known.json에 개수로 적어 두고, 새로 생기거나 늘어나면 실패해요. 줄이면 그만큼 고쳐 적어요
//   다시 적기: UPDATE_A11Y=1 npm run test:a11y  (문제를 숨기는 게 아니라, 고칠 목록으로 써요)
import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { SCREENS, expect, openSample, settle, test } from "./help.mjs";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const FILE = path.join(import.meta.dirname, "a11y-known.json");
const known = () => (fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {});
const show = (v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")}${n.any[0]?.data?.contrastRatio ? ` (${n.any[0].data.fgColor} / ${n.any[0].data.bgColor} = ${n.any[0].data.contrastRatio}:1)` : ""}`).join("\n");

const VIEWS = {
  ...SCREENS,
  "새 프로젝트 창": async (page) => {
    await SCREENS.홈(page);
    await page.locator("main").getByRole("button", { name: /새 프로젝트/ }).first().click();
    await page.getByRole("dialog", { name: "새 프로젝트 만들기" }).waitFor();
  },
  "자료 추가 창": async (page) => {
    await openSample(page);
    await page.getByRole("button", { name: /추가하기|자료 추가/ }).filter({ visible: true }).first().click();
    await page.getByRole("dialog", { name: "자료 추가" }).waitFor();
  },
  "찾기 결과": async (page) => {
    await openSample(page);
    await page.goto("/");
    await settle(page);
    await page.locator("[data-bigbox] input").first().fill("로고");
    await page.waitForTimeout(1200);
  },
};
for (const [name, open] of Object.entries(VIEWS))
  test(`${name}: WCAG 2.2 AA`, async ({ page }, info) => {
    await open(page);
    const { violations, incomplete } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    const now = Object.fromEntries(violations.map((v) => [v.id, v.nodes.length]));
    const key = `${info.project.name} / ${name}`;
    await info.attach("axe.json", { body: JSON.stringify({ violations, incomplete }, null, 1), contentType: "application/json" });
    // 자동으로 판단하지 못한 것 (그림 위 글자 등)은 사람이 봐야 해요
    const maybe = incomplete.map((v) => `${v.id} ${v.nodes.length}곳`).join(", ");
    if (maybe) console.log(`? ${key} — 사람이 볼 것: ${maybe}`);
    if (maybe) info.annotations.push({ type: "사람이 볼 것", description: maybe });
    if (violations.length) console.log(`· ${key}\n${violations.map(show).join("\n")}`);
    if (process.env.UPDATE_A11Y) {
      const all = known();
      delete all[key];
      if (violations.length) all[key] = now;
      fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(Object.entries(all).sort()), null, 2) + "\n");
      return;
    }
    const was = known()[key] ?? {};
    const more = violations.filter((v) => v.nodes.length > (was[v.id] ?? 0));
    expect(more.map(show).join("\n"), "새로 생긴 접근성 문제").toBe("");
  });

test("색 대비 · 대체 텍스트 · 입력칸 이름표 규칙이 정말 켜져 있어요", async ({ page }, info) => {
  test.skip(info.project.name !== "노트북", "한 번이면 충분해요");
  // 일부러 틀린 화면을 만들어, 검사가 세 가지를 잡아내는지 봐요
  await page.setContent('<html lang="ko"><title>견본</title><main><h1>견본</h1><p style="color:#aaa;background:#fff">흐린 글자</p><img src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA="><input></main></html>');
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(violations.map((v) => v.id)).toEqual(expect.arrayContaining(["color-contrast", "image-alt", "label"]));
});
