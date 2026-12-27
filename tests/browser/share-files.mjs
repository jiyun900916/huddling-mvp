// 📤 공유 · 다운로드한 파일이 원본과 똑같고 실제로 열리는지: node tests/browser/share-files.mjs chrome|iphone|android
// 기기의 공유 창(카톡 등)은 자동으로 못 눌러서, 공유 창에 넘긴 파일을 그대로 받아 검사해요
import { openKeep, openMoru } from "./lib.mjs";
import JSZip from "jszip";
import { createHash } from "node:crypto";
import fs from "node:fs";
const env = process.argv[2] ?? "chrome", phone = env !== "chrome";
const { ctx, page, errs } = await openKeep(env, process.env.SITE || "http://localhost:3001");
let bad = 0; const ok = (n, v, m = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, v ? "" : m); };
const sha = (b) => createHash("sha1").update(b).digest("hex");
/** 파일이 정말 그 형식으로 열리는지 */
const opens = async (name, buf) => {
  if (/\.(webp|png|jpe?g|gif|avif)$/i.test(name)) return page.evaluate(async (b64) => { const u8 = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const i = await createImageBitmap(new Blob([u8])); return i.width > 1 && i.height > 1; }, buf.toString("base64")).catch(() => false);
  if (/\.pdf$/i.test(name)) return buf.subarray(0, 5).toString() === "%PDF-" && buf.subarray(-1024).toString("latin1").includes("%%EOF");
  const main = { pptx: "ppt/presentation.xml", docx: "word/document.xml", xlsx: "xl/workbook.xml", hwpx: "Contents/content.hpf" }[name.split(".").pop().toLowerCase()];
  if (main) { const z = await JSZip.loadAsync(buf, { checkCRC32: true }).catch(() => null); return !!z?.file(main); }
  return /\.txt$/i.test(name) && buf.length > 0;
};
try {
  await openMoru(page); await page.waitForTimeout(2500); await page.goto(new URL("/", page.url()).href); await page.waitForTimeout(1500);
  await page.getByRole("searchbox").or(page.locator("input[type=text], input:not([type])")).first().fill("파우치"); await page.waitForTimeout(1500);
  const cards = page.locator("[aria-label='내 자료'] > li"); await cards.first().waitFor(); const url = page.url();
  // 저장된 원본의 지문
  const prints = () => page.evaluate(() => new Promise((res) => { indexedDB.open("repick").onsuccess = (e) => { const g = e.target.result.transaction("picks").objectStore("picks").getAll(); g.onsuccess = async () => { const o = {}; for (const p of g.result) { const b = p.kind === "file" ? p.file : (p.image ?? p.thumb); if (!b) continue; const buf = b instanceof Blob ? await b.arrayBuffer() : (b.buf ?? b.data ?? b); const h = await crypto.subtle.digest("SHA-1", buf).catch(() => null); if (h) o[p.id] = [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, "0")).join(""); } e.target.result.close(); res(o); }; }; }));
  await page.evaluate(() => { const enc = async (f) => { const u = new Uint8Array(await f.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { name: f.name, type: f.type, b64: btoa(s) }; }; navigator.canShare = () => true; navigator.share = async (d) => { window.__sent = Promise.all(d.files.map(enc)); }; });
  // 목록 순서가 다 잡힐 때까지: 1초 동안 그대로면 (바쁠 때 고른 것과 적어 둔 것이 달랐어요)
  for (let was = "", same = 0; same < 4; ) { const now = (await cards.evaluateAll((l) => l.map((e) => e.dataset.pickId))).join(); same = now === was ? same + 1 : 0; was = now; await page.waitForTimeout(250); }
  const n = Math.min(await cards.count(), 13); const ids = await cards.evaluateAll((l) => l.map((e) => e.dataset.pickId));
  const start = async () => {
    const c = cards.first(); await c.scrollIntoViewIfNeeded(); const b = await c.boundingBox();
    if (!phone) { await page.mouse.move(b.x + b.width / 2, b.y + 60); await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up(); }
    else await c.locator("button, a").first().evaluate(async (el, [x, y]) => { const t = { identifier: 1, target: el, clientX: x, clientY: y }; const fire = (k, l) => { const e = new Event(k, { bubbles: true, cancelable: true }); Object.assign(e, { touches: l, changedTouches: [t] }); el.dispatchEvent(e); }; fire("touchstart", [t]); await new Promise((r) => setTimeout(r, 700)); fire("touchend", []); }, [b.x + b.width / 2, b.y + 60]);
    await page.waitForTimeout(400); for (let i = 1; i < n; i++) await cards.nth(i).getByRole("checkbox").click();
  };
  const judge = async (label, files) => {
    const origin = await prints(), want = ids.slice(0, n).map((id) => origin[id]).sort();
    ok(`${label}: ${files.length}개 모두 감`, files.length === n, `${files.length}/${n}`);
    ok(`${label}: 원본과 한 글자도 안 다름`, JSON.stringify(files.map((f) => sha(f.buf)).sort()) === JSON.stringify(want));
    const broken = []; for (const f of files) if (!(await opens(f.name, f.buf))) broken.push(f.name);
    ok(`${label}: 모두 열림 (${[...new Set(files.map((f) => f.name.split(".").pop()))].join(" · ")})`, !broken.length, broken.join(", "));
  };
  const unzip = async (buf) => { const z = await JSZip.loadAsync(buf, { checkCRC32: true }); return Promise.all(Object.values(z.files).map(async (f) => ({ name: f.name, buf: await f.async("nodebuffer") }))); };
  const bar = page.getByRole("toolbar", { name: "고른 자료 정리" });
  const agree = async (name) => { const a = page.getByRole("button", { name: /^확인 후/ }), d = page.getByRole("dialog", { name }); await a.or(d).first().waitFor(); if (await a.isVisible()) await a.click(); await d.waitFor(); await d.getByRole("radio").first().waitFor(); return d; };
  for (const zip of [false, true]) {
    await start(); await bar.getByRole("button", { name: "공유" }).click(); const d = await agree("고른 자료 공유");
    if (zip) await d.getByRole("radio").nth(1).check({ force: true });
    const go = d.getByRole("button", { name: "공유하기" }); await go.waitFor(); await go.click(); await page.waitForTimeout(600);
    const sent = (await page.evaluate(() => window.__sent)).map((f) => ({ ...f, buf: Buffer.from(f.b64, "base64") }));
    if (zip) { ok("ZIP 공유: 파일 하나", sent.length === 1 && sent[0].type === "application/zip"); await judge("ZIP 공유", await unzip(sent[0].buf)); }
    else { ok("원본 공유: 형식 이름이 붙음", sent.every((f) => f.type && f.type !== "application/octet-stream"), sent.map((f) => f.name + "|" + f.type).join("\n")); await judge("원본 공유", sent); }
  }
  await start(); await bar.getByRole("button", { name: "다운로드" }).click(); const d = await agree("고른 자료 다운로드"); await d.getByRole("radio").nth(1).check({ force: true });
  const [f] = await Promise.all([page.waitForEvent("download"), d.getByRole("button", { name: "다운로드" }).click()]); await f.saveAs("share.zip"); await judge("ZIP 다운로드", await unzip(fs.readFileSync("share.zip")));
  ok("화면은 그대로", page.url() === url);
} catch (e) { bad++; console.log("❌ 멈춤", String(e).slice(0, 600)); }
if (errs.length) console.log("기록된 메시지", errs.slice(0, 2).join("\n"));
await ctx.close(); console.log(bad ? `실패 ${bad}` : "모두 통과"); process.exit(bad ? 1 : 0);
