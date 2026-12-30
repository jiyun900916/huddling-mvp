"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import CloseX from "@/components/CloseX";
import { askUser } from "@/components/DoneAsk";
import Icon, { type IconName } from "@/components/Icon";
import LenHint from "@/components/LenHint";
import RepickIcon, { REPICK_PATHS, type RepickIconName } from "@/components/RepickIcon";
import Switch from "@/components/Switch";
import { showUndo } from "@/components/Undo";
import { useDialog } from "@/components/useDialog";
import { StateBadge, StateMenu, stateName, type Shown } from "@/components/WorkState";
import { DockPanel } from "@/components/SidePanel";
import { HL, TIP } from "@/components/look";
import { BTN_DANGER, BTN_MAIN, BTN_MAIN_LG, BTN_MAIN_SM, BTN_SUB, BTN_SUB_LG, BTN_SUB_SM, BTN_TEXT, BTN_TEXT_SM, FIELD, ICON_BTN, INPUT, NOTICE, PAGE, PAGE_PAD, SEG, SEG_ITEM, SEG_OFF, SEG_ON, TEXTAREA, chip } from "@/components/ui";
import DATA from "./tokens.json";
import { WORK_STATES, type WorkState } from "@/lib/types";

const PARTS = [
  ["color", "색"],
  ["type", "글자"],
  ["space", "간격과 모서리"],
  ["motion", "그림자와 움직임"],
  ["button", "버튼"],
  ["off", "사용할 수 없을 때"],
  ["input", "입력칸"],
  ["pick", "고르기"],
  ["icon", "아이콘"],
  ["dialog", "창과 알림"],
  ["panel", "도구 패널"],
  ["state", "상태"],
  ["screen", "화면 크기"],
] as const;

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    showUndo(`${text} 복사했어요`, () => {}, "");
  } catch {
    showUndo("복사하지 못했어요. 브라우저의 클립보드 권한을 확인해 주세요.", () => {}, "");
  }
}

export default function Guide() {
  return (
    <main className={`${PAGE} ${PAGE_PAD} mx-auto pb-24 pt-8 sm:pt-12`}>
      <h1 className="text-h1 tracking-tight">디자인 시스템</h1>
      <p className="mt-3 max-w-xl text-pretty text-body-lg text-secondary">색은 자료가 갖고, 화면은 비켜 줘요. 여기 있는 것은 모두 앱이 실제로 쓰는 부품이에요. 눌러 보고 적어 보세요.</p>
      <div className="mt-8 grid gap-x-12 lg:mt-12 lg:grid-cols-[10rem_minmax(0,1fr)]">
        <nav aria-label="디자인 시스템 목차" className="max-lg:-mx-1 max-lg:mb-4">
          <ul className="flex gap-x-1 lg:sticky lg:top-6 lg:flex-col max-lg:flex-wrap">
            {PARTS.map(([id, name]) => (
              <li key={id}>
                <a href={`#${id}`} className="flex min-h-11 items-center rounded-lg px-3 text-sm text-secondary hover:bg-hover lg:min-h-9">
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0">
          <Colors />
          <Type />
          <Space />
          <Motion />
          <Buttons />
      <Unusable />
          <Inputs />
          <Picks />
          <Icons />
          <Dialogs />
          <Panel />
          <States />
          <Screens />
        </div>
      </div>
    </main>
  );
}

/** 한 부분: 상자 대신 위쪽 선과 여백으로 나눠요 */
function Part({ id, title, lead, children }: { id: string; title: string; lead: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-4 border-t border-default pb-16 pt-6">
      <h2 id={`${id}-h`} className="text-h2 tracking-tight">
        {title}
      </h2>
      <p className="mt-2 max-w-2xl text-pretty text-body text-secondary">{lead}</p>
      <div className="mt-6 flex flex-col gap-10">{children}</div>
    </section>
  );
}
const H3 = ({ children }: { children: ReactNode }) => <h3 className="mb-3 text-title">{children}</h3>;

function Seg<T extends string>({ name, value, options, onPick }: { name: string; value: T; options: readonly (readonly [T, string])[]; onPick: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={name} className={`${SEG} w-fit max-w-full flex-wrap`}>
      {options.map(([k, label]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => onPick(k)} className={`${SEG_ITEM} outline-none focus-visible:ring-2 focus-visible:ring-focus ${value === k ? SEG_ON : SEG_OFF}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

/* ── 색 ─────────────────────────────── */
// 이름 · 쓰임은 tokens.json(app/tokens.css에서 자동으로 만든 것), 색 값은 화면에 실제로 칠해진 것을 읽어요
type RGB = [number, number, number];
type Seen = Record<string, RGB>;
const TOKENS = DATA.tokens;
const isColor = (group: string) => group.includes("색");
const COLORS = TOKENS.filter((t) => isColor(t.group) && !/^(outline|accent|divide)-|^ring-color-(?!focus)/.test(t.name));
const GROUPS = [
  ["원본 색", "이름은 색 그대로예요. 화면에서는 아래 쓰임 이름을 써요"],
  ["의미 색 · 글자", "text-"],
  ["의미 색 · 바탕", "bg-"],
  ["의미 색 · 선", "border-"],
  ["상태 색", "상태 배지에만"],
] as const;
/** 토큰 이름 → 코드에서 쓰는 클래스 이름 */
const asClass = (name: string) => name.replace(/^text-color-/, "text-").replace(/^background-color-/, "bg-").replace(/^border-color-/, "border-").replace(/^color-/, "");

const hex = (c: RGB) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
const lum = (c: RGB) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: RGB, b: RGB) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const Mark = ({ ok, children }: { ok: boolean; children: ReactNode }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap ${ok ? "text-success" : "text-error"}`}>
    <Icon name={ok ? "check" : "close"} /> {children} {ok ? "통과" : "모자람"}
  </span>
);

function Colors() {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState<Seen>({});
  useEffect(() => {
    const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
    if (!ctx || !box.current) return;
    const got: Seen = {};
    for (const el of box.current.querySelectorAll<HTMLElement>("[data-color]")) {
      ctx.fillStyle = getComputedStyle(el).backgroundColor;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      got[el.dataset.color!] = [r, g, b];
    }
    const id = requestAnimationFrame(() => setSeen(got));
    return () => cancelAnimationFrame(id);
  }, []);
  const [fg, setFg] = useState("text-color-tertiary");
  const [bg, setBg] = useState("background-color-selected");
  const r = seen[fg] && seen[bg] ? ratio(seen[fg], seen[bg]) : null;
  const names = COLORS.map((t) => t.name);
  return (
    <Part id="color" title="색" lead="흰색과 회색이 화면을 채우고, 로고의 남색은 핵심 버튼에, 파랑과 옅은 하늘은 고른 것과 링크에 써요. 연보라는 작은 강조에, 노랑은 주의와 표시에만 써요. 견본을 누르면 값을 복사해요.">
      <div ref={box} className="flex flex-col gap-10">
        {GROUPS.map(([group, note]) => (
          <div key={group}>
            <H3>{group}</H3>
            <p className="-mt-2 mb-2 text-caption text-tertiary">{note.endsWith("-") ? `코드에서는 ${note}로 시작해요` : note}</p>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-x-8">
              {COLORS.filter((t) => t.group === group).map((t) => (
                <li key={t.name} className="border-b border-subtle">
                  <button type="button" onClick={() => seen[t.name] && void copy(hex(seen[t.name]))} className="flex min-h-14 w-full items-center gap-3 rounded-lg px-1 text-left hover:bg-hover">
                    <span data-color={t.name} aria-hidden className="h-9 w-9 shrink-0 rounded-lg ring-1 ring-black/10 ring-inset" style={{ background: `var(--${t.name})` }} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-ui font-medium">{asClass(t.name)}</span>
                      {(t.use || t.ref) && <span className="block text-caption text-secondary">{t.use || t.ref}</span>}
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-secondary">{seen[t.name] ? hex(seen[t.name]) : ""}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div>
        <H3>대비 재 보기</H3>
        <div className="flex flex-wrap items-end gap-4">
          <Pick label="글자색" value={fg} options={names} onPick={setFg} />
          <Pick label="바탕색" value={bg} options={names} onPick={setBg} />
          {seen[fg] && seen[bg] && (
            <p data-sample="contrast" className="flex min-h-11 items-center rounded-lg px-4 text-body-lg ring-1 ring-black/10 ring-inset" style={{ color: hex(seen[fg]), background: hex(seen[bg]) }}>
              모루 커피 자료 27개
            </p>
          )}
        </div>
        <p role="status" className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-ui">
          {r !== null && (
            <>
              <b className="font-semibold tabular-nums">{r.toFixed(2)} : 1</b>
              <Mark ok={r >= 4.5}>본문 4.5</Mark>
              <Mark ok={r >= 3}>큰 글자와 경계 3</Mark>
            </>
          )}
        </p>
      </div>
      <div>
        <H3>함께 쓰는 색 짝</H3>
        <div className="max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="함께 쓰는 색 짝의 대비">
          <table className="w-full min-w-[34rem] text-left text-ui">
            <thead className="text-caption text-tertiary">
              <tr>
                {["자리", "견본", "대비", "WCAG AA"].map((h) => (
                  <th key={h} scope="col" className="py-2 pr-4 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(DATA.pairs as [string, string, string, number][]).map(([name, a, b, min]) => {
                const n = seen[a] && seen[b] ? ratio(seen[a], seen[b]) : null;
                const line = min < 4.5;
                return (
                  <tr key={name + a + b} className="border-t border-subtle">
                    <td className="py-2 pr-4">{name}<span className="block text-caption text-tertiary">{asClass(a)} / {asClass(b)}</span></td>
                    <td className="py-2 pr-4">
                      <span className="inline-block rounded-badge px-3 py-1" style={{ background: `var(--${b})`, color: line ? "var(--text-color-primary)" : `var(--${a})`, boxShadow: line ? `inset 0 0 0 2px var(--${a})` : undefined }}>
                        {line ? "경계" : "가나다 12"}
                      </span>
                    </td>
                    <td className="py-2 pr-4 tabular-nums">{n?.toFixed(2)}</td>
                    <td className="py-2">{n !== null && <Mark ok={n >= min}>{min}</Mark>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </Part>
  );
}
function Pick({ label, value, options, onPick }: { label: string; value: string; options: string[]; onPick: (v: string) => void }) {
  return (
    <label className="flex w-60 max-w-full flex-col gap-2 text-ui font-medium">
      {label}
      <span className="relative flex items-center">
        <select value={value} onChange={(e) => onPick(e.target.value)} className={`${INPUT} appearance-none pr-10 font-normal`}>
          {options.map((o) => (
            <option key={o} value={o}>{asClass(o)}</option>
          ))}
        </select>
        <Icon name="next" className="pointer-events-none absolute right-3 rotate-90 text-secondary" />
      </span>
    </label>
  );
}

/* ── 글자 ─────────────────────────────── */
const TYPE = [
  ["Display", "text-display", "소개와 첫 방문의 큰 제목"],
  ["H1", "text-h1", "페이지 제목"],
  ["H2", "text-h2", "큰 구역 제목"],
  ["H3", "text-h3", "묶음 제목"],
  ["Title", "text-title", "창 제목"],
  ["Body Large", "text-body-lg", "긴 글, 입력칸"],
  ["Body", "text-body", "본문"],
  ["UI Text", "text-ui font-medium", "버튼, 메뉴, 목록"],
  ["Caption", "text-caption text-secondary", "날짜, 개수, 짧은 설명"],
] as const;

function Type() {
  const [text, setText] = useState("모루 커피 리뉴얼, 로고 시안 13개와 A4 견적서 PDF를 함께 봐요.");
  return (
    <Part id="type" title="글자" lead="Pretendard 하나로 한글, 영문, 숫자를 모두 써요. 폰에서는 큰 제목이 작아져요. 도구 패널의 짧은 이름표만 12px까지 써요.">
      <div className="max-w-xl">
        <label htmlFor="type-text" className="mb-2 block text-sm font-medium">
          견본 글
        </label>
        <input id="type-text" value={text} onChange={(e) => setText(e.target.value)} className={INPUT} />
      </div>
      <dl>
        {TYPE.map(([name, cls, spec]) => (
          <div key={name} className="grid gap-x-6 gap-y-1 border-b border-subtle py-4 sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-baseline">
            <dt className="text-caption text-secondary">
              {name} <span className="block text-tertiary max-sm:inline">{spec}</span>
            </dt>
            <dd className={`min-w-0 break-words ${cls}`}>{text || "견본 글을 적어 보세요"}</dd>
          </div>
        ))}
      </dl>
    </Part>
  );
}

/* ── 간격과 모서리 ─────────────────────────────── */
const GAPS = [
  [4, "아이콘과 글자"],
  [8, "칩, 버튼, 사진 칸 사이"],
  [12, "카드 안 묶음"],
  [16, "카드 안쪽"],
  [20, "창 안쪽"],
  [24, "묶음과 묶음"],
  [32, "내용 영역"],
  [40, "큰 묶음"],
  [48, "섹션"],
  [64, "큰 섹션"],
  [80, "소개 페이지 구역"],
  [96, "소개 페이지 큰 구역"],
] as const;
const CORNERS = [
  ["4", "rounded", "체크 상자, 작은 표시"],
  ["6", "rounded-badge", "상태 배지, 작은 버튼"],
  ["8", "rounded-lg", "버튼, 입력칸, 사진"],
  ["10", "rounded-menu", "드롭다운, 큰 버튼"],
  ["12", "rounded-xl", "프로젝트 카드"],
  ["16", "rounded-2xl", "창"],
  ["20", "rounded-t-sheet", "아래 시트 위쪽"],
] as const;

function Space() {
  const [gap, setGap] = useState(8);
  return (
    <Part id="space" title="간격과 모서리" lead="4px 단위로 띄워요. 가까운 것은 붙이고, 관련이 적을수록 멀리 둬요. 모든 곳에 같은 여백을 쓰지 않아요.">
      <div>
        <H3>사이 간격 바꿔 보기</H3>
        <div role="radiogroup" aria-label="간격" className="flex flex-wrap gap-1">
          {GAPS.map(([n]) => (
            <button key={n} type="button" role="radio" aria-checked={gap === n} onClick={() => setGap(n)} className={`${chip(gap === n)} min-w-11 justify-center tabular-nums`}>
              {n}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-secondary" role="status">
          {gap}px · {GAPS.find(([n]) => n === gap)![1]}
        </p>
        <div aria-hidden className="mt-4 flex overflow-hidden transition-[gap] duration-200 motion-reduce:transition-none" style={{ gap }}>
          {["moru", "tide", "yeobaek", "ongyeol"].map((k, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- 정적 견본 그림
            <img key={k} src={`/about/images/${k}.webp`} alt="" loading="lazy" className="h-24 min-w-0 rounded-lg object-cover sm:h-40" style={{ flex: [4, 3, 3, 4][i] }} />
          ))}
        </div>
      </div>
      <div>
        <H3>모서리</H3>
        <ul className="flex flex-wrap gap-6">
          {CORNERS.map(([n, cls, use]) => (
            <li key={n} className="w-28 text-caption text-secondary">
              <span aria-hidden className={`mb-2 block h-16 border border-control bg-white ${cls}`} />
              <b className="block text-sm font-medium text-primary">{n}</b>
              {use}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm leading-relaxed text-secondary">안쪽 모서리는 바깥 모서리에서 틈을 뺀 값이에요. 바깥이 8이고 틈이 2면 안쪽은 6이에요.</p>
      </div>
    </Part>
  );
}

/* ── 그림자와 움직임 ─────────────────────────────── */
const LEVELS = [
  ["0", "", "콘텐츠. 그림자 없음"],
  ["1", "shadow-sm", "가볍게 뜬 것"],
  ["2", "shadow-md", "드롭다운, 말풍선"],
  ["3", "shadow-lg", "보드 도구, 떠 있는 칸"],
  ["4", "shadow-xl", "창, 아래 시트"],
] as const;
const MOVES = TOKENS.filter((t) => t.group === "움직임");

function Motion() {
  const [on, setOn] = useState(false);
  return (
    <Part id="motion" title="그림자와 움직임" lead="그림자는 떠 있는 것에만 써요. 움직임은 무엇이 어디서 나왔는지 알려 줄 때만 쓰고, 기기에서 움직임을 줄이면 멈춰요.">
      <ul className="flex flex-wrap gap-6">
        {LEVELS.map(([n, cls, use]) => (
          <li key={n} className="w-32 text-caption text-secondary">
            <span aria-hidden className={`mb-3 block h-16 rounded-lg bg-surface ${cls || "border border-default"}`} />
            <b className="block text-ui font-medium text-primary">{n}단계</b>
            {use}
          </li>
        ))}
      </ul>
      <div>
        <button type="button" className={BTN_SUB} aria-pressed={on} onClick={() => setOn(!on)}>움직여 보기</button>
        <dl className="mt-4 max-w-2xl">
          {MOVES.map((t) => (
            <div key={t.name} className="grid grid-cols-[minmax(0,12rem)_3.5rem_minmax(3rem,1fr)] items-center gap-x-4 border-b border-subtle py-2 text-ui">
              <dt>{t.use}</dt>
              <dd className="tabular-nums text-secondary">{t.value}</dd>
              <dd aria-hidden className="relative h-4">
                <span className="absolute top-0 h-4 w-4 rounded-full bg-selected-strong transition-[left] ease-out motion-reduce:transition-none" style={{ left: on ? "calc(100% - 1rem)" : 0, transitionDuration: `var(--${t.name})` }} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Part>
  );
}

/* ── 버튼 ─────────────────────────────── */
const KINDS = [
  ["main", "핵심"],
  ["sub", "보조"],
  ["text", "글자만"],
  ["danger", "삭제"],
] as const;
const CLS = {
  sm: { main: BTN_MAIN_SM, sub: BTN_SUB_SM, text: BTN_TEXT_SM, danger: BTN_DANGER },
  md: { main: BTN_MAIN, sub: BTN_SUB, text: BTN_TEXT, danger: BTN_DANGER },
  lg: { main: BTN_MAIN_LG, sub: BTN_SUB_LG, text: BTN_TEXT, danger: BTN_DANGER },
} as const;
type Kind = (typeof KINDS)[number][0];
type Size = keyof typeof CLS;

/** 표에 멈춰 둔 올림 · 누름 모습 (마우스 없이 보려고) */
const HOLD: Record<Kind, [string, string]> = {
  main: ["!bg-action-hover", "!bg-action-press"],
  sub: ["!bg-hover", "!bg-press"],
  text: ["bg-hover", "bg-press"],
  danger: ["!bg-[color-mix(in_srgb,var(--background-color-danger)_90%,var(--text-color-error))]", "!bg-[color-mix(in_srgb,var(--background-color-danger)_90%,var(--text-color-error))]"],
};

function Buttons() {
  const [kind, setKind] = useState<Kind>("main");
  const [size, setSize] = useState<Size>("md");
  const [icon, setIcon] = useState(true);
  const [off, setOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hits, setHits] = useState(0);
  useEffect(() => {
    if (!busy) return;
    const t = setTimeout(() => {
      setBusy(false);
      showUndo("‘가을 전시 포스터’ 프로젝트를 만들었어요", () => {}, "");
    }, 1500);
    return () => clearTimeout(t);
  }, [busy]);
  const fixed = kind === "danger" || (kind === "text" && size === "lg"); // 이 크기가 없는 종류는 기본 크기로
  return (
    <Part id="button" title="버튼" lead="한 작업 영역에 핵심 버튼은 하나예요. 혼자 있는 보조 행동은 선이 있는 버튼, 핵심 버튼 옆의 취소는 글자만 있는 버튼으로 둬요.">
      <div>
        <H3>눌러 보기</H3>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Seg name="종류" value={kind} options={KINDS} onPick={setKind} />
          <Seg name="크기" value={size} options={[["sm", "작게"], ["md", "기본"], ["lg", "크게"]] as const} onPick={setSize} />
          <Switch on={icon} onFlip={() => setIcon(!icon)}>
            아이콘
          </Switch>
          <Switch on={off} onFlip={() => setOff(!off)}>
            비활성
          </Switch>
        </div>
        <div className="mt-4 flex min-h-24 items-center justify-center rounded-xl bg-surface">
          <button type="button" disabled={off} onClick={() => setHits(hits + 1)} className={CLS[size][kind]}>
            {icon && <Icon name={kind === "danger" ? "trash" : "plus"} />} {kind === "danger" ? "지우기" : "추가하기"}
          </button>
        </div>
        <p role="status" className="mt-2 text-sm text-secondary">
          {`${fixed && size !== "md" ? "이 종류는 기본 크기만 써요 · " : ""}높이 ${fixed || size === "md" ? "40px, 손가락 화면은 44px까지 눌려요" : size === "sm" ? "32px, 손가락 화면은 36px에 44px까지 눌려요" : "48px"} · ${hits}번 눌렀어요`}
        </p>
      </div>
      <div>
        <H3>상태마다의 모습</H3>
        <div className="max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="버튼 상태표">
          <table className="text-left text-ui">
            <thead className="text-caption text-tertiary">
              <tr>
                <th scope="col" className="py-2 pr-6 font-medium">종류</th>
                {["기본", "올림", "누름", "초점", "비활성"].map((h) => <th key={h} scope="col" className="py-2 pr-6 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {KINDS.map(([k, name]) => (
                <tr key={k} className="border-t border-subtle">
                  <th scope="row" className="whitespace-nowrap py-3 pr-6 font-medium">{name}</th>
                  {["", HOLD[k][0], HOLD[k][1], "ring-2 ring-focus ring-offset-2", "off"].map((x, i) => (
                    <td key={i} className="py-3 pr-6">{x === "off" ? <button type="button" disabled className={CLS.md[k]}>{k === "danger" ? "지우기" : "저장하기"}</button> : <span aria-hidden className={`${CLS.md[k]} ${x}`}>{k === "danger" ? "지우기" : "저장하기"}</span>}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div>
        <H3>저장하는 동안</H3>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={busy} aria-busy={busy} onClick={() => setBusy(true)} className={BTN_MAIN}>
            {busy ? "만드는 중…" : "프로젝트 만들기"}
          </button>
          <button type="button" className={BTN_TEXT} onClick={() => setBusy(false)}>
            취소
          </button>
        </div>
        <p className="mt-2 text-sm text-secondary">끝날 때까지 다시 눌리지 않아요.</p>
      </div>
    </Part>
  );
}

/* ── 사용할 수 없을 때 ─────────────────────── */
function Unusable() {
  const td = "py-3 pr-6 align-middle";
  const th = "whitespace-nowrap py-3 pr-6 font-medium";
  const ib = `${ICON_BTN} text-lg`;
  return (
    <Part id="off" title="사용할 수 없을 때" lead="실버는 사용할 수 없는 것에만 써요. 아직 안 고른 것은 흰 바탕, 읽기만 하는 것은 또렷한 글자로 구분해요. 흐리게 만들지 않아요.">
      <div className="max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="상태 비교표">
        <table className="text-left text-ui">
          <thead className="text-caption text-tertiary">
            <tr>{["", "사용 가능 · 안 고름", "고름 · 쓰는 중", "비활성", "읽기 전용", "처리 중"].map((h) => <th key={h} scope="col" className="whitespace-nowrap py-2 pr-6 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="[&>tr]:border-t [&>tr]:border-subtle">
            <tr>
              <th scope="row" className={th}>핵심 버튼</th>
              <td className={td}><button type="button" className={BTN_MAIN}>저장하기</button></td>
              <td className={td}>-</td>
              <td className={td}><button type="button" disabled title="이름을 적으면 저장할 수 있어요" className={BTN_MAIN}>저장하기</button></td>
              <td className={td}>-</td>
              <td className={td}><button type="button" disabled aria-busy className={BTN_MAIN}>저장하는 중…</button></td>
            </tr>
            <tr>
              <th scope="row" className={th}>칩</th>
              <td className={td}><button type="button" aria-pressed={false} className={chip(false)}>시안</button></td>
              <td className={td}><button type="button" aria-pressed className={chip(true)}>시안</button></td>
              <td className={td}><button type="button" disabled title="시안이 아직 없어요" className={chip(false)}>시안</button></td>
              <td className={td}>-</td>
              <td className={td}>-</td>
            </tr>
            <tr>
              <th scope="row" className={th}>도구 아이콘</th>
              <td className={td}><button type="button" aria-label="삭제" className={ib}><Icon name="trash" /></button></td>
              <td className={td}><button type="button" aria-label="고른 도구" aria-pressed className={`${ib} bg-selected text-selected`}><Icon name="trash" /></button></td>
              <td className={td}><button type="button" disabled aria-label="삭제" title="자료를 고르면 삭제할 수 있어요" className={ib}><Icon name="trash" /></button></td>
              <td className={td}>-</td>
              <td className={td}>-</td>
            </tr>
            <tr>
              <th scope="row" className={th}>입력칸</th>
              <td className={td}><input aria-label="사용 가능한 칸" defaultValue="바닷빛 문화축제" className={`${INPUT} min-w-44`} /></td>
              <td className={td}><input aria-label="쓰는 중인 칸 모습" defaultValue="바닷빛 문화축제" className={`${INPUT} min-w-44 !border-selected ring-1 ring-focus`} /></td>
              <td className={td}><input aria-label="비활성 칸" disabled value="바닷빛 문화축제" className={`${INPUT} min-w-44`} /></td>
              <td className={td}><input aria-label="읽기 전용 칸" readOnly value="바닷빛 문화축제" className={`${INPUT} min-w-44`} /></td>
              <td className={td}>-</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="text-ui text-secondary">비활성: 눌리지 않고 초점도 받지 않아요. 까닭은 올림 설명이나 옆 문장으로 알려요. 읽기 전용: 초점을 받고 글자를 골라 복사할 수 있지만 고칠 수 없어요.</p>
    </Part>
  );
}

/* ── 입력칸 ─────────────────────────────── */
const TAKEN = ["모루 커피 리뉴얼", "바닷빛 문화축제"];

function Inputs() {
  const [name, setName] = useState("모루 커피 리뉴얼");
  const [memo, setMemo] = useState("");
  const [quick, setQuick] = useState("");
  const taken = TAKEN.includes(name.trim());
  return (
    <Part id="input" title="입력칸" lead="이름표를 위에 두고, 안내 글자로 대신하지 않아요. 오류는 색만이 아니라 아이콘과 문장으로, 원인과 해결을 함께 알려요.">
      <div className="grid max-w-3xl gap-x-8 gap-y-6 sm:grid-cols-2">
        <div>
          <label htmlFor="g-name" className="mb-2 block text-sm font-medium">
            프로젝트 이름
          </label>
          <input id="g-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="예: 브랜드 리뉴얼" aria-invalid={taken || undefined} aria-describedby="g-name-fail" className={INPUT} />
          <LenHint value={name} kind="title" />
          <p id="g-name-fail" role="alert" className="mt-1 min-h-10 text-sm text-error">
            {taken && (
              <>
                <Icon name="info" /> 같은 이름의 프로젝트가 있어요. 다른 이름을 적어 주세요.
              </>
            )}
          </p>
        </div>
        <div>
          <label htmlFor="g-lock" className="mb-2 block text-sm font-medium">
            예시 프로젝트 이름
          </label>
          <input id="g-lock" readOnly value="바닷빛 문화축제" aria-describedby="g-lock-h" className={INPUT} />
          <p id="g-lock-h" className="mt-1 text-caption text-secondary">
            예시는 이름을 바꿀 수 없어요
          </p>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="g-memo" className="mb-2 block text-sm font-medium">
            메모 <span className="font-normal text-tertiary">(선택)</span>
          </label>
          <textarea id="g-memo" rows={3} value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="나중에 찾을 때 기억날 말을 적어 두세요" className={TEXTAREA} />
        </div>
        <div>
          <label htmlFor="g-quick" className="mb-2 block text-sm font-medium">
            떠 있는 칸 안의 작은 입력
          </label>
          <input id="g-quick" value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="색 이름" className={`${FIELD} w-40`} />
        </div>
      </div>
    </Part>
  );
}

/* ── 고르기 ─────────────────────────────── */
function Picks() {
  const [stage, setStage] = useState("all");
  const [tab, setTab] = useState<"grid" | "board" | "cal">("grid");
  const [view, setView] = useState<"row" | "group">("row");
  const [docs, setDocs] = useState(true);
  const [dots, setDots] = useState(false);
  const [state, setState] = useState<WorkState | null>("doing");
  const [boss, setBoss] = useState(true);
  return (
    <Part id="pick" title="고르기" lead="화면을 바꾸면 탭, 같은 목록을 거르면 칩, 두세 개 중 하나면 작은 판, 바로 켜고 끄면 스위치를 써요.">
      <div>
        <H3>탭</H3>
        <div role="tablist" aria-label="견본 탭" className="flex gap-1 border-b border-default">
          {([["grid", "자료"], ["board", "보드"], ["cal", "일정"]] as const).map(([k, n]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`-mb-px min-h-11 border-b-2 px-3 text-body ${tab === k ? "border-selected font-medium text-primary" : "border-transparent text-tertiary hover:text-primary"}`}>
              <Icon name={k} /> {n}
            </button>
          ))}
        </div>
      </div>
      <div>
        <H3>칩</H3>
        <div className="flex flex-wrap gap-1" role="group" aria-label="자료 종류로 보기">
          {([["all", "전체", 27], ["ref", "레퍼런스", 6], ["draft", "시안", 13], ["final", "최종본", 3], ["doc", "문서", 5]] as const).map(([k, n, c]) => (
            <button key={k} type="button" aria-pressed={stage === k} onClick={() => setStage(k)} className={chip(stage === k)}>
              {n} <span className="text-xs font-normal text-secondary">{c}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-start gap-x-12 gap-y-8">
        <div>
          <H3>작은 판</H3>
          <Seg name="보기 방식" value={view} options={[["row", "줄 보기"], ["group", "묶음 보기"]] as const} onPick={setView} />
        </div>
        <div>
          <H3>체크 상자</H3>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm sm:min-h-6">
            <input type="checkbox" checked={docs} onChange={(e) => setDocs(e.target.checked)} className="h-5 w-5 accent-selected" /> 문서도 함께 복사
          </label>
        </div>
        <div>
          <H3>스위치</H3>
          <Switch on={dots} onFlip={() => setDots(!dots)} className="-ml-2">
            보드에 점 보이기
          </Switch>
        </div>
        <div>
          <H3>상태 메뉴</H3>
          <StateMenu state={state} label={`진행 상태: ${state ? stateName(state) : "상태 없음"}`} onPick={setState} onNone={() => setState(null)} className={BTN_SUB}>
            <Icon name="next" className="rotate-90" />
          </StateMenu>
        </div>
        <div>
          <H3>강조 표시</H3>
          <button type="button" aria-pressed={boss} aria-label="확정본으로 표시" onClick={() => setBoss(!boss)} className={`grid h-11 w-11 place-items-center rounded-lg border text-lg ${boss ? HL.on : `border-default text-tertiary ${HL.hover}`}`}>
            <Icon name={boss ? "starOn" : "star"} />
          </button>
        </div>
      </div>
    </Part>
  );
}

/* ── 아이콘 ─────────────────────────────── */
const ALL = Object.keys(REPICK_PATHS) as RepickIconName[];

function Icons() {
  const [word, setWord] = useState("");
  const [size, setSize] = useState<"16" | "20" | "24">("20");
  const shown = ALL.filter((n) => n.includes(word.trim().toLowerCase()));
  return (
    <Part id="icon" title="아이콘" lead="선 하나로 그린 한 벌이에요. 작게 줄여도 선이 1.5px보다 가늘어지지 않게 해요. 누르면 이름을 복사해요.">
      <div>
        <div className="mb-4 flex flex-wrap items-end gap-4">
          <div className="w-full max-w-xs">
            <label htmlFor="g-icon" className="mb-2 block text-sm font-medium">
              이름으로 찾기
            </label>
            <input id="g-icon" value={word} onChange={(e) => setWord(e.target.value)} placeholder="예: chevron" className={INPUT} />
          </div>
          <div className="pb-1.5">
            <Seg name="아이콘 크기" value={size} options={[["16", "16"], ["20", "20"], ["24", "24"]] as const} onPick={setSize} />
          </div>
          <p role="status" className="pb-3 text-sm tabular-nums text-secondary">
            {shown.length}개
          </p>
        </div>
        {shown.length ? (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))]">
            {shown.map((n) => (
              <li key={n}>
                <button type="button" onClick={() => void copy(n)} className="flex h-20 w-full flex-col items-center justify-center gap-2 rounded-lg px-1 text-xs text-secondary hover:bg-hover hover:text-link">
                  <RepickIcon name={n} size={Number(size)} />
                  <span className="w-full truncate text-center" title={n}>
                    {n}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-default px-3 py-10 text-center">
            <p className="text-sm text-secondary">‘{word}’이 들어간 아이콘이 없어요</p>
            <button type="button" className={BTN_SUB} onClick={() => setWord("")}>
              모든 아이콘 보기
            </button>
          </div>
        )}
      </div>
    </Part>
  );
}

/* ── 창과 알림 ─────────────────────────────── */
function Dialogs() {
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(3);
  const remove = async () => {
    const yes = await askUser({ title: "자료 1개를 휴지통으로 옮길까요?", more: "견본이라 실제 자료는 지워지지 않아요.", no: "취소", yes: "휴지통으로 옮기기", danger: true });
    if (!yes) return;
    setLeft((n) => n - 1);
    showUndo("자료 1개를 휴지통으로 옮겼어요", () => setLeft((n) => n + 1));
  };
  return (
    <Part id="dialog" title="창과 알림" lead="되돌릴 수 있는 일은 바로 하고 되돌리기를 줘요. 창을 닫으면 열었던 버튼으로 초점이 돌아가요. Tab과 Esc로도 써 보세요.">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BTN_MAIN} onClick={() => setOpen(true)}>
          창 열기
        </button>
        <button type="button" className={BTN_SUB} disabled={!left} onClick={() => void remove()}>
          <Icon name="trash" /> 견본 자료 지우기 ({left})
        </button>
        <button type="button" className={BTN_SUB} onClick={() => showUndo("자료 3개를 ‘가을 전시 포스터’에 복사했어요", () => showUndo("복사를 되돌렸어요", () => {}, ""))}>
          알림 띄우기
        </button>
        {!left && (
          <button type="button" className={BTN_TEXT} onClick={() => setLeft(3)}>
            견본 다시 채우기
          </button>
        )}
      </div>
      <div>
        <H3>화면 안의 안내</H3>
        <div className="flex max-w-2xl flex-col gap-2">
          {(
            [
              ["info", "info", "text-secondary", "자료는 이 브라우저에만 저장돼요. 기기를 바꾸기 전에 백업해 두세요."],
              ["warn", "bulb", "text-warning", "저장 공간이 거의 찼어요. 쓰지 않는 자료를 지우면 계속 담을 수 있어요."],
              ["error", "close", "text-error", "파일을 저장하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요."],
              ["done", "check", "text-success", "백업을 불러왔어요. 프로젝트 6개를 되살렸어요."],
            ] as [keyof typeof NOTICE, IconName, string, string][]
          ).map(([k, icon, color, text]) => (
            <p key={k} className={`${NOTICE[k]} flex gap-2`}>
              <Icon name={icon} className={`mt-[0.35em] ${color}`} />
              <span>{text}</span>
            </p>
          ))}
        </div>
      </div>
      <div>
        <H3>말풍선</H3>
        <span className="group relative inline-flex">
          <button type="button" aria-label="보드로 열기" className="grid h-11 w-11 place-items-center rounded-lg text-lg text-secondary hover:bg-hover">
            <Icon name="board" />
          </button>
          <span aria-hidden className={`${TIP} pointer-events-none absolute left-full top-1/2 ml-1 -translate-y-1/2 whitespace-nowrap opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100`}>
            보드로 열기
          </span>
        </span>
      </div>
      {open && <SampleDialog onClose={() => setOpen(false)} />}
    </Part>
  );
}

function SampleDialog({ onClose }: { onClose: () => void }) {
  const box = useDialog<HTMLDivElement>();
  const [name, setName] = useState("");
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const make = () => {
    if (!name.trim()) return;
    onClose();
    showUndo(`‘${name.trim()}’ 견본을 만들었어요`, () => {}, "");
  };
  return (
    <div className="dim-in fixed inset-0 z-[80] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="g-dialog" className="rise-in w-full max-w-md rounded-t-sheet bg-white p-5 shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-2">
          <h2 id="g-dialog" className="text-title">
            견본 만들기
          </h2>
          <CloseX onClose={onClose} className="-mr-2" />
        </div>
        <label htmlFor="g-dialog-name" className="mb-2 mt-4 block text-sm font-medium">
          이름
        </label>
        <input id="g-dialog-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && make()} placeholder="예: 브랜드 리뉴얼" className={INPUT} />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={BTN_TEXT} onClick={onClose}>
            취소
          </button>
          <button type="button" className={BTN_MAIN} disabled={!name.trim()} onClick={make}>
            만들기
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── 도구 패널 ─────────────────────────────── */
function Panel() {
  const [sheet, setSheet] = useState(false);
  const [grid, setGrid] = useState(true);
  const [more, setMore] = useState(false);
  const tools = (
    <div className="flex flex-col gap-2 text-ui">
      <Switch on={grid} onFlip={() => setGrid(!grid)} className="-ml-2">점 보이기</Switch>
      <button type="button" aria-expanded={more} aria-controls="g-more" onClick={() => setMore(!more)} className={`${BTN_TEXT_SM} -ml-2 self-start`}>
        자세한 설정 <Icon name="next" className={`transition-transform duration-(--motion-fold) motion-reduce:transition-none ${more ? "-rotate-90" : "rotate-90"}`} />
      </button>
      <p id="g-more" hidden={!more} className="text-secondary">자주 쓰지 않는 것은 접어 두되, 이름은 늘 보이게 둬요.</p>
    </div>
  );
  return (
    <Part id="panel" title="도구 패널" lead="넓은 화면은 옆에 붙어서 작업물을 가리지 않고, 폰은 아래 시트로 올라와요. 고른 것에 맞는 도구만 보여 줘요.">
      <div className="hidden h-72 gap-2 overflow-hidden rounded-xl bg-muted p-2 sm:flex">
        <div className={`min-w-0 flex-1 rounded-lg bg-surface ${grid ? "bg-[radial-gradient(var(--color-gray-300)_1px,transparent_1px)] bg-[size:16px_16px]" : ""}`} />
        <DockPanel tabs={[{ key: "look", label: "꾸미기", icon: "edit", body: tools }, { key: "list", label: "자료", icon: "grid", body: <p className="text-ui text-secondary">보드에 놓은 자료가 여기에 모여요.</p> }]} />
      </div>
      <div>
        <button type="button" className={BTN_SUB} onClick={() => setSheet(true)}>아래 시트 열기</button>
        {sheet && <Sheet onClose={() => setSheet(false)}>{tools}</Sheet>}
      </div>
    </Part>
  );
}

function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const box = useDialog<HTMLDivElement>();
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="dim-in fixed inset-0 z-[80] flex items-end justify-center bg-black/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label="보드 설정" className="rise-in w-full max-w-lg rounded-t-sheet bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-title">보드 설정</h2>
          <CloseX onClose={onClose} className="-mr-2" />
        </div>
        {children}
      </div>
    </div>
  );
}

/* ── 상태 ─────────────────────────────── */
const EXTRA: Shown[] = ["fixing", "wrap", "review", "reply", "closed", "none"];
const CORE: Shown[] = ["todo", "doing", "hold", "done", "fix", "part", "urgent"];

function States() {
  const [show, setShow] = useState<"load" | "empty" | "error" | "full">("load");
  return (
    <Part id="state" title="상태" lead="진행 상태는 색, 아이콘, 이름을 함께 써요. 화면은 불러오는 중, 비었을 때, 실패했을 때도 그려 둬요.">
      <div>
        <H3>상태 배지</H3>
        <ul className="flex flex-wrap gap-2" data-sample="badges">
          {CORE.map((k) => <li key={k}><StateBadge state={k} /></li>)}
          <li><StateBadge state="closed" label="제외" /></li>
        </ul>
        <p className="mt-3 text-caption text-secondary">‘제외’는 앱에 아직 없는 상태예요. 모양만 정해 두었고, 지금은 ‘미완성 마무리’가 이 색을 써요.</p>
      </div>
      <div>
        <H3>앱에 더 있는 상태</H3>
        <ul className="flex flex-wrap gap-2">
          {EXTRA.map((k) => <li key={k}><StateBadge state={k} /></li>)}
        </ul>
      </div>
      <div>
        <H3>크기</H3>
        <ul className="flex flex-wrap items-center gap-3">
          {(["sm", "md", "lg"] as const).map((z) => <li key={z}><StateBadge state="doing" size={z} /></li>)}
        </ul>
      </div>
      <div>
        <H3>자료 목록의 네 가지 모습</H3>
        <Seg name="목록 상태" value={show} options={[["load", "불러오는 중"], ["empty", "비었을 때"], ["error", "실패"], ["full", "자료 있음"]] as const} onPick={setShow} />
        <div className="mt-4 min-h-52" aria-live="polite">
          {show === "load" && (
            <div className="flex gap-2" role="status" aria-label="자료를 불러오는 중">
              {[4, 3, 5, 3].map((n, i) => (
                <span key={i} className="loading h-24 rounded-lg sm:h-40" style={{ flex: n }} />
              ))}
            </div>
          )}
          {show === "empty" && (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-default px-3 py-10 text-center">
              <p className="text-base font-semibold">첫 자료를 담아 보세요</p>
              <p className="text-sm text-secondary">링크나 캡처를 복사해서 그대로 붙여 넣어도 돼요.</p>
              <button type="button" className={BTN_MAIN} onClick={() => setShow("full")}>
                <Icon name="plus" /> 추가하기
              </button>
            </div>
          )}
          {show === "error" && (
            <div className={`${NOTICE.error} flex flex-wrap items-center gap-3`}>
              <p className="min-w-52 flex-1">자료를 불러오지 못했어요. 저장된 자료는 그대로 있으니 다시 시도해 주세요.</p>
              <button type="button" className={BTN_SUB} onClick={() => setShow("load")}>
                다시 불러오기
              </button>
            </div>
          )}
          {show === "full" && (
            <div className="flex gap-2">
              {["moru", "tide", "yeobaek", "ongyeol"].map((k, i) => (
                // eslint-disable-next-line @next/next/no-img-element -- 정적 견본 그림
                <img key={k} src={`/about/images/${k}.webp`} alt={["모루 커피 원두 봉투", "바닷빛 문화축제 포스터", "여백 매거진 표지", "온결 스킨케어 제품"][i]} className="photo-in h-24 min-w-0 rounded-lg object-cover sm:h-40" style={{ flex: [4, 3, 3, 4][i] }} />
              ))}
            </div>
          )}
        </div>
      </div>
    </Part>
  );
}

/* ── 화면 크기 ─────────────────────────────── */
const SIZES = [
  ["폰", 320, 767, "아래 탭, 카드 2칸, 창은 아래에 붙어요"],
  ["태블릿", 768, 1023, "아래 탭, 카드 3~4칸, 누르는 곳은 44px 그대로"],
  ["노트북", 1024, 1439, "왼쪽 메뉴, 카드가 들어가는 만큼"],
  ["데스크톱", 1440, 9999, "내용은 1800px까지, 넘으면 여백이 늘어요"],
] as const;

function Screens() {
  const [w, setW] = useState(0);
  useEffect(() => {
    const read = () => setW(window.innerWidth);
    const id = requestAnimationFrame(read);
    window.addEventListener("resize", read);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", read);
    };
  }, []);
  return (
    <Part id="screen" title="화면 크기" lead="너비마다 화면을 따로 만들지 않고 이어서 바뀌게 해요. 양옆 여백은 화면의 3.3%, 16px에서 48px 사이예요. 창 크기를 바꿔 보세요.">
      <div>
        {w > 0 && (
          <p role="status" className="mb-4 text-sm">
            지금 화면은 <b className="font-semibold tabular-nums">{w}px</b>, 양옆 여백은 <b className="font-semibold tabular-nums">{Math.round(Math.min(48, Math.max(16, w * 0.0333)))}px</b>이에요.
          </p>
        )}
        <ul className="border-t border-default">
          {SIZES.map(([name, a, b, how]) => {
            const on = w >= a && w <= b;
            return (
              <li key={name} aria-current={on || undefined} className={`grid gap-x-6 gap-y-0.5 border-b border-subtle px-2 py-3 text-sm sm:grid-cols-[6rem_9rem_minmax(0,1fr)] ${on ? "bg-selected" : ""}`}>
                <b className={on ? "font-semibold text-selected" : "font-medium"}>
                  {name}
                  {on && <span className="font-normal"> · 지금</span>}
                </b>
                <span className="tabular-nums text-secondary">{b > 9000 ? `${a}px 이상` : `${a}~${b}px`}</span>
                <span className="text-secondary">{how}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <Preview />
    </Part>
  );
}

/** 실제 앱 화면을 고른 너비로 줄여서 보여 줘요 */
function Preview() {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState<"390" | "768" | "1280">("390");
  const [path, setPath] = useState<"/" | "/about">("/");
  const [room, setRoom] = useState(0);
  useEffect(() => {
    if (!box.current) return;
    const o = new ResizeObserver(([e]) => setRoom(e.contentRect.width));
    o.observe(box.current);
    return () => o.disconnect();
  }, []);
  const zoom = Math.min(1, room / Number(w));
  return (
    <div>
      <H3>너비별로 보기</H3>
      <div className="flex flex-wrap gap-3">
        <Seg name="화면" value={path} options={[["/", "홈"], ["/about", "소개"]] as const} onPick={setPath} />
        <Seg name="너비" value={w} options={[["390", "390"], ["768", "768"], ["1280", "1280"]] as const} onPick={setW} />
      </div>
      <div ref={box} className="mt-4 overflow-hidden" style={{ height: 640 * (zoom || 1) }}>
        {room > 0 && <iframe key={path} title={`${path === "/" ? "홈" : "소개"} 화면, 너비 ${w}px`} src={path} loading="lazy" className="rounded-lg border border-default bg-surface" style={{ width: Number(w), height: 640, transform: `scale(${zoom})`, transformOrigin: "0 0" }} />}
      </div>
    </div>
  );
}
