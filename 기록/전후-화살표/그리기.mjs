// 전 → 후 돼지꼬리 화살표 시안 (2026-12-27). 실행: tests/browser/videos 안에 복사해서 node로
import { chromium } from "./vlib.mjs";
const D = "C:/dev/huddling-mvp-words/기록/전후-화살표/"; const b = await chromium.launch({ channel: "chrome" }); const S = {};
const K = [["① 짙은 파랑", "#1E3A9E"], ["② 주황", "#E56926"], ["③ 로고 노랑", "#F2B705"]];
const draw = (color, phone) => {
  document.querySelector("#arrow")?.remove();
  const line = [...document.querySelectorAll("p")].find((e) => e.textContent.includes("찾는 데만 10분")), card = [...document.querySelectorAll("span")].find((e) => e.textContent.startsWith("후 ·")).parentElement;
  const r = document.createRange(); r.selectNodeContents(line); const t = r.getBoundingClientRect(), c = card.getBoundingClientRect();
  const W = phone ? 120 : c.left - t.right - 24, H = phone ? c.top - t.top - 4 : 110, x = t.right + 12, y = phone ? t.top - 2 : t.top - 34;
  const vb = phone ? "0 0 120 84" : "0 0 210 110";
  const body = phone ? "M4 16C26 8 52 10 62 26C70 40 56 52 46 43C36 33 54 18 76 26C96 33 104 50 103 76" : "M5 46C34 72 78 88 104 64C122 46 108 22 92 32C74 44 92 80 128 82C156 83 180 74 202 58";
  const head = phone ? "M92 64C96 69 100 74 103 78C106 73 110 68 115 65" : "M183 55C190 56 197 57 203 57C200 63 197 70 195 77";
  const s = document.createElement("div"); s.id = "arrow"; s.style.cssText = `position:absolute;left:${x + scrollX}px;top:${y + scrollY}px;width:${W}px;height:${H}px;pointer-events:none;z-index:5`;
  s.innerHTML = `<svg viewBox="${vb}" width="100%" height="100%" fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" style="overflow:visible"><defs><filter id="pencil" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="4" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="3" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="9" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -7 4.6" result="m"/><feComposite in="d" in2="m" operator="in"/></filter></defs><g filter="url(#pencil)"><path d="${body}" stroke-width="3.4"/><path d="${body}" stroke-width="1.6" opacity=".7" transform="translate(1.3 1.1)"/><path d="${head}" stroke-width="3.4"/><path d="${head}" stroke-width="1.6" opacity=".7" transform="translate(-1 1.2)"/></g></svg>`;
  document.body.append(s); return [Math.round(W), Math.round(H)];
};
const run = async (n, vp, touch) => { const c = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 }); const p = await c.newPage(); await p.goto("http://localhost:3001"); await p.waitForTimeout(3500); await p.keyboard.press("Escape");
  const line = p.getByText("찾는 데만 10분"); await line.evaluate((e, t) => e.scrollIntoView({ block: t ? "start" : "center", behavior: "instant" }), touch); if (touch) await p.evaluate(() => scrollBy({ top: -330, behavior: "instant" })); await p.waitForTimeout(1200);
  for (const [k, v] of K) { console.log(n, k, await p.evaluate(`(${draw})(${JSON.stringify(v)}, ${touch})`)); await p.waitForTimeout(200); S[n + k] = (await p.screenshot(touch ? {} : { clip: { x: 262, y: 60, width: 1160, height: 780 } })).toString("base64"); } };
await Promise.all([run("PC", { width: 1440, height: 900 }, false), run("폰", { width: 390, height: 700 }, true)]);
const q = await b.newPage({ viewport: { width: 1900, height: 400 } }); await q.setContent('<body style="margin:0;background:#c9d2de;display:grid;grid-template-columns:repeat(3,1fr);gap:14px;padding:16px;font:700 18px Malgun Gothic">' + ["PC", "폰"].flatMap((n) => K.map(([k]) => `<div>${n === "PC" ? k : ""}<img style="width:${n === "PC" ? "100%" : "340px"};display:block;margin:6px auto 0" src="data:image/png;base64,${S[n + k]}"></div>`)).join("")); await q.waitForTimeout(300); await q.screenshot({ path: D + "화살표-비교.png", fullPage: true });
await q.setViewportSize({ width: 1160, height: 780 }); await q.setContent(`<body style="margin:0"><img style="width:1160px" src="data:image/png;base64,${S["PC① 짙은 파랑"]}">`); await q.waitForTimeout(200); await q.screenshot({ path: D + "화살표-크게.png" }); await b.close();
