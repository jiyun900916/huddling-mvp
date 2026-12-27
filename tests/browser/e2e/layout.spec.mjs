// 📐 화면 크기: 폰 · 태블릿 · 노트북 · PC에서 옆으로 밀리거나, 버튼이 화면 밖으로 나가거나, 그림이 깨지지 않는지
import { SCREENS, expect, test } from "./help.mjs";

for (const [name, open] of Object.entries(SCREENS))
  test(`${name}: 깨지지 않아요`, async ({ page }) => {
    await open(page);
    const found = await page.evaluate(() => {
      const wide = document.documentElement.clientWidth;
      const shown = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 0;
      // 옆으로 넘기는 칸(overflow) 안에 있는 것은 밖에 있어도 괜찮아요
      const inScroller = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) return true; return false; };
      const name = (e) => `${e.tagName.toLowerCase()} "${(e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 30)}"`;
      return {
        옆으로_밀림: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
        화면_밖_버튼: [...document.querySelectorAll("button,a[href],input,select,textarea")].filter((e) => { const r = e.getBoundingClientRect(); return shown(e) && !inScroller(e) && !e.closest("[inert],[aria-hidden=true]") && (r.right > wide + 1 || (r.left < -1 && r.right > 1)); }).map(name),
        깨진_그림: [...document.images].filter((i) => i.complete && i.src && !i.naturalWidth).map((i) => i.src.slice(-60)),
      };
    });
    expect(found).toEqual({ 옆으로_밀림: 0, 화면_밖_버튼: [], 깨진_그림: [] });
  });

test("320px(가장 좁은 폰 · 400% 확대)에서도 옆으로 밀리지 않아요", async ({ page }, info) => {
  test.skip(info.project.name !== "폰", "좁은 폭은 한 번만 봐요");
  await page.setViewportSize({ width: 320, height: 720 });
  for (const [name, open] of Object.entries(SCREENS)) {
    await open(page);
    expect(await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)), name).toBe(0);
  }
});
