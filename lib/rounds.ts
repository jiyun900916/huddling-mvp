// ✅ 시안 차수 (D58 · 4-2): 시안 노트(StageViews)와 할 일(todos)이 같은 계산을 써요
// 화면 없이 계산만 해요.

import type { Pick } from "./types";

const stampOf = (p: Pick) => p.stampAt ?? p.createdAt;
const pad2 = (n: number) => String(n).padStart(2, "0");
/** 내 시간대의 날짜 */
const dayKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}`;
};

/** ✅ 차수: 작업마다 날짜가 바뀌면 다음 차수, 같은 날 여러 장이면 A안 · B안 (D58) → "2차 컨펌 · B안" */
export function confirmRounds(picks: Pick[]): Map<string, string> {
  const asc = picks.filter((p) => (p.stage ?? "ref") === "confirm").sort((a, b) => stampOf(a).localeCompare(stampOf(b)));
  const round = new Map<string, number>();
  const runs = new Map<string, string[]>(); // "작업|차수" → 픽 id들
  const last = new Map<string, string>();
  for (const p of asc) {
    const k = p.taskId ?? "";
    const d = dayKey(stampOf(p));
    if (last.get(k) !== d) {
      round.set(k, (round.get(k) ?? 0) + 1);
      last.set(k, d);
    }
    const rk = `${k}|${round.get(k)}`;
    runs.set(rk, [...(runs.get(rk) ?? []), p.id]);
  }
  const labels = new Map<string, string>();
  for (const [rk, ids] of runs) {
    const n = rk.split("|")[1];
    ids.forEach((id, i) => labels.set(id, ids.length > 1 ? `${n}차 시안 · ${String.fromCharCode(65 + i)}안` : `${n}차 시안`));
  }
  return labels;
}
