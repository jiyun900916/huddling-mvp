const fs = await import("node:fs");
const { chromium } = (await import("playwright")).default;
const D = "C:/dev/huddling-mvp/submit/_og/"; // 결과 사진이 나오는 곳 (원본 og.html은 tests/browser/og/og.html)
const P = "file:///C:/dev/huddling-mvp-words/public/about/images/";
const img = (n) => `<img src="${P}${n}.webp">`;
const base = fs.readFileSync(new URL("./og/og.html", import.meta.url), "utf8");
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
const T = {
  link: `<span><div class="card"><div class="link"><img src="${P}yeobaek.webp">여백 스튜디오 무드<br><i>🔗 pinterest.com</i></div></div></span>`,
  pdf: `<span><div class="card doc"><em><b>PDF</b></em>브랜드 가이드</div></span>`,
};
const tile = (mode, n) => (T[n] ?? (mode === "flat" ? img(n) : `<span${n === "objet*" ? ' class="found"' : ""}>${img(n.replace("*", ""))}</span>`));
for (const [mode, list] of [["hint", ["room", "moru", "tide", "link", "objet*", "bun", "pdf", "vow", "ongyeol"]], ["flat", ["moru", "tide", "objet", "bun"]], ["tilt", ["room", "moru", "tide", "vow", "objet", "bun", "ongyeol", "yeobaek", "moru"]]]) {
  fs.writeFileSync(D + mode + ".html", base.replace("MODE", mode).replace("IMGS", list.map((n) => tile(mode, n)).join("")));
  await p.goto("file:///" + D + mode + ".html"); await p.waitForTimeout(1500);
  await p.screenshot({ path: D + mode + ".png" });
}
// 깃허브 썸네일처럼 작게 나란히 (지금 · 똑바로 · 45도)
fs.writeFileSync(D + "compare.html", `<body style="margin:0;padding:24px;background:#f6f8fa;font-family:sans-serif;display:flex;gap:24px">${[["똑바로", D + "flat.png"], ["45도", D + "tilt.png"], ["45도 + 유추 힌트", D + "hint.png"]].map(([t, f]) => `<figure style="margin:0"><div style="border:1px solid #d0d7de;border-radius:6px;overflow:hidden;width:320px;background:#fff"><img src="file:///${f}" style="width:320px;display:block"></div><figcaption style="text-align:center;margin-top:8px;font-size:15px">${t}</figcaption></figure>`).join("")}</body>`);
await p.setViewportSize({ width: 1100, height: 260 });
await p.goto("file:///" + D + "compare.html"); await p.waitForTimeout(500);
await p.screenshot({ path: D + "compare.png" });
await b.close();
