"use client";

// 🎞️ 먼저 둘러보기 = 예시 선택 판 + 선택된 예시 칸 (2026-12-25 사용자 · 시안 기록/대문-시안/목록-상세 mock3 B안)
// - 예전 카드 8장(SampleTray)은 눌러도 그 자리에 변화가 없어서, 아래 "예시 프로젝트 미리보기"와 이어진 걸 알기 어려웠어요
// - 회색 판 = 고르는 곳: 그림만 한 줄 · 고른 것만 하얀 알약으로 떠오르며 이름이 펼쳐져요
// - 바로 아래 꼭지(▲)가 고른 그림을 가리키고, 그 아래 칸에 그 예시가 바로 보여요 (홈 목록 줄 그대로 · 아직 안 만든 예시는 원본 그림으로)
// - 아직 안 만든 예시는 고를 때 만들어요 (몇 초) · 처음이면 처음 안내 3단계가 이 칸에서 이어져요
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Drawer, Pick } from "@/lib/types";
import DrawerShelves from "./DrawerShelves";
import { FilmCanister } from "./Film";
import { needFilmIntro, startFilmIntro } from "./FilmIntro";
import Icon from "./Icon";
import { BTN_TEXT } from "./ui";
import { showUndo } from "./Undo";
import { StateIcon, stateName } from "./WorkState";
import { useHiddenSamples } from "./useHiddenSamples";
import { SAMPLES, type SampleKey } from "./sampleDrawer";

type Spec = (typeof SAMPLES)[number];
const faceOf = (s: Spec) => {
  const cover = s.spec.items.find((it) => it.cover) ?? s.spec.items[0];
  return { src: `/samples/${s.key}/${s.spec.card ?? cover.f}`, pos: s.spec.card ? "50% 50%" : cover.pos };
};
const SEL_KEY = "repick:sample-sel";
const countOf = (s: Spec) => s.spec.items.length + s.spec.docs.length;

export default function SampleBrowse({ picks, drawers, making, onMake }: { picks: Pick[]; drawers: Drawer[]; making: SampleKey | null; onMake: (key: SampleKey, go?: boolean) => void }) {
  // 고른 예시는 기억해요 — 예시가 처음 생기면 홈 짜임이 바뀌며 이 칸이 다시 그려져서 (2026-12-25)
  const [sel, setSelRaw] = useState<SampleKey>(() => {
    const k = typeof window === "undefined" ? null : sessionStorage.getItem(SEL_KEY);
    return SAMPLES.some((x) => x.key === k) ? (k as SampleKey) : SAMPLES[0].key;
  });
  const setSel = (k: SampleKey) => { setSelRaw(k); try { sessionStorage.setItem(SEL_KEY, k); } catch {} };
  const [hidden, change] = useHiddenSamples();
  const s = SAMPLES.find((x) => x.key === sel) ?? SAMPLES[0];
  const made = (x: Spec) => drawers.find((d) => d.sample && d.name === x.spec.name);
  const d = made(s);

  // ▲ 꼭지: 고른 그림 가운데 아래로 (판을 옆으로 넘겨도 따라가요)
  const tray = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [notch, setNotch] = useState<number | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const img = tray.current?.querySelector<HTMLElement>('[aria-selected="true"] img');
      const b = box.current?.getBoundingClientRect();
      if (!img || !b) return;
      const r = img.getBoundingClientRect();
      setNotch(Math.max(12, Math.min(b.width - 36, r.left - b.left + r.width / 2 - 12)));
    };
    place();
    // 이름이 펼쳐지는 동안(0.4초) 따라가요
    let n = 0, raf = 0;
    const tick = () => { place(); if (++n < 30) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    const t = tray.current;
    t?.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => { cancelAnimationFrame(raf); t?.removeEventListener("scroll", place); window.removeEventListener("resize", place); };
  }, [sel]);

  // 고르기: 안 만든 예시는 지금 만들어요 · 처음이면 만든 뒤 이 칸에서 처음 안내
  const pick = (x: Spec) => {
    setSel(x.key);
    const had = made(x);
    if (had && hidden.ids.includes(had.id)) void change({ ...hidden, ids: hidden.ids.filter((id) => id !== had.id) });
    if (!had && making === null) onMake(x.key, false);
    if (needFilmIntro()) startFilmIntro(x.spec.name);
  };
  // ← → 로 옮기기 (탭 목록 규칙)
  const onKey = (e: React.KeyboardEvent) => {
    const i = SAMPLES.findIndex((x) => x.key === sel);
    const j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? SAMPLES.length - 1 : -1;
    if (j < 0 || j >= SAMPLES.length || j === i) return;
    e.preventDefault();
    pick(SAMPLES[j]);
    tray.current?.querySelectorAll<HTMLElement>('[role="tab"]')[j]?.focus();
  };
  // 첫 화면에 들어왔을 때 고른 예시가 이미 있으면 그대로, 없으면 원본 그림으로 보여 줘요 (저절로 만들지 않아요)
  useEffect(() => {
    tray.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [sel]);

  // 🙈 예시 칸 통째로 숨기기 (D254) — 예전 둘러보기 칸과 같은 값
  const madeIds = drawers.filter((x) => x.sample).map((x) => x.id);
  const hideAll = () => {
    const before = hidden;
    void change({ ...hidden, ids: [...new Set([...hidden.ids, ...madeIds])], band: true, asked: true });
    showUndo("예시 칸을 숨겼어요. [예시 표시 설정]에서 다시 켤 수 있어요.", () => change(before));
  };
  const busy = making === s.key || (!d && making !== null);
  const open = d ? `/drawer/${d.id}` : null;

  return (
    <section aria-label="먼저 둘러보기" className="flex w-full flex-col text-left">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-base font-semibold text-primary">먼저 둘러보기</h2>
        <span className="text-caption text-tertiary">예시 {SAMPLES.length}개</span>
        {madeIds.length > 0 && (
          <button type="button" onClick={hideAll} className={`${BTN_TEXT} -my-2 ml-auto gap-1 px-3 text-caption text-tertiary`}>
            <Icon name="eyeOff" /> 숨기기
          </button>
        )}
      </div>
      <p className="mb-2 text-caption font-semibold text-tertiary sm:hidden" aria-hidden>예시 선택</p>
      {/* 회색 판 = 예시 선택 */}
      <div className="relative flex items-center rounded-full bg-muted p-1.5 max-sm:rounded-2xl">
        <span aria-hidden className="shrink-0 px-3 text-caption font-semibold text-tertiary max-sm:hidden">예시 선택</span>
        <div ref={tray} role="tablist" aria-label="예시 선택" onKeyDown={onKey} className="relative flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {SAMPLES.map((x) => {
            const on = x.key === sel;
            const f = faceOf(x);
            return (
              <button
                key={x.key}
                type="button"
                role="tab"
                id={`sample-tab-${x.key}`}
                aria-selected={on}
                aria-controls="sample-panel"
                tabIndex={on ? 0 : -1}
                title={on ? undefined : x.spec.label}
                onClick={() => pick(x)}
                className={`flex h-14 shrink-0 items-center rounded-full p-1 transition-[background-color,box-shadow,padding] duration-300 motion-reduce:transition-none ${on ? "bg-white pr-4 shadow-[0_1px_4px_rgba(0,0,0,0.12)]" : "hover:bg-white/60"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.src} alt="" decoding="async" style={f.pos ? { objectPosition: f.pos } : undefined} className={`h-12 w-12 rounded-full bg-press object-cover ${on ? "ring-2 ring-selected ring-offset-2" : ""}`} />
                <span className={`overflow-hidden whitespace-nowrap text-body font-semibold text-link transition-[max-width,opacity,margin] duration-[400ms] motion-reduce:transition-none ${on ? "ml-3 max-w-56 opacity-100" : "max-w-0 opacity-0"}`}>
                  {x.spec.label}
                </span>
                {!on && <span className="sr-only">{x.spec.label}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* 선택된 예시 칸 · ▲ 꼭지가 고른 그림을 가리켜요 */}
      <div ref={box} className="relative mt-4">
        {notch !== null && <span aria-hidden className="absolute -top-2 h-6 w-6 rotate-45 rounded-tl-md bg-muted transition-[left] duration-300 motion-reduce:transition-none" style={{ left: notch }} />}
        <div id="sample-panel" role="tabpanel" aria-labelledby={`sample-tab-${s.key}`} className="relative flex flex-col gap-3 rounded-2xl bg-muted p-5 max-sm:p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-link">
            <span aria-hidden className="h-2 w-2 rounded-full bg-selected-strong" /> 선택된 예시
          </p>
          <div className="-mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
            <h3 className="text-xl font-bold text-primary max-sm:text-lg">{s.spec.label}</h3>
            <span className="flex items-center gap-1 text-caption text-secondary">
              <StateIcon state={s.spec.status} size={12} bright /> {stateName(s.spec.status)} · 자료 {countOf(s)}개
            </span>
            {open ? (
              <Link href={open} className="tap ml-auto flex h-10 items-center gap-1 rounded-lg bg-action px-4 text-sm font-semibold text-on-action hover:bg-action-hover max-sm:ml-0 max-sm:w-full max-sm:justify-center">
                이 예시 열기 <Icon name="next" />
              </Link>
            ) : (
              <button type="button" disabled={making !== null} aria-busy={making !== null} onClick={() => onMake(s.key, true)} className="tap ml-auto flex h-10 items-center gap-1 rounded-lg bg-action px-4 text-sm font-semibold text-on-action hover:bg-action-hover max-sm:ml-0 max-sm:w-full max-sm:justify-center">
                {busy ? "불러오는 중…" : <>이 예시 열기 <Icon name="next" /></>}
              </button>
            )}
          </div>
          {d ? (
            <div className="rounded-xl bg-white p-2 [&>section]:!mb-0">
              <DrawerShelves picks={picks} drawers={drawers} only={d.id} />
            </div>
          ) : (
            // 아직 안 만든 예시: 원본 그림으로 미리 (누르면 만들고 열려요)
            <div className="flex gap-2 rounded-xl bg-white p-2" aria-busy={busy}>
              <FilmCanister name={s.spec.label} color={s.spec.system?.colors?.[0]?.[0] ?? "#CBD7EC"} info={<span className="text-xs text-secondary">{stateName(s.spec.status)}</span>} onTap={making === null ? () => onMake(s.key, true) : undefined} />
              <ul aria-label={`${s.spec.label} 자료 미리보기`} className="flex min-w-0 flex-1 gap-2 overflow-hidden rounded-lg bg-muted p-2">
                {s.spec.items.slice(0, 8).map((it) => (
                  <li key={it.f} className="shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/samples/${s.key}/${it.f}`} alt={it.memo ?? ""} loading="lazy" decoding="async" className={`h-36 w-36 rounded-md object-cover max-sm:h-24 max-sm:w-24 ${busy ? "animate-pulse" : ""}`} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          {open && (
            <nav aria-label="이 예시 안에서" className="flex flex-wrap gap-2">
              <Link href={`${open}?view=board`} className={`${BTN_TEXT} gap-1.5 bg-white text-caption`}><Icon name="board" /> 보드</Link>
              <Link href={open} className={`${BTN_TEXT} gap-1.5 bg-white text-caption`}><Icon name="time" /> 시안 기록</Link>
              <Link href={`${open}?view=plan`} className={`${BTN_TEXT} gap-1.5 bg-white text-caption`}><Icon name="cal" /> 일정</Link>
            </nav>
          )}
        </div>
      </div>
    </section>
  );
}
