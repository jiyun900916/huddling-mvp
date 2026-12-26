// 📖 디자인 시스템 검사 (D332): 가이드 페이지를 실제로 눌러 보고 · 창의 초점 · 너비 9가지에서 옆으로 밀리지 않는지
// 쓰는 법: 앱을 켠 채로  node tests/browser/design.mjs   (다른 주소: SITE=http://... node ...)
import { open, URL0 } from "./lib.mjs";

let ok = 0;
const bad = [];
const step = async (name, run) => {
  try {
    await run();
    ok++;
    console.log(`  ✅ ${name}`);
  } catch (e) {
    bad.push(name);
    console.log(`  ❌ ${name} — ${String(e.message).split("\n")[0]}`);
  }
};
const must = (yes, why) => {
  if (!yes) throw new Error(why);
};
const { b, ctx, page, errs } = await open("chrome");
await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(URL0).origin }).catch(() => {});
const btn = (name) => page.getByRole("button", { name, exact: true });
const focusName = () => page.evaluate(() => document.activeElement?.textContent?.trim() || document.activeElement?.getAttribute("aria-label") || document.activeElement?.tagName);

await page.goto(URL0 + "/design", { waitUntil: "load" });
await page.waitForTimeout(1500);

await step("색 견본을 누르면 HEX를 복사해요", async () => {
  await page.getByRole("button", { name: /^brand-500/ }).click();
  const got = await page.evaluate(() => navigator.clipboard.readText());
  must(got === "#C4B5FD", `복사한 값 ${got}`);
});
await step("대비 재 보기: 장식용 옅은 글자는 모자라고, 본문 색은 돼요", async () => {
  const say = page.locator("#color [role=status]");
  await page.getByLabel("글자색").selectOption("text-color-faint");
  must(/본문 4\.5 모자람/.test(await say.innerText()), await say.innerText());
  await page.getByLabel("글자색").selectOption("text-color-secondary");
  must(/본문 4\.5 통과/.test(await say.innerText()), await say.innerText());
});
await step("화면에 칠해진 색 짝이 모두 기준을 넘어요", async () => {
  const rows = await page.locator("#color tbody tr").allInnerTexts();
  must(rows.length > 30 && rows.every((r) => /통과/.test(r)), rows.find((r) => !/통과/.test(r)) ?? `${rows.length}줄`);
});
await step("상태 배지 8가지에 이름과 아이콘이 있어요", async () => {
  const all = await page.locator("[data-sample=badges] li").evaluateAll((els) => els.map((e) => [e.textContent, !!e.querySelector("svg"), getComputedStyle(e.firstElementChild).opacity]));
  must(all.length === 8 && all.every(([t, svg, o]) => t && svg && o === "1"), JSON.stringify(all));
});
await step("견본 글을 바꾸면 모든 글자 스타일에 보여요", async () => {
  await page.getByLabel("견본 글").fill("가나다 ABC 123");
  must((await page.getByText("가나다 ABC 123").count()) === 9, "아홉 줄이 아니에요");
});
await step("버튼: 비활성이면 눌리지 않아요", async () => {
  const add = page.locator("#button").getByRole("button", { name: "추가하기" });
  await add.click();
  await page.getByText(/1번 눌렀어요/).waitFor();
  await page.getByRole("switch", { name: "비활성" }).click();
  must(await add.isDisabled(), "비활성이 아니에요");
});
await step("버튼: 만드는 동안 두 번 눌리지 않아요", async () => {
  await btn("프로젝트 만들기").click();
  must(await btn("만드는 중…").isDisabled(), "또 눌려요");
  await btn("프로젝트 만들기").waitFor({ timeout: 4000 });
});
await step("입력칸: 겹치는 이름은 오류, 고치면 사라져요", async () => {
  const name = page.locator("#g-name");
  must((await name.getAttribute("aria-invalid")) === "true", "오류 표시가 없어요");
  await name.fill("가을 전시 포스터");
  must((await name.getAttribute("aria-invalid")) === null, "오류가 남아 있어요");
});
await step("아이콘 찾기 · 없을 때 되돌리기", async () => {
  await page.locator("#g-icon").fill("chevron");
  await page.getByText("4개", { exact: true }).waitFor();
  await page.locator("#g-icon").fill("zzz");
  await btn("모든 아이콘 보기").click();
  await page.getByText("96개", { exact: true }).waitFor();
});
await step("창: 초점이 안에 머물고, Esc로 닫으면 연 버튼으로 돌아와요", async () => {
  await btn("창 열기").focus();
  await page.keyboard.press("Enter");
  const box = page.getByRole("dialog", { name: "견본 만들기" });
  await box.waitFor();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    must(await box.evaluate((el) => el.contains(document.activeElement)), `Tab ${i + 1}번에 창 밖으로 나갔어요`);
  }
  await page.keyboard.press("Escape");
  await box.waitFor({ state: "hidden" });
  must((await focusName()) === "창 열기", `초점: ${await focusName()}`);
});
await step("묻는 창: 취소하면 연 버튼으로 돌아와요", async () => {
  await btn("견본 자료 지우기 (3)").focus();
  await page.keyboard.press("Enter");
  await page.getByRole("alertdialog").waitFor();
  await page.keyboard.press("Escape");
  must((await focusName()) === "견본 자료 지우기 (3)", `초점: ${await focusName()}`);
});
await step("지우고 되돌리기", async () => {
  await btn("견본 자료 지우기 (3)").click();
  await btn("휴지통으로 옮기기").click();
  await btn("견본 자료 지우기 (2)").waitFor();
  await btn("되돌리기").click();
  await btn("견본 자료 지우기 (3)").waitFor();
});
await step("아래 시트: Esc로 닫으면 연 버튼으로 돌아와요", async () => {
  await btn("아래 시트 열기").focus();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog", { name: "보드 설정" }).waitFor();
  await page.keyboard.press("Escape");
  must((await focusName()) === "아래 시트 열기", `초점: ${await focusName()}`);
});
await step("상태 메뉴로 상태를 바꿔요", async () => {
  const trigger = page.locator("#pick").getByRole("button", { name: /^진행 상태/ });
  await trigger.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800); // 화면이 움직이면 메뉴가 닫혀요
  await trigger.click();
  await page.getByRole("menuitemradio", { name: "완료", exact: true }).click();
  await page.locator("#pick").getByRole("button", { name: /완료/ }).waitFor();
});
await step("홈 [새 프로젝트] 창도 닫으면 연 버튼으로 돌아와요", async () => {
  await page.goto(URL0 + "/", { waitUntil: "load" });
  await page.waitForTimeout(3000);
  const x = btn("도움말 닫기").or(btn("닫기")).first();
  if (await x.isVisible()) await x.click();
  const make = page.locator("main").getByRole("button", { name: /새 프로젝트/ }).first();
  await make.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog", { name: "새 프로젝트 만들기" }).waitFor();
  await page.keyboard.press("Escape");
  must(await make.evaluate((el) => el === document.activeElement), `초점: ${await focusName()}`);
});
let drawer = "";
await step("예시 프로젝트 열기", async () => {
  await page.goto(URL0 + "/?sample=moru");
  await page.waitForURL(/drawer\//, { timeout: 20000 });
  drawer = new URL(page.url()).pathname;
  await page.waitForTimeout(3000);
});
for (const w of [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920])
  await step(`${w}px: 옆으로 밀리지 않아요`, async () => {
    await page.setViewportSize({ width: w, height: 800 });
    const over = [];
    for (const at of ["/", "/design", "/about", drawer, `${drawer}?view=plan`, `${drawer}?view=board`]) {
      await page.goto(URL0 + at, { waitUntil: "load" });
      await page.waitForTimeout(900);
      const n = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (n > 0) over.push(`${at.replace(/drawer\/[^?]+/, "drawer")} +${n}px`);
    }
    must(!over.length, over.join(", "));
  });
await step("200% 확대: 가이드가 옆으로 밀리지 않아요", async () => {
  await page.setViewportSize({ width: 640, height: 400 });
  await page.goto(URL0 + "/design", { waitUntil: "load" });
  await page.waitForTimeout(800);
  const n = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  must(n <= 0, `+${n}px`);
});
const mine = errs.filter((e) => !/Failed to load resource|ERR_|CORS|favicon/.test(e));
await step("콘솔 오류가 없어요", async () => must(!mine.length, mine[0]));
await b.close();
console.log(`\n${bad.length ? "❌" : "✅"} 디자인 시스템: ${ok}개 통과${bad.length ? ` · ${bad.length}개 안 됨` : ""}`);
process.exit(bad.length ? 1 : 0);
