"use client";

// 🧱 드로어 화면 (slices S6 · decisions D8 · D9 · D26)
// /drawer/[id]: 드로어 이름·색·픽 수 + 줄 맞춤(justified-layout) + 30개 넘으면 페이지 숫자
// - 줄 높이 160px · 간격 8px, 폰 100px (D8). 줄마다 양 끝이 맞아요 (마지막 줄은 그대로)
// - 한 번 누르면 열기 (D26). slices의 "더블클릭"은 D26으로 바뀌었어요
// - 다른 브라우저에서 이 주소를 열면 "이 브라우저에는 없는 드로어예요"
// - 저장 알림 [보러 가기]는 ?pick=<id>로 와서 그 픽을 잠깐 반짝여요 (S1b)
// - 탭 [🧱 모아 보기] [🗺️ 보드] (D28 · D38): ?view=board면 보드

import justifiedLayout from "justified-layout";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Board from "./Board";
import ImageViewer from "./ImageViewer";
import { FilmCan, FilmEdge } from "./Film";
import { ProjectInfoEditor, ProjectInfoLines, StatusSelect, hasInfo, ownerLabel, peopleOf, periodLabel } from "./ProjectInfo";
import PickTile from "./PickTile";
import AddPicks from "./AddPicks";
import { SelectButton, useSelecting } from "./Selecting";
import Schedule from "./Schedule";
import { useRatios } from "./useRatios";
import { StorageFullError, getSchedule, listDrawers, listPicks, onStoreChange, removeSampleDrawer, savePick } from "@/lib/store";
import type { Drawer, Pick, PlanTask } from "@/lib/types";
import { isImageFile, prepareImage } from "@/lib/image";
import { usePickInfo } from "./PickMenu";
import { stageOf } from "./PickInfo";
import { DocCards, docLinkKind, isDoc } from "./DocFile";
import { toPickableUrl } from "@/lib/url";
import { FILE_MAX } from "@/lib/types";
import { pdfFirstLook } from "@/lib/pdf";
import { docTextOf } from "@/lib/office";
/** 📄 서류는 따로 (D60) */
const kindOf = (p: Pick): StageFilter => (isDoc(p) ? "doc" : stageOf(p));
import { ConfirmNotes, FinalVersions, RefGroups, StageBar, StageHead, StageSection, type StageFilter } from "./StageViews";

const PER_PAGE = 30; // D8
const GAP = 8; // D8
export default function DrawerScreen({ id }: { id: string }) {
  const router = useRouter();
  const search = useSearchParams();
  const pickParam = search.get("pick");
  const onBoard = search.get("view") === "board";
  const onPlan = search.get("view") === "plan"; // 📅 일정 (D52)
  const [drawer, setDrawer] = useState<Drawer | null | undefined>(undefined); // undefined = 불러오는 중
  const [picks, setPicks] = useState<Pick[]>([]);
  const [viewing, setViewing] = useState<Pick | null>(null);
  const [editInfo, setEditInfo] = useState(false); // ✏️ 프로젝트 정보 (D35)
  const [stage, setStage] = useState<StageFilter>("all"); // 🏷️ 자료 종류로 보기 (D53)
  const [tasks, setTasks] = useState<PlanTask[]>([]); // 📅 일정의 일 (작업 이름 · 색)
  const [uploading, setUploading] = useState(false);
  const [adding, setAdding] = useState(false); // 📂 더 가져오기 (D98)
  const selecting = useSelecting();
  const stopSelecting = selecting.stop;
  useEffect(() => {
    if (onBoard || onPlan) stopSelecting(); // 보드 · 일정에는 고를 카드가 없어요
  }, [onBoard, onPlan, stopSelecting]);
  const openInfo = usePickInfo();
  const [width, setWidth] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const load = () => {
      Promise.all([listDrawers(), listPicks()])
        .then(([ds, ps]) => {
          if (!alive) return;
          setDrawer(ds.find((d) => d.id === id) ?? null);
          setPicks(ps.filter((p) => p.drawerIds.includes(id)));
        })
        .catch(() => alive && setDrawer(null));
      getSchedule(id)
        .then((s) => alive && setTasks(s.tasks))
        .catch(() => {});
    };
    load();
    const off = onStoreChange(load);
    return () => {
      alive = false;
      off();
    };
  }, [id]);

  // 🧹 전체 보기 = 🏁 최종본 · ✅ 컨펌 자료 칸 + 📌 레퍼런스 줄 맞춤 (D59). 페이지는 레퍼런스만
  const refs = useMemo(() => picks.filter((p) => kindOf(p) === "ref"), [picks]);
  const multiKind = refs.length < picks.length;
  // 페이지: ?page=2. [보러 가기]로 온 픽이 있으면 그 픽이 있는 페이지
  const pageCount = Math.max(1, Math.ceil(refs.length / PER_PAGE));
  const pickIndex = pickParam ? refs.findIndex((p) => p.id === pickParam) : -1;
  const requested = Number(search.get("page")) || (pickIndex >= 0 ? Math.floor(pickIndex / PER_PAGE) + 1 : 1);
  const page = Math.min(Math.max(1, requested), pageCount);
  const shown = useMemo(() => refs.slice((page - 1) * PER_PAGE, page * PER_PAGE), [refs, page]);
  const ratioOf = useRatios(shown);

  // 화면 폭이 바뀌면 줄 맞춤을 다시 계산해요
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, [drawer, refs.length > 0, stage]); // eslint-disable-line react-hooks/exhaustive-deps

  const layout =
    width > 0
      ? justifiedLayout(shown.map(ratioOf), {
          containerWidth: width,
          containerPadding: 0,
          boxSpacing: GAP,
          targetRowHeight: width < 640 - 32 ? 100 : 160,
          targetRowHeightTolerance: 0.25,
        })
      : null;

  // [보러 가기]로 온 픽까지 내려가요
  useEffect(() => {
    if (!pickParam || !layout) return;
    document.querySelector(`[data-pick-id="${pickParam}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [pickParam, layout === null]); // eslint-disable-line react-hooks/exhaustive-deps

  if (drawer === undefined) return <p className="py-16 text-center text-sm text-neutral-400">불러오는 중…</p>;

  if (drawer === null) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <p className="font-medium">이 브라우저엔 없는 프로젝트예요</p>
        <p className="text-sm text-neutral-500">다른 기기에서 만든 건 여기서 안 보여요</p>
        <Link href="/" className="mt-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white">
          홈으로
        </Link>
      </div>
    );
  }

  // 🏷️ 종류별 개수 · ＋ 올리기 (D53)
  const counts: Record<StageFilter, number> = { all: picks.length, ref: 0, confirm: 0, final: 0, doc: 0 };
  for (const p of picks) counts[kindOf(p)]++;
  const upload = async (files: File[], toTask?: string | null) => {
    const st = toTask !== undefined ? "final" : stage === "all" ? "ref" : stage; // toTask = 🏁 새 버전 (D54)
    setUploading(true);
    let first: Pick | null = null;
    if (st === "doc") {
      // 📄 서류: 어떤 파일이든 그대로 (D60)
      const big = files.filter((f) => f.size > FILE_MAX);
      try {
        for (const f of files) {
          if (f.size > FILE_MAX) continue;
          // PDF는 첫 쪽을 그림으로 같이 저장 → 폰에서도 미리보기 (D61)
          const look = f.type === "application/pdf" || /\.pdf$/i.test(f.name) ? await pdfFirstLook(f) : null;
          await savePick({ kind: "file", file: f, fileName: f.name, drawerId: id, thumb: look?.thumb ?? null, pageCount: look?.pageCount, docText: await docTextOf(f, f.name) });
        }
      } catch (e) {
        alert(e instanceof StorageFullError ? "브라우저 저장 공간이 가득 찼어요. 백업 후 안 쓰는 파일을 지워 주세요." : "파일을 저장하지 못했어요");
      } finally {
        setUploading(false);
      }
      if (big.length) alert(`50MB보다 큰 파일은 못 올려요: ${big.map((f) => f.name).join(", ")}`);
      return;
    }
    try {
      for (const f of files) {
        if (!isImageFile(f)) continue;
        const prepared = await prepareImage(f);
        const p = await savePick({ kind: "image", ...prepared, drawerId: id, stage: st, taskId: toTask ?? null });
        first ??= p;
      }
    } catch (e) {
      alert(e instanceof StorageFullError ? "브라우저 저장 공간이 가득 찼어요. 백업 후 안 쓰는 자료를 지워 주세요." : "이 파일은 사진으로 못 읽었어요");
    } finally {
      setUploading(false);
    }
    if (first && st !== "ref" && toTask === undefined) openInfo(first); // 컨펌·최종은 바로 어떤 작업인지 골라요
    else if (!first) alert("사진 파일만 올릴 수 있어요");
  };

  // 🔗 문서 링크 넣기 (D60)
  const addDocLink = async (raw: string, name: string) => {
    const url = toPickableUrl(raw.trim());
    if (!url) {
      alert("주소를 다시 확인해 주세요 (https://로 시작하는 링크)");
      return false;
    }
    if (!docLinkKind(url) && !confirm("Google · 오피스 · 노션 문서 주소가 아니에요. 그래도 문서로 넣을까요? (일반 링크로 저장돼요)")) return false;
    await savePick({ kind: "link", url, memo: name, drawerId: id });
    return true;
  };

  const goPage = (n: number) => {
    router.push(n === 1 ? `/drawer/${id}` : `/drawer/${id}?page=${n}`);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="flex w-full max-w-5xl flex-col gap-4">
      <header className="flex items-center gap-3 max-sm:gap-2">
        <Link href="/" className="shrink-0 whitespace-nowrap rounded-full px-2 py-1 text-sm text-neutral-600 hover:bg-neutral-100" aria-label="홈으로">
          ←<span className="max-sm:hidden"> 홈</span>
        </Link>
        <FilmCan color={drawer.color} size="md" />
        <h1 className="min-w-0 text-xl font-semibold">
          <button type="button" onClick={() => setEditInfo(true)} title="이름 바꾸기" className="block w-full truncate rounded-md decoration-neutral-300 underline-offset-4 hover:underline">
            {drawer.name}
          </button>
        </h1>
        <span className="shrink-0 text-sm text-neutral-400">{picks.length}</span>
        <StatusSelect drawer={drawer} />
        <button
          type="button"
          onClick={() => setEditInfo(true)}
          aria-label="프로젝트 정보 고치기"
          className="ml-auto shrink-0 rounded-full px-3 py-1 text-sm text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
        >
          ✏️<span className="max-sm:hidden"> {hasInfo(drawer) ? "정보" : "정보 적기"}</span>
        </button>
      </header>
      {/* 🎞️ 프로젝트 정보 (D35) */}
      {(periodLabel(drawer) || ownerLabel(drawer) || drawer.note) && (
        <div className="-mt-2 flex flex-col gap-0.5 pl-[4.5rem] text-sm text-neutral-700">
          <ProjectInfoLines
            drawer={drawer}
            noteLines={4}
            noStatus
            chips
            onPeriod={() => router.replace(`/drawer/${id}?view=plan`, { scroll: false })}
          />
        </div>
      )}
      {/* 🎁 예시 드로어 (D55) */}
      {drawer.sample && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <span>🎁 예시 프로젝트 · 마음껏 만져 보세요</span>
          <button
            type="button"
            onClick={() => {
              if (!confirm("예시 프로젝트와 그 안의 사진을 지울까요?")) return;
              void removeSampleDrawer(id).then(() => router.push("/"));
            }}
            className="ml-auto rounded-full border border-amber-300 bg-white px-3 py-1 text-xs hover:border-amber-600"
          >
            예시 지우기
          </button>
        </div>
      )}
      {editInfo && <ProjectInfoEditor drawer={drawer} picks={picks} onClose={() => setEditInfo(false)} />}

      {/* 🧱 모아 보기 · 🗺️ 보드 (D28 · D38) */}
      <div role="tablist" aria-label="프로젝트 보기" className="flex gap-1 border-b border-neutral-200">
        {(
          [
            ["grid", "🧱 모아 보기", `/drawer/${id}`],
            ["board", "🗺️ 보드", `/drawer/${id}?view=board`],
            ["plan", "📅 일정", `/drawer/${id}?view=plan`],
          ] as const
        ).map(([key, label, href]) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={(onPlan ? "plan" : onBoard ? "board" : "grid") === key}
            onClick={() => router.replace(href, { scroll: false })}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${
              (onPlan ? "plan" : onBoard ? "board" : "grid") === key
                ? "border-neutral-900 font-medium text-neutral-900"
                : "border-transparent text-neutral-500 hover:text-neutral-900"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {!onBoard && !onPlan && <StageBar stage={stage} counts={counts} busy={uploading} onStage={setStage} onUpload={(f) => void upload(f)} onDocLink={addDocLink}>
        {picks.length > 0 && <SelectButton />}
        {!selecting.on && (
          <button type="button" onClick={() => setAdding(true)} title="다른 프로젝트에 있는 자료를 이 프로젝트에도 넣어요" className="rounded-full px-3 py-1.5 text-sm text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900">
            📂 더 가져오기
          </button>
        )}
      </StageBar>}
      {adding && <AddPicks drawer={drawer} onClose={() => setAdding(false)} />}

      {onPlan ? (
        <Schedule drawer={drawer} />
      ) : !onBoard && stage === "ref" ? (
        <RefGroups drawerId={id} picks={picks.filter((p) => kindOf(p) === "ref")} onView={setViewing} />
      ) : !onBoard && stage === "doc" ? (
        <DocCards picks={picks.filter(isDoc)} highlight={pickParam} drawerId={id} />
      ) : !onBoard && stage === "final" ? (
        <FinalVersions picks={picks.filter((p) => kindOf(p) === "final")} tasks={tasks} busy={uploading} onView={setViewing} onUpload={(f, t) => void upload(f, t)} />
      ) : !onBoard && stage !== "all" ? (
        <ConfirmNotes picks={picks.filter((p) => kindOf(p) === "confirm")} tasks={tasks} onView={setViewing} />
      ) : picks.length === 0 ? (
        <p className="py-10 text-center text-sm text-neutral-500">아직 비어 있어요 · 홈에서 링크나 캡처를 붙여 넣거나 📂 더 가져오기로 담아요</p>
      ) : onBoard ? (
        <Board drawerId={id} name={drawer.name} picks={picks} people={peopleOf(drawer).map((p) => [p.role, p.name].filter(Boolean).join(" "))} onView={setViewing} />
      ) : (
        <div className="flex flex-col gap-8">
          {multiKind && page === 1 && (
            <>
              <StageSection stage="final" picks={picks.filter((p) => kindOf(p) === "final")} tasks={tasks} highlight={pickParam} onView={setViewing} onMore={() => setStage("final")} />
              <StageSection stage="confirm" picks={picks.filter((p) => kindOf(p) === "confirm")} tasks={tasks} highlight={pickParam} onView={setViewing} onMore={() => setStage("confirm")} />
              {counts.doc > 0 && (
                <section className="flex flex-col gap-3" aria-label="문서">
                  <div className="flex items-center gap-2 border-b border-neutral-200 pb-2">
                    <h2 className="font-semibold">📄 문서</h2>
                    <span className="text-sm text-neutral-400">{counts.doc}</span>
                    <button type="button" onClick={() => setStage("doc")} className="ml-auto rounded-full px-2.5 py-1 text-sm text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">
                      문서만 보기 →
                    </button>
                  </div>
                  <DocCards picks={picks.filter(isDoc)} highlight={pickParam} max={5} />
                </section>
              )}
            </>
          )}
          {refs.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="레퍼런스">
        {multiKind && <StageHead stage="ref" count={refs.length} onMore={() => setStage("ref")} />}
        {/* 드로어 화면 = 은은한 필름 (D34) */}
        <FilmEdge>
        <div ref={boxRef} className="relative w-full" style={{ height: layout?.containerHeight ?? 0 }}>
          {layout &&
            shown.map((p, i) => {
              const b = layout.boxes[i];
              return (
                <PickTile
                  key={p.id}
                  pick={p}
                  mode="box"
                  highlight={p.id === pickParam}
                  onView={setViewing}
                  style={{ left: b.left, top: b.top, width: b.width, height: b.height }}
                />
              );
            })}
        </div>
        </FilmEdge>
        </section>
          )}
        </div>
      )}

      {!onBoard && !onPlan && stage === "all" && pageCount > 1 && (
        <nav className="flex flex-wrap justify-center gap-1 py-4" aria-label="페이지">
          {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => goPage(n)}
              aria-current={n === page ? "page" : undefined}
              className={`h-9 min-w-9 rounded-lg px-3 text-sm ${
                n === page ? "bg-neutral-900 text-white" : "text-neutral-700 hover:bg-neutral-100"
              }`}
            >
              {n}
            </button>
          ))}
        </nav>
      )}

      {viewing?.image && (
        <ImageViewer
          blob={viewing.image}
          alt={viewing.memo || "캡처"}
          pick={picks.find((p) => p.id === viewing.id) ?? viewing}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}
