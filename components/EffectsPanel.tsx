"use client";

// ✨ 효과 칸 (2026-12-25 사용자 · 보드 채우기 2단계 · 아이콘화 같은 날)
// - 배경 없는 아이콘 한 줄 (2026-12-26 사용자 "투박하게" → B안): 누르면 켜고 꺼요
// - 이름은 제목 오른쪽에: PC = 올리면, 폰 = 누르면 잠깐 · 꾹 누르면 이름만. 줄이 넘치면(폰 · 도형 7개) 옆으로 밀어요
// - 켠 효과만 아래에 이름 + 설정이 펼쳐져요: 그림자(X · Y · 흐림 · 퍼짐 · 색 · 불투명도) · 흐림 정도 · 노이즈 · 텍스처 · 유리
// - 숫자는 Enter나 다른 곳을 누르면 적용 (되돌리기 한 번)
import { useEffect, useRef, useState } from "react";
import { START_GLASS, START_INNER, START_NOISE, START_SHADOW, START_TEXTURE, hasFx, type Effects, type Shadow } from "@/lib/effects";
import type { BoardItem } from "@/lib/types";
import { DropButton } from "./Dropper";
import { Num } from "./Num";
import { CAPTION, ICON_BTN, POPOVER } from "./ui";

type Key = keyof Effects;
const NAMES: [Key, string][] = [
  ["drop", "바깥쪽 그림자"],
  ["inner", "안쪽 그림자"],
  ["blur", "레이어 흐림"],
  ["backdrop", "배경 흐림"],
  ["noise", "노이즈"],
  ["texture", "텍스처"],
  ["glass", "유리"],
];
const START: Partial<Record<Key, Effects[Key]>> = { drop: START_SHADOW, inner: START_INNER, blur: 4, backdrop: 4, noise: START_NOISE, texture: START_TEXTURE, glass: START_GLASS };
/** 효과 아이콘 (20칸, 회색 선). 비슷한 짝은 그림으로 구별: 그림자 바깥 ↔ 안, 흐림 자체 ↔ 뒤 */
export const FX_ICON: Record<Key, React.ReactNode> = {
  drop: (
    <>
      <rect x="7" y="7" width="10" height="10" rx="1.5" className="fill-current opacity-30" stroke="none" />
      <rect x="3.5" y="3.5" width="10" height="10" rx="1.5" className="fill-white" />
    </>
  ),
  inner: (
    <>
      <rect x="3.5" y="3.5" width="13" height="13" rx="1.5" />
      <path d="M6 14V6h8" strokeWidth={3} className="opacity-30" />
    </>
  ),
  blur: <rect x="4" y="4" width="12" height="12" rx="1.5" strokeDasharray="2 2" />,
  backdrop: (
    <>
      <rect x="2.5" y="2.5" width="10" height="10" rx="1.5" strokeDasharray="2 2" />
      <rect x="7.5" y="7.5" width="10" height="10" rx="1.5" className="fill-white" />
    </>
  ),
  noise: (
    <>
      <rect x="3.5" y="3.5" width="13" height="13" rx="1.5" />
      {[[7, 7], [11, 6.5], [14, 9], [6.5, 11], [10, 10.5], [13, 13], [8, 14], [11.5, 14.5]].map(([x, y]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r="0.9" className="fill-current" stroke="none" />
      ))}
    </>
  ),
  texture: <path d="M4 4l2 1 2-1 2 1 2-1 2 1 2-1v2l-1 2 1 2-1 2 1 2-1 2H4l1-2-1-2 1-2-1-2 1-2z" />,
  glass: (
    <>
      <rect x="3.5" y="3.5" width="13" height="13" rx="2" />
      <path d="M6 10l4-4M6 14l8-8" className="opacity-60" />
    </>
  ),
};

const only = (lo: number, hi: number) => (n: number) => Math.min(hi, Math.max(lo, n));

export default function EffectsPanel({ items, onFx, inline }: { items: BoardItem[]; onFx: (fx: Effects | undefined) => void; inline?: boolean }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState<string | null>(null); // 지금 가리키는 효과 이름 (제목 오른쪽)
  const box = useRef<HTMLDivElement>(null);
  const fx: Effects = items[0]?.fx ?? {};
  const any = items.some((it) => hasFx(it.fx));
  const shape = items.every((it) => it.type === "shape"); // 바깥쪽 퍼짐은 도형만
  useEffect(() => {
    if (!open || inline) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open, inline]);
  const put = (patch: Partial<Effects>) => {
    const next = { ...fx, ...patch };
    (Object.keys(next) as Key[]).forEach((k) => next[k] === undefined && delete next[k]);
    onFx(hasFx(next) ? next : undefined);
  };
  const shadowRow = (k: "drop" | "inner", s: Shadow) => {
    const set = (p: Partial<Shadow>) => put({ [k]: { ...s, ...p } });
    return (
      <div className="grid grid-cols-2 gap-2">
        <Num label="X" face="X" value={s.x} onSet={(n) => set({ x: n })} />
        <Num label="Y" face="Y" value={s.y} onSet={(n) => set({ y: n })} />
        <div className={k === "inner" || shape ? "" : "col-span-2"}>
          <Num label="흐림" face="흐림" value={s.blur} onSet={(n) => set({ blur: Math.max(0, n) })} />
        </div>
        {(k === "inner" || shape) && <Num label="퍼짐" face="퍼짐" value={s.spread} onSet={(n) => set({ spread: n })} />}
        {/* 색은 작은 칸으로, 불투명도와 한 칸에 (2026-12-26) */}
        <div className="col-span-2 flex items-center gap-2">
          <label className="relative h-8 w-8 shrink-0 cursor-pointer rounded-lg ring-1 ring-black/10 focus-within:ring-2 focus-within:ring-focus" style={{ background: s.color }} title="그림자 색">
            <span className="sr-only">그림자 색</span>
            <input type="color" value={s.color} onChange={(e) => set({ color: e.target.value.toUpperCase() })} className="absolute -inset-1.5 h-11 w-11 cursor-pointer opacity-0" />
          </label>
          <DropButton was={s.color} what="그림자 색" onDrop={(d) => set({ color: d.hex })} className={ICON_BTN} />
          <div className="min-w-0 flex-1">
            <Num label="불투명도" face="◐" unit="%" value={s.alpha} onSet={(n) => set({ alpha: Math.min(100, Math.max(0, n)) })} />
          </div>
        </div>
      </div>
    );
  };
  const list = NAMES.filter(([k]) => shape || (k !== "texture" && k !== "glass"));
  const toggle = (k: Key, on: boolean) => put({ [k]: on ? undefined : START[k] });
  const settings = (k: Key, n: string) => (
    <>
      {(k === "drop" || k === "inner") && shadowRow(k, fx[k]!)}
      {k === "noise" && (
        <div className="grid grid-cols-2 gap-2">
          <Num label="노이즈 양" face="양" unit="%" value={fx.noise!.amount} onSet={(v) => put({ noise: { ...fx.noise!, amount: only(1, 100)(v) } })} />
          <Num label="알갱이 크기" face="크기" value={fx.noise!.size} onSet={(v) => put({ noise: { ...fx.noise!, size: only(1, 10)(v) } })} />
        </div>
      )}
      {k === "texture" && (
        <div className="grid grid-cols-2 gap-2">
          <Num label="텍스처 크기" face="크기" value={fx.texture!.size} onSet={(v) => put({ texture: { ...fx.texture!, size: only(1, 10)(v) } })} />
          <Num label="텍스처 세기" face="세기" value={fx.texture!.strength} onSet={(v) => put({ texture: { ...fx.texture!, strength: only(1, 40)(v) } })} />
        </div>
      )}
      {k === "glass" && (
        <div className="grid grid-cols-2 gap-2">
          <Num label="유리 흐림" face="흐림" value={fx.glass!.blur} onSet={(v) => put({ glass: { ...fx.glass!, blur: only(0, 100)(v) } })} />
          <Num label="가장자리 빛" face="빛" unit="%" value={fx.glass!.light} onSet={(v) => put({ glass: { ...fx.glass!, light: only(0, 100)(v) } })} />
          <Num label="흰빛" face="흰빛" unit="%" value={fx.glass!.tint} onSet={(v) => put({ glass: { ...fx.glass!, tint: only(0, 100)(v) } })} />
        </div>
      )}
      {(k === "blur" || k === "backdrop") && (
        <div className="flex flex-col gap-1">
          <Num label={`${n} 정도`} face="흐림" value={fx[k] as number} onSet={(v) => put({ [k]: Math.max(1, Math.min(100, v)) })} />
          {k === "backdrop" && <p className={CAPTION}>면이 반투명할 때 보여요</p>}
        </div>
      )}
    </>
  );
  const body = (
    <>
      <div>
        <div className="flex h-6 items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-primary">효과</h3>
          <span aria-hidden className={`truncate ${CAPTION}`}>{name}</span>
        </div>
        {/* 이름은 말풍선 대신 제목 오른쪽에 (옆으로 미는 줄 안에서는 말풍선이 잘려요) */}
        <div className="-mx-2 mt-1 flex overflow-x-auto overscroll-x-contain [scrollbar-width:none]">
          {list.map(([k, n]) => (
            <div key={k} className={`min-w-9 flex-1 ${list.length > 5 ? "pointer-coarse:min-w-12" : "pointer-coarse:min-w-11"}`} /* 7개면 끝 칸이 걸쳐 보여서 더 있는 걸 알아요 */>
              <FxToggle name={n} on={fx[k] !== undefined} icon={FX_ICON[k]} onToggle={() => toggle(k, fx[k] !== undefined)} onName={setName} />
            </div>
          ))}
        </div>
      </div>
      {/* 켠 효과만 이름과 설정을 펼쳐요 */}
      {list
        .filter(([k]) => fx[k] !== undefined)
        .map(([k, n]) => (
          <section key={k} aria-label={n} className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-medium text-primary">{n}</h4>
              <button type="button" onClick={() => toggle(k, true)} aria-label={`${n} 끄기`} className="-mr-1 grid h-8 w-8 place-items-center rounded-lg text-tertiary hover:bg-hover pointer-coarse:h-11 pointer-coarse:w-11">
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" aria-hidden>
                  <path d="M5 5l10 10M15 5L5 15" />
                </svg>
              </button>
            </div>
            {settings(k, n)}
          </section>
        ))}
    </>
  );
  // 꾸미기 패널 안: 버튼 없이 바로 펼쳐요
  if (inline) return <div className="flex flex-col gap-3" role="group" aria-label="효과">{body}</div>;
  return (
    <div ref={box} className="relative" onKeyDown={(e) => e.key === "Escape" && open && (e.stopPropagation(), setOpen(false))}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(!open)}
        className={`tap flex h-8 items-center gap-1 rounded-lg border px-3 text-xs pointer-coarse:h-9 ${open || any ? "border-control bg-page font-semibold text-primary" : "border-default bg-white text-secondary hover:bg-hover"}`}
      >
        효과{any && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-gray-700" />}
        {any && <span className="sr-only">(켜짐)</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="효과" className={`absolute left-0 top-full z-50 mt-2 flex max-h-[70vh] w-72 flex-col gap-3 overflow-y-auto ${POPOVER}`}>
          {body}
        </div>
      )}
    </div>
  );
}

/** 효과 하나 켜기 · 끄기 아이콘 칸 + 이름 말풍선 (onName을 주면 말풍선 대신 이름을 넘겨요)
 *  - 마우스: 올리면 말풍선 · 키보드: 고르면(Tab) 말풍선
 *  - 터치: 누르면 켜고 끄며 "이름 켜짐/꺼짐"을 1.5초 · 꾹(0.5초) 누르면 켜지 않고 이름만 */
export function FxToggle({ name, on, icon, onToggle, onName, named }: { name: string; on: boolean; icon: React.ReactNode; onToggle: () => void; onName?: (name: string | null) => void; /** 이름을 밖에 이미 써 둔 자리 (대문 체험): 말풍선을 안 띄워요 */ named?: boolean }) {
  const [tip, setTip] = useState<string | null>(null);
  const [hover, setHover] = useState(false);
  const press = useRef<{ timer: number; long: boolean } | null>(null);
  const hide = useRef(0);
  const flash = (text: string) => {
    setTip(text);
    window.clearTimeout(hide.current);
    hide.current = window.setTimeout(() => setTip(null), 1500);
  };
  useEffect(() => () => window.clearTimeout(hide.current), []);
  const shown = named ? null : (tip ?? (hover ? name : null));
  const told = useRef<string | null>(null);
  useEffect(() => {
    if (told.current === shown) return;
    told.current = shown;
    onName?.(shown);
  }, [shown, onName]);
  return (
    <div className="relative">
      <button
        type="button"
        aria-pressed={on}
        aria-label={name}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
        onPointerLeave={() => setHover(false)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHover(true)}
        onBlur={() => setHover(false)}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse") return;
          const p = { long: false, timer: window.setTimeout(() => ((p.long = true), flash(name)), 500) };
          press.current = p;
        }}
        onPointerUp={() => press.current && window.clearTimeout(press.current.timer)}
        onPointerCancel={() => press.current && window.clearTimeout(press.current.timer)}
        onContextMenu={(e) => press.current && e.preventDefault()}
        onClick={(e) => {
          const p = press.current;
          press.current = null;
          if (p?.long) return; // 꾹 누름 = 이름만
          onToggle();
          if (p) flash(`${name} ${on ? "꺼짐" : "켜짐"}`);
        }}
        className={`grid h-11 w-full place-items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus ${on ? "bg-selected text-selected" : "text-secondary hover:bg-hover"}`}
      >
        <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {icon}
        </svg>
      </button>
      {shown && !onName && (
        <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-inverse px-2 py-1 text-xs text-white shadow">
          {shown}
          <span aria-hidden className="absolute left-1/2 top-full -translate-x-1/2 border-x-4 border-t-4 border-x-transparent border-t-ink" />
        </span>
      )}
    </div>
  );
}
