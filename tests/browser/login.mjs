// 🔑 가입 · 로그인 · 비밀번호 찾기 화면의 모양 (D350). 개발 서버에서만, 미리 보기(?look)라 아무것도 보내지 않아요. 실제 로그인은 auth.mjs
// 쓰기: SITE=http://localhost:3001 node tests/browser/login.mjs chrome | iphone | android | safari
import { open, URL0 } from "./lib.mjs";
const who = process.argv[2] || "chrome";
const { b, page, errs } = await open(who);
let bad = 0;
const ok = (n, v, more = "") => { if (!v) bad++; console.log(`${v ? "✅" : "❌"} ${n} ${v ? "" : more}`); };
const h1 = (t) => page.getByRole("heading", { level: 1, name: t }).waitFor({ timeout: 6000 }).then(() => true, () => false);
// 화면이 누를 준비가 될 때까지 (준비 전에 누르면 아무 일도 없어요)
const openLogin = async (q = "") => { await page.goto(URL0 + "/login" + (q ? q + "&look" : "?look")); await page.waitForFunction(() => { const e = document.querySelector("main button"); return e && Object.keys(e).some((k) => k.startsWith("__reactProps")); }); };
const btn = (n) => page.getByRole("button", { name: n, exact: true });
const shot = async (n) => { await page.waitForTimeout(700); await page.screenshot({ path: `login-${who}-${n}.png` }); };
const seen = (t) => page.getByText(t).first().waitFor({ timeout: 6000 }).then(() => true, () => false);
const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
const email = () => page.getByLabel("이메일", { exact: true });
const pw = (n = "비밀번호") => page.getByLabel(n, { exact: true });

await openLogin(); await page.waitForTimeout(1500);
ok("처음 화면 · 도움말 창이 가리지 않음", (await h1("회원가입")) && !(await page.getByRole("dialog").count()));
ok("담은 게 없으면 옮길 자료 안내도 없음", !(await page.getByText("지금 담아 둔").filter({ visible: true }).filter({ hasText: "계정으로" }).count()));
await shot("1");
// 이메일 가입
await btn("이메일로 계속하기").click(); ok("이메일 가입", await h1("이메일로 가입하기"));
await btn("가입하기").click();
ok("빈칸으로 누르면 까닭 셋 + 첫 칸으로", (await page.getByText("이메일을 적어 주세요.").isVisible()) && (await page.getByText("비밀번호를 적어 주세요.").isVisible()) && (await page.getByText("필수 항목에 모두").isVisible()) && (await email().evaluate((e) => e === document.activeElement)));
await shot("2");
await email().fill("minji@gmial.com"); await pw().fill("moru2026coffee");
await page.getByRole("button", { name: "비밀번호 보기" }).click(); ok("비밀번호 보기", (await pw().getAttribute("type")) === "text");
await page.getByLabel("모두 동의해요").check(); ok("모두 동의 → 넷 다", (await page.getByRole("checkbox", { checked: true }).count()) === 5);
await page.getByLabel(/새 기능 소식/).uncheck(); ok("선택을 끄면 모두 동의도 꺼짐", !(await page.getByLabel("모두 동의해요").isChecked()));
await page.getByRole("button", { name: "이용약관 보기" }).click(); ok("약관 펼치기", await page.getByText("원래의 권리자에게 있으며").isVisible());
await btn("가입하기").click(); ok("오타가 있으면 먼저 물어봄", (await h1("이메일로 가입하기")) && (await btn("네, 고칠게요").evaluate((e) => e === document.activeElement)));
await shot("3");
await btn("네, 고칠게요").click(); ok("오타 고침", (await email().inputValue()) === "minji@gmail.com");
await btn("가입하기").click(); ok("메일 확인", (await h1("메일을 확인해 주세요")) && (await page.getByText("minji@gmail.com").isVisible()));
ok("주소에 이메일 · 비밀번호가 없음", !/minji|moru/.test(page.url()));
await btn("메일 다시 보내기").click(); ok("다시 보내기 알림", await page.getByText("메일을 다시 보냈어요.").isVisible()); await shot("4");
await btn("이메일 주소 고치기").click(); ok("돌아가도 이메일은 남고 비밀번호는 비움", (await email().inputValue()) === "minji@gmail.com" && (await pw().inputValue()) === "");
// Google 가입 → 로그인 표시
await openLogin(); await btn("Google로 계속하기").click(); ok("Google 동의", await h1("동의하면 가입돼요"));
await btn("동의하고 가입하기").click(); ok("동의 없이는 못 감", await page.getByText("필수 항목에 모두").isVisible());
for (const n of [/만 14세/, /필수이용약관|필수 ?이용약관/, /개인정보 수집/]) await page.getByRole("checkbox", { name: n }).check();
await shot("5"); await btn("동의하고 가입하기").click(); ok("가입 끝 안내", await h1("가입이 끝났어요")); await shot("joined"); await btn("시작하기").click(); ok("담은 게 없으면 옮기기를 건너뜀", await h1("미리 보기는 여기까지예요"));
await openLogin("?step=login"); ok("지난번에 쓴 방법 = Google", await page.getByRole("button", { name: /Google로 로그인.*지난번에 쓴 방법/ }).waitFor({ timeout: 5000 }).then(() => true, () => false)); await shot("6");
// 비밀번호 찾기
await btn("이메일로 로그인").click(); await email().fill("a@b.com"); await btn("비밀번호를 잊었어요").click();
ok("적은 주소를 이어받음", (await h1("비밀번호 찾기")) && (await email().inputValue()) === "a@b.com", page.url() + " " + (await email().inputValue())); await shot("7");
await btn("메일 받기").click(); ok("보낸 뒤: 가입 여부를 말하지 않음", (await seen("이 주소로 가입했다면 곧 메일이 도착해요."))); await shot("8");
await page.goBack(); ok("뒤로 가기", await h1("비밀번호 찾기"));
const scene = page.getByLabel("장면");
await scene.selectOption("wrong"); ok("틀렸을 때", await page.getByText("이메일이나 비밀번호가 맞지 않아요").waitFor({ timeout: 4000 }).then(() => true, () => false));
await scene.selectOption("reset"); await h1("새 비밀번호 정하기"); await pw("새 비밀번호").fill("short1"); await btn("비밀번호 바꾸기").click(); ok("짧은 비밀번호", await seen("10자 이상, 영문과 숫자를 함께 써 주세요."));
await pw("새 비밀번호").fill("moru2027coffee"); await btn("비밀번호 바꾸기").click(); ok("바꾼 뒤", await h1("비밀번호를 바꿨어요"));
await scene.selectOption("expired"); ok("오래된 링크", await h1("링크를 쓸 수 없어요"));
// 자료가 있을 때: 실제 저장소에 하나 담아 봐요
await page.evaluate(() => new Promise((res, rej) => { const r = indexedDB.open("repick"); r.onsuccess = () => res([...r.result.objectStoreNames].join()); r.onerror = rej; })).then((n) => ok("저장소가 그대로", /picks/.test(n), n));
if (who !== "iphone" && who !== "safari") { // 검사용 사파리 창은 사진을 저장하지 못해요
  await page.evaluate(async () => {
    const img = await (await fetch("/samples/moru/04.webp")).blob(), t = new Date().toISOString();
    const db = await new Promise((r) => { const q = indexedDB.open("repick"); q.onsuccess = () => r(q.result); });
    const tx = db.transaction(["drawers", "picks"], "readwrite");
    tx.objectStore("drawers").put({ id: "d1", name: "모루", order: 1, createdAt: t, updatedAt: t, deletedAt: null });
    for (let i = 0; i < 24; i++) tx.objectStore("picks").put({ id: "p" + i, kind: i < 21 ? "image" : "file", drawerIds: ["d1"], thumb: img, createdAt: t, updatedAt: t, deletedAt: null, tags: [], memo: "" });
    await new Promise((r, x) => { tx.oncomplete = r; tx.onabort = x; });
  });
  await openLogin(); ok("담은 자료 수 안내", await seen("자료 24개")); await page.waitForTimeout(1200);
  ok("백업 창이 가리지 않음", !(await page.getByText("백업해 둘까요?").count()));
  await scene.selectOption("move"); ok("자료 옮기기가 끝까지", await h1("자료를 모두 옮겼어요"));
}
await openLogin(); ok("나중에 하기는 홈으로 · 가입을 말리는 말 없음", (await page.getByRole("link", { name: "나중에 하기" }).getAttribute("href")) === "/" && !(await page.getByText("가입하지 않아도").count()));
// 맨 아래 약관 · 문의. 개발용 표시(nextjs-portal)가 왼쪽 아래를 가려서 숨기고 눌러요
await page.addStyleTag({ content: "nextjs-portal{display:none}" });
for (const [n, to] of [["이용약관", "/terms"], ["개인정보 처리방침", "/privacy"]]) { const [tab] = await Promise.all([page.context().waitForEvent("page"), page.locator("footer a", { hasText: n }).click()]); ok(`맨 아래 ${n} → 새 창`, tab.url().endsWith(to) && (await tab.getByRole("heading", { level: 1, name: n }).waitFor({ timeout: 20000 }).then(() => true, () => false))); const folds = () => tab.locator("details").evaluateAll((l) => [l.length, l.filter((d) => d.open).length]); const [n0, o0] = await folds(); await tab.getByRole("button", { name: "전체 펼치기" }).click(); await tab.getByRole("button", { name: "전체 접기" }).waitFor({ timeout: 4000 }).catch(() => {}); ok(`${n} 접힌 글 모두 펼치기`, n0 > 5 && o0 === 0 && (await folds())[1] === n0); for (const w of [1280, 320]) { await tab.setViewportSize({ width: w, height: 800 }); ok(`${n} ${w}px 넘치지 않음`, await tab.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)); } await tab.close(); }
ok("문의하기는 새 창", (await page.getByRole("link", { name: /문의하기/ }).getAttribute("target")) === "_blank");
// 왼쪽 주요 기능 (PC에서만)
await openLogin(); await h1("회원가입");
const show = page.locator("[data-show]"), now = () => show.getAttribute("data-show");
if (who === "iphone" || who === "android") {
  ok("폰에는 기능 소개가 없고 사진도 받지 않음", !(await show.isVisible()) && !(await page.evaluate(() => performance.getEntriesByType("resource").some((r) => r.name.includes("/signup/")))));
} else {
  ok("저절로 다음 기능으로", await page.waitForFunction(() => document.querySelector("[data-show]").dataset.show === "1", null, { timeout: 9000 }).then(() => true, () => false));
  await btn("일정").click(); await page.waitForTimeout(5300); ok("이름을 누르면 그 장면에 머묾", (await now()) === "3" && (await btn("넘김 다시 하기").isVisible()));
  await btn("넘김 다시 하기").click(); await btn("이메일로 계속하기").click(); await email().focus(); const w = await now(); await page.waitForTimeout(5300); ok("적는 동안에는 넘어가지 않음", (await now()) === w);
}
// 크기: 너비 320 · 누르는 칸 44
const touch = who === "iphone" || who === "android";
await page.setViewportSize({ width: 320, height: 700 });
for (const s of ["start", "signup", "agree", "verify", "login", "signin", "forgot", "sent", "reset", "done", "expired", "joined"]) {
  await scene.selectOption(s); await page.waitForTimeout(150);
  const small = !touch ? [] : await page.evaluate(() => [...document.querySelectorAll("main button, main input:not([type=checkbox]):not([type=hidden])")].filter((e) => e.getClientRects().length && !((b) => { const a = getComputedStyle(b, "::after"), t = a.position === "absolute" ? parseFloat(a.height) || 0 : 0; return Math.max(b.getBoundingClientRect().height, t) >= (matchMedia("(pointer: coarse)").matches ? 43.5 : (b.matches(".tap") || b.className.includes("after:-inset-y-1") ? 24 : 43.5)); })(e)).map((e) => e.textContent || e.name));
  ok(`320px ${s}`, (await fits()) && !small.length, small.join());
}
const real = errs.filter((e) => !e.includes("va.vercel-scripts.com")); // 개발 중에만 부르는 방문자 수 파일 (리픽 것이 아님)
ok("콘솔 오류 없음", !real.length, real.join("\n"));
await b.close(); console.log(bad ? `❌ ${bad}개` : "모두 ✅"); process.exit(bad ? 1 : 0);
