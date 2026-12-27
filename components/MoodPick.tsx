"use client";

// 🎨 분위기 바꾸기 (2026-12-27 사용자): 디자인 시스템의 색 하나를 다른 색으로 → 보드 사진에서 그 색이 칠해진 곳만 바꿔 보여요
// - 고르는 동안은 미리 보기, [적용]을 눌러야 저장돼요 (되돌리기 한 번). 사진 원본은 그대로예요
// - 어색한 사진은 눌러서 빼요. 잠근 사진은 건드리지 않아요
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";
import CloseX from "./CloseX";
import { DropButton } from "./Dropper";
import { BTN_MAIN_SM, BTN_SUB_SM, BTN_TEXT_SM, CAPTION, GROUP_TITLE, POPOVER } from "./ui";
import { moodBlob, useMood } from "./useMood";
import { useObjectUrl } from "./useObjectUrl";
import { colorName, shownName } from "@/lib/colorNames";
import { canPaint, moodKey, moodOf, type Mood, type Touch } from "@/lib/mood";
import MoodTouch from "./MoodTouch";
import type { Photo } from "@/lib/spotColor";
import type { StyleItem } from "@/lib/types";

/** 사진 칸 id → 바꿀 색 (undefined = 원래 사진) */
export type MoodPlan = Map<string, Mood | undefined>;
const still = (e: React.SyntheticEvent) => e.stopPropagation();
const W = 300;

export default function MoodPick({ item, photos: all, nameOf, area, onLive, onApply, onView, onClose }: {
  item: StyleItem;
  photos: Photo[];
  nameOf: (p: Photo) => string;
  area: () => DOMRect | null; // 보드가 보이는 네모
  onLive: (plan: MoodPlan | null) => void;
  onApply: (plan: MoodPlan) => void;
  onView: (room: { left: number; bottom: number }) => void; // 창에 가리지 않게 사진들을 보여 줘요
  onClose: () => void;
}) {
  const photos = all.filter((p) => !p.it.locked);
  const colors = [...new Set(item.colors)];
  const name = (c: string) => (item.colors.includes(c) ? shownName(item.names?.[item.colors.indexOf(c)], c) : colorName(c));
  const froms = colors.filter(canPaint);
  const was = photos.find((p) => p.it.mood)?.it.mood;
  const [from, setFrom] = useState<string | undefined>(was?.from ?? froms[0]);
  const [picked, setPicked] = useState<string | null>(was && !froms.includes(was.from) ? was.from : null); // 사진에서 뽑은 바꿀 색
  const [weak, setWeak] = useState(false); // 뽑은 색이 너무 옅어요
  const [to, setTo] = useState<string | null>(was && was.from === from ? was.to : null);
  const [off, setOff] = useState<Set<string>>(() => new Set(was ? photos.filter((p) => !p.it.mood).map((p) => p.it.id) : []));
  const [touches, setTouches] = useState<Map<string, Touch[]>>(() => new Map(photos.flatMap((p) => (p.it.mood?.touch?.length ? [[p.it.id, p.it.mood.touch] as const] : [])))); // 🖌 붓으로 고친 범위
  const [fixing, setFixing] = useState(false);
  const [found, setFound] = useState<{ key: string; ids: Map<string, boolean> }>({ key: "", ids: new Map() });
  const mood = useMemo(() => (from && to ? moodOf(from, to, item.colors, from === picked ? true : undefined) : null), [from, to, item.colors, picked]);
  const key = mood ? moodKey(mood) : "";
  const seen = found.key === key ? found.ids : null;
  const list = photos.filter((p) => seen?.get(p.it.id) || touches.get(p.it.id)?.length);
  const full = (id: string): Mood => { const t = touches.get(id); return t?.length ? { ...mood!, touch: t } : mood!; };
  const looking = !!mood && (seen?.size ?? 0) < photos.length;
  const plan: MoodPlan = new Map(photos.map((p) => [p.it.id, mood ? (off.has(p.it.id) || (seen?.get(p.it.id) === false && !touches.get(p.it.id)?.length) ? undefined : full(p.it.id)) : p.it.mood]));
  const changed = photos.some((p) => (p.it.mood ? moodKey(p.it.mood) : "") !== (plan.get(p.it.id) ? moodKey(plan.get(p.it.id)!) : ""));

  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const now = useRef({ photos, onLive, onClose, onView, plan });
  useEffect(() => {
    now.current = { photos, onLive, onClose, onView, plan };
  });
  // 어느 사진에 그 색이 있는지 (칸이 그리는 것과 같은 그림을 써서 한 번만 계산해요)
  useEffect(() => {
    if (!mood) return;
    let live = true;
    for (const p of now.current.photos) {
      const put = (has: boolean) => live && setFound((f) => ({ key, ids: new Map(f.key === key ? f.ids : []).set(p.it.id, has) }));
      if (p.pick.thumb) void moodBlob(p.pick.thumb, mood, { wanted: () => live }).then((m) => m && put(!!m.blob), () => put(false));
      else put(false);
    }
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mood는 key로 견줘요
  }, [key]);
  const sign = `${key}/${[...off].join()}/${seen?.size ?? 0}/${JSON.stringify([...touches])}`;
  useEffect(() => {
    now.current.onLive(now.current.plan);
  }, [sign]);
  useEffect(() => {
    const el = box.current;
    el?.querySelector<HTMLElement>("[aria-pressed]")?.focus({ preventScroll: true });
    // 📱 아래 창이 떠 있는 동안 화면을 더 밀어 올릴 수 있게 → 창 위로 보드가 넉넉히 보여요
    const phone = innerWidth < 700;
    if (el && phone) document.body.style.paddingBottom = `${el.offsetHeight + 16}px`;
    if (el) now.current.onView(innerWidth >= 700 ? { left: W + 40, bottom: 0 } : { left: 0, bottom: el.offsetHeight + 16 });
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("[data-dropper], [aria-modal=true]")) return;
      e.stopPropagation();
      now.current.onClose();
    };
    window.addEventListener("keydown", esc, true);
    return () => {
      window.removeEventListener("keydown", esc, true);
      if (phone) document.body.style.paddingBottom = "";
      now.current.onLive(null);
    };
  }, []);

  const pickFrom = (c: string) => {
    setWeak(false);
    setFrom(c);
    setOff(new Set());
    setTouches(new Map());
    if (c === to) setTo(null);
  };
  const chip = (c: string, on: boolean, pick: () => void, label: string) => (
    <button key={c} type="button" aria-pressed={on} aria-label={label} title={name(c)} onClick={pick} className="flex min-w-0 flex-col items-center gap-1 rounded-lg p-1 outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus">
      <span className={`h-9 w-full rounded-lg ${on ? "ring-2 ring-focus ring-offset-2" : "ring-1 ring-inset ring-black/10"}`} style={{ background: c }} />
      <span className={`w-full truncate text-center text-xs ${on ? "font-semibold text-selected" : "text-secondary"}`}>{name(c)}</span>
    </button>
  );
  const custom = to && !colors.includes(to) ? to : null;
  const r = typeof window === "undefined" ? null : area();
  const wide = typeof window !== "undefined" && innerWidth >= 700;
  const top = typeof window === "undefined" ? 8 : Math.max(8, Math.min((r?.top ?? 0) + 12, innerHeight - 540)); // 낮은 화면에서도 [적용]까지 보이게
  const place: React.CSSProperties = wide ? { width: W, left: Math.max(8, (r?.left ?? 0) + 12), top, maxHeight: `calc(100dvh - ${top + 12}px)` } : { left: 8, right: 8, bottom: 8, maxHeight: "56dvh" };

  return createPortal(
    <div ref={box} data-mood-pick role="dialog" aria-label="분위기 바꾸기" onPointerDown={still} onKeyDown={still} className={`fixed z-[120] flex select-none flex-col gap-3 overflow-y-auto *:shrink-0 ${POPOVER}`} style={place}>
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-ui font-semibold text-primary">분위기 바꾸기</p>
        <CloseX onClose={onClose} className="pointer-coarse:h-11 pointer-coarse:w-11" />
      </div>
      {!photos.length ? (
        <p className="text-sm text-secondary">보드에 바꿀 사진이 없어요. 자료 사진을 먼저 놓아 주세요.</p>
      ) : (
        <>
          <div role="group" aria-label="바꿀 색" className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <p className={GROUP_TITLE}>바꿀 색</p>
              <DropButton
                was={from}
                what="바꿀 색"
                label="사진에서 뽑기"
                onDrop={(d) => {
                  if (!canPaint(d.hex)) return setWeak(true);
                  if (!froms.includes(d.hex)) setPicked(d.hex);
                  pickFrom(d.hex);
                }}
                className={`${BTN_TEXT_SM} -my-1`}
              />
            </div>
            <div className="grid grid-cols-4 gap-1">{[...froms, ...(picked ? [picked] : [])].map((c) => chip(c, c === from, () => pickFrom(c), `${name(c)} 바꾸기`))}</div>
            {(weak || !froms.length) && <p role="alert" className={CAPTION}>회색이나 아주 밝은 색은 벽과 구분이 안 돼요. 또렷한 색을 뽑아 주세요.</p>}
          </div>
          <div role="group" aria-label="새 색" className="flex flex-col gap-1.5">
            <p className={GROUP_TITLE}>새 색</p>
            <div className="grid grid-cols-4 gap-1">
              {colors.filter((c) => c !== from).map((c) => chip(c, c === to, () => setTo(c), `${name(c)}으로 칠하기`))}
              {custom && chip(custom, true, () => {}, `${colorName(custom)}으로 칠하기`)}
            </div>
            <div className="flex gap-2">
              <DropButton was={to} what="새 색" onDrop={(d) => setTo(d.hex)} label="스포이드" className={`${BTN_SUB_SM} flex-1`} />
              <label className={`${BTN_SUB_SM} relative flex-1 cursor-pointer focus-within:ring-2 focus-within:ring-focus`}>
                <Icon name="palette" /> 직접 고르기
                <input ref={input} type="color" aria-label="직접 고르기" value={(to ?? from ?? "#888888").toLowerCase()} onChange={(e) => setTo(e.target.value.toUpperCase())} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
              </label>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <p role="status" className={mood && !looking ? "text-xs font-medium text-secondary" : CAPTION}>
              {!mood ? "새 색을 고르면 보드 사진에 미리 보여요" : looking ? `사진에서 찾는 중 ${seen?.size ?? 0}/${photos.length}` : list.length ? `사진 ${list.filter((p) => !off.has(p.it.id)).length}장이 바뀌어요 · 누르면 빼요` : "이 색이 칠해진 사진이 없어요"}
            </p>
            {mood && list.length > 0 && (
              <div role="group" aria-label="바꿀 사진" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 py-1">
                {list.map((p) => (
                  <PhotoChip key={p.it.id} photo={p} mood={full(p.it.id)} name={nameOf(p)} on={!off.has(p.it.id)} onToggle={() => setOff((o) => { const n = new Set(o); if (!n.delete(p.it.id)) n.add(p.it.id); return n; })} />
                ))}
              </div>
            )}
          </div>
          {fixing && mood && (
            <MoodTouch
              photos={[...list, ...photos.filter((p) => !list.includes(p))]}
              first={(list.find((p) => !off.has(p.it.id)) ?? photos[0]).it.id}
              mood={mood}
              touches={touches}
              nameOf={nameOf}
              onChange={(id, t) => {
                setTouches((m) => new Map(m).set(id, t));
                if (t.length) setOff((o) => { const n = new Set(o); n.delete(id); return n; }); // 고친 사진은 다시 넣어요
              }}
              onClose={() => setFixing(false)}
            />
          )}
          <div className="sticky -bottom-3 -mx-3 -mb-3 flex items-center gap-2 bg-surface px-3 pb-3 pt-1">
            {was && (
              <button type="button" onClick={() => onApply(new Map(photos.map((p) => [p.it.id, undefined])))} className={BTN_TEXT_SM}>
                <Icon name="retry" /> 원래대로
              </button>
            )}
            <span className="flex-1" />
            {mood && !looking && (
              <button type="button" onClick={() => setFixing(true)} className={BTN_SUB_SM}>
                범위 고치기
              </button>
            )}
            <button type="button" disabled={!mood || looking || !changed} title={!mood ? "새 색을 먼저 골라 주세요" : looking ? "사진을 다 찾으면 켜져요" : !changed ? "바뀐 것이 없어요" : undefined} onClick={() => onApply(plan)} className={BTN_MAIN_SM}>
              적용
            </button>
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}

function PhotoChip({ photo, mood, name, on, onToggle }: { photo: Photo; mood: Mood; name: string; on: boolean; onToggle: () => void }) {
  const src = useObjectUrl(useMood(photo.pick.thumb, on ? mood : undefined), false);
  return (
    <button type="button" aria-pressed={on} aria-label={`${name} 바꾸기`} title={name} onClick={onToggle} className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-muted outline-none focus-visible:ring-2 focus-visible:ring-focus ${on ? "ring-2 ring-focus" : "ring-1 ring-default"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob */}
      {src && <img src={src} alt="" draggable={false} className="h-full w-full object-cover" />}
      {on && <span aria-hidden className="absolute bottom-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-selected-strong text-white"><Icon name="check" className="h-3 w-3" /></span>}
    </button>
  );
}
