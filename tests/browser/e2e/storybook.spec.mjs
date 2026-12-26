// 📚 스토리마다: 오류 없이 그려지는지 + WCAG 2.2 AA (axe)
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
test("모든 부품이 그려지고 접근성 기준에 맞아요", async ({ page, request }) => {
  test.setTimeout(300_000);
  const { entries } = await (await request.get("/index.json")).json();
  const stories = Object.values(entries).filter((e) => e.type === "story");
  expect(stories.length).toBeGreaterThan(0);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  for (const s of stories) {
    await test.step(`${s.title} / ${s.name}`, async () => {
      errors.length = 0;
      await page.goto(`/iframe.html?id=${encodeURIComponent(s.id)}&viewMode=story`);
      await page.locator("#storybook-root > *").first().waitFor({ state: "attached" });
      await page.waitForTimeout(500);
      expect.soft(errors, `${s.name}: 오류`).toEqual([]);
      await expect.soft(page.locator(".sb-show-errordisplay"), `${s.name}: 그리지 못했어요`).toHaveCount(0);
      const { violations } = await new AxeBuilder({ page }).include("body").withTags(TAGS).analyze();
      const list = violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")} ${n.any[0]?.data?.contrastRatio ?? ""}`));
      console.log(`${list.length ? "✗" : "✓"} ${s.title} / ${s.name}${list.length ? "\n    " + list.join("\n    ") : ""}`);
      expect.soft(list, `${s.name}: 접근성`).toEqual([]);
    });
  }
});
