"use client";

// 🌈 그라데이션 고치기 (2026-12-25 사용자 · 보드 채우기 1단계)
// - 종류: 선형 · 방사형 · 각도형 · 다이아몬드 · ⇆ 뒤집기 · 각도
// - 미리보기 띠: 중지점 점을 끌어 옮겨요 (놓을 때 한 번만 적용 = 되돌리기 한 번) · 띠를 누르면 그 자리에 중지점이 생겨요
// - 중지점 목록: 위치 % · 색 · 불투명도 % · ＋ 더하기 · － 빼기 (2개는 남겨요)
import { useRef, useState } from "react";
import type { Gradient, GradStop } from "@/lib/gradient";
import { GRAD_KINDS, colorAt, flipGradient, gradientCss, sortStops, withAngle } from "@/lib/gradient";
import Icon from "./Icon";
import { DropButton } from "./Dropper";
import { CAPTION, FIELD, FIELD_NUM, GROUP_TITLE, ICON_BTN } from "./ui";

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const hexOf = (rgbaText: string) => {
  const m = rgbaText.match(/\d+(\.\d+)?/g);
  if (!m) return "#808080";
  return `#${m.slice(0, 3).map((v) => Math.round(Number(v)).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
};
// 숫자 칸 위아래 화살표는 숨겨요 (좁은 칸에서 숫자를 가려서)
const field = `${FIELD} [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`;
const num = `${FIELD_NUM} w-12 text-right`;

export default function GradientEditor({ value, tabIndex, onChange }: { value: Gradient; tabIndex?: number; onChange: (g: Gradient) => void }) {
  const [draft, setDraft] = useState<Gradient | null>(null); // 끄는 동안만
  const g = draft ?? value;
  const bar = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState(0); // 고른 중지점 (목록에서 진하게)
  const setStop = (i: number, patch: Partial<GradStop>) => onChange({ ...g, stops: g.stops.map((s, k) => (k === i ? { ...s, ...patch } : s)) });
  const atOf = (clientX: number) => {
    const r = bar.current!.getBoundingClientRect();
    return Math.round(clamp(((clientX - r.left) / r.width) * 100, 0, 100));
  };
  const add = (at = 50) => {
    const c = colorAt(g, at);
    const alpha = Math.round(Number(c.match(/[\d.]+\)$/)?.[0].slice(0, -1) ?? 1) * 100);
    onChange({ ...g, stops: [...g.stops, { at, color: hexOf(c), alpha }] });
    setSel(g.stops.length);
  };
  const showAngle = g.kind === "linear" || g.kind === "angular";

  return (
    // 담긴 칸이 넓으면(672px 이상) 왼쪽 종류 · 미리보기 띠, 오른쪽 중지점 목록 — 꾸미기 패널처럼 좁으면 위아래로
    <div className="grid w-full min-w-[16rem] gap-x-6 gap-y-3 @2xl:max-w-4xl @2xl:grid-cols-2 @2xl:items-start" role="group" aria-label="그라데이션">
      <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-2">
        <select aria-label="그라데이션 종류" tabIndex={tabIndex} value={g.kind} onChange={(e) => onChange({ ...g, kind: e.target.value as Gradient["kind"] })} className={`${field} flex-1`}>
          {GRAD_KINDS.map(([k, n]) => (
            <option key={k} value={k}>{n}</option>
          ))}
        </select>
        {showAngle && (
          <label className={`flex items-center gap-1 ${CAPTION}`}>
            <span className="sr-only">각도</span>
            <input type="number" tabIndex={tabIndex} aria-label="각도" value={g.angle} step={15} onChange={(e) => onChange(withAngle(g, Number(e.target.value) || 0))} className={num} />°
          </label>
        )}
        {showAngle && (
          <button type="button" tabIndex={tabIndex} aria-label="45° 돌리기" title="45° 돌리기" onClick={() => onChange(withAngle(g, g.angle + 45))} className={ICON_BTN}>
            <Icon name="turn" />
          </button>
        )}
        <button type="button" tabIndex={tabIndex} aria-label="그라데이션 뒤집기" title="뒤집기" onClick={() => onChange(flipGradient(g))} className={ICON_BTN}>
          <Icon name="flipH" />
        </button>
      </div>

      {/* 미리보기 띠 + 중지점 점 */}
      <div className="relative px-2 py-1">
        <div
          ref={bar}
          className="h-6 cursor-copy rounded-lg ring-1 ring-black/10"
          style={{ background: `${gradientCss(g, true)}, repeating-conic-gradient(#e5e5e5 0 25%, #fff 0 50%) 0 0/12px 12px` }}
          onClick={(e) => { if (e.target === e.currentTarget) add(atOf(e.clientX)); }}
          title="누르면 중지점이 생겨요"
        />
        {g.stops.map((s, i) => (
          <button
            key={i}
            type="button"
            tabIndex={tabIndex}
            aria-label={`중지점 ${i + 1} · ${s.at}% (화살표로 옮기기)`}
            onPointerDown={(e) => {
              setSel(i);
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              setDraft(value);
            }}
            onPointerMove={(e) => {
              if (!draft) return;
              const at = atOf(e.clientX);
              setDraft({ ...draft, stops: draft.stops.map((x, k) => (k === i ? { ...x, at } : x)) });
            }}
            onPointerUp={() => {
              if (draft) onChange(draft);
              setDraft(null);
            }}
            onKeyDown={(e) => {
              const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              if (!d) return;
              e.preventDefault();
              setStop(i, { at: clamp(s.at + d * (e.shiftKey ? 10 : 1), 0, 100) });
            }}
            className={`absolute top-0 h-8 w-4 -translate-x-1/2 touch-none rounded-md border-2 shadow-sm after:absolute after:-inset-x-2 after:-inset-y-2 ${sel === i ? "border-selected" : "border-white"}`}
            style={{ left: `calc(0.5rem + (100% - 1rem) * ${s.at / 100})`, background: s.color }}
          />
        ))}
      </div>

      </div>

      <div className="flex min-w-0 flex-col gap-1">
      <div className="-my-1 flex items-center justify-between">
        <span className={GROUP_TITLE}>중지점</span>
        <span className="flex">
          {/* 고른 중지점의 색을 뽑아요 (줄마다 두면 좁은 패널에서 [빼기]가 밀려나요) */}
          <DropButton was={g.stops[sel]?.color} tabIndex={tabIndex} what={`중지점 ${sel + 1} 색`} onDrop={(d) => setStop(sel, { color: d.hex })} className={`${ICON_BTN} -my-1`} />
          <button type="button" tabIndex={tabIndex} aria-label="중지점 더하기" title="중지점 더하기" onClick={() => add()} className={`${ICON_BTN} -my-1`}>
            <Icon name="plus" />
          </button>
        </span>
      </div>
      <ul className="flex flex-col gap-1">
        {sortStops(g).map((s) => {
          const i = g.stops.indexOf(s);
          return (
            <li key={i} className={`flex items-center gap-1.5 rounded-xl p-1 ${sel === i ? "bg-page ring-1 ring-subtle" : ""}`} onFocus={() => setSel(i)}>
              <label className="flex items-center gap-1">
                <span className="sr-only">위치</span>
                <input type="number" tabIndex={tabIndex} aria-label={`중지점 ${i + 1} 위치`} min={0} max={100} value={s.at} onChange={(e) => setStop(i, { at: clamp(Math.round(Number(e.target.value) || 0), 0, 100) })} className={num} />
                <span className={CAPTION}>%</span>
              </label>
              <label className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg ring-1 ring-black/10 pointer-coarse:h-11 pointer-coarse:w-11" style={{ background: s.color }}>
                <span className="sr-only">중지점 {i + 1} 색</span>
                <input type="color" tabIndex={tabIndex} value={s.color.slice(0, 7)} onChange={(e) => setStop(i, { color: e.target.value.toUpperCase() })} className="absolute inset-0 cursor-pointer opacity-0" />
              </label>
              <input
                tabIndex={tabIndex}
                aria-label={`중지점 ${i + 1} 색 코드`}
                defaultValue={s.color.slice(1).toUpperCase()}
                key={s.color}
                maxLength={6}
                onBlur={(e) => { const v = e.target.value.replace(/[^0-9a-f]/gi, ""); if (v.length === 6) setStop(i, { color: `#${v.toUpperCase()}` }); else e.target.value = s.color.slice(1); }}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                className={`${FIELD_NUM} w-16 font-mono uppercase`}
              />
              <label className="flex items-center gap-1">
                <span className="sr-only">불투명도</span>
                <input type="number" tabIndex={tabIndex} aria-label={`중지점 ${i + 1} 불투명도`} min={0} max={100} value={s.alpha} onChange={(e) => setStop(i, { alpha: clamp(Math.round(Number(e.target.value) || 0), 0, 100) })} className={num} />
                <span className={CAPTION}>%</span>
              </label>
              <button
                type="button"
                tabIndex={tabIndex}
                disabled={g.stops.length <= 2}
                aria-label={`중지점 ${i + 1} 빼기`}
                title={g.stops.length <= 2 ? "중지점은 2개는 있어야 해요" : "빼기"}
                onClick={() => { onChange({ ...g, stops: g.stops.filter((_, k) => k !== i) }); setSel(0); }}
                className={`${ICON_BTN} ml-auto`}
              >
                <Icon name="minus" />
              </button>
            </li>
          );
        })}
      </ul>
      </div>
    </div>
  );
}
