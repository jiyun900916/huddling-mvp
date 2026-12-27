// 📦 프로젝트 내보내기: 자료 + 보드를 이미지 · 보드 파일로 골라 ZIP 하나: node tests/browser/project-out.mjs chrome|iphone|android [사진 폴더]
import { openKeep, sampleBoard } from "./lib.mjs";
import JSZip from "jszip";
import fs from "node:fs";
const env = process.argv[2] ?? "chrome", P = process.argv[3];
const { ctx, page, errs } = await openKeep(env, process.env.SITE || "http://localhost:3001");
let bad = 0; const ok = (n, v, m = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, v ? "" : m); };
const agree = async () => { const b = page.getByRole("button", { name: /^확인 후/ }); await page.waitForTimeout(500); if (await b.isVisible().catch(() => false)) await b.click(); };
const raw = () => page.evaluate(() => new Promise((res) => { indexedDB.open("repick").onsuccess = (e) => { const g = e.target.result.transaction("boards").objectStore("boards").getAll(); g.onsuccess = () => { e.target.result.close(); res(JSON.stringify(g.result)); }; }; }));
const d = page.getByRole("dialog", { name: "프로젝트 내보내기" });
const open = async () => { await page.getByRole("button", { name: "프로젝트 백업" }).click(); await page.getByRole("button", { name: /^프로젝트 내보내기/ }).click(); await d.waitFor(); await d.getByRole("checkbox").nth(2).waitFor(); };
const save = async (name) => { const t = Date.now(); const [f] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), d.getByRole("button", { name: "내보내기", exact: true }).click().then(agree)]); await f.saveAs(name); console.log(f.suggestedFilename(), fs.statSync(name).size, `${Date.now() - t}ms`); return Object.keys((await JSZip.loadAsync(fs.readFileSync(name))).files).filter((n) => !n.endsWith("/")); };
try {
  await sampleBoard(page, false); await page.waitForTimeout(500);
  const before = await raw();
  await open();
  ok("보고 있던 프로젝트가 골라져 있음", await d.getByRole("checkbox", { name: /모루 커피/ }).isChecked());
  if (P) await page.screenshot({ path: `${P}/p1-창-${env}.png` });
  const all = await save("p-all.zip");
  console.log(all.length, all.filter((n) => n.includes("/보드/")));
  ok("자료 · 이미지 · 보드 파일이 다 있음", all.some((n) => n.includes("/자료/")) && all.some((n) => /\/보드\/.*\.png$/.test(n)) && all.some((n) => /\/보드\/.*\.repick$/.test(n)));
  const z = await JSZip.loadAsync(fs.readFileSync("p-all.zip"));
  const png = await z.file(all.find((n) => /보드\/.*png$/.test(n))).async("nodebuffer");
  console.log("보드 이미지", png.readUInt32BE(16), png.readUInt32BE(20));
  if (P) fs.writeFileSync(`${P}/p2-보드-${env}.png`, png);
  const back = JSON.parse(await z.file(all.find((n) => /repick$/.test(n))).async("string"));
  ok("보드 파일에 놓인 것이 있음", back.scope === "board" && back.board.items.length > 0);
  const shown = await page.locator("[data-board-item]").count();
  ok(`화면에 놓인 것이 파일에 모두 있음 (${shown}개 · 자료 ${back.picks.length}개)`, back.board.items.filter((i) => i.type !== "link" && !i.hidden).length === shown && back.picks.length >= 20, `${back.board.items.length} ${back.picks.length}`);
  await d.waitFor({ state: "detached" });
  await open(); await d.getByRole("checkbox", { name: /^이미지/ }).uncheck();
  const only = await save("p-file.zip");
  ok("보드 파일만 고르면 이미지는 없음", !only.some((n) => /보드\/.*png$/.test(n)) && only.some((n) => /repick$/.test(n)));
  ok("내 보드는 그대로", (await raw()) === before);
  ok("찍던 보드가 남지 않음", (await page.locator("[data-snap]").count()) === 0);
  ok("오류 없음", !errs.length, errs.slice(0, 3).join("\n"));
} catch (e) { bad++; console.log("❌ 멈춤", String(e).slice(0, 500)); if (P) await page.screenshot({ path: `${P}/p-멈춤-${env}.png` }); }
await ctx.close(); console.log(bad ? `실패 ${bad}` : "모두 통과"); process.exit(bad ? 1 : 0);
