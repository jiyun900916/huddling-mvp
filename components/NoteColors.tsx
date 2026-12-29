"use client";

// 🎨 색 고르기 (slices S39 · S46 · decisions D73 · D76): 포스트잇 · 펜 · 형광펜 · 도형 · 선이 같이 써요. 기본색 + 지금 팔레트 + 무지개 [＋] 색 만들기
// - 색상환(색·연하기) · 채도 · 밝기 · RGB · HEX · 💧 스포이드(보드 위에서는 어디서나 · Dropper.tsx)
// - 내 팔레트: 색 6개씩 5세트까지. 처음엔 안 보이다가 색을 만들면 하나씩 늘어나요
// - 이름: 색을 보고 지은 이름을 회색으로 추천 → Enter·[만들기]면 그대로, 쓰면 쓴 대로 (S40)

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { cleanHex, hexToRgb, hsvToRgb, readableOn, rgbToHex, rgbToHsv, splitAlpha, withAlpha, type Hsv, type Rgb } from "@/lib/color";
import { NOTE_COLORS } from "@/lib/fonts";
import { paletteName } from "@/lib/paletteName";
import Icon from "./Icon";
import { DropButton, startDrop, useCanDrop } from "./Dropper";
import { putAt, showUndo } from "./Undo";
import { Num } from "./Num";
import ReorderChip, { reorderAt, reorderStep, useEditingOff } from "./ReorderChip";
import { PICK_RING, pickVar } from "@/lib/softColor";
import { getPalettes, setPalettes, type Palette, type Palettes } from "@/lib/store";

/** ⠿ 많은 색 (D96): 또렷한 색 · 차분한 색 · 밝은 색 · 연한 색, 8개씩 */
const MORE_COLORS: [string, string][] = [
  ["#E5383B", "또렷한 빨강"], ["#F77F00", "또렷한 주황"], ["#FFC300", "또렷한 노랑"], ["#2DC653", "또렷한 초록"], ["#00B4A6", "또렷한 청록"], ["#1D8CF8", "또렷한 파랑"], ["#6D3BE8", "또렷한 보라"], ["#E0359B", "또렷한 분홍"],
  ["#9B2C2C", "차분한 빨강"], ["#A65A2A", "차분한 갈색"], ["#8A7420", "차분한 겨자"], ["#3B6B3A", "차분한 초록"], ["#1F5F63", "차분한 청록"], ["#2B4C7E", "차분한 남색"], ["#54407A", "차분한 보라"], ["#7D3C5D", "차분한 자주"],
  ["#FF8A80", "밝은 산호"], ["#FFB36B", "밝은 살구"], ["#FFE066", "밝은 노랑"], ["#9BE27B", "밝은 연두"], ["#6FDCCB", "밝은 민트"], ["#85BFFF", "밝은 하늘"], ["#B79CFF", "밝은 라벤더"], ["#FF9BCB", "밝은 분홍"],
  ["#F3D9CE", "연한 살색"], ["#EADBC0", "연한 베이지"], ["#E3E8C4", "연한 올리브"], ["#CFE6D6", "연한 풀색"], ["#CFE3EA", "연한 물색"], ["#D9D6EE", "연한 보라"], ["#BDBDBD", "연한 회색"], ["#525252", "진한 회색"],
];
export const SET_MAX = 5; // 사용자: 5세트까지 (D73)
export const COLOR_MAX = 6; // 사용자: 한 세트에 6색
export const RAINBOW = "conic-gradient(#ff5a5a, #ffd84d, #5fd88a, #4dc8f0, #6b7bff, #e06bea, #ff5a5a)";

// 내 팔레트는 색을 고르는 모든 곳이 같이 봐요
const EMPTY: Palettes = { sets: [], on: 0 };
let mine: Palettes = EMPTY;
let loaded = false;
const subs = new Set<() => void>();
/** 보여 줄 이름: 정한 이름, 없으면 추천 이름 */
export const nameOf = (sets: Palette[], i: number) =>
  sets[i].name ??
  paletteName(
    sets[i].colors,
    sets.flatMap((s, j) => (j !== i && s.name ? [s.name] : [])),
  );
export const savePalettes = (sets: Palette[], on: number) => {
  mine = { sets, on: Math.max(0, Math.min(on, sets.length - 1)) };
  subs.forEach((f) => f());
  void setPalettes(mine).catch(() => {});
};
function subscribe(f: () => void) {
  subs.add(f);
  if (!loaded) {
    loaded = true;
    getPalettes()
      .then((p) => {
        mine = p;
        subs.forEach((g) => g());
      })
      .catch(() => {});
  }
  return () => {
    subs.delete(f);
  };
}
export const nowPalettes = () => mine; // 되돌릴 때: 그사이 바뀐 것까지 (D148)
export const usePalettes = () => useSyncExternalStore(subscribe, () => mine, () => EMPTY);

export default function NoteColors({
  value: full,
  onPick: send,
  what,
  size = "h-7 w-7",
  tabIndex,
  base = NOTE_COLORS,
  ink = false,
  grid = false,
  onNone,
}: {
  base?: [string, string][]; // 기본색 (펜 · 형광펜은 자기 색)
  onNone?: () => void; // 있으면 맨 앞에 [색 없음] 칸. 지금 색이 null 또는 "none"이면 눌린 모습
  grid?: boolean; // ⠿ 많은 색 판도 같이 (D96)
  ink?: boolean; // 펜 · 선 색 = 동그란 칸 (D76)
  value: string | null; // 지금 색 (없으면 null)
  onPick: (c: string) => void;
  what: (name: string) => string; // 화면 읽기 이름
  size?: string;
  tabIndex?: number;
}) {
  const none = full === null || full === "none";
  const { hex, alpha } = splitAlpha(none ? "" : full);
  const value = none ? null : hex;
  /** 색을 바꿔도 불투명도는 그대로 (0%였으면 다시 보이게) (D82) */
  const onPick = (c: string) => send(none ? c : withAlpha(c, alpha || 100));
  const { sets, on } = usePalettes();
  const my = sets[on]?.colors ?? [];
  // ↔ 내 팔레트 색: 길게 누르면 X 표시 · 그 상태에서 끌면 순서 바꾸기 (노트 꾸미기 내 색과 같게, D304)
  const group = `my-${useId()}`;
  const [editing, setEditing] = useState(false);
  const [lifted, setLifted] = useState<string | null>(null);
  useEditingOff(editing, group, useCallback(() => setEditing(false), []));
  const setMy = (colors: string[]) => savePalettes(sets.map((s, i) => (i === on ? { ...s, colors } : s)), on);
  const dropMy = (c: string) => {
    const was = sets;
    setMy(my.filter((x) => x !== c));
    showUndo("내 색을 지웠어요", () => savePalettes(was, on));
  };
  const [at, setAt] = useState<DOMRect | null>(null); // [＋] 자리 — 있으면 창이 열려요
  const back = useRef<HTMLElement | null>(null);
  /** 창을 닫으면 쓰던 자리(글 쓰던 칸)로 돌아가요 (D77) */
  const close = () => {
    setAt(null);
    requestAnimationFrame(() => {
      if (document.activeElement === document.body && back.current?.isConnected) back.current.focus();
    });
  };
  const isBase = (c: string) => base.some(([x]) => x === c);
  /** 새로 만든 색 쓰기: 지금 팔레트 빈자리에도 남겨요 (꽉 찼으면 지금 쓰는 곳에만) */
  const addAndPick = (c: string) => {
    if (!isBase(c) && !my.includes(c)) {
      if (!sets.length) savePalettes([{ colors: [c] }], 0);
      else if (my.length < COLOR_MAX) savePalettes(sets.map((s, i) => (i === on ? { ...s, colors: [...s.colors, c] } : s)), on);
    }
    onPick(c);
  };
  const chip = ([c, name]: [string, string], key = c) => (
    <button
      key={key}
      type="button"
      tabIndex={tabIndex}
      aria-label={what(name)}
      title={name}
      aria-pressed={value === c}
      onClick={() => onPick(c)}
      className={`${size} shrink-0 ${ink ? "rounded-full" : "rounded-md"} ${value === c ? PICK_RING : "ring-1 ring-black/10"}`}
      style={{ background: c, ...pickVar(c) }}
    />
  );
  const [more, setMore] = useState(() => grid && MORE_COLORS.some(([c]) => c === value)); // 판 색을 쓰는 중이면 펼쳐서
  const title = `mr-0.5 max-w-36 truncate whitespace-nowrap text-left text-[11px] text-tertiary`;

  return (
    <>
      <span className={title}>기본색</span>
      {/* ⃠ 색 없음 (D82): 투명(있는데 안 보임)이 아니라 면 · 선 · 종이 자체가 없어요 */}
      {onNone && (
        <button
          type="button"
          tabIndex={tabIndex}
          aria-label={what("없음")}
          title="색 없음"
          aria-pressed={none}
          onClick={onNone}
          className={`relative ${size} shrink-0 overflow-hidden bg-white ${ink ? "rounded-full" : "rounded-md"} ${none ? "ring-2 ring-control ring-offset-1" : "ring-1 ring-black/10"}`}
        >
          <span className="absolute left-1/2 top-1/2 h-[140%] w-px -translate-x-1/2 -translate-y-1/2 rotate-45 bg-state-urgent" aria-hidden />
        </button>
      )}
      {base.map((c) => chip(c))}
      {grid && (
        <button
          type="button"
          tabIndex={tabIndex}
          aria-label="많은 색"
          title={more ? "많은 색 접기" : "많은 색 보기"}
          aria-expanded={more}
          onClick={() => setMore(!more)}
          className={`${size} grid shrink-0 grid-cols-3 place-content-center gap-0.5 rounded-full ${more ? "bg-press" : "hover:bg-hover"}`}
        >
          {["#E5484D", "#F5B800", "#30A46C", "#4DC8F0", "#3E63DD", "#8E4EC6"].map((c) => (
            <span key={c} className="h-1 w-1 rounded-full" style={{ background: c }} />
          ))}
        </button>
      )}
      {grid && more && (
        <span className="grid basis-full grid-cols-8 justify-items-center gap-1 py-1" role="group" aria-label="많은 색">
          {MORE_COLORS.map((c) => chip(c, `more-${c[0]}`))}
        </span>
      )}
      {my.length > 0 && (
        <>
          {sets.length > 1 ? (
            <button
              type="button"
              tabIndex={tabIndex}
              aria-label={`${nameOf(sets, on)} — 다음 팔레트로`}
              title="다음 팔레트"
              onClick={() => savePalettes(sets, (on + 1) % sets.length)}
              className={`${title} ml-1 hover:text-primary`}
            >
              {nameOf(sets, on)} ›
            </button>
          ) : (
            <span className={`${title} ml-1`} title={nameOf(sets, on)}>
              {nameOf(sets, on)}
            </span>
          )}
          {my.map((c) => (
            <ReorderChip
              key={`my-${c}`}
              group={group}
              id={c}
              editing={editing}
              lifted={lifted === c}
              onEdit={setEditing}
              onTap={() => onPick(c)}
              onMove={(x) => {
                setLifted(c);
                const next = reorderAt(my, c, x, group);
                if (next.join() !== my.join()) setMy(next);
              }}
              onMoveEnd={() => setLifted(null)}
              onStep={(by) => setMy(reorderStep(my, c, by))}
              onRemove={() => dropMy(c)}
              label={what(c)}
              removeLabel={`내 색 ${c} 지우기`}
              pressed={value === c}
              tabIndex={tabIndex}
              className={`${size} ${ink ? "rounded-full" : "rounded-md"} ${value === c ? PICK_RING : "ring-1 ring-black/10"}`}
              style={{ background: c, ...pickVar(c) }}
            />
          ))}
        </>
      )}
      <button
        type="button"
        tabIndex={tabIndex}
        aria-label="색 만들기"
        title="색 만들기"
        aria-haspopup="dialog"
        aria-expanded={!!at}
        onClick={(e) => {
          back.current = document.activeElement as HTMLElement | null;
          setAt(e.currentTarget.getBoundingClientRect());
        }}
        className={`${size} flex shrink-0 items-center justify-center rounded-full p-1 ring-1 ring-black/10 hover:ring-hover`}
        style={{ background: RAINBOW }}
      >
        <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-xs leading-none text-primary" aria-hidden>
          ＋
        </span>
      </button>
      <DropButton was={value} tabIndex={tabIndex} onDrop={(d) => addAndPick(d.hex)} className={`${size} flex shrink-0 items-center justify-center rounded-full bg-surface text-primary ring-1 ring-black/10 hover:ring-hover`} />
      {!none && <AlphaBar hex={hex} alpha={alpha} tabIndex={tabIndex} onSet={(a) => send(withAlpha(hex, a))} />}
      {at && (
        <ColorMaker
          at={at}
          start={value ?? base[0][0]}
          base={base}
          ink={ink}
          label={ink ? "펜 색 만들기" : "포스트잇 색 만들기"}
          sets={sets}
          on={on}
          onClose={close}
          onUse={(c) => {
            addAndPick(c);
            close();
          }}
        />
      )}
    </>
  );
}

/** 💧 불투명도 (D82): 막대 · 숫자. 놓을 때 한 번만 적용 = 되돌리기 한 번 */
function AlphaBar({ hex, alpha, tabIndex, onSet }: { hex: string; alpha: number; tabIndex?: number; onSet: (a: number) => void }) {
  const [slide, setSlide] = useState<number | null>(null);
  const was = useRef<HTMLElement | null>(null);
  const put = (a: number) => {
    if (a !== alpha) onSet(a);
  };
  const drop = () => {
    if (slide !== null) put(slide);
    setSlide(null);
  };
  return (
    <span className="flex items-center gap-1.5" role="group" aria-label="불투명도">
      <span className="whitespace-nowrap text-[11px] text-tertiary">불투명도</span>
      <input
        type="range"
        min={0}
        max={100}
        tabIndex={tabIndex}
        aria-label="불투명도"
        title="불투명도"
        value={slide ?? alpha}
        onChange={(e) => setSlide(Number(e.target.value))}
        onPointerDown={() => (was.current = document.activeElement as HTMLElement | null)}
        onPointerUp={(e) => {
          drop();
          // 글을 쓰던 중이면 쓰던 칸으로 돌아가요
          if (was.current instanceof HTMLTextAreaElement && was.current.isConnected) was.current.focus();
          else e.currentTarget.blur();
        }}
        onKeyUp={drop}
        onBlur={drop}
        className={`h-4 w-14 cursor-pointer appearance-none rounded-full ring-1 ring-black/10 ${THUMB}`}
        style={{ background: `linear-gradient(to right, transparent, ${hex}), repeating-conic-gradient(#d4d4d4 0 25%, #fff 0 50%) 0 0 / 8px 8px` }}
      />
      <Num label="불투명도 숫자" face="◐" unit="%" tabIndex={tabIndex} value={slide ?? alpha} onSet={(n) => put(Math.min(Math.max(n, 0), 100))} />
    </span>
  );
}

const W = 272;
const WHEEL = 168;
// 막대 손잡이: 속이 비쳐 보이는 흰 동그라미 (크롬·사파리 / 파이어폭스)
const THUMB =
  "[&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-solid [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-transparent [&::-webkit-slider-thumb]:shadow-[0_0_0_1px_rgba(0,0,0,0.4)] [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-solid [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-transparent [&::-moz-range-thumb]:shadow-[0_0_0_1px_rgba(0,0,0,0.4)]";

export function ColorMaker({
  at,
  start,
  base,
  ink,
  label,
  sets,
  on,
  onUse,
  onClose,
}: {
  base: [string, string][];
  ink: boolean;
  label: string;
  at: DOMRect;
  start: string;
  sets: Palette[];
  on: number;
  onUse: (c: string) => void;
  onClose: () => void;
}) {
  const [sel, setSel] = useState<{ set: number; i: number } | null>(null); // 고치려고 고른 색
  const [askSet, setAskSet] = useState<number | null>(null); // 지울지 한 번 더 묻는 팔레트
  // ↔ 팔레트 색 순서 바꾸기 (D304): 길게 누르면 X 표시 · 그 상태에서 끌면
  const palGroup = `pal-${useId()}`;
  const [palEdit, setPalEdit] = useState<number | null>(null); // X 표시가 뜬 팔레트
  const [palLift, setPalLift] = useState<string | null>(null);
  useEditingOff(palEdit !== null, `${palGroup}-${palEdit}`, useCallback(() => setPalEdit(null), []));
  const setSetColors = (si: number, colors: string[]) => savePalettes(sets.map((s, j) => (j === si ? { ...s, colors } : s)), si);
  const [naming, setNaming] = useState(false); // ✎ 이름 바꾸는 중
  const [nameText, setNameText] = useState("");
  const [hsv, setHsv] = useState<Hsv>(() => rgbToHsv(hexToRgb(cleanHex(start) ?? "#FFF3A3")));
  const rgb = hsvToRgb(hsv);
  const hex = rgbToHex(rgb);
  const [typed, setTyped] = useState<string | null>(null); // HEX 칸에 쓰는 중인 글
  const [top, setTop] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const dark = hsv.v < 30; // 검정에서 시작해도 색상환은 밝게 보여 주고, 누르면 밝기를 올려요 (D76)
  const canDrop = useCanDrop();
  const badHex = typed !== null && !cleanHex(typed);

  const setRgb = (next: Rgb) => {
    const n = rgbToHsv(next);
    // 회색이면 색상이 사라지니까 쓰던 색상을 남겨요
    setHsv((p) => (n.s === 0 ? { ...n, h: p.h } : n));
  };

  // 열릴 때 [＋] 위쪽(자리가 없으면 아래쪽)에 맞춰요
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const h = box.offsetHeight;
    const above = at.top - h - 10;
    const want = above >= 8 ? above : at.bottom + 10;
    const id = requestAnimationFrame(() => {
      setTop(Math.max(8, Math.min(want, window.innerHeight - h - 8)));
    });
    return () => cancelAnimationFrame(id);
  }, [at, sets.length, sel]);
  // 자리를 잡아 보이게 된 뒤에 초점을 옮겨요 (숨은 동안은 사파리가 초점을 안 받아서 Esc가 안 들었어요 · D384)
  const placed = top !== null;
  useEffect(() => {
    const box = boxRef.current;
    if (placed && box && !box.contains(document.activeElement)) box.focus();
  }, [placed]);

  useEffect(() => {
    const down = (e: PointerEvent) => {
      if (e.target instanceof Node && boxRef.current?.contains(e.target)) return;
      onClose();
    };
    window.addEventListener("pointerdown", down, true);
    return () => window.removeEventListener("pointerdown", down, true);
  }, [onClose]);

  const turn = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left - r.width / 2;
    const y = e.clientY - r.top - r.height / 2;
    const h = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
    setTyped(null);
    setHsv((p) => ({ ...p, v: p.v < 30 ? 90 : p.v, h, s: Math.min(1, Math.hypot(x, y) / (r.width / 2)) * 100 }));
  };

  const drop = async () => {
    const d = await startDrop(start);
    if (!d) return; // Esc로 그만뒀어요
    setTyped(null);
    setRgb(hexToRgb(d.hex));
  };

  const putIn = (set: number) => {
    const has = sets[set].colors.indexOf(hex);
    if (has >= 0) return setSel({ set, i: has }); // 이미 있는 색이면 그 색을 골라 줘요
    savePalettes(sets.map((s, i) => (i === set ? { ...s, colors: [...s.colors, hex] } : s)), set);
    setSel(null);
  };
  const swapTo = (set: number, at: number, c: string | null) =>
    savePalettes(
      sets.map((s, i) => (i !== set ? s : { ...s, colors: c ? s.colors.map((x, j) => (j === at ? c : x)) : s.colors.filter((_, j) => j !== at) })),
      set,
    );
  /** 다른 팔레트로 옮기기 (쓰던 이름 · 고르던 색은 놓아요) */
  const goSet = (i: number) => {
    savePalettes(sets, i);
    setSel(null);
    setAskSet(null);
    setNaming(false);
    setNameText("");
  };
  /** 이름 정하기: 비어 있으면 회색 추천 이름 그대로 */
  const setName = (i: number, text: string) => {
    const others = sets.flatMap((s, j) => (j !== i && s.name ? [s.name] : []));
    savePalettes(sets.map((s, j) => (j === i ? { ...s, name: text.trim() || paletteName(s.colors, others) } : s)), i);
    setNaming(false);
    setNameText("");
  };
  const selHex = sel ? sets[sel.set]?.colors[sel.i] : undefined;
  const small = "h-7 rounded-full border border-default px-2.5 text-xs hover:border-hover";

  const rad = (hsv.h * Math.PI) / 180;
  const far = (hsv.s / 100) * (WHEEL / 2);
  const bars: ["s" | "v", string, string][] = [
    ["s", "채도", `linear-gradient(to right, ${rgbToHex(hsvToRgb({ ...hsv, s: 0 }))}, ${rgbToHex(hsvToRgb({ ...hsv, s: 100 }))})`],
    ["v", "밝기", `linear-gradient(to right, #000, ${rgbToHex(hsvToRgb({ ...hsv, v: 100 }))})`],
  ];
  const field = "h-8 w-full min-w-0 rounded-lg border text-center text-sm text-primary outline-none max-sm:text-base";

  return createPortal(
    <div
      ref={boxRef}
      role="dialog"
      aria-label={label}
      data-color-maker
      tabIndex={-1}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") onClose();
      }}
      className="fixed z-[80] flex max-h-[calc(100dvh-16px)] flex-col gap-3 overflow-y-auto rounded-2xl bg-white p-4 text-sm text-primary shadow-xl outline-none ring-1 ring-subtle"
      style={{
        width: W,
        left: Math.max(8, Math.min(at.left + at.width / 2 - W / 2, document.documentElement.clientWidth - W - 8)),
        top: top ?? 8,
        visibility: top === null ? "hidden" : undefined,
      }}
    >
      <div className="flex items-center gap-3">
        <span
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-sm text-sm font-medium ${ink ? "ring-1 ring-subtle" : "shadow-md"}`}
          style={ink ? { color: hex } : { background: hex, color: readableOn(hex, "#171717") }}
          aria-hidden
        >
          {ink ? (
            <svg viewBox="0 0 48 48" className="h-full w-full" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round">
              <path d="M9 30C15 12 22 14 23 25s8 10 16-7" />
            </svg>
          ) : (
            "가나"
          )}
        </span>
        <div className="min-w-0 flex-1 text-xs leading-relaxed text-tertiary">
          <p className="font-medium text-primary">{hex}</p>
          <p>RGB {rgb.join(", ")}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="닫기" className="h-8 w-8 shrink-0 self-start rounded-full text-tertiary hover:bg-hover">
          ✕
        </button>
      </div>

      <div
        role="slider"
        tabIndex={0}
        aria-label="색상환"
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={Math.round(hsv.h)}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          turn(e);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) turn(e);
        }}
        onKeyDown={(e) => {
          const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 3 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -3 : 0;
          if (!step) return;
          e.preventDefault();
          setTyped(null);
          setHsv((p) => ({ ...p, h: (p.h + step + 360) % 360 }));
        }}
        className="relative mx-auto shrink-0 cursor-crosshair touch-none rounded-full ring-1 ring-black/10 focus-visible:outline-2 focus-visible:outline-focus"
        style={{
          width: WHEEL,
          height: WHEEL,
          background: "radial-gradient(closest-side, #fff, transparent), conic-gradient(#f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)",
        }}
      >
        <span className="pointer-events-none absolute inset-0 rounded-full bg-black" style={{ opacity: dark ? 0 : (1 - hsv.v / 100) * 0.85 }} aria-hidden />
        <span
          className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ring-1 ring-black/40"
          style={{ left: WHEEL / 2 + Math.sin(rad) * far, top: WHEEL / 2 - Math.cos(rad) * far, background: hex }}
          aria-hidden
        />
      </div>

      {bars.map(([k, label, bg]) => (
        <label key={k} className="flex items-center gap-2 text-xs text-secondary">
          <span className="w-7 shrink-0">{label}</span>
          <input
            type="range"
            min={0}
            max={100}
            aria-label={label}
            value={Math.round(hsv[k])}
            onChange={(e) => {
              const n = Number(e.target.value);
              setTyped(null);
              setHsv((p) => ({ ...p, [k]: n }));
            }}
            className={`h-4 w-full min-w-0 cursor-pointer appearance-none rounded-full ring-1 ring-black/10 ${THUMB}`}
            style={{ background: bg }}
          />
          <span className="w-7 shrink-0 text-right tabular-nums">{Math.round(hsv[k])}</span>
        </label>
      ))}

      <div className="grid grid-cols-[1.7fr_1fr_1fr_1fr] gap-1.5 text-center text-[11px] text-tertiary">
        <label className="flex min-w-0 flex-col gap-1">
          <input
            aria-label="HEX 코드"
            value={typed ?? hex}
            spellCheck={false}
            maxLength={7}
            onChange={(e) => {
              setTyped(e.target.value);
              const c = cleanHex(e.target.value);
              if (c && e.target.value.replace("#", "").trim().length === 6) setRgb(hexToRgb(c));
            }}
            onBlur={() => {
              const c = typed === null ? null : cleanHex(typed);
              if (c) setRgb(hexToRgb(c));
              setTyped(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            className={`${field} ${badHex ? "border-error" : "border-default focus:border-control"}`}
          />
          HEX
        </label>
        {(["R", "G", "B"] as const).map((k, i) => (
          <label key={k} className="flex min-w-0 flex-col gap-1">
            <input
              aria-label={`RGB ${k}`}
              inputMode="numeric"
              value={rgb[i]}
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => {
                const next: Rgb = [...rgb];
                next[i] = Math.min(255, Number(e.target.value.replace(/\D/g, "").slice(0, 3)));
                setTyped(null);
                setRgb(next);
              }}
              className={`${field} border-default focus:border-control`}
            />
            {k}
          </label>
        ))}
      </div>

      {/* 🎨 기본색 · 내 팔레트(있는 것만). 쓰는 팔레트만 펼치고 나머지는 한 줄로 */}
      <div className="flex flex-col gap-2 border-t border-subtle pt-3">
        <p className="text-[11px] text-tertiary">기본색</p>
        <div className="flex gap-1.5" role="group" aria-label="기본색">
          {base.map(([c, name]) => (
            <button
              key={c}
              type="button"
              aria-label={`${name} 불러오기`}
              title={name}
              onClick={() => {
                setTyped(null);
                setSel(null);
                setRgb(hexToRgb(c));
              }}
              className="h-6 w-6 shrink-0 rounded-md ring-1 ring-black/10"
              style={{ background: c }}
            />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2 border-t border-subtle pt-3" role="group" aria-label="내 팔레트">
        {sets.map((s, si) =>
          si !== on ? (
            <button
              key={si}
              type="button"
              aria-label={`${nameOf(sets, si)} 팔레트 쓰기`}
              onClick={() => goSet(si)}
              className="-mx-1 flex h-7 items-center justify-between gap-2 rounded-md px-1 text-left text-xs text-tertiary hover:bg-hover hover:text-primary"
            >
              <span className="truncate">{nameOf(sets, si)}</span>
              <span className="flex shrink-0 overflow-hidden rounded-sm ring-1 ring-black/10" aria-hidden>
                {s.colors.map((c) => (
                  <span key={c} className="h-3.5 w-3.5" style={{ background: c }} />
                ))}
              </span>
            </button>
          ) : (
            <div key={si} className="flex flex-col gap-1.5">
              <div className="flex h-7 items-center gap-1">
                {naming || !s.name ? (
                  <>
                    {/* 회색 글 = 색을 보고 지은 추천 이름 */}
                    <input
                      key={`name-${si}`}
                      autoFocus={naming}
                      aria-label="팔레트 이름"
                      value={nameText}
                      maxLength={20}
                      placeholder={paletteName(
                        s.colors,
                        sets.flatMap((x, j) => (j !== si && x.name ? [x.name] : [])),
                      )}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => setNameText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          setName(si, e.currentTarget.value); // 한글을 쓰는 중이어도 지금 글 그대로
                        } else if (e.key === "Escape" && s.name) {
                          e.stopPropagation();
                          setNaming(false);
                          setNameText("");
                        }
                      }}
                      className="h-7 min-w-0 flex-1 rounded-md border border-default px-2 text-xs text-primary outline-none placeholder:text-tertiary focus:border-control max-sm:text-base"
                    />
                    <button type="button" onClick={() => setName(si, nameText)} className="h-7 shrink-0 rounded-full bg-surface ring-1 ring-inset ring-default px-2.5 text-xs text-primary hover:bg-hover">
                      {s.name ? "저장" : "만들기"}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    aria-label={`${s.name} 이름 바꾸기`}
                    title="이름 바꾸기"
                    onClick={() => {
                      setNameText(s.name ?? "");
                      setNaming(true);
                    }}
                    className="group/name flex min-w-0 flex-1 items-center gap-1 text-left text-xs font-medium text-primary"
                  >
                    <span className="truncate">{s.name}</span>
                    <span className="text-tertiary group-hover/name:text-primary" aria-hidden>
                      ✎
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label={askSet === si ? "팔레트 정말 삭제" : "팔레트 삭제"}
                  title="팔레트 삭제"
                  onBlur={() => setAskSet(null)}
                  onClick={() => {
                    if (s.colors.length && askSet !== si) return setAskSet(si);
                    setAskSet(null);
                    setSel(null);
                    setNaming(false);
                    setNameText("");
                    const name = nameOf(sets, si);
                    savePalettes(sets.filter((_, i) => i !== si), si);
                    showUndo(`‘${name}’ 팔레트를 삭제했어요`, () => savePalettes(putAt(nowPalettes().sets, si, s), si));
                  }}
                  className={`h-6 shrink-0 rounded-full text-xs leading-none ${askSet === si ? "bg-selected px-2 text-selected" : "w-6 text-tertiary hover:bg-hover"}`}
                >
                  {askSet === si ? "삭제" : "－"}
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                {s.colors.map((c, i) => {
                  const picked = sel?.set === si && sel.i === i;
                  return (
                    <ReorderChip
                      key={c}
                      group={`${palGroup}-${si}`}
                      id={c}
                      editing={palEdit === si}
                      lifted={palLift === c}
                      onEdit={(v) => setPalEdit(v ? si : null)}
                      onTap={() => {
                        setTyped(null);
                        setRgb(hexToRgb(c));
                        setAskSet(null);
                        setSel({ set: si, i });
                      }}
                      onMove={(x) => {
                        setPalLift(c);
                        setSel(null); // 자리가 바뀌니 고친 색 고르기는 풀어요
                        const next = reorderAt(s.colors, c, x, `${palGroup}-${si}`);
                        if (next.join() !== s.colors.join()) setSetColors(si, next);
                      }}
                      onMoveEnd={() => setPalLift(null)}
                      onStep={(by) => {
                        setSel(null);
                        setSetColors(si, reorderStep(s.colors, c, by));
                      }}
                      onRemove={() => {
                        const was = sets;
                        setSel(null);
                        setSetColors(si, s.colors.filter((x) => x !== c));
                        showUndo("팔레트 색을 뺐어요", () => savePalettes(was, si));
                      }}
                      label={`내 팔레트 ${c} 선택`}
                      removeLabel={`내 팔레트 ${c} 빼기`}
                      pressed={picked}
                      className={`h-6 w-6 rounded-md ${picked ? PICK_RING : "ring-1 ring-black/10"}`}
                      style={{ background: c, ...pickVar(c) }}
                    />
                  );
                })}
                {s.colors.length < COLOR_MAX && (
                  <button
                    type="button"
                    aria-label="내 팔레트에 지금 색 담기"
                    title="지금 색 담기"
                    onClick={() => putIn(si)}
                    className="h-6 w-6 shrink-0 rounded-md border border-dashed border-default text-xs leading-none text-tertiary hover:border-hover hover:text-primary"
                  >
                    ＋
                  </button>
                )}
              </div>
            </div>
          ),
        )}
        {sel && selHex && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={sets[sel.set].colors.includes(hex)} title={sets[sel.set].colors.includes(hex) ? "이미 담긴 색이에요" : undefined}
              onClick={() => swapTo(sel.set, sel.i, hex)}
              className={`${small} flex items-center gap-1`}
            >
              <span className="h-3 w-3 rounded-sm ring-1 ring-black/10" style={{ background: selHex }} aria-hidden />→
              <span className="h-3 w-3 rounded-sm ring-1 ring-black/10" style={{ background: hex }} aria-hidden />
              바꾸기
            </button>
            <button
              type="button"
              onClick={() => {
                swapTo(sel.set, sel.i, null);
                setSel(null);
              }}
              className={small}
            >
              － 색 빼기
            </button>
          </div>
        )}
        {sets.length < SET_MAX && (
          <button
            type="button"
            onClick={() => {
              savePalettes([...sets, { colors: [hex] }], sets.length);
              setSel(null);
              setNameText("");
              setNaming(true);
            }}
            className="self-start text-xs text-tertiary hover:text-primary"
          >
            ＋ {sets.length ? "새 팔레트" : "이 색으로 내 팔레트 만들기"}
          </button>
        )}
      </div>

      <div className="sticky -bottom-4 -mx-4 -mb-4 flex gap-2 bg-white px-4 pb-4 pt-1">
        {canDrop && (
          <button
            type="button"
            onClick={drop}
            title="화면에서 색 찍기"
            className="h-9 flex-1 whitespace-nowrap rounded-full border border-default text-sm hover:border-hover"
          >
            <Icon name="drop" /> 스포이드
          </button>
        )}
        <button type="button" onClick={() => onUse(hex)} className="h-9 flex-1 whitespace-nowrap rounded-lg bg-action text-sm font-medium text-on-action hover:bg-action-hover">
          이 색 쓰기
        </button>
      </div>
    </div>,
    document.body,
  );
}
