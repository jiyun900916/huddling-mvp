"use client";
import { BTN_MAIN, BTN_TEXT, PAGE, PAGE_PAD } from "./ui";

// 홈 화면 (slices S1·S2·S5): 큰 창 + 픽하기 창 + 📚 드로어별 보기 (디그 중에는 결과 카드)
// 페이지 어디서나 Ctrl/⌘+V로 링크를 붙여 넣으면 픽하기 창이 떠요 (D26).

import { failNote } from "./failNote";
import MyWordsLine, { useMyWords } from "./MyWords";
import { isDoc } from "./DocFile";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { isRepickFile, openRepickFile } from "./backupFile";
import Icon from "./Icon";
import { scopeIds, scopeName } from "./StatusFilter";
import { isSame, textHas, useFindMore } from "./findMore";
import FoundMore from "./FoundMore";
import BigBox from "./BigBox";
import Loading from "./Loading";
import { NewProjectInline } from "./NewProject";
import { MADE_KEY, START_KEY } from "./ResetDialog";
const noSub = () => () => {};
const madeBefore = () => {
  try {
    return localStorage.getItem(MADE_KEY) === "1";
  } catch {
    return false;
  }
};
import PickDialog, { type Incoming } from "./PickDialog";
import { tellUser } from "./DoneAsk";
import DrawerShelves from "./DrawerShelves";
import PickList from "./PickList";
import { loadStep } from "./progress";
import { HoldHint, SelectButton, SelectGroup } from "./Selecting";
import { FilesBlockedError, StorageFullError, addRecentDig, canKeepFiles, dropRecentDigs, getRecentDigs, listDrawers, listPicks, onStoreChange, setPickDocText } from "@/lib/store";
import { buildDigIndex, foundInDoc, type FoundLine } from "@/lib/search";
import FixNote from "./FixNote";
import { fillMissingDocText } from "@/lib/office";
import { tryWords } from "@/lib/tryWords";
import { fillMissingPreviews } from "@/lib/preview";
import type { Drawer, Pick } from "@/lib/types";
import SampleHideAsk from "./SampleHideAsk";
import SaveToast, { type SavedNotice } from "./SaveToast";
import { isImageFile } from "@/lib/image";
import { draggedFrom, findUrl, toPickableUrl } from "@/lib/url";
import { SAMPLES, SampleDownloadError, SampleGone, createSampleDrawer, isMine, sampleForTour, type SampleKey } from "./sampleDrawer";
import { SampleShowButton } from "./SampleHideDialog";
import { SampleLine } from "./SampleNav";
import FilmIntro from "./FilmIntro";
import HomeDash, { SampleCards } from "./HomeDash";
import { DEMO_WORDS, LandingAll, LandingFold, LandingHero, LandingMore, LandingWords } from "./Landing";
import { useHiddenSamples } from "./useHiddenSamples";
import { useTourReset, whenNoTour, tourListOn, watchTourList } from "./tourReset";

function isOtherTextField(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest("[data-bigbox], [data-addways]")) return false;
  return target.isContentEditable || target.tagName === "INPUT" || target.tagName === "TEXTAREA";
}

const without = <T,>(list: T[], top: T[]) => list.filter((h) => !top.includes(h));
const onlyPart = (list: Pick[] | null, some: Set<string>) => !!list?.length && list.every((p) => some.has(p.id));
/** 자료보다 먼저 보일 일정 · 보드 글: 두 낱말 이상 쳤고, 이름이 똑같거나 (자료가 일부만 맞을 때) 친 말이 다 든 것 */
const topOf = <T extends { text: string }>(hits: T[], query: string, list: Pick[] | null, onlySome: boolean): T[] =>
  list?.length && /\S\s+\S/.test(query) ? [...hits.filter((h) => isSame(h.text, query)), ...hits.filter((h) => onlySome && !isSame(h.text, query) && textHas(h.text, query))] : [];

type Kind = "all" | "image" | "doc" | "link" | "confirm" | "final";
/** 검색창 아래 종류 고르기 (D211) */
// 🔎 찾은 것 종류 (D211 · D240: 아이콘 + 개수, 지금 고른 것만 이름까지 · PC는 마우스를 올리면 이름)
const KINDS: [Kind, string, (p: Pick) => boolean, "all" | "image" | "doc" | "link" | "confirm" | "final"][] = [
  ["all", "전체 자료", () => true, "all"], // 위 탭 "전체 결과"와 구분 (6-1)
  ["image", "이미지", (p) => p.kind === "image", "image"],
  ["doc", "문서", isDoc, "doc"],
  ["link", "링크", (p) => p.kind === "link" && !isDoc(p), "link"],
  ["confirm", "시안", (p) => p.stage === "confirm", "confirm"],
  ["final", "최종본", (p) => p.stage === "final", "final"],
];

export default function HomeScreen() {
  const [pending, setPending] = useState<Incoming | null>(null);
  const [picks, setPicks] = useState<Pick[] | null>(null);
  const [drawers, setDrawers] = useState<Drawer[]>([]);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [scopeId, setScope] = useState("all"); // 찾을 곳 (D128). 열 때마다 전체부터
  const scope = scopeIds(scopeId, drawers)?.size === 0 ? "all" : scopeId; // 지운 프로젝트 · 이제 없는 상태면 전체로
  const [recentDigs, setRecentDigs] = useState<string[]>([]);

  // 🔍 디그 (S4): 픽·드로어가 바뀔 때 장부를 다시 만들고, 치는 동안 바로 찾아요
  const index = useMemo(() => buildDigIndex(picks ?? [], drawers), [picks, drawers]);
  const digging = query.trim().length > 0;
  // 낱말이 여럿이면 모두 맞는 것 먼저, 하나만 맞는 것은 아래 따로 (D202)
  const [myWords, setMyWordsList] = useMyWords(); // 📖 내 사전 (D210): 바뀌면 다시 찾아요
  // 🔤 오타를 고쳐 찾았을 때 [친 말 그대로 찾기]를 누르면 이 검색어에서만 고치지 않아요 (D247)
  const [asTyped, setAsTyped] = useState("");
  const found = useMemo(
    () => (digging && picks ? index.searchParts(query, { asTyped: asTyped !== "" && asTyped === query.trim() }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- myWords가 바뀌면 같은 말이 달라져요
    [digging, index, picks, query, myWords, asTyped],
  );
  // 🔤 추천검색어 옆 숫자: 그 말로 찾으면 나오는 자료 수 (D249)
  const countOf = useCallback(
    (w: string) => {
      const r = index.searchParts(w, { asTyped: true });
      return r.all.length; // 그 말이 실제로 적힌 자료만 (유사어로 넓힌 건 빼요 — 다 같은 숫자가 돼서)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- myWords가 바뀌면 유사어가 달라져요
    [index, myWords],
  );
  const someIds = useMemo(() => new Set(found?.some ?? []), [found]);
  const wideIds = useMemo(() => new Set(found?.wide ?? []), [found]);
  const allResults = useMemo(() => {
    if (!found || !picks) return null;
    const byId = new Map(picks.map((p) => [p.id, p]));
    return [...found.all, ...found.wide, ...found.some].flatMap((id) => byId.get(id) ?? []);
  }, [found, picks]);
  // 🙈 전체에서 찾을 땐 숨긴 예시에만 든 자료는 빼요 (D239) — 그 예시를 찾을 곳으로 고르면 보여요
  const [hiddenSamples] = useHiddenSamples();
  const [withHidden, setWithHidden] = useState(""); // 이 검색어에서만 숨긴 예시도 함께 보기
  const showHidden = withHidden === query.trim() && withHidden !== "";
  const hiddenSet = useMemo(() => new Set(drawers.filter((d) => d.sample && hiddenSamples.ids.includes(d.id)).map((d) => d.id)), [drawers, hiddenSamples]);
  const onlyHidden = useCallback((p: Pick) => p.drawerIds.length > 0 && p.drawerIds.every((id) => hiddenSet.has(id)), [hiddenSet]);
  const scoped = useMemo(
    () => (scope === "all" ? (allResults?.filter((p) => showHidden || !onlyHidden(p)) ?? null) : (allResults?.filter((p) => p.drawerIds.some((id) => scopeIds(scope, drawers)?.has(id))) ?? null)),
    [allResults, scope, onlyHidden, showHidden, drawers],
  );
  const hiddenFound = scope === "all" && !showHidden ? (allResults?.filter(onlyHidden).length ?? 0) : 0;
  const hiddenBtn = hiddenFound > 0 && (
    <button type="button" onClick={() => setWithHidden(query.trim())} className="inline-flex min-h-6 items-center gap-1 rounded px-1 text-sm text-secondary underline-offset-2 hover:text-primary hover:underline max-sm:min-h-11">
      <Icon name="eye" /> 숨긴 예시 {hiddenFound}개도 보기
    </button>
  );
  // 🔎 찾은 것 좁히기 (D211): 종류 · 정확히 일치만
  const [kind, setKind] = useState<Kind>("all");
  const [strict, setStrict] = useState(false);
  const narrowed = kind !== "all" || strict; // 종류 · 정확히 일치만으로 좁혔어요
  // 🔎 어디서 찾을지 (D240): 모두 · 자료 · 보드 · 일정. 보드 글 · 일정은 상태와 같이 보여요
  const [area, setArea] = useState<"all" | "pick" | "board" | "plan">("all");
  const unNarrow = () => {
    setKind("all");
    setStrict(false);
    setArea("all");
  };
  /** 🔎 검색창 ✕: 찾기를 끝내고 원래 목록으로 (검색어 · 좁히기 · 숨긴 예시 보기를 같이 풀어요) */
  const clearSearch = () => {
    setQuery("");
    setScope("all"); // 검색어를 지우면 찾을 곳도 전체로 (5-4 · 사용자)
    unNarrow();
    setWithHidden("");
  };
  /** 검색어가 바뀌면 앞에서 고른 종류 · 보드 · 일정 · 정확히 일치만은 처음으로 → 같은 말이면 늘 같은 결과
   *  (2026-12-27 사용자: "칠 때마다 결과값이 달라?" — 지우고 다시 쳐도 [일정]이 남아 로고 19개가 2개로 보였어요) */
  const typeQuery = (q: string) => {
    setQuery(q);
    if (q.trim() !== query.trim()) {
      unNarrow();
      setAsTyped("");
      setWithHidden("");
    }
    if (!q.trim()) setScope("all"); // 글자를 다 지워도 같아요 (5-4)
  };
  // 오타를 고쳐 찾은 건 '정확히 일치'가 아니에요 (D247)
  const exactIds = useMemo(() => new Set(found?.fix ? [] : (found?.all ?? [])), [found]);
  const results = useMemo(
    () => scoped?.filter((p) => KINDS.find(([k]) => k === kind)![2](p) && (!strict || exactIds.has(p.id))) ?? null,
    [scoped, kind, strict, exactIds],
  );
  const where = scopeName(scope, drawers);
  const more = useFindMore(query, drawers, { fix: found?.fix?.to, exact: strict, asTyped: asTyped !== "" && asTyped === query.trim(), empty: allResults?.length === 0 });
  const pickMap = useMemo(() => new Map((picks ?? []).map((p) => [p.id, p])), [picks]);
  const inScope = (id: string) => {
    const ids = scopeIds(scope, drawers);
    return ids ? ids.has(id) : showHidden || !hiddenSet.has(id);
  };
  const fixed = found?.fix ?? more.fix; // 🔤 고쳐 찾은 말 (자료 · 보드 · 일정 어디서든)
  const boardHits = more.boards.filter((h) => inScope(h.drawerId));
  const planHits = more.plans.filter((h) => inScope(h.drawerId));
  const showPicks = area === "all" || area === "pick";
  const shownBoards = (area === "all" && kind === "all") || area === "board" ? boardHits : [];
  const shownPlans = (area === "all" && kind === "all") || area === "plan" ? planHits : [];
  // 🎯 친 말과 똑같은 일정 · 보드 글은 자료보다 먼저 (D397). 자료가 '일부만 맞는 것'뿐이면 말이 다 든 것도 위로
  const onlySome = onlyPart(results, someIds);
  const topBoards = showPicks ? topOf(shownBoards, query, results, onlySome) : [];
  const topPlans = showPicks ? topOf(shownPlans, query, results, onlySome) : [];
  const restBoards = without(shownBoards, topBoards);
  const restPlans = without(shownPlans, topPlans);
  const topN = topBoards.length + topPlans.length;
  const pickCount = showPicks ? (results?.length ?? 0) : 0;
  const total = pickCount + shownBoards.length + shownPlans.length;
  // 🧭 따라 하기 시작: 검색어 · 찾을 곳 · 좁히기를 처음으로 (D239)
  useTourReset(() => {
    setQuery("");
    setScope("all");
    setKind("all");
    setStrict(false);
    setWithHidden("");
    setArea("all");
  });
  // 🔎 문서 속 글자에서 찾은 곳 한 줄 (D70)
  const foundLines = useMemo(() => {
    const m = new Map<string, FoundLine>();
    for (const p of results ?? []) {
      const f = foundInDoc(p, query);
      if (f) m.set(p.id, f);
    }
    return m;
  }, [results, query]);

  const rememberDig = useCallback((text: string) => {
    void addRecentDig(text).then(() => getRecentDigs().then(setRecentDigs));
  }, []);

  useEffect(() => {
    getRecentDigs().then(setRecentDigs);
  }, []);
  const dropDig = (q?: string) => void dropRecentDigs(q).then(() => getRecentDigs().then(setRecentDigs));
  // 💡 추천 검색어: 내 자료에 자주 나오는 말. 내 프로젝트가 있으면 예시 자료의 말은 섞지 않아요
  const ideas = useMemo(() => {
    const mine = new Set(drawers.filter(isMine).map((d) => d.id));
    return tryWords((picks ?? []).filter((p) => !mine.size || p.drawerIds.some((id) => mine.has(id))));
  }, [picks, drawers]);
  // Enter를 안 눌러도, 결과를 2초쯤 보고 있으면 최근 검색어에 남겨요
  const looked = digging && total > 0 ? query.trim() : "";
  useEffect(() => {
    if ([...looked].length < 2) return;
    const t = setTimeout(() => rememberDig(looked), 2000);
    return () => clearTimeout(t);
  }, [looked, rememberDig]);

  // 어디서든 `/`를 누르면 큰 창으로 (D30 단축키)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      document.querySelector<HTMLInputElement>("[data-bigbox] input:not([type=file])")?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // 저장소에서 읽어 오고, 픽·드로어가 바뀔 때마다 다시 읽어요
  useEffect(() => {
    let alive = true;
    const load = () => {
      Promise.all([loadStep(listPicks(), "picks"), loadStep(listDrawers(), "drawers")])
        .then(([p, d]) => {
          if (!alive) return;
          setPicks(p);
          setDrawers(d);
          fillMissingPreviews(p); // 제목·썸네일이 아직 없는 픽은 채워요 (S2)
          fillMissingDocText(p, setPickDocText); // 🔎 예전 문서 속 글자도 한 번씩 (D70)
        })
        .catch(() => {
          if (!alive) return;
          setLoadError("이 브라우저에서는 저장소를 열 수 없어요. (사생활 보호 창이면 일반 창으로 열어 주세요)");
          setPicks([]);
        });
    };
    load();
    const off = onStoreChange(load);
    return () => {
      alive = false;
      off();
    };
  }, []);

  // 페이지 어디서나 붙여 넣기 (픽하기 창이 열려 있거나, 메모 같은 다른 칸에 쓰는 중이면 그대로 둬요)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (pending || e.defaultPrevented || document.querySelector("[aria-modal]") || isOtherTextField(e.target)) return;
      if (e.target instanceof Element && e.target.closest("[data-addways]")) return; // 만들기 칸의 붙여넣기 칸이 이미 받았어요 (D241)
      // 캡처가 있으면 이미지 픽 (S7)
      const file = Array.from(e.clipboardData?.files ?? []).find(isImageFile);
      if (file) {
        e.preventDefault();
        setPending({ kind: "image", file });
        return;
      }
      const found = findUrl(e.clipboardData?.getData("text") ?? "");
      if (!found) return; // 링크가 아니면 큰 창에 글자로 들어가요 (S4 디그)
      e.preventDefault();
      setPending({ kind: "link", url: found.url, memo: found.note });
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [pending]);

  const closeDialog = useCallback(() => setPending(null), []);

  // 🧭 아래 탭 · 왼쪽 메뉴 (AppNav): [＋담기]로 고른 것 · [찾기] · [전체 자료]
  useEffect(() => {
    const take = (e: Event) => setPending((e as CustomEvent<Incoming>).detail);
    const find = () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      document.querySelector<HTMLInputElement>("[data-bigbox] input:not([type=file])")?.focus({ preventScroll: true });
    };
    window.addEventListener("repick:incoming", take);
    window.addEventListener("repick:find", find);
    if (new URLSearchParams(window.location.search).get("find") === "1") {
      window.history.replaceState(null, "", "/");
      setTimeout(find, 600);
    }
    return () => {
      window.removeEventListener("repick:incoming", take);
      window.removeEventListener("repick:find", find);
    };
  }, []);

  // 저장 알림 (S1b · D31-1): "OO에 픽했어요 [보러 가기]" 3초
  const [notice, setNotice] = useState<SavedNotice | null>(null);
  const onSaved = useCallback((pick: Pick, drawer: Drawer) => {
    setPending(null);
    setNotice({ key: pick.id, pickId: pick.id, drawerId: drawer.id, drawerName: drawer.name });
  }, []);

  // [보러 가기]: 그 드로어 화면(S6)으로 가서 방금 픽한 것을 반짝여요
  const router = useRouter();
  const goToPick = useCallback(
    (n: SavedNotice) => {
      setNotice(null);
      router.push(`/drawer/${n.drawerId}?pick=${n.pickId}`);
    },
    [router],
  );
  // 처음 빈 화면은 자료도 프로젝트도 없을 때만 (D205). 빈 프로젝트만 있으면 목록에 그대로 보여요
  const blank = picks !== null && picks.length === 0 && drawers.length === 0;
  // 예시만 있고 내 프로젝트는 아직 없어요 → 기존 사용자 홈 위에 시작 안내 (D240)
  const noMine = picks !== null && !blank && !drawers.some(isMine);
  // ⑦ (D243): 내 프로젝트를 만들어 본 적이 있으면 처음 안내 대신 "새 프로젝트 만들기" · 둘러보기는 접어서 (초기화하면 지워요)
  const hasMine = drawers.some(isMine); // 예시를 만드는 중인 것은 빼요 (D243)
  useEffect(() => {
    try {
      if (hasMine) localStorage.setItem(MADE_KEY, "1");
    } catch {}
  }, [hasMine]);
  const madeOnce = useSyncExternalStore(noSub, madeBefore, () => false) || hasMine;
  // 🚪 새 대문 (대문 V2 · B안): 내 프로젝트를 만든 적 없는 사람에게만. 예시 말로 찾으면 결과를 4개만 미리 보여요
  const landing = noMine && !madeOnce;
  const tourList = useSyncExternalStore(watchTourList, tourListOn, () => false); // 🧭 고정 · 표지 연습 중
  const [fullView, setFullView] = useState(false);
  const demo = landing && !fullView && (DEMO_WORDS as readonly string[]).includes(query.trim());
  const pickWord = (w: string) => {
    setFullView(false);
    unNarrow(); // 같은 말을 다시 눌러도 처음 모습으로
    typeQuery(w);
  };
  // ‹ 이전으로 · 브라우저 뒤로 가기 (2026-12-27 사용자: "전체 결과를 봤는데 이전으로 어떻게 가는지 몰라")
  // 전체 결과가 열리면 방문 기록에 한 칸을 더해요. [‹]와 뒤로 가기가 같은 곳(미리 보기 · 찾기 전)으로 가요
  const wide = digging && !demo && !blank;
  const canFold = landing && fullView && (DEMO_WORDS as readonly string[]).includes(query.trim()); // 미리 보기 4개로 접을 수 있어요
  const goBack = () => {
    if (canFold) {
      setFullView(false);
      unNarrow();
    } else {
      clearSearch();
      setFullView(false);
    }
    window.scrollTo({ top: 0 });
  };
  const closing = useRef(false); // 우리가 스스로 한 칸 되돌리는 중
  const onPop = useEffectEvent(() => {
    const st = window.history.state;
    const kept = st?.repickFind as string | undefined;
    if (closing.current) {
      closing.current = false;
      if (wide && !kept) window.history.pushState({ ...st, repickFind: query }, ""); // 닫자마자 다시 쳤어요: 결과는 그대로 두고 칸만 다시
      return;
    }
    if (!kept && wide) goBack();
    else if (kept && !wide) {
      setQuery(kept); // 앞으로 가기 · 결과를 눌러 다녀온 뒤: 보던 결과 그대로
      setFullView(true);
    }
  });
  useEffect(() => {
    const t = setTimeout(onPop); // 결과를 눌렀다가 돌아왔을 때 (화면이 새로 열려요)
    window.addEventListener("popstate", onPop);
    return () => {
      clearTimeout(t);
      window.removeEventListener("popstate", onPop);
    };
  }, []);
  const wasWide = useRef(false);
  useEffect(() => {
    const st = window.history.state;
    if (wide && closing.current) return; // 되돌리기가 끝나면 onPop이 더해요
    if (wide) window.history[st?.repickFind ? "replaceState" : "pushState"]({ ...st, repickFind: query }, "");
    else if (wasWide.current && st?.repickFind) {
      closing.current = true;
      window.history.back(); // [‹] · ✕로 닫으면 더한 칸도 치워요
    }
    wasWide.current = wide;
  }, [wide, query]);
  // 🎁 예시 칸 숨기기 (D254 · 사용자): 오른쪽 둘러보기 칸 · 아래 예시 칸을 통째로. [예시 표시 설정]에서 다시 켜요. 예시가 하나도 없으면 다시 보여요
  const trayHidden = hiddenSamples.band && drawers.some((d) => d.sample);
  const [making, setMaking] = useState<SampleKey | null>(null); // 🎁 예시 드로어 (D55 · D57)
  const makeSample = async (key: SampleKey, go = true) => {
    setMaking(key);
    try {
      if (!(await canKeepFiles())) throw new FilesBlockedError(); // 빈 예시가 남지 않게 먼저 봐요 (D104)
      const id = await createSampleDrawer(key);
      if (go) router.push(`/drawer/${id}`); // 둘러보기 칸에서 눌러도 바로 그 예시 화면으로 (2026-12-24 사용자 · D242 바꿈)
    } catch (e) {
      // 만들다 실패하면 만든 데까지 지워져요 (D205). 까닭만 알려요 (만드는 중에 지웠으면 조용히)
      if (!(e instanceof SampleGone)) void tellUser(
        e instanceof FilesBlockedError || e instanceof SampleDownloadError
          ? e.message
          : e instanceof StorageFullError
            ? "브라우저 저장 공간이 부족해서 예시를 만들지 못했어요. 만들던 예시는 삭제했어요. 백업 후 안 쓰는 자료를 지우고 다시 눌러 주세요."
            : failNote("sample-make", "예시 프로젝트를 만들지 못했어요. 만들던 예시는 삭제했어요. 잠시 뒤 다시 눌러 주세요."),
      );
    } finally {
      setMaking(null); // 홈 화면이 그대로 남아 있어도 다시 누를 수 있게 (D169)
    }
  };
  // 🎁 처음 오면 기본 예시 3개를 '보고 있는 예시'로 켜 둬요 (D254 · 사용자: "기본 3개는 나와있게 하고 나머지 선택하게").
  // 한 번만 — 끄거나 지워도 다시 만들지 않아요. 자동 검사(webdriver)에서는 빈 첫 화면 그대로 [가정: 검사 흐름 유지]
  // 소개 페이지의 따라 하기로 들어왔으면 연습이 끝난 뒤에 만들어요 (1-6 · 겹치면 시작까지 17초쯤 걸렸어요)
  useEffect(() => {
    if (!blank || navigator.webdriver) return;
    whenNoTour(() => {
      try {
        if (localStorage.getItem(START_KEY)) return;
        localStorage.setItem(START_KEY, "1");
      } catch {
        return;
      }
      void (async () => {
        const first = SAMPLES.filter((x) => x.spec.start);
        for (const [i, s] of first.entries()) {
          setMaking(s.key);
          // ⏳ 몇 번째 예시인지 같이 보여요 — %가 세 번 0부터 다시 올라가도 멈춘 게 아닌 걸 알게
          await sampleForTour(s.key, `첫 사용 시 다운로드 ${i + 1}/${first.length}`).catch(() => {});
        }
        setMaking(null);
      })();
    });
  }, [blank]);
  const onUrl = useCallback((url: string, memo?: string) => setPending({ kind: "link", url, memo }), []);
  const onImage = useCallback((file: Blob, from?: string) => setPending({ kind: "image", file, from }), []);
  const onDocs = useCallback((files: File[]) => {
    const saved = files.find(isRepickFile); // 내려받아 둔 프로젝트 파일은 담지 않고 열어요 (D142)
    if (saved) openRepickFile(saved);
    else setPending({ kind: "docs", files });
  }, []);

  // 밖에서 끌어다 놓기: 화면 어디든 돼요. 리픽 안의 사진을 끄는 것은 모르는 척해요
  const [dragging, setDragging] = useState(false);
  const inner = useRef(false);
  const onDrop = (e: React.DragEvent) => {
    if (inner.current || pending) return;
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files);
    const image = files.find(isImageFile);
    if (image) return onImage(image, draggedFrom(e.dataTransfer)); // 🔗 웹에서 끌어오면 주소도 같이 (D405)
    if (files.length) return onDocs(files);
    const url = toPickableUrl((e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain")).split("\n")[0] ?? "");
    if (url) onUrl(url);
  };

  // 🎞️ 먼저 둘러보기 (예시 선택 판 + 선택된 예시 칸 · 2026-12-25 · 예전 SampleTray 카드 8장 대신)
  // 🏠 새 홈 (2026-12-25): 처음 온 사람은 예시 카드 8개 (예전 둘러보기 판 대신 · 원본 기록/대문-시안/새화면)
  const cards = picks && !trayHidden ? <SampleCards picks={picks} drawers={drawers} making={making} onMake={(k) => void makeSample(k)} /> : null;
  // 전체 자료로 바로 (메뉴 · /#all): 목록이 그려진 뒤에 내려가요
  const ready = picks !== null;
  // 🏠 홈에서 [홈] · 로고를 다시 누르면 찾기를 끝내고 첫 화면 맨 위로 (사용성 평가 U-06)
  const toTop = useRef(() => {});
  useEffect(() => {
    toTop.current = () => {
      clearSearch();
      setFullView(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  });
  useEffect(() => {
    const on = () => toTop.current();
    window.addEventListener("repick:home", on);
    return () => window.removeEventListener("repick:home", on);
  }, []);
  useEffect(() => {
    if (!ready || window.location.hash !== "#all") return;
    const t = setTimeout(() => (document.getElementById("all") ?? document.querySelector("[data-start]"))?.scrollIntoView({ block: "start" }), 400);
    return () => clearTimeout(t);
  }, [ready]);
  return (
    <main
      className={`flex flex-1 flex-col items-center gap-6 overflow-x-clip ${PAGE_PAD} py-10 sm:py-16 lg:py-8`}
      onDragStart={() => (inner.current = true)}
      onDragEnd={() => (inner.current = false)}
      onDragOver={(e) => {
        if (inner.current || pending) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
    >
      {dragging && (
        <p aria-hidden className="pointer-events-none fixed inset-3 z-40 grid place-items-center rounded-3xl border-2 border-dashed border-mark bg-white/80 text-lg font-medium text-secondary">
          여기에 놓으면 담겨요
        </p>
      )}
      {/* 로고는 맨 위 줄 왼쪽에만 (GuestBar) · 화면 제목은 읽기 프로그램용으로만 남겨요 */}
      <h1 className="sr-only">리픽</h1>

      {/* 🚪 내 프로젝트가 없으면 늘 같은 대문 (2026-12-24 흐름도 개선 4: 빈 첫 화면 · 예시만 있는 화면도) */}
      {(blank || noMine) && <LandingHero />}
      {!blank && <BigBox example={demo} query={query} onQuery={typeQuery} onClear={clearSearch} onDig={rememberDig} onUrl={onUrl} drawers={drawers} scope={scope} onScope={setScope} recent={recentDigs} ideas={landing ? [] : ideas} onDrop={dropDig} />}
      {landing && <LandingWords now={query} onPick={pickWord} />}
      {/* 🔎 찾은 것 좁히기 (D211): 종류 · 정확히 일치만 */}
      {digging && scoped && !demo && (
        // A안 (D244 · 사용자): 네이버 · 구글처럼 왼쪽 글자 탭 + 밑줄, 개수는 흐린 숫자
        <div className="-mt-2 flex w-full items-center border-b border-default">
        <button type="button" onClick={goBack} aria-label="이전으로" title="이전으로" className="-ml-3 mr-1 grid size-11 shrink-0 place-items-center rounded-full text-secondary outline-none hover:bg-hover hover:text-primary focus-visible:ring-2 focus-visible:ring-focus">
          <span aria-hidden className="text-xl leading-none"><Icon name="prev" /></span>
        </button>
        <div className="flex min-w-0 flex-1 gap-6 max-sm:gap-4" role="group" aria-label="어디서 찾을지">
          {(
            [
              ["all", "전체 결과", (results?.length ?? 0) + (kind === "all" ? boardHits.length + planHits.length : 0)], // 종류를 고르면 보드 · 일정은 숨어서 숫자에서도 빼요
              ["pick", "자료", results?.length ?? 0],
              ["board", "보드", boardHits.length],
              ["plan", "일정", planHits.length],
            ] as const
          ).map(([k, name, n]) => (
            <button key={k} type="button" aria-pressed={area === k} onClick={() => setArea(k)} className={`-mb-px flex min-h-11 shrink-0 items-center gap-1 border-b-2 px-0.5 text-body ${area === k ? "border-selected font-semibold text-link" : `border-transparent text-secondary hover:text-primary ${n ? "" : "text-faint"}`}`}>
              {name}
              <span className="text-xs font-normal text-tertiary">{n}</span>
            </button>
          ))}
        </div>
        </div>
      )}
      {digging && scoped && !demo && showPicks && (
        // A안 (D244): 아이콘 칩 대신 글자 · 고른 것만 진하게 · 0개는 숨겨요
        <div className="-mt-3 flex w-full flex-wrap items-center gap-x-4 gap-y-0" role="group" aria-label="찾은 자료 종류">
          {KINDS.map(([k, name, is]) => {
            const n = scoped.filter((p) => is(p) && (!strict || exactIds.has(p.id))).length;
            const on = kind === k;
            if (!n && !on && k !== "all") return null;
            return (
              <button key={k} type="button" aria-pressed={on} aria-label={`${name} ${n}개`} onClick={() => setKind(k)} className={`flex min-h-9 items-center gap-1 text-sm max-sm:min-h-11 ${on ? "font-semibold text-link" : "text-tertiary hover:text-primary"}`}>
                {name}
                <span className="font-normal text-tertiary">{n}</span>
              </button>
            );
          })}
          <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-sm text-secondary" title="유사어 · 사진 속 · 색상 · 오타 교정으로 넓혀 찾은 것은 빼요">
            <input type="checkbox" checked={strict} onChange={(e) => setStrict(e.target.checked)} className="h-4 w-4 accent-selected" /> 정확히 일치만
          </label>
        </div>
      )}
      {/* 종류를 골라 둔 채 [전체 결과]를 보면 왜 일부만 보이는지 알려요 (6-2) */}
      {digging && scoped && !demo && area === "all" && kind !== "all" && (
        <p className="-mt-2 flex w-full items-center gap-2 text-sm text-secondary" role="status">
          {KINDS.find(([k]) => k === kind)?.[1]}만 보고 있어요
          <button type="button" onClick={() => setKind("all")} className="relative rounded-lg px-2 py-1 text-sm font-medium text-link hover:bg-hover after:absolute after:inset-x-0 after:-inset-y-1.5 sm:after:hidden">
            전체 보기
          </button>
        </p>
      )}

      {loadError && <p className="text-sm text-error">{loadError}</p>}

      {picks === null ? <Loading shape="home" /> : blank ? (
        // 처음 빈 화면: 찾을 게 없으니 넣는 방법부터 크게 (D128). 자료가 하나라도 생기면 검색창과 목록으로 바뀌어요
        // 첫 방문: 큰 문구 · 두 버튼 · 바로 담는 방법 (피그마 시안 A 참고)
        <section className="flex w-full flex-col items-center gap-5 text-center">
          {/* D241: 첫 방문엔 창 없이 여기서 바로 만들어요 */}
          <>
            {madeOnce ? <NewProjectInline title="새 프로젝트 만들기" sub="이름을 적고 [만들기]를 누르면 바로 시작해요. 자료는 지금 넣어도, 나중에 넣어도 돼요." /> : null}
            {/* 🎁 만들어 본 사람은 예시 입구 한 줄만 (흐름도 개선 3) · 처음 사람(대문)은 둘러보기 칸 그대로 */}
            {madeOnce ? <SampleLine drawers={drawers} /> : trayHidden && <SampleShowButton drawers={drawers} />}
          </>
          {madeOnce ? <LandingFold /> : <LandingMore samples={cards} />}
        </section>
      ) : results && demo ? (
        // 🚪 대문 미리 보기: 찾은 자료 4개 + 모두 보기, 그 아래 전 · 후 · 이렇게 써요 · 만들기
        <>
          <div className="flex w-full max-w-[1000px] flex-col gap-2">
            <p className="text-body-lg text-secondary" role="status">
              <b>‘{query.trim()}’ {total}개</b>{more.waiting && " · 더 찾는 중"}
            </p>
            <PickList picks={results.slice(0, 4)} drawers={drawers} onOpen={() => rememberDig(query)} found={foundLines} why={found?.why} query={found?.fix?.to ?? query} />
            {total > Math.min(4, results.length) && <LandingAll word={query.trim()} total={total} onAll={() => setFullView(true)} />}
          </div>
          <LandingMore samples={cards} />
          {/* 숨긴 뒤 다시 켜는 길이 대문에도 있어야 해요 (2026-12-24 · 숨기면 되돌리기 말고는 길이 없었어요) */}
          {trayHidden && <SampleShowButton drawers={drawers} />}
        </>
      ) : results ? (
        total > 0 ? (
          <div className={`flex ${PAGE} flex-col gap-2`}>
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate text-body-lg text-secondary" role="status">
                <Icon name="search" /> {where && `${where}에서 `}‘{fixed?.to ?? query.trim()}’ {total}개{more.waiting && " · 보드와 일정도 찾는 중"}
              </p>
              {hiddenBtn}
              {pickCount > 0 && (
                <div className="ml-auto flex shrink-0 flex-wrap justify-end gap-1">
                  <SelectGroup list={results} label={`찾은 ${results.length}개 모두 선택`} />
                  <SelectButton label="프로젝트로 복사" bring />
                </div>
              )}
            </div>
            {showPicks && results.length > 0 && <HoldHint />}
            {fixed && <FixNote from={fixed.from} to={fixed.to} onAsTyped={() => setAsTyped(query.trim())} />}
            {hasMine && <MyWordsLine query={found?.fix?.to ?? query} groups={myWords} onChange={setMyWordsList} count={countOf} also={found?.also} onPick={typeQuery} />}
            {showPicks && results.length > 0 && (() => {
                // 정확히 일치(파일 이름 · 제목) → 메모에서 찾은 것 → 관련 자료(프로젝트 이름 · 비슷한 말 · 사진 속 · 색 · 오타) → 하나만 맞는 것 (D202 · D203 · D211)
                const exact = results.filter((p) => !someIds.has(p.id) && !wideIds.has(p.id));
                const named = exact.filter((p) => found!.named.has(p.id));
                const memo = exact.filter((p) => !found!.named.has(p.id) && found!.memoed.has(p.id));
                const near = exact.filter((p) => !found!.named.has(p.id) && !found!.memoed.has(p.id));
                const wide = results.filter((p) => wideIds.has(p.id));
                const one = results.filter((p) => someIds.has(p.id));
                // 묶음으로 나누지 않고 한 줄로 이어요. 순서는 그대로 · 찾은 까닭은 카드마다 적혀 있어요
                // (2026-12-27 사용자: "실제 9개면 모두 보기 눌렀을 때 9개가 나와야지" — 아래 묶음에 있어서 5개뿐인 줄 알았어요)
                const list = [...named, ...memo, ...near, ...wide, ...one];
                return (
                  <>
                    {topN > 0 && (
                      <div data-top-hits className="mb-2 flex flex-col gap-2">
                        <FoundMore boards={topBoards} plans={topPlans} first picks={pickMap} query={query} />
                      </div>
                    )}
                    {topN > 0 && <h3 className="mt-2 border-t border-default pt-4 text-sm font-semibold text-secondary">자료 {results.length}개{onlySome && <span className="font-normal text-tertiary"> · 일부만 맞아요</span>}</h3>}
                    {!topN && exact.length === 0 && wide.length === 0 && <p className="mt-1 text-sm text-tertiary">모든 말이 다 맞는 자료는 없어요. 일부만 맞는 자료예요.</p>}
                    <PickList picks={list} drawers={drawers} onOpen={() => rememberDig(query)} found={foundLines} why={found?.why} query={found?.fix?.to ?? query} />
                  </>
                );
              })()}
            <FoundMore key={`${query.trim()}|${scope}|${area}`} boards={restBoards} plans={restPlans} first={!showPicks || results.length === 0} picks={pickMap} query={query} />
            {canFold && (
              <div className="mt-2 flex justify-center">
                <button type="button" onClick={goBack} className={`${BTN_TEXT} font-semibold text-link`}>접기</button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
            <p className="font-medium">
              {narrowed
                ? `${[kind !== "all" && `‘${KINDS.find(([k]) => k === kind)?.[1]}’`, strict && "정확히 일치만"].filter(Boolean).join(" · ")} 조건에 맞는 자료가 없어요. ${kind !== "all" ? "[전체]" : "[정확히 일치만] 체크를 끄면"}${kind !== "all" && strict ? "를 누르고 체크를 끄면" : kind !== "all" ? "를 누르면" : ""} 모두 보여요.`
                : area === "board" || area === "plan"
                  ? `${where ? `‘${where}’ ` : ""}${area === "board" ? "보드에 맞는 글이" : "일정에 맞는 일이"} 없어요. [모두]를 누르면 자료도 보여요.`
                  : where
                  ? `‘${where}’에는 해당하는 자료가 없어요`
                  : "해당하는 자료가 없어요"}
            </p>
            {where && !!allResults?.length && (
              <button type="button" onClick={() => setScope("all")} className={BTN_MAIN}>
                전체에서 찾은 {allResults.length}개 보기
              </button>
            )}
            {hiddenBtn}
            <p className="text-sm text-tertiary">초성 · 메모 · 프로젝트 이름으로도 찾아져요</p>
            <MyWordsLine query={query} groups={myWords} onChange={setMyWordsList} none count={countOf} also={found?.also} onPick={typeQuery} />
            {recentDigs.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2">
                <span className="text-xs leading-7 text-tertiary">최근 검색어</span>
                {recentDigs.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => typeQuery(q)}
                    className="tap rounded-lg border border-default px-3 h-8 pointer-coarse:h-9 text-sm"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      ) : (
        <>
          {noMine && (
            // D241: 예시만 있거나 내 프로젝트를 모두 삭제했을 때도 홈에서 바로 만들어요
            <>
            {madeOnce ? <NewProjectInline title="새 프로젝트 만들기" sub="이름을 적고 [만들기]를 누르면 바로 시작해요." /> : !landing && cards}
            {landing && <LandingMore samples={cards} />}
            {madeOnce ? <SampleLine drawers={drawers} /> : trayHidden && <SampleShowButton drawers={drawers} />}
            {madeOnce && <LandingFold />}
          </>
          )}
          {/* D241: 홈 만들기 칸이 있는 동안엔 [＋ 새 프로젝트]를 숨겨요 (같은 일 두 곳 X) */}
          {/* D242: 보고 있는 예시는 여기 실제 목록처럼 보여요 (둘러보기 칸에서 고른 것만 · 숨긴 예시는 안 보여요) */}
          {/* 🎞️ 둘러보기 칸이 선택된 예시를 바로 보여 줘서, 그동안은 아래 "예시 프로젝트 미리보기"를 안 그려요 (2026-12-25) */}
          {/* 🏠 쓰던 사람 (2026-12-25): 내 프로젝트 · 최근 자료 · 다가오는 일정 → 아래 전체 자료 (예전 홈 목록 그대로) */}
          {!noMine && <div className={`flex ${PAGE} flex-col`}><HomeDash picks={picks} drawers={drawers} /></div>}
          {!noMine ? (
            <section id="all" aria-labelledby="all-h" className={`flex ${PAGE} scroll-mt-4 flex-col gap-3 border-t border-default pt-8`}>
              <h2 id="all-h" className="text-[19px] font-bold tracking-tight text-primary sm:text-[22px]">
                프로젝트 자료
              </h2>
              <DrawerShelves picks={picks} drawers={drawers} />
            </section>
          ) : (
            (madeOnce || tourList) && <DrawerShelves picks={picks} drawers={drawers} preview />
          )}
        </>
      )}

      {/* 🎁 예시 입구 한 줄 (흐름도 개선 3 · 예전 아래 예시 카드 칸 D55 · D169 대신 — 원본은 기록/대문-시안/예시-입구-정리) */}
      {picks !== null && !results && !noMine && !blank && <SampleLine drawers={drawers} />}

      {pending && <PickDialog incoming={pending} onClose={closeDialog} onSaved={onSaved} />}
      {picks !== null && !results && !notice && <SampleHideAsk drawers={drawers} picks={picks} />}
      {/* 🎞️ 처음 안내 3단계 (2026-12-24) · 시작하면 대문 미리 보기 검색을 지워서 예시 줄이 보이게 */}
      <FilmIntro drawers={drawers} onStart={clearSearch} />
      {notice && <SaveToast notice={notice} onGo={goToPick} onDone={() => setNotice(null)} />}
    </main>
  );
}
