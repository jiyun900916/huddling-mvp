"use client";
/**
 * 대문 전과 후의 "후" 카드: 흩어졌던 것이 프로젝트 하나에 모인 모습 (사용자 2026-12-26: "돋보인다는 느낌이 있어야")
 * 가만히 두면 최종본 → 시안 → 레퍼런스 → 문서가 차례로 펼쳐지고, 누르면 그 종류를 바로 봐요 (D406, 2027-01-02 사용자)
 * 누른 칸이 그 자리에서 커지고 사진이 제자리로 날아가요. 돌아올 때는 원래 칸으로 줄어들어요 (D408, 2027-01-02 사용자: "영역이 확대되면서")
 * 하나씩 착착 나온 뒤 잠시 있다가 처음 화면으로 돌아와요. 누르면 저절로 넘어가기는 멈춰요
 * 개수 · 사진 · 문서 이름은 모루 커피 예시(sampleProjects.ts)에 실제로 든 것과 같아요
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import DocMark from "./DocMark";
import Icon, { type IconName } from "./Icon";
import { useDrawn } from "./LandingDemos";
import { BTN_TEXT_SM } from "./ui";

type Kind = "final" | "draft" | "ref" | "doc";
const NAME: Record<Kind, string> = { final: "최종본", draft: "시안", ref: "레퍼런스", doc: "문서" };
const PHOTOS: Record<Exclude<Kind, "doc">, { cols: number; list: [f: string, alt: string][] }> = {
  final: { cols: 3, list: [["10", "확정한 로고"], ["11", "해 심볼"], ["12", "브랜드 4색"]] },
  draft: {
    cols: 5,
    list: [["07", "로고 A안"], ["08", "로고 B안"], ["09", "로고 수정본"], ["13", "블렌드 라벨"], ["14", "디카페인 라벨"], ["21", "블렌드 파우치"], ["22", "디카페인 파우치"], ["20", "파우치와 컵"], ["15", "메뉴판"], ["16", "쿠폰 앞면"], ["17", "쿠폰 뒷면"], ["18", "재오픈 포스터"], ["19", "영업시간 안내"]],
  },
  ref: { cols: 3, list: [["01", "매장 외관"], ["06", "매장 내부"], ["02", "커피 추출"], ["03", "지금 원두 파우치"], ["04", "종이컵"], ["05", "소재와 색 조합"]] },
};
const WIDE = new Set(["13", "14", "16", "17"]); // 가로로 긴 시안은 글자가 안 잘리게 통째로
const DOCS: [name: string, memo: string, kind: string][] = [
  ["MORU_작업의뢰서.docx", "처음 받은 의뢰서", "워드"],
  ["MORU_일정과견적.xlsx", "일정이랑 견적", "엑셀"],
  ["MORU_디자인제안.pptx", "제안서 5장", "PPT"],
  ["MORU_시안회의록.hwpx", "B안 채택, 해 폭 줄이기", "한글"],
  ["MORU_수정본검수표.pdf", "라벨 실물 확인 남음", "PDF"],
];
const countOf = (k: Kind) => (k === "doc" ? DOCS.length : PHOTOS[k].list.length);
const ORDER = ["final", "draft", "ref", "doc"] as const;
const ALL = ORDER.reduce((n, k) => n + countOf(k), 0);
const STEP = 90; // 하나씩 나오는 사이
const STAY = 4200; // 눌러서 봤을 때: 다 나온 뒤 보여 주는 시간 (폰). 마우스를 올려 둔 동안에는 닫히지 않아요
const STAY_DOC = 6500; // 문서는 이름과 설명을 읽어야 해서 더 길게
const STAY_LEFT = 1200; // 마우스가 카드에서 나간 뒤
const STAY_AUTO = 1900; // 저절로 넘어갈 때
const REST = 500; // 줄어들고 나서 커서가 다음 칸으로 가기까지
const GO = 620; // 커서가 칸까지 가는 시간
const PRESS = 280; // 꾹 누르는 시간
const AIM = GO + PRESS + 60; // 커서가 나와서 칸이 커지기까지
const spanOf = (k: Kind, auto: boolean) => countOf(k) * STEP + (auto ? STAY_AUTO : k === "doc" ? STAY_DOC : STAY);
const DRAW = "cubic-bezier(0.22, 1, 0.36, 1)";
const LOGO_BG = "#1A382B"; // 확정한 로고 사진의 바탕색: 넓은 칸에서도 사진이 이어져 보여요
const GROW = 620; // 칸이 커지는 시간
const SHRINK = 460; // 원래 칸으로 줄어드는 시간
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const IMG = (f: string) => `/samples/moru/${f}.webp`;

type Move = { el: HTMLElement; from: Keyframe; to: Keyframe; delay: number };
/** 펼친 화면의 조각마다 처음 화면의 어디서 왔는지: 같은 사진은 그 사진 자리에서, 없던 것은 누른 칸 안에서 */
function movesOf(panel: HTMLElement, part: HTMLElement): Move[] {
  const box = part.getBoundingClientRect();
  const mid = (r: DOMRect) => [r.left + r.width / 2, r.top + r.height / 2];
  const pick = (k: string) => [...panel.querySelectorAll<HTMLElement>(`[data-${k}]`)];
  const out: Move[] = [];
  for (const el of pick("grow")) {
    const r = el.getBoundingClientRect();
    const gap = [box.top - r.top, r.right - box.right, r.bottom - box.bottom, box.left - r.left].map((v) => `${Math.max(0, v - 6)}px`).join(" ");
    out.push({ el, from: { clipPath: `inset(${gap} round 12px)`, backgroundColor: "var(--background-color-selected)" }, to: { clipPath: "inset(0px round 12px)", backgroundColor: "var(--background-color-muted)" }, delay: 0 });
  }
  pick("fly").forEach((el, i) => {
    const r = el.getBoundingClientRect();
    const src = part.querySelector<HTMLElement>(`[data-from="${el.dataset.fly}"]`)?.getBoundingClientRect();
    const [x, y] = mid(r);
    if (src) {
      // 자르는 모양이 달라도 사진이 찌그러지지 않게: 같은 비율로 줄이고 남는 곳은 가려요
      const s = Math.max(src.width / r.width, src.height / r.height);
      const [a, b] = mid(src);
      out.push({
        el,
        from: { transform: `translate(${a - x}px, ${b - y}px) scale(${s})`, clipPath: `inset(${Math.max(0, (r.height - src.height / s) / 2)}px ${Math.max(0, (r.width - src.width / s) / 2)}px round ${8 / s}px)` },
        to: { transform: "none", clipPath: "inset(0px round 8px)" },
        delay: 0,
      });
      // 칸 모양이 달라지면(세로 배치) 안의 사진도 처음 크기에서 시작해요
      const img = el.querySelector("img");
      const size = img?.getBoundingClientRect();
      const k = size ? Math.max(src.width, src.height) / (Math.max(size.width, size.height) * s) : 1;
      if (img && Math.abs(k - 1) > 0.03) out.push({ el: img, from: { transform: `scale(${k})` }, to: { transform: "none" }, delay: 0 });
    } else {
      const [a, b] = mid(box);
      out.push({ el, from: { transform: `translate(${(a - x) * 0.6}px, ${(b - y) * 0.6}px) scale(0.3)`, opacity: 0 }, to: { transform: "none", opacity: 1 }, delay: 120 + i * 45 });
    }
  });
  pick("fade").forEach((el, i) => out.push({ el, from: { opacity: 0 }, to: { opacity: 1 }, delay: 180 + i * 40 }));
  return out;
}

function Head({ kind }: { kind: Kind }) {
  return (
    <span className="flex w-fit flex-wrap items-center gap-x-1.5 text-sm font-semibold text-primary">
      <Icon name={kind as IconName} /> <span data-from="head">{NAME[kind]} <span className="font-normal text-tertiary">{countOf(kind)}</span></span>
      <Icon name="next" className="text-tertiary transition-transform group-hover/kind:translate-x-0.5 motion-reduce:transition-none" />
    </span>
  );
}

export default function AfterCard() {
  const [now, setNow] = useState<{ kind: Kind; auto: boolean; by?: "mouse" | "keys" } | null>(null); // by = 마우스 · 키보드로 펼침 (폰은 비워 둬요)
  const [over, setOver] = useState(false); // 마우스가 카드 위에서 움직였어요 → 그때부터는 보는 사람이 조종해요
  const [tapped, setTapped] = useState(false); // 누르거나 키를 침 → 저절로 넘어가기는 그만
  const [seen, setSeen] = useState(false); // 카드가 화면에 보여요
  const [turn, setTurn] = useState(0); // 저절로 펼칠 차례
  const overNow = useRef(false); // 들어오자마자 눌러도 알 수 있게 바로 적어 둬요
  const mouseAt = useRef<[number, number] | null>(null);
  const hover = (v: boolean) => {
    if (overNow.current === v) return;
    overNow.current = v;
    setOver(v);
    if (v) mine("mouse");
  };
  /** 저절로 열린 화면도 마우스를 올리거나 누르면 내가 연 것처럼: 보는 중에 닫지 않아요 (2027-01-02 사용자: "세 가지 고쳐 줘") */
  const mine = (by: "mouse" | "keys") => {
    setAim(null);
    setNow((cur) => (cur?.auto ? { ...cur, auto: false, by } : cur));
  };
  const held = !!now && (now.by === "keys" || (now.by === "mouse" && over));
  const byOf = (e: { detail: number }) => (e.detail === 0 ? "keys" : overNow.current ? "mouse" : undefined);
  const open = now?.kind ?? null;
  const [aim, setAim] = useState<Kind | null>(null); // 커서가 누르러 가는 칸
  const ref = useRef<HTMLDivElement>(null);
  const [, on] = useDrawn<HTMLDivElement>(ref);
  // ▶ 화면에 들어오면 차례로 펼쳐요. 나갔다 오면 처음부터 다시 (닫기는 아래 타이머가)
  useEffect(() => {
    const el = ref.current;
    if (!el || calm()) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) {
          setSeen(false);
          setTapped(false);
          setTurn(0);
          setAim(null);
        } else if (e.intersectionRatio >= 0.45) setSeen(true);
      },
      { threshold: [0, 0.45] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // 커서가 칸을 누르고 나서 커져요 (D408, 2027-01-02 사용자: "클릭했기 때문에 넘어간다 하는 그런게 없이 보이는게")
  const idle = seen && !over && !tapped && !now && turn < ORDER.length;
  useEffect(() => {
    if (!idle) return;
    const wait = turn ? REST : 1200;
    const a = setTimeout(() => setAim(ORDER[turn]), wait);
    const b = setTimeout(() => {
      setTurn(turn + 1);
      setNow({ kind: ORDER[turn], auto: true });
    }, wait + AIM);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [idle, turn]);
  const [closing, setClosing] = useState(false); // 원래 칸으로 줄어드는 중
  const backRef = useRef<HTMLButtonElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const swap = useRef(false); // 펼친 채로 종류만 바꿈
  const byHand = useRef(false); // 직접 눌러 펼침 → 초점을 옮겨요
  const goBack = useRef(false); // 닫히면 누른 칸으로 초점을 돌려줘요
  const ending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const from = useRef<HTMLButtonElement | null>(null);

  const partOf = (k: Kind) => baseRef.current?.querySelector<HTMLElement>(`[data-part="${k}"]`);
  const show = (next: NonNullable<typeof now>) => {
    clearTimeout(ending.current);
    if (closing) panelRef.current?.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    swap.current = !!now && !closing;
    byHand.current = true;
    setClosing(false);
    setAim(null);
    setNow(next);
  };
  const close = () => {
    if (!now || closing) return;
    const end = () => {
      goBack.current = !!ref.current?.contains(document.activeElement); // 초점이 사라지지 않게 누른 자리로
      setNow(null);
      setClosing(false);
    };
    const panel = panelRef.current;
    const part = partOf(now.kind);
    if (!panel || !part || calm()) return end();
    panel.getAnimations({ subtree: true }).forEach((a) => a.finish());
    for (const m of movesOf(panel, part)) m.el.animate([m.to, m.from], { duration: m.from.transform && m.from.opacity === 0 ? SHRINK * 0.7 : SHRINK, easing: "cubic-bezier(0.5, 0, 0.2, 1)", fill: "forwards" });
    setClosing(true);
    ending.current = setTimeout(end, SHRINK);
  };
  useEffect(() => () => clearTimeout(ending.current), []);
  // 누른 칸에서 커지며 나와요
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const part = open && partOf(open);
    const only = swap.current; // 종류만 바꿀 때는 바탕과 이름은 그대로 두고 사진만 나와요
    swap.current = false;
    if (!panel || !part || calm()) return;
    for (const m of movesOf(panel, part)) if (!only || m.el.closest("ul")) m.el.animate([m.from, m.to], { duration: GROW, delay: m.delay, easing: DRAW, fill: "backwards" });
  }, [open]);
  // 커서가 칸으로 가서 꾹 눌러요. 도중에 멈춰도 커서가 남지 않게 스스로 사라져요
  const handRef = useRef<HTMLSpanElement>(null);
  const spot = useRef("translate(60%, 90%)");
  useLayoutEffect(() => {
    const hand = handRef.current;
    const part = aim && partOf(aim);
    if (!hand || !part) return;
    const base = baseRef.current!.getBoundingClientRect();
    const r = part.querySelector('[data-from="head"]')!.getBoundingClientRect(); // 무엇을 눌렀는지 보이게 이름을 눌러요
    const x = r.right - base.left + 12;
    const y = r.top - base.top + r.height * 0.6;
    const to = `translate(${x}px, ${y}px)`;
    const first = spot.current.includes("%");
    hand.animate([{ transform: first ? `translate(${x + 60}px, ${y + 50}px)` : spot.current, opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: to, opacity: 1 }], { duration: GO, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" });
    spot.current = to;
    const tap = { duration: PRESS, delay: GO, easing: "ease-in-out" };
    hand.firstElementChild!.animate([{ transform: "none" }, { transform: "scale(0.8)" }, { transform: "none" }], tap);
    part.animate([{ transform: "none" }, { transform: "scale(0.96)" }, { transform: "none" }], tap);
    const t = setTimeout(() => setAim(null), AIM + 120);
    return () => clearTimeout(t);
  }, [aim]);
  const closeNow = useRef(close);
  useEffect(() => {
    closeNow.current = close;
  });
  useEffect(() => {
    if (now && byHand.current && !panelRef.current?.contains(document.activeElement)) backRef.current?.focus({ preventScroll: true }); // 저절로 넘어갈 땐 초점을 건드리지 않아요
    byHand.current = false;
    if (now || !goBack.current) return;
    goBack.current = false;
    from.current?.focus({ preventScroll: true }); // 처음 화면이 다시 눌릴 수 있게 된 뒤에 (먼저 하면 초점이 사라져요)
  }, [now]);
  // 다 펼쳐지고 잠시 뒤 저절로 돌아와요. 눌러서 보는 중(마우스를 올려 둠 · 키보드)에는 닫지 않아요. 움직임 줄이기를 켠 사람은 직접 돌아가요
  useEffect(() => {
    if (!now || held || calm()) return;
    const t = setTimeout(() => closeNow.current(), now.by ? STAY_LEFT : spanOf(now.kind, now.auto));
    return () => clearTimeout(t);
  }, [now, held]);

  let n = 0;
  const tile = (f: string, cls = "aspect-square") => {
    const i = n++;
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진
      <img
        key={f}
        data-from={f}
        src={IMG(f)}
        alt=""
        loading="lazy"
        draggable={false}
        className={`w-full rounded-lg object-cover ${cls}`}
        style={{
          opacity: on ? 1 : 0,
          transform: on ? "none" : "translateY(16px) scale(0.96)",
          transition: on ? `opacity 320ms ease-out ${200 + i * 110}ms, transform 420ms ${DRAW} ${200 + i * 110}ms` : "none",
        }}
      />
    );
  };
  /** 종류 한 칸: 제목과 사진 어디를 눌러도 펼쳐져요 */
  const part = (kind: Kind, body: ReactNode, cls = "") => (
    <button
      type="button"
      data-part={kind}
      onClick={(e) => {
        from.current = e.currentTarget;
        show({ kind, auto: false, by: byOf(e) });
      }}
      // 누르는 순간 칸에 색이 들어오고, 그 색칸이 그대로 커져요
      className={`group/kind relative flex cursor-pointer flex-col gap-2 rounded-lg text-left outline-none before:absolute before:-inset-1.5 before:-z-10 before:rounded-xl before:bg-selected before:transition-opacity before:duration-200 hover:before:opacity-100 active:scale-[0.98] ${aim === kind ? "before:opacity-100 before:delay-500" : "before:opacity-0"} focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 ${open === kind ? "opacity-0" : ""} ${cls}`}
    >
      <Head kind={kind} />
      <span className="sr-only">개 펼쳐 보기</span>
      {body}
    </button>
  );
  const shown = open && open !== "doc" ? PHOTOS[open] : null;
  const big = open === "final"; // 최종본은 첫 장을 크게 (2 × 2칸): 영역과 사진이 함께 커져 보이게
  const rows = shown ? Math.ceil((shown.list.length + (big ? 3 : 0)) / shown.cols) : 1;
  return (
    <div
      ref={ref}
      role="group"
      aria-label="모루 커피 리뉴얼 프로젝트"
      // 스크롤해서 카드가 마우스 밑으로 온 것은 빼고, 정말 움직였을 때만
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const was = mouseAt.current;
        mouseAt.current = [e.clientX, e.clientY];
        if (was && (was[0] !== e.clientX || was[1] !== e.clientY)) hover(true);
      }}
      onPointerDown={(e) => e.pointerType === "mouse" && hover(true)}
      onPointerLeave={() => {
        mouseAt.current = null;
        hover(false);
      }}
      onClick={() => {
        if (overNow.current) return;
        setTapped(true);
        mine("keys"); // 손가락: [돌아가기]를 누를 때까지 그대로
      }}
      onKeyDown={(e) => {
        setTapped(true);
        mine("keys");
        if (e.key === "Escape" && open) close();
      }}
      className="rounded-2xl bg-surface p-4 shadow-lg sm:p-5">
      <div className="flex min-h-8 flex-wrap items-center gap-2 text-title text-primary">
        <span className="h-3.5 w-3.5 shrink-0 rounded-[4px] bg-blue-400" /> <span className="min-w-20 flex-1 truncate">모루 커피 리뉴얼</span>
        {open ? (
          <button ref={backRef} type="button" onClick={close} className={`${BTN_TEXT_SM} tap -my-1 ml-auto shrink-0`}>
            <Icon name="prev" /> 돌아가기
          </button>
        ) : (
          <span className="ml-auto shrink-0 text-sm font-normal text-tertiary">자료 {ALL}개</span>
        )}
      </div>
      {/* 시간 막대: 늘 같은 자리에서, 지금 보는 종류가 차올라요 */}
      <div aria-hidden className="mt-2 grid grid-cols-4 gap-1.5">
        {ORDER.map((k, i) => (
          <span key={k} className="h-1 overflow-hidden rounded-full bg-gray-200">
            {k === open ? (
              <span key={`${now!.auto}`} className={`${now!.by ? "" : "fill-x "}block size-full rounded-full bg-blue-800`} style={{ ["--for" as string]: `${spanOf(k, now!.auto)}ms` }} />
            ) : (
              now?.auto && i < ORDER.indexOf(now.kind) && <span className="block size-full rounded-full bg-blue-800" />
            )}
          </span>
        ))}
      </div>
      <div className="relative isolate mt-5">
        {aim && !open && (
          <span ref={handRef} aria-hidden className="pointer-events-none absolute top-0 left-0 z-10">
            <span className="block origin-top-left pointer-coarse:origin-center">
              <svg viewBox="0 0 24 24" className="size-8 drop-shadow-md pointer-coarse:hidden"><path d="M4 2.5 19.5 12l-6.9 1.5L9 20.5z" className="fill-gray-900 stroke-white" strokeWidth="1.8" strokeLinejoin="round" /></svg>
              <span className="hidden size-8 -translate-1/2 rounded-full bg-gray-900/25 ring-2 ring-white pointer-coarse:block" />
            </span>
          </span>
        )}
        {/* 처음 화면: 펼친 동안에도 자리를 지켜서 카드 높이가 안 바뀌어요 */}
        <div ref={baseRef} inert={!!open && !closing} className={`transition-opacity duration-300 motion-reduce:transition-none ${open && !closing ? "opacity-0" : ""}`}>
          <div className="grid grid-cols-2 gap-4">
            {part("final", tile("10", "min-h-0 flex-1"))}
            <div className="flex flex-col gap-4">
              {part("draft", <span className="grid grid-cols-2 gap-2">{["08", "21"].map((f) => tile(f))}</span>)}
              {part("ref", <span className="grid grid-cols-2 gap-2">{["01", "04"].map((f) => tile(f))}</span>)}
            </div>
          </div>
          {/* 문서도 보여야 더해서 27이 돼요 (2027-01-02 사용자: "어째서 자료 27개라고 써있는거야?") */}
          <div className="mt-4 border-t border-subtle pt-1">
            {part("doc", <span className="flex gap-1.5 text-lg"><span className="sr-only">워드 · 엑셀 · PPT · 한글 · PDF</span>{DOCS.map(([name]) => <span key={name} data-from={name} className="grid"><DocMark name={name} /></span>)}</span>, "min-h-11 w-full !flex-row flex-wrap items-center justify-between !gap-y-0")}
          </div>
        </div>
        {open && (
          <div ref={panelRef} role="group" aria-label={`${NAME[open]} ${countOf(open)}개`} className="@container absolute inset-0 flex flex-col gap-2">
            <span data-grow aria-hidden className="absolute -inset-2 rounded-xl bg-muted" />
            {/* 이름을 누르면 돌아가지 않고 바로 바꿔요 */}
            <div role="group" aria-label="종류" className="relative grid shrink-0 grid-cols-[repeat(auto-fit,minmax(2.8rem,1fr))] gap-x-1.5">
              {ORDER.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={k === open}
                  onClick={(e) => k !== open && show({ kind: k, auto: false, by: now!.by ?? byOf(e) })}
                  className={`tap min-h-6 min-w-0 rounded text-left text-xs whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-focus sm:text-sm ${k === open ? "font-semibold text-primary" : "text-secondary hover:text-primary"}`}
                >
                  <span {...(k === open ? { "data-fly": "head" } : { "data-fade": true })} className="inline-block">{NAME[k]} <span className="hidden font-normal @min-[16rem]:inline">{countOf(k)}</span></span>
                </button>
              ))}
            </div>
            {shown ? (
              <div className="relative grid min-h-0 flex-1 place-items-center [container-type:size]">
                <ul
                  key={open}
                  // 최종본은 좁으면 세로로: 로고를 위에 넓게, 나머지 둘은 아래에 (2027-01-02 사용자)
                  className={`grid gap-2 ${big ? "h-[100cqh] w-[100cqw] grid-cols-2 grid-rows-[minmax(0,6fr)_minmax(0,5fr)] @min-[26rem]:h-auto @min-[26rem]:w-(--w) @min-[26rem]:grid-cols-3 @min-[26rem]:grid-rows-none" : "w-(--w) grid-cols-(--cols)"}`}
                  style={{ ["--cols" as string]: `repeat(${shown.cols}, minmax(0, 1fr))`, ["--w" as string]: `min(100cqw, calc((100cqh - ${(rows - 1) * 8}px) * ${shown.cols / rows} + ${(shown.cols - 1) * 8}px))` }}
                >
                  {shown.list.map(([f, alt], i) => (
                    <li key={f} data-fly={f} className={`overflow-hidden rounded-lg bg-surface ${big ? "min-h-0 @min-[26rem]:aspect-square" : "aspect-square"} ${big && !i ? "relative col-span-2 @min-[26rem]:row-span-2" : ""}`} style={big && !i ? { background: LOGO_BG } : undefined}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진 */}
                      <img src={IMG(f)} alt={alt} draggable={false} className={big && !i ? "absolute top-1/2 left-1/2 aspect-square h-[165%] max-w-none -translate-1/2 @min-[26rem]:h-full" : `size-full ${WIDE.has(f) ? "object-contain" : big && f === "12" ? "object-fill" : "object-cover"}`} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <ul className="relative flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto sm:gap-1.5">
                {DOCS.map(([name, memo, kind]) => (
                  <li key={name} className="relative flex min-h-7 flex-1 items-center gap-3 px-3">
                    <span data-fade aria-hidden className="absolute inset-0 rounded-lg bg-surface" />
                    <span data-fly={name} className="relative grid"><DocMark name={name} className="text-lg sm:text-xl" /></span>
                    <span data-fade className="relative min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-primary">{name}</span>
                      <span className="hidden truncate text-sm text-tertiary sm:block">{memo}</span>
                    </span>
                    <span data-fade className="relative hidden shrink-0 text-sm text-secondary sm:block">{kind}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
