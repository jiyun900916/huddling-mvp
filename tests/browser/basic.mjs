import { openKeep, buttons, okSample, openMoru, openSamples } from "./lib.mjs";
const SITE = process.env.SITE || "http://localhost:3000";
import fs from "fs";
const PDF = (() => { // 작은 2쪽 PDF
  const st = (t) => { const s = `BT /F1 40 Tf 60 700 Td (${t}) Tj ET 0.9 0.3 0.3 rg 60 300 300 200 re f`; return `<</Length ${s.length}>>stream\n${s}\nendstream`; };
  const o = ["<</Type/Catalog/Pages 2 0 R>>","<</Type/Pages/Kids[3 0 R 4 0 R]/Count 2>>","<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 5 0 R/Resources<</Font<</F1 7 0 R>>>>>>","<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 6 0 R/Resources<</Font<</F1 7 0 R>>>>>>",st("Hello repick one"),st("Second page"),"<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"];
  let s = "%PDF-1.4\n", off = []; o.forEach((x,i)=>{off.push(s.length); s += `${i+1} 0 obj\n${x}\nendobj\n`;});
  const x = s.length; s += `xref\n0 ${o.length+1}\n0000000000 65535 f \n` + off.map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("") + `trailer<</Size ${o.length+1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return Buffer.from(s);
})();
// ＋ 추가하기 → 자료 추가 창(D327)에 파일 넣고 [프로젝트에 저장]
const addFiles = async (page, files) => { await page.getByRole("button", { name: /추가하기|자료 추가|^담기$/ }).filter({ visible: true }).first().click(); const dlg = page.getByRole("dialog", { name: "자료 추가" }); await dlg.locator("input[type=file]:not([accept])").setInputFiles(files); await dlg.getByRole("button", { name: "자료 담기" }).click(); };
const names = process.argv[2] ? process.argv[2].split(",") : ["safari","iphone","firefox","chrome","edge","android"];
for (const n of names) {
  const { ctx, page, errs } = await openKeep(n, SITE); const ver = "";
  const phone = n === "iphone" || n === "android";
  const out = [];
  let dialogs = []; page.on("dialog", (d) => { dialogs.push(d.message()); d.accept(); });
  const step = async (name, f) => { try { const r = await f(); out.push(["OK", name, r ?? ""]); console.log("STEP", name); /* 📊 실시간 진행 (D198) */ } catch (e) { out.push(["FAIL", name, String(e.message || e).split("\n").slice(0, 3).join(" ").slice(0, 260)]); await page.screenshot({ path: `fail-${n}-${out.length}.png` }).catch(()=>{}); await page.keyboard.press("Escape").catch(()=>{}); } };
  const png = async (text, w = 900, h = 700) => Buffer.from(await page.evaluate(([t,w,h]) => { const c = document.createElement("canvas"); c.width=w; c.height=h; const x=c.getContext("2d"); const q=[...t].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)>>>0; for(let i=0;i<24;i++){x.fillStyle=`hsl(${(q*(i+3))%360} 70% 55%)`; x.fillRect((i%4)*w/4,Math.floor(i/4)*h/6,w/4,h/6);} x.fillStyle="#111"; x.font="80px sans-serif"; x.fillText(t,100,h-100); return c.toDataURL("image/png").split(",")[1]; }, [text,w,h]), "base64");
  const save = async (proj) => { const inp = page.getByLabel("새 프로젝트 이름"); if (await inp.isVisible().catch(()=>false)) await inp.fill(proj); await page.waitForTimeout(1500); await page.getByRole("button", { name: "저장", exact: true }).click(); await page.locator("#pick-memo").waitFor({ state: "detached" }); };
  const db = () => page.evaluate(() => new Promise((ok, no) => { const r = indexedDB.open("repick"); r.onerror = () => no(r.error); r.onsuccess = () => { const q = r.result.transaction("picks").objectStore("picks").getAll(); q.onsuccess = () => { ok(q.result.map((p) => ({ kind: p.kind, url: p.url, memo: p.memo, thumb: p.thumb && p.thumb.type + ":" + p.thumb.size, image: p.image && p.image.type + ":" + p.image.size, file: p.file && p.file.size, text: (p.text || p.docText || "").slice(0, 60) }))); r.result.close(); }; }; }));
  const paste = (sel, o) => page.evaluate(([sel, o]) => { const el = sel ? document.querySelector(sel) : document.body; const dt = new DataTransfer(); if (o.text) dt.setData("text/plain", o.text); if (o.png) { const u = Uint8Array.from(atob(o.png), (c) => c.charCodeAt(0)); dt.items.add(new File([u], "image.png", { type: "image/png" })); } const ev = new Event("paste", { bubbles: true, cancelable: true }); Object.defineProperty(ev, "clipboardData", { value: dt }); el.dispatchEvent(ev); }, [sel, o]);
  const look = async (t) => console.log(t, JSON.stringify(await page.evaluate(async () => { const row = await new Promise((ok) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const q = r.result.transaction("picks").objectStore("picks").getAll(); q.onsuccess = () => { ok(q.result); r.result.close(); }; }; }); const out = []; for (const p of row) { let rd, dec; try { rd = [...new Uint8Array(await p.thumb.slice(0, 12).arrayBuffer())].map((c) => String.fromCharCode(c)).join(""); } catch (e) { rd = String(e); } try { const b = await createImageBitmap(p.thumb); dec = b.width + "x" + b.height; } catch (e) { dec = String(e); } out.push([p.kind, p.thumb?.type, p.thumb?.size, rd, dec, p.previewAt]); } return { out, imgs: [...document.images].filter((i) => i.getClientRects().length).map((i) => [i.naturalWidth, i.src.slice(-6)]) }; })));
  await step("링크 붙여넣기→저장", async () => { await paste(null, { text: "https://nextjs.org/docs" }); await page.locator("#pick-memo").waitFor(); await page.waitForTimeout(3500); await page.locator("#pick-memo").fill("배경 예쁨"); await save("검사용"); return JSON.stringify(await db()); });
  await step("캡처 붙여넣기→저장", async () => { await paste(null, { png: (await png("paste")).toString("base64") }); await page.locator("#pick-memo").waitFor(); await save("검사용"); const d = await db(); if (d.length !== 2) throw Error("n=" + d.length); return d.find((p) => p.kind === "image").image; });
  // D241: 내 프로젝트가 없으면 창 대신 홈 만들기 칸을 써요
  const inline = () => page.getByRole("region", { name: "새 프로젝트 만들기" });
  const dlg = async () => { if (await inline().isVisible().catch(() => false)) { const more = inline().getByRole("button", { name: /더 추가/ }); if (await more.isVisible().catch(() => false)) await more.click(); return; } await page.getByRole("button", { name: "＋ 새 프로젝트 만들기" }).first().click(); };
  const shut = async () => { if (await inline().isVisible().catch(() => false)) { const x = inline().getByRole("button", { name: /빼기$/ }); while (await x.count()) await x.first().click(); return; } await page.getByRole("button", { name: "닫기", exact: true }).last().click(); };
  await step("📋 버튼 (가짜 클립보드: 이미지)", async () => { const p = (await png("clip", 800, 600)).toString("base64"); await page.evaluate((p) => { const u = Uint8Array.from(atob(p), (c) => c.charCodeAt(0)); const it = new ClipboardItem({ "image/png": new Blob([u], { type: "image/png" }) }); Object.defineProperty(navigator.clipboard, "read", { configurable: true, value: async () => [it] }); }, p); await dlg(); await page.getByRole("button", { name: /링크·캡처/ }).click(); await page.getByText("캡처.png").waitFor(); await shut(); });
  await step("📋 버튼 막힘→안내", async () => { await page.evaluate(() => { const no = async () => { throw new DOMException("x", "NotAllowedError"); }; Object.defineProperty(navigator.clipboard, "read", { configurable: true, value: no }); Object.defineProperty(navigator.clipboard, "readText", { configurable: true, value: no }); }); await dlg(); await page.getByRole("button", { name: /링크·캡처/ }).click(); await page.getByText(/아래 칸(에|을 길게 눌러) 링크를 붙여 넣거나/).waitFor(); await shut(); });
  await step("새 프로젝트 추가하기 · 사진", async () => { await dlg(); await page.locator("[data-addways] input[accept='image/*']").setInputFiles({ name: "long.png", mimeType: "image/png", buffer: await png("long", 1170, 5000) }); await page.getByText("long.png").waitFor(); await page.getByLabel("프로젝트 이름").fill("사진함"); await page.getByRole("button", { name: "만들기", exact: true }).click(); await page.waitForURL(/drawer/); const d = await db(); if (d.length !== 3) throw Error("n=" + d.length); await page.goto(SITE); await page.waitForTimeout(2000); });
  await step("끌어다 놓기 (흉내)", async () => { const p = (await png("drop", 640, 480)).toString("base64"); await page.evaluate((p) => { const el = document.querySelector("main"); const dt = new DataTransfer(); const u = Uint8Array.from(atob(p), (c) => c.charCodeAt(0)); dt.items.add(new File([u], "d.png", { type: "image/png" })); for (const t of ["dragenter", "dragover", "drop"]) el.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt })); }, p); await page.locator("#pick-memo").waitFor(); await page.getByRole("button", { name: "닫기", exact: true }).last().click(); });
  await step("새로고침해도 그대로", async () => { await page.reload({ waitUntil: "load" }); await page.waitForTimeout(2500); const d = await db(); if (d.length !== 3) throw Error("n=" + d.length); const imgs = await page.evaluate(() => [...document.images].filter((i) => i.getClientRects().length).map((i) => i.naturalWidth)); if (!imgs.length || imgs.some((w) => !w)) { await look("빈 그림"); await page.waitForTimeout(3000); await look("3초 뒤"); await page.reload(); await page.waitForTimeout(3000); await look("또 새로고침"); } if (!imgs.length || imgs.some((w) => !w)) throw Error("img " + imgs); return "그림 " + imgs.length; });
  if (process.env.SHORT) { for (const o of out) console.log(o.join(' | ')); await ctx.close(); continue; }
  await step("찾기 (초성 ㅂㄱ)", async () => { await page.locator("[data-bigbox] input").first().fill("ㅂㄱ"); await page.getByText(/‘ㅂㄱ’ 1개/).waitFor(); await page.locator("[data-bigbox] input").first().fill(""); });
  await step("새 프로젝트 추가하기 · 문서", async () => { await dlg(); await page.locator("[data-addways] input[multiple]").last().setInputFiles({ name: "견적서.txt", mimeType: "text/plain", buffer: Buffer.from("견적 12만원") }); await page.getByText("견적서.txt").waitFor(); await page.getByLabel("프로젝트 이름").fill("문서함"); await page.getByRole("button", { name: "만들기", exact: true }).click(); await page.waitForURL(/drawer/); const d = (await db()).length; if (d !== 4) throw Error("n=" + d); await page.goto(SITE); await page.waitForTimeout(2000); });
  await step("프로젝트 하나에서 찾기", async () => { await page.getByLabel("찾을 곳").selectOption({ label: "문서함" }); await page.locator("[data-bigbox] input").first().fill("배경"); await page.getByText("‘문서함’에는 해당하는 자료가 없어요").waitFor(); await page.getByRole("button", { name: /전체에서 찾은 1개 보기/ }).click(); await page.getByText(/‘배경’ 1개/).waitFor(); await page.locator("[data-bigbox] input").first().fill(""); });
  const bringBox = () => page.getByRole("dialog", { name: /자료 복사·이동|필요한 자료 담기/ });
  const openBring = async (to = "새") => { await page.getByRole("button", { name: /자료 복사·이동/ }).first().click(); await bringBox().getByRole("heading", { name: "자료 선택" }).waitFor(); if (to === "새") await bringBox().getByRole("tab", { name: "＋ 새 프로젝트" }).click(); await page.waitForTimeout(400); };
  // 홈 복사·이동 창 (D236): 왼쪽 프로젝트 칩 · 오른쪽 [기존 | ＋ 새] · 작업 방식 [복사 | 이동]
  const chip = (name) => bringBox().getByRole("tablist", { name: "자료가 있는 프로젝트" }).getByRole("tab", { name: new RegExp(`^${name} \\d+개`) });
  const source = (name) => ({ click: async () => { await chip(name).click(); await page.waitForTimeout(200); }, count: () => chip(name).count() });
  const left = () => bringBox().locator("section").first();
  const intoOld = async (name) => { await bringBox().getByRole("radio", { name, exact: true }).click(); await page.waitForTimeout(200); };
  await step("프로젝트에 담기 → 새 프로젝트 · 기존 프로젝트", async () => { await openBring(); await source("사진함").click(); await left().getByRole("checkbox").first().click(); await bringBox().getByLabel("새 프로젝트 이름").fill("모음"); await bringBox().getByRole("button", { name: "만들고 복사하기" }).click(); await page.getByText("1개를 ‘모음’에 담았어요").waitFor(); await page.waitForURL(/drawer/, { timeout: 30000 }); await page.waitForTimeout(800); await page.goto(SITE); await page.waitForTimeout(2000); await openBring("기존"); await intoOld("모음"); await source("문서함").click(); await bringBox().getByRole("button", { name: "문서함 모두 선택", exact: true }).click(); await bringBox().getByRole("button", { name: /개 복사하기$|만들고 복사하기$/ }).click(); await page.getByText(/‘모음’에 담았어요/).waitFor(); await page.waitForTimeout(800); const heads = await page.locator("[data-origin] > div > h2").allInnerTexts(); if (heads.join() !== "이 프로젝트 자료,문서함") throw new Error(`제목 ${heads}`); await page.goto(SITE); await page.waitForTimeout(2000); });
  await step("예시 프로젝트 만들기", async () => { await openMoru(page); await page.waitForTimeout(2500); const imgs = await page.evaluate(() => [...document.images].filter((i) => i.getClientRects().length).map((i) => i.naturalWidth)); return "그림 " + imgs.length + " 빈 것 " + imgs.filter((w) => !w).length; });
  await page.screenshot({ path: `proj-${n}.png` });
  await step("⋮ 올렸을 때만 · 폰은 꾹", async () => {
    const card = page.locator("[data-pick-id]").filter({ has: page.locator("img") }).first(); await card.scrollIntoViewIfNeeded(); await page.mouse.move(2, 2); await page.waitForTimeout(400);
    const seen = () => card.getByRole("button", { name: "자료 메뉴" }).evaluate((e) => +getComputedStyle(e).opacity);
    if (await seen()) throw Error("가만히 있는데 보여요");
    const menu = page.getByRole("menu", { name: "자료 메뉴" });
    if (!phone) { await card.hover(); await page.waitForTimeout(400); if ((await seen()) !== 1) throw Error("올려도 안 보여요"); await page.screenshot({ path: `dots-${n}.png` }); await card.getByRole("button", { name: "자료 메뉴" }).click(); await menu.waitFor(); }
    else {
      const b = await card.boundingBox(); const at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      // 손가락 흉내: 대기 → (밀기) → 떼기
      const finger = (type, p) => card.evaluate((el, [type, p]) => { const e = new Event(type, { bubbles: true, cancelable: true }); const t = { clientX: p.x, clientY: p.y }; Object.defineProperty(e, "touches", { value: type === "touchend" ? [] : [t] }); el.querySelector("img").dispatchEvent(e); return e.defaultPrevented; }, [type, p]);
      await finger("touchstart", at); await finger("touchmove", { x: at.x - 40, y: at.y }); await page.waitForTimeout(700); await finger("touchend", at); if (await menu.isVisible()) throw Error("밀었는데 메뉴가 열려요");
      await finger("touchstart", at); await page.waitForTimeout(700); await menu.waitFor(); if (!(await finger("touchend", at))) throw Error("손을 떼면 사진도 열려요"); await page.screenshot({ path: `dots-${n}.png` });
    }
    await page.keyboard.press("Escape"); await menu.waitFor({ state: "detached" });
  });
  await step("PDF 올리기·첫 쪽 그림", async () => { await page.getByRole("button", { name: /^문서/ }).first().click(); await page.waitForTimeout(500); await addFiles(page, { name: "검사.pdf", mimeType: "application/pdf", buffer: PDF }); await page.waitForTimeout(6000); const d = (await db()).filter((p) => p.kind === "file" && p.file === PDF.length); if (!d.length) throw Error("no pdf"); if (!d[0].thumb) throw Error("no thumb " + JSON.stringify(d[0])); await page.screenshot({ path: `doc-${n}.png` }); return d[0].thumb; });
  await step("가로 넘침", async () => { const w = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (w > 0) throw Error("넘침 " + w); });
  await step("📅 일정", async () => { await page.getByRole("tab", { name: /일정/ }).click(); await page.waitForTimeout(1500); await page.screenshot({ path: `plan-${n}.png` }); });
  await step("일정 · 보드에 다녀와도 레퍼런스가 보임", async () => {
    await page.getByRole("tab", { name: /^(\S+ )?자료$/ }).click(); await page.getByRole("group", { name: "자료 종류로 보기" }).getByRole("button", { name: /^전체/ }).first().click(); /* 일정의 업무 탭 [전체]와 헷갈리지 않게 (D385) */ // 왼쪽 메뉴 [전체 자료]와 헷갈리지 않게 main 안에서 (2026-12-25) · 앞에서 📄 문서를 골라 뒀어요
    const refs = page.getByRole("region", { name: "레퍼런스", exact: true });
    for (const t of [/일정/, /보드/]) {
      await page.getByRole("tab", { name: t }).click(); await page.waitForTimeout(1200);
      await page.getByRole("tab", { name: /^(\S+ )?자료$/ }).click(); await page.waitForTimeout(1200);
      if (!(await refs.locator("[data-pick-id]").count())) throw new Error("레퍼런스가 비어 보여요 " + t);
    }
    await refs.scrollIntoViewIfNeeded(); await page.waitForTimeout(800); await page.screenshot({ path: `back-${n}.png` });
    return (await refs.locator("[data-pick-id]").count()) + "장";
  });
  await step("🗺️ 보드 열기", async () => { await page.getByRole("tab", { name: /보드/ }).click(); await page.locator("[data-board-item]").first().waitFor(); await page.waitForTimeout(1500); await page.screenshot({ path: `board-${n}.png` }); return (await page.locator("[data-board-item]").count()) + "칸"; });
  const ed = page.getByRole("button", { name: "편집하기" }).first(); if (await ed.isVisible()) await ed.click();
  await step("🧹 자동 정리 하고 취소", async () => {
    const spots = () => page.locator('[data-board-type="frame"]').count();
    const was = await spots(); await page.getByRole("button", { name: "자동 정리" }).click(); await page.getByRole("menuitem", { name: /^그리드/ }).click(); await page.waitForTimeout(1500); await page.screenshot({ path: `tidy-${n}.png` });
    const now = await spots(); if (now < was + 3) throw Error(`구역 ${was} → ${now}`);
    await page.getByRole("toolbar", { name: /막대/ }).getByRole("button", { name: "취소" }).click(); await page.waitForTimeout(900);
    if ((await spots()) !== was) throw Error("안 되돌아가요"); return `구역 ${now}개`;
  });
  const stick = page.getByRole("button", { name: /^꾸미기 · 이미지/ }).first();
  const openDock = async () => { await page.keyboard.press("Escape"); await page.waitForTimeout(300); for (let z = page.getByRole("button", { name: "나중에" }); await z.count(); ) { await z.first().click(); await page.waitForTimeout(200); } if ((await stick.getAttribute("tabindex").catch(() => "-1")) === "-1" || !(await stick.isVisible().catch(() => false))) { await page.getByRole("button", { name: /도구 막대|선택 \(V\)/ }).first().click(); await page.waitForTimeout(700); } await stick.click(); await page.getByRole("menuitemradio", { name: "스티커" }).click(); await page.waitForTimeout(500); };
  await step("스티커 붙이고 글 고치기", async () => { await openDock(); await page.locator("[data-dock-panel]").getByRole("button", { name: "마감 D-day 달력 붙이기" }).click(); await page.waitForTimeout(700); for (let z = page.getByRole("button", { name: "나중에" }); await z.count(); ) { await z.first().click(); await page.waitForTimeout(200); } await page.keyboard.press("Escape"); await page.waitForTimeout(400); const w = page.locator('[data-board-type="sticker"] [data-word="1"]').last(); if (phone) { const x = page.getByRole("button", { name: /접기|숨기기|닫기/ }).last(); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300); await w.evaluate((e) => { const it = e.closest("[data-board-item]"); let p = it.parentElement; while (p && p !== document.body) { p.scrollTop = 0; p = p.parentElement; } }); await w.evaluate((e) => scrollBy(0, e.getBoundingClientRect().y - 330)); await page.waitForTimeout(500); } const b = await w.boundingBox(); const [px, py] = [b.x + b.width / 2, b.y + b.height / 2]; /* 폰은 확대 단추 밑에 놓일 수 있어요 → 가려졌으면 키보드(Enter)로 */ if (await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest("[data-board-type=sticker]"), [px, py])) await page.mouse.click(px, py); else await page.locator('[data-board-type="sticker"]').last().evaluate((e) => (e.matches("[tabindex]") ? e : e.querySelector("[tabindex]") ?? e.closest("[tabindex]")).focus()).then(() => page.keyboard.press("Enter")); await page.waitForTimeout(500); await page.screenshot({ path: `word-${n}.png` }); await page.locator('input[data-spot="1"]').fill("D-9"); const done = page.getByRole("button", { name: "완료", exact: true }); if (phone) await done.last().click(); else await page.keyboard.press("Enter"); await page.waitForTimeout(1300); const t = await page.locator('[data-board-type="sticker"] [data-word="1"] text').last().textContent(); if (t !== "D-9") throw Error(t); });
  await step("내 글꼴 · 내 스티커 넣기", async () => { if (!(await page.locator("[data-dock-panel]").isVisible())) await openDock(); await page.getByRole("tab", { name: "내 것" }).click(); await page.waitForTimeout(300); await page.locator("[data-dock-panel] input[type=file]").first().setInputFiles([{ name: "myfont.ttf", mimeType: "font/ttf", buffer: fs.readFileSync(["C:/Windows/Fonts/georgia.ttf", "/System/Library/Fonts/Supplemental/Georgia.ttf", "/usr/share/fonts/truetype/google-fonts/ofl/dmsans/DMSans[opsz,wght].ttf"].find((f) => fs.existsSync(f))) }, { name: "logo.png", mimeType: "image/png", buffer: await png("logo", 300, 300) }]); await page.waitForTimeout(2500); const c = await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const q = r.result.transaction("assets").objectStore("assets").getAll(); q.onsuccess = () => { ok(q.result.map((a) => a.kind + ":" + a.blob?.size)); r.result.close(); }; }; })); await page.screenshot({ path: `mine-${n}.png` }); if (c.length !== 2) throw Error(JSON.stringify(c)); return c.join(); });
  await page.keyboard.press("Escape");
  await step("보드를 이미지로", async () => { const btn = page.getByRole("button", { name: /^이미지로 내보내기$/ }).first(); await page.locator("[data-dock-panel]").waitFor({ state: "hidden", timeout: 800 }).catch(async () => { await page.mouse.click(200, 5); }); await btn.click(); await page.getByAltText("보드 미리보기").waitFor({ timeout: 60000 }); await page.waitForTimeout(800); const [d] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.getByRole("dialog").filter({ has: page.getByAltText("보드 미리보기") }).getByRole("button", { name: "이미지 저장" }).click().then(() => okSample(page))]); await d.saveAs(`shot-${n}.png`); const share = await page.getByRole("button", { name: /공유/ }).count(); await page.getByRole("button", { name: "닫기" }).last().click(); return fs.statSync(`shot-${n}.png`).size + " 공유버튼 " + share; });
  await step("상세 정보 접기 · 편집 끝내기 · 저장 실패 안내 (D158)", async () => {
    await page.keyboard.press("Escape"); await page.evaluate(() => scrollTo(0, 0));
    const info = page.locator("#project-details"); if (await info.count()) throw Error("보드에서 펼쳐져 있어요");
    await page.getByRole("button", { name: "상세 정보 펼치기" }).click(); await info.waitFor(); await page.getByRole("button", { name: "상세 정보 접기" }).click(); await info.waitFor({ state: "detached" });
    const end = page.getByRole("button", { name: "편집 끝내기" }), start = page.getByRole("button", { name: "편집하기" }).first();
    if (await end.count()) await end.click(); await start.click(); await end.waitFor();
    await page.evaluate(() => { window.__put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { if (this.name === "boards") throw new DOMException("full", "QuotaExceededError"); return window.__put.apply(this, a); }; });
    await page.getByRole("button", { name: "자동 정리" }).click(); await page.getByRole("menuitem", { name: /^그리드/ }).click();
    const alert = page.getByRole("alert").filter({ hasText: "저장하지 못했어요" }); await alert.waitFor();
    await page.evaluate(() => { IDBObjectStore.prototype.put = window.__put; }); await alert.getByRole("button", { name: "다시 시도" }).click(); await alert.waitFor({ state: "detached" });
    await end.click(); return "접힘 · 다시 저장됨";
  });
  await step("도형 · 마스크 · 편집 전에 지우기 · × · 지우개 (D160 ~ D164)", async () => {
    const must = (ok, why) => { if (!ok) throw new Error(why); };
    const phone = !!page.viewportSize() && page.viewportSize().width < 640, hit = (l) => (phone ? l.tap() : l.click()), W = (t = 500) => page.waitForTimeout(t);
    const T = (t) => page.locator(`[data-board-type="${t}"]`), end = page.getByRole("button", { name: "편집 끝내기" }), start = page.getByRole("button", { name: "편집하기" }).first();
    const later = async () => { for (let z = page.getByRole("button", { name: "나중에" }); await z.count(); ) { await z.first().click(); await W(200); } };
    await page.evaluate(() => scrollTo(0, 0)); if (!(await end.count())) await start.click(); await end.waitFor(); await W();
    const open = async () => { if (phone) { if (!(await page.getByRole("button", { name: "도형 목록" }).count())) await page.locator('[role=toolbar] [data-cell] button[tabindex="0"]').first().tap(); /* 마우스로 그리다 막대 위를 지나면 이미 펼쳐져 있어요 */ await W(700); } else await page.getByRole("toolbar", { name: "편집 도구" }).hover(); };
    const n0 = await T("shape").count(), picks = await T("pick").count();
    await open(); await hit(page.getByRole("button", { name: "도형 목록" })); await W(); await hit(page.getByRole("menuitemradio", { name: "다각형" })); await W();
    // 레이어 단추 아래 · 도구 막대 위에 다 보이는 사진 하나
    // 폰은 예시 보드 배치에 따라 첫 화면에 다 보이는 사진이 없을 수 있어요 → 조금씩 내려서 다시 찾아요
    const find = () => page.evaluate(() => { const v = document.querySelector('[role=region][aria-label="보드"]').getBoundingClientRect(); return [...document.querySelectorAll('[data-board-type="pick"]')].findIndex((e) => { const b = e.getBoundingClientRect(); return e.querySelector("img") && b.width > 25 && b.height > 25 && b.top > v.top + 50 && b.left > v.left && b.right < v.right - (innerWidth < 640 ? 80 : 0) /* 폰은 떠 있는 R 단추 밑을 피해요 */ && b.bottom < innerHeight - 140; }); }); // 도구 막대(아래 약 70px) 위 · 예시 안내 줄이 단추로 조금 높아져서 160 → 140 (2026-12-24)
    let spot = await find(); for (let k = 0; spot < 0 && k < 4; k++) { await page.evaluate(() => scrollBy(0, 160)); await W(400); spot = await find(); }
    must(spot >= 0, "보이는 사진이 없어요"); const photo = T("pick").nth(spot), q = await photo.boundingBox();
    await page.mouse.move(q.x + 6, q.y + 6); await page.mouse.down(); await page.mouse.move(q.x + q.width - 6, q.y + q.height - 6, { steps: 6 }); await page.mouse.up(); await W(700); await later();
    must((await T("shape").count()) === n0 + 1, "다각형이 안 그려졌어요");
    const d = await T("shape").last().locator("path").first().getAttribute("d"); must((d.match(/[ML]/g) ?? []).length === 5, "오각형이 아니에요");
    await page.getByRole("button", { name: "마스크", exact: true }).click(); await W(); must((await T("shape").count()) === n0, "마스크가 안 씌워졌어요");
    await page.getByRole("button", { name: "마스크 풀기" }).click(); await W(); must((await T("shape").count()) === n0 + 1, "마스크가 안 풀려요");
    await end.click(); await W(); const edge = () => T("shape").last().locator("path").first().evaluate((el) => { const p = el.getPointAtLength(el.getTotalLength() * 0.1).matrixTransform(el.getScreenCTM()); return { x: p.x, y: p.y }; }), s = await edge(); // 도형이 작으면(23px) 안쪽은 비어 있어서, 테두리 위를 정확히 눌러요
    // 폰은 길게 눌러 골라요 (D303: 짧게 누르면 원래 하던 일) → 누른 채 0.7초
    if (phone) { await page.mouse.move(s.x, s.y); await page.mouse.down(); await W(700); await page.mouse.up(); } else await page.mouse.click(s.x, s.y);
    await W(); must(await end.isVisible(), "편집 전에 도형이 안 골라져요");
    await hit(page.getByRole("button", { name: /다각형 도형 삭제$/ }).first()); await W(); must((await T("shape").count()) === n0, "× 로 안 지워져요");
    await page.keyboard.press("Control+z"); await W(); must((await T("shape").count()) === n0 + 1, "되돌리기가 안 돼요");
    await page.keyboard.press("Escape"); await page.keyboard.press("e"); await W(); const e = await edge();
    await (phone ? page.touchscreen.tap(e.x, e.y) : page.mouse.click(e.x, e.y)); await W(); must((await T("shape").count()) === n0, "지우개로 안 지워져요"); must((await T("pick").count()) === picks, "사진이 지워졌어요");
    await page.keyboard.press("Escape"); await end.click(); await W(); const r = await photo.boundingBox();
    await (phone ? page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2) : page.mouse.click(r.x + r.width / 2, r.y + r.height / 2)); await W(900); must(await page.getByRole("dialog", { name: "크게 보기" }).count(), "자료가 바로 닫혀요"); await page.keyboard.press("Escape"); await W();
    return "오각형 · 마스크 · × · 지우개 · 크게 보기";
  });
  await step("면 나누기 · 한 변만 지우기 (D165 · D166)", async () => {
    const must = (ok, why) => { if (!ok) throw new Error(why); };
    const phone = !!page.viewportSize() && page.viewportSize().width < 640, hit = (l) => (phone ? l.tap() : l.click()), W = (t = 500) => page.waitForTimeout(t);
    const S = page.locator('[data-board-type="shape"]'), end = page.getByRole("button", { name: "편집 끝내기" }), dock = () => page.locator("[role=toolbar] [data-cell] button");
    const open = async () => { if (phone) { if (!(await page.getByRole("button", { name: "도형 목록" }).count())) await page.locator('[role=toolbar] [data-cell] button[tabindex="0"]').first().tap(); /* 마우스로 그리다 막대 위를 지나면 이미 펼쳐져 있어요 */ await W(700); } else await page.getByRole("toolbar", { name: "편집 도구" }).hover(); };
    const at = async (x, y) => { await (phone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)); await W(); };
    await page.evaluate(() => scrollTo(0, 0)); await page.getByRole("button", { name: "편집하기" }).first().click(); await end.waitFor(); await W();
    const n0 = await S.count(), v = await page.getByRole("region", { name: "보드" }).boundingBox(), [x, y] = [v.x + 20, v.y + 58];
    for (const [name, dx, dy] of [["네모", 0, 0], ["동그라미", 35, 25]]) {
      await open(); await hit(page.getByRole("button", { name: "도형 목록" })); await W(); await hit(page.getByRole("menuitemradio", { name })); await W();
      await page.evaluate(() => getSelection().removeAllRanges());
      await page.mouse.move(x + dx, y + dy); await page.mouse.down(); await page.mouse.move(x + dx + 70, y + dy + 60, { steps: 6 }); await page.mouse.up(); await W(700);
    }
    must((await S.count()) === n0 + 2, "도형 둘이 안 그려졌어요");
    await page.keyboard.press("Escape"); await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press("Control+a"); await W();
    await hit(page.getByRole("button", { name: "면 나누기" })); await W(700);
    const faces = page.locator("[data-face]"), f0 = await faces.count(); must(f0 === n0 + 3, `면이 ${f0}개예요`);
    await page.locator("[data-wall] path").first().evaluate((e) => e.scrollIntoView({ block: "center" })); await W(400); // 폰: 점선이 화면 아래에 있을 수 있어요
    const spot = await page.locator("[data-wall] path").first().evaluate((e) => { const p = e.getPointAtLength(e.getTotalLength() * 0.4), m = e.getScreenCTM(); return [p.x * m.a + m.e, p.y * m.d + m.f]; });
    await at(...spot); must((await faces.count()) === f0 - 1, "선을 눌러도 안 합쳐져요");
    await hit(page.getByRole("button", { name: /^적용/ })); await W(700); must((await S.count()) === f0 - 1, "적용이 안 돼요");
    await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press("Control+z"); await W(); must((await S.count()) === n0 + 2, "되돌리기가 안 돼요");
    await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await W(); await open(); await hit(page.getByRole("button", { name: "그리기 도구 목록" })); await W(); await hit(page.getByRole("menuitemradio", { name: /^지우개/ })); await W(700); if (phone) await open();
    // 폰: 보드 위쪽 빈 곳을 눌러 도구판을 닫아요. 열린 옵션판에 안 겹치게 화면을 조금 내려서 (D177 뒤 보드가 위로 올라옴)
    const away = async () => { await page.evaluate(() => scrollBy(0, 200)); await W(300); const r = await page.getByRole("region", { name: "보드" }).boundingBox(); await at(r.x + r.width / 2, r.y + 22); };
    await hit(page.getByRole("button", { name: "한 변만" })); await W(); if (phone) await away();
    const box = S.nth(n0), b = await box.boundingBox(); await at(b.x + 2, b.y + b.height / 2);
    const d = await box.locator("path").first().getAttribute("d"); must(!/Z/.test(d) && (await S.count()) === n0 + 2, "한 변만 안 지워져요");
    await open(); await hit(page.getByRole("button", { name: "통째로" })); await W(); if (phone) await away();
    await page.keyboard.press("Escape"); for (let i = 0; i < 3; i++) { await page.keyboard.press("Control+z"); await W(300); } must((await S.count()) === n0, "모두 되돌리기가 안 돼요");
    await end.click(); await W();
    return `${f0}면 · 합치기 · 적용 · 되돌리기 · 한 변만`;
  });
  await step("💧 스포이드", async () => ((await page.evaluate(() => "EyeDropper" in window)) ? "됨" : "브라우저에 없음 (버튼 숨김)"));
  const dump = () => page.evaluate(() => new Promise((ok) => { const q = indexedDB.open("repick"); q.onsuccess = async () => { const db = q.result; const all = (n) => new Promise((r) => { const a = db.transaction(n).objectStore(n).getAll(); a.onsuccess = () => r(a.result); }); const [d, p, b, s] = await Promise.all(["drawers", "picks", "boards", "settings"].map(all)); const pics = await Promise.all(p.filter((x) => !x.deletedAt).map(async (x) => ({ id: x.id, in: x.drawerIds, kind: x.kind, stage: x.stage, memo: x.memo, taskId: x.taskId ?? null, from: x.fromName ?? null, bytes: x.image ?? x.file ?? x.thumb ? await (x.image ?? x.file ?? x.thumb).arrayBuffer().then((z) => z.byteLength, () => -2) : -1 }))); db.close(); ok({ d: d.filter((x) => !x.deletedAt).map((x) => ({ id: x.id, name: x.name, status: x.status ?? null })), p: pics, b, s: s.filter((x) => x.key.startsWith("schedule:")) }); }; }));
  await step("담기: 통째로 · 여러 개를 하나로 · 진행 중에 더하기", async () => {
    const must = (ok, why) => { if (!ok) throw new Error(why); };
    await page.goto(SITE); await page.waitForTimeout(2500);
    const before = await dump();
    must(!before.p.some((p) => p.bytes === -2), "저장된 그림이 깨졌어요 (D130)");
    const src = before.d.find((d) => /^예시/.test(d.name)); const inside = (x, id) => x.p.filter((p) => p.in.includes(id));
    await openBring(); await source(src.name).click(); await bringBox().getByRole("button", { name: `${src.name} 모두 선택`, exact: true }).click(); await bringBox().getByRole("checkbox", { name: /보드 · 일정/ }).check();
    await bringBox().getByLabel("새 프로젝트 이름").fill(`${src.name} 복사본`); // D236: 이름은 직접 적어요
    await bringBox().getByRole("button", { name: "만들고 복사하기" }).click();
    await page.getByText(`‘${src.name} 복사본’에 담았어요`).waitFor(); await page.waitForTimeout(800);
    let now = await dump(); const twin = now.d.find((d) => d.name === `${src.name} 복사본`); const a = inside(before, src.id), b = inside(now, twin.id);
    must(b.length === a.length && !b.some((p) => a.some((q) => q.id === p.id)), `자료 ${a.length} → ${b.length}`);
    must(JSON.stringify(b.map((p) => p.bytes).sort()) === JSON.stringify(a.map((p) => p.bytes).sort()), "그림 크기가 달라요");
    const ba = before.b.find((x) => x.drawerId === src.id), bb = now.b.find((x) => x.drawerId === twin.id);
    must(bb && bb.items.length === ba.items.length && bb.items.filter((i) => i.type === "pick").every((i) => b.some((p) => p.id === i.pickId)), "보드가 원본 자료를 가리켜요");
    const sa = before.s.find((x) => x.key === `schedule:${src.id}`), sb = now.s.find((x) => x.key === `schedule:${twin.id}`);
    must(sb && sb.value.tasks.length === sa.value.tasks.length && !sb.value.tasks.some((t) => sa.value.tasks.some((u) => u.id === t.id)), "일정이 안 맞아요");
    must(b.filter((p) => p.taskId).length === a.filter((p) => p.taskId).length && b.every((p) => !p.taskId || sb.value.tasks.some((t) => t.id === p.taskId)), "자료와 일정 연결");
    must(JSON.stringify([inside(now, src.id), now.b.find((x) => x.drawerId === src.id), now.s.find((x) => x.key === sa.key)]) === JSON.stringify([a, ba, sa]), "원본이 바뀌었어요");
    // 두 프로젝트를 하나로: 하나는 전체, 하나는 시안만
    await page.goto(SITE); await page.waitForTimeout(2500); await openBring();
    await source(src.name).click(); await bringBox().getByRole("button", { name: `${src.name} 모두 선택`, exact: true }).click(); await source(twin.name).click(); await bringBox().getByRole("button", { name: `${twin.name} 시안 모두 선택`, exact: true }).click();
    await bringBox().getByLabel("새 프로젝트 이름").fill("합친 것"); await bringBox().getByRole("button", { name: "만들고 복사하기" }).click(); await page.getByText(/‘합친 것’에 담았어요/).waitFor(); await page.waitForTimeout(1200);
    now = await dump(); const x = now.d.find((d) => d.name === "합친 것"), mix = inside(now, x.id), plans = a.filter((p) => p.stage === "confirm").length;
    must(now.d.length === before.d.length + 2, "프로젝트가 하나만 생겨야 해요");
    must(mix.length === a.length + plans && mix.filter((p) => p.from === twin.name).length === plans && mix.filter((p) => p.from === src.name).length === a.length, "원래 프로젝트 이름");
    let heads = []; for (let i = 0; i < 16 && heads.length < 2; i++) { heads = await page.locator("[data-origin] > div > h2").allInnerTexts(); if (heads.length < 2) await page.waitForTimeout(500); } if (heads.length < 2) await page.screenshot({ path: `merge-title-${n}.png`, fullPage: true }); must(heads.length === 2 && heads.includes(src.name) && heads.includes(twin.name), `제목 ${heads}`);
    await page.getByRole("group", { name: "자료 종류로 보기" }).getByRole("button", { name: /시안/ }).click(); await page.waitForTimeout(500); must((await page.locator("[data-origin]").count()) === 2, "시안에도 제목");
    // 진행 중인 프로젝트에 하나만 더하기: 꾸민 보드 · 있던 자료는 그대로, 되돌리면 처음처럼. 한 번 가져온 것은 다시 안 나와요
    const boardWas = now.b.find((z) => z.drawerId === twin.id).items.length;
    await page.goto(SITE); await page.waitForTimeout(2500); await openBring("기존"); await intoOld(twin.name); await page.waitForTimeout(300);
    must((await source(src.name).count()) === 0, "이미 가져온 자료는 안 나와야 해요");
    await source("사진함").click(); await left().getByRole("checkbox").first().click(); await bringBox().getByRole("button", { name: "1개 복사하기" }).click(); await page.getByText(/1개를 .*담았어요/).waitFor(); await page.waitForTimeout(300);
    now = await dump(); must(inside(now, twin.id).length === b.length + 1 && now.b.find((z) => z.drawerId === twin.id).items.length === boardWas + 2, "진행 중인 프로젝트에 더하기");
    await page.getByRole("button", { name: /되돌리기/ }).click(); await page.waitForTimeout(900); now = await dump(); must(inside(now, twin.id).length === b.length, "더한 것 되돌리기");
    return `자료 ${b.length} · 보드 ${bb.items.length}칸 · 일정 ${sb.value.tasks.length}`;
  });
  await step("완료한 프로젝트: 넣기 전에 묻기 · 취소 · 되돌리기", async () => {
    const dump2 = async () => { const now = await dump(); const d = now.d.find((z) => z.name === "모음"); return { d, n: now.p.filter((p) => p.in.includes(d.id)).length }; };
    const same = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${a} (${b}여야 해요)`); };
    const { d, n: count } = await dump2();
    await page.goto(SITE + "/drawer/" + d.id); await page.getByRole("button", { name: /^진행 상태:/ }).click(); await page.getByRole("menuitemradio", { name: "완료", exact: true }).click(); await page.waitForTimeout(500);
    const ask = page.getByRole("alertdialog", { name: "완료한 프로젝트인데 넣을까요?" });
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    // 1) 추가하기로 파일 넣기 → Esc로 취소하면 아무것도 안 바뀌어요
    await addFiles(page, { name: "a.png", mimeType: "image/png", buffer: png });
    await ask.waitFor(); await page.keyboard.press("Escape"); await ask.waitFor({ state: "detached" }); await page.waitForTimeout(400);
    let now = await dump2(); same(now.n, count, "취소하면 자료 수"); same(now.d.status, "done", "취소하면 상태");
    // 2) 담기 창: [취소]는 창으로 돌아오고, [넣기]는 진행 중으로 바꾼 뒤 담고, 되돌리면 완료로
    await page.goto(SITE); await page.waitForTimeout(2000); await openBring("기존"); await intoOld(d.name); await page.waitForTimeout(300);
    await left().getByRole("checkbox").first().click();
    const go = bringBox().getByRole("button", { name: "1개 복사하기" }); await go.click(); await ask.waitFor(); await page.waitForTimeout(300); await page.screenshot({ path: `done-ask-${n}.png` });
    await ask.getByRole("button", { name: "취소" }).click(); if (!(await go.isEnabled())) throw new Error("취소하면 창이 그대로여야 해요");
    await go.click(); await ask.getByRole("button", { name: "진행 중으로 바꾸고 추가" }).click(); await page.getByText(/1개를 .*담았어요/).waitFor(); await page.waitForTimeout(300);
    now = await dump2(); same(now.n, count + 1, "넣으면 자료 수"); same(now.d.status, "doing", "넣으면 상태");
    await page.getByRole("button", { name: /되돌리기/ }).click(); await page.waitForTimeout(900); now = await dump2(); same(now.n, count, "되돌리면 자료 수"); same(now.d.status, "done", "되돌리면 상태");
    // 3) 보류 · 미완성 마무리는 묻지 않아요
    await page.goto(SITE + "/drawer/" + d.id); await page.getByRole("button", { name: /^진행 상태:/ }).click(); await page.getByRole("menuitemradio", { name: "보류", exact: true }).click(); await page.waitForTimeout(500);
    await addFiles(page, { name: "b.png", mimeType: "image/png", buffer: png }); await page.waitForTimeout(1500);
    now = await dump2(); same(now.n, count + 1, "보류면 바로 들어가요"); same(now.d.status, "hold", "보류 상태 그대로");
    await page.goto(SITE); await page.waitForTimeout(2000);
  });
  await step("필름통에 보일 것 고르기", async () => {
    const can = page.locator("section[id^=shelf-]", { has: page.getByRole("heading", { name: "모음", exact: true }) });
    const open = async () => { await page.goto(SITE); await page.waitForTimeout(1500); await can.getByRole("link", { name: "모음 프로젝트 열기" }).first().click(); await page.waitForURL(/drawer/); await page.getByRole("button", { name: /^상세 정보/ }).first().waitFor(); const ex = page.getByRole("button", { name: "상세 정보 펼치기" }); if (await ex.count()) await ex.first().click(); await page.getByRole("button", { name: "프로젝트 정보 수정" }).click(); return page.getByRole("dialog", { name: /프로젝트 정보/ }); };
    const text = async () => { await page.goto(SITE); await page.waitForTimeout(1500); return can.innerText(); };
    let d = await open(); const items = () => d.getByRole("group", { name: "필름통에 보일 것" });
    await items().getByRole("checkbox", { name: /자료 수/ }).click(); await d.getByRole("button", { name: "저장" }).click(); await page.waitForTimeout(500);
    if (!phone && !/보류/.test(await text())) throw new Error("상태가 보여야 해요"); if (!phone && !/자료\s*\d+개/.test(await text())) throw new Error("자료 수가 보여야 해요");
    d = await open(); for (const c of await items().getByRole("checkbox", { checked: true }).all().then((x) => x.reverse())) await c.click(); await d.getByRole("button", { name: "저장" }).click(); await page.waitForTimeout(500);
    if (/보류|자료\s*\d+개/.test(await text())) throw new Error("모두 끄면 이름만 보여야 해요");
    if ((await dump()).d.find((z) => z.name === "모음").status !== "hold") throw new Error("꺼도 상태는 남아야 해요");
  });
  await step("펼친 줄에도 연필 (D137)", async () => {
    const must = (ok, why) => { if (!ok) throw new Error(why); };
    await page.goto(SITE); await page.waitForTimeout(1500);
    const row = page.getByRole("region", { name: "모음 프로젝트", exact: true }), pen = row.getByRole("button", { name: /프로젝트 정보 (수정|고치기|적기)/ }), dlg = page.getByRole("dialog", { name: /프로젝트 정보/ });
    await row.scrollIntoViewIfNeeded(); must((await pen.count()) === (phone ? 0 : 1), "접힌 줄은 필름통 연필만");
    await row.getByRole("button", { name: "모음 펼치기", exact: true }).click(); await page.waitForTimeout(300); must((await pen.count()) === 1, "펼친 줄에 연필 하나"); await page.screenshot({ path: `look-${n}.png` });
    await pen.click(); await dlg.waitFor(); await dlg.getByRole("button", { name: "닫기", exact: true }).click(); await dlg.waitFor({ state: "detached" });
    await row.getByRole("button", { name: "모음 접기", exact: true }).click();
    // 사파리는 접은 게 저장되기 전에 다음 단계가 새로 고침하면 펼친 채로 남아요 → 접힌 걸 확인하고 저장될 틈을 줘요 (D198)
    await row.getByRole("button", { name: "모음 펼치기", exact: true }).waitFor(); await page.waitForTimeout(1000);
  });
  await step("프로젝트 색 고르기 · 색 만들기", async () => {
    const can = page.locator("section[id^=shelf-]", { has: page.getByRole("heading", { name: "모음", exact: true }) }).locator(".group\\/can");
    const fold = async () => { const f = page.getByRole("region", { name: "모음 프로젝트", exact: true }).getByRole("button", { name: "모음 접기", exact: true }); if (await f.count()) { await f.click(); await page.waitForTimeout(800); } };
    const open = async () => { await page.goto(SITE); await page.waitForTimeout(1500); await fold(); await can.getByRole("link").first().click(); await page.waitForURL(/drawer/); await page.getByRole("button", { name: /^상세 정보/ }).first().waitFor(); const ex = page.getByRole("button", { name: "상세 정보 펼치기" }); if (await ex.count()) await ex.first().click(); await page.getByRole("button", { name: "프로젝트 정보 수정" }).click(); return page.getByRole("dialog", { name: /프로젝트 정보/ }); };
    // 저장이 늦게 끝나는 브라우저(사파리)도 있어서, 원하는 색이 나올 때까지 몇 번 다시 봐요 (D198)
    const bg = async (want) => { let c = ""; for (let i = 0; i < 4; i++) { await page.goto(SITE); await page.waitForTimeout(1500 + i * 700); c = await can.evaluate((el) => getComputedStyle(el).backgroundColor); if (!want || c === want) break; } return c; };
    const must = (ok, why) => { if (!ok) throw new Error(why); };
    const row = (name) => d.getByRole("group", { name: `${name} 색`, exact: true }); const colors = async (name) => (await row(name).getByRole("button", { name: /번째 색/ }).evaluateAll((l) => l.map((b) => b.getAttribute("aria-label").split(" ").pop()))).join();
    const dragTo = async (a, b) => { await a.scrollIntoViewIfNeeded(); const [p, q] = [await a.boundingBox(), await b.boundingBox()]; await page.mouse.move(p.x + 12, p.y + 12); await page.mouse.down(); await page.mouse.move(p.x + 30, p.y + 16, { steps: 3 }); await page.mouse.move(q.x + 12, q.y + 12, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(200); };
    let d = await open(); await row("공모전").getByRole("button", { name: /2번째 색/ }).click();
    must((await d.getByRole("button", { name: /빼기$/ }).count()) === 1, "고른 색에만 빼기"); await page.screenshot({ path: `uses-${n}.png` });
    await d.getByRole("button", { name: "저장", exact: true }).click(); await page.waitForTimeout(500); let now = await bg("rgb(165, 208, 176)"); must(now === "rgb(165, 208, 176)", `고른 색이 아니에요 ${now}`);
    // 빼기 → 빈칸 ＋ → 색 만들기
    d = await open(); await row("공모전").getByRole("button", { name: /1번째 색/ }).click(); await d.getByRole("button", { name: "#D6EADB 빼기" }).click(); must((await colors("공모전")) === "#A5D0B0,#5C9E73,#34604A" && (await row("공모전").getByRole("button", { name: "공모전에 색 추가" }).count()) === 2, "빼면 빈칸이 ＋");
    await row("공모전").getByRole("button", { name: "공모전에 색 추가" }).first().click(); const maker = page.getByRole("dialog", { name: "프로젝트 색 만들기" }); await maker.getByLabel("HEX 코드").fill("#123456"); await page.waitForTimeout(300); await page.screenshot({ path: `color-${n}.png` });
    await maker.getByRole("button", { name: "이 색 쓰기" }).click(); await maker.waitFor({ state: "detached" }); must((await colors("공모전")) === "#A5D0B0,#5C9E73,#34604A,#123456", "만든 색이 그 줄에"); 
    // 끌어서: 같은 줄 순서 · 다른 줄로
    await dragTo(row("공모전").getByRole("button", { name: /4번째 색/ }), row("공모전").getByRole("button", { name: /1번째 색/ })); must((await colors("공모전")) === "#123456,#A5D0B0,#5C9E73,#34604A", `순서 ${await colors("공모전")}`);
    await dragTo(row("공모전").getByRole("button", { name: /2번째 색/ }), row("패키지").getByRole("button", { name: "패키지에 색 추가" })); must((await colors("패키지")).endsWith("#A5D0B0") && (await colors("공모전")) === "#123456,#5C9E73,#34604A", "다른 줄로");
    // 이름 길게 누르기 · 새 팔레트 · 지우기
    const label = row("공모전").getByText("공모전", { exact: true }); await label.scrollIntoViewIfNeeded(); const at = await label.boundingBox(); await page.mouse.move(at.x + 10, at.y + 10); await page.mouse.down(); await page.waitForTimeout(650); await page.mouse.up(); await d.getByLabel("용도 이름").fill("학교 과제"); await page.keyboard.press("Enter"); await row("학교 과제").waitFor();
    const sets = await d.getByRole("button", { name: /이름 수정$/ }).count(); await d.getByRole("button", { name: "＋ 새 팔레트" }).click(); await d.getByLabel("용도 이름").fill("우리 동아리"); await page.keyboard.press("Enter"); await row("우리 동아리").waitFor(); must((await colors("우리 동아리")) === "#123456", "새 팔레트에 지금 색");
    await d.getByRole("button", { name: "우리 동아리 이름 수정" }).click(); await d.getByRole("button", { name: "삭제", exact: true }).click(); await page.waitForTimeout(200); must((await d.getByRole("button", { name: /이름 수정$/ }).count()) === sets, "내 팔레트 지우기");
    must(await d.isVisible(), "정보 창이 같이 닫혔어요"); await d.getByRole("button", { name: "저장", exact: true }).click(); await page.waitForTimeout(500); now = await bg("rgb(18, 52, 86)"); must(now === "rgb(18, 52, 86)", `만든 색이 아니에요 ${now}`);
    d = await open(); await row("학교 과제").waitFor(); must((await colors("학교 과제")) === "#123456,#5C9E73,#34604A", "고친 팔레트 기억");
    await d.getByRole("button", { name: "취소" }).click(); await page.goto(SITE); await page.waitForTimeout(1500);
  });
  await step("백업 → 불러오기", async () => { const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /^(프로젝트 )?백업$/ }).first().click().then(() => page.getByRole("button", { name: "전체 프로젝트 백업" }).click()).then(() => okSample(page))]); await d.saveAs(`bak-${n}.repick`); const before = (await dump()).p.length; await page.evaluate(() => new Promise((ok) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const t = r.result.transaction(["picks", "drawers", "boards"], "readwrite"); for (const s of ["picks", "drawers", "boards"]) t.objectStore(s).clear(); t.oncomplete = () => { r.result.close(); ok(); }; }; })); await page.goto(SITE); await page.waitForTimeout(2500); await page.getByLabel("백업 파일 선택").setInputFiles(`bak-${n}.repick`); await page.waitForTimeout(2000); await page.getByRole("button", { name: /^(불러오기|합치기)$/ }).first().click(); await page.waitForTimeout(3500); const after = (await db()).length; await page.screenshot({ path: `back-${n}.png` }); if (after !== before) throw Error(before + "→" + after); return before + "개 → " + after + "개"; });
  await step("프로젝트 하나 내려받기 → 복사본으로 열기 (D142)", async () => {
    await page.goto(SITE); await page.waitForTimeout(1500); const p0 = (await db()).length;
    await page.getByRole("button", { name: /^(프로젝트 )?백업$/ }).first().click(); await page.getByRole("button", { name: "프로젝트 선택해서 백업" }).click();
    const first = page.getByRole("list", { name: "내려받을 프로젝트" }).getByRole("checkbox").first(); await first.check();
    const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "1개 백업" }).click().then(() => okSample(page))]);
    if (!/\.repick$/.test(d.suggestedFilename())) throw Error(d.suggestedFilename()); await d.saveAs(`one-${n}.repick`);
    await page.getByLabel("백업 파일 선택").setInputFiles(`one-${n}.repick`); await page.getByRole("button", { name: /^복사본 만들기/ }).click(); await page.waitForURL(/drawer/, { timeout: 30000 });
    await page.getByText(/복사본-1/).first().waitFor({ timeout: 15000 }); const p1 = (await db()).length; if (p1 <= p0) throw Error(p0 + "→" + p1); await page.goto(SITE); await page.waitForTimeout(1200); return d.suggestedFilename() + ` · 자료 ${p0} → ${p1}`;
  });
  console.log("\n==", n); for (const o of out) console.log(o.join(" | ")); console.log("errs", JSON.stringify([...new Set(errs)]), "dialogs", JSON.stringify(dialogs));
  await ctx.close();
}
