// 🔐 실제로 로그인되는지 (D375). 흉내 로그인 서버(auth-mock.mjs)를 켜고, 진짜 Supabase에는 아무것도 보내지 않아요
// 쓰기: SUPABASE_URL=http://localhost:3399 로 켠 개발 서버가 필요해요 → SITE=http://localhost:3002 node tests/browser/auth.mjs chrome | android | safari | iphone
import { open, URL0 } from "./lib.mjs";
import { startMock } from "./auth-mock.mjs";
const who = process.argv[2] || "chrome", mock = await startMock();
const { b, page, errs } = await open(who);
let bad = 0;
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
await page.goto(mock.mail().link); ok("메일 링크 → 로그인됨", (await h1("내 프로필")) && (await seen("minji@example.com"))); await shot("profile");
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
await btn("내 프로필 보기").click(); await h1("내 프로필"); await btn("로그아웃").click(); await seen("로그인하지 않았어요");
await go("forgot"); await email().fill("minji@example.com"); await btn("메일 받기").click(); await seen("이 주소로 가입했다면"); await page.context().clearCookies(); await page.goto(mock.mail().link); ok("다른 브라우저에서 연 링크", (await seen("메일을 부탁한 브라우저가 아니에요")) && !(await cookies()).some((c) => c.name === "rp-at"));
await page.goto(URL0 + "/api/auth/callback?error=access_denied&error_code=otp_expired"); ok("오래된 링크", await h1("링크를 쓸 수 없어요"));
mock.users.clear(); await go("login"); await page.getByRole("button", { name: /Google로 로그인/ }).click(); ok("Google 처음 → 동의", await h1("동의하면 가입돼요")); await shot("agree");
await page.getByLabel("모두 동의해요").check(); await btn("동의하고 가입하기").click(); ok("동의하면 끝", (await seen("Google로 로그인")) && !!mock.users.get("minji@example.com").meta.agreed_at);
const evil = await fetch(URL0 + "/api/auth", { method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" }, body: JSON.stringify({ act: "logout" }) }); ok("다른 사이트의 부탁은 막음", evil.status === 403);
ok("주소창에 이메일 · 비밀번호 없음", !/minji|moru/.test(page.url()));
await page.setViewportSize({ width: 320, height: 700 }); for (const u of ["/profile", "/login?step=login&oops=other"]) { await page.goto(URL0 + u); await page.waitForTimeout(900); ok(`320px ${u}`, await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)); }
const real = errs.filter((e) => !/va\.vercel-scripts\.com|status of 4(00|01|29)/.test(e)); ok("콘솔 오류 없음", !real.length, real.slice(0, 4).join("\n"));
await b.close(); mock.close(); console.log(bad ? `❌ ${bad}개` : "모두 ✅"); process.exit(bad ? 1 : 0);
