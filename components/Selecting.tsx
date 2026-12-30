"use client";

// ☑ 여러 개 골라 정리하기 (slices S29 · decisions D27 · D98)
// - [☑ 선택]을 누르면 카드마다 ✓ 덮개가 생겨요 (카드의 [⋮] 자리를 대신 그려요 → PickMenuButton)
// - 아래 막대: 이동 · 복사 · 제외(프로젝트 안에서만) · 삭제 (D145)
// - 문서를 고르면 맨 앞에 [문서 보기](리픽 보기 창), 문서 파일이면 [내려받기]도 (D271 — 문서 칸 [여러 개 골라 열기]를 여기로 합쳤어요)
// - 이동 · 복사는 같은 프로젝트 고르기 창을 써요. 새 프로젝트도 거기서 바로 만들어요
// - 큰 창으로 찾아 가며 골라도 고른 것은 남아요. Esc나 화면을 옮기면 끝나요

import { failNote } from "./failNote";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { bringPicks, createDrawer, deleteDrawer, deletePicks, listDrawers, listPicks, movePicks, putBackDrawers, restorePicks, setDrawerStatus, undoBring, type BringTo } from "@/lib/store";
import { isDone, type Drawer, type Pick } from "@/lib/types";
import { askIfDone, askUser } from "./DoneAsk";
import FeatureHint, { SHOW_HINTS } from "./FeatureHint";
import Icon from "./Icon";
import { pickLabel } from "./PickTile";
import { showUndo } from "./Undo";
import { askSampleOnce, sampleTail } from "./UsageGuide";
import { TIP_LG } from "./look";
import { isDoc, openDocs } from "./DocFile";
import SendOut, { type Out } from "./SendOut";

interface Sel {
  on: boolean;
  bring: boolean; // 📥 [프로젝트에 담기]로 시작했어요 (D211): 담기 버튼 하나만
  ids: Set<string>;
  start: (id?: string, bring?: boolean) => void;
  toggle: (id: string) => void;
  stop: () => void;
  put: (ids: Set<string>) => void;
}
const Ctx = createContext<Sel>({ on: false, bring: false, ids: new Set(), start: () => {}, toggle: () => {}, stop: () => {}, put: () => {} });
export const useSelecting = () => useContext(Ctx);

/** ✓ 동그라미 */
export function CheckDot({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-bold shadow ${on ? "border-blue-600 bg-blue-600 text-white" : "border-white bg-white/70 text-transparent"}`}
    >
      ✓
    </span>
  );
}

/** 고르는 중인 카드를 덮는 칸: 누르면 ✓ */
export function SelectCover({ pick }: { pick: Pick }) {
  const { ids, toggle } = useSelecting();
  const on = ids.has(pick.id);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={`${pickLabel(pick)} 선택`}
      data-select-id={pick.id}
      data-no-hold
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(pick.id);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      className={`absolute inset-0 z-20 cursor-pointer rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-focus ${on ? "bg-blue-600/15 ring-2 ring-inset ring-blue-600" : "hover:bg-black/10"}`}
    >
      <CheckDot on={on} />
    </button>
  );
}

/** 👆 누르기와 길게 누르기가 다르다는 안내 (2026-12-27 사용자): 고르는 중에는 말이 바뀌어요 */
export function HoldHint({ className = "" }: { className?: string }) {
  const { on } = useSelecting();
  if (!SHOW_HINTS) return null;
  return (
    <p className={`text-xs text-secondary ${className}`} aria-live="polite">
      <FeatureHint name={on ? "picking" : "cards"} />
    </p>
  );
}

export function SelectButton({ className = "", label = "선택", bring = false }: { className?: string; label?: string; bring?: boolean }) {
  const { on, start, stop } = useSelecting();
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => (on ? stop() : start(undefined, bring))}
      className={`relative shrink-0 rounded-full px-3 py-1.5 text-sm pointer-coarse:min-h-9 pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-1 ${on ? "bg-blue-600 font-medium text-white" : "text-secondary hover:bg-hover hover:text-primary"} ${className}`}
    >
      {on ? "✓ 선택 중" : <><Icon name="select" />{` ${label}`}</>}
    </button>
  );
}

/** 한 묶음(찾은 결과 · 프로젝트 제목 · 종류)을 한 번에 고르기 (D129). 고르는 중일 때만 나와요 */
export function SelectGroup({ list, label = "모두 선택" }: { list: Pick[]; label?: string }) {
  const { on, ids, put } = useSelecting();
  if (!on || !list.length) return null;
  const all = list.every((p) => ids.has(p.id));
  return (
    <button
      type="button"
      onClick={() => put(all ? new Set([...ids].filter((id) => !list.some((p) => p.id === id))) : new Set([...ids, ...list.map((p) => p.id)]))}
      className={`shrink-0 rounded-full px-3 py-1 text-sm ring-1 ring-inset ${all ? "bg-blue-600 text-white ring-blue-600" : "bg-white text-blue-700 ring-blue-200 hover:bg-info"}`}
    >
      {all ? "선택 해제" : label}
    </button>
  );
}

export default function SelectingProvider({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(false);
  const [bring, setBring] = useState(false);
  const [ids, setIds] = useState<Set<string>>(() => new Set());
  const start = useCallback((id?: string, toBring = false) => {
    setOn(true);
    setBring(toBring);
    setIds(new Set(id ? [id] : []));
  }, []);
  const stop = useCallback(() => {
    setOn(false);
    setIds(new Set());
  }, []);
  const toggle = useCallback(
    (id: string) =>
      setIds((was) => {
        const next = new Set(was);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    [],
  );
  const value = useMemo(() => ({ on, bring, ids, start, toggle, stop, put: setIds }), [on, bring, ids, start, toggle, stop]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {on && (
        <Suspense fallback={null}>
          <SelectBar />
        </Suspense>
      )}
    </Ctx.Provider>
  );
}

/** 이름 뒤 "로/으로": 받침이 없거나 ㄹ이면 "로" */
export const josa = (word: string) => {
  const c = word.trim().charCodeAt(word.trim().length - 1) - 0xac00;
  return c >= 0 && c < 11172 && c % 28 && c % 28 !== 8 ? "으로" : "로";
};

/** 버튼에 올리면 바로 뜨는 설명. 문구는 사용자가 정했어요 (D145) */
const TIPS = {
  read: "고른 문서를 리픽 보기 창에서 함께 엽니다.",
  down: "고른 자료를 내려받습니다. 여러 개면 ZIP으로 묶을 수 있습니다.",
  share: "고른 자료를 카톡 · 메일로 보냅니다.",
  move: "다른 프로젝트로 이동합니다.",
  copy: "원본을 유지하고 다른 프로젝트에 복사합니다.",
  out: "현재 프로젝트에서만 제외합니다. 전체에서 확인할 수 있습니다.",
  trash: "모든 프로젝트와 전체에서 삭제합니다.",
};

function SelectBar() {
  const { ids, stop, bring } = useSelecting();
  const path = usePathname();
  const router = useRouter();
  const from = useRef(path);
  const here = /^\/drawer\/([^/]+)/.exec(path)?.[1]; // 지금 보는 프로젝트
  const [open, setOpen] = useState<"" | "move" | "copy">("");
  // 🌫 이동 · 복사 창은 뒤에 옅은 딤과 함께 부드럽게 열고 닫아요 (사용자 2026-12-21, D283): 닫을 때도 0.18초 동안 남겨 두고 사라지게
  const [shown, setShown] = useState<"" | "move" | "copy">("");
  useEffect(() => {
    const t = setTimeout(() => setShown(open), open ? 0 : 180);
    return () => clearTimeout(t);
  }, [open]);
  const mode = open || shown;
  const leaving = !open && !!shown;
  const [tip, setTip] = useState<keyof typeof TIPS | "">("");
  const [drawers, setDrawers] = useState<Drawer[]>([]);
  const [name, setName] = useState("");
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const n = ids.size;
  const [picks, setPicks] = useState<Pick[]>([]);
  const others = drawers.filter((d) => d.id !== here);
  useEffect(() => {
    void listDrawers().then(setDrawers);
  }, []);
  // 고르는 사이 새로 담은 자료도 알아보게, 모르는 자료를 고르면 다시 읽어요
  const unknown = [...ids].some((id) => !picks.some((p) => p.id === id));
  useEffect(() => {
    if (unknown || !picks.length) void listPicks().then(setPicks);
  }, [unknown, picks.length]);
  const docs = picks.filter((p) => ids.has(p.id) && isDoc(p)); // 📑 고른 것 중 문서 (D271)
  const [out, setOut] = useState<{ how: Out; list: Pick[] } | null>(null); // 📤 다운로드 · 공유 창
  const sendOut = async (how: Out) => {
    const list = picks.filter((p) => ids.has(p.id));
    if (list.length && (await askSampleOnce(list.filter((p) => p.origin).length, how === "share"))) setOut({ how, list }); // 🎁 예시 자료는 한 번 알려요
  };

  useEffect(() => {
    if (from.current !== path) stop();
  }, [path, stop]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("[aria-modal]")) return;
      if (open) setOpen("");
      else stop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, stop]);

  const run = async (job: () => Promise<void | false>) => {
    if (busy) return;
    setBusy(true);
    setFail("");
    try {
      if ((await job()) === false) return setBusy(false); // 안 하기로 했어요
      stop();
    } catch (e) {
      setFail(e instanceof Error && /공간/.test(e.message) ? e.message : failNote("copy", "저장하지 못했어요. 다시 눌러 주세요."));
      setBusy(false);
    }
  };
  /** 복사해서 담아요 (원본은 그대로, 미지정 자료만 그대로 옮겨요). 새 프로젝트면 그리로 가요 (D131) */
  const putInto = (to: BringTo) =>
    run(async () => {
      const live = new Set(drawers.map((d) => d.id));
      const items = picks.filter((p) => ids.has(p.id)).map((p) => ({ id: p.id, from: (here && p.drawerIds.includes(here) ? here : p.drawerIds.find((d) => live.has(d))) ?? null }));
      const asked = "id" in to ? await askIfDone(to.id) : "yes"; // 🔒 완료한 프로젝트 (D132)
      if (asked === "no") return false;
      const done = await bringPicks(items, to);
      if (done.isNew) router.push(`/drawer/${done.drawer.id}`);
      showUndo(`${n}개를 ‘${done.drawer.name}’에 ${bring ? "담았어요 · 원본은 그대로예요" : "복사했어요"}${sampleTail(picks, ids)}`, async () => {
        await undoBring(done);
        if (asked === "reopened") await setDrawerStatus(done.drawer.id, "done");
        if (done.isNew) router.push("/");
      });
    });

  /** 옮겨요: 지금 프로젝트에서 빠지고 고른 프로젝트로 (D145). 홈에서 골랐으면 들어 있던 곳 모두에서 빠져요 */
  const moveTo = (to: { name: string } | { id: string }) =>
    run(async () => {
      const list = [...ids];
      const asked = "id" in to ? await askIfDone(to.id) : "yes"; // 🔒 완료한 프로젝트 (D132)
      if (asked === "no") return false;
      const isNew = "name" in to && !drawers.some((d) => d.name.toLowerCase() === to.name.trim().toLowerCase());
      const dest = "id" in to ? drawers.find((d) => d.id === to.id)! : await createDrawer(to.name);
      if (dest.id === here) {
        setFail("지금 이 프로젝트예요");
        return false;
      }
      const was = await movePicks(list, here ? { add: dest.id, drop: here } : { add: dest.id, only: true });
      if (isNew) router.push(`/drawer/${dest.id}`);
      showUndo(`${n}개를 ‘${dest.name}’${josa(dest.name)} 이동했어요${sampleTail(picks, list)}`, async () => {
        await putBackDrawers(was);
        if (isNew) await deleteDrawer(dest.id);
        if (asked === "reopened") await setDrawerStatus(dest.id, "done");
        if (isNew) router.push(path);
      });
    });
  const sendTo = (to: { name: string } | { id: string }) => void (open === "move" ? moveTo(to) : putInto(to));

  const exclude = () =>
    run(async () => {
      const was = await movePicks([...ids], { drop: here });
      showUndo("현재 프로젝트에서만 제외했습니다. 전체에서 확인할 수 있습니다.", () => putBackDrawers(was)); // 문구는 사용자 (D145)
    });

  const remove = () =>
    run(async () => {
      const list = [...ids];
      if (!(await askUser({ title: `자료 ${n}개를 삭제할까요?`, more: `모든 프로젝트와 [전체]에서 삭제돼요. ${here ? "이 프로젝트에서만 빼려면 [제외]를 누르세요. " : ""}삭제한 뒤 5초 안에는 되돌릴 수 있어요.`, no: "취소", yes: "삭제", danger: true }))) return false;
      await deletePicks(list);
      showUndo(`${n}개를 삭제했어요`, () => restorePicks(list));
    });

  const hover = (k: keyof typeof TIPS) => ({
    "aria-description": TIPS[k],
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && setTip(k),
    onPointerLeave: () => setTip(""),
    onFocus: (e: React.FocusEvent) => e.currentTarget.matches(":focus-visible") && setTip(k),
    onBlur: () => setTip(""),
  });

  // 🎨 고른 자료 막대 바탕 (사용자 2026-12-21, D284): 검정은 딤 위에서 너무 무거워 짙은 회색으로. 흰 글자와 대비 약 10 : 1
  const BAR = "bg-gray-700";
  const btn = "on-dark flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-2 text-sm hover:bg-white/15 max-sm:h-12 max-sm:min-w-11 max-sm:flex-col max-sm:justify-center max-sm:gap-0.5 max-sm:px-1 max-sm:text-[11px] max-sm:[&_svg]:text-base sm:px-3 [&_svg]:text-[#D5D9DE]"; // 아이콘 색은 사용자 표 (D157)

  return (
    <div data-toast data-select-bar className="fixed inset-x-0 bottom-4 z-[60] mx-auto flex w-[calc(100%-1rem)] max-w-xl flex-col gap-2">
      {/* 창 바깥을 누르면 이동 · 복사만 취소해요. 고른 자료는 그대로 (사용자, D145) */}
      {n > 0 && mode && (
        <div
          data-cancel
          aria-hidden
          className={`fixed inset-0 -z-10 bg-inverse/25 ${leaving ? "dim-out" : "dim-in"}`}
          onClick={() => {
            setOpen("");
            setName("");
          }}
        />
      )}
      {/* 📂 이동 · 복사가 같이 쓰는 프로젝트 고르기 (D145) */}
      {n > 0 && mode && (
        <div role="group" aria-label={mode === "move" ? "이동할 프로젝트 선택" : "복사할 프로젝트 선택"} className={`rounded-2xl bg-white p-2 text-sm text-primary shadow-xl ring-1 ring-subtle ${leaving ? "pointer-events-none rise-out" : "rise-in"}`}>
          <p className="px-2 pb-2 pt-1">
            <b className="font-medium">{mode === "move" ? "어디로 이동할까요?" : bring ? "어느 프로젝트에 담을까요?" : "어디에 복사할까요?"}</b>
            <span className="ml-2 text-xs text-tertiary">{mode === "move" ? (here ? "지금 프로젝트에서는 빠져요" : "원래 있던 프로젝트에서는 빠져요") : "원본은 그대로 남아요"}</span>
          </p>
          <ul className="max-h-[40vh] overflow-y-auto">
            {others.map((d) => (
              <li key={d.id}>
                <button type="button" disabled={busy} aria-busy={busy} onClick={() => sendTo({ id: d.id })} className="flex h-10 w-full items-center gap-2 rounded-lg px-2 text-left hover:bg-hover">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: d.color }} aria-hidden />
                  <span className="truncate">{d.name}</span>
                  {isDone(d) && <span className="ml-auto shrink-0 text-xs text-tertiary">완료</span>}
                </button>
              </li>
            ))}
          </ul>
          <form
            aria-label="새 프로젝트 만들기"
            className="mt-1 flex gap-1.5 border-t border-subtle pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) sendTo({ name });
            }}
          >
            <input
              aria-label="새 프로젝트 이름"
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
              placeholder="＋ 새 프로젝트 이름"
              className="h-10 min-w-0 flex-1 rounded-lg border border-default px-3 text-base outline-none sm:text-sm"
            />
            <button type="submit" disabled={!name.trim() || busy} title={!name.trim() ? "프로젝트 이름을 적어 주세요" : undefined} aria-busy={busy} className="whitespace-nowrap rounded-lg bg-action px-3 text-sm text-on-action">
              만들고 {mode === "move" ? "이동" : bring ? "담기" : "복사"}
            </button>
          </form>
        </div>
      )}
      {n > 0 && !open && tip && (
        <p role="tooltip" className={`pointer-events-none self-end ${TIP_LG}`}>
          {TIPS[tip]}
        </p>
      )}
      {/* 📥 담기 (D211): 목적이 담기면 이동 · 삭제 없이 담기 하나만, 안내는 고정 */}
      {bring && !open && (
        <p className="self-center rounded-full bg-white px-3 py-1.5 text-xs text-secondary shadow ring-1 ring-subtle">
          선택한 자료를 복사해서 담아요. 원본은 그대로 유지돼요.
        </p>
      )}
      {bring ? (
        <div role="toolbar" aria-label="고른 자료 담기" className={`flex items-center gap-1 rounded-2xl ${BAR} p-1.5 pl-3 text-white shadow-lg`}>
          <span role="status" className="min-w-0 flex-1 truncate text-sm tabular-nums">
            {fail || (n ? `${n}개 골랐어요` : "담을 자료를 눌러 골라요")}
          </span>
          <button type="button" disabled={!n || busy} title={!n ? "자료를 먼저 골라 주세요" : undefined} aria-busy={busy} aria-expanded={open === "copy"} onClick={() => setOpen(open === "copy" ? "" : "copy")} className="flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-white px-4 text-sm font-semibold text-primary hover:bg-hover">
            <Icon name="copy" /> {n ? `선택한 ${n}개 담기` : "담기"}
          </button>
          <button type="button" aria-label="선택 끝내기" title="선택 끝내기 (Esc)" onClick={stop} className={btn}>
            ✕
          </button>
        </div>
      ) : (
      <div role="toolbar" aria-label="고른 자료 정리" className={`relative flex items-center gap-0.5 rounded-2xl ${BAR} p-1.5 pl-3 text-white shadow-lg max-sm:justify-between max-sm:gap-0 max-sm:pl-1.5`}>
        {/* 폰에서 버튼이 7개면 개수 자리가 없어요 → 막대 위 작은 이름표로 (D271) */}
        <span role="status" className={`min-w-0 flex-1 truncate text-sm tabular-nums max-sm:absolute max-sm:-top-3 max-sm:left-3 max-sm:max-w-[70%] max-sm:flex-none max-sm:rounded-full max-sm:bg-inverse max-sm:px-2.5 max-sm:py-0.5 max-sm:text-xs max-sm:ring-2 max-sm:ring-white`}>
          {fail || (n ? `${n}개` : "자료를 눌러 골라요")}
        </span>
        {docs.length > 0 && (
          <button type="button" disabled={busy} aria-busy={busy} {...hover("read")} onClick={() => openDocs(docs)} className={btn}>
            <Icon name="read" /> 문서 보기
          </button>
        )}
        <button type="button" disabled={!n || busy} title={!n ? "자료를 먼저 골라 주세요" : undefined} {...hover("down")} onClick={() => void sendOut("down")} className={btn}>
          <Icon name="download" /> 다운로드
        </button>
        <button type="button" disabled={!n || busy} title={!n ? "자료를 먼저 골라 주세요" : undefined} {...hover("share")} onClick={() => void sendOut("share")} className={btn}>
          <Icon name="share" /> 공유
        </button>
        {(
          [
            ["move", "이동"],
            ["copy", "복사"],
          ] as const
        ).map(([k, label]) => (
          <button key={k} type="button" disabled={!n || busy} title={!n ? "자료를 먼저 골라 주세요" : undefined} aria-busy={busy} aria-expanded={open === k} {...hover(k)} onClick={() => setOpen(open === k ? "" : k)} className={`${btn} ${open === k ? "bg-white/20" : ""}`}>
            <Icon name={k} /> {label}
          </button>
        ))}
        {here && (
          <button type="button" disabled={!n || busy} title={!n ? "자료를 먼저 골라 주세요" : undefined} aria-busy={busy} {...hover("out")} onClick={() => void exclude()} className={btn}>
            <Icon name="out" /> 제외
          </button>
        )}
        <button type="button" disabled={!n || busy} title={!n ? "자료를 먼저 골라 주세요" : undefined} aria-busy={busy} {...hover("trash")} onClick={() => void remove()} className={btn}>
          <Icon name="trash" /> 삭제
        </button>
        <button type="button" aria-label="선택 끝내기" title="선택 끝내기 (Esc)" onClick={stop} className={`${btn} max-sm:absolute max-sm:-top-[52px] max-sm:right-0 max-sm:h-11 max-sm:w-11 max-sm:rounded-full max-sm:bg-gray-700 max-sm:shadow-lg`}>
          ✕
        </button>
      </div>
      )}
      {out && <SendOut picks={out.list} out={out.how} onClose={() => setOut(null)} onDone={() => { setOut(null); stop(); }} />}
    </div>
  );
}
