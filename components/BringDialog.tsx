"use client";

// 📂 필요한 자료 담기 (D131): 프로젝트를 3개까지 고르고 → 필요한 자료만 눌러 → 새 프로젝트나 진행 중인 프로젝트로
// - fixed (D231 → D236): 홈 [⧉ 자료 복사·이동] → 메뉴 없이 창 하나에서 ① 보낼 자료 → ② 보낼 곳(＋ 새 프로젝트 만들기 · 있는 프로젝트)
//   → ③ 원래 프로젝트에는 [그대로 두기(복사) | 빼기(옮기기)]. 아래 안내 한 줄이 지금 무엇이 일어날지 말해 줘요
// - 홈의 [프로젝트에 담기]와 프로젝트 안의 [추가하기 → 프로젝트에서 가져오기]가 같이 써요 (into = 넣을 프로젝트가 정해져 있을 때)
// - 복사본이 들어가요. 원본은 그대로이고, 원래 프로젝트 이름이 제목으로 달려요 (D129)

import { failNote } from "./failNote";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { askIfDone } from "./DoneAsk";
import Icon, { type IconName } from "./Icon";
import { Choices, ofKind, useChoiceTools, type Kind } from "./PickChoices";
import { stateName } from "./WorkState";
import { ToolArrow } from "./ToolSelect";
import { showUndo } from "./Undo";
import { sortPicks } from "./pickSort";
import { buildDigIndex } from "@/lib/search";
import { bringPicks, savePick, createDrawer, deleteDrawer, listDrawers, listPicks, movePicks, putBackDrawers, setDrawerStatus, undoBring } from "@/lib/store";
import { PICK_STAGES, type Drawer, type Pick } from "@/lib/types";
import { sampleTail } from "./UsageGuide";
import AddWays from "./AddWays";
import { addFiles } from "./addFiles";

const MAX = 3; // 한 번에 펼칠 수 있는 프로젝트 (사용자)
const SHOWN = 24; // 종류마다 처음에 보이는 수 [가정]
const KINDS: { key: Kind; name: string; icon: IconName }[] = [
  ...[...PICK_STAGES].reverse().map(([key, icon, name]) => ({ key, name, icon })), // 최종본 → 시안 → 레퍼런스
  { key: "doc", name: "문서", icon: "doc" },
];
type Source = { id: string; name: string; color: string; picks: Pick[] };

export default function BringDialog({ into, start = "all", fixed, onClose }: { into?: string; start?: Kind; fixed?: boolean; onClose: () => void }) {
  const title = fixed ? "자료 복사·이동" : "필요한 자료 담기";
  const [move, setMove] = useState(false); // ③ 빼기: 복사하지 않고 자료가 있던 프로젝트에서 빼요 (기본은 그대로 두기 — 사용자 "남기기 기준")
  const router = useRouter();
  const [all, setAll] = useState<Pick[] | null>(null);
  const [drawers, setDrawers] = useState<Drawer[]>([]);
  const [opened, setOpened] = useState<string[]>([]); // 펼친 프로젝트
  const [chosen, setChosen] = useState<Map<string, string>>(() => new Map()); // 자료 → 고른 프로젝트
  const [query, setQuery] = useState("");
  const [more, setMore] = useState<Set<string>>(() => new Set());
  const [where, setWhere] = useState<"new" | "old">(fixed || into ? "old" : "new");
  const [toId, setToId] = useState(into ?? "");
  const [named, setNamed] = useState<string | null>(null);
  const [papers, setPapers] = useState(false); // 보드 · 일정도 같이
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const [pq, setPq] = useState(""); // 넣을 프로젝트 찾기 (fixed)
  // 새 프로젝트에 담기: 기존 자료와 함께 새 파일 · 링크도 올려서 한 번에 만들어요 (사용자)
  type Up = { icon: IconName; name: string } & ({ url: string } | { image: File } | { doc: File });
  const [ups, setUps] = useState<Up[]>([]);
  const upload = async (id: string) => {
    for (const it of ups) if ("url" in it) await savePick({ kind: "link", url: it.url, drawerId: id });
    const images = ups.flatMap((it) => ("image" in it ? [it.image] : []));
    const docs = ups.flatMap((it) => ("doc" in it ? [it.doc] : []));
    if (images.length) await addFiles(images, { drawerId: id, stage: "ref" });
    if (docs.length) await addFiles(docs, { drawerId: id, stage: "doc" });
  };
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

  // fixed: 왼쪽은 프로젝트 하나씩 보여요 — 바꿔도 고른 자료는 그대로 남아요 (여러 프로젝트에서 골라 담기)
  const cur = opened[0] && sources.some((s) => s.id === opened[0]) ? opened[0] : sources[0]?.id;
  // 프로젝트를 바꿔도 보던 자리를 기억해요 (D236)
  const leftRef = useRef<HTMLElement>(null);
  const spots = useRef(new Map<string, number>());
  const showSource = (id: string) => {
    const box = leftRef.current;
    if (box && cur) spots.current.set(cur, box.scrollTop);
    setOpened([id]);
    requestAnimationFrame(() => box && (box.scrollTop = spots.current.get(id) ?? 0));
  };

  // 넣을 프로젝트가 바뀌면 거기 이미 있는 자료는 저절로 빠져요
  const can = new Set(sources.flatMap((s) => s.picks.map((p) => p.id)));
  const ready = [...chosen].filter(([id]) => can.has(id));
  const n = ready.length;
  const used = sources.filter((s) => ready.some(([, from]) => from === s.id));
  const wholes = used.filter((s) => s.id !== "none" && s.picks.every((p) => chosen.get(p.id) === s.id)); // 통째로 고른 프로젝트
  const auto = (used.length === 1 ? (move ? `${used[0].name} 나눔` : `${used[0].name} 복사본`) : used.map((s) => s.name).join(" + ")).slice(0, 40);
  const name = named ?? (fixed ? "" : auto); // ⧉ 복사·이동 창은 이름을 직접 적어요 — "복사본" 자동 이름은 통째 복제로 오해해요 (D236)
  // 진행 중인 것을 먼저, 끝난 것은 맨 뒤로
  const rank = (d: Drawer) => (d.status === "doing" ? 0 : d.status === "done" || d.status === "closed" ? 2 : 1);
  const targets = [...drawers].sort((a, b) => rank(a) - rank(b));
  const target = drawers.find((d) => d.id === toId);
  const okay = (n > 0 || (!!fixed && where === "new" && ups.length > 0)) && (where === "new" ? !!name.trim() : !!target);
  const fromText = used.length ? used.map((s) => `‘${s.name}’`).join(" · ") : "다른 프로젝트";
  const guide = !n
    ? where === "new"
      ? move
        ? "옮길 자료를 골라요. 새 프로젝트를 만들어 옮기고, 자료가 있던 프로젝트에서는 빠져요."
        : "프로젝트를 고르고 담을 자료를 눌러요. 고른 자료를 복사해서 새 프로젝트를 만들어요."
      : move
        ? "옮길 자료와 옮길 프로젝트를 골라요. 자료가 있던 프로젝트에서는 빠져요."
        : "넣을 프로젝트와 담을 자료를 골라요. 고른 자료를 복사해서 더하고, 자료가 있던 프로젝트에도 그대로 남아요."
    : `${fromText}에서 고른 ${n}개를 ${move ? "옮겨서" : "복사해서"} ${
        where === "new" ? `새 프로젝트 ‘${name.trim() || "이름 없음"}’에 담아요` : target ? `‘${target.name}’에 더해요` : "고른 프로젝트에 더해요"
      }. ${move ? "자료가 있던 프로젝트에서는 빠져요." : "자료가 있던 프로젝트에도 그대로 남아요."}`;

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
      if (fixed && where === "new" && !n) {
        // 고른 자료 없이 새 파일만: 빈 프로젝트를 만들고 올려요
        const made = await createDrawer(name);
        await upload(made.id);
        onClose();
        router.push(`/drawer/${made.id}`);
        return;
      }
      if (move) {
        // ⇄ 옮기기: 고른 프로젝트마다 그 프로젝트에서 빼고 넣을 곳에 넣어요 (복사본을 만들지 않아요)
        const to = where === "new" ? await createDrawer(name) : target!;
        if (where === "new" && ups.length) await upload(to.id);
        const was = new Map<string, string[]>();
        for (const s of used) {
          const ids = ready.filter(([, from]) => from === s.id).map(([id]) => id);
          const back = await movePicks(ids, s.id === "none" ? { add: to.id } : { add: to.id, drop: s.id });
          back.forEach((v, k) => was.set(k, v));
        }
        onClose();
        if (window.location.pathname !== `/drawer/${to.id}`) router.push(`/drawer/${to.id}`);
        showUndo(`${n}개를 ‘${to.name}’(으)로 옮겼어요`, async () => {
          await putBackDrawers(was);
          if (asked === "reopened") await setDrawerStatus(toId, "done");
          if (where === "new") {
            await deleteDrawer(to.id);
            router.push("/");
          }
        });
        return;
      }
      const done = await bringPicks(
        ready.map(([id, from]) => ({ id, from: from === "none" ? null : from })),
        where === "new" ? { name, papersOf: papers ? wholes.map((s) => s.id) : [] } : { id: toId },
      );
      if (fixed && where === "new" && ups.length) await upload(done.drawer.id);
      onClose();
      const here = window.location.pathname === `/drawer/${done.drawer.id}`;
      if (!here) router.push(`/drawer/${done.drawer.id}`);
      showUndo(`${n}개를 ‘${done.drawer.name}’에 담았어요${sampleTail(sources.flatMap((s) => s.picks), ready.map(([id]) => id))}`, async () => {
        await undoBring(done);
        if (asked === "reopened") await setDrawerStatus(toId, "done");
        if (done.isNew) router.push("/");
      });
    } catch (e) {
      setFail(e instanceof Error && /공간/.test(e.message) ? e.message : failNote("bring", "저장하지 못했어요. 다시 눌러 주세요."));
      setBusy(false);
    }
  };

  // ⧉ 홈 [자료 복사·이동] 창 (D236 · 사용자 검토): 왼쪽 자료 선택 · 오른쪽 대상 프로젝트(기존 | ＋ 새) · 작업 방식(복사 | 이동)
  // 버튼: PC 40px · 폰 44px (손가락 터치 권장 크기). 문구는 상태마다: 자료를 선택해 주세요 → 프로젝트를 선택해 주세요 → 3개 복사하기 …
  if (fixed) {
    const src = sources.find((s) => s.id === cur);
    const seen = src ? src.picks.filter((p) => (!found || found.has(p.id)) && ofKind(p, kind)) : [];
    const m = where === "new" ? ups.length : 0;
    const isNew = where === "new";
    const verb = move ? "이동하기" : "복사하기";
    const label =
      !n && !m
        ? "자료를 선택해 주세요"
        : isNew
          ? !name.trim()
            ? "프로젝트 이름을 적어 주세요"
            : `만들고 ${n ? verb : "추가하기"}`
          : !target
            ? "프로젝트를 선택해 주세요"
            : `${n}개 ${verb}`;
    const usedIds = new Set(used.map((s) => s.id));
    const pick = (id: string) => {
      setWhere("old");
      setToId(id);
    };
    const words = pq.trim().toLowerCase();
    const list = targets
      .filter((d) => !words || d.name.toLowerCase().includes(words))
      .sort((a, b) => rank(a) - rank(b) || (b.lastUsedAt ?? b.updatedAt).localeCompare(a.lastUsedAt ?? a.updatedAt));
    const allOf = (picks: Pick[], label: string) => {
      const whole = picks.length > 0 && picks.every((p) => chosen.has(p.id));
      return (
        <button type="button" aria-label={`${label} ${whole ? "모두 빼기" : "모두 선택"}`} onClick={() => set(picks, cur!, !whole)} className="-my-3 ml-auto min-h-11 shrink-0 rounded px-2 py-3 text-[13px] text-sky-700 hover:underline sm:my-0 sm:min-h-6 sm:px-1 sm:py-1">
          {whole ? "모두 빼기" : "모두 선택"}
        </button>
      );
    };
    const row = (on: boolean) => `flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left sm:min-h-10 ${on ? "bg-sky-50 font-medium text-sky-900 ring-1 ring-inset ring-sky-200" : "hover:bg-neutral-100 disabled:hover:bg-transparent"}`;
    const check = (
      <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sky-600 text-[11px] text-white">
        ✓
      </span>
    );
    const BTN = "h-11 rounded-xl px-5 sm:h-10"; // 폰 44px · PC 40px
    return (
      <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 text-left sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div role="dialog" aria-modal="true" aria-label={title} className="flex h-[92dvh] w-full max-w-[960px] flex-col overflow-hidden rounded-t-2xl bg-white text-sm text-neutral-900 shadow-xl sm:h-[85dvh] sm:rounded-2xl">
          <div className="flex items-center gap-2 border-b border-neutral-200 px-5 py-4 sm:px-6">
            <div className="mr-auto min-w-0">
              <h2 className="truncate text-xl font-bold">{title}</h2>
              <p className="text-[13px] text-neutral-500">다른 프로젝트로 자료를 복사하거나 옮겨요.</p>
            </div>
            <button type="button" onClick={onClose} aria-label="닫기" className="grid h-11 w-11 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 sm:h-10 sm:w-10">
              ✕
            </button>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto sm:grid sm:grid-cols-[minmax(0,58fr)_minmax(0,42fr)] sm:overflow-hidden">
            {/* 왼쪽: 자료 선택 (스크롤 따로) */}
            <section ref={leftRef} aria-labelledby="bring-left" className="flex shrink-0 flex-col gap-3 px-5 pt-4 sm:min-h-0 sm:shrink sm:overflow-y-auto sm:p-6 [&>*]:shrink-0">
              <div className="flex items-center gap-2">
                <h3 id="bring-left" className="text-base font-semibold">
                  자료 선택
                </h3>
                {src && src.picks.length > 0 && allOf(src.picks, src.name)}
              </div>
              {!sources.length ? (
                <p className="py-16 text-center text-neutral-500">{all ? "복사할 수 있는 자료가 없어요" : "불러오는 중…"}</p>
              ) : (
                <>
                  <div role="tablist" aria-label="자료가 있는 프로젝트" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
                    {sources.map((s) => {
                      const on = s.id === cur;
                      const got = ready.filter(([, from]) => from === s.id).length;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          role="tab"
                          aria-selected={on}
                          aria-label={`${s.name} ${s.picks.length}개${got ? `, ${got}개 고름` : ""}`}
                          onClick={() => showSource(s.id)}
                          className={`flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 font-medium sm:h-9 ${on ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300 hover:border-neutral-500"}`}
                        >
                          <span aria-hidden className="h-2 w-2 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: s.color }} />
                          {s.name}
                          {got > 0 && <span className={`grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] font-semibold ${on ? "bg-white text-neutral-900" : "bg-sky-600 text-white"}`}>{got}</span>}
                        </button>
                      );
                    })}
                  </div>
                  <p className="-mt-1 text-[13px] text-neutral-500">다른 프로젝트를 눌러도 고른 자료는 그대로 남아요. 여러 프로젝트에서 골라 한 번에 복사할 수 있어요.</p>
                  <div className="flex flex-wrap items-center gap-x-2">
                    <div className="-ml-2">{bar}</div>
                    <input
                      aria-label="자료 찾기"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="메모 · 초성으로 찾기"
                      className="h-11 min-w-32 flex-1 rounded-lg border border-neutral-200 px-3 text-base sm:h-10 outline-none focus:border-neutral-900 sm:text-sm"
                    />
                  </div>
                  {!seen.length && <p className="py-10 text-center text-neutral-500">{found ? "찾는 게 없어요" : "이 종류의 자료가 없어요"}</p>}
                  {KINDS.map((k) => {
                    const ps = sortPicks(seen.filter((p) => ofKind(p, k.key)), sort);
                    if (!ps.length) return null;
                    const key = `${cur} ${k.key}`;
                    const max = more.has(key) ? ps.length : SHOWN;
                    return (
                      <div key={k.key} className="pt-1">
                        <div className="mb-2 flex items-center gap-1.5">
                          <Icon name={k.icon} />
                          <h4 className="font-semibold">{k.name}</h4>
                          <span className="text-neutral-500">{ps.length}</span>
                          {allOf(ps, `${src?.name} ${k.name}`)}
                        </div>
                        <Choices small picks={ps.slice(0, max)} view={view} chosen={[...chosen.keys()]} onToggle={(id) => set([ps.find((p) => p.id === id)!], cur!, !chosen.has(id))} />
                        {ps.length > max && (
                          <button type="button" onClick={() => setMore(new Set([...more, key]))} className="mx-auto mt-2 block rounded-full border border-neutral-300 px-4 py-1.5 hover:border-neutral-700">
                            더 보기 ({ps.length - max}개)
                          </button>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </section>

            {/* 오른쪽: 대상 프로젝트 · 작업 방식 (스크롤 따로) */}
            <section aria-labelledby="bring-right" className="flex shrink-0 flex-col gap-3 border-t border-neutral-200 bg-neutral-50/60 px-5 py-4 sm:min-h-0 sm:shrink sm:overflow-y-auto sm:border-t-0 sm:border-l sm:p-6 [&>*]:shrink-0">
              <h3 id="bring-right" className="text-base font-semibold">
                대상 프로젝트
              </h3>
              <div role="tablist" aria-label="대상 프로젝트 고르기" className="grid grid-cols-2 gap-1 rounded-xl bg-neutral-200/70 p-1">
                {(
                  [
                    ["old", "기존 프로젝트"],
                    ["new", "＋ 새 프로젝트"],
                  ] as const
                ).map(([k, word]) => (
                  <button key={k} type="button" role="tab" aria-selected={where === k} onClick={() => setWhere(k)} className={`h-11 rounded-lg font-medium sm:h-9 ${where === k ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-600 hover:text-neutral-900"}`}>
                    {word}
                  </button>
                ))}
              </div>
              {isNew ? (
                <div className="flex flex-col gap-2">
                  <input
                    aria-label="새 프로젝트 이름"
                    value={name}
                    maxLength={40}
                    onChange={(e) => setNamed(e.target.value)}
                    placeholder="새 프로젝트 이름 (예: 브랜드 리뉴얼)"
                    className="h-11 min-w-0 rounded-lg border border-neutral-300 bg-white px-3 text-base outline-none focus:border-neutral-900 sm:h-10 sm:text-sm"
                  />
                  <p className="mt-1 font-medium">
                    자료 추가 <span className="font-normal text-neutral-500">(선택)</span>
                  </p>
                  <AddWays
                    onUrl={(url) => setUps((was) => [...was, { icon: "link", name: url, url }])}
                    onImage={(file) => {
                      const image = file instanceof File ? file : new File([file], "캡처.png", { type: file.type });
                      setUps((was) => [...was, { icon: "image", name: image.name, image }]);
                    }}
                    onDocs={(files) => setUps((was) => [...was, ...files.map((doc) => ({ icon: "doc" as const, name: doc.name, doc }))])}
                  />
                  {ups.length > 0 && (
                    <ul aria-label="새로 올릴 자료" className="flex max-h-32 flex-col gap-1 overflow-y-auto text-neutral-700">
                      {ups.map((it, i) => (
                        <li key={i} className="flex items-center gap-2 rounded-lg bg-white py-1 pl-3 pr-1">
                          <Icon name={it.icon} />
                          <span className="min-w-0 flex-1 truncate">{it.name}</span>
                          <button type="button" aria-label={`${it.name} 빼기`} onClick={() => setUps(ups.filter((_, k) => k !== i))} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900">
                            ✕
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {!move && wholes.length > 0 && (
                    <label className="flex items-center gap-2 text-neutral-600">
                      <input type="checkbox" checked={papers} onChange={(e) => setPapers(e.target.checked)} className="h-4 w-4 accent-sky-600" />
                      통째로 고른 프로젝트는 보드 · 일정도 같이
                    </label>
                  )}
                </div>
              ) : (
                <div role="radiogroup" aria-label="대상 프로젝트" className="flex flex-col gap-1">
                  <label className="mb-1 flex h-11 items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 has-[:focus-visible]:border-neutral-900 sm:h-10">
                    <Icon name="search" />
                    <input aria-label="프로젝트 검색" value={pq} onChange={(e) => setPq(e.target.value)} placeholder="프로젝트 검색" className="min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm" />
                  </label>
                  {!list.length && <p className="py-6 text-center text-neutral-500">{words ? "찾는 프로젝트가 없어요" : "기존 프로젝트가 없어요"}</p>}
                  {list.map((d) => {
                    const on = d.id === toId;
                    const self = usedIds.has(d.id); // 고른 자료가 있는 프로젝트는 대상이 될 수 없어요 (D236)
                    return (
                      <button key={d.id} type="button" role="radio" aria-checked={on} aria-label={d.name} disabled={self} onClick={() => pick(d.id)} className={`${row(on)} disabled:cursor-not-allowed disabled:opacity-45`}>
                        <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: d.color }} />
                        <span className="min-w-0 flex-1 truncate">{d.name}</span>
                        <span className="shrink-0 text-xs text-neutral-500">{self ? "고른 자료가 있는 곳" : d.status ? stateName(d.status) : ""}</span>
                        {on && check}
                      </button>
                    );
                  })}
                </div>
              )}

              <h3 id="bring-way" className="mt-3 text-base font-semibold">
                작업 방식
              </h3>
              <div role="radiogroup" aria-labelledby="bring-way" className="flex flex-col gap-1">
                {(
                  [
                    [false, "복사", "원래 프로젝트에도 남아요."],
                    [true, "이동", "원래 프로젝트에서는 빠져요."],
                  ] as const
                ).map(([k, word, sub]) => (
                  <label key={word} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 sm:min-h-10 ${move === k ? "bg-white ring-1 ring-inset ring-neutral-300" : "hover:bg-neutral-100"}`}>
                    <input type="radio" name="bring-way" checked={move === k} onChange={() => setMove(k)} className="h-4 w-4 accent-[var(--color-ink)]" />
                    <span className="font-medium">{word}</span>
                    <span className="text-[13px] text-neutral-500">{sub}</span>
                  </label>
                ))}
              </div>
            </section>
          </div>

          {/* 아래: 고른 수 · 버튼 */}
          <div className="flex flex-wrap items-center gap-2 border-t border-neutral-200 px-5 py-3 sm:px-6 sm:py-4">
            <span className="font-semibold">자료 {n}개 선택{m ? ` · 새로 올릴 ${m}개` : ""}</span>
            <span aria-hidden className="h-4 w-px bg-neutral-300" />
            <button type="button" disabled={!n} onClick={() => setChosen(new Map())} className="-my-3 min-h-11 rounded px-2 py-3 text-neutral-600 enabled:hover:text-neutral-900 disabled:opacity-40 sm:my-0 sm:min-h-6 sm:px-1 sm:py-1">
              선택 해제
            </button>
            {fail && (
              <p role="alert" className="basis-full text-red-600 sm:basis-auto">
                {fail}
              </p>
            )}
            <div className="ml-auto flex gap-2 max-sm:w-full">
              <button type="button" onClick={onClose} className={`${BTN} border border-neutral-300 hover:border-neutral-500 max-sm:flex-1`}>
                취소
              </button>
              {/* 아직 못 누를 때도 누르면 해야 할 곳으로 데려가요 (폰은 아래로 한참 내려가야 해서 — D236) */}
              <button
                type="button"
                aria-disabled={!okay || busy}
                onClick={() => {
                  if (busy) return;
                  if (okay) return void put();
                  const go = (el: Element | null) => el?.scrollIntoView({ behavior: "smooth", block: "start" });
                  if (!n && !m) return go(document.getElementById("bring-left"));
                  go(document.getElementById("bring-right"));
                  if (isNew) setTimeout(() => (document.querySelector('[aria-label="새 프로젝트 이름"]') as HTMLInputElement | null)?.focus(), 300);
                }}
                className={`${BTN} min-w-36 font-medium max-sm:flex-[2] ${okay && !busy ? "bg-ink text-white hover:bg-ink-soft" : "bg-neutral-200 text-neutral-600"}`}
              >
                {busy ? (move ? "옮기는 중…" : "복사하는 중…") : label}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 text-left sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="flex h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white text-sm text-neutral-900 shadow-xl sm:h-[88dvh] sm:rounded-2xl">
        <div className="flex flex-col gap-2.5 border-b border-neutral-100 px-4 pb-2 pt-4">
          <div className="flex items-center gap-2">
            <h2 className="mr-auto min-w-0 truncate text-base font-semibold">{title}</h2>
            <button type="button" onClick={onClose} aria-label="닫기" className="h-8 w-8 rounded-full text-neutral-500 hover:bg-neutral-100">
              ✕
            </button>
          </div>
          <p id="bring-from" className="text-neutral-600">
            가져올 프로젝트를 선택하세요 <span className="whitespace-nowrap text-neutral-500">{opened.length ? `${opened.length}/${MAX}` : `${MAX}개까지 고를 수 있어요`}</span>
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
                  <span className="text-neutral-500">{s.picks.length}</span>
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
                <span className="text-neutral-500">{s.seen.length}</span>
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
                      <span className="text-neutral-500">{ps.length}</span>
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
          {fixed && (
            <>
              {/* ℹ️ 지금 무엇이 일어나는지 (D228) — 고른 수 · 넣을 곳 · 자료가 있던 프로젝트가 어떻게 되는지 */}
              <p role="status" className="hang rounded-xl bg-sky-50 px-3 py-2 text-xs leading-relaxed text-sky-900">
                <span className="hang-i" aria-hidden>
                  <Icon name="info" />
                </span>
                {guide}
              </p>
            </>
          )}
          {into ? (
            <p className="truncate text-neutral-600">‘{target?.name}’에 복사해서 넣어요. 원본은 그대로예요</p>
          ) : (
            <div className={fixed && !move ? "grid" : "grid gap-2 sm:grid-cols-[auto_1fr]"}>
              {(!fixed || move) && <div role="radiogroup" aria-label={move ? "어디로 옮길까요?" : "어디에 담을까요?"} className="grid grid-cols-2 gap-1 rounded-xl bg-neutral-100 p-1">
                {(
                  [
                    ["new", "새 프로젝트"],
                    ["old", "기존 프로젝트"],
                  ] as const
                ).map(([k, label]) => (
                  <button key={k} type="button" role="radio" aria-checked={where === k} onClick={() => setWhere(k)} className={`h-9 whitespace-nowrap rounded-lg px-3 ${where === k ? "bg-white font-medium shadow-sm" : "text-neutral-600 hover:text-neutral-900"}`}>
                    {label}
                  </button>
                ))}
              </div>}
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
                  <span aria-hidden className={`min-w-0 flex-1 truncate ${target ? "" : "text-neutral-500"}`}>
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
                    <option value="" disabled hidden>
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
          {!move && where === "new" && wholes.length > 0 && (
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
            <button type="button" disabled={!okay || busy} onClick={() => void put()} className="h-11 min-w-0 flex-1 rounded-xl bg-ink font-medium text-white enabled:hover:bg-ink-soft disabled:opacity-40">
              {busy ? (move ? "옮기는 중…" : "담는 중…") : n ? `${where === "new" ? "만들고 " : ""}${n}개 ${move ? "이동하기" : "담기"}` : "자료를 선택하세요"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
