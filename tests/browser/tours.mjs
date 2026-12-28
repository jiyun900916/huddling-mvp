// 🧭 따라 해보기를 모두 끝까지 해 봐요 (D239): node tests/browser/tours.mjs chrome|iphone [id,id] [fill|join|else]  (else = 누를 곳은 안 누르고 다른 곳만 눌러요 D359 · fill = 글은 [대신 써 주기]로 · join = 띄어쓰기 없이 써요)
import { openKeep, URL0 } from "./lib.mjs";
import fs from "node:fs";
const dev = process.argv[2] || "chrome";
const only = process.argv[3], how = process.argv[4];
const src = fs.readFileSync(new URL("../../components/tours.ts", import.meta.url), "utf8");
const ids = [...src.matchAll(/^    id: "([a-z-]+)",/gm)].map((m) => m[1]).filter((id) => !["sort", "project", "board"].includes(id) && (!only || only.split(",").includes(id)) && !(id === "board-panels" && ["iphone", "android"].includes(dev)));
const { ctx, page, errs } = await openKeep(dev);
page.on("filechooser", () => {});
const hideDev = () => page.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {}); // 개발 중에만 뜨는 Next 표시가 폰에서 버튼을 가려요
page.on("load", hideDev); await hideDev();
const out = []; let fills = 0, clicks = 0;
const touchy = ["iphone", "android"].includes(dev);
// 꾹 누르기: 손가락을 대고 0.8초 기다렸다 떼요
const hold = (x, y) => page.evaluate(async ([x, y]) => {
  const el = document.elementFromPoint(x, y); if (!el) return;
  const t = { identifier: 1, target: el, clientX: x, clientY: y, pageX: x, pageY: y, screenX: x, screenY: y };
  const fire = (type, list) => { const e = new Event(type, { bubbles: true, cancelable: true }); for (const [k, v] of Object.entries({ touches: list, targetTouches: list, changedTouches: [t] })) Object.defineProperty(e, k, { value: v }); el.dispatchEvent(e); };
  const p = (type) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerType: "touch", isPrimary: true, pointerId: 1 }));
  p("pointerdown"); fire("touchstart", [t]); await new Promise((r) => setTimeout(r, 800)); p("pointerup"); fire("touchend", []);
}, [x, y]);
for (const id of process.env.TWICE ? ids.flatMap((i) => [i, i]) : ids) { // TWICE=1: 같은 연습을 이어서 두 번 (이미 담은 자료가 있을 때)
  await page.goto(URL0 + "/?tour=" + id, { waitUntil: "domcontentloaded" });
  const dlg = page.locator('[data-tour-ui][role="dialog"]');
  let last = "", same = 0, res = "멈춤"; const t0 = Date.now(); let readyAt = 0;
  for (let k = 0; k < 400; k++) {
    await page.waitForTimeout(600);
    const txt = (await dlg.innerText().catch(() => "")) || "";
    if (/ 끝\n/.test(txt) || / 끝$/.test(txt.split("\n")[0])) { res = "완료"; break; }
    if (/열지 못했어요|저장 공간/.test(txt) && !/\d+ \/ \d+/.test(txt)) { res = "오류: " + txt.slice(0, 60); break; }
    const title = await dlg.locator("h2").innerText().catch(() => "");
    const stepNo = (txt.match(/(\d+) \/ (\d+)/) || [])[0] || "";
    const key = stepNo + title;
    const prep = /준비하고 있어요|만들고 있어요/.test(txt);
    if (prep) { if (Date.now() - t0 > 150000) { res = "준비가 2분 30초 넘게 안 끝남"; break; } continue; }
    if (await page.locator("span.tour-word", { hasText: "잠깐만 기다려요" }).count()) { if (Date.now() - t0 > 90000) { res = "버튼이 90초 넘게 안 켜짐"; break; } continue; } // 그림을 그리는 중 등
    if (!readyAt) readyAt = Date.now();
    if (key === last) { if (++same > 14) { res = "멈춤 @ " + stepNo + " " + title; break; } } else { same = 0; last = key; }
    if (same === 0) { await page.waitForTimeout(1200); }
    else if (same % 5 !== 0) continue; // 같은 단계면 3초마다 다시 눌러 봐요
    if (how === "else") { // 밝은 곳 밖 · 안내 창 밖 아무 데나
      const at = await page.evaluate(() => {
        const ring = document.querySelector(".tour-ring")?.getBoundingClientRect(), card = document.querySelector("[data-tour-ui]").getBoundingClientRect();
        if (!ring) return null;
        const out = (r, x, y) => x < r.left - 12 || x > r.right + 12 || y < r.top - 12 || y > r.bottom + 12;
        for (const y of [innerHeight / 2, innerHeight / 4, innerHeight * 0.7, 90]) for (const x of [30, innerWidth / 2, innerWidth - 40]) if (out(ring, x, y) && out(card, x, y)) return { x, y };
        return null;
      });
      if (!at) { last = ""; continue; }
      await (touchy ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y)); clicks++;
      const saw = await page.waitForSelector("[data-tour-tap]", { state: "attached", timeout: 9000 }).then(() => true, () => false);
      if (!saw && (await dlg.locator("h2").innerText().catch(() => "")) === title) console.log("  누르는 모습이 안 보임:", id, stepNo, title);
      if (saw && process.env.SHOT && clicks === 2) await page.screenshot({ path: `${process.env.SHOT}-${dev}-${id}.png` });
      await page.waitForTimeout(700);
      continue;
    }
    const hole = await page.evaluate(() => { const d = [...document.querySelectorAll("div")].find((e) => (e.style.boxShadow || "").includes("9999px")); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.left + Math.min(70, r.width / 2), y: r.top + Math.min(30, r.height / 2) }; });
    if (!hole) continue; if (same) hole.x -= 20; // 단추 사이 빈틈을 눌렀을 수 있어서 다시 누를 땐 조금 옆을
    if (/꾹/.test(title) && touchy) await hold(hole.x, hole.y);
    else if (touchy) await page.touchscreen.tap(hole.x, hole.y);
    else await page.mouse.click(hole.x, hole.y);
    const said = title.match(/‘(.+)’(?:이)?라고 써/);
    const helper = how === "fill" ? page.getByRole("button", { name: "대신 써 주기" }) : null;
    if (helper && (await helper.isVisible().catch(() => false))) { if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${dev}-${id}.png` }).catch(() => {}); await helper.click(); fills++; continue; }
    if (said) await page.keyboard.type(how === "join" ? said[1].replaceAll(" ", "") : said[1], { delay: 40 });
    else if (/메모.*써|써 보세요/.test(title)) await page.keyboard.type("좋아요", { delay: 40 });
    else if (/할 일을 쓰고/.test(title)) { await page.keyboard.type("시안 정리", { delay: 40 }); await page.keyboard.press("Enter"); }
    else if (/붙여 넣어요/.test(title)) await page.keyboard.type("https://www.behance.net", { delay: 10 });
    else if (/붙여 넣고 담기/.test(title)) { await dlg.getByRole("button", { name: "예시 링크 넣기" }).click().catch(() => {}); await page.waitForTimeout(300); await page.keyboard.press("Enter"); } // [예시 링크 넣기] → 담기
  }
  // [다시 하기]: 남은 창 없이 첫 단계(벌써 된 단계는 건너뛰어 2~3단계)부터 다시 누를 수 있어야 해요 (2026-12-27)
  if (res === "완료") {
    await page.waitForTimeout(400);
    await dlg.getByRole("button", { name: "다시 하기" }).click();
    const ok = await page.waitForFunction(() => /[1-3] \/ \d/.test(document.querySelector("[data-tour-ui]")?.textContent ?? "") && document.querySelector("#tour-line") && !document.querySelector("[aria-modal=true]"), null, { timeout: 20000 }).then(() => true, () => false);
    if (!ok) res = "다시 하기가 막힘";
    await page.waitForTimeout(800); // 첫 화면으로 옮겨 가는 중에 다음 연습을 열면 끊겨요
  }
  if (res !== "완료") await page.screenshot({ path: `C:/dev/huddling-mvp/submit/_t-${id}.png` });
  out.push(`${res === "완료" ? "✅" : "❌"} ${id}: ${res} (준비 ${readyAt ? Math.round((readyAt - t0) / 1000) : "?"}초)`);
  console.log(out.at(-1));
}
console.log("오류 기록:", errs.slice(-5));
await ctx.close();
