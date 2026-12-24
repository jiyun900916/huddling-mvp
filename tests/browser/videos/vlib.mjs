import { chromium } from "../node_modules/playwright/index.mjs";
export const VP = { width: 1280, height: 800 };
export async function openBoard(b, { edit = true } = {}) {
  const p = await b.newPage({ viewport: VP, deviceScaleFactor: 1 });
  p.on("pageerror", (e) => console.log("에러", e.message));
  await p.addInitScript(() => {
    const css = document.createElement("style");
    css.textContent = "nextjs-portal,div.fixed.bottom-5.right-4{display:none!important}";
    const cur = document.createElement("div");
    cur.id = "vcur";
    cur.innerHTML = '<svg width="22" height="26" viewBox="0 0 22 26"><path d="M2 2 L2 20 L7 15.5 L10.5 23.5 L14 22 L10.5 14 L17 14 Z" fill="#0f172a" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    cur.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);filter:drop-shadow(0 1px 2px rgba(0,0,0,.35))";
    const ring = document.createElement("div");
    ring.style.cssText = "position:fixed;z-index:2147483646;pointer-events:none;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(36,99,235,.28);opacity:0;transition:opacity .25s";
    const cap = document.createElement("div");
    cap.id = "vcap";
    cap.style.cssText = "position:fixed;left:50%;z-index:2147483645;pointer-events:none;transform:translateX(-50%);padding:8px 16px;border-radius:999px;background:rgba(15,23,42,.88);color:#fff;font:600 16px/1.4 Pretendard,system-ui,sans-serif;white-space:nowrap;opacity:0;transition:opacity .3s";
    addEventListener("DOMContentLoaded", () => document.body.append(css, ring, cur, cap));
    addEventListener("mousemove", (e) => { cur.style.transform = `translate(${e.clientX - 2}px,${e.clientY - 2}px)`; ring.style.left = e.clientX + "px"; ring.style.top = e.clientY + "px"; }, true);
    addEventListener("mousedown", () => (ring.style.opacity = "1"), true);
    addEventListener("mouseup", () => (ring.style.opacity = "0"), true);
    window.__cap = (t, y) => { cap.style.top = y + "px"; cap.textContent = t; cap.style.opacity = t ? "1" : "0"; };
  });
  await p.goto("http://localhost:3001/", { waitUntil: "networkidle" });
  await p.evaluate(() => { localStorage.setItem("repick:film-intro", "off"); localStorage.setItem("repick:tool-guide", "seen"); });
  await p.waitForTimeout(2000); await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  const card = p.getByRole("button", { name: /^모루 커피 리뉴얼.*예시 보기$/ });
  await card.scrollIntoViewIfNeeded(); await card.click();
  await p.waitForURL(/\/drawer\//, { timeout: 60000 });
  await p.evaluate(() => new Promise((ok) => { const r = indexedDB.open("repick"); r.onsuccess = () => { const tx = r.result.transaction("settings", "readwrite"); tx.objectStore("settings").put({ key: "boardBackupShown", value: true }); tx.oncomplete = () => ok(); }; }));
  await p.goto(p.url().split("?")[0] + "?view=board", { waitUntil: "networkidle" }); await p.waitForTimeout(2500);
  if (edit) { await p.getByRole("button", { name: /^편집하기/ }).first().click(); await p.waitForTimeout(1200); }
  // 편집 줄이 맨 위에 오게
  const bar = await p.getByRole("button", { name: /^편집 (끝내기|하기)/ }).first().boundingBox();
  await p.evaluate((dy) => window.scrollBy(0, dy), bar.y - 12); await p.waitForTimeout(600);
  await p.mouse.move(640, 760);
  return p;
}
export const boxes = (p) => p.evaluate(() => [...document.querySelectorAll("[data-board-item]")].map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute("data-board-item"), t: e.getAttribute("data-board-type"), x: r.x, y: r.y, w: r.width, h: r.height }; }));
export const cap = (p, t, y = 70) => p.evaluate(([t, y]) => window.__cap(t, y), [t, y]);
export const glide = async (p, x, y, steps = 18) => { await p.mouse.move(x, y, { steps }); };
export { chromium };
