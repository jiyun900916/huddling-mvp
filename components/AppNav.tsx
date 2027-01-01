"use client";
/**
 * 🧭 앱 메뉴 (2026-12-25 사용자 "이대로 만들기" · 시안: 기록/대문-시안/새화면)
 * - PC · 태블릿 가로(lg 1024px 이상): 왼쪽 메뉴 — 홈 · 프로젝트 자료(내 프로젝트가 없으면 예시 이름 목록) · 보드 · 일정 · 프로젝트 목록 · 사용 가이드 · 설정 · 백업
 * - 폰 · 태블릿 세로: 아래 탭 `홈 · 찾기 · ＋담기 · 일정 · 더 보기` (B안: 가운데 ＋담기만 남색 동그라미로 볼록)
 *   사용자: "엄지손의 가용성 범위가 편한 쪽에" → 엄지가 닿는 아래
 * - 보드 화면(?view=board)에서는 둘 다 숨겨요 (편집할 자리를 넓게)
 * - 지금 있는 곳은 연한 남색 바탕 (노란색은 형광펜에만)
 * 보이는 동안 <body data-nav="on">이라서, 화면 여백 · 로고 자리는 globals.css가 맞춰요.
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { DEFAULT_USE_PALETTES, homeDrawerOrder, listDrawers, onStoreChange } from "@/lib/store";
import type { Drawer, PickStage } from "@/lib/types";
import { LOGIN_OPEN } from "@/lib/login";
import { useAccount } from "./Account";
import Icon, { type IconName } from "./Icon";
import { NewProjectDialog } from "./NewProject";
import AddDialog from "./AddDialog";
import GoPick from "./GoPick";
import { openNews, useNewsDot } from "./NewsPanel";
import { createSampleDrawer, isMine, SAMPLES, type SampleKey } from "./sampleDrawer";
import { useHiddenSamples } from "./useHiddenSamples";
import { isImageFile } from "@/lib/image";
import { findUrl } from "@/lib/url";

const LAST = "repick-last-project"; // 보드 · 일정 메뉴가 열 프로젝트 (마지막으로 연 것)
export const NAV_EVENT = { incoming: "repick:incoming", find: "repick:find", help: "repick:help", backup: "repick:backup" } as const;

const noSub = () => () => {};
const readLast = () => {
  try {
    return localStorage.getItem(LAST);
  } catch {
    return null;
  }
};

export default function AppNav() {
  const pathname = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const onHome = pathname === "/";
  const here = pathname.startsWith("/drawer/") ? decodeURIComponent(pathname.slice(8)) : null;
  const view = here ? (search.get("view") ?? "grid") : null;
  const shown = (onHome || !!here) && view !== "board";

  const [drawers, setDrawers] = useState<Drawer[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () => void listDrawers().then((d) => alive && setDrawers(d)).catch(() => {});
    load();
    const off = onStoreChange(load);
    return () => {
      alive = false;
      off();
    };
  }, []);
  const [hidden] = useHiddenSamples();
  const ordered = homeDrawerOrder(drawers);
  const mine = ordered.filter(isMine);
  const samples = ordered.filter((d) => d.sample && !hidden.ids.includes(d.id));

  // 마지막으로 연 프로젝트 기억하기 → 보드 · 일정 메뉴
  const stored = useSyncExternalStore(noSub, readLast, () => null);
  const last = here ?? stored;
  useEffect(() => {
    if (!here) return;
    try {
      localStorage.setItem(LAST, here);
    } catch {}
  }, [here]);
  const target = [last, mine[0]?.id, samples[0]?.id].find((id) => id && drawers.some((d) => d.id === id)) ?? null;
  // 홈에서 보드 · 일정을 누르면: 프로젝트가 여럿이면 고르고, 하나면 바로 열어요. 프로젝트 안에서는 그 프로젝트 것
  const pool = mine.length ? mine : samples;
  // 만들기 전: 예시 8개의 이름을 메뉴에 바로 (2026-12-28 사용자: "이렇게 보여야지"). 아직 안 만든 예시는 누를 때 만들어 열어요
  const examples = SAMPLES.map(({ key, spec }, i) => ({ key, label: spec.label, color: DEFAULT_USE_PALETTES[i % DEFAULT_USE_PALETTES.length].colors[2], d: drawers.find((x) => x.sample && x.name === spec.name) })).filter(({ d }) => !d || !hidden.ids.includes(d.id));
  const [opening, setOpening] = useState<SampleKey | null>(null);
  const openExample = async (key: SampleKey) => {
    setOpening(key);
    try {
      const id = await createSampleDrawer(key);
      setMore(false);
      router.push(`/drawer/${id}`);
    } catch {
      setNote("예시를 열지 못했어요. 인터넷을 확인하고 다시 눌러 주세요");
      setTimeout(() => setNote(""), 3500);
    }
    setOpening(null);
  };
  const choose = !here && pool.length > 1;
  const [asking, setAsking] = useState<"board" | "plan" | null>(null);

  // 화면 여백 맞추기
  // 스크롤바 폭을 재서 양옆 여백이 스크롤바까지 넣어 똑같이 보이게 해요 (.page-pad · 폰처럼 떠 있는 스크롤바는 0)
  useLayoutEffect(() => {
    const root = document.documentElement;
    const look = () => root.style.setProperty("--scrollbar", `${Math.max(0, window.innerWidth - root.getBoundingClientRect().width)}px`);
    look();
    window.addEventListener("resize", look);
    const seen = new ResizeObserver(look); // 대문을 드나들며 스크롤바가 숨었다 나타날 때도 (D386)
    seen.observe(root);
    return () => {
      window.removeEventListener("resize", look);
      seen.disconnect();
    };
  }, []);
  useEffect(() => {
    if (shown) document.body.dataset.nav = "on";
    else delete document.body.dataset.nav;
    return () => {
      delete document.body.dataset.nav;
    };
  }, [shown]);

  const account = useAccount(); // 폰 [더 보기]의 [로그인] · [내 프로필]. PC는 오른쪽 위에 있어요 (D393)
  const [making, setMaking] = useState(false); // ＋ 새 프로젝트 창
  const [more, setMore] = useState(false); // 폰 [더 보기]
  const [stage, setStage] = useState<PickStage | "doc" | "all">("ref"); // 담을 종류
  const [adding, setAdding] = useState(false); // 폰 [＋담기] 고르기 (예전 메뉴 · 지금은 창으로)
  const [dialog, setDialog] = useState(false); // ＋ 자료 추가 창 (2026-12-25 시안)
  const [note, setNote] = useState("");
  const fresh = useNewsDot(); // 📣 못 본 새 소식 → 작은 점

  // ?new=1 → 새 프로젝트 창
  useEffect(() => {
    if (!onHome || search.get("new") !== "1") return;
    router.replace("/", { scroll: false });
    void Promise.resolve().then(() => setMaking(true));
  }, [onHome, search, router]);

  const homeAgain = () => onHome && window.dispatchEvent(new Event("repick:home")); // 홈에서 다시 누르면 첫 화면으로 (U-06)
  const goAll = () => {
    if (onHome) (document.getElementById("all") ?? document.querySelector("[data-start]"))?.scrollIntoView({ behavior: "smooth", block: "start" });
    else router.push("/#all");
  };
  const find = () => {
    if (onHome) window.dispatchEvent(new Event(NAV_EVENT.find));
    else router.push("/?find=1");
  };
  const send = (detail: unknown) => window.dispatchEvent(new CustomEvent(NAV_EVENT.incoming, { detail }));
  const add = () => {
    // ＋ 자료 추가 창: 프로젝트 화면이면 그 프로젝트가, 홈이면 마지막 프로젝트가 저장할 곳 (2026-12-25 시안)
    setMore(false);
    setStage((document.querySelector<HTMLElement>("[data-stage]")?.dataset.stage as typeof stage) ?? "ref"); // 보던 칸(시안 · 최종본 · 문서) 그대로 담아요
    setDialog(true);
  };
  const pasteLink = async () => {
    setAdding(false);
    try {
      const got = findUrl(await navigator.clipboard.readText());
      if (got) return send({ kind: "link", url: got.url, memo: got.note });
      setNote("복사한 링크가 없어요");
    } catch {
      setNote("붙여 넣기를 허용하거나, 검색창에 길게 눌러 붙여 넣어 주세요");
    }
    setTimeout(() => setNote(""), 3500);
  };

  // 닫기: Esc
  useEffect(() => {
    if (!more && !adding) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMore(false);
        setAdding(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [more, adding]);

  if (!shown) return making ? <NewProjectDialog onClose={() => setMaking(false)} /> : null;

  const only = here ?? (pool.length === 1 ? pool[0].id : target);
  const boardHref = only ? `/drawer/${only}?view=board` : null;
  const planHref = only ? `/drawer/${only}?view=plan` : null;
  const ask = (view: "board" | "plan") => (setMore(false), setAdding(false), setAsking(view));
  const side = "flex h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-focus";
  const sideOn = (on: boolean) => `${side} ${on ? "bg-selected font-semibold text-selected" : "text-secondary hover:bg-hover"}`;
  const projRow = (d: Drawer) => (
    <li key={d.id}>
      <Link href={`/drawer/${d.id}`} aria-current={here === d.id ? "page" : undefined} className={`${sideOn(here === d.id && view !== "plan")} h-9`} title={d.name}>
        <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
        <span className="min-w-0 truncate">{d.name.replace(/^예시\s*·\s*/, "")}</span>
      </Link>
    </li>
  );

  // 글자를 200%로 키워도 다섯 칸이 화면 안에 있게: 글자는 화면 폭의 5%까지, 아이콘 · 여백은 px로 위쪽 끝을 막아요 (2026-12-31)
  const tab = "flex min-h-[min(3rem,76px)] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl text-[length:min(0.75rem,5vw)] leading-[1.333] outline-none focus-visible:ring-2 focus-visible:ring-focus";
  const tabOn = (on: boolean) => `${tab} ${on ? "bg-selected font-semibold text-selected" : "text-secondary"}`;

  return (
    <>
      {/* 🖥️ 왼쪽 메뉴 */}
      <nav aria-label="메뉴" data-app-side className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col gap-1 overflow-y-auto border-r border-subtle bg-surface px-3 py-4 lg:flex">
        <Link href="/" onClick={homeAgain} aria-label="리픽 홈으로" className="mb-3 self-start rounded-md px-2.5 py-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/repick-horizontal.svg" alt="리픽" width={112} height={30} className="h-auto w-[112px]" />
        </Link>
        <Link href="/" onClick={homeAgain} aria-current={onHome ? "page" : undefined} className={sideOn(onHome)}>
          <Icon name="home" /> 홈
        </Link>
        {mine.length > 0 && (
          <button type="button" onClick={goAll} className={sideOn(false)}>
            <Icon name="grid" /> 프로젝트 자료
          </button>
        )}
        {choose ? (
          <>
            <button type="button" aria-haspopup="dialog" onClick={() => ask("board")} className={sideOn(false)}><Icon name="board" /> 보드</button>
            <button type="button" aria-haspopup="dialog" onClick={() => ask("plan")} className={sideOn(false)}><Icon name="cal" /> 일정</button>
          </>
        ) : (
          <>
            {boardHref && <Link href={boardHref} className={sideOn(false)}><Icon name="board" /> 보드</Link>}
            {planHref && <Link href={planHref} aria-current={view === "plan" ? "page" : undefined} className={sideOn(view === "plan")}><Icon name="cal" /> 일정</Link>}
          </>
        )}
        <h2 className="mt-4 px-2.5 pb-1 text-xs font-medium text-tertiary">{mine.length ? "내 프로젝트" : "예시 자료"}</h2>
        <ul className="flex flex-col gap-0.5">
          {mine.length
            ? mine.map(projRow)
            : examples.map(({ key, label, color, d }) =>
                d ? (
                  projRow(d)
                ) : (
                  <li key={key}>
                    <button type="button" disabled={!!opening} aria-busy={opening === key} onClick={() => void openExample(key)} className={`${sideOn(false)} h-9`} title={label}>
                      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />
                      <span className="min-w-0 truncate">{opening === key ? "여는 중…" : label}</span>
                    </button>
                  </li>
                ),
              )}
        </ul>
        <button type="button" onClick={() => setMaking(true)} className={`${sideOn(false)} h-9 text-tertiary`}>
          <Icon name="plus" /> 새 프로젝트
        </button>
        {mine.length > 0 && samples.length > 0 && (
          <>
            <h2 className="mt-4 flex justify-between px-2.5 pb-1 text-xs font-medium text-tertiary">
              예시 <span>{samples.length}</span>
            </h2>
            <ul className="flex flex-col gap-0.5">{samples.map(projRow)}</ul>
          </>
        )}
        <div className="mt-auto flex flex-col gap-0.5 pt-4">
          <button type="button" data-news-open aria-haspopup="dialog" onClick={openNews} className={sideOn(false)}>
            <Icon name="news" /> 새 소식
            {fresh && <><span aria-hidden data-news-dot className="ml-auto h-2 w-2 rounded-full bg-selected-strong" /><span className="sr-only">못 본 것 있음</span></>}
          </button>
          <button type="button" onClick={() => window.dispatchEvent(new Event(NAV_EVENT.help))} className={sideOn(false)}>
            <Icon name="help" /> 사용 가이드
          </button>
          <a href="/about" className={sideOn(false)}>
            <Icon name="info" /> 리픽 소개
          </a>
          <button type="button" onClick={() => window.dispatchEvent(new Event(NAV_EVENT.backup))} className={sideOn(false)}>
            <Icon name="box" /> 설정 · 백업
          </button>
        </div>
      </nav>

      {/* 📱 아래 탭 (B안) */}
      <nav aria-label="아래 탭" data-app-tabs className="fixed inset-x-0 bottom-0 z-30 flex h-[calc(min(4.25rem,88px)+env(safe-area-inset-bottom))] items-stretch gap-[min(0.25rem,4px)] border-t border-default bg-white px-[min(0.5rem,8px)] pb-[calc(0.375rem+env(safe-area-inset-bottom))] pt-1.5 lg:hidden">
        <Link href="/" onClick={homeAgain} aria-current={onHome ? "page" : undefined} className={tabOn(onHome && !adding && !more)}>
          <Icon name="home" className="text-[min(1.5rem,32px)]" /> 홈
        </Link>
        <button type="button" onClick={find} className={tabOn(false)}>
          <Icon name="search" className="text-[min(1.5rem,32px)]" /> 찾기
        </button>
        <button type="button" onClick={add} aria-expanded={onHome ? adding : undefined} className={`${tab} justify-end font-semibold text-primary`}>
          <span aria-hidden className="-mt-[min(1.75rem,42px)] mb-0.5 grid size-[min(3.5rem,60px)] shrink-0 place-items-center rounded-full border-4 border-white bg-action text-on-action shadow-md">
            <Icon name="plus" className="text-[min(1.5rem,32px)]" />
          </span>
          담기
        </button>
        {choose ? (
          <button type="button" aria-haspopup="dialog" onClick={() => ask("plan")} className={tabOn(asking === "plan")}>
            <Icon name="cal" className="text-[min(1.5rem,32px)]" /> 일정
          </button>
        ) : planHref ? (
          <Link href={planHref} aria-current={view === "plan" ? "page" : undefined} className={tabOn(view === "plan")}>
            <Icon name="cal" className="text-[min(1.5rem,32px)]" /> 일정
          </Link>
        ) : (
          // 누르면 일정은 열리지 않고 왜 못 쓰는지만 알려요 (폰에는 올림 설명이 없어서)
          <button
            type="button"
            aria-disabled
            onClick={() => {
              setNote("프로젝트를 만들면 일정을 쓸 수 있어요");
              setTimeout(() => setNote(""), 3500);
            }}
            className={tab}
          >
            <Icon name="cal" className="text-[min(1.5rem,32px)]" /> 일정
          </button>
        )}
        <button type="button" onClick={() => (setMore((v) => !v), setAdding(false))} aria-expanded={more} className={tabOn(more)}>
          <span className="relative flex">
            <Icon name="dots" className="text-[min(1.5rem,32px)]" />
            {fresh && <span aria-hidden data-news-dot className="absolute -right-1.5 -top-0.5 h-2 w-2 rounded-full bg-selected-strong" />}
          </span>
          더 보기
          {fresh && <span className="sr-only">새 소식 있음</span>}
        </button>
      </nav>

      {asking && <GoPick view={asking} list={pool} last={last} onClose={() => setAsking(null)} />}
      {/* ＋담기 고르기 · 더 보기: 아래 탭 위에 뜨는 판 */}
      {(adding || more) && (
        <div className="fixed inset-0 z-30 lg:hidden" onClick={() => (setAdding(false), setMore(false))}>
          <div
            role="menu"
            aria-label={adding ? "담기" : "더 보기"}
            onClick={(e) => e.stopPropagation()}
            className={`absolute bottom-[calc(5rem+env(safe-area-inset-bottom))] max-h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] w-60 overflow-y-auto overscroll-contain rounded-menu border border-default bg-surface p-1.5 shadow-md ${adding ? "left-1/2 -translate-x-1/2" : "right-2"}`}
          >
            {(adding
              ? ([
                  ["link", "링크 · 캡처 붙여넣기", () => void pasteLink()],
                  ["image", "사진 올리기", () => (setAdding(false), document.getElementById("nav-image")?.click())],
                  ["doc", "문서 올리기", () => (setAdding(false), document.getElementById("nav-doc")?.click())],
                  ["copy", "자료 복사 · 이동", () => (setAdding(false), window.dispatchEvent(new Event("repick:bring")))],
                  ["folder", "새 프로젝트", () => (setAdding(false), setMaking(true))],
                ] as [IconName, string, () => void][])
              : ([
                  ["up", "맨 위로", () => (setMore(false), window.scrollTo({ top: 0, behavior: "smooth" }))],
                  ...(mine.length ? ([["grid", "프로젝트 자료", () => (setMore(false), goAll())]] as [IconName, string, () => void][]) : []),
                  ...(boardHref ? ([["board", "보드", () => (choose ? ask("board") : (setMore(false), router.push(boardHref)))]] as [IconName, string, () => void][]) : []),
                  ["news", "새 소식", () => (setMore(false), openNews())],
                  ["help", "사용 가이드", () => (setMore(false), window.dispatchEvent(new Event(NAV_EVENT.help)))],
                  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- 소개 페이지는 public/about 정적 파일이에요
                  ["info", "리픽 소개", () => (setMore(false), (window.location.href = "/about"))],
                  ["box", "설정 · 백업", () => (setMore(false), window.dispatchEvent(new Event(NAV_EVENT.backup)))],
                  ...(LOGIN_OPEN ? ([["person", account.label, () => (setMore(false), account.before?.(), router.push(account.href))]] as [IconName, string, () => void][]) : []),
                ] as [IconName, string, () => void][])
            ).map(([icon, label, run]) => (
              <button key={label} type="button" role="menuitem" onClick={run} className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-body text-primary hover:bg-hover">
                <Icon name={icon} className="text-tertiary" />
                <span className="min-w-0 truncate">{label}</span>
                {icon === "news" && fresh && <><span aria-hidden className="ml-auto h-2 w-2 rounded-full bg-selected-strong" /><span className="sr-only">못 본 것 있음</span></>}
              </button>
            ))}
            {/* 🗂 만든 프로젝트는 메뉴에서도 바로 (PC 왼쪽 메뉴와 같게 · 2026-12-27 사용자: "생성하면 목록으로") */}
            {more && (
              <div role="group" aria-label={mine.length ? "내 프로젝트" : "예시 자료"} className="mt-1.5 border-t border-subtle pt-1.5">
                <p aria-hidden className="px-3 py-1.5 text-xs font-medium text-tertiary">{mine.length ? "내 프로젝트" : "예시 자료"}</p>
                {(mine.length ? mine.map((d) => ({ key: null, label: d.name, color: d.color, d })) : examples).map(({ key, label, color, d }) =>
                  d ? (
                    <Link key={d.id} role="menuitem" href={`/drawer/${d.id}`} aria-current={here === d.id ? "page" : undefined} onClick={() => setMore(false)} className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-body outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus ${here === d.id ? "bg-selected font-semibold text-selected" : "text-primary hover:bg-hover"}`}>
                      <span aria-hidden className="mx-[3px] size-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
                      <span className="min-w-0 truncate">{label}</span>
                    </Link>
                  ) : key && (
                    <button key={key} type="button" role="menuitem" disabled={!!opening} aria-busy={opening === key} onClick={() => void openExample(key)} className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-body text-primary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus">
                      <span aria-hidden className="mx-[3px] size-2.5 shrink-0 rounded-full" style={{ background: color }} />
                      <span className="min-w-0 truncate">{opening === key ? "여는 중…" : label}</span>
                    </button>
                  ),
                )}
                <button type="button" role="menuitem" onClick={() => (setMore(false), setMaking(true))} className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-body text-secondary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus">
                  <Icon name="plus" /> 새 프로젝트
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      <input
        id="nav-image"
        type="file"
        accept="image/*"
        hidden
        aria-label="담을 사진 선택"
        onChange={(e) => {
          const f = [...(e.target.files ?? [])].find(isImageFile);
          if (f) send({ kind: "image", file: f });
          e.target.value = "";
        }}
      />
      <input
        id="nav-doc"
        type="file"
        multiple
        hidden
        aria-label="담을 문서 선택"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          if (files.length) send({ kind: "docs", files });
          e.target.value = "";
        }}
      />
      {note && (
        <p role="status" className="fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 mx-auto w-max max-w-[calc(100%-2rem)] rounded-xl bg-inverse px-4 py-2.5 text-sm text-white lg:hidden">
          {note}
        </p>
      )}
      {making && <NewProjectDialog onClose={() => setMaking(false)} />}
      {dialog && <AddDialog drawerId={here ?? undefined} stage={stage} onClose={() => setDialog(false)} />}
    </>
  );
}
