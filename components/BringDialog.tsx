"use client";

// 📂 필요한 자료 담기 (D131): 프로젝트를 3개까지 고르고 → 필요한 자료만 눌러 → 새 프로젝트나 진행 중인 프로젝트로
// - 홈의 [프로젝트에 담기]와 프로젝트 안의 [추가하기 → 프로젝트에서 가져오기]가 같이 써요 (into = 넣을 프로젝트가 정해져 있을 때)
// - 복사본이 들어가요. 원본은 그대로이고, 원래 프로젝트 이름이 제목으로 달려요 (D129)

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { askIfDone } from "./DoneAsk";
import Icon, { type IconName } from "./Icon";
import { Choices, ofKind, useChoiceTools, type Kind } from "./PickChoices";
import { stateName } from "./WorkState";
import { ToolArrow } from "./ToolSelect";
import { showUndo } from "./Undo";
import { sortPicks } from "./pickSort";
import { buildDigIndex } from "@/lib/search";
import { bringPicks, listDrawers, listPicks, setDrawerStatus, undoBring } from "@/lib/store";
import { PICK_STAGES, type Drawer, type Pick } from "@/lib/types";
import { sampleTail } from "./UsageGuide";

const MAX = 3; // 한 번에 펼칠 수 있는 프로젝트 (사용자)
const SHOWN = 24; // 종류마다 처음에 보이는 수 [가정]
const KINDS: { key: Kind; name: string; icon: IconName }[] = [
  ...[...PICK_STAGES].reverse().map(([key, icon, name]) => ({ key, name, icon })), // 최종본 → 시안 → 레퍼런스
  { key: "doc", name: "문서", icon: "doc" },
];
type Source = { id: string; name: string; color: string; picks: Pick[] };

export default function BringDialog({ into, start = "all", onClose }: { into?: string; start?: Kind; onClose: () => void }) {
  const router = useRouter();
  const [all, setAll] = useState<Pick[] | null>(null);
  const [drawers, setDrawers] = useState<Drawer[]>([]);
  const [opened, setOpened] = useState<string[]>([]); // 펼친 프로젝트
  const [chosen, setChosen] = useState<Map<string, string>>(() => new Map()); // 자료 → 고른 프로젝트
  const [query, setQuery] = useState("");
  const [more, setMore] = useState<Set<string>>(() => new Set());
  const [where, setWhere] = useState<"new" | "old">(into ? "old" : "new");
  const [toId, setToId] = useState(into ?? "");
  const [named, setNamed] = useState<string | null>(null);
  const [papers, setPapers] = useState(false); // 보드 · 일정도 같이
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const { bar, view, sort, kind } = useChoiceTools(start);

  useEffect(() => {
    Promise.all([listPicks(), listDrawers()])
      .then(([ps, ds]) => {
        setDrawers(ds);
        setAll(ps);
        const rest = ds.filter((d) => d.id !== into && ps.some((p) => p.drawerIds.includes(d.id)));
        if (rest.length === 1) setOpened([rest[0].id]); // 하나뿐이면 바로 펼쳐요
      })
      .catch(() => setAll([]));
  }, [into]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const dest = where === "old" ? toId : "";
  // 이미 넣을 프로젝트에 있거나 전에 가져온 자료는 빼고 보여요
  const sources = useMemo<Source[]>(() => {
    const ps = all ?? [];
    const there = ps.filter((p) => dest && p.drawerIds.includes(dest));
    const had = new Set(there.flatMap((p) => [p.id, p.fromPick ?? ""]));
    const free = ps.filter((p) => !had.has(p.id));
    const live = new Set(drawers.map((d) => d.id));
    const loose = free.filter((p) => !p.drawerIds.some((d) => live.has(d)));
    return [
      ...drawers.filter((d) => d.id !== dest).map((d) => ({ id: d.id, name: d.name, color: d.color, picks: free.filter((p) => p.drawerIds.includes(d.id)) })),
      { id: "none", name: "미지정", color: "#a3a3a3", picks: loose },
    ].filter((s) => s.picks.length);
  }, [all, drawers, dest]);
  const index = useMemo(() => buildDigIndex(all ?? [], drawers), [all, drawers]);
  const found = useMemo(() => (query.trim() ? new Set(index.search(query)) : null), [index, query]);

  // 글자로 찾으면, 프로젝트를 안 골랐을 때는 모든 프로젝트에서 찾아요
  const shown = (opened.length ? sources.filter((s) => opened.includes(s.id)) : found ? sources : [])
    .map((s) => ({ ...s, seen: s.picks.filter((p) => (!found || found.has(p.id)) && ofKind(p, kind)) }))
    .filter((s) => s.seen.length || !found);

  const set = (picks: Pick[], source: string, on: boolean) =>
    setChosen((was) => {
      const next = new Map(was);
      for (const p of picks) {
        if (!on) next.delete(p.id);
        else if (!next.has(p.id)) next.set(p.id, source);
      }
      return next;
    });
  const flipSource = (id: string) => {
    const on = opened.includes(id);
    if (!on && opened.length >= MAX) return;
    setOpened(on ? opened.filter((x) => x !== id) : [...opened, id]);
    if (on) setChosen((was) => new Map([...was].filter(([, from]) => from !== id))); // 닫은 프로젝트에서 고른 것은 풀어요
  };
  const groupButton = (picks: Pick[], source: string, label: string) => {
    const whole = picks.every((p) => chosen.has(p.id));
    return (
      <button
        type="button"
        aria-label={`${label} ${whole ? "모두 빼기" : "모두 고르기"}`}
        onClick={() => set(picks, source, !whole)}
        className={`ml-auto shrink-0 rounded-full px-3 py-1 text-xs ring-1 ring-inset ${whole ? "bg-sky-600 text-white ring-sky-600" : "text-sky-700 ring-sky-300 hover:bg-sky-50"}`}
      >
        {whole ? "모두 빼기" : "모두 고르기"}
      </button>
    );
  };

  // 넣을 프로젝트가 바뀌면 거기 이미 있는 자료는 저절로 빠져요
  const can = new Set(sources.flatMap((s) => s.picks.map((p) => p.id)));
  const ready = [...chosen].filter(([id]) => can.has(id));
  const n = ready.length;
  const used = sources.filter((s) => ready.some(([, from]) => from === s.id));
  const wholes = used.filter((s) => s.id !== "none" && s.picks.every((p) => chosen.get(p.id) === s.id)); // 통째로 고른 프로젝트
  const auto = (used.length === 1 ? `${used[0].name} 복사본` : used.map((s) => s.name).join(" + ")).slice(0, 40);
  const name = named ?? auto;
  // 진행 중인 것을 먼저, 끝난 것은 맨 뒤로
  const rank = (d: Drawer) => (d.status === "doing" ? 0 : d.status === "done" || d.status === "closed" ? 2 : 1);
  const targets = [...drawers].sort((a, b) => rank(a) - rank(b));
  const target = drawers.find((d) => d.id === toId);
  const okay = n > 0 && (where === "new" ? !!name.trim() : !!target);

  const put = async () => {
    if (!okay || busy) return;
    setBusy(true);
    setFail("");
    try {
      const asked = where === "old" ? await askIfDone(toId) : "yes"; // 🔒 완료한 프로젝트 (D132)
      if (asked === "no") {
        setBusy(false);
        return;
      }
      const done = await bringPicks(
        ready.map(([id, from]) => ({ id, from: from === "none" ? null : from })),
        where === "new" ? { name, papersOf: papers ? wholes.map((s) => s.id) : [] } : { id: toId },
      );
      onClose();
      const here = window.location.pathname === `/drawer/${done.drawer.id}`;
      if (!here) router.push(`/drawer/${done.drawer.id}`);
      showUndo(`${n}개를 ‘${done.drawer.name}’에 담았어요${sampleTail(sources.flatMap((s) => s.picks), ready.map(([id]) => id))}`, async () => {
        await undoBring(done);
        if (asked === "reopened") await setDrawerStatus(toId, "done");
        if (done.isNew) router.push("/");
      });
    } catch (e) {
      setFail(e instanceof Error && /공간/.test(e.message) ? e.message : "저장하지 못했어요. 다시 눌러 주세요.");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 text-left sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="필요한 자료 담기" className="flex h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white text-sm text-neutral-900 shadow-xl sm:h-[88dvh] sm:rounded-2xl">
        <div className="flex flex-col gap-2.5 border-b border-neutral-100 px-4 pb-2 pt-4">
          <div className="flex items-center gap-2">
            <h2 className="mr-auto min-w-0 truncate text-base font-semibold">필요한 자료 담기</h2>
            <button type="button" onClick={onClose} aria-label="닫기" className="h-8 w-8 rounded-full text-neutral-500 hover:bg-neutral-100">
              ✕
            </button>
          </div>
          <p id="bring-from" className="text-neutral-600">
            가져올 프로젝트를 선택하세요 <span className="whitespace-nowrap text-neutral-400">{opened.length ? `${opened.length}/${MAX}` : `${MAX}개까지 고를 수 있어요`}</span>
          </p>
          <div role="group" aria-labelledby="bring-from" className="-mx-1 flex max-h-[5.5rem] flex-wrap gap-1.5 overflow-y-auto p-1">
            {sources.map((s) => {
              const on = opened.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  disabled={!on && opened.length >= MAX}
                  onClick={() => flipSource(s.id)}
                  className={`flex h-9 max-w-full items-center gap-1.5 rounded-full px-3 ring-1 ring-inset disabled:opacity-40 ${on ? "bg-sky-50 font-medium text-sky-800 ring-sky-500" : "ring-neutral-300 enabled:hover:ring-neutral-700"}`}
                >
                  <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: s.color }} />
                  <span className="min-w-0 truncate">{s.name}</span>
                  <span className="text-neutral-400">{s.picks.length}</span>
                  {on && <span aria-hidden>✓</span>}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-2">
            <div className="-ml-2">{bar}</div>
            <input
              aria-label="자료 찾기"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="메모 · 초성으로 찾기"
              className="h-9 min-w-32 flex-1 rounded-lg border border-neutral-200 px-3 text-base outline-none focus:border-neutral-900 sm:text-sm"
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
          {all && !shown.length && (
            <p className="py-16 text-center text-neutral-500">{!sources.length ? "가져올 다른 자료가 없어요" : found ? "찾는 게 없어요" : "위에서 프로젝트를 고르면 자료가 펼쳐져요"}</p>
          )}
          {shown.map((s) => (
            <section key={s.id} aria-label={s.name} className="pt-4">
              <div className="flex items-center gap-2 rounded-xl bg-neutral-100 px-3 py-2">
                <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: s.color }} />
                <h3 className="min-w-0 truncate font-semibold">{s.name}</h3>
                <span className="text-neutral-400">{s.seen.length}</span>
                {s.seen.length > 0 && groupButton(s.seen, s.id, s.name)}
              </div>
              {!s.seen.length && <p className="py-5 text-center text-neutral-500">이 종류의 자료가 없어요</p>}
              {KINDS.map((k) => {
                const ps = sortPicks(s.seen.filter((p) => ofKind(p, k.key)), sort);
                if (!ps.length) return null;
                const key = `${s.id} ${k.key}`;
                const max = more.has(key) ? ps.length : SHOWN;
                return (
                  <div key={k.key} className="pt-3">
                    <div className="mb-2 flex items-center gap-1.5">
                      <Icon name={k.icon} />
                      <h4 className="font-medium">{k.name}</h4>
                      <span className="text-neutral-400">{ps.length}</span>
                      {groupButton(ps, s.id, `${s.name} ${k.name}`)}
                    </div>
                    <Choices small picks={ps.slice(0, max)} view={view} chosen={[...chosen.keys()]} onToggle={(id) => set([ps.find((p) => p.id === id)!], s.id, !chosen.has(id))} />
                    {ps.length > max && (
                      <button type="button" onClick={() => setMore(new Set([...more, key]))} className="mx-auto mt-2 block rounded-full border border-neutral-300 px-4 py-1.5 hover:border-neutral-700">
                        더 보기 ({ps.length - max}개)
                      </button>
                    )}
                  </div>
                );
              })}
            </section>
          ))}
        </div>

        <div className="flex flex-col gap-2.5 border-t border-neutral-200 p-3 sm:p-4">
          {into ? (
            <p className="truncate text-neutral-600">‘{target?.name}’에 복사해서 넣어요. 원본은 그대로예요</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-[auto_1fr]">
              <div role="radiogroup" aria-label="어디에 담을까요?" className="grid grid-cols-2 gap-1 rounded-xl bg-neutral-100 p-1">
                {(
                  [
                    ["new", "새 프로젝트"],
                    ["old", "기존 프로젝트"],
                  ] as const
                ).map(([k, label]) => (
                  <button key={k} type="button" role="radio" aria-checked={where === k} onClick={() => setWhere(k)} className={`h-9 whitespace-nowrap rounded-lg px-3 ${where === k ? "bg-white font-medium shadow-sm" : "text-neutral-500 hover:text-neutral-900"}`}>
                    {label}
                  </button>
                ))}
              </div>
              {where === "new" ? (
                <input
                  aria-label="새 프로젝트 이름"
                  value={name}
                  maxLength={40}
                  onChange={(e) => setNamed(e.target.value)}
                  placeholder="새 프로젝트 이름"
                  className="h-11 min-w-0 rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-neutral-900 sm:text-sm"
                />
              ) : (
                <label className="relative flex h-11 min-w-0 items-center gap-2 overflow-hidden rounded-xl border border-neutral-300 px-3 has-[:focus-visible]:border-neutral-900">
                  {target && <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: target.color }} />}
                  <span aria-hidden className={`min-w-0 flex-1 truncate ${target ? "" : "text-neutral-400"}`}>
                    {target?.name ?? "어느 프로젝트에 넣을까요?"}
                  </span>
                  <ToolArrow />
                  <select
                    aria-label="넣을 프로젝트"
                    value={toId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setToId(id);
                      setOpened((was) => was.filter((x) => x !== id)); // 넣을 프로젝트에서 가져올 수는 없어요
                      setChosen((was) => new Map([...was].filter(([, from]) => from !== id)));
                    }}
                    className="roomy-select absolute inset-0 h-full w-full cursor-pointer appearance-none text-base opacity-0"
                  >
                    <option value="" disabled>
                      어느 프로젝트에 넣을까요?
                    </option>
                    {targets.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                        {d.status ? ` · ${stateName(d.status)}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}
          {where === "new" && wholes.length > 0 && (
            <label className="flex items-center gap-2 text-neutral-600">
              <input type="checkbox" checked={papers} onChange={(e) => setPapers(e.target.checked)} className="h-4 w-4 accent-sky-600" />
              통째로 고른 프로젝트는 보드 · 일정도 같이
            </label>
          )}
          {fail && (
            <p role="alert" className="text-red-600">
              {fail}
            </p>
          )}
          <div className="flex gap-2">
            <button type="button" disabled={!n} onClick={() => setChosen(new Map())} className="h-11 shrink-0 rounded-xl px-3 text-neutral-600 enabled:hover:bg-neutral-100 disabled:opacity-40">
              선택 해제
            </button>
            <button type="button" disabled={!okay || busy} onClick={() => void put()} className="h-11 min-w-0 flex-1 rounded-xl bg-neutral-900 font-medium text-white enabled:hover:bg-neutral-700 disabled:opacity-40">
              {busy ? "담는 중…" : n ? `${n}개 담기` : "자료를 선택하세요"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
