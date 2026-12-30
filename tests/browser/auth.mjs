// 🔐 실제로 로그인되는지 (D375). 흉내 로그인 서버(auth-mock.mjs)를 켜고, 진짜 Supabase에는 아무것도 보내지 않아요
// 쓰기: SUPABASE_URL=http://localhost:3399 로 켠 개발 서버가 필요해요 → SITE=http://localhost:3002 node tests/browser/auth.mjs chrome | android | safari | iphone
import { open, URL0 } from "./lib.mjs";
import { startMock } from "./auth-mock.mjs";
const who = process.argv[2] || "chrome", mock = await startMock();
const { b, page, errs } = await open(who);
let bad = 0; const size0 = page.viewportSize();
const ok = (n, v, more = "") => { if (!v) bad++; console.log(`${v ? "✅" : "❌"} ${n} ${v ? "" : more}`); };
const h1 = (t) => page.getByRole("heading", { level: 1, name: t }).waitFor({ timeout: 9000 }).then(() => true, () => false);
const seen = (t) => page.getByText(t).first().waitFor({ timeout: 9000 }).then(() => true, () => false);
const btn = (n) => page.getByRole("button", { name: n, exact: true });
const go = async (q) => { await page.goto(`${URL0}/login?step=${q}`); await page.waitForFunction(() => { const e = document.querySelector("main button"); return e && Object.keys(e).some((k) => k.startsWith("__reactProps")); }); await page.waitForTimeout(500); };
const email = () => page.getByLabel("이메일", { exact: true }), pw = (n = "비밀번호") => page.getByLabel(n, { exact: true });
const cookies = async () => (await page.context().cookies()).filter((c) => /^rp-/.test(c.name));
const shot = async (n) => { await page.waitForTimeout(600); await page.screenshot({ path: `auth-${who}-${n}.png` }); };
const signup = async (addr) => { await go("signup"); await email().fill(addr); await pw().fill("moru2026coffee"); await page.getByLabel("모두 동의해요").check(); await btn("가입하기").click(); };

await go("start"); ok("켜 둔 방법만 보임 (카카오 없음)", (await btn("이메일로 계속하기").isVisible()) && (await btn("Google로 계속하기").isVisible()) && !(await btn("카카오로 계속하기").count()));
ok("없는 기능을 말하지 않음", !(await page.getByText("이어 써요").filter({ visible: true }).count()) && (await seen("가입할 방법을 골라 주세요."))); await shot("start");
await signup("blocked@example.com"); ok("메일을 못 보내면 까닭을 말함", await seen("이 주소로는 메일을 보낼 수 없어요")); await shot("blocked");
await signup("minji@example.com"); ok("가입: 메일 감", (await h1("메일을 확인해 주세요")) && mock.mail()?.to === "minji@example.com"); await shot("verify");
const first = mock.mail().link; await btn("메일 다시 보내기").click(); ok("다시 보내기", (await seen("메일을 다시 보냈어요.")) && mock.mail().link !== first);
await go("signin"); await email().fill("minji@example.com"); await pw().fill("moru2026coffee"); await btn("로그인").click(); ok("메일 확인 전", await seen("가입 메일의 버튼을 먼저"));
await page.goto(mock.mail().link); ok("가입 끝 안내", (await h1("가입이 끝났어요")) && (await seen("있으니 백업해 주세요."))); await shot("joined"); await page.getByRole("button", { name: "시작하기" }).click(); await page.waitForURL((u) => u.pathname === "/"); ok("시작하기 → 홈", true); await page.goBack(); await page.waitForTimeout(800); ok("뒤로 가도 다시 안 뜸", !(await page.getByText("가입이 끝났어요").isVisible())); await page.goto(URL0 + "/profile"); ok("메일 링크 → 로그인됨", (await h1("내 프로필")) && (await seen("minji@example.com"))); await shot("profile");
ok("열쇠는 화면이 못 읽는 쿠키에만", (await cookies()).filter((c) => c.name !== "rp-pkce").length === 2 && (await cookies()).every((c) => c.httpOnly && c.sameSite === "Lax") && !(await page.evaluate(() => /rp-at|rp-rt/.test(document.cookie) || Object.keys(localStorage).some((k) => /supabase|^sb-/.test(k)))));
await page.reload(); ok("새로고침해도 그대로", await seen("minji@example.com"));
await page.context().clearCookies({ name: "rp-at" }); await page.reload(); ok("짧은 열쇠가 지나도 새로 받음", (await seen("minji@example.com")) && (await cookies()).some((c) => c.name === "rp-at"));
await page.goto(URL0 + "/login"); ok("로그인했으면 내 프로필로", await h1("내 프로필"));
await btn("로그아웃").click(); ok("로그아웃: 쿠키가 지워짐", (await seen("로그인하지 않았어요")) && !(await cookies()).length && mock.log.includes("POST /logout"));
await signup("minji@example.com"); ok("이미 가입한 주소라고 알려 주지 않음", await h1("메일을 확인해 주세요"));
await go("signin"); await email().fill("minji@example.com"); await pw().fill("wrong1234pass"); await btn("로그인").click(); ok("틀린 비밀번호 → 그 칸으로", (await seen("이메일이나 비밀번호가 맞지 않아요")) && (await page.waitForFunction(() => document.activeElement?.getAttribute("name") === "password", null, { timeout: 3000 }).then(() => true, () => false))); await shot("wrong");
await email().fill("many@example.com"); await btn("로그인").click(); ok("너무 자주", await seen("너무 여러 번 했어요"));
await email().fill("minji@example.com"); await pw().fill("moru2026coffee"); await btn("로그인").click(); ok("이메일로 로그인", (await h1("내 프로필")) && (await seen("이메일로 로그인"))); await btn("로그아웃").click(); await seen("로그인하지 않았어요");
await go("forgot"); await email().fill("nobody@example.com"); await btn("메일 받기").click(); ok("없는 주소도 똑같이 안내", await seen("이 주소로 가입했다면"));
await go("forgot"); await email().fill("minji@example.com"); await btn("메일 받기").click(); await seen("이 주소로 가입했다면"); ok("비밀번호 메일 감", mock.mail().kind === "recovery");
await page.goto(mock.mail().link); ok("링크 → 새 비밀번호", await h1("새 비밀번호 정하기"));
await pw("새 비밀번호").fill("moru2026coffee"); await btn("비밀번호 바꾸기").click(); ok("전과 같으면 알려 줌", await seen("지금 쓰는 비밀번호와 같아요"));
await pw("새 비밀번호").fill("moru2027coffee"); await btn("비밀번호 바꾸기").click(); ok("바뀜", (await h1("비밀번호를 바꿨어요")) && mock.users.get("minji@example.com").pw === "moru2027coffee");
await btn(/^(내 프로필 보기|하던 곳으로|홈으로)$/).click(); await h1("내 프로필"); await btn("로그아웃").click(); await seen("로그인하지 않았어요");
await go("forgot"); await email().fill("minji@example.com"); await btn("메일 받기").click(); await seen("이 주소로 가입했다면"); await page.context().clearCookies(); await page.goto(mock.mail().old); ok("예전 방식 링크는 다른 브라우저에서 막음", (await seen("메일을 부탁한 브라우저가 아니에요")) && !(await cookies()).some((c) => c.name === "rp-at"));
// 📱 신청한 곳과 다른 기기 (D389): 쿠키가 하나도 없어도 열려요
await go("forgot"); await email().fill("minji@example.com"); await btn("메일 받기").click(); await seen("이 주소로 가입했다면"); await page.context().clearCookies(); const once = mock.mail().link; await fetch(once, { method: "HEAD", redirect: "manual" }); await page.goto(once); ok("다른 기기에서 연 비밀번호 링크 → 새 비밀번호", await h1("새 비밀번호 정하기"));
ok("주소창에 확인 번호가 안 남음", !/token_hash/.test(page.url())); await page.context().clearCookies(); await page.goto(once); ok("쓴 링크는 다시 못 씀", (await h1("링크를 쓸 수 없어요")) && !(await cookies()).some((c) => c.name === "rp-at"));
await seen("minji@example.com"); await shot("expired"); await btn("메일 새로 받기").click(); ok("다시 적지 않고 새 메일 받기", (await h1("메일을 확인해 주세요")) && mock.mail().to === "minji@example.com" && mock.mail().link !== once);
await go("forgot"); ok("적었던 주소가 채워져 있음", (await email().inputValue()) === "minji@example.com");
await signup("jun@example.com"); await h1("메일을 확인해 주세요"); await page.context().clearCookies(); const join = mock.mail().link; await page.goto(join); ok("다른 기기에서 연 가입 링크 → 로그인됨", (await h1("가입이 끝났어요")) && (await page.goto(URL0 + "/profile"), await seen("jun@example.com"))); ok("끝나면 적어 둔 주소를 지움", !(await page.evaluate(() => localStorage.getItem("repick-mail-to")))); await page.context().clearCookies(); await page.goto(join); ok("가입 링크를 두 번 누름", await seen("이미 확인했거나 오래된 링크예요"));
// 🔐 내 프로필: 비밀번호 바꾸기 · 회원 탈퇴 (D390)
const dlg = page.locator("form[aria-modal]"), fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
await signup("leave@example.com"); await h1("메일을 확인해 주세요"); await page.goto(mock.mail().link); await h1("가입이 끝났어요"); await page.goto(URL0 + "/profile"); await seen("leave@example.com"); await shot("account");
await btn("비밀번호 바꾸기").click(); await dlg.waitFor(); await pw("지금 비밀번호").fill("wrong1234pass"); await pw("새 비밀번호").fill("moru2028coffee"); await shot("change"); await btn("바꾸기").click(); ok("지금 비밀번호가 틀리면 안 바뀜", (await seen("비밀번호가 맞지 않아요.")) && mock.users.get("leave@example.com").pw === "moru2026coffee");
await pw("지금 비밀번호").fill("moru2026coffee"); await btn("바꾸기").click(); ok("비밀번호 바꾸기", (await seen("비밀번호를 바꿨어요.")) && mock.users.get("leave@example.com").pw === "moru2028coffee"); await page.reload(); ok("바꾼 뒤에도 로그인 그대로", await seen("leave@example.com"));
await btn("회원 탈퇴").click(); await dlg.waitFor(); ok("처음에는 탈퇴 못 누름", (await btn("탈퇴하기").isDisabled()) && !(await dlg.getByRole("checkbox").isChecked())); await shot("leave");
await dlg.getByRole("checkbox").check(); ok("비밀번호가 없으면 못 누름", await btn("탈퇴하기").isDisabled()); await pw().fill("wrong1234pass"); await btn("탈퇴하기").click(); ok("비밀번호가 틀리면 계정 그대로", (await seen("비밀번호가 맞지 않아요.")) && mock.users.has("leave@example.com")); await shot("leave-on");
await page.keyboard.press("Escape"); await dlg.waitFor({ state: "detached" }); ok("Esc로 닫으면 그대로", mock.users.has("leave@example.com"));
await page.setViewportSize({ width: 320, height: 640 }); await page.waitForTimeout(300); const okPage = await fits(); await btn("회원 탈퇴").click(); await dlg.waitFor(); ok("320px 프로필 · 탈퇴 창", okPage && (await fits()) && (await dlg.evaluate((e) => e.getBoundingClientRect().right <= innerWidth && e.scrollWidth <= e.clientWidth))); await shot("leave-320");
const others = [...mock.users.keys()].filter((k) => k !== "leave@example.com").join(); await dlg.getByRole("checkbox").check(); await pw().fill("moru2028coffee"); await btn("탈퇴하기").click(); ok("탈퇴: 본인 계정만 지워짐 · 로그아웃", (await seen("탈퇴했어요.")) && !mock.users.has("leave@example.com") && [...mock.users.keys()].join() === others && !(await cookies()).some((c) => /rp-(at|rt)/.test(c.name)));
await page.reload(); ok("다시 열어도 로그인 안 됨", await seen("로그인하지 않았어요")); const no401 = await page.evaluate(() => fetch("/api/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ act: "leave" }) }).then((r) => r.status)); ok("로그인하지 않으면 탈퇴 부탁도 막음", no401 === 401);
await page.setViewportSize(size0);
await page.goto(URL0 + "/api/auth/callback?error=access_denied&error_code=otp_expired"); ok("오래된 링크", await h1("링크를 쓸 수 없어요"));
mock.users.clear(); await go("login"); await page.getByRole("button", { name: /Google로 로그인/ }).click(); ok("Google 처음 → 동의", await h1("동의하면 가입돼요")); await shot("agree");
await page.getByLabel("모두 동의해요").check(); await btn("동의하고 가입하기").click(); ok("동의하면 끝", (await h1("가입이 끝났어요")) && (await page.goto(URL0 + "/profile"), await seen("Google로 로그인")) && !!mock.users.get("minji@example.com").meta.agreed_at);
const evil = await fetch(URL0 + "/api/auth", { method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" }, body: JSON.stringify({ act: "logout" }) }); ok("다른 사이트의 부탁은 막음", evil.status === 403);
ok("주소창에 이메일 · 비밀번호 없음", !/minji|moru/.test(page.url()));
await page.setViewportSize({ width: 320, height: 700 }); for (const u of ["/profile", "/login?step=login&oops=other"]) { await page.goto(URL0 + u); await page.waitForTimeout(900); ok(`320px ${u}`, await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)); }
const real = errs.filter((e) => !/va\.vercel-scripts\.com|status of 4(00|01|29)/.test(e)); ok("콘솔 오류 없음", !real.length, real.slice(0, 4).join("\n"));
await b.close(); mock.close(); console.log(bad ? `❌ ${bad}개` : "모두 ✅"); process.exit(bad ? 1 : 0);
