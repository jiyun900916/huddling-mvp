// 🗂️ 대문 '후' 카드 (D406 · D408): 커서가 누르고 커지기 · 마우스가 들어오면 멈춤 · 이름으로 바로 바꾸기. node tests/browser/landing-after.mjs chrome|iphone [사진 폴더]
import { ENV, SEEN_GUIDES, URL0 } from "./lib.mjs";
const env = process.argv[2] || "chrome", P = process.argv[3], b = await ENV[env][0](); let bad = 0;
const ok = (t, v, x = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", env, t, x); };
const KIND = ["최종본", "시안", "레퍼런스", "문서"];
const PC = { viewport: { width: 1280, height: 800 } }, PH = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const mk = async (o) => {
  const p = await b.newPage(o), errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && !/_vercel/.test(m.location().url) && errs.push(m.text().slice(0, 160)));
  await p.addInitScript(SEEN_GUIDES); await p.goto(URL0); await p.waitForTimeout(2500);
  const c = p.getByRole("group", { name: "모루 커피 리뉴얼 프로젝트" }), g = (k) => c.locator(`[role=group][aria-label^="${k}"]`), part = (k) => c.locator("[data-part]").nth(KIND.indexOf(k));
  const go = () => c.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
  const tab = (k) => c.getByRole("group", { name: "종류", exact: true }).getByRole("button", { name: new RegExp(`^${k}`) });
  const at = async (x = 0.5, y = 0.6) => { const r = await c.boundingBox(); return [r.x + r.width * x, r.y + r.height * y]; };
  const shot = (n) => P && c.screenshot({ path: `${P}/af-${env}-${n}.png` });
  return { p, c, g, go, tab, at, shot, errs, part, hand: c.locator("svg.size-8") };
};
const gone = (l, ms) => l.waitFor({ state: "detached", timeout: ms }).then(() => true, () => false), come = (l, ms = 9000) => l.waitFor({ state: "attached", timeout: ms }).then(() => true, () => false);
const work = [
  async () => { // 저절로: 네 종류가 차례로, 커서가 먼저
    const { p, c, go, errs } = await mk(PC); await c.evaluate((e) => { window.LOG = []; const f = () => { const g = e.querySelector("[role=group]"), v = g ? g.getAttribute("aria-label") : e.querySelector("svg.size-8") ? "커서" : ""; if (v && LOG.at(-1) !== v) LOG.push(v); requestAnimationFrame(f); }; f(); });
    await p.mouse.move(640, 400); await go(); await p.waitForTimeout(19000); const l = await p.evaluate(() => LOG.join("→"));
    ok("마우스가 가만히 있으면 커서 → 펼침이 네 번", l.endsWith("최종본 3개→커서→시안 13개→커서→레퍼런스 6개→커서→문서 5개"), l); ok("오류 없음 (저절로)", !errs.length, errs[0]);
  },
  async () => { // 마우스: 저절로 열린 것도 멈춤 · 나가면 이어서
    const { p, g, go, at, tab, shot, hand, errs } = await mk(PC); await go(); await come(g("시안"), 12000); await p.waitForTimeout(700); const [x, y] = await at(); await p.mouse.move(x, y); await p.mouse.move(x + 9, y + 9);
    ok("마우스를 올리면 저절로 열린 것도 안 닫힘 (6초)", !(await gone(g("시안"), 6000))); await shot("멈춤");
    await tab("문서").click(); await p.waitForTimeout(900); ok("이름을 눌러 바로 문서로", (await g("문서").count()) === 1); await shot("바로바꿈");
    await tab("최종본").click(); await p.waitForTimeout(900); ok("최종본으로", (await g("최종본").locator("li").count()) === 3);
    await p.getByRole("button", { name: "돌아가기" }).click(); await p.waitForTimeout(700); ok("돌아가기", !(await g("최종본").count())); ok("마우스가 안에 있으면 커서가 안 나옴 (3초)", !(await come(hand, 3000))); await shot("처음");
    await p.mouse.move(2, 2); ok("나가면 다시 이어서 보여 줌", await come(hand, 3000)); ok("오류 없음 (마우스)", !errs.length, errs[0]);
  },
  async () => { // 눌러서 열고 나가면 돌아옴 · 줄어드는 중에 다시 누르기
    const { p, c, g, go, at, tab, part, errs } = await mk(PC); await go(); await part("레퍼런스").click(); await p.waitForTimeout(900); ok("눌러서 펼침", (await g("레퍼런스").locator("li").count()) === 6); await tab("레퍼런스").click(); ok("같은 이름은 그대로", (await g("레퍼런스").count()) === 1);
    await p.getByRole("button", { name: "돌아가기" }).click(); await p.waitForTimeout(150); await part("시안").click(); await p.waitForTimeout(1700); // 13장이 다 나오는 데 1.3초
    ok("줄어드는 중에 다른 칸을 눌러도 다 보임", await c.evaluate((e) => e.querySelectorAll("[role=group] li").length === 13 && [...e.querySelectorAll("[role=group] li")].every((x) => getComputedStyle(x).opacity === "1" && getComputedStyle(x).transform === "none")));
    await p.mouse.move(2, 2); ok("나가면 돌아옴", await gone(g("시안"), 3000)); ok("오류 없음 (누르기)", !errs.length, errs[0]);
  },
  async () => { // 키보드
    const { p, g, go, tab, part, errs } = await mk(PC); await go(); await part("최종본").focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(900); ok("키보드: 초점이 돌아가기로", await p.evaluate(() => document.activeElement.textContent.includes("돌아가기")));
    await tab("문서").focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(900); ok("키보드로 이름을 눌러도 초점이 남음", await p.evaluate(() => /^문서/.test(document.activeElement.textContent)) && (await g("문서").count()) === 1);
    ok("키보드: 6초 유지", !(await gone(g("문서"), 6000))); await p.keyboard.press("Escape"); ok("Esc로 닫힘", await gone(g("문서"), 1500)); await p.waitForTimeout(200); ok("초점이 카드 안에", await p.evaluate(() => !!document.activeElement.closest("[aria-label='모루 커피 리뉴얼 프로젝트']"))); ok("오류 없음 (키보드)", !errs.length, errs[0]);
  },
  async () => { // 폰
    const { p, c, g, go, at, tab, shot, errs } = await mk(PH); await go(); await come(g("최종본"), 9000); await p.waitForTimeout(700); await p.touchscreen.tap(...(await at(0.5, 0.7))); ok("폰: 한 번 누르면 안 닫힘 (6초)", !(await gone(g("최종본"), 6000))); await shot("폰-멈춤");
    await tab("레퍼런스").tap(); await p.waitForTimeout(900); ok("폰: 이름으로 바로 바꿈", (await g("레퍼런스").locator("li").count()) === 6); await shot("폰-바로바꿈"); await tab("문서").tap(); await p.waitForTimeout(900); await shot("폰-문서");
    ok("폰: 옆으로 안 밀림", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.getByRole("button", { name: "돌아가기" }).tap(); ok("폰: 돌아가기", await gone(g("문서"), 1500)); ok("폰: 누른 뒤엔 저절로 안 넘어감 (3초)", !(await come(g("시안"), 3000))); ok("오류 없음 (폰)", !errs.length, errs[0]);
  },
  async () => { // 320
    const { p, c, g, go, tab, shot, part } = await mk({ ...PH, viewport: { width: 320, height: 640 } }); await go(); await part("레퍼런스").tap(); await p.waitForTimeout(1000); await shot("320");
    ok("320: 이름이 안 겹침", await c.evaluate((e) => { const s = [...e.querySelectorAll("[aria-label='종류'] button > span")].map((x) => x.getBoundingClientRect()); return s.every((r, i) => !i || s[i - 1].right <= r.left || s[i - 1].bottom <= r.top); })); ok("320: 안 넘침", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await tab("시안").tap(); await p.waitForTimeout(800); ok("320: 바꿈", (await g("시안").locator("li").count()) === 13);
  },
];
for (const r of await Promise.allSettled(work.map((f) => f()))) if (r.reason) ok("검사가 멈춤", false, String(r.reason).slice(0, 300));
await b.close(); process.exit(bad ? 1 : 0);
