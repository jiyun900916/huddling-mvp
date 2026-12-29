"use client";
/**
 * 🎞️ 대문 01 필름통 · 묶음 보기 체험 (2026-12-27 사용자: "대문에도 필름통이랑 묶음보기 활용 방법을 만들었으면")
 * - 두 보기를 나란히 나눠 둘 다 보여 주고, 제목 위 알약 이름표로 무엇의 설명인지 알려요 (2026-12-27 사용자)
 * - 줄 보기: 프로젝트마다 필름 한 줄 (밀어서 훑기 · 필름통에 보일 것 · 색) / 묶음 보기: 프로젝트마다 카드 한 장 (표지 네 가지 · 보이는 위치)
 * - 누르는 곳마다 앱과 똑같이 (2026-12-27 사용자): 필름 안 사진 = 크게 보기 · 필름통/카드 = 프로젝트 열기 · 연필 = 이름표 고치기 · ⋮(폰은 꾹) = 카드 메뉴
 * - 필름통 · 필름 띠는 실제 부품(Film.tsx)을 그대로 써요. 카드 모양은 DrawerBundles의 Cover와 같게
 */
import { useEffect, useEffectEvent, useRef, useState, type ReactNode, type RefObject } from "react";
import PencilMark from "./PencilMark";
import { FilmCan, FilmCanister, FilmStrip, spotColor } from "./Film";
import Icon, { type IconName } from "./Icon";
import { useAutoPlay } from "./LandingDemos";
import { InfoList, InfoRow, StatusText } from "./ProjectInfo";
import { BTN_MAIN_SM, BTN_TEXT, FIELD, GROUP_TITLE, POPOVER, chip } from "./ui";
import { FIT_NONE, placesOf, useCoverFit } from "@/lib/coverFit";
import { pickRing } from "@/lib/softColor";
import { holdHandlers } from "./hold";

type Demo = { key: string; name: string; color: string; photos: string[] };
const PROJECTS: Demo[] = [
  { key: "moru", name: "모루 커피", color: "#3f7f63", photos: ["04", "01", "03", "02", "10", "06", "05", "08", "12", "07", "13", "09", "14", "11", "15", "16", "17", "18", "19", "20"] },
  { key: "bun", name: "소금빵집", color: "#d2574b", photos: ["02", "01", "03", "05", "07", "04", "06", "08"] },
  { key: "yeobaek", name: "여백 매거진", color: "#b98a5e", photos: ["03", "01", "02", "04", "06", "10", "11", "08"] },
];
/** 고르는 것 하나: 이름 · 언제 쓰는지 · 어떻게 보이는지 (2026-12-27 사용자: "경우의 수를 다 보여주고 설명도") */
type Way = { name: ReactNode; when: string; how: string };
/** 첫 필름통에 보일 것 — 한 필름통이 고른 대로 바뀌어요 (2026-12-27 사용자: "한 가지 시안에서 변화하는 걸") */
const SHAPES: Way[] = [
  { name: "이름만", when: "깔끔하게 보고 싶을 때", how: "이름이 크게 보여요." },
  { name: "이름 + 설명", when: "이름이 비슷한 프로젝트가 많을 때", how: "설명에 보일 것을 하나씩 켜고 꺼 보세요." },
  { name: "그림 + 이름 + 설명", when: "그림으로 빨리 찾고 싶을 때", how: "대표 사진 아래에 고른 설명이 보여요." },
];
const MADE = "/samples/tide/card.webp"; // [새로 만들기]로 올린 표지
/** 필름통 설명에 보일 것 — 앱의 [필름통에 보일 것]과 같은 다섯 가지 (2026-12-27 사용자: "설명에서 확인할 수 있는 부분이 더 다양하잖아") */
const FACTS: { key: string; name: string; label: string; show: ReactNode }[] = [
  { key: "status", name: "진행 상태", label: "상태", show: <StatusText status="doing" /> },
  { key: "period", name: "기간", label: "기간", show: "3.02 – 4.10" },
  { key: "who", name: "담당자", label: "담당", show: "민지, 준호" },
  { key: "count", name: "자료 수", label: "자료", show: `${PROJECTS[0].photos.length}개` },
  { key: "note", name: "설명", label: "설명", show: "따뜻한 동네 로스터리" },
];
/** 첫 묶음 카드의 표지 — 앱의 [⋮] 메뉴에 있는 네 가지 그대로 (DrawerBundles.tsx) */
const LAST = <span className="max-sm:hidden">최근 </span>;
const COVERS: Way[] = [
  { name: <>{LAST}1장</>, when: "새 자료를 자주 담을 때", how: "가장 최근 사진이 저절로 표지가 돼요." },
  { name: <>{LAST}4장<span className="max-sm:hidden"> 모음</span></>, when: "여러 분위기를 한눈에 볼 때", how: "담은 사진 수에 맞춰 칸이 나뉘어요." },
  { name: "사진 고르기", when: "대표 사진을 정해 둘 때", how: "프로젝트에 담은 사진 중에서 골라요." },
  { name: "새로 만들기", when: "표지를 따로 꾸미고 싶을 때", how: "새 썸네일을 넣어요. 자료에는 안 들어가요." },
];
/** 모음 표지: 담은 사진 수에 따라 나뉘는 모양 */
const COUNTS = [2, 3, 4];
/** 카드에 마우스를 올리면 보이는 것 (앱의 [미리보기에 보일 것]) */
const PEEKS: { name: string; show: ReactNode; light: ReactNode }[] = [
  { name: "사진 메모", show: <><span className="truncate">노을 색을 포인트로</span><span className="truncate">글씨는 붓 느낌으로</span></>, light: <><span className="block">노을 색을 포인트로</span><span className="block">글씨는 붓 느낌으로</span></> },
  { name: "내 설명", show: <InfoList dark><InfoRow name="상태"><StatusText status="wrap" dark /></InfoRow><InfoRow name="기간">8.06 – 8.08</InfoRow><InfoRow name="담당">민지, 준호</InfoRow><InfoRow name="설명">여름 해변 축제 홍보물</InfoRow></InfoList>, light: <InfoList><InfoRow name="상태"><StatusText status="wrap" /></InfoRow><InfoRow name="기간">8.06 – 8.08</InfoRow><InfoRow name="담당">민지, 준호</InfoRow><InfoRow name="설명">여름 해변 축제 홍보물</InfoRow></InfoList> },
];
const FOUR = 1, CHOOSE = 2, UPLOAD = 3;
/** 새로 들어온 것이 접혀 있다가 펼쳐져요 */
const GROW = "film-grow shrink-0 overflow-hidden";
/** 묶음 보기의 프로젝트: 따로 만든 썸네일이 있는 바닷빛 문화축제를 맨 앞에 (2026-12-27 사용자) */
const CARDS: Demo[] = [{ key: "tide", name: "바닷빛 문화축제", color: "#1b8fae", photos: ["02", "07", "01", "06", "15", "04", "08", "10"] }, PROJECTS[1], PROJECTS[2]];
const src = (p: Demo, f: string) => `/samples/${p.key}/${f}.webp`;
/** 직접 고르는 필름통 색 (첫 프로젝트) — 모루 커피의 브랜드 색 */
const COLORS: [string, string | null][] = [["기본", null], ["딥그린", "#19382C"], ["선셋", "#E56926"], ["크림", "#FAF1DD"]];

const MENU_TITLE = "px-3 pb-1 pt-2 text-xs text-tertiary";
const MENU_ITEM = "flex min-h-9 w-full items-center justify-between rounded-lg px-3 text-left text-sm text-primary outline-none hover:bg-hover focus:bg-muted pointer-coarse:min-h-11";
/** 누르면 커지는 사진 */
const PIC = "block shrink-0 rounded-lg outline-none transition-[filter] hover:brightness-95 focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-1";
const TURN = "grid size-11 shrink-0 place-items-center rounded-full text-primary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus";
const TAB = (on: boolean) =>
  `flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-4 text-body outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus ${on ? "bg-selected font-semibold text-selected" : "text-secondary hover:bg-hover"}`;
export const LAYER = (on: boolean) =>
  `col-start-1 row-start-1 min-w-0 transition-[opacity,transform] duration-700 motion-reduce:transition-none ${on ? "" : "pointer-events-none translate-y-2 opacity-0"}`;

function Photo({ p, f, className = "" }: { p: Demo; f: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- 예시 사진
  return <img src={src(p, f)} alt="" loading="lazy" draggable={false} className={`object-cover ${className}`} />;
}

/** 판 머리: 알약 이름표 + 제목 */
export function PanelHead({ icon, tag, title }: { icon: IconName; tag: string; title: string }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-800 px-3 py-1 text-sm font-semibold text-on-action">
        <Icon name={icon} /> {tag}
      </span>
      <h3 className="break-keep text-[22px] font-bold leading-[1.3] tracking-[-0.04em] text-primary sm:text-[28px]">{title}</h3>
    </div>
  );
}

/** 라디오 버튼 한 줄 (하나만 고르기 · 화살표 키로도) */
export function Radios({ label, name, items, at, onPick, className = "" }: { label: string; name: string; items: readonly ReactNode[]; at: number; onPick: (i: number) => void; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={`flex items-center gap-x-5 pl-2 ${className}`}>
      {items.map((item, i) => (
        <label key={i} className={`flex min-h-11 min-w-11 cursor-pointer items-center gap-2 whitespace-nowrap text-body max-sm:gap-1.5 max-sm:text-sm ${at === i ? "font-semibold text-selected" : "text-secondary hover:text-primary"}`}>
          <input type="radio" name={name} checked={at === i} onChange={() => onPick(i)} className="size-[18px] shrink-0 cursor-pointer accent-selected outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2" />
          <span>{item}</span>
        </label>
      ))}
    </div>
  );
}

/** 묶음 카드: 뒷종이 두 장 + 표지 + 색 띠 */
function Card({ p, color, own, four, face, y = 50, side, peek, stay, onOpen, onHold }: { p: Demo; color: string; own: boolean; four: number; face?: string; y?: number; side?: boolean; peek?: ReactNode; stay?: boolean; onOpen: (at: HTMLElement) => void; onHold?: () => void }) {
  const paper = "absolute inset-0 rounded-xl border border-default";
  return (
    <button type="button" {...(onHold && holdHandlers(onHold))} onContextMenu={onHold && ((e) => { e.preventDefault(); onHold(); })} onClick={(e) => onOpen(e.currentTarget)} aria-label={`${p.name} 열기`} className="group block w-full rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-4">
      <span className="relative block aspect-[4/3]">
        <span aria-hidden className={`${paper} translate-x-[6px] translate-y-1 rotate-[5deg]`} style={{ background: `${color}55` }} />
        <span aria-hidden className={`${paper} bg-white -translate-x-1 translate-y-1 -rotate-[3deg]`} />
        <span className="absolute inset-0 overflow-hidden rounded-xl border border-default bg-muted transition-transform group-hover:-translate-y-0.5 motion-reduce:transition-none">
          {/* eslint-disable-next-line @next/next/no-img-element -- 예시 사진 */}
          <img src={face ?? src(p, p.photos[0])} alt="" draggable={false} style={{ objectPosition: side ? `${y}% 50%` : `50% ${y}%` }} className="absolute inset-0 size-full object-cover transition-[object-position] duration-500 motion-reduce:transition-none" />
          <span aria-hidden className={`absolute inset-0 grid grid-cols-2 grid-rows-2 gap-0.5 bg-white transition-opacity duration-500 motion-reduce:transition-none ${four ? "" : "opacity-0"}`}>
            {p.photos.slice(0, four || 4).map((f, i) => <Photo key={f} p={p} f={f} className={`size-full min-h-0 ${four === 2 || (four === 3 && i === 0) ? "row-span-2" : ""}`} />)}
          </span>
          {peek && (
            <span aria-hidden data-peek className={`absolute inset-x-0 bottom-0 flex flex-col bg-inverse/85 py-2.5 pl-4 pr-3 text-xs leading-relaxed text-white transition-opacity motion-reduce:transition-none ${stay ? "" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}>
              {peek}
            </span>
          )}
          <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: spotColor(color, own) }} />
        </span>
      </span>
      <span className="mt-6 flex items-center gap-1.5 text-sm">
        <span aria-hidden className="size-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: color }} />
        <span className="min-w-0 truncate font-semibold text-primary">{p.name}</span>
        <span className="shrink-0 text-tertiary">{p.photos.length}</span>
      </span>
    </button>
  );
}

/** 앱에서 설정할 수 있는 것 전부 (2026-12-27 사용자: "할 수 있는 게 많은데 설명이 잘 안 돼 있거든")
 *  where = 앱 어디에서 바꾸는지. 기능을 바꾸면 여기도 고쳐요 (DrawerShelves · DrawerBundles · ProjectInfo) */
export type Can = { name: string; text: string; where: ReactNode };
const PEN = <><span className="max-sm:hidden">필름통의 연필</span><span className="sm:hidden">펼치기 → 이름 옆 연필</span></>;
const DOTS = (then: string) => <><span className="pointer-coarse:hidden">카드 메뉴</span><span className="hidden pointer-coarse:inline">카드 꾹 누르기</span> → {then}</>;
/** 누르는 곳마다 다른 동작 (2026-12-27 사용자: "필름 안에 있는 걸 누르면 확대, 필름통을 누르면 프로젝트") */
type Tap = { icon: IconName; name: ReactNode; text: ReactNode };
const ROW_TAPS: Tap[] = [
  { icon: "image", name: "필름 안 사진", text: "그 자료가 크게 보여요." },
  { icon: "filmCan", name: "필름통", text: "프로젝트가 열려요." },
  { icon: "edit", name: "연필", text: "이름표의 이름, 색, 보일 것을 고쳐요." },
];
const CARD_TAPS: Tap[] = [
  { icon: "book", name: "카드", text: "프로젝트가 열려요." },
  { icon: "dotsV", name: <><span className="pointer-coarse:hidden">카드 메뉴</span><span className="hidden pointer-coarse:inline">카드 꾹 누르기</span></>, text: "표지와 미리보기를 바꾸는 메뉴가 열려요." },
  { icon: "eye", name: <><span className="pointer-coarse:hidden">마우스 올리기</span><span className="hidden pointer-coarse:inline">메뉴 맨 위</span></>, text: "사진 메모나 내 설명이 보여요." },
];
const ROW_CANS: Can[] = [
  { name: "필름통에 보일 것", text: "대표 사진 · 진행 상태 · 기간 · 담당자 · 설명 · 자료 수에서 골라요. 모두 끄면 이름만 크게 보여요.", where: PEN },
  { name: "필름통 색", text: "프로젝트마다 색을 정해 두면 이름을 읽기 전에 알아봐요.", where: PEN },
  { name: "펼치기", text: "한 줄로 넘기던 사진을 한 화면에 모두 펼쳐요.", where: "줄 오른쪽 위" },
  { name: "메모 보기", text: "사진마다 남긴 메모를 사진과 함께 봐요.", where: "줄 오른쪽 위" },
  { name: "종류 고르기", text: "레퍼런스 · 시안 · 최종본 · 문서에서 볼 것만 남겨요.", where: "줄 오른쪽 위 필터" },
  { name: "맨 위에 고정", text: "자주 여는 프로젝트를 늘 맨 위에 둬요.", where: "이름 옆 핀" },
];
const CARD_CANS: Can[] = [
  { name: "자동 표지", text: "최근 1장이나 최근 4장 모음. 새 자료를 담으면 표지도 따라 바뀌어요.", where: DOTS("표지") },
  { name: "썸네일: 사진 고르기", text: "프로젝트에 담은 사진 중에서 한 장을 골라요.", where: DOTS("썸네일 바꾸기") },
  { name: "썸네일: 새로 만들기", text: "표지용 이미지를 새로 만들어 넣어요. 홈 카드에만 보이고 자료에는 안 들어가요.", where: DOTS("썸네일 바꾸기") },
  { name: "보이는 위치", text: "사진 모양에 따라 위아래나 좌우로 맞추거나, 직접 끌어서 맞춰요.", where: DOTS("보이는 위치") },
  { name: "미리보기", text: "카드에 마우스를 올리면 사진 메모나 내 설명이 보여요. 폰은 메뉴 맨 위에 나와요.", where: DOTS("미리보기에 보일 것") },
  { name: "프로젝트 정보", text: "이름과 색, 진행 상태, 기간, 담당자, 설명을 고쳐요.", where: DOTS("프로젝트 정보") },
  { name: "종류 고르기", text: "레퍼런스 · 시안 · 최종본 · 문서에서 볼 것만 남겨요.", where: "이름 줄 오른쪽 필터" },
  { name: "맨 앞에 고정", text: "자주 여는 프로젝트를 늘 맨 앞에 둬요.", where: "이름 옆 핀" },
];

/** 누르면 어떻게 되는지 세 가지 */
function Taps({ items }: { items: Tap[] }) {
  return (
    <div className="border-t border-subtle px-2 pt-6 sm:pt-8">
      <h4 className="text-body font-bold text-primary">눌러 보세요</h4>
      <ul className="mt-4 grid gap-x-10 gap-y-4 sm:grid-cols-3">
        {items.map((t) => (
          <li key={t.icon} className="flex gap-3 break-keep">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-selected text-selected"><Icon name={t.icon} /></span>
            <span className="min-w-0 text-sm leading-relaxed text-secondary"><b className="block font-semibold text-primary">{t.name}</b>{t.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 떠 있는 창 (연필 · ⋮): Esc나 바깥을 누르면 닫히고, 초점은 연 버튼으로 */
function Sheet({ label, menu, auto, className, onClose, children }: { label: string; menu?: boolean; auto?: boolean; /* 저절로 열림: 초점을 옮기지 않아요 */ className: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(onClose);
  const isAuto = useEffectEvent(() => !!auto);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    const el = ref.current;
    // 사파리는 누른 버튼에 초점을 안 줘요 → 같은 판의 보이는 여는 버튼으로
    const opener = [...(el?.closest("[data-panel]")?.querySelectorAll<HTMLElement>("[data-sheet-open]") ?? [])].find((b) => b.getClientRects().length && !b.closest("[inert]"));
    const quiet = isAuto();
    if (!quiet) el?.querySelector<HTMLElement>("button, input")?.focus({ preventScroll: true });
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !el?.contains(e.target as Node) && !(e.target as Element).closest?.("[data-sheet-open]")) close();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", away);
      if (el?.contains(document.activeElement) || (!quiet && document.activeElement === document.body)) (from && from !== document.body ? from : opener)?.focus({ preventScroll: true });
    };
  }, []);
  return <div ref={ref} role={menu ? "menu" : "dialog"} aria-label={label} className={`absolute z-30 ${POPOVER} ${className}`}>{children}</div>;
}

/** 필름통 색 네 가지 */
function Swatches({ label, base, at, onPick }: { label: string; base: string; at: number; onPick: (i: number) => void }) {
  const light = (hex: string | null | undefined) => !!hex && [1, 3, 5].every((k) => parseInt(hex.slice(k, k + 2), 16) > 200); // 흰 바탕에 묻히는 색만 테두리
  const fill = (hex: string | null | undefined) => hex ?? `color-mix(in oklab, ${base} 26%, white)`;
  return (
    <div role="group" aria-label={label} className="flex items-center">
      {COLORS.map(([name, hex], i) => (
        <button key={name} type="button" aria-label={name} title={name} aria-pressed={at === i} onClick={() => onPick(i)} className="grid size-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus">
          {/* 색과 고른 표시를 SVG 한 장에: 겹쳐 그리면(바탕 + 그림자 선 + 흰 띠) 가장자리가 자글거리고 가운데도 어긋나요 (2026-12-28 사용자) */}
          <svg aria-hidden viewBox="0 0 40 40" className="size-10">
            <circle cx="20" cy="20" r="13" style={{ fill: fill(hex) }} />
            {at === i ? <circle cx="20" cy="20" r="17.5" fill="none" strokeWidth="1.5" style={{ stroke: pickRing(hex ?? base) }} /> : light(hex) && <circle cx="20" cy="20" r="12.25" fill="none" stroke="#000" strokeOpacity="0.16" strokeWidth="1.5" />}
          </svg>
        </button>
      ))}
    </div>
  );
}

/** 고친 칸 ↔ 필름통에서 바뀐 곳 (2026-12-27 사용자: "모션으로 어떤 부분 바뀌는 건지 알려 줘야"). 반짝임은 globals.css [data-part] */
type Part = "pen" | "name" | "info" | "photo" | "color";
const PART_NOTE: Record<Part, [string, string]> = {
  pen: ["연필", "이름표를 고치는 창이 열려요."],
  name: ["이름", "필름통에 적힌 이름이 바뀌어요."],
  info: ["보일 것", "이름표 안의 설명이 늘거나 줄어요."],
  photo: ["대표 사진", "이름표 맨 위에 그림이 보여요."],
  color: ["색", "필름통 전체 색이 바뀌어요."],
};
const ROW = (on: boolean) => `-mx-2 rounded-lg px-2 py-1.5 transition-colors duration-500 ease-in-out ${on ? "bg-hover" : ""}`;
/** 칸 이름 + 지금 무엇이 바뀌었는지 */
function RowName({ name, part, now }: { name: string; part: Part[]; now?: Part | null }) {
  const on = now && part.includes(now) ? now : null;
  return (
    <span className="flex min-h-5 items-center gap-2">
      <span className={GROUP_TITLE}>{name}</span>
      {on && <span className="min-w-0 truncate text-xs font-semibold text-selected">{PART_NOTE[on][1]}</span>}
    </span>
  );
}

/** ✏️ 프로젝트 정보 (줄여서): 이름 · 보일 것 · 색. 고치면 바로 보여요 */
function InfoSheet({ name, onName, auto, part, className, onClose, children }: { auto?: boolean; part?: Part | null; name: string; onName: (v: string) => void; className: string; onClose: () => void; children?: ReactNode }) {
  return (
    <Sheet label="프로젝트 정보" auto={auto} className={`flex flex-col gap-3 !p-4 ${className}`} onClose={onClose}>
      <label className={`flex flex-col gap-1.5 ${ROW(part === "name")}`}>
        <RowName name="이름" part={["name"]} now={part} />
        <input value={name} maxLength={16} onChange={(e) => onName(e.target.value)} className={`${FIELD} min-h-11 w-full px-3`} />
      </label>
      {children}
      <button type="button" onClick={onClose} className={`${BTN_MAIN_SM} min-h-11 self-end`}>완료</button>
    </Sheet>
  );
}

export function Cans({ items, title = "설정할 수 있는 것", at = "바꾸는 곳" }: { items: Can[]; title?: string; at?: string }) {
  return (
    <div className="border-t border-subtle px-2 pb-2 pt-6 sm:pt-8">
      {title && <h4 className="mb-4 text-body font-bold text-primary">{title}</h4>}
      <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((c) => (
          <div key={c.name} className="break-keep">
            <dt className="pl-2.5 text-sm font-semibold text-primary"><PencilMark>{c.name}</PencilMark></dt>
            <dd className="mt-2 text-sm leading-relaxed text-secondary">{c.text}</dd>
            <dd className="mt-1 text-caption text-tertiary">{at}: {c.where}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** 한 보기의 판: 알약 이름표 → 제목 → 고르는 칸 → 모습 → 설명. 필름통이나 카드를 누르면 그 자리에서 프로젝트가 열려요 */
function Panel({ box, list, icon, tag, title, tools, note, look, wide, cans, taps, sheet, onEdit, children }: {
  box: RefObject<HTMLDivElement | null>;
  list: Demo[];
  icon: IconName;
  tag: string;
  title: string;
  tools: ReactNode;
  note: ReactNode;
  look: (i: number) => { own: boolean; color: string };
  cans: Can[]; // 설정할 수 있는 것
  taps: Tap[]; // 누르면 어떻게 되는지
  sheet?: ReactNode; // 떠 있는 창 (연필 · ⋮)
  onEdit?: () => void; // 폰: 첫 프로젝트를 열었을 때 이름 옆 연필
  wide?: boolean; // 열었을 때 사진을 납작하게 (낮은 판)
  children: (open: (i: number, at: HTMLElement) => void, zoom: (i: number, n: number, at: HTMLElement) => void) => ReactNode;
}) {
  const [opened, setOpened] = useState<number | null>(null);
  const back = useRef<HTMLButtonElement>(null);
  const [from, setFrom] = useState<HTMLElement | null>(null); // 누른 필름통 · 카드 — 돌아오면 초점도 거기로 (사파리는 눌러도 초점을 안 줘서 직접 기억해요)
  // 🔍 크게 보기: 몇 번째 프로젝트의 몇 번째 사진. 프로젝트를 연 채로 눌렀으면 돌아가기도 거기로
  const [big, setBig] = useState<{ i: number; n: number; at: HTMLElement } | null>(null);
  const busy = big !== null || opened !== null;
  useEffect(() => {
    if (busy) back.current?.focus({ preventScroll: true });
  }, [busy]);
  const close = () => {
    const to = big ? big.at : from;
    if (big) setBig(null);
    else setOpened(null);
    requestAnimationFrame(() => to?.focus({ preventScroll: true }));
  };
  const turn = (by: number) => setBig((b) => b && { ...b, n: (b.n + by + list[b.i].photos.length) % list[b.i].photos.length });
  // 사파리는 누른 버튼에 초점을 안 줘서, 열려 있는 동안 화면 전체에서 키를 받아요
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (sheet || (e.target as Element).closest?.("input, [role=dialog], [role=menu]")) return;
    if (e.key === "Escape") close();
    if (big && e.key === "ArrowLeft") turn(-1);
    if (big && e.key === "ArrowRight") turn(1);
  });
  useEffect(() => {
    if (!busy) return;
    const key = (e: KeyboardEvent) => onKey(e);
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [busy]);
  const now = opened === null ? null : list[opened];
  const at = big ? big.i : opened;
  const shown = at === null ? null : list[at];
  return (
    <div data-panel className="flex w-full max-w-[1000px] flex-col gap-5 rounded-3xl bg-surface p-4 pt-8 sm:gap-6 sm:p-8 sm:pt-10">
      {/* 저절로 움직이기는 이 부분이 보일 때만 (폰에서는 아래 설명까지 넣으면 판이 화면보다 길어요) */}
      <div ref={box} className="flex flex-col gap-5 sm:gap-6">
      <PanelHead icon={icon} tag={tag} title={title} />
      <div className={`flex min-h-11 flex-col justify-center ${wide ? "" : "sm:min-h-[98px]"}`}>{/* 고르는 칸이 두 줄인 판은 열어도 같은 높이 */}
        {shown ? (
          <div className="flex min-h-11 items-center justify-between gap-4">
            <button ref={back} type="button" onClick={close} className={`${BTN_TEXT} min-h-11`}>‹ 돌아가기</button>
            <div className="flex min-w-0 items-center gap-1">
              <p role="status" className="flex min-w-0 items-center gap-2 text-body font-semibold text-primary">
                <FilmCan {...look(at!)} size="sq" /> <span className="truncate">{shown.name}</span>
                <span className="shrink-0 font-normal text-tertiary">{big ? `${big.n + 1} / ${shown.photos.length}` : shown.photos.length}</span>
              </p>
              {onEdit && !big && at === 0 && (
                <button type="button" data-sheet-open onClick={onEdit} aria-label={`${shown.name} 정보 수정`} className="grid size-11 place-items-center rounded-full text-secondary outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus sm:hidden"><Icon name="edit" /></button>
              )}
            </div>
          </div>
        ) : tools}
      </div>
      {/* 두 모습을 같은 자리에 겹쳐 둬서 열어도 높이가 그대로예요 */}
      <div className="relative">
      {sheet}
      <div className="grid overflow-hidden px-2 py-1">
        <div inert={busy} className={LAYER(!busy)}>
          {children((i, at) => {
            setFrom(at);
            setOpened(i);
          }, (i, n, at) => setBig({ i, n, at }))}
        </div>
        <div inert={!now || !!big} className={LAYER(!!now && !big)}>
          <div className={`grid gap-2 ${(now?.photos.length ?? 0) > 8 ? "mx-auto w-full max-w-[316px] grid-cols-5 sm:max-w-none sm:grid-cols-7" : "grid-cols-4 sm:gap-3"}`}>
            {now?.photos.map((f, n) => (
              <button key={now.key + f} type="button" onClick={(e) => setBig({ i: opened!, n, at: e.currentTarget })} aria-label={`${now.name} 사진 ${n + 1} 크게 보기`} className={PIC}>
                <Photo p={now} f={f} className={`aspect-square w-full rounded-lg ${wide ? "sm:aspect-[16/9]" : "sm:aspect-[4/3]"}`} />
              </button>
            ))}
          </div>
        </div>
        <div inert={!big} className={`relative ${LAYER(!!big)}`}>
          {big && (
            <div className="absolute inset-0 flex items-center justify-between gap-2">
              <button type="button" onClick={() => turn(-1)} aria-label="이전 사진" className={TURN}><Icon name="prev" /></button>
              {/* eslint-disable-next-line @next/next/no-img-element -- 예시 사진 */}
              <img src={src(list[big.i], list[big.i].photos[big.n])} alt={`${list[big.i].name} 사진 ${big.n + 1}`} draggable={false} className="h-full min-w-0 flex-1 object-contain" />
              <button type="button" onClick={() => turn(1)} aria-label="다음 사진" className={TURN}><Icon name="next" /></button>
            </div>
          )}
        </div>
      </div>
      </div>
      <p className="min-h-12 break-keep text-center text-sm leading-relaxed text-secondary sm:min-h-6">{big ? "앱에서는 여기서 메모를 남기고 공유할 수 있어요." : now ? "모은 자료가 한곳에 펼쳐져요. 사진을 누르면 크게 보여요." : note}</p>
      </div>
      <Taps items={taps} />
      <Cans items={cans} />
    </div>
  );
}

const wide = () => matchMedia("(min-width: 640px)").matches;

/** 줄 보기: 필름 밀기 · 필름통에 보일 것 · 필름통 색 */
export function RowsDemo() {
  const [shape, setShape] = useState(0);
  const [facts, setFacts] = useState<string[]>(["note"]); // 설명에 보일 것
  const flip = (key: string) => {
    const next = shape === 0 ? [key] : facts.includes(key) ? facts.filter((k) => k !== key) : [...facts, key];
    setFacts(next.length ? next : ["note"]); // 모두 끄면 앱처럼 이름만 크게 · 다음엔 설명부터
    if (!next.length && shape === 1) setShape(0);
    else if (shape === 0) setShape(1);
  };
  const [tint, setTint] = useState(0);
  const [name, setName] = useState(PROJECTS[0].name);
  const [pen, setPen] = useState(false); // ✏️ 연필 창
  const [auto, setAuto] = useState(false); // 저절로 열린 창
  const [mark, setMark] = useState<{ part: Part; beat: number } | null>(null); // 방금 바뀐 곳 (beat: 같은 곳이 또 바뀌어도 다시 반짝이게)
  const show = (part: Part) => setMark((m) => ({ part, beat: (m?.beat ?? 0) + 1 }));
  const openPen = (on: boolean, self = false) => {
    setPen(on);
    setAuto(self);
    if (!on || !self) setMark(null);
  };
  const rename = (v: string) => { setName(v); show("name"); };
  const paint = (i: number) => { setTint(i); if (pen) show("color"); };
  const list = PROJECTS.map((p, i) => (i ? p : { ...p, name: name.trim() || "이름" }));
  const film = useRef<HTMLDivElement>(null);
  const slide = (left: number) => film.current?.scrollTo({ left, behavior: "smooth" });
  // ▶ 필름 밀기 → 설명 → 그림 → 색. 직접 누르면 멈춰요
  const box = useAutoPlay<HTMLDivElement>([
    [0, () => { setShape(0); setFacts(["note"]); setTint(0); setName(PROJECTS[0].name); openPen(false); film.current?.scrollTo({ left: 0 }); }],
    [900, () => slide(320)],
    [1300, () => slide(0)],
    // ✏️ 연필 → 이름 → 보일 것 → 그림 → 색: 고친 칸과 바뀐 곳이 함께 반짝여요. 폰은 연필이 프로젝트 안에 있어서 색만
    [900, () => wide() && show("pen")],
    [900, () => wide() && openPen(true, true)],
    ...[" ", " 리", " 리뉴", " 리뉴얼"].map((x, i): [number, () => void] => [i ? 160 : 900, () => wide() && rename(PROJECTS[0].name + x)]),
    [1500, () => { setShape(1); setFacts(["note"]); show("info"); }],
    [1000, () => { setFacts(["status", "note"]); show("info"); }],
    [1000, () => { setFacts(["status", "period", "note"]); show("info"); }],
    [1500, () => { setShape(2); show("photo"); }],
    [1700, () => { setTint(1); show("color"); }],
    [1200, () => { setTint(2); show("color"); }],
    [1800, () => openPen(false)],
  ]);
  const lookOf = (i: number) => ({ own: i === 0 && tint > 0, color: (i === 0 && COLORS[tint][1]) || PROJECTS[i].color });
  return (
    <Panel
      box={box}
      icon="rows"
      tag="줄 보기"
      list={list}
      taps={ROW_TAPS}
      onEdit={() => openPen(!pen)}
      sheet={pen && (
        <InfoSheet name={name} onName={rename} auto={auto} part={mark?.part} onClose={() => openPen(false)} className="inset-x-2 top-1 sm:left-[180px] sm:right-auto sm:w-[430px]">
          <div role="group" aria-label="필름통에 보일 것" className={`flex flex-col gap-1.5 max-sm:hidden ${ROW(mark?.part === "info" || mark?.part === "photo")}`}>
            <RowName name="필름통에 보일 것" part={["info", "photo"]} now={mark?.part} />
            <div className="flex flex-wrap gap-1.5">
              {[{ key: "photo", name: "대표 사진" }, ...FACTS].map((f) => {
                const on = f.key === "photo" ? shape === 2 : shape > 0 && facts.includes(f.key);
                return <button key={f.key} type="button" aria-pressed={on} onClick={() => { if (f.key === "photo") setShape(on ? 1 : 2); else flip(f.key); show(f.key === "photo" ? "photo" : "info"); }} className={`${chip(on)} border ${on ? "border-transparent" : "border-default"}`}>{f.name}</button>;
              })}
            </div>
          </div>
          <div className={`flex flex-col gap-1 ${ROW(mark?.part === "color")}`}>
            <RowName name="색" part={["color"]} now={mark?.part} />
            <Swatches label="이름표 색" base={PROJECTS[0].color} at={tint} onPick={paint} />
          </div>
        </InfoSheet>
      )}
      title="훑어볼 땐 필름처럼"
      cans={ROW_CANS}
      look={lookOf}
      tools={
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
          {/* 폰의 필름통은 좁아서 실제로도 이름만 보여요 → 고르는 칸도 넓은 화면에만 */}
          <Radios label="모루 커피 필름통에 보일 것" name="landing-film-shape" items={SHAPES.map((x) => x.name)} at={shape} onPick={setShape} className="max-sm:hidden" />
          <div className="flex items-center">
            <span aria-hidden className="mr-1 text-sm text-secondary">필름통 색</span>
            <Swatches label="모루 커피 필름통 색" base={PROJECTS[0].color} at={tint} onPick={setTint} />
          </div>
          <div role="group" aria-label="설명에 보일 것" className="flex w-full flex-wrap items-center gap-x-5 border-t border-subtle pl-2 pt-1 mt-1 max-sm:hidden">
            <span aria-hidden className="text-sm text-secondary">설명에 보일 것</span>
            {FACTS.map((f) => {
              const on = shape > 0 && facts.includes(f.key);
              return (
                <label key={f.key} className={`flex min-h-11 min-w-11 cursor-pointer items-center gap-2 whitespace-nowrap text-body ${on ? "font-semibold text-selected" : "text-secondary hover:text-primary"}`}>
                  <input type="checkbox" checked={on} onChange={() => flip(f.key)} className="size-[18px] shrink-0 cursor-pointer accent-selected outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2" />
                  {f.name}
                </label>
              );
            })}
          </div>
        </div>
      }
      note={
        mark?.part === "pen" || pen ? <><b className="font-semibold text-primary">{PART_NOTE.pen[0]}</b> · {PART_NOTE.pen[1]}</>
        : <>
          <span className="max-sm:hidden"><b className="font-semibold text-primary">{SHAPES[shape].when}</b> · {SHAPES[shape].how}</span>
          <span className="sm:hidden"><b className="block font-semibold text-primary">안에 든 자료까지 훑어볼 때</b>필름을 옆으로 밀면 사진이 더 나와요.</span>
        </>
      }
    >
      {(open, zoom) => (
        <div className="flex flex-col gap-3">
          {list.map((p, i) => (
            <div key={p.key} className={`flex ${i === 2 ? "max-sm:hidden" : i ? "" : "max-sm:min-h-[126px]"}`}>{/* 이름이 두 줄이 돼도 판 높이가 그대로 */}
              <div data-part={i === 0 ? mark?.part : undefined} data-beat={i === 0 && mark ? mark.beat % 2 : undefined} className="relative z-[1] flex [&_[data-film-can]]:transition-colors [&_[data-film-can]]:duration-500">
                <div className="flex"><FilmCanister
                    name={p.name}
                    {...lookOf(i)}
                    onOpen={(el) => open(i, el)}
                    {...(i === 0 ? { onEdit: () => openPen(!pen || auto), editLabel: "이름표 고치기", editOn: pen } : {})}
                    photo={i === 0 && shape === 2 && <div className={GROW}><Photo p={p} f="01" className="aspect-[16/9] w-full" /></div>}
                    info={i === 0 && shape > 0 && <div className={GROW}><InfoList>{FACTS.filter((f) => facts.includes(f.key)).map((f) => <InfoRow key={f.key} name={f.label}><span className="line-clamp-1">{f.show}</span></InfoRow>)}</InfoList></div>}
                  /></div>
              </div>
              <FilmStrip attached>
                <div ref={i === 0 ? film : undefined} role="group" aria-label={`${p.name} 사진 ${p.photos.length}장`} tabIndex={0} className={`${i === 0 ? "grid auto-cols-max grid-flow-col grid-rows-1 sm:grid-rows-2" : "flex"} gap-2 overflow-x-auto rounded outline-none [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-scrollbar]:hidden`}>
                  {p.photos.map((f, n) => (
                    // Tab은 줄마다 첫 사진만 (크게 본 뒤 ← → 로 넘겨요)
                    <button key={f} type="button" tabIndex={n ? -1 : 0} onClick={(e) => zoom(i, n, e.currentTarget)} aria-label={`${p.name} 사진 ${n + 1} 크게 보기`} className={PIC}><Photo p={p} f={f} className="size-24 rounded" /></button>
                  ))}
                </div>
              </FilmStrip>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

/** 묶음 보기: 표지 네 가지 · 담은 사진 수 · 보이는 위치 · 마우스 올리면 */
export function CardsDemo() {
  const [cover, setCover] = useState(0);
  const [chosen, setChosen] = useState("07"); // [사진 고르기]에서 고른 사진
  const [y, setY] = useState(50); // 표지에서 보이는 곳 (0 위 · 100 아래)
  const [count, setCount] = useState(4);
  const [peek, setPeek] = useState(0);
  const [peekOn, setPeekOn] = useState(false); // 고르면 마우스를 안 올려도 보여 줘요
  const [sheet, setSheet] = useState<"menu" | "info" | null>(null);
  const [moving, setMoving] = useState(false); // ✋ 직접 끌어서 맞추기
  const [name, setName] = useState(CARDS[0].name);
  const [tint, setTint] = useState(0);
  const list = CARDS.map((p, i) => (i ? p : { ...p, name: name.trim() || "이름" }));
  const grab = useRef<{ at: number; from: number } | null>(null);
  const face = cover < CHOOSE ? undefined : cover === CHOOSE ? src(CARDS[0], chosen) : MADE;
  const fit = useCoverFit(face ?? src(CARDS[0], CARDS[0].photos[0])); // 사진 모양에 따라 위아래 또는 좌우로
  const side = fit === "x";
  const places = placesOf(fit);
  const along = (e: { clientX: number; clientY: number }) => (side ? e.clientX : e.clientY);
  const pickCover = (i: number) => {
    setPeekOn(false);
    setMoving(false);
    setCount(4);
    setCover(i);
    setY(50); // 표지가 바뀌면 가운데로 (앱과 같게)
  };
  // ▶ 최근 1장 → 4장 모음 → 사진 고르기 → 새로 만들기. 직접 누르면 멈춰요
  const box = useAutoPlay<HTMLDivElement>([
    [0, () => { setSheet(null); setMoving(false); pickCover(0); }],
    [1400, () => pickCover(FOUR)],
    [1700, () => pickCover(CHOOSE)],
    [1700, () => pickCover(UPLOAD)],
  ]);
  const lookOf = (i: number) => ({ own: i === 0 && tint > 0, color: (i === 0 && COLORS[tint][1]) || CARDS[i].color });
  return (
    <Panel
      box={box}
      list={list}
      taps={CARD_TAPS}
      sheet={
        sheet === "info" ? (
          <InfoSheet name={name} onName={setName} onClose={() => setSheet(null)} className="inset-x-2 top-1 sm:left-6 sm:right-auto sm:w-80">
            <div className="flex flex-col gap-1">
              <span className={GROUP_TITLE}>색</span>
              <Swatches label="카드 색" base={CARDS[0].color} at={tint} onPick={setTint} />
            </div>
          </InfoSheet>
        ) : sheet === "menu" && (
          <Sheet menu label="카드 메뉴" className="left-6 top-14 w-60 !p-1 sm:left-[230px]" onClose={() => setSheet(null)}>
            <div className="hidden border-b border-subtle px-3 pb-2 pt-1.5 text-xs leading-relaxed text-secondary pointer-coarse:block">{PEEKS[peek].light}</div>
            <p className={MENU_TITLE}>미리보기에 보일 것</p>
            {PEEKS.map((x, i) => (
              <button key={x.name} type="button" role="menuitemradio" aria-checked={peek === i} onClick={() => { setPeek(i); setPeekOn(true); setSheet(null); }} className={MENU_ITEM}><span><Icon name={i ? "doc" : "memo"} /> {x.name}</span>{peek === i && <span aria-hidden>✓</span>}</button>
            ))}
            <button type="button" role="menuitem" onClick={() => setSheet("info")} className={MENU_ITEM}><span><Icon name="info" /> 프로젝트 정보</span></button>
            <p className={`${MENU_TITLE} mt-1 border-t border-subtle`}>표지</p>
            {["▢ 최근 1장", "▦ 최근 4장 모음"].map((x, i) => (
              <button key={x} type="button" role="menuitemradio" aria-checked={cover === i} onClick={() => { pickCover(i); setSheet(null); }} className={MENU_ITEM}>{x}{cover === i && <span aria-hidden>✓</span>}</button>
            ))}
            <button type="button" role="menuitem" onClick={() => { pickCover(CHOOSE); setSheet(null); }} className={MENU_ITEM}><span><Icon name="image" /> 썸네일 바꾸기</span></button>
            {cover !== FOUR && fit && (
              <>
                <p className={`${MENU_TITLE} mt-1 border-t border-subtle`}>보이는 위치</p>
                <div role="group" aria-label="보이는 위치" className="flex gap-1 px-2 pb-1">
                  {places.map(([x], i) => (
                    <button key={x} type="button" role="menuitemradio" aria-checked={y === i * 50} onClick={() => { setY(i * 50); setSheet(null); }} className={`min-h-9 flex-1 rounded-lg border text-sm outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:min-h-11 ${y === i * 50 ? "border-transparent bg-selected font-semibold text-selected" : "border-default text-primary hover:bg-hover"}`}>{x}</button>
                  ))}
                </div>
                <button type="button" role="menuitem" onClick={() => { setPeekOn(false); setMoving(true); setSheet(null); }} className={MENU_ITEM}><span><Icon name="move" /> 직접 끌어서 맞추기</span></button>
              </>
            )}
          </Sheet>
        )
      }
      icon="book"
      tag="묶음 보기"
      title="찾을 땐 카드처럼"
      cans={CARD_CANS}
      look={lookOf}
      wide
      tools={
              <div className="flex items-center justify-between gap-x-4">
                <Radios label="바닷빛 문화축제 표지" name="landing-film-cover" items={COVERS.map((c) => c.name)} at={cover} onPick={pickCover} className="max-sm:flex-wrap max-sm:gap-x-3 max-sm:pl-0" />
                {/* 마우스를 올려야 보이는 것이라 넓은 화면에만 */}
                <div role="group" aria-label="마우스를 올리면 보이는 것" className="flex shrink-0 items-center gap-1 max-lg:hidden">
                  <span aria-hidden className="mr-1 text-sm text-secondary">마우스 올리면</span>
                  {PEEKS.map((x, i) => (
                    <button key={x.name} type="button" aria-pressed={peek === i && peekOn} onClick={() => { setPeekOn(!(peek === i && peekOn)); setPeek(i); }} className={TAB(peek === i && peekOn)}>{x.name}</button>
                  ))}
                </div>
              </div>
      }
      note={moving ? "사진을 위아래로 끌어 보세요." : <><b className="font-semibold text-primary max-sm:block">{COVERS[cover].when}</b><span aria-hidden className="max-sm:hidden"> · </span>{COVERS[cover].how}</>}
    >
      {(open) => (
        <div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-x-8 px-2 pt-3 sm:grid-cols-3 sm:gap-x-12 sm:px-3">
            {list.map((p, i) => (
              <div key={p.key} className={`relative ${i === 2 ? "max-sm:hidden" : ""}`}>
                <Card p={p} {...lookOf(i)} four={i === 0 && cover === FOUR ? count : 0} peek={i || moving ? null : PEEKS[peek].show} stay={peekOn} face={i ? undefined : face} y={i ? 50 : y} side={!i && side} onOpen={(at) => open(i, at)} onHold={i ? undefined : () => setSheet("menu")} />
                {i === 0 && !moving && (
                  <button type="button" data-sheet-open aria-haspopup="menu" aria-expanded={sheet === "menu"} onClick={() => setSheet(sheet ? null : "menu")} aria-label={`${p.name} 메뉴`} title="카드 메뉴" className="absolute right-0 top-0 z-[2] grid size-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus pointer-coarse:sr-only">
                    <span aria-hidden className="grid size-7 place-items-center rounded-full bg-white text-sm text-primary shadow ring-1 ring-subtle">⋮</span>
                  </button>
                )}
                {i === 0 && moving && (
                  <div className="absolute inset-x-0 top-0 aspect-[4/3]">
                    <div
                      role="slider"
                      tabIndex={0}
                      ref={(el) => el?.focus({ preventScroll: true })}
                      aria-label="보이는 위치 맞추기"
                      aria-orientation={side ? "horizontal" : "vertical"}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(y)}
                      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); grab.current = { at: along(e), from: y }; }}
                      onPointerMove={(e) => { if (grab.current) setY(Math.min(100, Math.max(0, grab.current.from - (along(e) - grab.current.at)))); }}
                      onPointerUp={() => { grab.current = null; }}
                      onPointerCancel={() => { grab.current = null; }}
                      onKeyDown={(e) => {
                        const by = { ArrowUp: -10, ArrowDown: 10, ArrowLeft: -10, ArrowRight: 10 }[e.key];
                        if (by) { e.preventDefault(); setY(Math.min(100, Math.max(0, y + by))); }
                        if (e.key === "Enter" || e.key === "Escape") setMoving(false);
                      }}
                      className="absolute inset-0 cursor-grab touch-none rounded-xl outline-none ring-2 ring-focus active:cursor-grabbing"
                    />
                    <button type="button" onClick={() => setMoving(false)} className={`${BTN_MAIN_SM} absolute bottom-2 right-2 min-h-11`}>완료</button>
                  </div>
                )}
              </div>
            ))}
          </div>
          {/* 고른 표지에 따라 더 고르는 것 — 자리는 늘 남겨 둬서 카드가 움직이지 않아요 */}
          <div className="flex min-h-32 flex-wrap content-start items-center justify-between gap-x-4 gap-y-1 sm:min-h-12">
            {cover === CHOOSE && (
              <div role="group" aria-label="프로젝트에 담은 사진" className="flex flex-wrap items-center gap-1.5 max-sm:gap-1 max-[339px]:[&>button:nth-last-child(2)]:hidden max-[389px]:[&>button:last-child]:hidden">
                <span aria-hidden className="mr-1 text-sm text-secondary max-sm:w-full">프로젝트에 담은 사진</span>
                {CARDS[0].photos.slice(0, 6).map((f, i) => (
                  <button key={f} type="button" aria-label={`사진 ${i + 1}`} aria-pressed={chosen === f} onClick={() => { setChosen(f); setY(50); }} className={`size-11 overflow-hidden rounded-lg border-2 outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-1 ${chosen === f ? "border-selected" : "border-transparent hover:border-hover"}`}>
                    <Photo p={CARDS[0]} f={f} className="size-full rounded-md" />
                  </button>
                ))}
              </div>
            )}
            {cover === UPLOAD && (
              <p className="flex min-h-11 items-center gap-2 text-sm text-secondary">
                {/* eslint-disable-next-line @next/next/no-img-element -- 예시 사진 */}
                <img src={MADE} alt="" className="h-9 rounded-md" /> 새로 만들어 넣은 이미지
              </p>
            )}
            {cover === FOUR && (
              <div role="group" aria-label="담은 사진 수" className="flex items-center gap-1 sm:ml-auto">
                <span aria-hidden className="mr-1 text-sm text-secondary">담은 사진</span>
                {COUNTS.map((n) => (
                  <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)} className={`${TAB(count === n)} max-sm:px-3`}>{n === 4 ? "4장 이상" : `${n}장`}</button>
                ))}
              </div>
            )}
            {cover !== FOUR && (
              <div role="group" aria-label="보이는 위치" className="flex items-center gap-1 sm:ml-auto">
                <span aria-hidden={!!fit} className="mr-1 text-sm text-secondary">{fit ? "보이는 위치" : FIT_NONE}</span>
                {fit && places.map(([name], i) => (
                  <button key={name} type="button" aria-pressed={y === i * 50} onClick={() => setY(i * 50)} className={`${TAB(y === i * 50)} max-sm:px-3`}>{name}</button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}
