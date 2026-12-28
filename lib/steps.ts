// 🪜 몇 명이 어디까지 왔는지 (D358). 번호도 이름도 보내지 않아요.
// 브라우저가 "들어옴 · 써 봄 · 시작함 · 사용자"를 스스로 적어 두고, 새 단계에 처음 닿았을 때만 +1을 보내요.
// 그래서 사람 수는 셀 수 있지만, 누가 무엇을 했는지는 서버도 만든 사람도 몰라요.

/** 들어옴 → 써 봄(자료 · 보드 · 일정에서 누름) → 시작함(내 프로젝트 있음) → 사용자(내 프로젝트에 서로 다른 이틀 넘게 담음). 다시 옴 = 다른 날 또 옴 */
export const STEPS = ["들어옴", "써 봄", "시작함", "사용자", "다시 옴"] as const;
export type Step = (typeof STEPS)[number];
const LADDER: Step[] = ["들어옴", "써 봄", "시작함", "사용자"];

export const STEPS_KEY = "repick:steps";
type Mark = { first: string; day: string; done: Step[]; names: string[] }; // names = 오늘 이미 센 버튼

const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function read(): Mark | null {
  try {
    const m = JSON.parse(localStorage.getItem(STEPS_KEY) ?? "null");
    return m && typeof m.first === "string" && typeof m.day === "string" && Array.isArray(m.done) && Array.isArray(m.names) ? m : null;
  } catch {
    return null;
  }
}

/** 적어 두지 못하면(저장이 막힌 브라우저) 매번 새 사람으로 세게 되니, 그때는 보내지 않아요 */
function write(m: Mark): boolean {
  try {
    localStorage.setItem(STEPS_KEY, JSON.stringify(m));
    return true;
  } catch {
    return false;
  }
}

/** 오늘 처음 열었으면 보낼 것. today = 오늘 온 사람이 지금 어느 단계인지 */
export function openToday(now = new Date()): { steps: Step[]; today?: Step } {
  const day = dayOf(now);
  const m = read();
  if (m?.day === day) return { steps: [] };
  const next: Mark = m ? { ...m, day, names: [] } : { first: day, day, done: ["들어옴"], names: [] };
  const steps: Step[] = m ? [] : ["들어옴"];
  if (m && !m.done.includes("다시 옴")) {
    next.done = [...m.done, "다시 옴"];
    steps.push("다시 옴");
  }
  return write(next) ? { steps, today: LADDER.findLast((s) => next.done.includes(s)) } : { steps: [] };
}

/** 이 단계에 처음 닿았으면 true */
export function reach(step: Step): boolean {
  const m = read();
  return !!m && !m.done.includes(step) && write({ ...m, done: [...m.done, step] });
}

export const reached = (step: Step) => !!read()?.done.includes(step);

/** 이 버튼을 오늘 처음 눌렀으면 true (몇 명이 썼는지 세려고) */
export function firstToday(name: string): boolean {
  const m = read();
  return !!m && !m.names.includes(name) && write({ ...m, names: [...m.names, name] });
}

/** 내 프로젝트에 담은 날이 이틀 넘는지 */
export const usedDays = (picks: { drawerIds: string[]; createdAt: string }[], mine: Set<string>) =>
  new Set(picks.filter((p) => p.drawerIds.some((id) => mine.has(id))).map((p) => dayOf(new Date(p.createdAt)))).size;
