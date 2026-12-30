"use client";

// 🎨 분위기 바꾸기 (2026-12-27 사용자): 디자인 시스템의 색 하나를 다른 색으로 → 보드 사진에서 그 색이 칠해진 곳만 바꿔 보여요
// - 고르는 동안은 미리 보기, [적용]을 눌러야 저장돼요 (되돌리기 한 번). 사진 원본은 그대로예요
// - 어색한 사진은 눌러서 빼요. 잠근 사진은 건드리지 않아요
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";
import CloseX from "./CloseX";
import { DropButton, type Drop } from "./Dropper";
import { BTN_MAIN_SM, BTN_SUB_SM, BTN_TEXT_SM, CAPTION, GROUP_TITLE, POPOVER, SEG } from "./ui";
import { moodBlob, useMood } from "./useMood";
import { useObjectUrl } from "./useObjectUrl";
import { ro } from "./FixNote";
import { colorName, shownName } from "@/lib/colorNames";
import { canPaint, moodKey, moodOf, type Mood, type Touch, type Wide } from "@/lib/mood";
import MoodTouch from "./MoodTouch";
import { colorIn, shotOf, type Photo } from "@/lib/spotColor";
import { PICK_ON, pickVar } from "@/lib/softColor";
import type { StyleItem } from "@/lib/types";

/** 사진 칸 id → 바꿀 색 (undefined = 원래 사진) */
export type MoodPlan = Map<string, Mood | undefined>;
const still = (e: React.SyntheticEvent) => e.stopPropagation();
const W = 300;

export default function MoodPick({ item, photos: all, nameOf, area, slot, onLive, onApply, onView, onClose }: {
  item: StyleItem;
  photos: Photo[];
  nameOf: (p: Photo) => string;
  area: () => DOMRect | null; // 보드가 보이는 네모
  slot?: HTMLElement | null; // 오른쪽 칸 · 떼어 놓은 창 안의 자리 (null = 접어 둠, undefined = 폰의 아래 창)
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
  // 🎯 사진에서 누른 물건 (2026-12-28 사용자: "예시는 선택한 영역에서 바뀌는데 실제는 셀로판지 느낌"). 물건만 / 비슷한 색 모두를 고를 수 있어요
  const [hit, setHit] = useState<{ id: string; at: [number, number] } | null>(() => {
    const p = photos.find((q) => q.it.mood?.only);
    return p ? { id: p.it.id, at: p.it.mood!.only!.at } : null;
  });
  const [every, setEvery] = useState(false);
  const [reach, setReach] = useState<Wide>(photos.find((q) => q.it.mood?.only)?.it.mood?.only?.wide ?? 0);
  const only = !every && hit ? hit : null;
  const [weak, setWeak] = useState(false); // 뽑은 색이 너무 옅어요
  const [to, setTo] = useState<string | null>(was && was.from === from ? was.to : null);
  const [off, setOff] = useState<Set<string>>(() => new Set(was ? photos.filter((p) => !p.it.mood).map((p) => p.it.id) : []));
  const [touches, setTouches] = useState<Map<string, Touch[]>>(() => new Map(photos.flatMap((p) => (p.it.mood?.touch?.length ? [[p.it.id, p.it.mood.touch] as const] : [])))); // 🖌 붓으로 고친 범위
  const [fixing, setFixing] = useState(false);
  const [found, setFound] = useState<{ key: string; ids: Map<string, boolean> }>({ key: "", ids: new Map() });
  const mood = useMemo<Mood | null>(() => {
    if (!from || !to) return null;
    const m = moodOf(from, to, item.colors, from === picked ? true : undefined);
    return only ? { ...m, point: undefined, only: { at: only.at, ...(reach ? { wide: reach } : {}) } } : m;
  }, [from, to, item.colors, picked, only, reach]);
  const key = mood ? moodKey(mood) : "";
  const seen = found.key === key ? found.ids : null;
  const list = photos.filter((p) => seen?.get(p.it.id) || touches.get(p.it.id)?.length);
  const full = (id: string): Mood => { const t = touches.get(id); return t?.length ? { ...mood!, touch: t } : mood!; };
  const looking = !!mood && (seen?.size ?? 0) < photos.length;
  // 물건 하나만 바꿀 땐 다른 사진은 있던 그대로 둬요
  const plan: MoodPlan = new Map(photos.map((p) => [p.it.id, mood && !(only && p.it.id !== only.id) ? (off.has(p.it.id) || (seen?.get(p.it.id) === false && !touches.get(p.it.id)?.length) ? undefined : full(p.it.id)) : p.it.mood]));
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
      if (only && p.it.id !== only.id) put(false);
      else if (p.pick.thumb) void moodBlob(p.pick.thumb, mood, { wanted: () => live }).then((m) => m && put(!!m.blob), () => put(false));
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
    if (!el) return; // 접어 둔 동안
    el.querySelector<HTMLElement>("[aria-pressed]")?.focus({ preventScroll: true });
    if (slot) {
      // 창이 보드 왼쪽을 덮으면 그만큼 비켜서 보여 줘요. 칸이 펼쳐지며 보드 폭이 바뀐 뒤에
      const t = window.setTimeout(() => {
        const [r, w] = [area(), slot.closest("[data-float]")?.getBoundingClientRect()];
        const left = r && w && w.left + w.width / 2 < r.left + r.width / 2 ? Math.max(0, w.right - r.left + 16) : 0;
        now.current.onView({ left, bottom: 0 });
      }, 250);
      return () => clearTimeout(t);
    }
    // 📱 아래 창이 떠 있는 동안 화면을 더 밀어 올릴 수 있게 → 창 위로 보드가 넉넉히 보여요
    const phone = innerWidth < 700;
    if (phone) document.body.style.paddingBottom = `${el.offsetHeight + 16}px`;
    now.current.onView(innerWidth >= 700 ? { left: W + 40, bottom: 0 } : { left: 0, bottom: el.offsetHeight + 16 });
    return () => {
      if (phone) document.body.style.paddingBottom = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 자리가 바뀔 때만
  }, [slot]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("[data-dropper], [aria-modal=true]")) return;
      e.stopPropagation();
      now.current.onClose();
    };
    window.addEventListener("keydown", esc, true);
    return () => {
      window.removeEventListener("keydown", esc, true);
      now.current.onLive(null);
    };
  }, []);

  const pickFrom = (c: string) => {
    setWeak(false);
    setHit(null);
    setFrom(c);
    setOff(new Set());
    setTouches(new Map());
    if (c === to) setTo(null);
  };
  /** 사진에서 누른 자리: 색을 바꿔 보는 중이어도 원본의 색을 읽어요 */
  const dropOn = async (d: Drop) => {
    const p = photos.find((q) => q.it.id === d.on?.id);
    const shot = p && (await shotOf(p.pick));
    const hex = p && d.on && shot ? colorIn(shot, d.on.x, d.on.y, 0.01) : d.hex;
    if (!canPaint(hex)) return setWeak(true);
    if (!froms.includes(hex)) setPicked(hex);
    const keep = to;
    pickFrom(hex);
    setTo(keep === hex ? null : keep);
    if (!p || !d.on || !shot) return;
    setEvery(false);
    setReach(0);
    setHit({ id: p.it.id, at: [Math.round(d.on.x * 1e4) / 1e4, Math.round((d.on.y * shot.h * 1e4) / shot.w) / 1e4] });
  };
  const seg = (on: boolean) => `h-9 min-w-0 flex-1 rounded-md px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-11 ${on ? "bg-surface font-semibold text-selected shadow-sm" : "text-secondary"}`;
  const chip = (c: string, on: boolean, pick: () => void, label: string) => (
    <button key={c} type="button" aria-pressed={on} aria-label={label} title={name(c)} onClick={pick} className="flex min-w-0 flex-col items-center gap-1 rounded-lg p-1 outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus">
      {/* 고른 색은 둘레 선 대신 칸 안의 ✓와 굵은 이름으로 (D397 · 사용자: "선이 너무 많아") */}
      <span className={`h-9 w-full rounded-lg ${on ? PICK_ON : "ring-1 ring-inset ring-black/10"}`} style={{ background: c, ...pickVar(c) }} />
      <span className={`w-full truncate text-center text-xs ${on ? "font-semibold text-primary" : "text-secondary"}`}>{c === picked && label.endsWith("바꾸기") ? "누른 색" : name(c)}</span>
    </button>
  );
  const custom = to && !colors.includes(to) ? to : null;
  const r = typeof window === "undefined" ? null : area();
  const wide = typeof window !== "undefined" && innerWidth >= 700;
  const top = typeof window === "undefined" ? 8 : Math.max(8, Math.min((r?.top ?? 0) + 12, innerHeight - 540)); // 낮은 화면에서도 [적용]까지 보이게
  const place: React.CSSProperties = wide ? { width: W, left: Math.max(8, (r?.left ?? 0) + 12), top, maxHeight: `calc(100dvh - ${top + 12}px)` } : { left: 8, right: 8, bottom: 8, maxHeight: "56dvh" };

  if (slot === null) return null;
  return createPortal(
    <div ref={box} data-mood-pick role={slot ? "group" : "dialog"} aria-label="분위기 바꾸기" onPointerDown={still} onKeyDown={still} className={`flex select-none flex-col gap-3 *:shrink-0 ${slot ? "" : `fixed z-[120] overflow-y-auto ${POPOVER}`}`} style={slot ? undefined : place}>
      {!slot && (
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 text-ui font-semibold text-primary">분위기 바꾸기</p>
          <CloseX onClose={onClose} className="pointer-coarse:h-11 pointer-coarse:w-11" />
        </div>
      )}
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
                label="사진에서 누르기"
                onDrop={(d) => void dropOn(d)}
                className={`${BTN_SUB_SM} -my-1`}
              />
            </div>
            {!hit && <p className={CAPTION}>사진 속 물건을 누르면 그 물건만 바꿔요</p>}
            <div className="grid grid-cols-4 gap-1">{[...froms, ...(picked ? [picked] : [])].map((c) => chip(c, c === from, () => pickFrom(c), `${name(c)} 바꾸기`))}</div>
            {(weak || !froms.length) && <p role="alert" className={CAPTION}>회색이나 아주 밝은 색은 벽과 구분이 안 돼요. 또렷한 색을 뽑아 주세요.</p>}
          </div>
          {hit && (
            <div role="group" aria-label="바꿀 곳" className="flex flex-col gap-1.5">
              <p className={GROUP_TITLE}>바꿀 곳</p>
              <div className={SEG}>
                <button type="button" aria-pressed={!every} onClick={() => setEvery(false)} className={seg(!every)}>누른 물건만</button>
                <button type="button" aria-pressed={every} onClick={() => setEvery(true)} className={seg(every)}>비슷한 색 모두</button>
              </div>
              {!every && (
                <div role="group" aria-label="물건 넓이" className={SEG}>
                  {([[-1, "좁게"], [0, "보통"], [1, "넓게"]] as const).map(([v, label]) => (
                    <button key={v} type="button" aria-pressed={reach === v} onClick={() => setReach(v)} className={seg(reach === v)}>{label}</button>
                  ))}
                </div>
              )}
            </div>
          )}
          <div role="group" aria-label="새 색" className="flex flex-col gap-1.5">
            <p className={GROUP_TITLE}>새 색</p>
            <div className="grid grid-cols-4 gap-1">
              {colors.filter((c) => c !== from).map((c) => chip(c, c === to, () => setTo(c), `${name(c)}${ro(name(c))} 칠하기`))}
              {custom && chip(custom, true, () => {}, `${colorName(custom)}${ro(colorName(custom))} 칠하기`)}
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
          <div className={`sticky flex items-center gap-2 bg-surface pt-1 ${slot ? "-bottom-4 -mx-4 -mb-4 px-4 pb-4" : "-bottom-3 -mx-3 -mb-3 px-3 pb-3"}`}>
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
    slot ?? document.body,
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
