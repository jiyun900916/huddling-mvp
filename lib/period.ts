// 🗓️ 기간으로 보기 (D140): 하루라도 겹치면 그 기간에 들어가요. 날짜는 모두 "YYYY-MM-DD"
import type { Drawer, Pick } from "./types";

export type Period = { from: string; to: string };

const pad = (n: number) => String(n).padStart(2, "0");
export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export type Unit = "week" | "month" | "year";
/** 그 날짜가 든 주(일 ~ 토, 일정 화면과 같게) · 달 · 년. move만큼 앞뒤로 옮겨요 */
export function unitAt(unit: Unit, day: string, move = 0): Period {
  const [y, m, d] = day.split("-").map(Number);
  if (unit === "year") return { from: `${y + move}-01-01`, to: `${y + move}-12-31` };
  if (unit === "month") return { from: dayOf(new Date(y, m - 1 + move, 1)), to: dayOf(new Date(y, m + move, 0)) };
  const sunday = d - new Date(y, m - 1, d).getDay() + move * 7;
  return { from: dayOf(new Date(y, m - 1, sunday)), to: dayOf(new Date(y, m - 1, sunday + 6)) };
}
const same = (a: Period, b: Period) => a.from === b.from && a.to === b.to;
/** 이 기간이 딱 한 주 · 한 달 · 한 해인가요 */
export const unitOf = (p: Period): Unit | null => (["week", "month", "year"] as const).find((u) => same(p, unitAt(u, p.from))) ?? null;

/** 프로젝트가 이 기간에 하루라도 걸치나요? 날짜를 안 적었으면 null */
export function drawerIn(d: Drawer, p: Period): boolean | null {
  if (!d.periodStart && !d.periodEnd) return null;
  const made = dayOf(new Date(d.createdAt));
  const end = d.periodEnd ?? "9999-12-31"; // 마감일이 없으면 아직 진행 중
  const start = d.periodStart ?? (made < end ? made : end); // 시작일이 없으면 만든 날부터 [가정]
  return start <= p.to && end >= p.from;
}

/** 이 기간의 자료: 걸치는 프로젝트의 자료 모두 + 날짜 없는 프로젝트 · 미지정 자료는 담은 날로 [가정] */
export function picksIn(picks: Pick[], drawers: Drawer[], p: Period): Pick[] {
  const by = new Map(drawers.map((d) => [d.id, drawerIn(d, p)]));
  return picks.filter((pick) => {
    const known = pick.drawerIds.filter((id) => by.has(id)).map((id) => by.get(id));
    if (known.includes(true)) return true;
    if (known.length && !known.includes(null)) return false;
    const day = dayOf(new Date(pick.createdAt));
    return day >= p.from && day <= p.to;
  });
}

/** "2026년 12월" · "12.05 – 12.20" · "2026년" */
export function periodName(p: Period, short = false): string {
  const [y, m] = p.from.split("-");
  const unit = unitOf(p);
  if (unit === "month") return short ? `${y}.${m}` : `${y}년 ${Number(m)}월`;
  if (unit === "year") return `${y}년`;
  const thisYear = y === p.to.slice(0, 4) && y === String(new Date().getFullYear());
  const f = (d: string) => (thisYear ? d.slice(5) : d.slice(2)).replaceAll("-", ".");
  return p.from === p.to ? f(p.from) : `${f(p.from)} – ${f(p.to)}`;
}
