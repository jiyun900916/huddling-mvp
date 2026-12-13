// 🎞️ 무채색 필름통 · ＋ 문서 추가하기 (D113 · D114)
import { openKeep } from "./lib.mjs";
const site = process.env.SITE || "http://localhost:3000";
for (const n of (process.argv[2] || "chrome").split(",")) {
  const { ctx, page, errs } = await openKeep(n, site);
  const ok = (name, v, x = "") => console.log(v ? "OK  " : "FAIL", name, x);
  try {
    await page.getByRole("button", { name: "카페 브랜딩" }).first().click();
    await page.waitForURL(/drawer/, { timeout: 60000 });
    await page.waitForTimeout(3000);
    await page.goto(site);
    await page.waitForTimeout(2500);
    const help = page.getByRole("button", { name: "도움말 닫기" });
    if (await help.isVisible()) await help.click();
    const sec = page.locator("section[id^=shelf-]").nth(1);
    for (const s of await sec.locator("select").all()) if ((await s.innerHTML()).includes("문서")) await s.selectOption("doc");
    await page.waitForTimeout(800);
    await sec.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `shelf-${n}.png` });
    ok("없어요 안내", await sec.getByText(/문서가 없어요/).isVisible());
    ok("회색 필름통", (await sec.locator('[style*="grayscale"]').count()) === 1);
    ok("문서 추가하기 버튼", await sec.getByRole("button", { name: "＋ 문서 추가하기" }).isVisible());
    await sec.getByLabel("문서 파일 고르기").setInputFiles({ name: "견적서.txt", mimeType: "text/plain", buffer: Buffer.from("안녕하세요 견적서입니다") });
    await page.waitForTimeout(2500);
    ok("담으면 바로 보임", (await sec.innerText()).includes("문서 1") && (await sec.locator('[style*="grayscale"]').count()) === 0);
  } catch (e) {
    ok("필름통 검사", false, String(e).split("\n")[0]);
    await page.screenshot({ path: `shelf-fail-${n}.png` });
  }
  if (errs.some((e) => e.startsWith("PAGEERROR"))) console.log(errs.join("\n"));
  await ctx.close();
}
