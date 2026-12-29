// 📱 작은 도형을 손가락으로 길게 눌러 고르기 (D369): 짧게 = 뒤의 사진 열기 · 길게 = 도형 · 한 번 더 길게 = 사진
//   node tests/browser/shape-hold.mjs [사진 폴더]     (안드로이드 흉내 · 진짜 손가락 신호)
import { open, sampleBoard, URL0 } from "./lib.mjs";
const { b, page, errs } = await open("android"), D = process.argv[2], W = (t = 500) => page.waitForTimeout(t);
let bad = 0, was; const ok = (n, v, m = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, m); };
try {
  await page.goto(URL0); await W(2500); await sampleBoard(page);
  const end = page.getByRole("button", { name: "편집 끝내기" }), shapes = page.locator('[data-board-type="shape"]'); await end.waitFor(); await W();
  const list = page.getByRole("button", { name: "도형 목록" }); if (!(await list.count())) await page.locator('[role=toolbar] [data-cell] button[tabindex="0"]').first().tap(); await W(700);
  await list.tap(); await W(); await page.getByRole("menuitemradio", { name: "다각형" }).tap(); await W();
  const q = await page.evaluate(() => { const v = document.querySelector('[role=region][aria-label="보드"]').getBoundingClientRect(); for (const e of document.querySelectorAll('[data-board-type="pick"]')) { const b = e.getBoundingClientRect(); if (e.querySelector("img") && b.width > 40 && b.top > v.top + 50 && b.left > v.left && b.right < v.right && b.bottom < innerHeight - 140) return { x: b.x, y: b.y, w: b.width, h: b.height }; } });
  const n0 = await shapes.count(), m = [q.x + q.w / 2, q.y + q.h / 2];
  await page.mouse.move(m[0] - 13, m[1] - 13); await page.mouse.down(); await page.mouse.move(m[0] + 13, m[1] + 13, { steps: 6 }); await page.mouse.up(); await W(900);
  for (let z = page.getByRole("button", { name: "나중에" }); await z.count(); ) { await z.first().click(); await W(200); }
  ok("작은 도형 그리기", (await shapes.count()) === n0 + 1); const mid = async () => { const s = await shapes.last().boundingBox(); return [s.x + s.width / 2, s.y + s.height / 2]; }; // 편집을 켜고 끄면 보드가 움직여서 누를 때마다 다시 재요
  console.log("  크기", Math.round((await shapes.last().boundingBox()).width), "px");
  const cdp = await page.context().newCDPSession(page);
  const touch = async (x, y, ms, dx = 0) => { const at = (x) => [{ x, y, radiusX: 8, radiusY: 8 }]; await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(x) }); await W(ms); for (let i = 1; dx && i <= 6; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(x + (dx * i) / 6) }); await W(30); } await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await W(700); };
  const grip = () => page.evaluate(() => { const id = document.querySelector("[data-board-grips]")?.dataset.boardGrips; return id ? document.querySelector(`[data-board-item="${id}"]`).dataset.boardType : "없음"; });
  const rest = async () => { await page.keyboard.press("Escape"); await W(300); if (await end.isVisible()) await end.click(); await W(600); };
  const view = page.getByRole("dialog", { name: "크게 보기" });
  await rest(); await touch(...(await mid()), 60); ok("평소 · 짧게: 뒤의 사진이 열림", (await view.count()) === 1); await page.keyboard.press("Escape"); await W(600);
  await touch(...(await mid()), 700); ok("평소 · 길게: 도형이 골라짐", (await grip()) === "shape", await grip()); if (D) { const [x, y] = await mid(); await page.mouse.wheel(0, 0); await page.screenshot({ path: `${D}/hold-a.png`, clip: { x: Math.max(0, Math.min(x - 100, 212)), y: Math.max(0, Math.min(y - 100, 639)), width: 200, height: 200 } }); }
  await touch(...(await mid()), 700); ok("한 번 더 길게: 뒤의 사진", (await grip()) === "pick", await grip()); if (D) await page.screenshot({ path: `${D}/hold-b.png` });
  await page.keyboard.press("Escape"); await W(400);
  await touch(...(await mid()), 700); ok("편집 중 · 길게: 도형", (await grip()) === "shape", await grip()); await page.keyboard.press("Escape"); await W(400);
  await touch(...(was = await mid()), 600, -30); const now = await mid(); ok("길게 누른 채 끌면 옮겨짐", was[0] - now[0] > 20, `${Math.round(now[0] - was[0])}px`);
  await page.keyboard.press("Escape"); await W(400);
  await rest(); // 도형 테두리에서 24px 넘게 떨어진 사진은 그대로 사진
  const far = await page.evaluate(() => {
    const dots = [...document.querySelectorAll('[data-board-type="shape"] svg :is(path, rect, ellipse)')].filter((l) => !l.closest("defs")).flatMap((l) => { const m = l.getScreenCTM(), n = l.getTotalLength(); return Array.from({ length: 200 }, (_, i) => l.getPointAtLength((n * i) / 200).matrixTransform(m)); });
    for (const e of document.querySelectorAll('[data-board-type="pick"]')) { const b = e.getBoundingClientRect(); for (const fx of [0.5, 0.2, 0.8]) for (const fy of [0.5, 0.2, 0.8]) { const x = b.x + b.width * fx, y = b.y + b.height * fy; if (y < innerHeight - 90 && document.elementFromPoint(x, y)?.closest("[data-board-item]") === e && dots.every((d) => Math.hypot(d.x - x, d.y - y) > 24)) return [x, y]; } }
  });
  await touch(...far, 700); ok("도형에서 먼 사진은 사진이 골라짐", (await grip()) === "pick", await grip());
  ok("오류 없음", !errs.length, errs[0] ?? "");
} catch (e) { bad++; console.log("❌ 멈춤", String(e).slice(0, 400)); if (D) await page.screenshot({ path: `${D}/hold-x.png` }); }
await b.close(); console.log(bad ? `실패 ${bad}` : "모두 통과"); process.exit(bad ? 1 : 0);
