"use client";

// 🖌 분위기 바꾸기의 범위 고치기 (2026-12-27 사용자 "안 잡힌 부분이나 빼고 싶은 부분"): 마술봉 · 올가미 · 붓으로 더하거나 빼요
// - 마술봉: 누른 곳과 이어진 비슷한 색 한 번에 · 올가미: 클릭 = 직선, 끌기 = 곡선을 섞어 이은 테두리 안쪽 (처음 점을 누르거나 두 번 누르면 닫혀요) · 붓: 문지른 곳
// - 원본도, 색으로 찾은 범위도 그대로 두고 고친 자국만 따로 기억해요 (Mood.touch) → 언제든 처음 범위로
// - 키보드: 화살표로 옮기고 스페이스로 칠해요 · [ ] = 붓 크기 · 올가미는 스페이스로 꼭짓점, 백스페이스로 지우고 Enter로 닫아요
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";
import { BTN_MAIN_SM, BTN_SUB_SM, BTN_TEXT_SM, CAPTION, SEG } from "./ui";
import { useDialog } from "./useDialog";
import { useMood } from "./useMood";
import { useObjectUrl } from "./useObjectUrl";
import type { Mood, Touch } from "@/lib/mood";
import type { Photo } from "@/lib/spotColor";

type Tool = "wand" | "lasso" | "brush";
const TOOLS = [["wand", "wand", "마술봉"], ["lasso", "lasso", "올가미"], ["brush", "edit", "붓"]] as const;
const MIN = 1;
const MAX = 30;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const round = (v: number) => Math.round(v * 10000) / 10000;

export default function MoodTouch({ photos, first, mood, touches, nameOf, onChange, onClose }: {
  photos: Photo[];
  first: string; // 먼저 보여 줄 사진 칸
  mood: Mood;
  touches: Map<string, Touch[]>;
  nameOf: (p: Photo) => string;
  onChange: (id: string, touch: Touch[]) => void;
  onClose: () => void;
}) {
  const [id, setId] = useState(first);
  const [tool, setTool] = useState<Tool>("wand");
  const [near, setNear] = useState(12); // 마술봉: 비슷한 정도
  const [busy, setBusy] = useState(false); // 방금 고친 것이 사진에 나타나길 기다리는 중
  const [cut, setCut] = useState(false);
  const [size, setSize] = useState(6); // 붓 지름: 사진 너비의 %
  const [line, setLine] = useState<number[] | null>(null); // 문지르는 중인 자국
  const [at, setAt] = useState<[number, number] | null>(null); // 붓이 있는 자리 (사진 너비를 1로)
  const [keyed, setKeyed] = useState(false); // 키보드로 옮기는 중이면 자리를 보여 줘요
  const [ratio, setRatio] = useState(1);
  const photo = photos.find((p) => p.it.id === id) ?? photos[0];
  const touch = touches.get(photo.it.id) ?? [];
  const blob = photo.pick.image ?? photo.pick.thumb;
  const shown = useMood(blob, touch.length ? { ...mood, touch } : mood, 900);
  const src = useObjectUrl(shown, false);
  const box = useDialog<HTMLDivElement>();
  const pad = useRef<HTMLDivElement>(null);
  const going = useRef<{ id: number; p: number[] } | null>(null);
  const close = useRef(onClose);
  const corners = useRef(false); // 올가미 꼭짓점을 찍는 중
  const steps = useRef<number[]>([]); // 올가미: 클릭 · 끌기 한 번마다 그 앞까지의 길이 (하나씩 지우게)
  const tap = useRef({ t: 0, x: 0, y: 0 });
  useEffect(() => {
    close.current = onClose;
    corners.current = tool === "lasso" && !!line && !going.current && !busy;
  });
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation(); // 뒤의 분위기 창은 그대로 두고 이 창만 닫아요
      if (corners.current) setLine(null);
      else close.current();
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, []);

  // 그린 자국은 새 사진이 나올 때까지 남겨 둬요 (깜빡이지 않게). 달라진 것이 없으면 잠시 뒤 지워요
  const [was, setWas] = useState(shown);
  if (was !== shown) {
    setWas(shown);
    if (busy) {
      setBusy(false);
      setLine(null);
    }
  }
  useEffect(() => {
    if (!busy) return;
    const t = setTimeout(() => {
      setBusy(false);
      setLine(null);
    }, 4000);
    return () => clearTimeout(t);
  }, [busy, touches]);

  const r = size / 200;
  const posOf = (e: { clientX: number; clientY: number }): [number, number] => {
    const b = pad.current!.getBoundingClientRect();
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.width];
  };
  const add = (p: number[]) => {
    if (tool === "lasso" && p.length < 6) return setLine(null); // 점 · 선은 안쪽이 없어요
    setLine(tool === "wand" ? null : p);
    setBusy(true);
    onChange(photo.it.id, [...touch, { p: p.map(round), r: tool === "wand" ? near : tool === "lasso" ? 0 : round(r), ...(tool === "brush" ? {} : { how: tool }), ...(cut ? { cut: true as const } : {}) }]);
  };
  const drawing = tool === "lasso" && !!line && !busy; // 테두리를 아직 안 닫았어요
  const shut = () => drawing && add(line);
  const undoStep = () => {
    const n = steps.current.pop();
    setLine(n && line ? line.slice(0, n) : null);
  };
  const down = (e: React.PointerEvent) => {
    if (e.button || going.current) return;
    setKeyed(false);
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = posOf(e);
    setAt([x, y]);
    if (tool === "wand") return add([x, y]);
    if (tool === "lasso") {
      const wide = pad.current!.getBoundingClientRect().width;
      const close = e.pointerType === "mouse" ? 12 : 22; // 손가락은 넉넉하게
      const twice = e.timeStamp - tap.current.t < 350 && Math.hypot(e.clientX - tap.current.x, e.clientY - tap.current.y) < close;
      tap.current = { t: e.timeStamp, x: e.clientX, y: e.clientY };
      if (drawing && line.length >= 6 && (twice || Math.hypot(x - line[0], y - line[1]) * wide < close)) return shut();
      steps.current = drawing ? [...steps.current, line.length] : [0];
      const p = drawing ? [...line, x, y] : [x, y];
      going.current = { id: e.pointerId, p };
      setBusy(false);
      return setLine(p);
    }
    going.current = { id: e.pointerId, p: [x, y] };
    setBusy(false);
    setLine([x, y]);
  };
  const move = (e: React.PointerEvent) => {
    const [x, y] = posOf(e);
    setAt([x, y]);
    const g = going.current;
    if (g?.id !== e.pointerId) return;
    const n = g.p.length;
    if (Math.hypot(x - g.p[n - 2], y - g.p[n - 1]) < (tool === "brush" ? Math.max(0.002, r / 3) : 0.004)) return; // 촘촘한 점은 건너뛰어 가볍게
    g.p.push(x, y);
    setLine([...g.p]);
  };
  const up = (e: React.PointerEvent) => {
    const g = going.current;
    if (g?.id !== e.pointerId) return;
    going.current = null;
    if (tool === "lasso") {
      // 한 번에 빙 둘러 그려 처음 자리로 돌아오면 바로 닫아요. 아니면 이어서 그릴 수 있게 열어 둬요
      const p = g.p;
      const last = p.length - 2;
      if (e.type !== "pointerup") undoStep();
      else if (p.length > (steps.current.at(-1) ?? 0) + 12 && Math.hypot(p[last] - p[0], p[last + 1] - p[1]) < 0.05) add(p);
      return;
    }
    if (e.type === "pointerup") add(g.p);
    else setLine(null);
  };
  const keys = (e: React.KeyboardEvent) => {
    setKeyed(true);
    const s = e.shiftKey ? 0.05 : 0.015;
    const [x, y] = at ?? [0.5, 0.5 / ratio];
    const m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
    if (m) setAt([clamp(x + m[0], 0, 1), clamp(y + m[1], 0, 1 / ratio)]);
    else if (tool === "lasso" && e.key === " ") {
      setBusy(false);
      steps.current = drawing ? [...steps.current, line.length] : [0];
      setLine([...(drawing ? line : []), x, y]);
    } else if (drawing && e.key === "Backspace") {
      undoStep();
    } else if (tool === "lasso" && e.key === "Enter") {
      shut();
    } else if (e.key === " " || e.key === "Enter") add([x, y]);
    else if (tool === "brush" && (e.key === "[" || e.key === "]")) setSize((v) => clamp(v + (e.key === "]" ? 1 : -1), MIN, MAX));
    else return;
    e.preventDefault();
  };
  const dots = (p: number[]) => p.map((v) => v * 100).join(" ");
  const seg = (on: boolean) => `flex h-9 items-center gap-1 rounded-md px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-11 ${on ? "bg-surface font-semibold text-selected shadow-sm" : "text-secondary"}`;
  const ink = cut ? "rgb(255 255 255 / .6)" : `color-mix(in srgb, ${mood.to} 65%, transparent)`;
  const H = 100 / ratio;

  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/50 p-3" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} data-mood-pick role="dialog" aria-modal="true" aria-label="범위 고치기" onKeyDown={(e) => e.stopPropagation()} className="flex max-h-full w-full max-w-[720px] select-none flex-col gap-3 overflow-y-auto rounded-2xl bg-surface p-4 shadow-lg *:shrink-0">
        <div className="flex items-center gap-1">
          <h2 className="min-w-0 flex-1 truncate text-ui font-semibold sm:text-title text-primary">범위 고치기</h2>
            <button type="button" disabled={!touch.length && !drawing} title={touch.length || drawing ? undefined : "아직 고친 곳이 없어요"} onClick={() => (drawing ? undoStep() : onChange(photo.it.id, touch.slice(0, -1)))} className={BTN_TEXT_SM}><Icon name="retry" /> 되돌리기</button>
            <button type="button" disabled={!touch.length} title={touch.length ? undefined : "아직 고친 곳이 없어요"} onClick={() => onChange(photo.it.id, [])} className={BTN_TEXT_SM}>처음 범위로</button>
          <button type="button" onClick={() => (shut(), onClose())} className={BTN_MAIN_SM}>완료</button>
        </div>
        <div className="flex justify-center rounded-xl bg-muted">
          <div
            ref={pad}
            tabIndex={0}
            role="application"
            aria-label={`${nameOf(photo)} · 화살표로 붓을 옮기고 ${tool === "lasso" ? "스페이스로 꼭짓점을 찍고 엔터로" : "스페이스로"} ${cut ? "빼요" : "더해요"}`}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onPointerLeave={() => !going.current && setAt(null)}
            onKeyDown={keys}
            className={`relative touch-none overflow-hidden rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-focus ${tool === "brush" ? "cursor-none" : "cursor-crosshair"}`}
            style={{ aspectRatio: ratio, width: `min(100%, calc((100dvh - 350px) * ${ratio}))` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob */}
            {src && <img src={src} alt="" draggable={false} onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} className="pointer-events-none h-full w-full" />}
            <svg aria-hidden viewBox={`0 0 100 ${H}`} className="pointer-events-none absolute inset-0 h-full w-full">
              {line && tool === "lasso" && (
                <>
                  <polygon points={dots(line)} fill={ink} fillOpacity=".4" />
                  {[["#000", 3, undefined], ["#fff", 1.5, "5 4"]].map(([color, w, dash]) => (
                    <polyline key={color} points={dots(busy ? [...line, line[0], line[1]] : at ? [...line, ...at] : line)} fill="none" stroke={color as string} strokeOpacity={w === 3 ? 0.55 : 1} strokeWidth={w} strokeDasharray={dash} vectorEffect="non-scaling-stroke" />
                  ))}
                  {!busy && <circle cx={line[0] * 100} cy={line[1] * 100} r="1.4" fill="#fff" stroke="#000" strokeOpacity=".55" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
                </>
              )}
              {line && tool === "brush" && <polyline points={(line.length < 3 ? [...line, line[0] + 0.0001, line[1]] : line).map((v) => v * 100).join(" ")} fill="none" stroke={ink} strokeWidth={size} strokeLinecap="round" strokeLinejoin="round" />}
              {at && (tool === "brush" || keyed) && (
                <>
                  <circle cx={at[0] * 100} cy={at[1] * 100} r={tool === "brush" ? size / 2 : 1} fill="none" stroke="#000" strokeOpacity=".55" strokeWidth="3" vectorEffect="non-scaling-stroke" />
                  <circle cx={at[0] * 100} cy={at[1] * 100} r={tool === "brush" ? size / 2 : 1} fill="none" stroke="#fff" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
                </>
              )}
            </svg>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start sm:gap-x-4">
          <div role="group" aria-label="도구" className={SEG}>
            {TOOLS.map(([t, icon, name]) => (
              <button key={t} type="button" aria-pressed={tool === t} onClick={() => (shut(), setTool(t), setLine(null))} className={seg(tool === t)}><span className="max-sm:hidden"><Icon name={icon} /></span> {name}</button>
            ))}
          </div>
          <div role="group" aria-label="더하기 · 빼기" className={SEG}>
            <button type="button" aria-pressed={!cut} onClick={() => setCut(false)} className={seg(!cut)}><Icon name="plus" /> 더하기</button>
            <button type="button" aria-pressed={cut} onClick={() => setCut(true)} className={seg(cut)}><Icon name="minus" /> 빼기</button>
          </div>
        </div>
        <div className="flex min-h-9 items-center pointer-coarse:min-h-11">
          {tool === "lasso" && (
            <>
              <p className="min-w-0 flex-1 text-sm text-secondary">클릭하면 직선 · 끌면 곡선</p>
              <button type="button" disabled={!drawing || line.length < 6} title={!drawing || line.length < 6 ? "점을 3개 이상 찍어 주세요" : undefined} onClick={shut} className={BTN_SUB_SM}>
                테두리 닫기
              </button>
            </>
          )}
          {tool === "wand" && (
            <label className="flex min-w-[180px] flex-1 items-center gap-2.5 text-sm text-secondary">
              비슷한 정도
              <input type="range" min={3} max={40} value={near} onChange={(e) => setNear(Number(e.target.value))} className="h-8 min-w-0 flex-1 accent-[var(--color-blue-600)] pointer-coarse:h-11" />
              <span className="w-8 text-right tabular-nums">{near}</span>
            </label>
          )}
          {tool === "brush" && <label className="flex min-w-[180px] flex-1 items-center gap-2.5 text-sm text-secondary">
            붓 크기
            <input type="range" min={MIN} max={MAX} value={size} onChange={(e) => setSize(Number(e.target.value))} className="h-8 min-w-0 flex-1 accent-[var(--color-blue-600)] pointer-coarse:h-11" />
            <span aria-hidden className="flex h-8 w-8 items-center justify-center"><span className="rounded-full bg-action" style={{ width: 3 + size * 0.9, height: 3 + size * 0.9 }} /></span>
          </label>}
        </div>
        {photos.length > 1 && (
          <div role="group" aria-label="고칠 사진" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 py-1">
            {photos.map((p) => (
              <Strip key={p.it.id} photo={p} mood={touches.get(p.it.id)?.length ? { ...mood, touch: touches.get(p.it.id) } : mood} name={nameOf(p)} on={p.it.id === photo.it.id} onPick={() => (shut(), setId(p.it.id), setAt(null), setLine(null), setBusy(false))} />
            ))}
          </div>
        )}
        <p role="status" className={CAPTION}>{busy ? "칠하는 중…" : tool === "wand" ? "사진을 누르면 이어진 비슷한 색을 한 번에 골라요" : tool === "lasso" ? "처음 점을 누르거나 두 번 누르면 닫혀요" : "문지른 곳을 골라요"}{touch.length > 0 && !busy && ` · ${touch.length}곳 고침`}</p>
      </div>
    </div>,
    document.body,
  );
}

function Strip({ photo, mood, name, on, onPick }: { photo: Photo; mood: Mood; name: string; on: boolean; onPick: () => void }) {
  const src = useObjectUrl(useMood(photo.pick.thumb, mood), false);
  return (
    <button type="button" aria-pressed={on} aria-label={`${name} 고치기`} title={name} onClick={onPick} className={`h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-muted outline-none focus-visible:ring-2 focus-visible:ring-focus ${on ? "ring-2 ring-focus" : "ring-1 ring-default"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob */}
      {src && <img src={src} alt="" draggable={false} className="h-full w-full object-cover" />}
    </button>
  );
}
