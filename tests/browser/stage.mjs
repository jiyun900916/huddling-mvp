// 🚀 배포 단계 표시 (D198-2): 검사 진행 화면(127.0.0.1:3199) 위쪽 "배포 단계" 줄을 바꿔요
//   node tests/browser/stage.mjs start            → 모든 단계 ⏳ 로 처음부터
//   node tests/browser/stage.mjs <단계> run|ok|bad|skip ["메모"]
//   단계: commit · chrome · push · vercel · live · after
import fs from "node:fs";
import path from "node:path";
import { RESULT } from "./where.mjs";
export const STEPS = [
  ["commit", "커밋"],
  ["chrome", "크롬 검사 (따로 띄운 리픽)"],
  ["push", "GitHub에 올리기"],
  ["vercel", "Vercel 배포 기다리기"],
  ["live", "실제 사이트 확인"],
  ["after", "배포 뒤 사파리 · 아이폰 검사"],
];
const F = path.join(RESULT, "pipeline.js");
export function readStage() {
  try { return JSON.parse(fs.readFileSync(F, "utf8").replace(/^window\.D=/, "").replace(/;\s*$/, "")); } catch { return null; }
}
export function setStage(key, state, note = "") {
  fs.mkdirSync(RESULT, { recursive: true });
  let D = readStage();
  if (!D || key === "start") D = { steps: STEPS.map(([k, name]) => ({ k, name, state: "wait", note: "", t0: 0, t1: 0 })), start: Date.now() };
  const s = D.steps.find((x) => x.k === key);
  if (s) {
    if (state === "run" && !s.t0) s.t0 = Date.now();
    if (state === "ok" || state === "bad" || state === "skip") { s.t1 = Date.now(); if (!s.t0) s.t0 = s.t1; }
    s.state = state; s.note = note;
  }
  D.at = Date.now();
  fs.writeFileSync(F, `window.D=${JSON.stringify(D)};`);
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const [key, state = "run", ...note] = process.argv.slice(2);
  setStage(key, state, note.join(" "));
}
