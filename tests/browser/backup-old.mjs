// 📦 옛 모양 백업 파일(글자 하나)도 열리나 · 잘린 파일 · 다른 파일: node tests/browser/backup-old.mjs <옛 파일.repick>
// 옛 파일이 없으면 실제 사이트(LIVE)에서 새로 받아요
import fs from "node:fs";
import { openKeep, openMoru, okSample, URL0 } from "./lib.mjs";
let bad = 0; const ok = (n, v, x = "") => { if (!v) bad++; console.log(v ? "✅" : "❌", n, x); };
const down = async (page, to) => { const [d] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), page.getByRole("button", { name: /^(프로젝트 )?백업$/ }).first().click().then(() => page.getByRole("button", { name: "전체 프로젝트 백업" }).click()).then(() => okSample(page))]); await d.saveAs(to); };
let old = process.argv[2]; if (!old) { const a = await openKeep("chrome", process.env.LIVE || "https://huddling-mvp-jet.vercel.app"); await openMoru(a.page); await a.page.waitForTimeout(3000); await down(a.page, (old = "old.repick")); await a.ctx.close(); }
console.log("옛 파일 첫 글자", JSON.stringify(fs.readFileSync(old).subarray(0, 16).toString()));
const b = await openKeep("chrome"); const box = b.page.getByRole("dialog", { name: "백업 불러오기" }), input = b.page.getByLabel("백업 파일 선택");
await input.setInputFiles(old); await box.getByRole("button", { name: "불러오기", exact: true }).click({ timeout: 60000 }); await box.getByRole("status").filter({ hasText: /어요\./ }).waitFor({ timeout: 60000 }); ok("옛 백업 파일도 열림", /자료 \d+개를 되살렸어요/.test(await box.innerText()), (await box.getByRole("status").filter({ hasText: /어요\./ }).innerText()).trim()); await box.getByRole("button", { name: "확인" }).click(); await b.page.waitForTimeout(2500);
await down(b.page, "new.repick"); const f = fs.readFileSync("new.repick"); ok("새 파일은 새 모양", f.subarray(0, 14).toString() === "REPICK-FILES-2", `${(fs.statSync(old).size / 1048576).toFixed(1)}MB → ${(f.length / 1048576).toFixed(1)}MB`);
for (const [name, buf, want] of [["반만 받아진 파일", f.subarray(0, f.length / 2), /끝까지 받아지지/], ["목록까지 잘린 파일", f.subarray(0, 200), /끝까지 받아지지/], ["다른 파일", Buffer.from("hello"), /리픽 파일이 아니에요/], ["빈 파일", Buffer.alloc(0), /리픽 파일이 아니에요/]]) { await b.page.waitForTimeout(500); await input.setInputFiles({ name: "x.repick", mimeType: "application/octet-stream", buffer: buf }); await box.getByRole("alert").waitFor(); const t = (await box.getByRole("alert").innerText()).trim(); ok(name, want.test(t), t); await box.getByRole("button", { name: "닫기" }).click(); }
ok("오류 없음", !b.errs.length, b.errs[0]); await b.ctx.close(); fs.rmSync("new.repick", { force: true }); fs.rmSync("old.repick", { force: true }); process.exit(bad ? 1 : 0);
