// 🗂 보드 여러 개 (2026-12-27): node tests/browser/boards.mjs chrome|iphone [사진 폴더]
import { openKeep, sampleBoard } from "./lib.mjs";
import fs from "node:fs";
const env = process.argv[2] ?? "chrome";
const shots = process.argv[3];
const phone = env === "iphone" || env === "android";
const { ctx, page, errs } = await openKeep(env, process.env.SITE || "http://localhost:3001");
let bad = 0;
const ok = (name, v, more = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", name, v ? "" : more); };
const shot = async (n) => shots && page.screenshot({ path: `${shots}/${n}-${env}.png` });
const wait = (ms) => page.waitForTimeout(ms);
/** 저장된 보드 기록 */
const row = () => page.evaluate(() => new Promise((res) => { const id = location.pathname.split("/").pop(); indexedDB.databases().then((l) => { const r = indexedDB.open(l.find((d) => /repick/i.test(d.name)).name); r.onsuccess = () => { const g = r.result.transaction("boards").objectStore("boards").get(id); g.onsuccess = () => { r.result.close(); res(g.result); }; }; }); }));
const vis = (items) => items.filter((it) => !it.hidden && it.type !== "link").length;
const tabs = () => page.locator("[data-board-tabs] [role=tab]").allTextContents();
const tab = async (n) => { await page.locator("[data-board-tabs] [role=tab]").nth(n).click(); await wait(1200); };
try {
  await sampleBoard(page);
  await wait(800);
  const before = await row();
  const n0 = vis(before.items);
  ok("처음엔 탭 하나", (await tabs()).length === 1, await tabs());
  await shot("1-처음");
  // 고르기: 자료 두 개
  // 하나는 자료, 하나는 묶이지 않은 아무거나. 없으면 묶음을 푼 셈치고 자료 두 개
  const free = before.items.filter((it) => !it.hidden && !it.group && !it.locked && it.type !== "link" && it.type !== "frame");
  console.log("묶이지 않은 것", free.map((it) => it.type).join());
  const first = free.find((it) => it.type === "pick");
  const pics = [first.id, free.find((it) => it !== first && it.type !== "style")?.id].filter(Boolean);
  const at = async (id) => { const el = page.locator(`[data-board-item="${id}"]`).first(); return (await el.count()) ? el.boundingBox() : null; };
  console.log("고를 자료", pics.length, JSON.stringify(await at(pics[0])));
  if (!phone) {
    const sel = async (ids) => { await page.keyboard.press("Escape"); for (const [i, id] of ids.entries()) { const b = await at(id); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, i ? {} : {}); if (i === 0 && ids.length > 1) await page.keyboard.down("Shift"); await wait(200); } await page.keyboard.up("Shift"); await wait(300); };
    await sel(pics);
    await shot("2-고름");
    await page.keyboard.press("Control+x"); await wait(600);
    ok("잘라내도 붙이기 전엔 그대로", vis((await row()).items) === n0);
    await shot("3-잘라냄");
    await page.getByRole("button", { name: "새 보드", exact: true }).click(); await wait(1500);
    ok("새 보드 탭", (await tabs()).length === 2);
    await page.keyboard.press("Control+v"); await wait(1500);
    let r = await row();
    ok("붙여 넣기: 새 보드에 2개", vis(r.more[0].items) === 2, vis(r.more[0].items));
    ok("원래 보드에서 2개 빠짐", vis(r.items) === n0 - 2, `${n0}→${vis(r.items)}`);
    const gap = (l, ids) => { const [a, b] = ids.map((id) => { const o = before.items.find((x) => x.id === id); return l.find((it) => it.type === o.type && (o.type === "pick" ? it.pickId === o.pickId : it.w === o.w && it.text === o.text)); }); return [b.x - a.x, b.y - a.y, a.w, b.h].map(Math.round).join(); };
    ok("간격 · 크기 그대로", gap(r.more[0].items, pics) === gap(before.items, pics));
    await shot("4-붙임");
    await page.keyboard.press("Control+z"); await wait(1500);
    r = await row();
    ok("Ctrl+Z: 양쪽 되돌림", vis(r.items) === n0 && vis(r.more[0].items) === 0, `${vis(r.items)} ${vis(r.more[0].items)}`);
    await page.keyboard.press("Control+y"); await wait(1500);
    r = await row();
    ok("Ctrl+Y: 다시 옮김", vis(r.items) === n0 - 2 && vis(r.more[0].items) === 2, `${vis(r.items)} ${vis(r.more[0].items)}`);
    await tab(0);
    await page.keyboard.press("Control+z"); await wait(1500);
    r = await row();
    ok("원래 보드에서도 Ctrl+Z로 되돌림", vis(r.items) === n0 && vis(r.more[0].items) === 0, `${vis(r.items)} ${vis(r.more[0].items)}`);
    // 복사
    await sel(pics.slice(0, 1));
    await page.keyboard.press("Control+c"); await wait(300);
    await tab(1); await page.keyboard.press("Control+v"); await wait(900); await page.keyboard.press("Control+v"); await wait(1200);
    r = await row();
    ok("복사: 원본은 그대로, 두 번 붙이면 두 개", vis(r.items) === n0 && vis(r.more[0].items) === 2, `${vis(r.items)} ${vis(r.more[0].items)}`);
    await tab(0);
    await sel(pics);
  } else {
    await page.locator(`[data-board-item="${pics[0]}"]`).first().evaluate((e) => { e.scrollIntoView({ block: "center", inline: "center" }); e.dispatchEvent(new WheelEvent("wheel", { deltaY: -90, bubbles: true, cancelable: true })); /* 위쪽 확대 막대 밑에서 꺼내요 */ }); await wait(500);
    const b = await at(pics[0]);
    console.log("누를 자리", JSON.stringify(b), await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("[data-board-item]"), [b.x + b.width / 2, b.y + b.height / 2]));
    // 폰: 짧게 = 열기만(글상자 안 생김) · 길게 = 고르기 (D303)
    const px = b.x + b.width / 2, py = b.y + b.height / 2;
    await page.touchscreen.tap(px, py); await wait(900);
    ok("폰: 짧게 누르면 크게 보기만", (await page.locator("[aria-modal=true]").count()) === 1 && !(await page.locator("textarea:visible").count()));
    await page.keyboard.press("Escape"); await wait(600);
    await page.evaluate(async ([x, y]) => { const o = { pointerId: 7, pointerType: "touch", isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: 1 }; const el = document.elementFromPoint(x, y); el.dispatchEvent(new PointerEvent("pointerdown", o)); await new Promise((r) => setTimeout(r, 800)); el.dispatchEvent(new PointerEvent("pointerup", { ...o, buttons: 0 })); }, [px, py]); await wait(600);
  }
  // 새 보드로 보내기
  const had = (await tabs()).length;
  await page.getByRole("button", { name: "보드로 보내기" }).first().click(); await wait(400);
  await shot("5-보내기");
  await page.getByRole("menuitem", { name: /새 보드 만들어/ }).click(); await wait(1500);
  let r = await row();
  const moved = phone ? 1 : 2;
  ok("옮기며 새 보드 만들기", (await tabs()).length === had + 1 && vis(r.more.at(-1).items) === moved && vis(r.items) >= n0 - moved, `${await tabs()} ${vis(r.items)}`);
  const n1 = vis(r.items); // 저절로 놓인 자료까지 저장된 뒤의 수
  await shot("6-옮김");
  if (!phone) {
    await page.keyboard.press("Control+z"); await wait(1500);
    r = await row();
    ok("Ctrl+Z: 만든 보드도 사라짐", (await tabs()).length === had && vis(r.items) === n1 + moved, `${await tabs()} ${vis(r.items)}`);
    await page.keyboard.press("Control+y"); await wait(1500);
    r = await row();
    ok("Ctrl+Y: 다시 생김", (await tabs()).length === had + 1 && vis(r.items) === n1, `${await tabs()} ${vis(r.items)}`);
  }
  // 이름 바꾸기
  await tab((await tabs()).length - 1);
  await page.getByRole("button", { name: /관리$/ }).click(); await wait(300);
  await shot("7-관리");
  await page.getByRole("menuitem", { name: "이름 바꾸기" }).click();
  await page.getByLabel("보드 이름").fill("로고"); await page.keyboard.press("Enter"); await wait(900);
  ok("이름 바꾸기", (await tabs()).at(-1) === "로고", await tabs());
  // 파일로 저장
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "보드 내보내기" }).click()]);
  const file = "board-test.repick"; await dl.saveAs(file);
  console.log("파일", dl.suggestedFilename(), fs.statSync(file).size);
  // 5개 채우기
  while ((await tabs()).length < 5) { await page.getByRole("button", { name: "새 보드", exact: true }).click(); await wait(1000); }
  ok("5개면 [새 보드]가 꺼짐", await page.locator("[data-board-tabs]").getByRole("button", { name: "새 보드", exact: true }).isDisabled());
  await shot("8-다섯");
  const five = await tabs();
  await page.locator("[data-board-tabs] input[type=file]").setInputFiles(file); await wait(1500);
  const ask = page.getByRole("dialog", { name: "지울 보드 고르기" });
  ok("5개면 무엇을 지울지 물음", await ask.isVisible());
  await shot("9-가져오기");
  await ask.getByRole("radio").last().check({ force: true });
  await ask.getByRole("button", { name: "지우고 가져오기" }).click(); await wait(2500);
  r = await row();
  const got = r.more.at(-1);
  ok("가져온 보드", (await tabs()).length === 5 && (await tabs()).at(-1) === "로고 2" && vis(got.items) === moved, `${five} → ${await tabs()}`);
  const src = r.more.find((m) => m.name === "로고");
  ok("같은 자료는 새로 안 만듦", got.items.every((it) => it.type !== "pick" || src.items.some((s) => s.pickId === it.pickId)));
  // 가져온 보드가 움직이는지
  if (!phone) {
    const e = page.getByRole("button", { name: "편집하기" }).first(); if (await e.isVisible().catch(() => false)) await e.click();
    await page.keyboard.press("Escape");
    const it = got.items.find((x) => x.type === "pick"); const b = await at(it.id);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 60, b.y + b.height / 2 + 40, { steps: 5 }); await page.mouse.up(); await wait(900);
    const now = (await row()).more.at(-1).items.find((x) => x.id === it.id);
    ok("가져온 보드의 칸을 끌어 옮김", now.x !== it.x, `${it.x} ${now.x}`);
  }
  await shot("10-가져옴");
  await page.reload(); await wait(3500);
  ok("새로고침해도 그대로", (await tabs()).length === 5 && (await page.locator("[data-board-tabs] [aria-selected=true]").textContent()) === "로고 2", await tabs());
  // 지우고 되돌리기
  await page.getByRole("button", { name: /관리$/ }).click(); await page.getByRole("menuitem", { name: "보드 지우기" }).click(); await wait(1200);
  ok("보드 지우기", (await tabs()).length === 4);
  await page.getByRole("button", { name: "되돌리기", exact: true }).last().click(); await wait(1500);
  ok("지운 보드 되돌리기", (await tabs()).length === 5 && vis((await row()).more.at(-1).items) === moved);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok("화면이 옆으로 안 넘침", wide <= 0, wide);
  ok("오류 없음", !errs.length, errs.slice(0, 4).join("\n"));
} catch (e) { bad++; console.log("❌ 멈춤", String(e).slice(0, 600)); await shot("x-멈춤"); console.log(errs.slice(0, 5)); }
await ctx.close();
console.log(bad ? `실패 ${bad}` : "모두 통과");
process.exit(bad ? 1 : 0);
