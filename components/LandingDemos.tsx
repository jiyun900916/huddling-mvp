"use client";
/**
 * 🧪 대문 체험 (2026-12-25 사용자: "참고 사이트에서 직접 체험되는 부분이 좋았어" · "우리 특장점을 보여 줄 수 있는 한 최대한")
 * 보드를 불러오지 않고 예시 사진(모루 커피)과 화면 움직임만으로 가볍게 보여 줘요.
 * 01 자동 정리 · 02 꾸미기(보정 · 자르기 · 효과) · 03 시안 기록 · 04 디자인 시스템 · 05 일정
 * 색은 남색(ink) · 흰색 · 회색만. 노란색은 형광펜에만 (design.md). 움직임 줄이기 설정이면 바로 바뀌어요.
 */
import { softBar } from "@/lib/softColor";
import Icon, { type IconName } from "./Icon";
import { useEffect, useRef, useState } from "react";
import { LOGIN_OPEN } from "@/lib/login";
import { cropStyle } from "@/lib/crop";
import type { PickCrop } from "@/lib/types";
import { BTN_TEXT } from "./ui";
import { FX_ICON, FxToggle } from "./EffectsPanel";

const IMG = (f: string) => `/samples/moru/${f}.webp`;

/** 체험 칸 제목: 짧은 줄 + 번호 · 이름, 큰 제목, 한 줄 설명.
 *  그림과 위아래로 쌓이면 가운데, 넓은 화면(lg)에서 나란히 놓이면 왼쪽. center = 넓어도 쌓이는 칸이라 늘 가운데 */
export function DemoHead({ n, tag, title, text, center, member }: { n: string; tag: string; title: React.ReactNode; text: string; center?: boolean; member?: string }) {
  return (
    <div className={`flex flex-col gap-3 items-center text-center ${center ? "" : "lg:items-start lg:text-left"}`}>
      <p className="flex flex-wrap items-center gap-2.5 text-xs font-bold tracking-[0.12em] text-brand">
        <span aria-hidden className="h-1 w-6 rounded-full bg-yellow-500" />{/* 로고 노랑 (2026-12-27 시안 · D332의 연보라에서 되돌림, 사용자 2026-12-25 "검정색 - 말고 로고 색") */}
        {n} · {tag}
        {/* 로그인하면 열리는 기능 (D387). 로그인을 닫아 둔 사이트에는 없는 기능이라 안 보여요 */}
        {member && LOGIN_OPEN && (
          <span data-member className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 font-medium tracking-normal text-secondary">
            <Icon name="lock" /> {member}
          </span>
        )}
      </p>
      {/* 깔끔하게 (2026-12-25 사용자 참고 대문): 큰 제목 · 좁은 자간 · 본문은 회청색 · 줄 간격 넉넉히 */}
      <h2 className="break-keep text-[28px] font-bold leading-[1.25] tracking-[-0.05em] text-primary sm:text-[40px]">{title}</h2>
      <p className="break-keep text-[16px] leading-[1.8] tracking-[-0.02em] text-secondary">{text}</p>
    </div>
  );
}

const TRY = "inline-flex min-h-11 items-center text-body font-semibold text-link hover:underline";
const CHIP = (on: boolean) =>
  `min-h-11 shrink-0 rounded-full px-4 text-body outline-none transition-colors focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-focus sm:min-h-10 ${on ? "bg-selected font-semibold text-selected" : "bg-white text-secondary ring-1 ring-inset ring-subtle hover:text-selected hover:ring-hover"}`;

/**
 * ▶ 스스로 한 번 보여 주기 (2026-12-25 사용자: "시안 기록 · 꾸미기 · 디자인 시스템 · 일정에 무빙을 줘서 알기 쉽게")
 * - 칸이 화면에 절반쯤 들어오면 한 번만 순서대로 움직여요 (steps: [기다릴 ms, 할 일])
 * - 누르거나 키를 누르면 그 자리에서 멈추고 직접 해 보게 둬요 · 움직임 줄이기 설정이면 움직이지 않아요
 */
export function useAutoPlay<T extends HTMLElement>(steps: [number, () => void][]) {
  const ref = useRef<T>(null);
  const plan = useRef(steps);
  useEffect(() => {
    plan.current = steps;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // 화면에 들어올 때마다 처음부터 다시 (사용자 2026-12-25 "해당 위치로 다시 가면 다시 적용") · 나가거나 누르면 멈춤
    const timers: number[] = [];
    let playing = false;
    const stop = () => {
      timers.forEach(clearTimeout);
      timers.length = 0;
    };
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || e.intersectionRatio === 0) {
          if (playing) stop();
          playing = false;
          return;
        }
        if (playing || e.intersectionRatio < 0.45) return;
        playing = true;
        let t = 0;
        for (const [ms, run] of plan.current) {
          t += ms;
          timers.push(window.setTimeout(run, t));
        }
      },
      { threshold: [0, 0.45] },
    );
    io.observe(el);
    el.addEventListener("pointerdown", stop);
    el.addEventListener("keydown", stop);
    return () => {
      stop();
      io.disconnect();
      el.removeEventListener("pointerdown", stop);
      el.removeEventListener("keydown", stop);
    };
  }, []);
  return ref;
}
/** a → b 사이를 n번에 나눠 부드럽게 (슬라이더 움직임) */
const ramp = (a: number, b: number, set: (v: number) => void, n = 14, gap = 35): [number, () => void][] =>
  Array.from({ length: n }, (_, i) => [i ? gap : 0, () => set(Math.round(a + ((b - a) * (i + 1)) / n))]);

/** 화면에 들어오면 true, 나가면 false (돌아올 때마다 다시 움직이게). 처음 값은 true라 움직임 줄이기 설정에서도 다 보여요.
 *  low = 화면 아래쪽 몇 %는 아직 도착하지 않은 것으로 봐요 (작은 그림이 맨 아래에서 먼저 움직이고 끝나 버리지 않게) */
export function useDrawn<T extends HTMLElement>(shared?: React.RefObject<T | null>, enter = 0.35, low = 0) {
  const own = useRef<T>(null);
  const ref = shared ?? own;
  const [drawn, setDrawn] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // 지우기는 화면에서 완전히 나갔을 때만, 그리기는 도착했을 때 (둘을 나눠야 보이는 채로 사라지지 않아요)
    const out = new IntersectionObserver(([e]) => !e.isIntersecting && setDrawn(false));
    const come = new IntersectionObserver(([e]) => e.isIntersecting && e.intersectionRatio >= enter && setDrawn(true), { threshold: enter, rootMargin: `0px 0px -${low}% 0px` });
    out.observe(el);
    come.observe(el);
    return () => {
      out.disconnect();
      come.disconnect();
    };
  }, [ref, enter, low]);
  return [ref, drawn] as const;
}

// ───────────────────────── 01 자동 정리 ─────────────────────────
// 사진 6장: 0 최종 로고 · 1 매장 외관(레퍼런스) · 2 컵(레퍼런스) · 3 로고 A안 · 4 로고 B안 · 5 해 심볼(최종)
const TIDY_PH: [string, string][] = [
  ["10", "확정 로고"],
  ["01", "매장 외관"],
  ["04", "컵"],
  ["07", "로고 A안"],
  ["08", "로고 B안"],
  ["11", "해 심볼"],
];
type Box = [number, number, number, number, number?]; // 160 × 100 칸 안의 x · y · 너비 · 높이 · 기울기
type Look = { boxes: Box[]; lines?: string; labels?: [string, number, number][]; dots?: [number, number][] };
const elbow = (cx: number) => `M80 32V47H${cx}V62`;
const TIDY_LOOKS: [string, string, string, Look][] = [
  ["grid", "그리드", "레퍼런스 → 시안 → 최종본을 나란히 비교", {
    boxes: [[110, 18, 32, 32], [18, 18, 32, 32], [18, 56, 32, 32], [64, 18, 32, 32], [64, 56, 32, 32], [110, 56, 32, 32]],
    labels: [["레퍼런스", 34, 9], ["시안", 80, 9], ["최종본", 126, 9]],
  }],
  ["tree", "트리", "프로젝트 → 작업물 구조를 한눈에", {
    boxes: [[66, 4, 28, 28], [8, 62, 24, 24], [40, 62, 24, 24], [68, 62, 24, 24], [96, 62, 24, 24], [128, 62, 24, 24]],
    lines: [20, 52, 80, 108, 140].map(elbow).join(""),
  }],
  ["time", "타임라인", "날짜순으로 작업 과정을 따라가요", {
    boxes: [[110, 24, 20, 20], [6, 24, 20, 20], [32, 56, 20, 20], [58, 24, 20, 20], [84, 56, 20, 20], [136, 56, 20, 20]],
    lines: "M4 50H156",
    dots: [[16, 50], [42, 50], [68, 50], [94, 50], [120, 50], [146, 50]],
    labels: [["15일 전", 16, 92], ["오늘", 146, 92]],
  }],
  ["mind", "마인드맵", "가운데에서 아이디어가 뻗어 나가요", {
    boxes: [[64, 34, 32, 32], [20, 6, 24, 24], [116, 6, 24, 24], [6, 38, 24, 24], [20, 70, 24, 24], [116, 70, 24, 24]],
    lines: "M80 50L32 18M80 50L128 18M80 50L18 50M80 50L32 82M80 50L128 82",
  }],
  ["gallery", "갤러리", "원본 비율 그대로 둘러보기", {
    boxes: [[28, 6, 34, 42], [28, 52, 34, 30], [66, 6, 34, 26], [66, 36, 34, 46], [104, 6, 34, 34], [104, 44, 34, 38]],
  }],
  ["bento", "벤토", "대표 작업을 크게, 나머지는 작게", {
    boxes: [[38, 4, 55, 55], [96, 4, 26, 26], [96, 33, 26, 26], [38, 62, 26, 26], [67, 62, 26, 26], [96, 62, 26, 26]],
  }],
  ["collage", "콜라주", "겹치고 기울여 무드보드처럼", {
    boxes: [[62, 10, 38, 40, 6], [30, 14, 36, 30, -8], [94, 16, 34, 28, -4], [40, 50, 34, 30, 5], [72, 52, 30, 34, -6], [100, 48, 32, 30, 8]],
  }],
  ["herring", "헤링본", "같은 크기로 엇갈려 색감 비교", {
    boxes: [[34, 12, 22, 32, -15], [64, 12, 22, 32, 15], [94, 12, 22, 32, -15], [50, 54, 22, 32, 15], [80, 54, 22, 32, -15], [110, 54, 22, 32, 15]],
  }],
];

export function TidyDemo() {
  const [now, setNow] = useState(5); // 처음엔 벤토 (새로 생긴 모양)
  const [, name, hint, look] = TIDY_LOOKS[now];
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  return (
    <div className="@container flex w-full flex-col gap-4">
      {/* 칸이 넉넉하면 8개 한 줄, 모자라면 4개씩 두 줄 (2026-12-25 사용자: "1줄이 깔끔할 때는 한 줄로") */}
      <div role="group" aria-label="정리 모양" className="mx-auto grid w-full max-w-lg grid-cols-4 gap-2 @3xl:flex @3xl:max-w-none @3xl:justify-center">
        {TIDY_LOOKS.map(([k, label], i) => (
          <button key={k} type="button" aria-pressed={i === now} onClick={() => setNow(i)} className={`${CHIP(i === now)} whitespace-nowrap px-1 max-sm:text-sm sm:px-4`}>
            {label}
          </button>
        ))}
      </div>
      <div
        className="landing-stage relative aspect-[8/5] w-full overflow-hidden rounded-2xl bg-white ring-1 ring-subtle"
        style={{ backgroundImage: "radial-gradient(#d4d4d4 1px, transparent 1px)", backgroundSize: "18px 18px" }}
      >
        {/* 큰 화면에서는 보드 바탕만 넓어지고, 사진 자리는 8:5 그대로 가운데 있어요 (.landing-stage) */}
        <div className="absolute inset-y-0 left-1/2 aspect-[8/5] h-full -translate-x-1/2">
        <svg viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full">
          {look.lines && <path d={look.lines} fill="none" stroke="#a3a3a3" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />}
        </svg>
        {look.dots?.map(([x, y]) => (
          <span key={`${x}`} aria-hidden className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-selected-strong" style={{ left: pct(x, 160), top: pct(y, 100) }} />
        ))}
        {look.labels?.map(([t, x, y]) => (
          <span key={t} aria-hidden className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[11px] font-semibold text-tertiary sm:text-sm" style={{ left: pct(x, 160), top: pct(y, 100) }}>
            {t}
          </span>
        ))}
        {TIDY_PH.map(([f, alt], i) => {
          const [x, y, w, h, r = 0] = look.boxes[i];
          return (
            <span
              key={f}
              className="absolute overflow-hidden rounded-md bg-muted shadow-md transition-[left,top,width,height,transform] duration-[900ms] ease-soft motion-reduce:transition-none"
              style={{ left: pct(x, 160), top: pct(y, 100), width: pct(w, 160), height: pct(h, 100), transform: `rotate(${r}deg)` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진 */}
              <img src={IMG(f)} alt={alt} loading="lazy" draggable={false} className="h-full w-full object-cover" />
            </span>
          );
        })}
        </div>
      </div>
      <p className="text-center text-body text-secondary" aria-live="polite">
        <b className="font-semibold text-primary">{name}</b> · {hint}
      </p>
    </div>
  );
}

// ───────────────────────── 02 꾸미기 ─────────────────────────
const EDIT_SRC = "20"; // 파우치 두 종 + 딥그린 컵
const EDIT_ASPECT = 3 / 2; // 원본 사진과 같은 비율이라 처음엔 사진 전체가 보여요
// 효과는 보드와 같은 아이콘 + 이름 말풍선 (D323)
const FX_DEMO: [string, string, keyof typeof FX_ICON][] = [["shadow", "바깥쪽 그림자", "drop"], ["blur", "레이어 흐림", "blur"], ["noise", "노이즈", "noise"]];
const NOISE = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.9' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

export function EditDemo() {
  const [tab, setTab] = useState<"adjust" | "crop" | "fx">("adjust");
  const [sat, setSat] = useState(0);
  const [exp, setExp] = useState(0);
  const [fx, setFx] = useState<Record<string, boolean>>({});
  const [ratio, setRatio] = useState(1.5);
  const [crop, setCrop] = useState<PickCrop | null>(null); // 보이는 범위 (원본은 그대로)
  const [draft, setDraft] = useState<PickCrop | null>(null); // 자르는 중
  const area = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; c: PickCrop; corner: boolean } | null>(null);
  const filter = `saturate(${1 + sat / 100}) brightness(${1 + exp / 200})${fx.blur ? " blur(2px)" : ""}`;
  const boxOf = (w: number): PickCrop => ({ x: 0, y: 0, w, h: Math.min(1, (w * ratio) / EDIT_ASPECT) });
  const fit = (c: PickCrop): PickCrop => {
    let w = Math.min(1, Math.max(0.25, c.w));
    let h = (w * ratio) / EDIT_ASPECT;
    if (h > 1) [h, w] = [1, EDIT_ASPECT / ratio];
    return { w, h, x: Math.min(1 - w, Math.max(0, c.x)), y: Math.min(1 - h, Math.max(0, c.y)) };
  };
  const startCrop = () => {
    const c = crop ?? boxOf(0.7);
    setDraft(fit({ ...c, x: crop ? c.x : (1 - c.w) / 2, y: crop ? c.y : (1 - c.h) / 2 }));
  };
  const pick = (t: typeof tab) => {
    setTab(t);
    if (t === "crop") startCrop();
    else setDraft(null);
  };
  // 자르는 중엔 원본 전체를 비율 그대로 칸 가운데에
  // ▶ 보정 슬라이더 → 자르기 상자 → 효과 켜고 끄기를 한 번 보여 줘요
  const playRef = useAutoPlay<HTMLDivElement>([
    [0, () => (setTab("adjust"), setSat(0), setExp(0), setCrop(null), setDraft(null), setFx({}))],
    [700, () => {}],
    ...ramp(0, 60, setSat),
    [500, () => {}],
    ...ramp(0, 35, setExp),
    [700, () => {}],
    ...ramp(60, 0, setSat, 10),
    ...ramp(35, 0, setExp, 10),
    [500, () => pick("crop")],
    ...Array.from({ length: 12 }, (_, i): [number, () => void] => [i ? 45 : 700, () => setDraft((d) => d && fit({ ...d, w: d.w - 0.015, x: d.x + 0.0245, y: d.y + 0.006 }))]),
    [900, () => setDraft((d) => (setCrop(d && d.w < 0.99 ? d : null), null))],
    [10, () => setTab("adjust")],
    [900, () => setTab("fx")],
    // 효과는 하나씩만 켜서 차례로 (2026-12-27 사용자: "하나하나 다 선택하지 않고 그림자에만 머물러 있어")
    ...FX_DEMO.map(([k], i): [number, () => void] => [i ? 1100 : 600, () => setFx({ [k]: true })]),
    // 마지막은 원래 사진으로: 제목의 "원본은 그대로"를 눈으로 보여 줘요 (2026-12-28)
    [1400, () => (setFx({}), setCrop(null), setTab("adjust"))],
  ]);
  const fullW = ratio >= EDIT_ASPECT ? 100 : (ratio / EDIT_ASPECT) * 100;
  const fullH = ratio >= EDIT_ASPECT ? (EDIT_ASPECT / ratio) * 100 : 100;
  return (
    // 사진 · 단추 · 막대를 흰 판 하나에 (2026-12-28 사용자: "가독성이 별로야")
    <div ref={playRef} data-panel className="flex w-full flex-col gap-4 rounded-3xl bg-surface p-4 ring-1 ring-subtle sm:gap-5 sm:p-8">
      <div
        ref={area}
        className={`relative w-full overflow-hidden rounded-2xl bg-muted ring-1 ring-subtle ${fx.shadow ? "shadow-[0_18px_40px_-12px_rgba(30,43,69,0.45)]" : ""}`}
        style={{ aspectRatio: `${EDIT_ASPECT}` }}
      >
        {draft ? (
          <span className="absolute" style={{ left: `${(100 - fullW) / 2}%`, top: `${(100 - fullH) / 2}%`, width: `${fullW}%`, height: `${fullH}%` }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진 */}
            <img src={IMG(EDIT_SRC)} alt="" draggable={false} className="h-full w-full select-none" style={{ filter }} />
            <span
              role="slider"
              tabIndex={0}
              aria-label="크롭 상자: 끌어서 옮기고, 오른쪽 아래 모서리로 크기를 바꿔요. 화살표로 옮기기"
              aria-valuenow={Math.round(draft.w * 100)}
              aria-valuemin={25}
              aria-valuemax={100}
              className="absolute cursor-move touch-none outline-none ring-2 ring-white focus-visible:ring-focus"
              style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%`, width: `${draft.w * 100}%`, height: `${draft.h * 100}%`, boxShadow: "0 0 0 9999px rgba(0,0,0,0.55)" }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { x: e.clientX, y: e.clientY, c: draft, corner: !!(e.target as HTMLElement).dataset.corner };
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                const r = e.currentTarget.parentElement?.getBoundingClientRect();
                if (!d || !r) return;
                const dx = (e.clientX - d.x) / r.width;
                const dy = (e.clientY - d.y) / r.height;
                setDraft(fit(d.corner ? { ...d.c, w: d.c.w + Math.max(dx, (dy * EDIT_ASPECT) / ratio) } : { ...d.c, x: d.c.x + dx, y: d.c.y + dy }));
              }}
              onPointerUp={() => (drag.current = null)}
              onKeyDown={(e) => {
                const k = e.shiftKey ? 0.1 : 0.02;
                const m = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[e.key];
                if (!m) return;
                e.preventDefault();
                setDraft(fit({ ...draft, x: draft.x + m[0], y: draft.y + m[1] }));
              }}
            >
              <span aria-hidden className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/50" />
              <span aria-hidden className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-white/50" />
              <span aria-hidden className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/50" />
              <span aria-hidden className="pointer-events-none absolute inset-x-0 top-2/3 h-px bg-white/50" />
              <span data-corner aria-hidden className="absolute -bottom-2 -right-2 h-4 w-4 cursor-nwse-resize rounded-sm bg-white shadow ring-1 ring-black/30 after:absolute after:-inset-3" />
            </span>
          </span>
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진 */}
            <img
              src={IMG(EDIT_SRC)}
              alt="모루 커피 원두 파우치 두 종과 딥그린 컵"
              loading="lazy"
              draggable={false}
              onLoad={(e) => setRatio(e.currentTarget.naturalWidth / Math.max(1, e.currentTarget.naturalHeight))}
              className={`absolute select-none ${crop ? "max-w-none" : "inset-0 h-full w-full object-cover"}`}
              style={{ filter, ...(crop ? cropStyle(crop, ratio, EDIT_ASPECT) : {}) }}
            />
            {fx.noise && <span aria-hidden className="absolute inset-0 mix-blend-overlay" style={{ backgroundImage: NOISE }} />}
          </>
        )}
      </div>
      <div role="group" aria-label="꾸미기" className="flex justify-center gap-2">
        {([["adjust", "보정"], ["crop", "자르기"], ["fx", "효과"]] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={tab === k} onClick={() => pick(k)} className={CHIP(tab === k)}>
            {label}
          </button>
        ))}
      </div>
      <div className="flex min-h-36 flex-col items-center justify-between gap-2 sm:min-h-24">
        {tab === "adjust" && (
          <div className="grid w-full gap-x-8 gap-y-1 sm:grid-cols-2">
            {([["채도", sat, setSat], ["노출", exp, setExp]] as const).map(([label, v, set]) => (
              <label key={label} className="flex items-center gap-3 text-sm text-secondary">
                <span className="shrink-0 font-medium">{label}</span>
                <input type="range" min={-100} max={100} value={v} onChange={(e) => set(Number(e.target.value))} onDoubleClick={() => set(0)} className="h-11 min-w-0 flex-1 accent-selected" />
                <span className="w-10 shrink-0 text-right tabular-nums text-tertiary">{v}</span>
              </label>
            ))}
          </div>
        )}
        {tab === "crop" && (
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => (setCrop(null), setDraft(fit({ ...boxOf(1), x: 0, y: 0 })))} className="min-h-11 rounded-lg px-4 text-sm text-secondary hover:bg-hover">
              원래 사진
            </button>
            <button type="button" onClick={() => (setCrop(draft && draft.w < 0.99 ? draft : null), setDraft(null), setTab("adjust"))} className="min-h-11 rounded-lg bg-action px-5 text-sm font-medium text-on-action hover:bg-action-hover">
              완료
            </button>
          </div>
        )}
        {tab === "fx" && (
          <div role="group" aria-label="효과" className="grid w-full max-w-xs grid-cols-3">
            {FX_DEMO.map(([k, label, icon]) => (
              <div key={k} className="flex min-w-0 flex-col items-center">
                <div className="w-16"><FxToggle name={label} on={!!fx[k]} icon={FX_ICON[icon]} onToggle={() => setFx({ ...fx, [k]: !fx[k] })} named /></div>
                <span aria-hidden className={`whitespace-nowrap text-sm ${fx[k] ? "font-semibold text-selected" : "text-secondary"}`}>{label}</span>
              </div>
            ))}
          </div>
        )}
        <p className="text-center text-sm text-tertiary">
          {tab === "crop" ? "상자를 끌고, 모서리로 크기를 바꿔요 · 원본은 그대로" : tab === "fx" ? "아이콘을 눌러 켜고 꺼요" : "끌어 보세요 · 두 번 누르면 0"}
        </p>
      </div>
    </div>
  );
}

// ───────────────────────── 05 배경 지우기 (D370, 2026-12-29) ─────────────────────────
/** 지운 사진은 scripts/cutout-samples.mjs로 리픽의 [배경 지우기]를 실제로 돌린 결과예요 */
const CUTS: [string, string, string][] = [
  ["원래 사진", "03", "크라프트 원두 봉투, 돌 선반 위"],
  ["물건만", "cut/03", "배경을 지운 원두 봉투"],
  ["그림자까지", "cut/03-shadow", "배경을 지우고 그림자를 남긴 원두 봉투"],
];
const CHECKER = "conic-gradient(var(--color-gray-200) 25%, var(--color-white) 0 50%, var(--color-gray-200) 0 75%, var(--color-white) 0)";

export function CutDemo() {
  const [now, setNow] = useState(1);
  const playRef = useAutoPlay<HTMLDivElement>([[0, () => setNow(0)], [1200, () => setNow(1)], [1800, () => setNow(2)], [1800, () => setNow(1)]]);
  return (
    <div ref={playRef} data-panel className="flex w-full flex-col gap-4 rounded-3xl bg-surface p-4 ring-1 ring-subtle sm:gap-5 sm:p-8">
      <div className="relative aspect-[3/2] w-full overflow-hidden rounded-2xl" style={{ background: CHECKER, backgroundSize: "20px 20px" }}>
        {CUTS.map(([name, f, alt], i) => (
          // eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진
          <img key={name} src={IMG(f)} alt={now === i ? alt : ""} loading="lazy" draggable={false} className={`absolute inset-0 size-full transition-opacity duration-500 motion-reduce:transition-none object-contain ${now === i ? "opacity-100" : "opacity-0"}`} />
        ))}
      </div>
      <div role="group" aria-label="배경" className="flex justify-center gap-2">
        {CUTS.map(([name], i) => (
          <button key={name} type="button" aria-pressed={now === i} onClick={() => setNow(i)} className={`${CHIP(now === i)} whitespace-nowrap max-sm:px-3`}>{name}</button>
        ))}
      </div>
    </div>
  );
}

// ───────────────────────── 03 시안 기록 ─────────────────────────
const STAGES: { tag: string; f: string; when: string; memo: string; changes?: string[]; ok?: boolean }[] = [
  { tag: "레퍼런스", f: "01", when: "15일 전", memo: "간판의 해 모양에서 출발" },
  { tag: "시안 A", f: "07", when: "7일 전", memo: "잘 읽히지만 조금 심심함" },
  { tag: "시안 B", f: "08", when: "7일 전", memo: "해 + 세리프 로고. 운영팀 픽", changes: ["A안 글자에 해 심볼 얹음", "세리프 글꼴로 바꿈"] },
  { tag: "수정본", f: "09", when: "어제", memo: "회의 반영: 해 폭 180 → 120", changes: ["해 폭 180 → 120", "글자 간격 유지"] },
  { tag: "최종본", f: "10", when: "오늘", memo: "딥그린 · 크림 · 오렌지 확정", changes: ["B안 수정본 그대로 확정"], ok: true },
];

export function StageDemo() {
  const [at, setAt] = useState(2);
  const s = STAGES[at];
  // ▶ 레퍼런스부터 최종본까지 한 칸씩 넘어가요
  const playRef = useAutoPlay<HTMLDivElement>(STAGES.map((_, i) => [i ? 1700 : 300, () => setAt(i)]));
  return (
    // 흐름 줄 · 그림 · 설명을 흰 판 하나에 (2026-12-28 사용자: "바닥에 뿌려져 있는데 정리되어 보이지 않아")
    <div ref={playRef} data-panel className="flex w-full flex-col gap-5 rounded-3xl bg-surface p-4 ring-1 ring-subtle sm:gap-6 sm:p-8">
      <ol aria-label="시안 흐름" className="relative flex justify-between">
        <span aria-hidden className="absolute left-5 right-5 top-5 h-0.5 bg-gray-200" />
        <span aria-hidden className="absolute left-5 top-5 h-0.5 bg-selected-strong transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `calc((100% - 2.5rem) * ${at / (STAGES.length - 1)})` }} />
        {STAGES.map((x, i) => (
          <li key={x.tag} className="relative flex min-w-10 shrink flex-col items-center gap-1.5">
            <button
              type="button"
              aria-current={i === at ? "step" : undefined}
              aria-label={`${x.tag} · ${x.when}`}
              onClick={() => setAt(i)}
              className={`grid h-10 w-10 place-items-center overflow-hidden rounded-full ring-2 outline-none transition-shadow duration-500 focus-visible:ring-4 motion-reduce:transition-none ${i === at ? "ring-selected" : i < at ? "ring-selected/40" : "ring-subtle"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진 */}
              <img src={IMG(x.f)} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
            <span className={`max-w-full text-center text-xs [overflow-wrap:anywhere] sm:text-sm ${i === at ? "font-semibold text-primary" : "text-tertiary"}`}>{x.tag}</span>
          </li>
        ))}
      </ol>
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-8">
        <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-muted ring-1 ring-subtle">
          {STAGES.map((x, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진
            <img key={x.f} src={IMG(x.f)} alt={i === at ? `${x.tag} — ${x.memo}` : ""} loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 motion-reduce:transition-none ${i === at ? "opacity-100" : "opacity-0"}`} />
          ))}
        </div>
        <div className="flex flex-col gap-4" aria-live="polite">
          <div key={at} className="soft-in flex flex-col gap-3 max-sm:min-h-44">
          <p className="flex items-center gap-2 text-sm text-tertiary">
            <span className="rounded-full bg-muted px-2.5 py-1 font-semibold text-secondary">{s.tag}</span>
            {s.when}
            {s.ok && <span className="rounded-badge bg-state-done-bg px-2.5 py-1 font-semibold text-state-done">운영팀 컨펌</span>}
          </p>
          <p className="text-balance text-lg font-semibold text-primary">{s.memo.replaceAll(" · ", "\u00a0· ")}</p>
          {s.changes && (
            <div className="flex flex-col gap-1.5">
              <p className="text-sm font-semibold text-tertiary">바뀐 점</p>
              <ul className="flex flex-col gap-1">
                {s.changes.map((c) => (
                  <li key={c} className="flex gap-2 text-body text-secondary">
                    <span aria-hidden className="text-link">→</span>
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          )}
          </div>
          {/* 이전 · 다음: 같은 모양 · 가운데 지금 위치 (2026-12-25 사용자 "이렇게 가는 게 괜찮은 거 맞아?") */}
          <div className="-ml-3 mt-auto flex flex-wrap items-center gap-3">
            <button type="button" disabled={at === 0} title={at === 0 ? "첫 시안이에요" : undefined} onClick={() => setAt(at - 1)} aria-label="이전 시안" className={`${BTN_TEXT} px-3 font-semibold text-primary active:bg-press`}>
              ‹ 이전
            </button>
            <span className="min-w-10 text-center text-sm tabular-nums text-tertiary" aria-hidden>
              {at + 1} / {STAGES.length}
            </span>
            <button type="button" disabled={at === STAGES.length - 1} title={at === STAGES.length - 1 ? "마지막 시안이에요" : undefined} onClick={() => setAt(at + 1)} aria-label="다음 시안" className={`${BTN_TEXT} px-3 font-semibold text-primary active:bg-press`}>
              다음 ›
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ───────────────────────── 04 디자인 시스템 ─────────────────────────
const SYS_COLORS: [string, string][] = [["#19382C", "딥그린"], ["#4D2C21", "밤색"], ["#E56926", "선셋"], ["#FAF1DD", "크림"]];
const SYS_RULES = ["해 폭은 900px 기준 120px", "로고 · 컵은 딥그린, 파우치는 밤색", "300 g 표기는 접착선에 걸리지 않게"];

/** 색이 나온 자리 (사용자 2026-12-27: "어디서 어느 색 때문에 추출했는지 궁금할 수도") — 사진마다 색 순서대로 동그라미 자리 [x%, y%], 없으면 null. 자리 그림은 scripts/build-color-spots.mjs */
const SPOTS: Record<string, ([number, number] | null)[]> = {
  "01": [[51, 75], [55, 51], [15, 41], [41, 22]],
  "06": [[72, 62], [28, 77], [78, 15], [22, 87]],
  "10": [[78, 80], null, [50, 31], [25, 51]],
  "03": [[74, 75], [21, 35], [62, 58], [13, 21]],
};
const SPOT_MS = 2200; // 잠깐 보여 주고 원래 사진으로
const SPOT_BEAT = 1600; // 저절로 볼 때 다음 색으로 넘어가는 박자

/** 디자인 시스템 체험의 사진 한 장: 색을 누르면 그 색 자리만 또렷하게 */
function SpotPhoto({ f, on, color, made }: { f: string; on: boolean; color: number; made: boolean }) {
  const at = SPOTS[f][color];
  const mask = { image: `url(/samples/moru/spots/${f}.webp)`, size: "400% 100%", position: `${(color * 100) / 3}% 0` };
  // 나머지는 흑백 대신 제 색 그대로 옅게 (사용자: "다 흑백이니까 너무 칙칙해") · 밝은 크림은 나머지를 조금 어둡게
  const rest = !on ? undefined : color === 3 ? { filter: "brightness(.68)" } : { opacity: 0.38 };
  return (
    <div className="relative isolate aspect-square overflow-hidden rounded-xl bg-white">
      {/* eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진 */}
      <img src={IMG(f)} alt="" loading="lazy" className="h-full w-full object-cover transition-[filter,opacity] duration-500 motion-reduce:transition-none" style={rest} />
      {made && (
        // eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진
        <img
          src={IMG(f)}
          alt=""
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 motion-reduce:transition-none ${on ? "opacity-100" : "opacity-0"}`}
          style={{ maskImage: mask.image, WebkitMaskImage: mask.image, maskSize: mask.size, WebkitMaskSize: mask.size, maskPosition: mask.position, WebkitMaskPosition: mask.position }}
        />
      )}
      {made && at && (
        <span
          aria-hidden
          className={`absolute h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-white shadow-[0_0_6px_rgb(0_0_0/0.35)] transition-[opacity,scale] duration-500 motion-reduce:transition-none ${on ? "opacity-100" : "scale-125 opacity-0"}`}
          style={{ left: `${at[0]}%`, top: `${at[1]}%` }}
        />
      )}
    </div>
  );
}

export function SystemDemo() {
  const [made, setMade] = useState(false);
  const [copied, setCopied] = useState<{ hex: string; ok: boolean } | null>(null);
  // "복사했어요"는 잠깐만 — 1.5초 뒤 색상 코드로 돌아와요 (사용자 2026-12-27)
  const backTimer = useRef(0);
  useEffect(() => () => clearTimeout(backTimer.current), []);
  const copyColor = async (hex: string) => {
    const ok = await (navigator.clipboard?.writeText(hex) ?? Promise.reject()).then(() => true, () => false);
    setCopied({ hex, ok });
    clearTimeout(backTimer.current);
    backTimer.current = window.setTimeout(() => setCopied(null), 1500);
  };
  const [spot, setSpot] = useState(-1); // 지금 자리를 보여 주는 색
  const [lastSpot, setLastSpot] = useState(2); // 옅어지며 사라지는 동안에도 같은 색 자리를 그려요
  const [tap, setTap] = useState(-1); // 저절로 볼 때 눌리는 모양
  const spotTimer = useRef(0);
  useEffect(() => () => clearTimeout(spotTimer.current), []);
  const showSpot = (i: number) => {
    setTap(-1);
    setSpot(i);
    setLastSpot(i);
    clearTimeout(spotTimer.current);
    spotTimer.current = window.setTimeout(() => setSpot(-1), SPOT_MS);
  };
  const show = (i: number) => (made ? { transitionDelay: `${i * 90}ms` } : undefined);
  const fade = `transition-[opacity,transform] duration-500 motion-reduce:transition-none ${made ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"}`;
  // ▶ [디자인 시스템 만들기]를 스스로 눌러 색 · 글꼴 · 규칙이 차례로 나와요
  const [press, setPress] = useState(false);
  const playRef = useAutoPlay<HTMLDivElement>([
    [0, () => setMade(false)],
    [800, () => setPress(true)],
    [250, () => (setPress(false), setMade(true))],
    // 딥그린 → 밤색 → 선셋 → 크림을 하나씩 눌러 보듯이 (사용자 2026-12-27). 직접 누르면 멈추고 누른 색을 보여 줘요
    ...SYS_COLORS.flatMap((_, i): [number, () => void][] => [
      [i ? SPOT_BEAT - 180 : 1100, () => setTap(i)],
      [180, () => (setTap(-1), showSpot(i))],
    ]),
  ]);
  return (
    <div ref={playRef} className="grid w-full gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:items-stretch">
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          {["01", "06", "10", "03"].map((f) => (
            <SpotPhoto key={f} f={f} on={spot >= 0} color={lastSpot} made={made} />
          ))}
        </div>
        <button type="button" onClick={() => (setMade(!made), setSpot(-1))} aria-pressed={made} className={`min-h-11 rounded-lg text-sm font-medium transition duration-150 ${press ? "scale-95" : ""} ${made ? "bg-surface text-primary ring-inset hover:ring-1 hover:ring-hover active:bg-press" : "bg-action text-on-action hover:bg-action-hover"}`}>
          {made ? "다시 보기" : "디자인 시스템 만들기"}
        </button>
      </div>
      <div className="flex flex-col gap-4 rounded-2xl bg-white p-5 ring-1 ring-subtle" aria-live="polite">
        {!made && <p className="m-auto text-center text-sm text-tertiary">모은 자료에서 색 · 글꼴 · 규칙을 한 장으로</p>}
        <p className={`${fade} font-serif text-2xl text-primary ${made ? "" : "hidden"}`} style={show(0)}>
          MORU
        </p>
        <div className={`${fade} grid grid-cols-4 gap-2 ${made ? "" : "hidden"}`} style={show(1)}>
          {SYS_COLORS.map(([hex, name], i) => (
            <div key={hex} className="flex min-w-0 flex-col">
              <button type="button" onClick={() => showSpot(i)} aria-label={`${name} 색 출처 보기`} className="flex flex-col gap-1 rounded-lg text-left outline-none active:[&>span:first-child]:scale-90 focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2">
                <span className={`h-12 rounded-lg transition-transform duration-150 motion-reduce:transition-none ${tap === i ? "scale-90" : ""} ${spot === i ? "ring-1 ring-control ring-offset-2" : "ring-1 ring-inset ring-black/10"}`} style={{ background: hex }} />
                <span className="text-xs font-semibold text-primary">{name}</span>
              </button>
              <button type="button" onClick={() => void copyColor(hex)} aria-label={`${name} ${hex} 복사`} title="색상 코드 복사" className="flex min-h-6 items-center self-start whitespace-nowrap rounded text-xs tabular-nums text-tertiary outline-none hover:text-link focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:min-h-11 pointer-coarse:w-full">
                {copied?.hex !== hex ? hex : copied.ok ? "복사했어요" : "복사 안 됨"}
              </button>
            </div>
          ))}
        </div>
        <p className={`${fade} -mt-2 text-xs ${spot < 0 ? "text-tertiary" : "text-primary"} ${made ? "" : "hidden"}`} style={show(1)}>
          {spot < 0 ? "색상 누르면 출처 보기 · 코드 누르면 복사" : `${SYS_COLORS[spot][1]} · 사진 ${Object.values(SPOTS).filter((p) => p[spot]).length}장에 있어요`}
        </p>
        <dl className={`${fade} grid gap-2 border-t border-subtle pt-3 text-sm ${made ? "" : "hidden"}`} style={show(2)}>
          <div className="flex gap-3">
            <dt className="w-10 shrink-0 text-tertiary">글꼴</dt>
            <dd className="text-primary">제목 Playfair · 본문 Noto Sans KR</dd>
          </div>
          <div className="flex gap-3">
            <dt className="w-10 shrink-0 text-tertiary">규칙</dt>
            <dd className="flex flex-col gap-0.5 text-primary">
              {SYS_RULES.map((r) => (
                <span key={r}>{r}</span>
              ))}
            </dd>
          </div>
          <div className="flex gap-3">
            <dt className="w-10 shrink-0 text-tertiary">말투</dt>
            <dd className="text-primary">따뜻하고 조용하게, 동네 단골에게 말하듯</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

// ───────────────────────── 05 분위기 바꾸기 ─────────────────────────
// 색을 누르면 사진 속 브랜드 색이 칠해진 곳만 바뀌어요. 사진은 scripts/mood-samples.mjs로 미리 만들어 둬요
const MOODS: { key: string; name: string; hex: string; said: string }[] = [
  { key: "", name: "딥그린", hex: "#19382C", said: "원래 사진이에요" },
  { key: "chestnut", name: "밤색", hex: "#4D2C21", said: "차분하고 묵직하게" },
  { key: "sunset", name: "선셋", hex: "#E56926", said: "밝고 활기차게" },
  { key: "cream", name: "크림", hex: "#FAF1DD", said: "포근하고 가볍게" },
];
const MOOD_PH: [string, string, string][] = [
  ["06", "모루 커피 매장 안", "col-span-2 row-span-2"],
  ["01", "모루 커피 매장 앞", ""],
  ["03", "모루 커피 원두 봉투", ""],
];
const MOOD_MS = 1700; // 저절로 볼 때 한 분위기를 보여 주는 시간

export function MoodDemo() {
  const [now, setNow] = useState(0);
  // ▶ 밤색 → 선셋 → 크림 → 원래대로. 직접 누르면 멈춰요
  const playRef = useAutoPlay<HTMLDivElement>([
    [0, () => setNow(0)],
    [1000, () => setNow(1)],
    [MOOD_MS, () => setNow(2)],
    [MOOD_MS, () => setNow(3)],
    [MOOD_MS, () => setNow(0)],
  ]);
  return (
    <div ref={playRef} className="flex w-full flex-col gap-4">
      <div className="grid grid-cols-3 gap-2">
        {MOOD_PH.map(([f, alt, big]) => (
          <div key={f} className={`relative aspect-square overflow-hidden rounded-xl bg-muted ${big}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- 예시 사진 */}
            <img src={IMG(f)} alt={alt} loading="lazy" className="absolute inset-0 size-full object-cover" />
            {MOODS.slice(1).map((m, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- 미리 칠해 둔 예시 사진
              <img key={m.key} src={IMG(`mood/${f}-${m.key}`)} alt="" loading="lazy" className={`absolute inset-0 size-full object-cover transition-opacity duration-700 motion-reduce:transition-none ${now === i + 1 ? "opacity-100" : "opacity-0"}`} />
            ))}
          </div>
        ))}
      </div>
      <div role="group" aria-label="분위기 색" className="grid grid-cols-4 gap-2">
        {MOODS.map((m, i) => (
          <button key={m.name} type="button" aria-pressed={now === i} onMouseDown={(e) => e.preventDefault()} onClick={() => setNow(i)} className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm outline-none ring-inset transition-colors focus-visible:ring-1 focus-visible:ring-focus max-sm:flex-col max-sm:gap-1 max-sm:py-2 ${now === i ? "bg-selected font-semibold text-selected" : "text-secondary ring-1 ring-default hover:text-selected hover:ring-hover"}`}>
            <span aria-hidden className="size-6 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: m.hex }} />
            {m.name}
          </button>
        ))}
      </div>
      <p className="text-center text-sm text-secondary">
        {MOODS[now].name} · {MOODS[now].said}
      </p>
    </div>
  );
}

// ───────────────────────── 06 일정 ─────────────────────────
const TASKS: { name: string; color: string; plan: [number, number]; photos: string[]; todo: string }[] = [
  { name: "매장 조사", color: "#a3d67c", plan: [-15, -12], photos: ["01", "06", "05"], todo: "매장 사진 · 소재 정리해서 공유" },
  { name: "로고", color: "#4ccea6", plan: [-11, -1], photos: ["07", "08", "10"], todo: "해 폭 120으로 줄인 수정본 공유" },
  { name: "라벨 · 파우치", color: "#e3d35f", plan: [-3, 1], photos: ["20", "21", "22"], todo: "실물 봉투 접착선 · 300 g 표기 확인" },
  { name: "메뉴판", color: "#c597ed", plan: [-2, 3], photos: ["02", "15"], todo: "운영팀 메뉴판 검토 의견 받기" },
  { name: "홍보물", color: "#fba86b", plan: [-2, 5], photos: ["16", "18"], todo: "쿠폰 · 재오픈 포스터 시안 보내기" },
  { name: "인쇄 교정", color: "#8b9aef", plan: [7, 12], photos: [], todo: "출력 색상 · 재단 여백 확인" },
];
const D0 = -15;
const D1 = 12;
// 날짜 줄 (2026-12-25 사용자: "날짜 표시를 이렇게") · 예시라 오늘 = 12월 18일로 고정, 5일마다 숫자
const TODAY = 18;
const TICKS = [-15, -10, -5, 0, 5, 10];

/**
 * 막대가 왼쪽부터 그려져요 (사용자 2026-12-26: "일정 생성바에 움직임을, 그려지는 것처럼")
 * - 표가 화면에 들어올 때 위에서부터 차례로, 나갔다 오면 다시. 처음 값은 다 그려진 모습이라 움직임 줄이기 설정 · 스크립트가 없을 때도 보여요
 */
const BEAT = 480; // 다음 작업으로 넘어가는 박자. 막대 하나는 이보다 오래 그려져서 서로 겹치며 이어져요 (2026-12-27 사용자: "파바밧보다 샤라락")
const DRAW = "cubic-bezier(0.3, 0.1, 0.2, 1)"; // --ease-soft 와 같게
const drawMs = ([a, b]: [number, number]) => 900 + (b - a) * 20; // 긴 일정일수록 조금 더 오래
/** 마우스를 올린 일정의 막대만 한 번 다시 그려요 (사용자 2026-12-26: "선택하면이 아니라 호버하면으로"). 올림이 없는 손가락 · 키보드는 누를 때 */
const redraw = (row: HTMLElement, plan: [number, number]) => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const bar = row.querySelector("[data-plan-bar]");
  if (!bar || bar.getAnimations().length) return; // 그리는 중이면 처음부터 다시 하지 않아요 (깜빡임)
  bar.animate([{ clipPath: "inset(0 100% 0 0 round 999px)" }, { clipPath: "inset(0 0% 0 0 round 999px)" }], { duration: drawMs(plan), easing: DRAW });
};

export function ScheduleDemo() {
  const [at, setAt] = useState(2); // 짚은 줄
  const [seen, setSeen] = useState(2); // 오른쪽에 보이는 작업: 저절로 볼 때는 오늘 작업에 그대로 있고, 누르면 바뀌어요
  const x = (d: number) => `${((d - D0) / (D1 - D0 + 1)) * 100}%`;
  const t = TASKS[seen];
  // ▶ 막대를 그리면서 그 작업을 함께 짚어요 (사용자 2026-12-26: "자동으로 짚어 주는 거 좋은데"). 그리기와 짚기를 합쳐 5초 안에 끝나요 (WCAG 2.2.2). 마지막엔 오늘 작업으로
  const chartRef = useAutoPlay<HTMLDivElement>([...TASKS.map((_, i): [number, () => void] => [i ? BEAT : 150, () => (i || setSeen(2), setAt(i))]), [900, () => setAt(2)]]);
  const [, drawn] = useDrawn(chartRef, 0.45);
  return (
    <div className="grid w-full gap-5 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div ref={chartRef} className="flex flex-col gap-1 rounded-2xl bg-white p-4 ring-1 ring-subtle">
        <div className="flex h-9 items-center" aria-hidden>
          <span className="w-[5.5rem] shrink-0 px-2 text-sm font-semibold text-primary">12월</span>
          <span className="relative h-full flex-1 text-xs tabular-nums text-tertiary">
            {TICKS.map((d) => (
              <span
                key={d}
                className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-md px-1.5 py-1 ${d === 0 ? "bg-selected font-semibold text-selected" : ""}`}
                style={{ left: x(d + 0.5) }}
              >
                {TODAY + d}
              </span>
            ))}
          </span>
        </div>
        <div className="relative flex flex-col gap-1">
          {/* 세로줄: 날짜마다 아주 옅게, 오늘만 얇은 남색 (사용자: "검정선 말고 옅게 · 얇게") */}
          <span aria-hidden className="absolute bottom-0 top-0 ml-[5.5rem] w-[calc(100%-5.5rem)]">
            {TICKS.map((d) => (
              <span key={d} className={`absolute bottom-0 top-0 w-px ${d === 0 ? "bg-blue-400" : "bg-muted"}`} style={{ left: x(d + 0.5) }} />
            ))}
          </span>
          {/* 고른 줄 표시: 칸마다 켜고 끄지 않고 하나가 미끄러져요. 한 줄 = 44px + 사이 4px */}
          <span aria-hidden className="absolute inset-x-0 top-0 h-11 rounded-lg bg-info transition-transform duration-700 motion-reduce:transition-none" style={{ transform: `translateY(${at * 3}rem)` }} />
          {TASKS.map((k, i) => (
            <button
              key={k.name}
              type="button"
              aria-pressed={i === at}
              onClick={(e) => {
                setAt(i);
                setSeen(i);
                if ((e.nativeEvent as PointerEvent).pointerType !== "mouse") redraw(e.currentTarget, k.plan);
              }}
              onPointerEnter={(e) => e.pointerType === "mouse" && redraw(e.currentTarget, k.plan)}
              className={`relative flex h-11 items-center rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-focus ${i === at ? "" : "hover:bg-hover/60"}`} /* 고른 줄이 계속 옮겨 다녀서 보통 선택색보다 연하게, 대신 이름을 파랑으로 (사용자 2026-12-26) */
            >
              <span className={`w-[5.5rem] shrink-0 truncate px-2 text-sm transition-colors duration-500 ${i === at ? "font-semibold text-selected" : "text-secondary"}`}>{k.name}</span>
              <span className="relative h-5 flex-1">
                {/* clip이라 그리는 동안에도 끝이 둥글어요 */}
                <span
                  data-plan-bar
                  className="absolute inset-y-0 rounded-full"
                  style={{
                    left: x(k.plan[0]),
                    width: `calc(${x(k.plan[1] + 1)} - ${x(k.plan[0])})`,
                    background: softBar(k.color),
                    clipPath: `inset(0 ${drawn ? "0%" : "100%"} 0 0 round 999px)`,
                    transition: drawn ? `clip-path ${drawMs(k.plan)}ms ${DRAW} ${150 + i * BEAT}ms` : "none",
                  }}
                />
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3" aria-live="polite">
        <p key={t.name} className="soft-in text-lg font-semibold text-primary">{t.name}</p>
        <p key={t.todo} className="soft-in text-body text-secondary">
          <span className="mr-1.5 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-secondary">할 일</span>
          {t.todo}
        </p>
        {t.photos.length ? (
          <div className="grid grid-cols-3 gap-2">
            {t.photos.map((f, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진
              <img key={f} src={IMG(f)} alt="" loading="lazy" style={{ "--i": i + 1 } as React.CSSProperties} className="soft-in aspect-square w-full rounded-lg object-cover" />
            ))}
          </div>
        ) : (
          <p className="text-sm text-tertiary">아직 담은 자료가 없어요</p>
        )}
        <p className="text-sm text-tertiary">일정을 누르면 그때 담은 자료가 바로 보여요</p>
      </div>
    </div>
  );
}

// ───────────────────────── 전과 후 ─────────────────────────
/** "후": 흩어졌던 것이 프로젝트 하나에 모인 모습. 전보다 돋보이게 강조 바탕 + 흰 카드 + 큰 사진 (사용자 2026-12-26: "돋보인다는 느낌이 있어야") */
export function AfterCard() {
  const [ref, on] = useDrawn<HTMLDivElement>();
  let n = 0;
  const tile = (f: string, cls = "aspect-square") => {
    const i = n++;
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진
      <img
        key={f}
        src={IMG(f)}
        alt=""
        loading="lazy"
        className={`w-full rounded-lg object-cover ${cls}`}
        style={{
          opacity: on ? 1 : 0,
          transform: on ? "none" : "translateY(16px) scale(0.96)",
          transition: on ? `opacity 320ms ease-out ${200 + i * 110}ms, transform 420ms ${DRAW} ${200 + i * 110}ms` : "none",
        }}
      />
    );
  };
  const head = (icon: IconName, name: string, count: number) => (
    <p className="flex items-center gap-1.5 text-sm font-semibold text-primary">
      <Icon name={icon} /> {name} <span className="font-normal text-tertiary">{count}</span>
    </p>
  );
  return (
    <div ref={ref} role="img" aria-label="모루 커피 리뉴얼 프로젝트. 최종본 3개, 시안 13개, 레퍼런스 6개, 문서 5개가 나뉘어 있어요" className="rounded-2xl bg-surface p-4 shadow-lg sm:p-5">
      <p className="flex items-center gap-2 text-title text-primary">
        <span className="h-3.5 w-3.5 rounded-[4px] bg-blue-400" /> 모루 커피 리뉴얼
        <span className="ml-auto text-sm font-normal text-tertiary">자료 27개</span>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          {head("final", "최종본", 3)}
          {tile("10", "min-h-0 flex-1")}
        </div>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            {head("draft", "시안", 13)}
            <div className="grid grid-cols-2 gap-2">{["08", "21"].map((f) => tile(f))}</div>
          </div>
          <div className="flex flex-col gap-2">
            {head("ref", "레퍼런스", 6)}
            <div className="grid grid-cols-2 gap-2">{["01", "04"].map((f) => tile(f))}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export { TRY };
