"use client";

// 🎞️ 리모컨 + 도움말 (decisions D36 · D37)
// - 🎞️ 버튼은 어느 화면에서나 오른쪽 아래에 늘 있어요 (app/layout.tsx에서 한 번만 그려요)
// - 누르면 ✕로 바뀌고 위로 세로 동그라미: 📖 사용 방법 · ❓ 자주 묻는 질문 · 💬 1:1 문의
//   PC는 아이콘만 → 마우스를 올리면 왼쪽으로 늘어나며 이름. 폰은 처음부터 짧은 이름
//   동그라미 · 아이콘 · ✕의 가운데는 모두 52px 칸의 정가운데 (세로 한 줄)
// - 누르면 어느 화면에서든 드로어 목록도 함께 (사용자 요청 — 맨 위에서도)
//   🧱 줄 보기(<RemoteDrawers>)에선 그 드로어로 미끄러져 가고, 다른 화면에선 드로어 화면으로 이동
//   + 줄 보기 PC 숫자 1~9 → 그 순서의 드로어로 (글 쓰는 중 · 창이 열려 있으면 안 움직여요)
// - 목록 아래에 늘 [＋ 새 프로젝트 만들기] · [⧉ 자료 복사·이동] (D139 · D232 · D236). 홈의 버튼과 같은 창이에요
// - 저장 알림([data-toast])이 떠 있는 동안 위로 비켜요
// - 📖 사용 방법은 처음 온 사람에게 한 번만 자동으로 (이 브라우저에 기억)

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import BringDialog from "./BringDialog";
import Icon from "./Icon";
import { FilmCan } from "./Film";
import HelpDialog, { type HelpTab } from "./HelpDialog";
import TourRunner from "./TourRunner";
import { TOURS, type Tour } from "./tours";
import { setTourRunning } from "./tourReset";
import { NewProjectDialog } from "./NewProject";
import { fillSampleOrigins, removeOldSamples, resumeSampleRest, sampleForTour, type SampleKey } from "./sampleDrawer";
import { SAMPLE_SPECS } from "./sampleProjects";
import { onUsageGuide } from "./UsageGuide";
import { VIDEO_EVENT } from "./BoardVideos";
import RepickMark from "./RepickMark";
import { homeDrawerOrder, listDrawers, markTutorialShown, onStoreChange, wasTutorialShown } from "@/lib/store";
import type { Drawer } from "@/lib/types";

// ---------- 줄 보기 → 리모컨으로 드로어 알려 주기 ----------

type Reg = { drawers: Drawer[] } | null;
let reg: Reg = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

/** 🧱 줄 보기 안에 두면 리모컨에 드로어 목록이 생겨요 */
export function RemoteDrawers({ drawers }: { drawers: Drawer[] }) {
  useEffect(() => {
    reg = { drawers };
    emit();
    return () => {
      reg = null;
      emit();
    };
  }, [drawers]);
  return null;
}

const NONE: Drawer[] = [];

const go = (id: string) =>
  document.getElementById(`shelf-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

/** 지금 화면 위쪽에 걸쳐 있는 드로어 */
function currentId(drawers: Drawer[]): string | null {
  let cur: string | null = null;
  for (const d of drawers) {
    const el = document.getElementById(`shelf-${d.id}`);
    if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.35) cur = d.id;
  }
  return cur;
}

// ---------- 선 아이콘 (20×20, 그림 자체가 정가운데) ----------

const svg = (children: ReactNode, w = 1.6) => (
  <svg
    viewBox="0 0 20 20"
    width="20"
    height="20"
    fill="none"
    stroke="currentColor"
    strokeWidth={w}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
    className="block"
  >
    {children}
  </svg>
);
const ICON = {
  guide: svg(
    <>
      <path d="M10 5.5C8.5 4.3 6.3 4 3 4v11c3.3 0 5.5.3 7 1.5 1.5-1.2 3.7-1.5 7-1.5V4c-3.3 0-5.5.3-7 1.5z" />
      <path d="M10 5.5v11" />
    </>,
  ),
  faq: svg(
    <>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M7.9 8.1a2.1 2.1 0 1 1 3 1.9c-.6.3-.9.8-.9 1.4v.2" />
      <circle cx="10" cy="14" r=".6" fill="currentColor" stroke="none" />
    </>,
  ),
  contact: svg(<path d="M3 5.5A2.5 2.5 0 0 1 5.5 3h9A2.5 2.5 0 0 1 17 5.5v6a2.5 2.5 0 0 1-2.5 2.5H9l-3.5 3v-3A2.5 2.5 0 0 1 3 11.5z" />),
  usage: svg(
    <>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 9v4.5" />
      <circle cx="10" cy="6.4" r=".6" fill="currentColor" stroke="none" />
    </>,
  ),
  close: svg(<path d="M5 5l10 10M15 5L5 15" />, 1.8),
};

const HELP: { tab: HelpTab; label: string; short: string }[] = [
  { tab: "contact", label: "의견 보내기", short: "의견" },
  { tab: "faq", label: "자주 묻는 질문", short: "질문" },
  { tab: "guide", label: "따라 해보기", short: "따라 하기" },
];

let linkTaken = false; // 🔗 소개 페이지 링크는 페이지를 열 때 한 번만

// ↩ 소개 페이지에서 왔으면 돌아갈 자리(#s3 사용 방법 · #s4 활용 예시 · #slide-backup 첫 화면 백업 슬라이드)를 이 탭에만 기억해요
const BACK_KEY = "repick-from-about";
const BACK_EVENT = "repick-from-about";
const readBack = () => {
  try {
    return sessionStorage.getItem(BACK_KEY);
  } catch {
    return null;
  }
};
const writeBack = (v: string | null) => {
  try {
    if (v) sessionStorage.setItem(BACK_KEY, v);
    else sessionStorage.removeItem(BACK_KEY);
  } catch {}
  window.dispatchEvent(new Event(BACK_EVENT));
};
const onBack = (fn: () => void) => {
  window.addEventListener(BACK_EVENT, fn);
  return () => window.removeEventListener(BACK_EVENT, fn);
};
const goAbout = (sec: string) => {
  writeBack(null);
  // /about은 Next 화면이 아니라 public/about/index.html이라 페이지를 새로 열어요
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(`/about#${sec}`);
};

export default function Remote() {
  const r = useSyncExternalStore(subscribe, () => reg, () => null);
  const onShelves = !!r; // 🧱 줄 보기 화면인가요?
  const [stored, setStored] = useState<Drawer[]>(NONE); // 다른 화면에선 직접 불러와요
  // 예시는 R 목록에 안 넣어요 — R → [따라 해보기]의 "예시로 둘러보기"에서만 (2026-12-24 사용자). 숫자 단축키 1~9도 내 프로젝트에만
  const drawers = useMemo(() => (r?.drawers ?? homeDrawerOrder(stored)).filter((d) => !d.sample), [r, stored]);
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState<string | null>(null);
  const [help, setHelp] = useState<HelpTab | null>(null);
  const [tour, setTour] = useState<{ t: Tour; n: number; fromList?: boolean } | null>(null); // 🧭 따라 하기 (D168)
  const back = useSyncExternalStore(onBack, readBack, () => null); // ↩ 소개 페이지로 돌아갈 자리
  const [ask, setAsk] = useState<"new" | "bring" | null>(null); // 새 프로젝트 · 담기 창 (D139)
  const boxRef = useRef<HTMLDivElement>(null);
  // 🪟 /help-embed (D194): 서버에서 미리 그린 화면엔 주소가 안 실려서, 화면이 뜬 뒤에 알아봐요 (안 그러면 그림이 어긋나요)
  const [embed, setEmbed] = useState(false);
  useEffect(() => {
    if (window.location.pathname === "/help-embed") void Promise.resolve().then(() => setEmbed(true));
  }, []);

  // 🔗 소개 페이지(/about)에서 왔어요: /?sample=moru → 그 예시 열기, /?tour=add-link → 그 따라 하기 시작
  // 예시는 있으면 그것을, 없으면 새로 만들어요 (내 프로젝트는 그대로)
  const linked = useRef(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const t = TOURS.find((x) => x.id === q.get("tour"));
    if (!t) setTourRunning(false); // 잘못된 ?tour= 이면 미뤄 둔 기본 예시를 바로 만들어요 (1-6)
    const sample = q.get("sample");
    const key = sample && sample in SAMPLE_SPECS ? (sample as SampleKey) : null;
    // 소개 페이지 R 버튼에서 왔어요: /?help=faq&from=top → 그 도움말 탭 열기 (D192)
    const want = q.get("help");
    if (!t && !key && want && ["usage", "guide", "faq", "contact"].includes(want)) {
      linked.current = true;
      const from = q.get("from");
      if (from && window.location.pathname !== "/help-embed" && /^(s\d{1,2}|slide-[a-z]+|top)$/.test(from)) writeBack(from);
      window.history.replaceState(null, "", window.location.pathname);
      void Promise.resolve().then(() => setHelp(want as HelpTab));
      return;
    }
    if (!t && !key) return;
    linked.current = true;
    if (t) setTourRunning(true); // 기본 예시 만들기는 연습 뒤로 (1-6)
    const from = q.get("from");
    if (from && /^(s\d{1,2}|slide-[a-z]+|top)$/.test(from)) writeBack(from);
    if (linkTaken) return; // 한 번만 (개발 모드에선 이 일이 두 번 불려요 — 예시가 두 개 생기지 않게)
    linkTaken = true;
    (t ? Promise.resolve("") : sampleForTour(key!))
      .then((id) => {
        window.history.replaceState(null, "", window.location.pathname); // 새로고침해도 다시 열리지 않게
        if (t) setTour({ t, n: 0 });
        else router.replace(`/drawer/${id}`); // 뒤로 가기를 누르면 소개 페이지로
      })
      .catch(() => {
        setTourRunning(false);
        window.history.replaceState(null, "", window.location.pathname);
      });
  }, [router]);
  // 연습이 끝나면 미뤄 둔 기본 예시 만들기를 해요 (1-6)
  const hadTour = useRef(false);
  useEffect(() => {
    if (tour) setTourRunning(true);
    else if (hadTour.current) setTourRunning(false);
    hadTour.current = !!tour;
  }, [tour]);

  // 처음 온 사람에게 📖 사용 방법 한 번 (소개 페이지 링크로 왔으면 그건 건너뛰어요)
  useEffect(() => {
    let alive = true;
    wasTutorialShown()
      .then((shown) => {
        if (!alive || shown) return;
        if (linked.current) return markTutorialShown();
        setHelp("usage"); // 첫 방문: 안내 슬라이드 6장은 이용 안내 탭에 있어요 (참고 M4)
        return markTutorialShown();
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // 전에 만든 카페 예시에 문서 채우기 (D138) — 어느 화면을 열어도
  useEffect(() => {
    removeOldSamples().then(fillSampleOrigins).then(resumeSampleRest).catch(() => {}); // ⚡ 다 못 받은 예시 원본도 이어서
  }, []);
  // 🎁 어디서든 [저작권 및 이용 안내]를 누르면 (D174)
  useEffect(() => onUsageGuide(() => setHelp("usage")), []);
  // 🎬 보드 도구 안내 [활용 영상 보기] → 따라 해보기 탭의 영상 자리로
  useEffect(() => {
    const go = () => {
      setHelp("guide");
      setTimeout(() => document.getElementById("board-videos")?.scrollIntoView({ block: "start" }), 150);
    };
    window.addEventListener(VIDEO_EVENT, go);
    return () => window.removeEventListener(VIDEO_EVENT, go);
  }, []);

  // 드로어 불러오기 (바뀌면 다시)
  useEffect(() => {
    let alive = true;
    const load = () =>
      listDrawers()
        .then((d) => alive && setStored(d))
        .catch(() => {});
    load();
    const off = onStoreChange(load);
    return () => {
      alive = false;
      off();
    };
  }, []);

  // 닫기: 바깥 누르기 · Esc
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  // PC 숫자 단축키 1~9 (줄 보기에서만)
  useEffect(() => {
    if (!onShelves || drawers.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.querySelector('[role="dialog"], [role="menu"]')) return;
      const n = Number(e.key);
      if (!Number.isInteger(n) || n < 1 || n > 9 || !drawers[n - 1]) return;
      e.preventDefault();
      go(drawers[n - 1].id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawers, onShelves]);

  const row = "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm hover:bg-neutral-100";
  const here = pathname.startsWith("/drawer/") ? decodeURIComponent(pathname.slice(8)) : null;

  // 🪟 소개 페이지 위 도움말 창 (D194): 도움말 창만. 닫으면 소개 페이지에 알리고, 따라 하기는 리픽을 열어 시작해요
  if (embed)
    return help ? (
      <HelpDialog
        tab={help}
        onTab={setHelp}
        onClose={() => window.parent.postMessage("repick-help-close", window.location.origin)}
        onTour={(t) => {
          window.top!.location.href = `/?tour=${t.id}&from=top`;
        }}
      />
    ) : null;

  return (
    <>
      <div
        ref={boxRef}
        // 접혀 있을 때 보이지 않는 빈칸이 아래 버튼(보드 도구)의 누름을 가로채지 않게 (D159)
        className="pointer-events-none fixed bottom-5 right-4 z-30 flex flex-col items-end gap-3 transition-[bottom] duration-200 sm:right-6 [@media(max-height:480px)]:bottom-2 [@media(max-height:480px)]:right-2 [body:has([data-toast])_&]:bottom-24"
      >
        {open && (
          <nav
            aria-label="프로젝트 리모컨"
            className="pointer-events-auto flex max-h-[45vh] w-56 flex-col rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-xl sm:absolute sm:bottom-0 sm:right-[calc(100%+12px)] sm:max-h-[60vh]"
          >
            <div className="min-h-0 overflow-y-auto">
            {drawers.map((d, i) => {
              const on = d.id === (onShelves ? cur : here);
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-current={on ? "true" : undefined}
                  onClick={() => {
                    setOpen(false);
                    if (onShelves) go(d.id);
                    else router.push(`/drawer/${d.id}`);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm hover:bg-neutral-100 ${
                    on ? "bg-neutral-100 font-semibold text-neutral-900" : "text-neutral-600"
                  }`}
                >
                  <FilmCan color={d.color} own={d.colorOwn} />
                  <span className="min-w-0 flex-1 truncate">{d.name}</span>
                  {d.pinnedAt && (
                    <span aria-hidden className="text-xs">
                      <Icon name="pin" />
                    </span>
                  )}
                  {onShelves && i < 9 && (
                    <kbd className="hidden rounded border border-neutral-200 px-1.5 text-[10px] font-normal text-neutral-500 [@media(hover:hover)]:inline">
                      {i + 1}
                    </kbd>
                  )}
                </button>
              );
            })}
            </div>
            <div className={`flex shrink-0 flex-col text-neutral-900 ${drawers.length ? "mt-1 border-t border-neutral-100 pt-1" : ""}`}>
              {(
                [
                  ["new", null, "새 프로젝트 만들기"],
                  ["bring", "copy", "자료 복사·이동"],
                ] as const
              ).map(([key, icon, label]) =>
                key === "bring" && !drawers.length ? null : (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      setAsk(key);
                    }}
                    className={row}
                  >
                    <span className="grid w-5 shrink-0 place-items-center">
                      {icon ? <Icon name={icon} /> : "＋"}
                    </span>
                    {label}
                  </button>
                ),
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`${row} shrink-0 text-neutral-500`}
            >
              <span aria-hidden className="w-5 shrink-0 text-center">↑</span>
              맨 위로
            </button>
          </nav>
        )}

        {/* 세로 한 줄: 모든 칸이 52px, 가운데가 같은 줄 */}
        <div className="flex w-13 flex-col gap-2.5">
          <div
            inert={!open}
            aria-hidden={!open}
            className={`flex flex-col gap-2.5 transition-all duration-200 ${
              open ? "pointer-events-auto translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
            }`}
          >
            {/* 리픽 소개 페이지(/about) */}
            <div className="relative h-11 w-13">
              <a
                href="/about"
                aria-label="리픽 소개"
                onClick={() => setOpen(false)}
                className="group/pill absolute right-[calc(50%-22px)] top-0 flex h-11 max-w-11 items-center overflow-hidden whitespace-nowrap rounded-full bg-white pr-11 shadow-md ring-1 ring-neutral-200 transition-[max-width] duration-200 hover:max-w-[200px] focus-visible:max-w-[200px] focus-visible:outline-2 focus-visible:outline-neutral-900 [@media(hover:none)]:max-w-[200px]"
              >
                <span className="pl-4 text-[13px] text-neutral-900 opacity-0 transition-opacity duration-200 group-hover/pill:opacity-100 group-focus-visible/pill:opacity-100 [@media(hover:none)]:hidden">
                  리픽 소개
                </span>
                <span className="hidden pl-3.5 text-xs text-neutral-700 [@media(hover:none)]:inline">소개</span>
              </a>
              {/* 다른 아이콘(선 그림)과 보이는 크기가 같게: 심벌은 칸을 꽉 채워서 한 단계 작게 */}
              <span className="pointer-events-none absolute left-1/2 top-1/2 -ml-2.5 -mt-2.5 grid h-5 w-5 place-items-center">
                <RepickMark className="h-4 w-4" />
              </span>
            </div>
            {HELP.map((h) => (
              <div key={h.tab} className="relative h-11 w-13">
                <button
                  type="button"
                  aria-label={h.label}
                  onClick={() => {
                    setOpen(false);
                    setHelp(h.tab);
                  }}
                  className="group/pill absolute right-[calc(50%-22px)] top-0 flex h-11 max-w-11 items-center overflow-hidden whitespace-nowrap rounded-full bg-white pr-11 shadow-md ring-1 ring-neutral-200 transition-[max-width] duration-200 hover:max-w-[200px] focus-visible:max-w-[200px] focus-visible:outline-2 focus-visible:outline-neutral-900 [@media(hover:none)]:max-w-[200px]"
                >
                  <span className="pl-4 text-[13px] text-neutral-900 opacity-0 transition-opacity duration-200 group-hover/pill:opacity-100 group-focus-visible/pill:opacity-100 [@media(hover:none)]:hidden">
                    {h.label}
                  </span>
                  <span className="hidden pl-3.5 text-xs text-neutral-700 [@media(hover:none)]:inline">{h.short}</span>
                </button>
                <span className="pointer-events-none absolute left-1/2 top-1/2 -ml-2.5 -mt-2.5 h-5 w-5 text-neutral-800">
                  {ICON[h.tab]}
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            aria-label={open ? "리모컨 닫기" : "리모컨 · 도움말"}
            aria-expanded={open}
            onClick={() => {
              if (!open) setCur(currentId(drawers));
              setOpen((v) => !v);
            }}
            /* 브랜드 가이드: 지름 48px, 심벌 24px. 기본 #EDF1F6 · 마우스 오버 #DCE8F8 · 누름 #C9DAF2 (가이드 값보다 한 단계 진하게) · 열림 #19212D */
            className={`pointer-events-auto relative h-12 w-12 self-center rounded-full [@media(max-height:480px)]:h-11 [@media(max-height:480px)]:w-11 shadow-lg ring-1 transition-colors ${
              open
                ? "bg-[#19212D] text-white ring-[#19212D]"
                : "bg-[#EDF1F6] ring-[#DCE3EC] hover:bg-[#DCE8F8] active:bg-[#C9DAF2]"
            }`}
          >
            {open ? (
              <span className="absolute left-1/2 top-1/2 -ml-2.5 -mt-2.5 h-5 w-5">{ICON.close}</span>
            ) : (
              <span className="absolute inset-0 grid place-items-center"><RepickMark className="h-6 w-6" /></span>
            )}
          </button>
        </div>
      </div>

      {ask === "new" && <NewProjectDialog onClose={() => setAsk(null)} />}
      {ask === "bring" && <BringDialog fixed onClose={() => setAsk(null)} />}
      {help && (
        <HelpDialog
          tab={help}
          onTab={setHelp}
          onClose={() => setHelp(null)}
          onTour={(t) => {
            setHelp(null);
            setOpen(false);
            setTour({ t, n: 0, fromList: true });
          }}
        />
      )}
      {back && !tour && (
        <div className="fixed bottom-6 left-3 z-40 flex items-center rounded-full bg-[#19212D] sm:bottom-auto sm:top-14 text-sm text-white shadow-lg">
          <a href={`/about#${back}`} aria-label="리픽 소개로 돌아가기" onClick={() => writeBack(null)} className="flex items-center gap-1.5 rounded-l-full py-2 pl-3.5 pr-2 hover:bg-white/10">
            <span aria-hidden>←</span>
            <span className="max-sm:hidden">리픽 소개로 돌아가기</span>
            <span className="sm:hidden">소개로</span>
          </a>
          <button type="button" aria-label="돌아가기 버튼 닫기" onClick={() => writeBack(null)} className="rounded-r-full py-2 pl-1.5 pr-3 text-white/60 hover:bg-white/10 hover:text-white">
            ✕
          </button>
        </div>
      )}
      {tour && (
        <TourRunner
          key={tour.n}
          tour={tour.t}
          onEnd={() => {
            setTour(null);
            if (back) goAbout(back); // 소개 페이지에서 시작한 연습이면 끝나면 소개로
            else if (tour.fromList) setHelp("guide"); // 사용 방법 목록에서 시작했으면 그 자리로 (건너뛰어도)
          }}
          endLabel={back ? "소개로 돌아가기" : undefined}
          onAgain={() => setTour({ ...tour, n: tour.n + 1 })}
          onList={() => {
            setTour(null);
            setHelp("guide");
          }}
        />
      )}
    </>
  );
}
