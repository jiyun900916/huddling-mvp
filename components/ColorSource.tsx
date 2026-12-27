"use client";

// 🎯 색 출처 · 색 뽑기 (2026-12-27 사용자)
// - 보는 중: 색을 누르면 그 색이 나온 사진들을 잠깐(2.2초) 짚어요. 나머지는 제 색 그대로 옅게 (대문 체험과 같은 모양)
// - 편집 중: 색을 누르면 사진 위에 동그라미가 떠요. 옮기면 그 자리 색으로, 크기를 바꾸면 그 안에서 가장 많은 색으로
// - 저장은 손을 뗄 때 한 번 = 되돌리기 한 번. 사진은 바꾸지 않아요
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";
import CloseX from "./CloseX";
import { colorUnder, DropButton, DropLayer, setDropSource, type Drop, type DropSource, type Look } from "./Dropper";
import { BTN_SUB_SM, BTN_TEXT_SM, CAPTION, POPOVER } from "./ui";
import { centerCrop, cropStyle } from "@/lib/crop";
import { colorName } from "@/lib/colorNames";
import { recolor } from "@/lib/recolor";
import { moodKey } from "@/lib/mood";
import { moodBlob } from "./useMood";
import { colorIn, findColor, labOfHex, pixelAt, shotOf, shotOfBlob, toBoardAt, toImage, type Found, type Photo, type Shot } from "@/lib/spotColor";
import type { ColorSpot, StyleItem } from "@/lib/types";

const SHOW_MS = 2200;
const R_MIN = 0.01;
const R_MAX = 0.3;
const R0 = 0.05;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const still = (e: React.SyntheticEvent) => e.stopPropagation();
export type SourceAsk = { id: string; i: number; see?: string; rect: DOMRect; key: number };

/** 스포이드가 보드의 사진을 원본에서 읽게 해요 (자르기 · 회전해도 정확한 색) */
export function BoardDropper({ canvas, scale, photos, nameOf }: { canvas: React.RefObject<HTMLDivElement | null>; scale: number; photos: () => Photo[]; nameOf: (p: Photo) => string }) {
  const look = useRef<DropSource["look"]>(() => null);
  const shots = useRef(new Map<string, Shot | null | "reading">());
  const src = useRef<DropSource | null>(null);
  useEffect(() => {
    look.current = (x, y): Look | null => {
      const el = document.elementsFromPoint(x, y).find((e) => !e.closest("[data-dropper]"));
      const id = el?.closest<HTMLElement>("[data-board-item]")?.dataset.boardItem;
      const photo = id ? photos().find((p) => p.it.id === id) : undefined;
      const r = canvas.current?.getBoundingClientRect();
      const at = photo && r ? toImage(photo, (x - r.left) / scale, (y - r.top) / scale) : null;
      if (photo && at) {
        const { mood } = photo.it;
        const k = mood ? `${photo.pick.id} ${moodKey(mood)}` : photo.pick.id;
        const s = shots.current.get(k);
        if (s === undefined) {
          shots.current.set(k, "reading"); // 읽는 동안 한 번만
          // 분위기를 바꾼 사진은 지금 보이는 색을 읽어요
          const blob = photo.pick.thumb ?? photo.pick.image;
          void (mood && blob ? moodBlob(blob, mood).then((p) => shotOfBlob(p?.blob ?? blob), () => null) : shotOf(photo.pick)).then((v) => {
            shots.current.set(k, v);
            src.current?.ready?.();
          });
          return null;
        }
        if (s === "reading") return null; // 다 읽으면 다시 봐요. 그동안 뒤 바탕색을 집지 않게 (폰에서 톡 누를 때)
        if (s)
          return {
            hex: pixelAt(s, at[0], at[1]),
            on: { id: photo.it.id, x: at[0], y: at[1] },
            ...(mood ? { from: nameOf(photo) } : { spot: { pickId: k, x: at[0], y: at[1], r: R_MIN } }), // 바꾼 색은 원본에 없어서 출처로 남기지 않아요
          };
      }
      const hex = colorUnder(x, y);
      return hex ? { hex, from: photo ? nameOf(photo) : undefined } : null;
    };
  });
  useEffect(() => {
    const kept = shots.current;
    src.current = { look: (x, y) => look.current(x, y), area: () => canvas.current?.parentElement?.getBoundingClientRect() ?? null };
    const off = setDropSource(src.current);
    return () => {
      off();
      kept.clear();
    };
  }, [canvas]);
  return <DropLayer />;
}

/** 보는 중: 이 색이 나온 사진을 잠깐 짚어요 */
export function SourceShow({ hex, at, photos, canvas, scale, z, onFound, onEnd }: { hex: string; at?: ColorSpot; photos: () => Photo[]; canvas: React.RefObject<HTMLDivElement | null>; scale: number; z: number; onFound: (list: Found[]) => void; onEnd: () => void }) {
  const [list, setList] = useState<Found[] | null>(null);
  const [on, setOn] = useState(false);
  const now = useRef({ photos, onFound, onEnd, at, scale });
  useEffect(() => {
    now.current = { photos, onFound, onEnd, at, scale };
  });
  useEffect(() => {
    let live = true;
    const ts: number[] = [];
    const later = (f: () => void, ms: number) => ts.push(window.setTimeout(() => live && f(), ms));
    void findColor(hex, now.current.photos()).then((all) => {
      if (!live) return;
      // 직접 뽑은 자리가 있으면 그 사진을 맨 앞에, 그 자리로
      const mine = now.current.at;
      const got = all.map((f) => (mine && f.photo.pick.id === mine.pickId ? { ...f, spot: { ...mine, r: Math.max(mine.r, R0) } } : f));
      // 지금 화면에 보이는 사진부터 짚어요
      const c = canvas.current?.getBoundingClientRect();
      const v = canvas.current?.parentElement?.getBoundingClientRect();
      const inView = (f: Found) => {
        if (!c || !v) return true;
        const b = toBoardAt(f.photo, f.spot.x, f.spot.y);
        const [x, y] = [c.left + b.x * now.current.scale, c.top + b.y * now.current.scale];
        return x > v.left && x < v.right && y > v.top && y < Math.min(v.bottom, innerHeight) - 90; // 아래 도구 막대에 가리는 곳은 빼고
      };
      got.sort((a, b) => Number(inView(b)) - Number(inView(a)));
      now.current.onFound(got);
      if (!got.length) return now.current.onEnd();
      setList(got);
      later(() => setOn(true), 30);
      later(() => setOn(false), SHOW_MS);
      later(() => now.current.onEnd(), SHOW_MS + 320);
    });
    return () => {
      live = false;
      ts.forEach(clearTimeout);
    };
  }, [hex, canvas]);
  if (!list) return null;
  return (
    <div data-no-shot aria-hidden className={`pointer-events-none absolute left-0 top-0 transition-opacity duration-300 motion-reduce:transition-none ${on ? "opacity-100" : "opacity-0"}`} style={{ zIndex: z }}>
      {photos().map((p) => (
        <Veil key={p.it.id} photo={p} found={list.find((f) => f.photo.it.id === p.it.id)} pale={labOfHex(hex)[0] > 85} scale={scale} />
      ))}
      {list.slice(0, 4).map((f) => {
        const b = toBoardAt(f.photo, f.spot.x, f.spot.y);
        const d = clamp(Math.min(f.photo.it.w, f.photo.it.h) * scale * 0.4, 14, 36); // 작게 보이는 사진에선 동그라미도 작게
        return <span key={f.photo.it.id} className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_6px_rgb(0_0_0/0.35)]" style={{ left: b.x * scale, top: b.y * scale, width: d, height: d }} />;
      })}
    </div>
  );
}
/** 그 색이 아닌 곳만 덮는 얇은 막. 밝은 색은 나머지를 조금 어둡게 해야 보여요 */
function Veil({ photo, found, pale, scale }: { photo: Photo; found?: Found; pale: boolean; scale: number }) {
  const { it, ratio } = photo;
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const x = c?.getContext("2d");
    if (!c || !x || !found) return;
    c.width = found.w;
    c.height = found.h;
    const d = x.createImageData(found.w, found.h);
    for (let i = 0; i < found.hit.length; i++) {
      d.data.fill(pale ? 0 : 255, i * 4, i * 4 + 3);
      d.data[i * 4 + 3] = ((pale ? 90 : 158) * (255 - found.hit[i])) / 255;
    }
    x.putImageData(d, 0, 0);
  }, [found, pale]);
  if (it.mask) return null; // 도형으로 자른 사진은 동그라미만
  const crop = it.crop ?? centerCrop(ratio, it.w / it.h);
  return (
    <span
      className="absolute overflow-hidden"
      style={{ left: it.x * scale, top: it.y * scale, width: it.w * scale, height: it.h * scale, borderRadius: (it.radius ?? 6) * scale, transform: `rotate(${it.rotate}deg) scale(${it.flipX ? -1 : 1}, ${it.flipY ? -1 : 1})`, background: found ? undefined : pale ? "rgb(0 0 0 / .35)" : "rgb(255 255 255 / .62)" }}
    >
      {found && <canvas ref={ref} className="absolute max-w-none" style={cropStyle(crop, ratio, it.w / it.h)} />}
    </span>
  );
}

/** 편집 중: 색 창 + 사진 위 동그라미 */
export function ColorPick({
  item,
  i,
  rect,
  photos,
  nameOf,
  canvas,
  scale,
  z,
  onLive,
  onChange,
  onGo,
  onClose,
}: {
  item: StyleItem;
  i: number; // -1 = 새 색
  rect: DOMRect;
  photos: () => Photo[];
  nameOf: (p: Photo) => string;
  canvas: React.RefObject<HTMLDivElement | null>;
  scale: number;
  z: number;
  onLive: (hex: string | null) => void;
  onChange: (patch: ReturnType<typeof recolor>) => void;
  onGo: (box: { x: number; y: number; w: number; h: number }) => void;
  onClose: () => void;
}) {
  const hex = item.colors[i] as string | undefined;
  const mine = hex ? item.spots?.[hex] : undefined;
  const [at, setAt] = useState<ColorSpot | null>(null);
  const [live, setLive] = useState<string | null>(null);
  const [looked, setLooked] = useState(false);
  const [side, setSide] = useState<{ left: number; top: number } | null>(null); // 사진을 크게 보는 동안 창은 보드 왼쪽에
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const drag = useRef<{ size: boolean; id: number; dx: number; dy: number } | null>(null);
  const moved = useRef<{ hex: string; at: ColorSpot } | null>(null);
  const shot = useRef(new Map<string, Shot | null>());
  const now = useRef({ item, onChange, onClose, photos, hex, mine });
  useEffect(() => {
    now.current = { item, onChange, onClose, photos, hex, mine };
  });
  const photo = at ? photos().find((p) => p.pick.id === at.pickId) : undefined;
  const pin = photo && at ? toBoardAt(photo, at.x, at.y) : null;

  /** 동그라미가 작거나 가려져 있으면 그 사진을 크게 보여요 (창을 닫으면 원래 화면으로) */
  const show = (p: Photo, spot: ColorSpot, always = false) => {
    const c = canvas.current;
    const view = c?.parentElement?.getBoundingClientRect();
    if (!c || !view) return;
    const r = c.getBoundingClientRect();
    const b = toBoardAt(p, spot.x, spot.y);
    const [x, y] = [r.left + b.x * scale, r.top + b.y * scale];
    const w = box.current?.getBoundingClientRect();
    const hid = !c.contains(document.elementFromPoint(x, y)) || (w && x > w.left - 60 && x < w.right + 60 && y > w.top - 60 && y < w.bottom + 60);
    if (!always && !hid && Math.min(p.it.w, p.it.h) * scale >= 140) return;
    setSide({ left: Math.max(8, view.left + 24), top: clamp(view.top + 64, 8, innerHeight - 260) });
    // 넓은 화면은 창이 왼쪽 · 폰은 창이 아래 → 남은 자리에 사진이 다 보이게
    const { x: bx, y: by, w: bw, h: bh } = p.it;
    if (innerWidth >= 700) return onGo({ x: bx - bw * 1.1, y: by - bh * 0.15, w: bw * 2.3, h: bh * 1.4 });
    const free = Math.max(120, (w?.top ?? view.bottom) - view.top);
    const [top, k] = [64, bh / Math.max(60, free - 64 - 24)]; // k = 화면 1칸이 사진에서 얼마인지
    onGo({ x: bx - bw * 0.1, y: by - top * k, w: bw * 1.2, h: view.height * k });
  };

  // 이 색의 자리: 직접 뽑았으면 그 자리, 아니면 사진에서 가장 잘 보이는 곳
  useEffect(() => {
    let on = true;
    const { hex: h, mine: m, photos: ps } = now.current;
    const start = async () => {
      const list = ps();
      let spot: ColorSpot | null = m?.at && list.some((p) => p.pick.id === m.at!.pickId) ? m.at : null;
      if (!spot && h) spot = (await findColor(h, list))[0]?.spot ?? null;
      if (!on) return;
      if (spot) {
        setAt(spot);
        const p = list.find((q) => q.pick.id === spot.pickId)!;
        const s = await shotOf(p.pick);
        shot.current.set(p.pick.id, s);
        if (on) show(p, spot);
      }
      setLooked(true);
    };
    void start();
    return () => {
      on = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 창을 열 때 한 번만 찾아요
  }, []);

  useEffect(() => {
    box.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    const out = (e: PointerEvent) => {
      if (e.target instanceof Element && !e.target.closest("[data-color-pick], [data-dropper]")) now.current.onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("[data-dropper]")) return;
      e.stopPropagation();
      now.current.onClose();
    };
    window.addEventListener("pointerdown", out, true);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("pointerdown", out, true);
      window.removeEventListener("keydown", key, true);
    };
  }, []);
  // 색판 창을 닫을 때 한 번만 저장
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const done = () => {
      setAt(null);
      now.current.onChange(recolor(now.current.item, i, el.value.toUpperCase()));
      if (i < 0) now.current.onClose();
    };
    el.addEventListener("change", done);
    return () => el.removeEventListener("change", done);
  }, [i, hex]);

  const read = (spot: ColorSpot) => {
    setAt(spot);
    const s = shot.current.get(spot.pickId);
    if (!s) {
      const p = photos().find((q) => q.pick.id === spot.pickId);
      if (s === undefined && p) void shotOf(p.pick).then((v) => shot.current.set(spot.pickId, v));
      return;
    }
    const h = colorIn(s, spot.x, spot.y, spot.r);
    moved.current = { hex: h, at: spot };
    setLive(h);
    onLive(h);
  };
  const save = () => {
    const m = moved.current;
    moved.current = null;
    setLive(null);
    onLive(null);
    if (m) onChange(recolor(item, i, m.hex, m.at));
  };
  const boardAt = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / scale, (e.clientY - r.top) / scale] as const;
  };
  const down = (e: React.PointerEvent, size: boolean) => {
    e.stopPropagation();
    if (e.button || !pin || !at) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const [x, y] = boardAt(e);
    drag.current = { size, id: e.pointerId, dx: size ? Math.hypot(x - pin.x, y - pin.y) - at.r * pin.side : pin.x - x, dy: pin.y - y };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || !at || !pin) return;
    const [x, y] = boardAt(e);
    if (d.size) return read({ ...at, r: clamp((Math.hypot(x - pin.x, y - pin.y) - d.dx) / pin.side, R_MIN, R_MAX) });
    // 다른 사진 위로 끌면 그 사진에서 뽑아요
    for (const p of photos()) {
      const uv = toImage(p, x + d.dx, y + d.dy);
      if (uv) return read({ ...at, pickId: p.pick.id, x: uv[0], y: uv[1] });
    }
  };
  const up = (e: React.PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    save();
  };
  const keys = (e: React.KeyboardEvent) => {
    if (!at || !photo) return;
    const s = e.shiftKey ? 0.05 : 0.01;
    const m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
    const g = e.key === "+" || e.key === "=" ? 0.01 : e.key === "-" ? -0.01 : 0;
    if (!m && !g) return;
    e.preventDefault();
    e.stopPropagation();
    const next = { ...at, x: clamp(at.x + (m?.[0] ?? 0), 0, 1), y: clamp(at.y + (m?.[1] ?? 0), 0, 1), r: clamp(at.r + g, R_MIN, R_MAX) };
    if (toBoardAt(photo, next.x, next.y).seen) read(next);
  };
  const dropped = (d: Drop) => {
    setAt(d.spot ?? null);
    onChange(recolor(item, i, d.hex, d.spot));
    if (d.spot) {
      const p = photos().find((q) => q.pick.id === d.spot!.pickId);
      if (p) void shotOf(p.pick).then((v) => shot.current.set(p.pick.id, v));
    }
    if (i < 0) onClose();
  };

  const color = live ?? hex;
  const wide = typeof window !== "undefined" && innerWidth >= 700;
  const W = 260;
  const place: React.CSSProperties = wide
    ? side
      ? { width: W, ...side }
      : { width: W, left: clamp(rect.left, 8, innerWidth - W - 8), ...(rect.bottom + 250 > innerHeight ? { bottom: clamp(innerHeight - rect.top + 8, 8, innerHeight - 250) } : { top: rect.bottom + 8 }) }
    : { left: 8, right: 8, bottom: 8 };
  const size = at && pin ? Math.max(20, at.r * pin.side * scale * 2) : 0;
  const gap = Math.max(size / 2 + 10, 34) * Math.SQRT1_2;
  return (
    <>
      {pin && at && (
        <div data-no-shot data-color-pick className="absolute" style={{ zIndex: z, left: pin.x * scale, top: pin.y * scale }}>
          <button
            type="button"
            aria-label="색 뽑는 자리 · 화살표로 옮기고 + − 로 크기 바꾸기"
            title="끌어서 옮기기"
            onPointerDown={(e) => down(e, false)}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={keys}
            onKeyUp={() => moved.current && save()}
            className="group/pin absolute left-0 top-0 flex -translate-x-1/2 -translate-y-1/2 cursor-move touch-none items-center justify-center rounded-full outline-none"
            style={{ width: Math.max(44, size), height: Math.max(44, size) }}
          >
            <span className="rounded-full border-2 border-white shadow-[0_0_0_1.5px_var(--background-color-action),0_1px_6px_rgb(0_0_0/0.4)] group-focus-visible/pin:ring-4 group-focus-visible/pin:ring-focus" style={{ width: size, height: size }} />
          </button>
          <span
            role="presentation"
            title="끌어서 크기 바꾸기"
            onPointerDown={(e) => down(e, true)}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            className="absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize touch-none items-center justify-center"
            style={{ left: gap, top: gap }}
          >
            <span className="h-4 w-4 rounded-full bg-white shadow-[0_0_0_1.5px_var(--background-color-action),0_1px_4px_rgb(0_0_0/0.35)]" />
          </span>
        </div>
      )}
      {createPortal(
        <div ref={box} data-color-pick role="dialog" aria-label={hex ? "색 바꾸기" : "색 더하기"} onPointerDown={still} onKeyDown={still} className={`fixed z-[120] flex select-none flex-col gap-3 pointer-coarse:gap-1.5 ${POPOVER}`} style={place}>
          <div className="flex items-center gap-2.5">
            {color && <span className="h-10 w-10 shrink-0 rounded-lg ring-1 ring-inset ring-black/10" style={{ background: color }} />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-ui font-semibold text-primary">{color ? colorName(color) : "색 더하기"}</p>
              {color && <p className="text-xs tabular-nums text-tertiary">{color}</p>}
            </div>
            <CloseX onClose={onClose} className="pointer-coarse:h-11 pointer-coarse:w-11" />
          </div>
          {hex && looked && (
            <div className="flex min-h-6 items-center gap-2 pointer-coarse:min-h-11 text-xs text-secondary">
              {photo ? (
                <>
                  <span className="shrink-0 text-tertiary">색 출처</span>
                  <button type="button" title="사진으로 가기" onClick={() => at && show(photo, at, true)} className="min-w-0 truncate rounded py-1 font-medium underline-offset-2 hover:underline pointer-coarse:py-3">
                    {nameOf(photo)}
                  </button>
                </>
              ) : (
                <span className="min-w-0 truncate">보드 사진에는 없는 색이에요</span>
              )}
              {mine?.was && mine.was !== hex && (
                <button
                  type="button"
                  onClick={() => {
                    setAt(null);
                    onChange(recolor(item, i, mine.was!));
                    void findColor(mine.was!, photos()).then((l) => setAt(l[0]?.spot ?? null));
                  }}
                  className={`${BTN_TEXT_SM} -my-1 ml-auto shrink-0`}
                >
                  <span aria-hidden className="h-3.5 w-3.5 rounded-full ring-1 ring-inset ring-black/10" style={{ background: mine.was }} /> 추천 색으로
                </button>
              )}
            </div>
          )}
          {photo && at && (
            <label className="flex items-center gap-2.5 text-xs text-secondary">
              원 크기
              <input
                type="range"
                min={R_MIN * 100}
                max={R_MAX * 100}
                value={Math.round(at.r * 100)}
                onChange={(e) => read({ ...at, r: Number(e.target.value) / 100 })}
                onPointerUp={() => save()}
                onKeyUp={() => moved.current && save()}
                className="h-8 min-w-0 flex-1 accent-[var(--color-blue-600)] pointer-coarse:h-11"
              />
            </label>
          )}
          <div className="flex gap-2">
            <DropButton was={hex} onDrop={dropped} label="스포이드" className={`${BTN_SUB_SM} flex-1`} />
            <label className={`${BTN_SUB_SM} relative flex-1 cursor-pointer focus-within:ring-2 focus-within:ring-focus`}>
              <Icon name="palette" /> 직접 고르기
              <input ref={input} type="color" aria-label="직접 고르기" defaultValue={hex ?? "#888888"} key={hex ?? "new"} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
            </label>
          </div>
          {!hex && <p className={CAPTION}>사진에서 뽑거나 직접 골라요</p>}
        </div>,
        document.body,
      )}
    </>
  );
}
