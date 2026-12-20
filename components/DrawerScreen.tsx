"use client";

// 🧱 드로어 화면 (slices S6 · decisions D8 · D9 · D26)
// /drawer/[id]: 드로어 이름·색·픽 수 + 줄 맞춤(justified-layout) + 30개 넘으면 페이지 숫자
// - 줄 높이 160px · 간격 8px, 폰 100px (D8). 줄마다 양 끝이 맞아요 (마지막 줄은 그대로)
// - 한 번 누르면 열기 (D26). slices의 "더블클릭"은 D26으로 바뀌었어요
// - 다른 브라우저에서 이 주소를 열면 "이 브라우저에는 없는 드로어예요"
// - 저장 알림 [보러 가기]는 ?pick=<id>로 와서 그 픽을 잠깐 반짝여요 (S1b)
// - 탭 [🧱 모아 보기] [🗺️ 보드] (D28 · D38): ?view=board면 보드

import { failNote } from "./failNote";
import { useTourReset } from "./tourReset";
import justifiedLayout from "justified-layout";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import Icon, { IconText } from "./Icon";
import Board from "./Board";
import ImageViewer from "./ImageViewer";
import { FilmCan, FilmEdge } from "./Film";
import { ProjectInfoEditor, ProjectInfoLines, StatusSelect, hasInfo, ownerLabel, peopleOf, periodLabel } from "./ProjectInfo";
import PickTile from "./PickTile";
import { loadStep } from "./progress";
import { ToolArrow } from "./ToolSelect";
import { SelectButton, SelectGroup, useSelecting } from "./Selecting";
import Schedule from "./Schedule";
import { useRatios } from "./useRatios";
import { getBoard, getInfoOpen, getSchedule, listDrawers, listPicks, onStoreChange, removeSampleDrawer, savePick, setInfoOpen, setPickProduct, type InfoTab } from "@/lib/store";
import type { Drawer, Pick, PlanTask } from "@/lib/types";
import { askIfDone, askUser, tellUser } from "./DoneAsk";
import { addFiles } from "./addFiles";
import { BoardStart, NoneBox } from "./NoneYet";
import Loading from "./Loading";
import { stageOf } from "./PickInfo";
import { DocCards, docLinkKind, isDoc } from "./DocFile";
import { toPickableUrl } from "@/lib/url";
/** 📄 서류는 따로 (D60) */
const kindOf = (p: Pick): StageFilter => (isDoc(p) ? "doc" : stageOf(p));
import { ConfirmNotes, FinalVersions, JustifiedGroup, RefGroups, StageBar, StageHead, StageSection, type StageFilter } from "./StageViews";
import { UsageLink } from "./UsageGuide";

/** ⧉ 다른 프로젝트에서 담아 온 자료는 원래 프로젝트마다 제목을 달아 나눠요 (D129 · D131). 나눌 게 없으면 null */
function byOrigin(picks: Pick[]): [string, Pick[]][] | null {
  const groups = new Map<string, Pick[]>();
  for (const p of picks) groups.set(p.fromName ?? "", [...(groups.get(p.fromName ?? "") ?? []), p]);
  if (![...groups.keys()].some(Boolean)) return null;
  return [...groups].sort(([a], [b]) => (a === "" ? -1 : b === "" ? 1 : a.localeCompare(b, "ko")));
}

function Origin({ name, picks, children }: { name: string; picks: Pick[]; children: React.ReactNode }) {
  return (
    <section aria-label={name || "이 프로젝트 자료"} data-origin className="flex flex-col gap-5">
      <div className="flex items-center gap-2 rounded-xl bg-neutral-100 px-4 py-2.5">
        <Icon name="folder" className="shrink-0 text-neutral-500" />
        <h2 className="min-w-0 truncate font-semibold">{name || "이 프로젝트 자료"}</h2>
        <span className="text-sm text-neutral-500">{picks.length}</span>
        <span className="ml-auto" />
        <SelectGroup list={picks} />
      </div>
      {children}
    </section>
  );
}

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
  // 🗺️ 자료 없이 보드 쓰기 (D208): [빈 보드 시작하기]를 눌렀거나, 이미 보드에 무언가 올려 뒀으면 보드를 그대로 보여요
  const [blankBoard, setBlankBoard] = useState<string | null>(null); // 시작한 프로젝트 id
  const [boardUsed, setBoardUsed] = useState<string | null>(null);
  const noPicks = picks.length === 0;
  useEffect(() => {
    if (!onBoard || !noPicks) return;
    let alive = true;
    getBoard(id)
      .then((b) => alive && b.items.length > 0 && setBoardUsed(id))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [onBoard, noPicks, id]);
  const [viewing, setViewing] = useState<Pick | null>(null);
  const tab: InfoTab = onPlan ? "plan" : onBoard ? "board" : "grid";
  const [infoOpen, setOpen] = useState<Record<InfoTab, boolean>>({ grid: true, board: false, plan: false }); // 상세 정보 펼침, 탭마다 (D158)
  const [editInfo, setEditInfo] = useState(false); // ✏️ 프로젝트 정보 (D35)
  const [stage, setStage] = useState<StageFilter>("all"); // 🏷️ 자료 종류로 보기 (D53)
  useTourReset(() => setStage("all")); // 🧭 따라 하기 시작: 종류 거르기를 풀어요 (D239)
  // ➜ [⋮] › 검토 (D184): ?note=자료 → 시안 · 최종본 노트로 가서 그 버전을 펼쳐요 (&write=1 이면 바뀐 점 칸에 바로 쓰기)
  const noteParam = search.get("note");
  const [seenNote, setSeenNote] = useState<string | null>(null);
  if (noteParam && noteParam !== seenNote) {
    const p = picks.find((x) => x.id === noteParam);
    if (p) {
      setSeenNote(noteParam);
      setStage(stageOf(p) === "final" ? "final" : "confirm");
    }
  }
  const [tasks, setTasks] = useState<PlanTask[]>([]); // 📅 일정의 일 (작업 이름 · 색)
  const [uploading, setUploading] = useState(false);
  const selecting = useSelecting();
  const stopSelecting = selecting.stop;
  useEffect(() => {
    if (onBoard || onPlan) stopSelecting(); // 보드 · 일정에는 고를 카드가 없어요
  }, [onBoard, onPlan, stopSelecting]);
  const [width, setWidth] = useState(0);
  // 화면 폭이 바뀌면 줄 맞춤을 다시 계산해요. 보드 · 일정에 다녀오면 칸이 새로 생겨서, 칸이 붙을 때마다 다시 재요
  const boxRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const measure = () => el.clientWidth > 0 && setWidth(el.clientWidth);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let alive = true;
    const load = () => {
      Promise.all([loadStep(listDrawers()), loadStep(listPicks()), getInfoOpen()])
        .then(([ds, ps, open]) => {
          if (!alive) return;
          setOpen(open);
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
  const origins = useMemo(() => byOrigin(picks), [picks]);
  const refs = useMemo(() => (origins ? origins.flatMap(([, ps]) => ps) : picks).filter((p) => kindOf(p) === "ref"), [picks, origins]);
  const multiKind = refs.length < picks.length;
  // 페이지: ?page=2. [보러 가기]로 온 픽이 있으면 그 픽이 있는 페이지
  const pageCount = Math.max(1, Math.ceil(refs.length / PER_PAGE));
  const pickIndex = pickParam ? refs.findIndex((p) => p.id === pickParam) : -1;
  const requested = Number(search.get("page")) || (pickIndex >= 0 ? Math.floor(pickIndex / PER_PAGE) + 1 : 1);
  const page = Math.min(Math.max(1, requested), pageCount);
  const shown = useMemo(() => refs.slice((page - 1) * PER_PAGE, page * PER_PAGE), [refs, page]);
  const ratioOf = useRatios(shown);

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
    if (!noteParam || seenNote !== noteParam) return;
    const write = search.get("write") === "1";
    const t = setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-note-id="${CSS.escape(noteParam)}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (write) el?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true });
    }, 450);
    return () => clearTimeout(t);
  }, [seenNote, noteParam, search]);

  useEffect(() => {
    if (!pickParam || !layout) return;
    document.querySelector(`[data-pick-id="${pickParam}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [pickParam, layout === null]); // eslint-disable-line react-hooks/exhaustive-deps

  if (drawer === undefined) return <Loading shape="project" />;

  if (drawer === null) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <p className="font-medium">이 브라우저엔 없는 프로젝트예요</p>
        <p className="text-sm text-neutral-500">다른 기기에서 만든 건 여기서 안 보여요</p>
        <Link href="/" className="mt-2 rounded-lg bg-ink px-4 py-2 text-sm text-white">
          홈으로
        </Link>
      </div>
    );
  }

  // 🏷️ 종류별 개수 · ＋ 추가 (D53 · D114)
  const counts: Record<StageFilter, number> = { all: picks.length, ref: 0, confirm: 0, final: 0, doc: 0 };
  for (const p of picks) counts[kindOf(p)]++;
  // 🏁 작업에 새 버전 (D54). 다른 추가는 AddMenu에서 해요
  const upload = async (files: File[], toTask: string | null, product = "") => {
    setUploading(true);
    // 그 묶음의 새 버전이 되게 결과물 이름도 같이 (D201)
    await addFiles(files, { drawerId: id, stage: "final", taskId: toTask, ...(product ? { onPick: (p: Pick) => void setPickProduct(p.id, product) } : {}) });
    setUploading(false);
  };

  // 🔗 문서 링크 넣기 (D60)
  const addDocLink = async (raw: string, name: string) => {
    const url = toPickableUrl(raw.trim());
    if (!url) {
      await tellUser("주소를 다시 확인해 주세요 (https://로 시작하는 링크)");
      return false;
    }
    if (!docLinkKind(url) && !(await askUser({ title: "그래도 문서로 넣을까요?", more: "Google · 오피스 · 노션 문서 주소가 아니에요. 일반 링크로 저장돼요.", no: "취소", yes: "넣기" }))) return false;
    if ((await askIfDone(id)) === "no") return false;
    await savePick({ kind: "link", url, memo: name, drawerId: id });
    return true;
  };

  /** 프로젝트 제목 아래에서는 일 이름 앞의 프로젝트 이름을 빼요 */
  const under = (name?: string) => (name ? tasks.map((t) => (t.name.startsWith(`${name} · `) ? { ...t, name: t.name.slice(name.length + 3) } : t)) : tasks);
  /** 종류 하나만 볼 때의 화면 */
  const stageView = (k: Exclude<StageFilter, "all">, ps: Pick[], name?: string) =>
    k === "ref" ? (
      <RefGroups drawerId={id} picks={ps} onView={setViewing} />
    ) : k === "doc" ? (
      <DocCards picks={ps} highlight={pickParam} drawerId={id} />
    ) : k === "final" ? (
      <FinalVersions drawerId={id} picks={ps} tasks={under(name)} busy={uploading} onView={setViewing} onUpload={(f, t, pr) => void upload(f, t, pr)} />
    ) : (
      <ConfirmNotes drawerId={id} picks={ps} tasks={under(name)} onView={setViewing} />
    );
  /** 전체 보기의 최종본 · 시안 · 문서 칸 */
  const others = (of: (k: StageFilter) => Pick[], name?: string) => (
    <>
      <StageSection stage="final" picks={of("final")} tasks={under(name)} highlight={pickParam} onView={setViewing} onMore={() => setStage("final")} />
      <StageSection stage="confirm" picks={of("confirm")} tasks={under(name)} highlight={pickParam} onView={setViewing} onMore={() => setStage("confirm")} />
      {of("doc").length > 0 && (
        <section className="flex flex-col gap-3" aria-label="문서">
          <div className="flex items-center gap-2 border-b border-neutral-200 pb-2">
            <h2 className="font-semibold"><Icon name="doc" /> 문서</h2>
            <span className="text-sm text-neutral-500">{of("doc").length}</span>
            <SelectGroup list={of("doc")} />
            <button type="button" onClick={() => setStage("doc")} className="ml-auto rounded-full px-2.5 py-1 text-sm text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">
              문서만 보기 <Icon name="next" />
            </button>
          </div>
          <DocCards picks={of("doc")} highlight={pickParam} max={5} />
        </section>
      )}
    </>
  );

  const goPage = (n: number) => {
    router.push(n === 1 ? `/drawer/${id}` : `/drawer/${id}?page=${n}`);
    window.scrollTo({ top: 0 });
  };

  const details = !!(periodLabel(drawer) || ownerLabel(drawer) || drawer.note);

  return (
    <div className="flex w-full max-w-5xl flex-col gap-4">
      <header className="flex items-center gap-3 max-sm:gap-2">
        <Link href="/" className="shrink-0 whitespace-nowrap rounded-full px-2 py-1 text-sm text-neutral-600 hover:bg-neutral-100" aria-label="홈으로">
          <Icon name="prev" />
        </Link>
        <FilmCan color={drawer.color} own={drawer.colorOwn} size="md" />
        <h1 className="min-w-0 text-xl font-semibold leading-snug tracking-[-0.02em] max-sm:flex-1 max-sm:text-lg">
          {/* 제목은 두 줄까지 보여요, 넘으면 … (design.md 글자 길이) */}
          <button type="button" onClick={() => setEditInfo(true)} title={`${drawer.name} · 이름 바꾸기`} className="line-clamp-2 w-full break-keep text-left rounded-md decoration-neutral-300 underline-offset-4 hover:underline">
            {drawer.name}
          </button>
        </h1>
        <span className="shrink-0 text-sm text-neutral-500">{picks.length}</span>
        <StatusSelect drawer={drawer} />
        {details && (
          <button
            type="button"
            aria-expanded={infoOpen[tab]}
            aria-controls="project-details"
            aria-label={infoOpen[tab] ? "상세 정보 접기" : "상세 정보 펼치기"}
            title={infoOpen[tab] ? "기간 · 담당 · 설명 접기" : "기간 · 담당 · 설명 펼치기"}
            onClick={() => {
              const next = { ...infoOpen, [tab]: !infoOpen[tab] };
              setOpen(next);
              void setInfoOpen(next).catch(() => {}); // 못 기억해도 지금 화면은 그대로
            }}
            className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-sm text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 max-sm:px-2"
          >
            <span className="max-sm:hidden">상세</span> <ToolArrow up={infoOpen[tab]} />
          </button>
        )}
        <button
          type="button"
          onClick={() => setEditInfo(true)}
          aria-label="프로젝트 정보 수정"
          className={`${details ? "-ml-2" : "ml-auto"} shrink-0 rounded-full px-3 py-1 text-sm text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 max-sm:px-2`}
        >
          <Icon name="info" /><span className="max-sm:hidden"> {hasInfo(drawer) ? "정보" : "정보 적기"}</span>
        </button>
      </header>
      {/* 🎞️ 프로젝트 정보 (D35) */}
      {details && infoOpen[tab] && (
        <div id="project-details" className="-mt-1 pl-[4.5rem] text-sm text-neutral-700 max-sm:pl-2">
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
          <span className="flex flex-col">
            <span><Icon name="gift" /> 예시 프로젝트 · 마음껏 만져 보세요</span>
            <span className="text-xs text-amber-800">
              일부 이미지는 생성형 AI로 만들었어요 · <UsageLink className="hover:text-amber-950" />
            </span>
          </span>
          <button
            type="button"
            onClick={async () => {
              if (!(await askUser({ title: "예시 프로젝트를 지울까요?", more: "그 안의 사진도 같이 지워져요.", no: "취소", yes: "지우기", danger: true }))) return;
              removeSampleDrawer(id)
                .then(() => router.push("/"))
                .catch(() => tellUser(failNote("sample-del", "예시를 지우지 못했어요. 새로고침한 뒤 다시 눌러 주세요."))); // D205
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
            ["grid", "[:grid:] 자료", `/drawer/${id}`],
            ["board", "[:board:] 보드", `/drawer/${id}?view=board`],
            ["plan", "[:cal:] 일정", `/drawer/${id}?view=plan`],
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
            <IconText>{label}</IconText>
          </button>
        ))}
      </div>

      {!onBoard && !onPlan && <StageBar drawerId={id} stage={stage} counts={counts} onStage={setStage} onDocLink={addDocLink}>
        {stage !== "all" && !origins && <SelectGroup list={picks.filter((p) => kindOf(p) === stage)} />}
        {picks.length > 0 && <SelectButton />}
      </StageBar>}

      {onPlan ? (
        <Schedule drawer={drawer} picks={picks} />
      ) : !onBoard && stage !== "all" ? (
        origins && counts[stage] ? (
          <div className="flex flex-col gap-10">
            {origins.map(([name, all]) => {
              const ps = all.filter((p) => kindOf(p) === stage);
              return ps.length ? (
                <Origin key={name} name={name} picks={ps}>
                  {stageView(stage, ps, name)}
                </Origin>
              ) : null;
            })}
          </div>
        ) : (
          stageView(stage, picks.filter((p) => kindOf(p) === stage))
        )
      ) : picks.length === 0 && !(onBoard && (blankBoard === id || boardUsed === id)) ? (
        onBoard ? <BoardStart drawerId={id} onBlank={() => setBlankBoard(id)} /> : <NoneBox stage="all" drawerId={id} />
      ) : onBoard ? (
        <Board drawerId={id} name={drawer.name} picks={picks} people={peopleOf(drawer).map((p) => [p.role, p.name].filter(Boolean).join(" "))} onView={setViewing} />
      ) : origins ? (
        <div className="flex flex-col gap-12">
          {origins.map(([name, all]) => {
            const mine = (k: StageFilter) => all.filter((p) => kindOf(p) === k);
            const here = shown.filter((p) => (p.fromName ?? "") === name);
            if (page > 1 && !here.length) return null;
            return (
              <Origin key={name} name={name} picks={all}>
                {page === 1 && others(mine, name)}
                {here.length > 0 && (
                  <section className="flex flex-col gap-3" aria-label="레퍼런스">
                    <StageHead stage="ref" picks={mine("ref")} onMore={() => setStage("ref")} />
                    <JustifiedGroup picks={here} onView={setViewing} highlight={pickParam} />
                  </section>
                )}
              </Origin>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {multiKind && page === 1 && others((k) => picks.filter((p) => kindOf(p) === k))}
          {refs.length > 0 && (
        <section className="flex flex-col gap-3" aria-label="레퍼런스">
        {multiKind && <StageHead stage="ref" picks={refs} onMore={() => setStage("ref")} />}
        {/* 드로어 화면 = 은은한 필름 (D34) */}
        <FilmEdge ready={!!layout}>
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
                n === page ? "bg-ink text-white" : "text-neutral-700 hover:bg-neutral-100"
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
          pool={picks}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}
