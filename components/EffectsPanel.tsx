"use client";

// ✨ 효과 칸 (2026-12-25 사용자 · 보드 채우기 2단계): 모양 막대의 [효과]를 누르면 열려요
// - 바깥쪽 그림자 · 안쪽 그림자: X · Y · 흐림 · 퍼짐 · 색 · 불투명도
// - 레이어 흐림 · 배경 흐림: 흐림 정도
// - 노이즈(모든 것) · 텍스처 · 유리(도형만) — 4단계
// - 켜기 단추로 하나씩 켜고 꺼요 · 숫자는 Enter나 다른 곳을 누르면 적용 (되돌리기 한 번)
import { useEffect, useRef, useState } from "react";
import { START_GLASS, START_INNER, START_NOISE, START_SHADOW, START_TEXTURE, hasFx, type Effects, type Shadow } from "@/lib/effects";
import type { BoardItem } from "@/lib/types";
import { Num } from "./Num";
import { CAPTION, POPOVER } from "./ui";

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
const only = (lo: number, hi: number) => (n: number) => Math.min(hi, Math.max(lo, n));

export default function EffectsPanel({ items, onFx, inline }: { items: BoardItem[]; onFx: (fx: Effects | undefined) => void; inline?: boolean }) {
  const [open, setOpen] = useState(false);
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
        <Num label="흐림" face="흐림" value={s.blur} onSet={(n) => set({ blur: Math.max(0, n) })} />
        {(k === "inner" || shape) && <Num label="퍼짐" face="퍼짐" value={s.spread} onSet={(n) => set({ spread: n })} />}
        <label className="relative h-8 overflow-hidden rounded-lg ring-1 ring-black/10 pointer-coarse:h-11" style={{ background: s.color }} title="그림자 색">
          <span className="sr-only">그림자 색</span>
          <input type="color" value={s.color} onChange={(e) => set({ color: e.target.value.toUpperCase() })} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
        <div>
          <Num label="불투명도" face="◐" unit="%" value={s.alpha} onSet={(n) => set({ alpha: Math.min(100, Math.max(0, n)) })} />
        </div>
      </div>
    );
  };
  const body = (
    <>
          {NAMES.filter(([k]) => shape || (k !== "texture" && k !== "glass")).map(([k, n]) => {
            const on = fx[k] !== undefined;
            return (
              <div key={k} className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className={`text-sm ${on ? "font-medium text-neutral-900" : "text-neutral-600"}`}>{n}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={`${n} 켜기`}
                    onClick={() => put({ [k]: on ? undefined : START[k] })}
                    className="relative -my-1 grid h-8 w-11 place-items-center pointer-coarse:h-11"
                  >
                    <span aria-hidden className={`h-5 w-9 rounded-full transition-colors ${on ? "bg-ink" : "bg-neutral-200"}`} />
                    <span aria-hidden className={`absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-white shadow transition-[left] ${on ? "left-[1.375rem]" : "left-2"}`} />
                  </button>
                </div>
                {on && (k === "drop" || k === "inner") && shadowRow(k, fx[k]!)}
                {on && k === "noise" && (
                  <div className="grid grid-cols-2 gap-2">
                    <Num label="노이즈 양" face="양" unit="%" value={fx.noise!.amount} onSet={(v) => put({ noise: { ...fx.noise!, amount: only(1, 100)(v) } })} />
                    <Num label="알갱이 크기" face="크기" value={fx.noise!.size} onSet={(v) => put({ noise: { ...fx.noise!, size: only(1, 10)(v) } })} />
                  </div>
                )}
                {on && k === "texture" && (
                  <div className="grid grid-cols-2 gap-2">
                    <Num label="텍스처 크기" face="크기" value={fx.texture!.size} onSet={(v) => put({ texture: { ...fx.texture!, size: only(1, 10)(v) } })} />
                    <Num label="텍스처 세기" face="세기" value={fx.texture!.strength} onSet={(v) => put({ texture: { ...fx.texture!, strength: only(1, 40)(v) } })} />
                  </div>
                )}
                {on && k === "glass" && (
                  <div className="grid grid-cols-2 gap-2">
                    <Num label="유리 흐림" face="흐림" value={fx.glass!.blur} onSet={(v) => put({ glass: { ...fx.glass!, blur: only(0, 100)(v) } })} />
                    <Num label="가장자리 빛" face="빛" unit="%" value={fx.glass!.light} onSet={(v) => put({ glass: { ...fx.glass!, light: only(0, 100)(v) } })} />
                    <Num label="흰빛" face="흰빛" unit="%" value={fx.glass!.tint} onSet={(v) => put({ glass: { ...fx.glass!, tint: only(0, 100)(v) } })} />
                  </div>
                )}
                {on && (k === "blur" || k === "backdrop") && (
                  <div className="flex flex-col gap-1">
                    <Num label={`${n} 정도`} face="흐림" value={fx[k] as number} onSet={(v) => put({ [k]: Math.max(1, Math.min(100, v)) })} />
                    {k === "backdrop" && <p className={CAPTION}>면이 반투명할 때 보여요</p>}
                  </div>
                )}
              </div>
            );
          })}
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
        className={`flex h-8 items-center gap-1 rounded-lg border px-3 text-xs pointer-coarse:h-11 ${open || any ? "border-neutral-400 bg-neutral-50 font-semibold text-neutral-900" : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"}`}
      >
        효과{any && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-neutral-700" />}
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
