"use client";

// 🔖 도장 (slices S60 · decisions D90) — 도구를 쥔 채 보드를 누를 때마다 콕콕
// - StampBar: 도구 막대 위에서 고르기 (결재 · 반응 · 내 도장 · 크기) · StampLayer: 누를 자리를 덮는 판 + 마우스를 따라오는 미리보기
// - 그림은 Stickers.tsx의 StickerArt를 같이 써요 (이름이 "st-"로 시작)

import { useRef, useState } from "react";
import type { MyStamp, StampFrame, StampStyle, StickerItem } from "@/lib/types";
import NoteColors from "./NoteColors";
import { Num } from "./PropBar";
import { STAMPS, STAMP_COLORS, STAMP_FRAMES, StickerArt, letters, stickerOf } from "./Stickers";

const SIZE_NAMES = ["소", "중", "대"];
export const DEFAULT_STAMP: StampStyle = { name: "st-ok", sizes: [56, 88, 136], slot: 1, text: "", colors: {} };
const cut = (s: string) => letters(s).slice(0, TEXT_MAX).join("");
// 😊 글자 칸에 눌러 넣는 것 (D92). 아이콘은 도장 색, 이모지는 제 색으로 찍혀요
const ICONS = ["★", "♥", "✓", "✕", "●", "▲", "■", "◆", "→", "←", "↑", "↓", "!", "?", "※", "♪"];
const EMOJIS = ["😊", "😍", "😎", "🤔", "😢", "👏", "🙏", "💪", "🔥", "✨", "🎉", "💡", "⏰", "📌", "🎨", "💰", "🚀", "🌱", "☕", "🍀", "👑", "💯", "🆕", "🚫"];
const TEXT_MAX = 4; // 둥근 도장 안에 들어가는 글자 수 [가정]

/** 그 도장의 지금 색 (이모지는 색을 못 바꿔요 → undefined) */
export const stampColor = (s: StampStyle, name = s.name) => {
  const first = stickerOf(name).rubber?.[1] ?? (name === "st-dot" ? STAMP_COLORS[0][0] : undefined);
  return first && (s.colors?.[name] ?? first);
};

/** 지금 고른 크기 (보드 칸) */
export const stampSize = (s: StampStyle) => s.sizes[s.slot];

/** 찍을 글자 (4자까지) */
export const stampText = (s: StampStyle) => cut(s.text.trim());

/** 글자가 비어 있으면 아직 못 찍어요 */
export const canStamp = (s: StampStyle) => s.name !== "st-own" || !!s.text.trim();

const MINE_MAX = 12; // 내 도장 개수 [가정]

/** 내 도장 목록 (D93). 하나만 되던 때 쓰던 도장은 첫째 자리로 */
const myStamps = (s: StampStyle): MyStamp[] => s.mine ?? (s.text.trim() || s.name === "st-own" ? [{ text: s.text, color: s.colors?.["st-own"], frame: s.frames?.["st-own"] }] : []);

/** 목록에서 i번째를 쥐어요. 글자 · 색 · 모양이 같이 따라와요. 목록이 비면 [확정]으로 */
const wear = (s: StampStyle, mine: MyStamp[], i: number): StampStyle => {
  const m = mine[i];
  const colors = { ...s.colors };
  const frames = { ...s.frames };
  delete colors["st-own"];
  delete frames["st-own"];
  if (m?.color) colors["st-own"] = m.color;
  if (m?.frame) frames["st-own"] = m.frame;
  return { ...s, name: m ? "st-own" : "st-ok", text: m?.text ?? "", colors, frames, mine, mineAt: m ? i : 0 };
};

/** 손으로 찍은 것처럼 조금씩 기울게 (-12 ~ 12도) */
export const stampTilt = () => Math.round((Math.random() - 0.5) * 24);

const MIN_SIZE = 24;
const MAX_SIZE = 400;

/** 크기 하나: 숫자 → 세로 막대(위로 = 크게) → 이름. 끄는 동안은 숫자만 바뀌고 놓을 때 정해져요 */
function SizeLine({ label, size, on, off, tabIndex, onPick, onSet }: { label: string; size: number; on: boolean; off: boolean; tabIndex: number; onPick: () => void; onSet: (n: number) => void }) {
  const [slide, setSlide] = useState<number | null>(null);
  const drop = () => {
    if (slide !== null && slide !== size) onSet(slide);
    setSlide(null);
  };
  return (
    <div className="flex w-10 flex-col items-center gap-1">
      {!off && (
        <>
          <Num slim label={`${label} 크기 숫자`} face="" tabIndex={tabIndex} value={slide ?? size} onSet={(n) => onSet(Math.min(Math.max(n, MIN_SIZE), MAX_SIZE))} />
          <input
            type="range"
            min={MIN_SIZE}
            max={MAX_SIZE}
            tabIndex={tabIndex}
            aria-label={`${label} 크기 막대`}
            aria-orientation="vertical"
            title={`${label} 크기 · 위로 올리면 커져요`}
            value={slide ?? size}
            onChange={(e) => setSlide(Number(e.target.value))}
            onPointerUp={(e) => {
              drop();
              e.currentTarget.blur(); // 단축키가 바로 다시 먹게
            }}
            onKeyUp={drop}
            onBlur={drop}
            className={`h-20 w-6 cursor-pointer touch-none ${on ? "accent-sky-500" : "accent-neutral-400"}`}
            style={{ writingMode: "vertical-lr", direction: "rtl" }}
          />
        </>
      )}
      <button
        type="button"
        tabIndex={tabIndex}
        aria-label={`${label} 크기로 찍기`}
        aria-pressed={on}
        title={`${size}`}
        onClick={onPick}
        className={`w-full rounded-md text-xs ${off ? "h-9" : "h-7"} ${on ? "bg-sky-500 font-semibold text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"}`}
      >
        {label}
      </button>
    </div>
  );
}

/** 소 · 중 · 대를 나란히. 막대를 끄면 이름만 남아요 */
function SizeBar({ value, tabIndex, onChange }: { value: StampStyle; tabIndex: number; onChange: (s: StampStyle) => void }) {
  const off = !!value.noBar;
  return (
    <div className={`flex shrink-0 flex-col justify-center gap-1 border-l border-neutral-200 pl-2 ${off ? "max-sm:flex-row max-sm:items-center max-sm:justify-between max-sm:border-l-0 max-sm:border-t max-sm:pl-0 max-sm:pt-1.5" : ""}`} role="group" aria-label="도장 크기">
      <div className="flex gap-1">
        {SIZE_NAMES.map((label, i) => (
          <SizeLine
            key={label}
            label={label}
            size={value.sizes[i]}
            on={value.slot === i}
            off={off}
            tabIndex={tabIndex}
            onPick={() => onChange({ ...value, slot: i })}
            onSet={(n) => onChange({ ...value, slot: i, sizes: value.sizes.map((s, k) => (k === i ? n : s)) as StampStyle["sizes"] })}
          />
        ))}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={!off}
        aria-label="크기 막대 보기"
        tabIndex={tabIndex}
        onClick={() => onChange({ ...value, noBar: !off })}
        className="h-6 whitespace-nowrap rounded-md px-1 text-[11px] text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
      >
        {off ? "크기 조절 켜기" : "크기 조절 끄기"}
      </button>
    </div>
  );
}

/** 도장 테두리 모양 고르기 (D92): 원 · 네모 · 둥근 네모 · 별 · 하트 · 육각 · 팔각 */
export function FramePick({ value = "circle", dot, tabIndex, onPick }: { dot?: boolean; value?: StampFrame; tabIndex?: number; onPick: (f: StampFrame) => void }) {
  return (
    <div className="flex max-w-full flex-wrap items-center rounded-lg bg-neutral-100 p-0.5" role="group" aria-label="도장 모양">
      {/* 투표 점은 글자가 없어서 [테두리 없음]도 없어요 */}
      {STAMP_FRAMES.filter((f) => f.d || !dot).map((f) => (
        <button
          key={f.id}
          type="button"
          tabIndex={tabIndex}
          aria-label={`도장 모양 ${f.label}`}
          title={f.label}
          aria-pressed={value === f.id}
          onClick={() => onPick(f.id)}
          className={`flex h-7 w-7 items-center justify-center rounded-md ${value === f.id ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500 hover:text-neutral-900"}`}
        >
          <svg viewBox="0 0 100 100" className="h-[18px] w-[18px] overflow-visible" fill="none" stroke="currentColor" strokeWidth="9" strokeLinejoin="round" aria-hidden>
            {f.d ? (
              <path d={f.d} />
            ) : (
              // ⊘ 없음 표시: [색 없음] 칸처럼 빨간 사선
              <>
                <circle cx="50" cy="50" r="45" />
                <path d="M18 82L82 18" className="stroke-red-500" strokeWidth="11" />
              </>
            )}
          </svg>
        </button>
      ))}
    </div>
  );
}

export function StampBar({
  value,
  wipe,
  tabIndex,
  onChange: save,
  onWipe,
  onFold,
}: {
  value: StampStyle;
  wipe: boolean; // − 지우기를 켰나요? (D93)
  tabIndex: number;
  onChange: (s: StampStyle) => void;
  onWipe: (on: boolean) => void;
  onFold: () => void;
}) {
  const own = value.name === "st-own";
  const mine = myStamps(value);
  const at = Math.min(value.mineAt ?? 0, Math.max(mine.length - 1, 0));
  const [gone, setGone] = useState<{ stamp: MyStamp; i: number } | null>(null); // 방금 뺀 내 도장 (되돌리기)
  /** 내 도장을 고치면 목록에도 같이 적어요 */
  const onChange = (s: StampStyle) => {
    setGone(null);
    save(s.name === "st-own" ? { ...s, mineAt: at, mine: mine.map((m, i) => (i === at ? { text: s.text, color: s.colors?.["st-own"], frame: s.frames?.["st-own"] } : m)) } : s);
  };
  const hold = (list: MyStamp[], i: number) => {
    setGone(null);
    save(wear(value, list, i));
  };
  /** ＋ 새 내 도장. 아직 안 쓴 빈 도장이 있으면 그걸 써요 */
  const add = () => {
    const blank = mine.findIndex((m) => !m.text.trim());
    if (blank >= 0) hold(mine, blank);
    else hold([...mine, { text: "" }], mine.length);
    requestAnimationFrame(() => field.current?.focus());
  };
  /** − 목록에서 빼기. 보드에 찍은 도장은 그대로예요 */
  const drop = (i: number) => {
    const rest = mine.filter((_, k) => k !== i);
    const next = wear(value, rest, at > i ? at - 1 : Math.min(at, rest.length - 1));
    save(own ? next : { ...next, name: value.name });
    setGone(mine[i].text.trim() ? { stamp: mine[i], i } : null);
  };
  const now = stampColor(value);
  const field = useRef<HTMLInputElement>(null);
  const [picking, setPicking] = useState(false); // 😊 펼침
  const slim = own && picking ? "max-sm:hidden" : ""; // 📱 이모지를 펼친 동안 나머지는 잠깐 숨겨요
  const full = letters(value.text).length >= TEXT_MAX;
  /** 쓰던 자리에 넣고 이어서 쓰게 해요 */
  const put = (ch: string) => {
    const el = field.current;
    const at = el?.selectionStart ?? value.text.length;
    const end = el?.selectionEnd ?? at;
    onChange({ ...value, text: cut(value.text.slice(0, at) + ch + value.text.slice(end)) });
    requestAnimationFrame(() => el?.setSelectionRange(at + ch.length, at + ch.length));
  };
  const tile = (on: boolean) => `flex h-11 w-11 items-center justify-center rounded-lg p-1 max-sm:h-10 max-sm:w-10 ${on ? "bg-sky-50 ring-2 ring-sky-500" : "hover:bg-neutral-100"}`;
  const row = (rubber: boolean) => (
    <div className="flex flex-wrap items-center gap-0.5" role="group" aria-label={rubber ? "결재 도장" : "반응 도장"}>
      {STAMPS.filter((s) => !!s.rubber === rubber && s.name !== "st-own").map((s) => (
        <button key={s.name} type="button" tabIndex={tabIndex} aria-label={`${s.label} 도장`} title={s.label} aria-pressed={value.name === s.name} onClick={(e) => {
            onChange({ ...value, name: s.name });
            // 폰: 이모지는 고르면 바로 찍게 접어요. 나머지는 모양 · 색을 고를 수 있게 그대로 (보드를 누르면 접혀요)
            if (s.emoji && ["touch", "pen"].includes((e.nativeEvent as PointerEvent).pointerType)) onFold();
          }} className={tile(value.name === s.name)}>
          <span className="block h-full w-full">
            <StickerArt name={s.name} color={stampColor(value, s.name)} frame={value.frames?.[s.name]} />
          </span>
        </button>
      ))}
    </div>
  );
  const mode = (
    <div className="flex items-center gap-2">
      <div className="flex shrink-0 rounded-lg bg-neutral-100 p-0.5" role="group" aria-label="찍기 · 지우기">
        {([[false, "＋ 찍기"], [true, "− 지우기"]] as const).map(([on, label]) => (
          <button
            key={label}
            type="button"
            tabIndex={tabIndex}
            aria-pressed={wipe === on}
            onClick={() => onWipe(on)}
            className={`h-7 whitespace-nowrap rounded-md px-2.5 text-xs ${wipe === on ? `bg-white font-semibold shadow-sm ${on ? "text-red-600" : "text-neutral-900"}` : "text-neutral-600 hover:text-neutral-900"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {wipe && <span className="text-xs text-neutral-500">보드에 찍힌 도장을 누르면 지워져요</span>}
    </div>
  );
  if (wipe) return mode;
  return (
    // 📱 폰에서 크기 조절을 끄면 소 · 중 · 대가 아래 한 줄로
    // 판이 보드를 다 가리지 않게 화면 절반까지만, 넘치면 안에서 굴려요
    <div className={`flex max-w-full items-stretch gap-2 max-sm:max-h-[50dvh] max-sm:overflow-y-auto max-sm:overscroll-contain max-sm:p-0.5 ${value.noBar ? "max-sm:flex-col" : ""}`}>
      <div className="flex min-w-0 flex-col justify-center gap-1.5">
        {mode}
        {row(true)}
        {/* ✍️ 내 도장 (D93): ＋로 만들고 −로 빼요 */}
        <div className="flex w-0 min-w-full flex-wrap items-center gap-1.5 pt-1" role="group" aria-label="내 도장">
          {mine.map((m, i) => (
            <span key={i} className="relative">
              <button type="button" tabIndex={tabIndex} aria-label={`내 도장 ${m.text || "빈 도장"}`} title={m.text || "글자를 써 주세요"} aria-pressed={own && i === at} onClick={() => hold(mine, i)} className={tile(own && i === at)}>
                <span className="block h-full w-full">
                  <StickerArt name="st-own" text={cut(m.text.trim()) || "내 글"} color={m.color ?? stickerOf("st-own").rubber?.[1]} frame={m.frame} />
                </span>
              </button>
              <button
                type="button"
                tabIndex={tabIndex}
                aria-label={`내 도장 ${m.text || "빈 도장"} 빼기`}
                title="목록에서 빼기"
                onClick={() => drop(i)}
                className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-white text-sm font-bold leading-none text-neutral-500 shadow-sm ring-1 ring-neutral-300 hover:bg-red-500 hover:text-white hover:ring-red-500"
              >
                −
              </button>
            </span>
          ))}
          {mine.length < MINE_MAX && (
            <button
              type="button"
              tabIndex={tabIndex}
              aria-label="내 도장 만들기"
              title="내 도장 만들기"
              onClick={add}
              className={`flex h-11 items-center justify-center rounded-lg border border-dashed border-neutral-300 text-neutral-500 hover:border-neutral-500 hover:text-neutral-900 max-sm:h-10 ${mine.length ? "w-11 text-lg max-sm:w-10" : "px-3 text-xs"}`}
            >
              {mine.length ? "＋" : "＋ 내 도장 만들기"}
            </button>
          )}
          {gone && (
            <button type="button" tabIndex={tabIndex} onClick={() => hold([...mine.slice(0, gone.i), gone.stamp, ...mine.slice(gone.i)], gone.i)} className="h-8 whitespace-nowrap rounded-lg px-2 text-xs text-sky-600 hover:bg-sky-50">
              뺐어요 · 되돌리기
            </button>
          )}
        </div>
        {own && (
          // ✍️ 내 도장: 이름 · 회사 · 아무 말이나
          <div className="flex items-center gap-1.5 max-sm:w-0 max-sm:min-w-full">
            <input
              ref={field}
              value={value.text}
              tabIndex={tabIndex}
              placeholder={`글자 · 이모지 ${TEXT_MAX}자`}
              aria-label="내 도장 글자"
              title="이모지: Windows키 + . · 특수문자: ㅁ 쓰고 한자키"
              // 한글 조합 · 한자키로 고르는 중에는 자르지 않고, 끝나면 넘친 만큼만 잘라요
              onChange={(e) => onChange({ ...value, text: (e.nativeEvent as InputEvent).isComposing ? e.target.value : cut(e.target.value) })}
              onCompositionEnd={(e) => onChange({ ...value, text: cut(e.currentTarget.value) })}
              onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && e.currentTarget.blur()}
              className="h-8 w-36 min-w-0 rounded-lg max-sm:flex-1 bg-neutral-100 px-2.5 text-sm outline-none focus:ring-1 focus:ring-sky-500 max-sm:text-base"
            />
            <button
              type="button"
              tabIndex={tabIndex}
              aria-label="아이콘 · 이모지 넣기"
              title="아이콘 · 이모지 넣기"
              aria-expanded={picking}
              onClick={() => setPicking(!picking)}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-base ${picking ? "bg-sky-50 ring-2 ring-sky-500" : "bg-neutral-100 hover:bg-neutral-200"}`}
            >
              😊
            </button>
            {value.text && (
              <button type="button" tabIndex={tabIndex} onClick={() => onChange({ ...value, text: "" })} className="h-8 shrink-0 rounded-lg px-2 text-xs max-sm:px-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">
                비우기
              </button>
            )}
          </div>
        )}
        {own && picking && (
          <div className="w-0 min-w-full rounded-lg bg-neutral-50 p-1" role="group" aria-label="아이콘 · 이모지">
            <div className="flex max-h-28 flex-wrap overflow-y-auto overscroll-contain">
              {[...ICONS, ...EMOJIS].map((ch) => (
                <button
                  key={ch}
                  type="button"
                  tabIndex={tabIndex}
                  disabled={full}
                  aria-label={`${ch} 넣기`}
                  onPointerDown={(e) => e.preventDefault()}
                  onMouseDown={(e) => e.preventDefault()} // 글자 칸에서 쓰던 자리를 잃지 않게
                  onClick={() => put(ch)}
                  className="flex h-8 w-8 items-center justify-center rounded-md text-lg leading-none hover:bg-white disabled:opacity-30"
                  style={ICONS.includes(ch) ? { color: now } : undefined}
                >
                  {ch}
                </button>
              ))}
            </div>
            {full && <p className="px-1 pt-1 text-[11px] text-neutral-500">{TEXT_MAX}자가 다 찼어요 · 지우고 넣어요</p>}
          </div>
        )}
        {now && (
          <div className={`flex w-0 min-w-full ${slim}`}>
            <FramePick dot={value.name === "st-dot"} value={value.frames?.[value.name]} tabIndex={tabIndex} onPick={(f) => onChange({ ...value, frames: { ...value.frames, [value.name]: f } })} />
          </div>
        )}
        {now && (
          // 🎨 도장마다 색: 기본색 · 내 팔레트 · [＋] 색 만들기 · 불투명도. 막대 폭은 도장 줄에 맞춰요
          <div className={`flex w-0 min-w-full flex-wrap items-center gap-1 ${slim}`} role="group" aria-label="도장 색">
            <NoteColors ink size="h-6 w-6" base={STAMP_COLORS} value={now} what={(n) => `도장 색 ${n}`} tabIndex={tabIndex} onPick={(c) => onChange({ ...value, colors: { ...value.colors, [value.name]: c } })} />
          </div>
        )}
        <div className={slim}>{row(false)}</div>
      </div>
      <SizeBar value={value} tabIndex={tabIndex} onChange={onChange} />
    </div>
  );
}

/** − 지우기 판 (D93): 찍힌 도장만 눌려요. 다른 자료는 안 지워져요 */
export function StampWipeLayer({ stamps, scale, toBoard, onWipe }: { stamps: StickerItem[]; scale: number; toBoard: (e: React.PointerEvent) => readonly [number, number]; onWipe: (id: string) => void }) {
  const [over, setOver] = useState<string | null>(null);
  /** 그 자리의 맨 앞 도장. 기울어진 만큼 되돌려 재고, 아주 작은 도장도 손가락으로 눌리게 */
  const hit = (e: React.PointerEvent) => {
    const [x, y] = toBoard(e);
    const least = (e.pointerType === "mouse" ? 8 : 18) / scale;
    return stamps
      .filter((s) => {
        const a = (-(s.rotate ?? 0) * Math.PI) / 180;
        const dx = x - (s.x + s.w / 2);
        const dy = y - (s.y + s.h / 2);
        return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= Math.max(s.w / 2, least) && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= Math.max(s.h / 2, least);
      })
      .sort((a, b) => b.z - a.z)[0];
  };
  const on = stamps.find((s) => s.id === over);
  return (
    <div
      className={`board-cover absolute inset-0 touch-none ${on ? "cursor-pointer" : "cursor-default"}`}
      style={{ zIndex: 100000 }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        e.preventDefault();
        const s = hit(e);
        if (s) onWipe(s.id);
      }}
      onPointerMove={(e) => e.pointerType === "mouse" && setOver(hit(e)?.id ?? null)}
      onPointerLeave={() => setOver(null)}
      aria-label="찍힌 도장을 눌러 지우기"
    >
      {on && (
        <div className="pointer-events-none absolute rounded-lg bg-red-500/10 ring-2 ring-red-500" style={{ left: on.x * scale, top: on.y * scale, width: on.w * scale, height: on.h * scale, rotate: `${on.rotate ?? 0}deg` }}>
          <span className="absolute -right-2.5 -top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-sm font-bold leading-none text-white">−</span>
        </div>
      )}
    </div>
  );
}

export function StampLayer({
  style,
  scale,
  toBoard,
  onStamp,
}: {
  style: StampStyle;
  scale: number;
  toBoard: (e: React.PointerEvent) => readonly [number, number];
  onStamp: (x: number, y: number) => void;
}) {
  const [at, setAt] = useState<readonly [number, number] | null>(null); // 마우스 자리 (보드 칸)
  const ready = canStamp(style);
  const s = stampSize(style) * scale;
  return (
    <div
      className={`board-cover absolute inset-0 touch-none ${at && ready ? "cursor-none" : "cursor-pointer"}`}
      style={{ zIndex: 100000 }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        e.preventDefault();
        const [x, y] = toBoard(e);
        onStamp(x, y);
      }}
      onPointerMove={(e) => e.pointerType === "mouse" && setAt(toBoard(e))}
      onPointerLeave={() => setAt(null)}
      aria-label="누른 자리에 도장 찍기"
    >
      {at && ready && (
        <div className="pointer-events-none absolute opacity-60" style={{ left: at[0] * scale - s / 2, top: at[1] * scale - s / 2, width: s, height: s }}>
          <StickerArt name={style.name} text={stampText(style)} color={stampColor(style)} frame={style.frames?.[style.name]} />
        </div>
      )}
    </div>
  );
}
