// 🩹 테이프 경계 확인 (D294): 브라우저마다 노트 테이프 끝을 크게 찍어요
//   SITE=http://localhost:3001 node tests/browser/_tapeedge.mjs [chrome,safari,iphone,android]
import { openKeep, openMoru } from "./lib.mjs";
const SITE = process.env.SITE || "http://localhost:3000";
const OUT = process.env.OUT || ".";
const names = process.argv[2] ? process.argv[2].split(",") : ["chrome", "safari", "iphone", "android"];
for (const n of names) {
  const { ctx, page } = await openKeep(n, SITE);
  await page.mouse.move(2, 2);
  try {
    await openMoru(page);
    await page.waitForTimeout(2500);
    await page.locator('[aria-label="자료 종류로 보기"] button', { hasText: "시안" }).click();
    await page.waitForTimeout(1500);
    const arts = page.locator("article[data-note-id]");
    // 첫 노트: 마스킹 · 하늘, 둘째: 가운데 (기본)
    // 둘째 노트 = 마스킹 · 사선, 셋째 노트 = 마스킹 · 체크 (노트 꾸미기 창)
    const decor = async (i, pattern) => {
      await arts.nth(i).evaluate((a) => a.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 50, clientY: 50 })));
      await page.getByRole("menuitem", { name: /노트 꾸미기/ }).click();
      await page.getByRole("radio", { name: pattern ? "마스킹" : "양쪽 모서리" }).click();
      if (pattern) await page.getByRole("radiogroup", { name: "마스킹 무늬" }).getByRole("radio", { name: pattern }).click();
      await page.getByRole("button", { name: "완료" }).click();
      await page.waitForTimeout(600);
    };
    await page.getByText("예시 만드는 중").waitFor({ state: "hidden", timeout: 60000 }).catch(() => {});
    for (const [i, label] of [[0, "center"], [1, "stripe"], [2, "check"], [3, "corners"]]) {
      if (label === "corners") await decor(i, null); else if (label !== "center") await decor(i, label === "stripe" ? "사선" : "체크");
      const t = arts.nth(i).getByRole("button", { name: "테이프 떼기" }).first();
      const all = arts.nth(i).getByRole("button", { name: "테이프 떼기" });
      await t.scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
      const b = await t.boundingBox();
      await page.screenshot({ path: `${OUT}/tape-${n}-${label}.png`, clip: { x: b.x - 12, y: b.y - 10, width: b.width + 24, height: b.height + 20 } });
    }
    console.log("OK", n);
  } catch (e) { console.log("FAIL", n, e.message.slice(0, 200)); }
  await ctx.close();
}
