// 🙂 내 프로필 · 그림 고르기 (D351). 개발 서버에서만 열려요
// 쓰기: SITE=http://localhost:3001 node tests/browser/profile.mjs chrome | iphone | android | safari
import { fileURLToPath } from "node:url";
import { open, URL0 } from "./lib.mjs";
const who = process.argv[2] || "chrome";
const { b, page, errs } = await open(who);
let bad = 0;
const ok = (n, v, more = "") => { if (!v) bad++; console.log(`${v ? "✅" : "❌"} ${n} ${v ? "" : more}`); };
const btn = (n) => page.getByRole("button", { name: n, exact: true });
const seen = (t) => page.getByText(t).first().waitFor({ timeout: 6000 }).then(() => true, () => false);
const pic = () => page.locator("main [data-pic]").first().getAttribute("data-pic");
const shot = async (n) => { await page.waitForTimeout(500); await page.addStyleTag({ content: "nextjs-portal{display:none}" }); await page.screenshot({ path: `profile-${who}-${n}.png` }); };
const box = page.getByRole("dialog");
const openBox = async () => { await btn("그림 바꾸기").click(); await box.waitFor(); };
const FILE = fileURLToPath(new URL("../../public/samples/moru/04.webp", import.meta.url));

await page.goto(URL0 + "/profile"); await page.locator("main [data-pic]").waitFor(); await page.waitForTimeout(800);
ok("처음엔 기본 그림 · 도움말이 가리지 않음", (await pic()) === "face-note-sky" && !(await box.count()));
await page.getByLabel("이름").fill("  민지 "); await page.keyboard.press("Enter"); ok("이름 저장", (await seen("이름을 저장했어요.")) && (await page.getByLabel("이름").inputValue()) === "민지");
await page.getByLabel("이름").fill(""); await page.keyboard.press("Enter"); ok("빈 이름은 까닭을 알려 줌", await seen("이름을 한 글자 이상 적어 주세요."));
await shot("1");
await openBox(); await page.getByRole("radio", { name: "필름통" }).check(); ok("고르면 제 바탕색으로", await page.getByRole("radio", { name: "민트" }).isChecked());
await shot("2"); await page.keyboard.press("Escape"); await box.waitFor({ state: "detached" }); ok("Esc는 바꾸지 않고 닫음 · 초점이 돌아옴", (await pic()) === "face-note-sky" && (who === "iphone" || who === "safari" || (await btn("그림 바꾸기").evaluate((e) => e === document.activeElement)))); // 사파리는 마우스로 누른 버튼에 초점을 주지 않아요
await openBox(); await page.getByRole("radio", { name: "필름통" }).check();
if (who === "chrome") { await page.getByRole("radio", { name: "필름통" }).press("ArrowRight"); ok("화살표로 옆 캐릭터", await page.getByRole("radio", { name: "새싹" }).isChecked()); await page.getByRole("radio", { name: "필름통" }).check(); }
await page.getByRole("radio", { name: "분홍" }).check(); await btn("저장").click(); await box.waitFor({ state: "detached" }); ok("캐릭터 + 바탕색 저장", (await pic()) === "face-film-pink");
await page.reload(); await page.locator("main [data-pic]").waitFor(); await page.waitForTimeout(500); ok("새로 열어도 그대로", (await pic()) === "face-film-pink" && (await page.getByLabel("이름").inputValue()) === "민지");
await openBox(); await page.getByRole("radio", { name: "아이콘", exact: true }).check(); await page.getByRole("radio", { name: "카메라" }).check(); await shot("3"); await btn("저장").click(); await box.waitFor({ state: "detached" }); ok("아이콘 저장", (await pic()) === "icon-camera-violet");
await openBox(); await page.getByRole("radio", { name: "사진", exact: true }).first().check();
ok("사진을 고르기 전엔 저장 못 함 · 담은 사진이 없으면 까닭", (await btn("저장").isDisabled()) && (await btn("내 자료에서").isDisabled()) && (await seen("프로젝트에 사진을 담으면")));
await page.locator('input[type="file"]').last().setInputFiles({ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("x") }); ok("사진이 아니면 알려 줌", await seen("사진으로 열 수 없어요"));
await page.locator('input[type="file"]').last().setInputFiles(FILE); const crop = page.locator("[data-crop]"); await crop.waitFor();
const gap = () => page.evaluate(() => { const i = document.querySelector("[data-crop] img").getBoundingClientRect(), r = document.querySelector("[data-crop] span").getBoundingClientRect(); return i.left <= r.left + 3 && i.right >= r.right - 3 && i.top <= r.top + 3 && i.bottom >= r.bottom - 3; });
const at = () => crop.locator("img").evaluate((e) => e.style.transform);
const c = await crop.boundingBox(); const t0 = await at();
await page.getByLabel("크기").fill("2"); await page.mouse.move(c.x + 150, c.y + 100); await page.mouse.down(); await page.mouse.move(c.x + 190, c.y + 130, { steps: 4 }); await page.mouse.up();
const quick = await at(); await page.waitForTimeout(300); const t1 = await at(); ok("끌면 옮겨짐", t1 !== t0, `${t0} → ${t1}`); if (quick !== t1) console.log("✅ (그리는 데 조금 걸림)"); await crop.focus(); await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(200); ok("화살표 키로도 옮겨짐", (await at()) !== t1);
await shot("4");
await page.mouse.move(c.x + 150, c.y + 100); await page.mouse.down(); await page.mouse.move(c.x + 900, c.y + 900, { steps: 5 }); await page.mouse.up(); ok("멀리 끌어도 동그라미가 비지 않음", await gap());
await page.getByLabel("크기").fill("1"); ok("작게 해도 비지 않음", await gap());
await btn("저장").click(); await box.waitFor({ state: "detached" }); const src = await page.locator("main [data-pic]").first().getAttribute("src");
ok("사진 저장 (작게 줄여서)", /^data:image\/jpeg/.test(src) && src.length < 120000, String(src?.length));
await page.reload(); await page.locator('main [data-pic="photo"]').waitFor(); ok("사진도 새로 열어도 그대로", (await page.locator("main [data-pic]").first().evaluate((e) => e.decode().then(() => e.naturalWidth))) === 320); await shot("5");
if (who === "chrome" || who === "android") { // 검사용 사파리 창은 사진 자료를 저장하지 못해요
  await page.evaluate(async () => {
    const img = await (await fetch("/samples/moru/03.webp")).blob(), t = new Date().toISOString(); const db = await new Promise((r) => { const q = indexedDB.open("repick"); q.onsuccess = () => r(q.result); });
    const tx = db.transaction("picks", "readwrite"); tx.objectStore("picks").put({ id: "p1", title: "봉투", kind: "image", drawerIds: [], thumb: img, image: img, createdAt: t, updatedAt: t, deletedAt: null, tags: [], memo: "" }); await new Promise((r) => (tx.oncomplete = r));
  });
  await openBox(); await btn("내 자료에서").click(); await btn("봉투 쓰기").click(); await crop.waitFor(); ok("내 자료의 사진으로", !(await btn("저장").isDisabled())); await page.keyboard.press("Escape"); await box.waitFor({ state: "detached" });
}
await page.setViewportSize({ width: 320, height: 640 }); await openBox();
for (const k of ["캐릭터", "아이콘", "사진"]) { await page.getByRole("radio", { name: k, exact: true }).first().check(); ok(`320px ${k}`, await box.evaluate((e) => e.scrollWidth <= e.clientWidth && [...e.querySelectorAll("div")].every((d) => d.dataset.crop !== undefined || getComputedStyle(d).overflowX !== "auto" || d.scrollWidth <= d.clientWidth + 1))); }
const real = errs.filter((e) => !e.includes("va.vercel-scripts.com")); // 개발 중에만 부르는 방문자 수 파일 (리픽 것이 아님)
ok("콘솔 오류 없음", !real.length, real.join("\n"));
await b.close(); console.log(bad ? `❌ ${bad}개` : "모두 ✅"); process.exit(bad ? 1 : 0);
