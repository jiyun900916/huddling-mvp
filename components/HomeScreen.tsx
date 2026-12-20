"use client";

// 홈 화면 (slices S1·S2·S5): 큰 창 + 픽하기 창 + 📚 드로어별 보기 (디그 중에는 결과 카드)
// 페이지 어디서나 Ctrl/⌘+V로 링크를 붙여 넣으면 픽하기 창이 떠요 (D26).

import { failNote } from "./failNote";
import MyWordsLine, { useMyWords } from "./MyWords";
import { isDoc } from "./DocFile";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isRepickFile, openRepickFile } from "./backupFile";
import Icon from "./Icon";
import AddWays from "./AddWays";
import BigBox from "./BigBox";
import Loading from "./Loading";
import NewProject, { NewProjectDialog } from "./NewProject";
import PickDialog, { type Incoming } from "./PickDialog";
import { tellUser } from "./DoneAsk";
import DrawerShelves from "./DrawerShelves";
import PickList from "./PickList";
import { loadStep } from "./progress";
import { SelectButton, SelectGroup } from "./Selecting";
import { FilesBlockedError, StorageFullError, addRecentDig, canKeepFiles, getRecentDigs, listDrawers, listPicks, onStoreChange, setPickDocText } from "@/lib/store";
import { buildDigIndex, foundInDoc, type FoundLine } from "@/lib/search";
import { fillMissingDocText } from "@/lib/office";
import { fillMissingPreviews } from "@/lib/preview";
import type { Drawer, Pick } from "@/lib/types";
import SaveToast, { type SavedNotice } from "./SaveToast";
import { isImageFile } from "@/lib/image";
import { toPickableUrl } from "@/lib/url";
import { SampleDownloadError, SampleGone, createSampleDrawer, type SampleKey } from "./sampleDrawer";
import SampleShelf from "./SampleShelf";
import { useHiddenSamples } from "./useHiddenSamples";
import { useTourReset } from "./tourReset";

function isOtherTextField(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest("[data-bigbox], [data-addways]")) return false;
  return target.isContentEditable || target.tagName === "INPUT" || target.tagName === "TEXTAREA";
}

type Kind = "all" | "image" | "doc" | "link" | "confirm" | "final";
/** 검색창 아래 종류 고르기 (D211) */
const KINDS: [Kind, string, (p: Pick) => boolean][] = [
  ["all", "전체", () => true],
  ["image", "이미지", (p) => p.kind === "image"],
  ["doc", "문서", isDoc],
  ["link", "링크", (p) => p.kind === "link" && !isDoc(p)],
  ["confirm", "시안", (p) => p.stage === "confirm"],
  ["final", "최종본", (p) => p.stage === "final"],
];

export default function HomeScreen() {
  const [pending, setPending] = useState<Incoming | null>(null);
  const [picks, setPicks] = useState<Pick[] | null>(null);
  const [drawers, setDrawers] = useState<Drawer[]>([]);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [scopeId, setScope] = useState("all"); // 찾을 곳 (D128). 열 때마다 전체부터
  const scope = drawers.some((d) => d.id === scopeId) ? scopeId : "all"; // 지운 프로젝트면 전체로
  const [recentDigs, setRecentDigs] = useState<string[]>([]);

  // 🔍 디그 (S4): 픽·드로어가 바뀔 때 장부를 다시 만들고, 치는 동안 바로 찾아요
  const index = useMemo(() => buildDigIndex(picks ?? [], drawers), [picks, drawers]);
  const digging = query.trim().length > 0;
  // 낱말이 여럿이면 모두 맞는 것 먼저, 하나만 맞는 것은 아래 따로 (D202)
  const [myWords, setMyWordsList] = useMyWords(); // 📖 내 사전 (D210): 바뀌면 다시 찾아요
  const found = useMemo(
    () => (digging && picks ? index.searchParts(query) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- myWords가 바뀌면 같은 말이 달라져요
    [digging, index, picks, query, myWords],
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
    () => (scope === "all" ? (allResults?.filter((p) => showHidden || !onlyHidden(p)) ?? null) : (allResults?.filter((p) => p.drawerIds.includes(scope)) ?? null)),
    [allResults, scope, onlyHidden, showHidden],
  );
  const hiddenFound = scope === "all" && !showHidden ? (allResults?.filter(onlyHidden).length ?? 0) : 0;
  const hiddenBtn = hiddenFound > 0 && (
    <button type="button" onClick={() => setWithHidden(query.trim())} className="inline-flex min-h-6 items-center gap-1 rounded px-1 text-sm text-neutral-600 underline-offset-2 hover:text-neutral-900 hover:underline max-sm:min-h-11">
      <Icon name="eye" /> 숨긴 예시 {hiddenFound}개도 보기
    </button>
  );
  // 🔎 찾은 것 좁히기 (D211): 종류 · 정확히 일치만
  const [kind, setKind] = useState<Kind>("all");
  const [strict, setStrict] = useState(false);
  const exactIds = useMemo(() => new Set(found?.all ?? []), [found]);
  const results = useMemo(
    () => scoped?.filter((p) => KINDS.find(([k]) => k === kind)![2](p) && (!strict || exactIds.has(p.id))) ?? null,
    [scoped, kind, strict, exactIds],
  );
  const where = drawers.find((d) => d.id === scope)?.name;
  // 🧭 따라 하기 시작: 검색어 · 찾을 곳 · 좁히기를 처음으로 (D239)
  useTourReset(() => {
    setQuery("");
    setScope("all");
    setKind("all");
    setStrict(false);
    setWithHidden("");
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
      Promise.all([loadStep(listPicks()), loadStep(listDrawers())])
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
      if (pending || document.querySelector("[aria-modal]") || isOtherTextField(e.target)) return;
      // 캡처가 있으면 이미지 픽 (S7)
      const file = Array.from(e.clipboardData?.files ?? []).find(isImageFile);
      if (file) {
        e.preventDefault();
        setPending({ kind: "image", file });
        return;
      }
      const url = toPickableUrl(e.clipboardData?.getData("text") ?? "");
      if (!url) return; // 링크가 아니면 큰 창에 글자로 들어가요 (S4 디그)
      e.preventDefault();
      setPending({ kind: "link", url });
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [pending]);

  const closeDialog = useCallback(() => setPending(null), []);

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
  const [making, setMaking] = useState<SampleKey | null>(null); // 🎁 예시 드로어 (D55 · D57)
  const makeSample = async (key: SampleKey) => {
    setMaking(key);
    try {
      if (!(await canKeepFiles())) throw new FilesBlockedError(); // 빈 예시가 남지 않게 먼저 봐요 (D104)
      const id = await createSampleDrawer(key);
      router.push(`/drawer/${id}`);
    } catch (e) {
      // 만들다 실패하면 만든 데까지 지워져요 (D205). 까닭만 알려요 (만드는 중에 지웠으면 조용히)
      if (!(e instanceof SampleGone)) void tellUser(
        e instanceof FilesBlockedError || e instanceof SampleDownloadError
          ? e.message
          : e instanceof StorageFullError
            ? "브라우저 저장 공간이 부족해서 예시를 만들지 못했어요. 만들던 예시는 지웠어요. 백업 후 안 쓰는 자료를 지우고 다시 눌러 주세요."
            : failNote("sample-make", "예시 프로젝트를 만들지 못했어요. 만들던 예시는 지웠어요. 잠시 뒤 다시 눌러 주세요."),
      );
    } finally {
      setMaking(null); // 홈 화면이 그대로 남아 있어도 다시 누를 수 있게 (D169)
    }
  };
  const onUrl = useCallback((url: string) => setPending({ kind: "link", url }), []);
  const onImage = useCallback((file: Blob) => setPending({ kind: "image", file }), []);
  const onDocs = useCallback((files: File[]) => {
    const saved = files.find(isRepickFile); // 내려받아 둔 프로젝트 파일은 담지 않고 열어요 (D142)
    if (saved) openRepickFile(saved);
    else setPending({ kind: "docs", files });
  }, []);

  // 밖에서 끌어다 놓기: 화면 어디든 돼요. 리픽 안의 사진을 끄는 것은 모르는 척해요
  const [dragging, setDragging] = useState(false);
  const [newOpen, setNewOpen] = useState(false); // 첫 화면 [＋ 새 프로젝트 만들기]
  const inner = useRef(false);
  const onDrop = (e: React.DragEvent) => {
    if (inner.current || pending) return;
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files);
    const image = files.find(isImageFile);
    if (image) return onImage(image);
    if (files.length) return onDocs(files);
    const url = toPickableUrl((e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain")).split("\n")[0] ?? "");
    if (url) onUrl(url);
  };

  return (
    <main
      className="flex flex-1 flex-col items-center gap-6 px-4 py-10 sm:py-16"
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
        <p aria-hidden className="pointer-events-none fixed inset-3 z-40 grid place-items-center rounded-3xl border-2 border-dashed border-neutral-500 bg-white/80 text-lg font-medium text-neutral-700">
          여기에 놓으면 담겨요
        </p>
      )}
      {/* 로고는 맨 위 줄 왼쪽에만 (GuestBar) · 화면 제목은 읽기 프로그램용으로만 남겨요 */}
      <h1 className="sr-only">리픽</h1>

      {!blank && <BigBox query={query} onQuery={setQuery} onDig={rememberDig} onUrl={onUrl} drawers={drawers} scope={scope} onScope={setScope} />}
      {/* 🔎 찾은 것 좁히기 (D211): 종류 · 정확히 일치만 */}
      {digging && scoped && (
        <div className="-mt-2 flex w-full max-w-4xl flex-wrap items-center justify-center gap-1.5" role="group" aria-label="찾은 자료 종류">
          {KINDS.map(([k, name, is]) => {
            const n = scoped.filter((p) => is(p) && (!strict || exactIds.has(p.id))).length;
            return (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`h-8 rounded-full px-3 text-sm ${kind === k ? "bg-ink text-white" : `border border-neutral-200 text-neutral-700 hover:border-neutral-500 ${n ? "" : "opacity-50"}`}`}>
                {name} {n}
              </button>
            );
          })}
          <label className="ml-1 flex cursor-pointer items-center gap-1.5 text-sm text-neutral-600" title="비슷한 말 · 사진 속 · 색 · 오타로 넓혀 찾은 것은 빼요">
            <input type="checkbox" checked={strict} onChange={(e) => setStrict(e.target.checked)} className="h-4 w-4 accent-ink" /> 정확히 일치만
          </label>
        </div>
      )}

      {loadError && <p className="text-sm text-red-600">{loadError}</p>}

      {picks === null ? <Loading shape="home" /> : blank ? (
        // 처음 빈 화면: 찾을 게 없으니 넣는 방법부터 크게 (D128). 자료가 하나라도 생기면 검색창과 목록으로 바뀌어요
        // 첫 방문: 큰 문구 · 두 버튼 · 바로 담는 방법 (피그마 시안 A 참고)
        <section className="flex w-full flex-col items-center gap-5 pt-2 text-center sm:pt-6">
          <h2 className="text-[28px] font-bold leading-snug tracking-tight text-neutral-900 sm:text-[40px]">
            찾는 시간은 줄이고,
            <br />
            작업에 더 <span className="bg-[linear-gradient(transparent_64%,#FFE08A_64%)] px-0.5">집중하세요.</span>
          </h2>
          <p className="text-sm text-neutral-500 sm:text-base">
            이미지와 문서, 링크를 프로젝트별로 모아 두고 <br className="sm:hidden" />필요할 때 다시 꺼내 쓰세요.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button type="button" onClick={() => setNewOpen(true)} className="h-11 rounded-lg bg-ink px-5 text-sm font-semibold text-white hover:bg-ink-soft">
              ＋ 새 프로젝트 만들기
            </button>
            <button
              type="button"
              onClick={() => document.getElementById("samples")?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="h-11 rounded-lg border border-neutral-200 bg-white px-5 text-sm font-normal text-neutral-600 hover:border-neutral-400 hover:text-neutral-900"
            >
              예시로 체험하기
            </button>
          </div>
          {newOpen && <NewProjectDialog onClose={() => setNewOpen(false)} />}
          <div className="mt-6 flex w-full flex-col items-center gap-3">
            <p className="text-sm font-medium text-neutral-600">또는 바로 담아 보세요</p>
            <AddWays big onUrl={onUrl} onImage={onImage} onDocs={onDocs} />
          </div>
        </section>
      ) : results ? (
        results.length > 0 ? (
          <div className="flex w-full max-w-4xl flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate text-sm text-neutral-500" role="status">
                <Icon name="search" /> {where && `${where}에서 `}‘{query.trim()}’ {results.length}개
              </p>
              {hiddenBtn}
              <div className="ml-auto flex shrink-0 flex-wrap justify-end gap-1">
                <SelectGroup list={results} label={`찾은 ${results.length}개 모두 선택`} />
                <SelectButton label="프로젝트로 복사" bring />
              </div>
            </div>
            <MyWordsLine query={query} groups={myWords} onChange={setMyWordsList} />
            {(() => {
                // 정확히 일치(파일 이름 · 제목) → 메모에서 찾은 것 → 관련 자료(프로젝트 이름 · 비슷한 말 · 사진 속 · 색 · 오타) → 하나만 맞는 것 (D202 · D203 · D211)
                const exact = results.filter((p) => !someIds.has(p.id) && !wideIds.has(p.id));
                const named = exact.filter((p) => found!.named.has(p.id));
                const memo = exact.filter((p) => !found!.named.has(p.id) && found!.memoed.has(p.id));
                const near = exact.filter((p) => !found!.named.has(p.id) && !found!.memoed.has(p.id));
                const wide = results.filter((p) => wideIds.has(p.id));
                const one = results.filter((p) => someIds.has(p.id));
                const part = (title: string, list: typeof results, first: boolean) =>
                  list.length > 0 && (
                    <>
                      <h3 className={`text-sm font-semibold text-neutral-700 ${first ? "mt-1" : "mt-4 border-t border-neutral-200 pt-4"}`}>{title}</h3>
                      <PickList picks={list} drawers={drawers} onOpen={() => rememberDig(query)} found={foundLines} why={found?.why} />
                    </>
                  );
                return (
                  <>
                    {exact.length === 0 && wide.length === 0 && <p className="mt-1 text-sm text-neutral-500">모든 말이 다 맞는 자료는 없어요</p>}
                    {part(`정확히 일치하는 자료 ${named.length}개 · 파일 이름 · 제목`, named, true)}
                    {part(`메모에서 찾은 자료 ${memo.length}개 · 메모 · 설명 · 문서 속`, memo, named.length === 0)}
                    {part(`관련 자료 ${near.length + wide.length}개 · 프로젝트 이름 · 비슷한 말 · 사진 속 · 색`, [...near, ...wide], named.length === 0 && memo.length === 0)}
                    {part(`하나만 맞는 자료 ${one.length}개`, one, exact.length === 0 && wide.length === 0)}
                  </>
                );
              })()}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
            <p className="font-medium">{where ? `‘${where}’에는 해당하는 자료가 없어요` : "해당하는 자료가 없어요"}</p>
            {where && !!allResults?.length && (
              <button type="button" onClick={() => setScope("all")} className="rounded-full bg-ink px-4 py-2 text-sm text-white hover:bg-ink-soft">
                전체에서 찾은 {allResults.length}개 보기
              </button>
            )}
            {hiddenBtn}
            <p className="text-sm text-neutral-500">초성 · 메모 · 프로젝트 이름으로도 찾아져요</p>
            <MyWordsLine query={query} groups={myWords} onChange={setMyWordsList} none />
            {recentDigs.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2">
                <span className="text-xs leading-7 text-neutral-500">최근 찾기</span>
                {recentDigs.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuery(q)}
                    className="rounded-full border border-neutral-300 px-3 py-1 text-sm hover:border-neutral-700"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      ) : (
        <DrawerShelves picks={picks} drawers={drawers} add={<NewProject />} />
      )}

      {/* 🎁 예시 프로젝트 (D55 · D169) */}
      {picks !== null && !results && <SampleShelf drawers={drawers} making={making} onMake={(k) => void makeSample(k)} band={picks.length === 0} />}

      {pending && <PickDialog incoming={pending} onClose={closeDialog} onSaved={onSaved} />}
      {notice && <SaveToast notice={notice} onGo={goToPick} onDone={() => setNotice(null)} />}
    </main>
  );
}
