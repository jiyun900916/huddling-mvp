"use client";
// 🎀 노트 꾸미기 창 (D294 · D295 · D296): 자료 메뉴(⋮) › 검토 › [노트 꾸미기]
// 종류(테이프 · 마스킹 테이프 · 스티커 · 리본 · 없음) → 모양 → 위치(가운데 · 모서리 · 직접 배치) → 색(기본 5색 + 내 색). 고르면 바로 노트에 반영돼요.
// 자세한 자리(상하좌우 · 모서리 여러 개 · 직접 배치 자리)는 노트 사진 위 꾸밈을 길게 눌러 골라요.

import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import type { Pick } from "@/lib/types";
import { setPickDecor } from "@/lib/store";
import { BTN_MAIN } from "./ui";
import {
  DECOR_KINDS,
  LOOK_RESET,
  DECOR_VARIANTS,
  MY_COLORS_MAX,
  TAPE_COLORS,
  TapePieces,
  decorFields,
  decorOf,
  isHex,
  readMyColors,
  saveMyColors,
  tapeColorOf,
  variantOf,
  type Decor,
  type DecorKind,
  type TapeColor,
} from "./NoteTape";

/** 미리 보기용 사진 칸 (노트 종이 위 회색 사진). 작은 칸은 그림 크기 자체를 줄여요 (CSS로 줄이면 흐려져서) */
function Mini({ decor, color, size = "sm" }: { decor: Decor | null; color: TapeColor; size?: "sm" | "lg" }) {
  return (
    <span className={`flex items-center justify-center rounded-lg bg-[#fbfaf6] ${size === "lg" ? "h-36 w-full" : "h-14 w-full"}`}>
      <span className={`relative block rounded-[3px] bg-neutral-300 ${size === "lg" ? "h-20 w-28" : "h-7 w-11"}`}>
        {decor && <TapePieces decor={decor} color={color} zoom={size === "sm" ? 0.5 : 1} compact={size === "sm"} />}
      </span>
    </span>
  );
}

const TILE = "flex flex-col items-center gap-1 rounded-lg border p-1.5 pb-2 text-xs";
const tileOn = (on: boolean) =>
  on ? "border-ink bg-neutral-50 font-medium text-neutral-900" : "border-neutral-200 text-neutral-600 hover:border-neutral-400 hover:bg-neutral-50";
const H3 = "text-xs font-medium text-neutral-500";
/** 종류 · 모양 칸은 늘 윗변 가운데에 걸친 모습으로 보여 줘요 — 지금 위치(직접 배치 등)를 따르면 칸 밖으로 삐져나와서 (사용자 2026-12-22) */
const TILE_SPOT: Omit<Decor, "kind" | "variant"> = { place: "center", side: "top", corners: [], at: { x: 50, y: 0 }, size: 1, turn: 0, flipX: false, flipY: false };

export default function NoteDecorDialog({ pick, onClose }: { pick: Pick; onClose: () => void }) {
  const [decor, setDecor] = useState<Decor>(decorOf(pick));
  const [none, setNone] = useState(!!pick.noTape);
  const [color, setColor] = useState<TapeColor>(tapeColorOf(pick));
  const [mine, setMine] = useState<string[]>(() => readMyColors());
  const [mixing, setMixing] = useState(false);
  const [editingMine, setEditingMine] = useState(false); // 내 색에 X 표시가 떠 있어요
  // X 표시가 떠 있을 때 내 색 바깥을 누르면 표시를 거둬요
  useEffect(() => {
    if (!editingMine) return;
    const off = (e: PointerEvent) => !(e.target as Element | null)?.closest?.("[data-mycolor]") && setEditingMine(false);
    window.addEventListener("pointerdown", off, true);
    return () => window.removeEventListener("pointerdown", off, true);
  }, [editingMine]);
  const [hex, setHex] = useState("#");
  const save = (d: Decor, off: boolean, c: TapeColor) => {
    setDecor(d);
    setNone(off);
    setColor(c);
    void setPickDecor(pick.id, decorFields(d, c, off));
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  /** 종류를 바꾸면 그 종류의 첫 모양 (지금 종류를 다시 누르면 모양 그대로). 위치는 그대로 */
  const pickKind = (k: DecorKind) => save(k === decor.kind ? decor : { ...decor, kind: k, variant: DECOR_VARIANTS[k][0].id }, false, color);
  const current = variantOf(decor).id;
  const typed = (hex.startsWith("#") ? hex : `#${hex}`).toLowerCase();
  const full = mine.length >= MY_COLORS_MAX;
  const addMine = () => {
    if (!isHex(typed) || full) return;
    const next = mine.includes(typed) ? mine : [...mine, typed];
    setMine(next);
    saveMyColors(next);
    setMixing(false);
    setHex("#");
    save(decor, none, typed as TapeColor);
  };
  const dropMine = (c: string) => {
    const next = mine.filter((x) => x !== c);
    setMine(next);
    if (!next.length) setEditingMine(false);
    saveMyColors(next);
  };
  const swatch = (on: boolean) => `block h-7 w-7 rounded-full ${on ? "outline-2 outline-offset-2 outline-ink" : ""}`;
  return (
    <div className="dim-in fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/25 p-4 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="노트 꾸미기"
        onClick={(e) => e.stopPropagation()}
        className="rise-in flex max-h-full w-full max-w-md flex-col gap-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
      >
        <h2 className="text-base font-semibold">노트 꾸미기</h2>
        <Mini decor={none ? null : decor} color={color} size="lg" />

        <section className="flex flex-col gap-2">
          <h3 className={H3}>종류</h3>
          <div role="radiogroup" aria-label="꾸밈 종류" className="grid grid-cols-5 gap-1.5">
            {DECOR_KINDS.map((k) => {
              const on = !none && decor.kind === k.id;
              return (
                <button key={k.id} type="button" role="radio" aria-checked={on} onClick={() => pickKind(k.id)} className={`${TILE} ${tileOn(on)}`}>
                  <Mini decor={{ ...TILE_SPOT, kind: k.id, variant: k.id === decor.kind ? decor.variant : DECOR_VARIANTS[k.id][0].id }} color={color} />
                  <span className="break-keep text-center leading-tight">{k.label}</span>
                </button>
              );
            })}
            <button type="button" role="radio" aria-checked={none} onClick={() => save(decor, true, color)} className={`${TILE} ${tileOn(none)}`}>
              <Mini decor={null} color={color} />
              없음
            </button>
          </div>
        </section>

        {!none && DECOR_VARIANTS[decor.kind].length > 1 && (
          <section className="flex flex-col gap-2">
            <h3 className={H3}>모양</h3>
            <div role="radiogroup" aria-label="꾸밈 모양" className="grid grid-cols-3 gap-2">
              {DECOR_VARIANTS[decor.kind].map((v) => (
                <button
                  key={v.id}
                  type="button"
                  role="radio"
                  aria-checked={current === v.id}
                  onClick={() => save({ ...decor, variant: v.id }, false, color)}
                  className={`${TILE} ${tileOn(current === v.id)}`}
                >
                  <Mini decor={{ ...TILE_SPOT, kind: decor.kind, variant: v.id }} color={color} />
                  {v.label}
                </button>
              ))}
            </div>
          </section>
        )}

        {!none && (
          <section className="flex flex-col gap-2">
            <h3 className={H3}>위치</h3>
            <div role="radiogroup" aria-label="꾸밈 위치" className="grid grid-cols-3 gap-2">
              {(
                [
                  ["center", "가운데", "길게 눌러 상하좌우"],
                  ["corners", "모서리", "길게 눌러 골라 켜기"],
                  ["free", "직접 배치", "길게 눌러 끌어 옮기기"],
                ] as const
              ).map(([id, label, hint]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={decor.place === id}
                  onClick={() => save({ ...decor, place: id }, false, color)}
                  className={`${TILE} ${tileOn(decor.place === id)}`}
                >
                  <Mini decor={{ ...decor, ...LOOK_RESET, place: id, side: "top", corners: ["tl", "tr", "bl", "br"], at: { x: 72, y: 28 } }} color={color} />
                  {label}
                  <span className="break-keep text-center text-[11px] leading-tight font-normal text-neutral-500">{hint}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="flex flex-col gap-2">
          <h3 className={H3}>색</h3>
          <div role="radiogroup" aria-label="꾸밈 색" className="flex flex-wrap gap-1">
            {TAPE_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={color === c.id}
                aria-label={c.label}
                title={c.label}
                onClick={() => save(decor, none, c.id)}
                className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-neutral-100"
              >
                <span className={`${swatch(color === c.id)} ${c.cls}`} />
              </button>
            ))}
            <button
              type="button"
              aria-expanded={mixing}
              aria-label="혼합색 (헥스코드로 내 색 더하기)"
              title={full ? `내 색은 ${MY_COLORS_MAX}개까지예요 — 하나를 지워야 더할 수 있어요` : "혼합색 — 헥스코드로 내 색 더하기"}
              onClick={() => setMixing((x) => !x)}
              className={`flex h-11 w-11 items-center justify-center rounded-full hover:bg-neutral-100 ${full ? "opacity-40" : ""}`}
            >
              {/* 무지개 원 — SVG로 그려서 작아도 안 깨져요 */}
              <svg viewBox="0 0 28 28" width="28" height="28" aria-hidden shapeRendering="geometricPrecision">
                {["#f87171", "#fbbf24", "#a3e635", "#38bdf8", "#a78bfa", "#f472b6"].map((c, i) => {
                  const a0 = (i * Math.PI) / 3 - Math.PI / 2;
                  const a1 = a0 + Math.PI / 3;
                  return <path key={c} d={`M14 14L${14 + 13 * Math.cos(a0)} ${14 + 13 * Math.sin(a0)}A13 13 0 0 1 ${14 + 13 * Math.cos(a1)} ${14 + 13 * Math.sin(a1)}Z`} fill={c} />;
                })}
                <circle cx="14" cy="14" r="5" fill="#fff" />
                <path d="M14 11.5v5M11.5 14h5" stroke="#404040" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          {mine.length > 0 && (
            <div className="flex flex-col gap-1">
              <h4 className="text-[11px] text-neutral-500">
                내 색 {mine.length}/{MY_COLORS_MAX} <span className="text-neutral-400">· 길게 누르거나 우클릭하면 X 표시가 떠요 (Delete 키로도 지워요)</span>
              </h4>
              <div role="radiogroup" aria-label="내 색" className="flex flex-wrap gap-1">
                {mine.map((c) => (
                  <MyColor key={c} hex={c} on={color === c} editing={editingMine} onEdit={setEditingMine} onPick={() => save(decor, none, c as TapeColor)} onDrop={() => dropMine(c)} />
                ))}
              </div>
            </div>
          )}

          {mixing && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-neutral-200 p-2">
              <input
                type="color"
                aria-label="색 고르기"
                value={isHex(typed) ? typed : "#fde68a"}
                onChange={(e) => setHex(e.target.value)}
                className="h-11 w-11 cursor-pointer rounded-md border border-neutral-200 bg-white p-1"
              />
              <input
                type="text"
                aria-label="헥스코드"
                value={hex}
                maxLength={7}
                placeholder="#FFB6C1"
                onChange={(e) => setHex(e.target.value.trim())}
                onKeyDown={(e) => e.key === "Enter" && addMine()}
                className="h-11 w-28 rounded-md border border-neutral-300 px-2 font-mono text-sm uppercase"
              />
              <button type="button" onClick={addMine} disabled={!isHex(typed) || full} className={`${BTN_MAIN} disabled:opacity-40`}>
                내 색에 더하기
              </button>
              <p className="w-full text-[11px] text-neutral-500">
                {full ? `내 색은 ${MY_COLORS_MAX}개까지예요. 하나를 지우면 더할 수 있어요.` : "색판에서 고르거나 #과 6자리(예: #FFB6C1)를 적어요."}
              </p>
            </div>
          )}
          <p className="text-xs text-neutral-500">고르면 바로 노트에 반영돼요. 사진 위 꾸밈을 길게 누르면 X 표시와 손잡이가 떠요. 옮기고 · 크기 · 회전 · 반전을 바꾸고, X나 Delete 키로 떼요.</p>
        </section>

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className={BTN_MAIN}>
            완료
          </button>
        </div>
      </div>
    </div>
  );
}

/** 내 색 한 칸 — 누르면 골라요. 길게 누르거나 우클릭하면 오른쪽 위에 X 표시가 뜨고, 그걸 누르거나 Delete 키를 눌러야 지워져요
 *  (실수로 바로 지워지지 않게 — 사용자 2026-12-22). 바깥을 누르면 표시가 사라져요 */
function MyColor({ hex, on, editing, onEdit, onPick, onDrop }: { hex: string; on: boolean; editing: boolean; onEdit: (v: boolean) => void; onPick: () => void; onDrop: () => void }) {
  const t = useRef<number | null>(null);
  const long = useRef(false);
  const stop = () => {
    if (t.current) window.clearTimeout(t.current);
    t.current = null;
  };
  return (
    <span className="relative" data-mycolor>
      <button
        type="button"
        role="radio"
        aria-checked={on}
        aria-label={`내 색 ${hex.toUpperCase()}`}
        title={`${hex.toUpperCase()} · 길게 누르거나 우클릭하면 X 표시 · Delete 키로 지우기`}
        onPointerDown={() => {
          long.current = false;
          stop();
          t.current = window.setTimeout(() => {
            long.current = true;
            onEdit(true);
          }, 500);
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onContextMenu={(e) => {
          e.preventDefault();
          stop();
          onEdit(true);
        }}
        onClick={() => {
          if (long.current) return void (long.current = false);
          onPick();
        }}
        onKeyDown={(e) => {
          if (e.key !== "Delete" && e.key !== "Backspace") return;
          e.preventDefault();
          onDrop();
        }}
        className="flex h-11 w-11 touch-none select-none items-center justify-center rounded-full hover:bg-neutral-100 [-webkit-touch-callout:none]"
      >
        <span style={{ background: hex }} className={`block h-7 w-7 rounded-full ring-1 ring-black/10 ${on ? "outline-2 outline-offset-2 outline-ink" : ""}`} />
      </button>
      {editing && (
        <button
          type="button"
          aria-label={`내 색 ${hex.toUpperCase()} 지우기`}
          title="지우기"
          onClick={onDrop}
          className="absolute -top-1.5 -right-1.5 flex h-11 w-11 items-start justify-end p-1.5"
        >
          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white text-[10px] text-neutral-500 shadow-sm ring-1 ring-neutral-300">
            <Icon name="close" />
          </span>
        </button>
      )}
    </span>
  );
}
