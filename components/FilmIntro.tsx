"use client";

// 🎞️ 처음 안내 3단계 (2026-12-24 사용자: "필름통을 누르면 · 그림을 누르면 · 뭘 누르면 메모가 보이는지 모르니 알려 줘")
// - 둘러보기에서 예시를 처음 눌렀을 때: 필름통에 담기는 움직임(rollIn) 뒤 홈의 그 예시 줄에서 저절로
// - 짚는 곳만 밝게 · 나머지 어둡게 (따라 하기와 같은 모양)
// - 저절로 넘어가요 (사용자 "일일이 클릭하는 것도 번거로우니 녹화처럼"): 가짜 화살표가 짚는 곳으로 가서 누르는 척 →
//   3단계는 실제로 [메모 보기]를 눌러 메모가 깔리는 걸 보여 주고, 안내가 끝나면 원래대로 돌려 둬요
// - [일시정지] · [이어 보기] (움직이는 내용이 5초를 넘으면 멈출 수 있어야 해요). 움직임 줄이기를 켠 사람은 저절로 안 넘기고 [다음]으로
// - 필수 기능 안내라 [건너뛰기] · [나중에]는 없어요 — [이전] · [다음] · [다 봤어요]만 (사용자: 부가 기능 연습에만 건너뛰기)
// - 다시 보기: 예시 줄의 ? · R → 따라 해보기 [처음 안내 다시 보기]
// - 보기 싫으면 R → 따라 해보기에서 [처음 안내] 끄기 (사용자 "보기 싫으면 끌 수는 있었으면") — 꺼도 ? 를 누르면 보여요

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Drawer } from "@/lib/types";
import { listDrawers } from "@/lib/store";
import { createSampleDrawer } from "./sampleDrawer";
import { useHiddenSamples } from "./useHiddenSamples";
import { tellUser } from "./DoneAsk";
import { reduceMotion } from "./rollIn";
import Icon from "./Icon";

export const INTRO_KEY = "repick:film-intro"; // "done" = 다 봤어요 · "off" = 껐어요 · 없음 = 아직 안 봤어요
const GO_KEY = "repick:film-intro-go"; // 따라 해보기에서 눌러 홈으로 올 때 (예시 id)
const EVENT = "repick:film-intro";
const DUR = 4200; // 한 단계 보여 주는 시간 (화살표 이동 · 누르는 척 · 글 읽기)

const read = (k: string, s: Storage | undefined) => {
  try {
    return s?.getItem(k) ?? null;
  } catch {
    return null;
  }
};
const write = (k: string, v: string, s: Storage | undefined) => {
  try {
    s?.setItem(k, v);
  } catch {}
};
const local = () => (typeof window === "undefined" ? undefined : window.localStorage);
const session = () => (typeof window === "undefined" ? undefined : window.sessionStorage);

/** 아직 한 번도 안 봤나요 (처음 예시를 누를 때 담기 움직임 + 안내) */
export const needFilmIntro = () => read(INTRO_KEY, local()) === null;
/** 그 예시 줄에서 안내 시작 — 프로젝트 id 또는 예시 이름 (아직 만드는 중이면 생기는 대로) */
export const startFilmIntro = (idOrName: string) => window.dispatchEvent(new CustomEvent(EVENT, { detail: idOrName }));

const shelf = (id: string) => `#shelf-${CSS.escape(id)}`;
type Step = {
  find: (id: string) => Element | null;
  title: string;
  sub: string;
  subTouch?: string;
  /** 누르는 척 대신 진짜로 눌러서 결과를 보여 줘요 (안내가 끝나면 다시 눌러 되돌려요) · 그 뒤 비출 곳 */
  press?: (id: string) => Element | null;
};
const STEPS: Step[] = [
  { find: (id) => document.querySelector(`${shelf(id)} [data-film-can]`), title: "필름통 = 프로젝트", sub: "누르면 프로젝트 화면이 열려요" },
  { find: (id) => document.querySelector(`${shelf(id)} [data-pick-id]`), title: "그림을 누르면", sub: "크게 보고 메모 · 출처를 봐요" },
  {
    find: (id) => document.querySelector(`${shelf(id)} button[aria-pressed][aria-label*="메모"]`),
    title: "메모 보기",
    sub: "누르면 사진마다 메모가 깔려요 · 마우스를 올려도 보여요",
    subTouch: "누르면 사진마다 메모가 깔려요",
    press: (id) => document.querySelector(shelf(id)),
  },
];

/** 홈에 하나: 신호를 받으면 그 예시 줄에서 3단계 안내 */
export default function FilmIntro({ drawers, onStart }: { drawers: Drawer[]; onStart?: () => void }) {
  const [run, setRun] = useState<{ id: string; step: number; round: number } | null>(null);
  const [box, setBox] = useState<DOMRect | null>(null);
  const [auto, setAuto] = useState(true); // 저절로 넘기기 (움직임 줄이기면 꺼요)
  const [playing, setPlaying] = useState(true);
  const [over, setOver] = useState(false); // 마지막 단계까지 다 보여 줬어요
  const [cur, setCur] = useState<{ x: number; y: number } | null>(null); // 가짜 화살표 자리
  const [tap, setTap] = useState(0); // 누르는 척 (바뀔 때마다 동그라미가 한 번 퍼져요)
  const [hidden, change] = useHiddenSamples();
  const nextRef = useRef<HTMLButtonElement>(null);
  const startRef = useRef(onStart);
  useLayoutEffect(() => {
    startRef.current = onStart;
  });

  const begin = useCallback(
    (id: string) => {
      startRef.current?.(); // 대문 미리 보기 검색을 지워서 예시 줄이 보이게
      if (hidden.ids.includes(id)) void change({ ...hidden, ids: hidden.ids.filter((x) => x !== id) });
      const a = !reduceMotion();
      setAuto(a);
      setPlaying(a);
      setOver(false);
      setBox(null);
      setCur(null);
      setRun((r) => ({ id, step: 0, round: (r?.round ?? 0) + 1 }));
    },
    [hidden, change],
  );
  const goStep = (step: number) => {
    setOver(false);
    setRun((r) => (r ? { ...r, step } : r));
  };

  const [wantName, setWantName] = useState<string | null>(null); // 아직 안 생긴 예시
  useEffect(() => {
    const on = (e: Event) => {
      const v = (e as CustomEvent<string>).detail;
      const d = drawers.find((x) => x.id === v || (x.sample && x.name === v));
      if (d) begin(d.id);
      else setWantName(v);
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, [begin, drawers]);
  const wantId = wantName ? drawers.find((x) => x.sample && x.name === wantName)?.id : undefined;
  useEffect(() => {
    if (!wantId) return;
    const t = setTimeout(() => {
      setWantName(null);
      begin(wantId);
    }, 0);
    return () => clearTimeout(t);
  }, [wantId, begin]);

  // 따라 해보기 [처음 안내 다시 보기]를 눌러 홈으로 왔어요
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || !drawers.length) return;
    const id = read(GO_KEY, session());
    if (!id || !drawers.some((d) => d.id === id)) return;
    asked.current = true;
    try {
      session()?.removeItem(GO_KEY);
    } catch {}
    const t = setTimeout(() => begin(id), 800);
    return () => clearTimeout(t);
  }, [drawers, begin]);

  // 짚을 곳 찾기 → 화면 가운데로 → 자리 재기 → (저절로면) 화살표가 가서 누르는 척 · 3단계는 진짜로 눌러 메모를 깔아요
  useEffect(() => {
    if (!run) return;
    const s = STEPS[run.step];
    let el: Element | null = null; // 비추는 곳
    let pressed: HTMLElement | null = null;
    let tries = 0;
    const timers: number[] = [];
    const later = (f: () => void, ms: number) => timers.push(window.setTimeout(f, ms));
    const measure = () => el && setBox(el.getBoundingClientRect());
    const look = () => {
      el = s.find(run.id);
      if (!el) {
        if (++tries > 40) setRun((r) => (r && r.step < STEPS.length - 1 ? { ...r, step: r.step + 1 } : null));
        else later(look, 100);
        return;
      }
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      later(() => {
        measure();
        const r = el!.getBoundingClientRect();
        const at = { x: r.left + Math.min(r.width / 2, 40), y: r.top + Math.min(r.height / 2, 28) };
        if (auto) later(() => setCur(at), 150);
        const press = () => {
          if (!s.press) return;
          pressed = el as HTMLElement;
          pressed.click();
          const wide = s.press(run.id);
          if (wide) later(() => ((el = wide), measure()), 120);
        };
        if (auto) later(() => (setTap((n) => n + 1), press()), 1050);
        else press();
      }, 450);
    };
    look();
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
      if (pressed?.getAttribute("aria-pressed") === "true") pressed.click(); // 메모를 깔기 전으로 되돌려요
    };
  }, [run, auto]);

  // ⏯ 저절로 넘기기 — 멈췄다 이어 보면 남은 시간만큼
  const left = useRef(DUR);
  const leftOf = useRef("");
  const ready = !!box;
  useEffect(() => {
    if (!run || !auto || !playing || !ready || over) return;
    const key = `${run.round}:${run.step}`;
    if (leftOf.current !== key) {
      leftOf.current = key;
      left.current = DUR;
    }
    const t0 = performance.now();
    const t = window.setTimeout(() => {
      left.current = 0;
      if (run.step < STEPS.length - 1) setRun((r) => (r ? { ...r, step: r.step + 1 } : r));
      else setOver(true);
    }, left.current);
    return () => {
      clearTimeout(t);
      left.current = Math.max(0, left.current - (performance.now() - t0));
    };
  }, [run, auto, playing, ready, over]);

  useEffect(() => {
    if (box) nextRef.current?.focus({ preventScroll: true });
  }, [box, run?.step]);

  const end = () => {
    if (read(INTRO_KEY, local()) !== "off") write(INTRO_KEY, "done", local()); // 꺼 둔 사람이 ? 로 본 거면 그대로 꺼 둬요
    setRun(null);
    setBox(null);
    setCur(null);
  };

  if (!run) return null;
  const s = STEPS[run.step];
  const last = run.step === STEPS.length - 1;
  const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  const pad = 6;
  const top = box ? box.top + box.height / 2 > window.innerHeight / 2 : false; // 짚은 곳이 아래쪽이면 말풍선은 위에
  const moving = auto && playing && ready && !over;
  const btn = "min-h-11 rounded-lg px-4 text-sm text-neutral-600 hover:bg-neutral-100";
  return (
    <div data-tour-ui className="fixed inset-0 z-[200]">
      {/* 바깥을 눌러도 아무 일 없어요 (실수로 닫히지 않게) */}
      <div className="absolute inset-0" />
      {box ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-xl ring-2 ring-white transition-all duration-300 motion-reduce:transition-none"
          style={{ left: box.left - pad, top: box.top - pad, width: box.width + pad * 2, height: box.height + pad * 2, boxShadow: "0 0 0 200vmax rgb(15 23 42 / 0.55)" }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-slate-900/55" />
      )}
      {/* 가짜 화살표 (손가락 화면이면 동그라미) — 짚는 곳으로 가서 누르는 척 */}
      {auto && cur && (
        <div
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 transition-transform duration-700 ease-out"
          style={{ transform: `translate(${cur.x}px, ${cur.y}px)` }}
        >
          <span key={tap} className="absolute -left-4 -top-4 h-8 w-8 rounded-full bg-white/80" style={{ animation: tap ? "intro-tap 600ms ease-out forwards" : "none", opacity: 0 }} />
          {touch ? (
            <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full border-2 border-white bg-white/40 shadow" />
          ) : (
            <svg width="22" height="26" viewBox="0 0 22 26" className="drop-shadow">
              <path d="M2 2 L2 20 L7 15.5 L10.5 23.5 L14 22 L10.5 14 L17 14 Z" fill="#0f172a" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
          )}
        </div>
      )}
      <div role="dialog" aria-modal="true" aria-labelledby="film-intro-title" className={`absolute inset-x-3 mx-auto max-w-md rounded-2xl bg-white p-4 shadow-xl ${top ? "top-3" : "bottom-3"}`}>
        <p className="text-xs text-neutral-500">
          처음 안내 · {run.step + 1} / {STEPS.length}
        </p>
        <div className="mt-0.5 flex gap-1" aria-hidden>
          {STEPS.map((_, i) => (
            <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-neutral-200">
              {i < run.step || (i === run.step && (!auto || over)) ? (
                <span className="block h-full w-full bg-ink" />
              ) : i === run.step ? (
                <span
                  key={`${run.round}:${run.step}`}
                  className="block h-full bg-ink"
                  style={{ width: 0, animation: `intro-fill ${DUR}ms linear forwards`, animationPlayState: moving ? "running" : "paused" }}
                />
              ) : null}
            </span>
          ))}
        </div>
        <div aria-live="polite">
          <h2 id="film-intro-title" className="mt-2.5 text-base font-semibold">
            {s.title}
          </h2>
          <p className="mt-0.5 text-sm text-neutral-600">{touch && s.subTouch ? s.subTouch : s.sub}</p>
        </div>
        <div className="mt-3 flex items-center gap-2">
          {auto && !over && (
            <button type="button" onClick={() => setPlaying(!playing)} aria-pressed={!playing} className={`${btn} -ml-2 inline-flex items-center gap-1.5`}>
              <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                {playing ? (
                  <>
                    <rect x="2" y="1.5" width="2.6" height="9" rx="0.8" />
                    <rect x="7.4" y="1.5" width="2.6" height="9" rx="0.8" />
                  </>
                ) : (
                  <path d="M3 1.5 L10.5 6 L3 10.5 Z" />
                )}
              </svg>
              {playing ? "일시정지" : "이어 보기"}
            </button>
          )}
          {auto && over && (
            <button type="button" onClick={() => begin(run.id)} className={`${btn} -ml-2 inline-flex items-center gap-1.5`}>
              <Icon name="retry" /> 처음부터
            </button>
          )}
          <span className="flex-1" />
          {run.step > 0 && (
            <button type="button" onClick={() => goStep(run.step - 1)} className={btn}>
              이전
            </button>
          )}
          <button
            ref={nextRef}
            type="button"
            onClick={() => (last ? end() : goStep(run.step + 1))}
            className="min-h-11 rounded-lg bg-ink px-5 text-sm text-white hover:bg-ink-soft"
          >
            {last ? "다 봤어요" : "다음"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** ② 예시 줄 이름 옆 작은 ? — 누르면 그 줄에서 안내를 다시 */
export function IntroAgainButton({ drawerId, name }: { drawerId: string; name: string }) {
  return (
    <button
      type="button"
      onClick={() => startFilmIntro(drawerId)}
      aria-label={`${name} 사용법 안내 보기`}
      title="사용법 안내 보기"
      className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm text-neutral-500 hover:bg-neutral-100 hover:text-ink after:absolute after:-inset-2"
    >
      <Icon name="help" />
    </button>
  );
}

/** ③ R → 따라 해보기: 예시를 하나 열고(없으면 만들고) 홈에서 안내 */
export function IntroAgainLink({ onGo }: { onGo?: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const have = (await listDrawers()).find((d) => d.sample);
      const id = have ? have.id : await createSampleDrawer();
      onGo?.();
      if (window.location.pathname === "/") return startFilmIntro(id);
      write(GO_KEY, id, session());
      router.push("/");
    } catch {
      void tellUser("안내를 열지 못했어요. 잠시 뒤 다시 눌러 주세요.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" onClick={go} disabled={busy} className="mt-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg px-2 text-sm text-neutral-700 hover:bg-neutral-100 disabled:opacity-60">
      <Icon name="help" /> {busy ? "여는 중…" : "처음 안내 다시 보기"}
    </button>
  );
}

/** R → 따라 해보기: [처음 안내] 켜기 · 끄기 — 끄면 예시를 처음 눌러도 담기 움직임 · 안내 없이 바로 열려요 */
export function IntroSwitch() {
  const [off, setOff] = useState(() => read(INTRO_KEY, local()) === "off");
  const flip = () => {
    if (off) {
      try {
        local()?.removeItem(INTRO_KEY); // 다시 켜면 다음에 예시를 처음 누를 때 보여요
      } catch {}
    } else write(INTRO_KEY, "off", local());
    setOff(!off);
  };
  return (
    <button type="button" role="switch" aria-checked={!off} onClick={flip} className="mt-1 inline-flex min-h-11 items-center gap-2 self-start rounded-lg px-2 text-sm text-neutral-700 hover:bg-neutral-100">
      <span aria-hidden className={`relative h-5 w-9 rounded-full transition-colors ${off ? "bg-neutral-300" : "bg-ink"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-[left] ${off ? "left-0.5" : "left-[18px]"}`} />
      </span>
      처음 안내 {off ? "꺼짐" : "켜짐"}
    </button>
  );
}
