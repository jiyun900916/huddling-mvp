// 🎬 보드 활용 영상 다시 찍기 (R → 따라 해보기 · 도구 안내 [활용 영상 보기])
// - 개발 서버(3001)를 켜 둔 채: cd tests/browser/videos && node record.mjs ../../../public/videos [compare frame comment export]
// - 장면 순서 · 자막은 scenes.mjs. 디자인이 바뀌면 이 명령 한 번으로 다시 찍어요 (내려받는 도구 없이 브라우저 안에서 mp4로 묶어요)

import fs from "node:fs";
import { chromium, openBoard } from "./vlib.mjs";
import { SCENES } from "./scenes.mjs";
const OUT = process.argv[2];
const only = process.argv.slice(3);
const b = await chromium.launch({ channel: "chrome" });
for (const k of only.length ? only : Object.keys(SCENES)) {
  const s = SCENES[k];
  const p = await openBoard(b); await s.prep(p);
  const cdp = await p.context().newCDPSession(p);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => { frames.push({ d: f.data, t: f.metadata.timestamp }); try { await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }); } catch {} });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 90, everyNthFrame: 1 });
  await p.waitForTimeout(600);
  await s.run(p);
  await p.waitForTimeout(300);
  const tEnd = Date.now() / 1000;
  await cdp.send("Page.stopScreencast");
  await p.close();
  const t0 = frames[0].t;
  const list = frames.map((f, i) => ({ d: f.d, ms: Math.round(((frames[i + 1]?.t ?? (f.t + (tEnd - f.t))) - f.t) * 1000) }));
  console.log(k, "장면 수", list.length, "길이", ((frames.at(-1).t - t0) + 0.3).toFixed(1), "초");
  // 🎬 브라우저 안에서 영상으로 묶기 (MediaRecorder) — 따로 내려받는 도구 없이
  const e = await b.newPage();
  await e.setContent("<canvas id=c></canvas>");
  for (let i = 0; i < list.length; i += 40) await e.evaluate((ch) => (window.F = (window.F || []).concat(ch)), list.slice(i, i + 40));
  const res = await e.evaluate(async (crop) => {
    const c = document.getElementById("c"); c.width = crop.w; c.height = crop.h; const g = c.getContext("2d");
    const load = (d) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.src = "data:image/jpeg;base64," + d; });
    const mime = ["video/mp4;codecs=avc1.42E01F", "video/mp4", "video/webm;codecs=vp9"].find((m) => MediaRecorder.isTypeSupported(m));
    const ims = []; for (const f of window.F) ims.push(await load(f.d));
    const stream = c.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
    const chunks = []; rec.ondataavailable = (ev) => chunks.push(ev.data);
    const draw = (im) => g.drawImage(im, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
    draw(ims[0]); rec.start();
    for (let i = 0; i < ims.length; i++) { draw(ims[i]); await new Promise((r) => setTimeout(r, Math.max(16, window.F[i].ms))); }
    const done = new Promise((ok) => (rec.onstop = ok)); rec.stop(); await done;
    const blob = new Blob(chunks, { type: mime });
    const buf = new Uint8Array(await blob.arrayBuffer()); let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    draw(ims.at(-1));
    return { mime, video: btoa(bin), poster: c.toDataURL("image/jpeg", 0.82).split(",")[1] };
  }, s.crop);
  await e.close();
  const ext = res.mime.startsWith("video/mp4") ? "mp4" : "webm";
  fs.writeFileSync(`${OUT}/board-${k}.${ext}`, Buffer.from(res.video, "base64"));
  fs.writeFileSync(`${OUT}/board-${k}.jpg`, Buffer.from(res.poster, "base64"));
  console.log(k, res.mime, (fs.statSync(`${OUT}/board-${k}.${ext}`).size / 1024).toFixed(0), "KB");
}
await b.close();
