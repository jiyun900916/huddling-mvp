// 🩹 꾸밈 경계 확인 (D294 · D295): 브라우저마다 노트 꾸밈(테이프 · 마스킹 · 스티커 · 리본)을 실제 해상도로 찍어요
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
    const decor = async (i, kind, shape, place = "가운데") => {
      await arts.nth(i).evaluate((a) => a.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 50, clientY: 50 })));
      await page.getByRole("menuitem", { name: /노트 꾸미기/ }).click();
      await page.getByRole("radiogroup", { name: "꾸밈 종류" }).getByRole("radio", { name: kind, exact: true }).click();
      if (shape) await page.getByRole("radiogroup", { name: "꾸밈 모양" }).getByRole("radio", { name: shape, exact: true }).click();
      await page.getByRole("radiogroup", { name: "꾸밈 위치" }).getByRole("radio", { name: new RegExp("^" + place) }).click();
      await page.getByRole("button", { name: "완료" }).click();
      await page.waitForTimeout(600);
    };
    await page.getByText("예시 만드는 중").waitFor({ state: "hidden", timeout: 60000 }).catch(() => {});
    const shots = [[0, "tape", null, null], [1, "stripe", "마스킹 테이프", "사선"], [2, "check", "마스킹 테이프", "체크"], [3, "sticker", "스티커", "별"], [1, "ribbon", "리본", "매듭"], [2, "corners", "테이프", null, "모서리"], [0, "free", "스티커", "하트", "직접 배치"]];
    for (const [i, label, kind, shape, place] of shots) {
      if (kind) await decor(i, kind, shape, place);
      const t = arts.nth(i).getByRole("button", { name: /떼기/ }).first();
      await t.scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
      const b = await t.boundingBox();
      await page.screenshot({ path: `${OUT}/tape-${n}-${label}.png`, clip: { x: b.x - 12, y: b.y - 10, width: b.width + 24, height: b.height + 20 } });
    }
    // 꾸미기 창 작은 미리 보기 칸도 찍어요 (작아도 안 깨져야 해요)
    await arts.nth(0).evaluate((a) => a.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: 50, clientY: 50 })));
    await page.getByRole("menuitem", { name: /노트 꾸미기/ }).click();
    await page.waitForTimeout(800);
    await page.getByRole("radiogroup", { name: "꾸밈 종류" }).screenshot({ path: `${OUT}/tiles-${n}.png` });
    await page.getByRole("button", { name: "완료" }).click();
    console.log("OK", n);
  } catch (e) { console.log("FAIL", n, e.message.slice(0, 200)); }
  await ctx.close();
}
