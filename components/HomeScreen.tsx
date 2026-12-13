"use client";

// 홈 화면 (slices S1·S2·S5): 큰 창 + 픽하기 창 + 📚 드로어별 보기 (디그 중에는 결과 카드)
// 페이지 어디서나 Ctrl/⌘+V로 링크를 붙여 넣으면 픽하기 창이 떠요 (D26).

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import BigBox from "./BigBox";
import Loading from "./Loading";
import PickDialog, { type Incoming } from "./PickDialog";
import DrawerShelves from "./DrawerShelves";
import PickList from "./PickList";
import { loadStep } from "./progress";
import { SelectButton } from "./Selecting";
import { FilesBlockedError, addRecentDig, canKeepFiles, getRecentDigs, listDrawers, listPicks, onStoreChange, setPickDocText } from "@/lib/store";
import { buildDigIndex, foundInDoc, type FoundLine } from "@/lib/search";
import { fillMissingDocText } from "@/lib/office";
import { fillMissingPreviews } from "@/lib/preview";
import type { Drawer, Pick } from "@/lib/types";
import SaveToast, { type SavedNotice } from "./SaveToast";
import { isImageFile } from "@/lib/image";
import { toPickableUrl } from "@/lib/url";
import { SAMPLES, createSampleDrawer, type SampleKey } from "./sampleDrawer";

function isOtherTextField(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest("[data-bigbox]")) return false;
  return target.isContentEditable || target.tagName === "INPUT" || target.tagName === "TEXTAREA";
}

export default function HomeScreen() {
  const [pending, setPending] = useState<Incoming | null>(null);
  const [picks, setPicks] = useState<Pick[] | null>(null);
  const [drawers, setDrawers] = useState<Drawer[]>([]);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [recentDigs, setRecentDigs] = useState<string[]>([]);

  // 🔍 디그 (S4): 픽·드로어가 바뀔 때 장부를 다시 만들고, 치는 동안 바로 찾아요
  const index = useMemo(() => buildDigIndex(picks ?? [], drawers), [picks, drawers]);
  const digging = query.trim().length > 0;
  const results = useMemo(() => {
    if (!digging || !picks) return null;
    const byId = new Map(picks.map((p) => [p.id, p]));
    return index.search(query).flatMap((id) => byId.get(id) ?? []);
  }, [digging, index, picks, query]);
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
      if (pending || isOtherTextField(e.target)) return;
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
  const [making, setMaking] = useState<SampleKey | null>(null); // 🎁 예시 드로어 (D55 · D57)
  const makeSample = async (key: SampleKey) => {
    setMaking(key);
    try {
      if (!(await canKeepFiles())) throw new FilesBlockedError(); // 빈 예시가 남지 않게 먼저 봐요 (D104)
      const id = await createSampleDrawer(key);
      router.push(`/drawer/${id}`);
    } catch (e) {
      alert(e instanceof FilesBlockedError ? e.message : "예시 프로젝트를 만들지 못했어요. 브라우저 저장 공간을 확인해 주세요.");
      setMaking(null);
    }
  };
  const onUrl = useCallback((url: string) => setPending({ kind: "link", url }), []);
  const onImage = useCallback((file: Blob) => setPending({ kind: "image", file }), []);

  return (
    <main className="flex flex-1 flex-col items-center gap-6 px-4 py-10 sm:py-16">
      <h1 className="text-2xl font-semibold tracking-tight">리픽</h1>

      <BigBox query={query} onQuery={setQuery} onDig={rememberDig} onUrl={onUrl} onImage={onImage} />

      {loadError && <p className="text-sm text-red-600">{loadError}</p>}

      {picks === null ? <Loading shape="home" /> : picks.length === 0 ? (
        // 처음 빈 화면 세 줄 안내 (S1b · D31-4) — 픽이 하나라도 생기면 사라져요. 모양은 3주차에 다듬어요
        <ol className="flex flex-col gap-2 text-sm text-neutral-600" aria-label="리픽 쓰는 법">
          <li>① 링크·캡처 붙여 넣기</li>
          <li>② 프로젝트 고르기</li>
          <li>③ 기억나는 말로 찾기</li>
        </ol>
      ) : results ? (
        results.length > 0 ? (
          <div className="flex w-full max-w-4xl flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate text-sm text-neutral-500" role="status">
                🔍 ‘{query.trim()}’ {results.length}개
              </p>
              <SelectButton />
            </div>
            <PickList picks={results} drawers={drawers} onOpen={() => rememberDig(query)} found={foundLines} />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
            <p className="font-medium">찾는 게 없어요</p>
            <p className="text-sm text-neutral-500">초성 · 메모 · 프로젝트 이름으로도 찾아져요</p>
            {recentDigs.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2">
                <span className="text-xs leading-7 text-neutral-400">최근 디그</span>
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
        <DrawerShelves picks={picks} drawers={drawers} />
      )}

      {/* 🎁 예시 드로어 만들기 (D55 · D57) — 이미 만든 예시는 안 보여요 */}
      {picks !== null && !results && SAMPLES.some((s) => !drawers.some((d) => d.sample && d.name === s.spec.name)) && (
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-neutral-500">
          <span>🎁 예시 프로젝트 만들기</span>
          {SAMPLES.filter((s) => !drawers.some((d) => d.sample && d.name === s.spec.name)).map((s) => (
            <button
              key={s.key}
              type="button"
              disabled={making !== null}
              onClick={() => void makeSample(s.key)}
              className="rounded-full border border-dashed border-neutral-300 px-4 py-2 text-neutral-600 hover:border-neutral-600 hover:text-neutral-900 disabled:opacity-60"
            >
              {making === s.key ? "그리는 중… (몇 초)" : s.label}
            </button>
          ))}
        </div>
      )}

      {pending && <PickDialog incoming={pending} onClose={closeDialog} onSaved={onSaved} />}
      {notice && <SaveToast notice={notice} onGo={goToPick} onDone={() => setNotice(null)} />}
    </main>
  );
}
