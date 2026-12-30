// 고른 색 테두리: 마우스로 고른 뒤 Shift · 캡처 키를 눌러도 파란 선이 안 겹치고, 키보드로 옮겨 다닐 때는 파란 초점이 보여요 (D395)
// 실행: node tests/browser/pick-ring.mjs chrome http://localhost:3100
import { open } from "./lib.mjs";
const U = process.argv[3] ?? "http://localhost:3001", { b, page } = await open(process.argv[2] ?? "chrome", U); let bad = 0;
const ok = (n, v) => { console.log(`${v ? "✅" : "❌"} ${n}`); if (!v) bad++; };
page.setDefaultTimeout(20000); await page.goto(U + "/?about"); await page.locator("[data-gain]").waitFor(); await page.waitForTimeout(2500);
const blue = (l) => l.evaluate((e) => { const s = getComputedStyle(e), f = getComputedStyle(document.documentElement).getPropertyValue("--ring-color-focus").trim(), t = document.createElement("i"); t.style.color = f; document.body.append(t); const c = getComputedStyle(t).color; t.remove(); return s.boxShadow.includes(c) || (s.outlineStyle !== "none" && s.outlineColor === c); });
const lum = (c) => { const [r, g, x] = c.match(/[\d.]+/g).map((v) => { const k = v / 255; return k <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * x; };
const can = page.getByRole("group", { name: "필름통 색" }).filter({ visible: true }).first(); const root = (await can.count()) ? can : page.locator("button[aria-label='크림']").filter({ visible: true }).first().locator("xpath=..");
for (const n of ["크림", "선셋", "딥그린"]) {
  const s = root.locator(`button[aria-label='${n}']`); await s.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); await s.click(); await page.waitForTimeout(200);
  const fill = await s.locator("circle").first().evaluate((e) => getComputedStyle(e).fill), ring = await s.locator("path[data-pick]").evaluate((e) => getComputedStyle(e).stroke), a = lum(fill), c = lum(ring);
  ok(`${n}: ✓가 또렷해요 · 둘레 선 없음 (${fill} → ${ring})`, (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05) >= 3 && (await s.locator("circle[r='17.5']").count()) === 0);
  for (const k of ["Shift", "PrintScreen"]) { await page.keyboard.press(k); ok(`${n}: ${k}를 눌러도 파란 선 없음`, !(await blue(s))); }
}
const cream = root.locator("button[aria-label='크림']"); await root.locator("button[aria-label='선셋']").click(); await page.keyboard.press("Tab"); await page.waitForTimeout(150);
ok("Tab으로 옮기면 파란 초점이 보여요", (await cream.evaluate((e) => e === document.activeElement)) && (await blue(cream)));
await page.keyboard.press("Enter"); ok("키보드로 골라도 돼요", (await cream.getAttribute("aria-pressed")) === "true");
const mood = page.getByRole("group", { name: "분위기 색" }).filter({ visible: true }).first().getByRole("button").nth(3); await mood.evaluate((e) => e.scrollIntoView({ block: "center" })); await mood.click(); await page.keyboard.press("Shift"); ok("분위기 색도 파란 선 없음", !(await blue(mood)));
console.log(bad ? `❌ ${bad}개` : "모두 ✅"); await b.close(); process.exit(bad ? 1 : 0);
