"use client";
/**
 * 🏠 새 홈 (2026-12-25 사용자 "이대로 만들기" · 시안: 기록/대문-시안/새화면)
 * - HomeDash: 쓰던 사람 — 내 프로젝트 카드 → 최근 추가한 자료 → 다가오는 일정
 * - SampleCards: 처음 온 사람 — 예시 프로젝트 8개를 카드로 (PC 4개씩 두 줄 · 폰은 옆으로 넘기기)
 * 카드 표지: 홈 카드 사진 → 고른 표지 → 최근 자료 순서
 */
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getSchedule, homeDrawerOrder } from "@/lib/store";
import { WORK_STATES, type DayCheck, type Drawer, type Pick } from "@/lib/types";
import NewProject from "./NewProject";
import { SAMPLES, isMine, type SampleKey } from "./sampleDrawer";
import { useObjectUrl } from "./useObjectUrl";

const STATE = new Map<string, string>(WORK_STATES);
const H2 = "text-h3 tracking-tight text-primary";
const MORE = "inline-flex min-h-11 items-center text-sm font-semibold text-link hover:underline";
/** 폰: 옆으로 넘기는 한 줄 (오른쪽 끝을 흐리게 → 옆에 더 있는 게 보여요) · sm 이상: 칸 나누기 */
const CARDS =
  "max-sm:-mx-[20px] max-sm:flex max-sm:snap-x max-sm:scroll-px-[20px] max-sm:gap-3 max-sm:overflow-x-auto max-sm:px-[20px] max-sm:pb-1 max-sm:[mask-image:linear-gradient(90deg,#000_85%,transparent)] max-sm:[scrollbar-width:none] sm:grid sm:grid-cols-3 sm:gap-4 xl:grid-cols-4";
const CARD = "group flex flex-col gap-2 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 max-sm:w-[42%] max-sm:shrink-0 max-sm:snap-start";
const PHOTO = "relative aspect-[4/3] overflow-hidden rounded-xl bg-muted lg:aspect-[16/10]";

function Photo({ blob, src, color }: { blob?: Blob | null; src?: string; color?: string }) {
  const url = useObjectUrl(blob ?? null);
  const s = src ?? url;
  return s ? (
    // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob · 정적 표지
    <img src={s} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none" />
  ) : (
    <span className="block h-full w-full" style={{ background: `${color ?? "#d4d4d4"}55` }} />
  );
}

const nameOf = (d: Drawer) => d.name.replace(/^예시\s*·\s*/, "");

/** 쓰던 사람 홈 */
export default function HomeDash({ picks, drawers }: { picks: Pick[]; drawers: Drawer[] }) {
  const mine = useMemo(() => homeDrawerOrder(drawers).filter(isMine), [drawers]);
  const mineIds = useMemo(() => new Set(mine.map((d) => d.id)), [mine]);
  const own = useMemo(() => picks.filter((p) => p.drawerIds.some((id) => mineIds.has(id))), [picks, mineIds]);
  const byDrawer = useMemo(() => {
    const m = new Map<string, Pick[]>();
    for (const p of [...own].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) for (const id of p.drawerIds) m.set(id, [...(m.get(id) ?? []), p]);
    return m;
  }, [own]);
  const recent = useMemo(() => own.filter((p) => p.thumb).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6), [own]);

  // 📅 다가오는 일정: 내 프로젝트의 오늘부터 끝나지 않은 할 일 5개
  const [todos, setTodos] = useState<{ day: string; todo: DayCheck; drawer: Drawer; color: string }[] | null>(null);
  const key = mine.map((d) => d.id).join();
  useEffect(() => {
    let alive = true;
    const today = new Date();
    const t = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    void Promise.all(mine.map((d) => getSchedule(d.id).then((s) => ({ d, s })).catch(() => null))).then((all) => {
      if (!alive) return;
      const rows = all.flatMap((x) =>
        !x
          ? []
          : Object.entries(x.s.days)
              .filter(([day]) => day >= t)
              .flatMap(([day, list]) => list.filter((c) => !c.done && c.state !== "done").map((todo) => ({ day, todo, drawer: x.d, color: x.s.tasks.find((k) => k.id === todo.taskId)?.color ?? x.d.color }))),
      );
      setTodos(rows.sort((a, b) => a.day.localeCompare(b.day)).slice(0, 5));
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 프로젝트 목록이 바뀔 때만
  }, [key]);
  const dayText = (day: string) => {
    const d = new Date(`${day}T00:00:00`);
    return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, "0")} ${"일월화수목금토"[d.getDay()]}`;
  };

  return (
    <div className="flex w-full flex-col gap-10 lg:gap-7">
      <section aria-labelledby="dash-mine" className="flex flex-col gap-4 lg:gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="dash-mine" className={H2}>
            내 프로젝트
          </h2>
          <NewProject />
        </div>
        <ul className={CARDS}>
          {mine.map((d) => {
            const list = byDrawer.get(d.id) ?? [];
            const cover = (d.coverPickId && list.find((p) => p.id === d.coverPickId)) || list.find((p) => p.thumb);
            return (
              <li key={d.id} className="contents">
                <Link href={`/drawer/${d.id}`} className={CARD} aria-label={`${nameOf(d)} 열기`}>
                  <span className={PHOTO}>
                    <Photo blob={d.cardPhoto ?? cover?.thumb} color={d.color} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-body font-semibold text-primary">{nameOf(d)}</span>
                    <span className="block truncate text-caption text-tertiary">
                      {d.status ? `${STATE.get(d.status)} · ` : ""}자료 {list.length}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {recent.length > 0 && (
        <section aria-labelledby="dash-recent" className="flex flex-col gap-4 lg:gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="dash-recent" className={H2}>
              최근 추가한 자료
            </h2>
            <a href="#all" className={MORE} onClick={(e) => (e.preventDefault(), document.getElementById("all")?.scrollIntoView({ behavior: "smooth", block: "start" }))}>
              프로젝트 자료 ›
            </a>
          </div>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:gap-3">
            {recent.map((p) => (
              <li key={p.id}>
                <Link href={`/drawer/${p.drawerIds.find((id) => mineIds.has(id))}?pick=${p.id}`} aria-label={`${p.memo || p.title || p.siteName || "자료"} 보기`} className="group block aspect-square overflow-hidden rounded-xl lg:aspect-[4/3] bg-muted outline-none focus-visible:ring-2 focus-visible:ring-focus">
                  <Photo blob={p.thumb} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {todos && todos.length > 0 && (
        <section aria-labelledby="dash-plan" className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="dash-plan" className={H2}>
              다가오는 일정
            </h2>
            <Link href={`/drawer/${todos[0].drawer.id}?view=plan`} className={MORE}>
              일정 보기 ›
            </Link>
          </div>
          <ul className="border-t border-default">
            {todos.map(({ day, todo, drawer, color }) => (
              <li key={`${drawer.id}-${todo.id}`}>
                <Link href={`/drawer/${drawer.id}?view=plan`} className="flex min-h-12 lg:min-h-11 items-center gap-3 border-b border-subtle px-1 text-body outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus">
                  <span className="w-16 shrink-0 tabular-nums text-tertiary">{dayText(day)}</span>
                  <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
                  <span className="w-40 shrink-0 truncate text-secondary max-sm:hidden">{nameOf(drawer)}</span>
                  <span className="min-w-0 flex-1 truncate text-primary">{todo.text}</span>
                  {(todo.rank === "urgent" || todo.rank === "high") && <span className="shrink-0 rounded-full bg-selected px-2 py-0.5 text-xs font-semibold text-selected">{todo.rank === "urgent" ? "급함" : "중요"}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** 처음 온 사람: 예시 프로젝트 카드 8개 */
export function SampleCards({ picks, drawers, making, onMake }: { picks: Pick[]; drawers: Drawer[]; making: SampleKey | null; onMake: (key: SampleKey) => void }) {
  return (
    <section id="sample-cards" aria-labelledby="sample-cards-h" className="flex w-full flex-col gap-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="sample-cards-h" className={H2}>
          예시 프로젝트 둘러보기
        </h2>
        <NewProject />
      </div>
      <ul className={CARDS}>
        {SAMPLES.map(({ key, spec }) => {
          const d = drawers.find((x) => x.sample && x.name === spec.name);
          const n = d ? picks.filter((p) => p.drawerIds.includes(d.id)).length : spec.items.length + spec.docs.length;
          const body = (
            <>
              <span className={PHOTO}>
                <Photo src={spec.card ? `/samples/${key}/${spec.card}` : `/about/images/${key}.webp`} />
                {making === key && (
                  <span className="absolute inset-0 grid place-items-center bg-white/70 text-sm font-semibold text-link" role="status">
                    여는 중…
                  </span>
                )}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 truncate text-body font-semibold text-primary">
                  <span className="shrink-0 rounded-full bg-selected px-2 py-0.5 text-xs font-semibold text-selected">예시</span>{" "}
                  <span className="truncate">{spec.label}</span>
                </span>{" "}
                <span className="block truncate text-caption text-tertiary">
                  {spec.field} · 자료 {n}
                </span>
              </span>
            </>
          );
          return (
            <li key={key} className="contents">
              {d ? (
                <Link href={`/drawer/${d.id}`} className={CARD} aria-label={`예시 ${spec.label} ${spec.field} · 자료 ${n} 열기`}>
                  {body}
                </Link>
              ) : (
                <button type="button" disabled={!!making} aria-busy={!!making} onClick={() => onMake(key)} className={`${CARD} text-left`} aria-label={`예시 ${spec.label} ${spec.field} · 자료 ${n} 열기`}>
                  {body}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
