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

export default function EffectsPanel({ items, onFx }: { items: BoardItem[]; onFx: (fx: Effects | undefined) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const fx: Effects = items[0]?.fx ?? {};
  const any = items.some((it) => hasFx(it.fx));
  const shape = items.every((it) => it.type === "shape"); // 바깥쪽 퍼짐은 도형만
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const put = (patch: Partial<Effects>) => {
    const next = { ...fx, ...patch };
    (Object.keys(next) as Key[]).forEach((k) => next[k] === undefined && delete next[k]);
    onFx(hasFx(next) ? next : undefined);
  };
  const shadowRow = (k: "drop" | "inner", s: Shadow) => {
    const set = (p: Partial<Shadow>) => put({ [k]: { ...s, ...p } });
    return (
      <div className="grid grid-cols-4 gap-1 pl-1">
        <Num slim label="X" face="X" value={s.x} onSet={(n) => set({ x: n })} />
        <Num slim label="Y" face="Y" value={s.y} onSet={(n) => set({ y: n })} />
        <Num slim label="흐림" face="흐림" value={s.blur} onSet={(n) => set({ blur: Math.max(0, n) })} />
        {(k === "inner" || shape) ? <Num slim label="퍼짐" face="퍼짐" value={s.spread} onSet={(n) => set({ spread: n })} /> : <span />}
        <label className="relative col-span-1 h-7 overflow-hidden rounded-lg ring-1 ring-black/10" style={{ background: s.color }} title="그림자 색">
          <span className="sr-only">그림자 색</span>
          <input type="color" value={s.color} onChange={(e) => set({ color: e.target.value.toUpperCase() })} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
        <div className="col-span-3">
          <Num slim label="불투명도" face="◐" unit="%" value={s.alpha} onSet={(n) => set({ alpha: Math.min(100, Math.max(0, n)) })} />
        </div>
        <span className="col-span-4 -mt-0.5 text-[10px] text-neutral-400">X · Y · 흐림{k === "inner" || shape ? " · 퍼짐" : ""}</span>
      </div>
    );
  };
  return (
    <div ref={box} className="relative" onKeyDown={(e) => e.key === "Escape" && open && (e.stopPropagation(), setOpen(false))}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(!open)}
        className={`flex h-8 items-center gap-1 rounded-lg px-2 text-xs pointer-coarse:h-11 ${open || any ? "bg-neutral-200 font-semibold text-neutral-900" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"}`}
      >
        효과{any && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-neutral-700" />}
        {any && <span className="sr-only">(켜짐)</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="효과" className="absolute left-0 top-full z-50 mt-1 flex max-h-[70vh] w-64 flex-col gap-2 overflow-y-auto rounded-xl bg-white p-3 shadow-lg ring-1 ring-black/5">
          {NAMES.filter(([k]) => shape || (k !== "texture" && k !== "glass")).map(([k, n]) => {
            const on = fx[k] !== undefined;
            return (
              <div key={k} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className={`text-xs ${on ? "font-semibold text-neutral-900" : "text-neutral-600"}`}>{n}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={`${n} 켜기`}
                    onClick={() => put({ [k]: on ? undefined : START[k] })}
                    className="relative grid h-8 w-11 place-items-center pointer-coarse:h-11"
                  >
                    <span aria-hidden className={`h-5 w-9 rounded-full transition-colors ${on ? "bg-neutral-800" : "bg-neutral-200"}`} />
                    <span aria-hidden className={`absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full bg-white shadow transition-[left] ${on ? "left-[1.375rem]" : "left-2"}`} />
                  </button>
                </div>
                {on && (k === "drop" || k === "inner") && shadowRow(k, fx[k]!)}
                {on && k === "noise" && (
                  <div className="grid grid-cols-2 gap-1 pl-1">
                    <Num slim label="노이즈 양" face="양" unit="%" value={fx.noise!.amount} onSet={(v) => put({ noise: { ...fx.noise!, amount: only(1, 100)(v) } })} />
                    <Num slim label="알갱이 크기" face="크기" value={fx.noise!.size} onSet={(v) => put({ noise: { ...fx.noise!, size: only(1, 10)(v) } })} />
                    <span className="col-span-2 -mt-0.5 text-[10px] text-neutral-400">양 · 알갱이 크기 (1~10)</span>
                  </div>
                )}
                {on && k === "texture" && (
                  <div className="grid grid-cols-2 gap-1 pl-1">
                    <Num slim label="텍스처 크기" face="크기" value={fx.texture!.size} onSet={(v) => put({ texture: { ...fx.texture!, size: only(1, 10)(v) } })} />
                    <Num slim label="텍스처 세기" face="세기" value={fx.texture!.strength} onSet={(v) => put({ texture: { ...fx.texture!, strength: only(1, 40)(v) } })} />
                    <span className="col-span-2 -mt-0.5 text-[10px] text-neutral-400">굽이 크기 (1~10) · 거친 정도 (1~40)</span>
                  </div>
                )}
                {on && k === "glass" && (
                  <div className="grid grid-cols-3 gap-1 pl-1">
                    <Num slim label="유리 흐림" face="흐림" value={fx.glass!.blur} onSet={(v) => put({ glass: { ...fx.glass!, blur: only(0, 100)(v) } })} />
                    <Num slim label="가장자리 빛" face="빛" unit="%" value={fx.glass!.light} onSet={(v) => put({ glass: { ...fx.glass!, light: only(0, 100)(v) } })} />
                    <Num slim label="흰빛" face="흰빛" unit="%" value={fx.glass!.tint} onSet={(v) => put({ glass: { ...fx.glass!, tint: only(0, 100)(v) } })} />
                    <span className="col-span-3 -mt-0.5 text-[10px] text-neutral-400">흐림 · 가장자리 빛 · 흰빛</span>
                  </div>
                )}
                {on && (k === "blur" || k === "backdrop") && (
                  <div className="pl-1">
                    <Num slim label={`${n} 정도`} face="흐림" value={fx[k] as number} onSet={(v) => put({ [k]: Math.max(1, Math.min(100, v)) })} />
                    {k === "backdrop" && <p className="mt-1 text-[10px] text-neutral-400">면이 반투명할 때 보여요</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
