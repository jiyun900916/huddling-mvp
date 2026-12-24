"use client";

// 🎨 스타일 가이드 칸 (decisions D170)
// 차례: 이름 · 대표 이미지 · 컬러 · 글꼴 · 키워드 · 메모. 빈 항목은 아래 [+ 항목 추가] 하나로 모아요
// 보드 칸 크기로 그리고 화면 배율만큼 줄여요 → 확대 · 축소해도 모양이 그대로예요. 높이는 내용에 맞춰 저절로

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { useObjectUrl } from "./useObjectUrl";
import { FONTS, ensureFont, fontOf, nearestWeight } from "@/lib/fonts";
import { normHex, styleImageOf, weightName } from "@/lib/styleExtract";
import { DARK_BACK } from "@/lib/image";
import type { FontId, SampleOrigin, StyleFont, StyleItem } from "@/lib/types";

export type StylePhoto = { id: string; label: string; blob: Blob; logo: boolean; origin?: SampleOrigin };
type Patch = Partial<Omit<StyleItem, "type" | "id">>;
type Part = "image" | "colors" | "fonts" | "tags" | "memo";
const PART_NAMES: [Part, string][] = [
  ["image", "대표 이미지"],
  ["colors", "컬러"],
  ["fonts", "글꼴"],
  ["tags", "키워드"],
  ["memo", "메모"],
];
const SHOW_MAX = 12;
const CHIP = 58; // 컬러칩 폭 (넓히면 한 줄에 5~6개, HEX가 잘리기 전에 다음 줄로)
const SAMPLE_MAX = 26; // 글꼴 견본은 이 크기까지만 (실제 크기는 속성에 적어요) // 색이 13개를 넘으면 일부만 보이고 [더 보기]
const stop = (e: React.SyntheticEvent) => e.stopPropagation();
const small = "flex h-5 w-5 items-center justify-center rounded text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900";

export default function StyleGuideFace({
  item: raw,
  scale,
  active,
  photos,
  renaming,
  onChange,
  onFit,
  onRename,
  onStartRename,
}: {
  item: StyleItem;
  scale: number;
  active: boolean;
  photos: () => StylePhoto[];
  renaming: boolean;
  onChange: (patch: Patch) => void;
  onFit: (h: number) => void;
  onRename: (name: string) => void;
  onStartRename: () => void;
}) {
  // 예전 기록 · 다른 기기 백업에 빈 칸이 있어도 그려요
  const item: StyleItem = { ...raw, name: raw.name || "스타일 가이드", colors: raw.colors ?? [], fonts: raw.fonts ?? [], tags: raw.tags ?? [], memo: raw.memo ?? "" };
  const box = useRef<HTMLDivElement>(null);
  const [adding, setAdding] = useState<Part | null>(null); // 지금 막 추가하려는 항목 (비어 있어도 보여요)
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [allColors, setAllColors] = useState(false);
  const [fontAt, setFontAt] = useState<number | null>(null);
  const [tag, setTag] = useState("");
  const [memoOn, setMemoOn] = useState(false);
  const [choosing, setChoosing] = useState(false); // 대표 이미지 고르기
  const colorIn = useRef<HTMLInputElement>(null);
  const colorAt = useRef<number>(-1); // -1 = 새 색
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  const itemRef = useRef(item);
  useEffect(() => {
    itemRef.current = item;
  });

  // 높이는 내용에 맞춰요 (보드 칸 단위)
  const fitRef = useRef(onFit);
  useEffect(() => {
    fitRef.current = onFit;
  });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => fitRef.current(Math.ceil(el.offsetHeight)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    for (const f of item.fonts) ensureFont(f.font);
  }, [item.fonts]);

  // 색 고르기 창을 닫을 때 한 번만 저장해요 (끌 때마다 기록이 쌓이지 않게)
  useEffect(() => {
    const el = colorIn.current;
    if (!el) return;
    const done = () => {
      const hex = normHex(el.value);
      if (!hex) return;
      const cur = itemRef.current.colors;
      const at = colorAt.current;
      onChangeRef.current({ colors: at < 0 ? [...cur, hex] : cur.map((c, i) => (i === at ? hex : c)) });
      setAdding(null);
    };
    el.addEventListener("change", done);
    return () => el.removeEventListener("change", done);
  }, []);

  const pickColor = (at: number) => {
    colorAt.current = at;
    const el = colorIn.current;
    if (!el) return;
    el.value = at < 0 ? "#888888" : item.colors[at];
    el.click();
  };
  const copy = (hex: string) => {
    void navigator.clipboard?.writeText(hex).catch(() => {});
    setCopied(hex);
    window.setTimeout(() => setCopied((c) => (c === hex ? null : c)), 1200);
  };
  const setFont = (i: number, patch: Partial<StyleFont>) => onChange({ fonts: item.fonts.map((f, j) => (j === i ? { ...f, ...patch } : f)) });
  const addTag = () => {
    const t = tag.trim().replace(/^#/, "").slice(0, 20);
    if (t && !item.tags.includes(t)) onChange({ tags: [...item.tags, t] });
    setTag("");
  };
  const usePhoto = async (p: StylePhoto) => {
    setChoosing(false);
    const image = await styleImageOf(p.blob, p.id, p.logo, p.origin);
    if (image) onChange({ image });
  };

  const has: Record<Part, boolean> = {
    image: !!item.image,
    colors: item.colors.length > 0 || adding === "colors",
    fonts: item.fonts.length > 0,
    tags: item.tags.length > 0 || adding === "tags",
    memo: !!item.memo || memoOn,
  };
  const missing = PART_NAMES.filter(([k]) => !has[k]);
  const add = (k: Part) => {
    setMenu(false);
    if (k === "image") return setChoosing(true);
    if (k === "colors") {
      setAdding("colors");
      return pickColor(-1);
    }
    if (k === "fonts") {
      onChange({ fonts: [...item.fonts, { font: "pretendard", weight: 400, size: 16, color: "#171717", sample: "가나다 Abc" }] });
      return setFontAt(item.fonts.length);
    }
    if (k === "tags") return setAdding("tags");
    setMemoOn(true);
  };
  const showX = active ? "opacity-100" : "opacity-0 group-hover/sw:opacity-100";
  const colors = allColors ? item.colors : item.colors.slice(0, SHOW_MAX);
  const imgH = (w: number) => (item.image ? Math.round(Math.min(200, w / item.image.ratio)) : 0);
  const inner = item.w - 24;

  return (
    <div className="absolute left-0 top-0" style={{ width: item.w, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
      <div ref={box} className="flex flex-col rounded-xl border border-neutral-200 bg-white text-[13px] text-neutral-900">
        <input ref={colorIn} type="color" className="pointer-events-none absolute h-0 w-0 opacity-0" tabIndex={-1} aria-hidden />
        {/* 접기 · 이름 (접기는 왼쪽 끝: 오른쪽 위 [⋮]와 떨어지게) */}
        <div className="flex items-center gap-1 py-2 pl-1.5 pr-10">
          <button type="button" onPointerDown={stop} onClick={() => onChange({ folded: !item.folded })} aria-label={item.folded ? "펼치기" : "접기"} aria-expanded={!item.folded} className={`${small} shrink-0`}>
            <Icon name="next" className={item.folded ? "" : "rotate-90"} />
          </button>
          <Icon name="palette" className="shrink-0 text-neutral-500" />
          {renaming ? (
            <input
              autoFocus
              defaultValue={item.name}
              aria-label="스타일 가이드 이름"
              onPointerDown={stop}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") onRename(e.currentTarget.value.trim() || item.name);
                if (e.key === "Escape") onRename(item.name);
              }}
              onBlur={(e) => onRename(e.currentTarget.value.trim() || item.name)}
              className="min-w-0 flex-1 rounded border border-sky-400 px-1 text-[16px] font-semibold outline-none"
            />
          ) : (
            <span className="min-w-0 flex-1 truncate text-[16px] font-semibold" title={item.name} onDoubleClick={onStartRename}>
              {item.name}
            </span>
          )}

        </div>

        {item.folded ? (
          // 접힌 모습: 작은 대표 이미지 · 색 띠 · 대표 글꼴
          <div className="flex flex-col gap-1.5 px-3 pb-2.5">
            {(item.image || item.colors.length > 0) && (
              <div className="flex items-center gap-2">
                {item.image && (
                  // eslint-disable-next-line @next/next/no-img-element -- 가이드 안에 담아 둔 작은 그림
                  <img src={item.image.src} alt="" style={{ background: item.image.light ? DARK_BACK : undefined }} className={`h-11 w-11 shrink-0 rounded-md border border-neutral-100 bg-neutral-50 object-contain p-0.5`} />
                )}
                {item.colors.length > 0 && (
                  <div className="flex h-5 min-w-0 flex-1 overflow-hidden rounded border border-neutral-200">
                    {item.colors.slice(0, SHOW_MAX).map((c, i) => (
                      <span key={i} className="h-full flex-1" style={{ background: c }} title={c} />
                    ))}
                  </div>
                )}
              </div>
            )}
            {item.fonts[0] && (
              <div className="truncate text-[15px] text-neutral-900" style={{ fontFamily: fontOf(item.fonts[0].font).family, fontWeight: nearestWeight(item.fonts[0].font, item.fonts[0].weight) }}>
                {item.fonts[0].sample} <span className="font-sans text-[11px] font-normal text-neutral-500">{fontOf(item.fonts[0].font).label}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col px-3 pb-3 [&>section]:border-t [&>section]:border-neutral-100 [&>section]:py-3 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-0">
            {/* 대표 이미지 */}
            {item.image && (
              <div className="group/img relative mb-3 overflow-hidden rounded-lg border border-neutral-100" style={{ height: imgH(inner), background: item.image.light ? DARK_BACK : item.image.clear ? "repeating-conic-gradient(#f5f5f5 0 25%, #fff 0 50%) 0 0 / 16px 16px" : "#fafafa" }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- 가이드 안에 담아 둔 작은 그림 */}
                <img src={item.image.src} alt="대표 이미지" className={`h-full w-full ${item.image.fit === "cover" ? "object-cover" : "object-contain p-2"}`} />
                <div className={`absolute right-1.5 top-1.5 flex gap-1 ${active ? "opacity-100" : "opacity-0 group-hover/img:opacity-100"}`} onPointerDown={stop}>
                  <button type="button" onClick={() => onChange({ image: { ...item.image!, fit: item.image!.fit === "cover" ? "contain" : "cover" } })} className="rounded-md bg-white/95 px-2 py-0.5 text-[11px] shadow-sm ring-1 ring-neutral-200 hover:bg-white">
                    {item.image.fit === "cover" ? "맞춤" : "채우기"}
                  </button>
                  <button type="button" onClick={() => setChoosing(true)} className="rounded-md bg-white/95 px-2 py-0.5 text-[11px] shadow-sm ring-1 ring-neutral-200 hover:bg-white">
                    교체
                  </button>
                  <button type="button" onClick={() => onChange({ image: undefined })} className="rounded-md bg-white/95 px-2 py-0.5 text-[11px] shadow-sm ring-1 ring-neutral-200 hover:bg-white">
                    제거
                  </button>
                </div>
              </div>
            )}

            {/* 컬러 */}
            {has.colors && (
              <section aria-label="컬러">
                <Head title={`컬러 ${item.colors.length || ""}`} onAdd={() => pickColor(-1)} addLabel="색 추가" />
                <div className="grid gap-x-2 gap-y-2.5" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${CHIP}px, 1fr))` }}>
                  {colors.map((c, i) => (
                    <div key={`${c}-${i}`} className="group/sw relative min-w-0">
                      <div className="relative h-9 overflow-hidden rounded-md">
                        <button type="button" onPointerDown={stop} onClick={() => pickColor(i)} aria-label={`${c} 색 바꾸기`} className="block h-9 w-full rounded-md border border-neutral-200" style={{ background: c }} />
                        {/* ✓ 복사됨: 칩 아래쪽 띠로 1.2초 (HEX 글자는 그대로, 위쪽 색은 보이게) (D276) */}
                        {copied === c && (
                          <span role="status" className="pointer-events-none absolute inset-x-0 bottom-0 flex h-4 items-center justify-center gap-0.5 bg-white/85 text-[11px] leading-none text-neutral-700">
                            <Icon name="ok" className="h-3 w-3" /> 복사됨
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onPointerDown={stop}
                        onClick={() => copy(c)}
                        title="눌러서 복사"
                        className="group/hx relative mt-1 block w-full whitespace-nowrap text-left font-mono text-[12px] leading-4 text-neutral-700 hover:text-neutral-950"
                      >
                        {c}
                        {/* 복사 표시는 컬러칩 안 모서리에 (HEX 자리를 줄이지 않게) */}
                        <span aria-hidden className="pointer-events-none absolute -top-6 right-1 flex h-4 w-4 items-center justify-center rounded bg-white/90 text-neutral-700 opacity-0 shadow-sm group-hover/hx:opacity-100">
                          <Icon name="copy" className="h-3 w-3" />
                        </span>
                      </button>
                      <button
                        type="button"
                        onPointerDown={stop}
                        onClick={() => onChange({ colors: item.colors.filter((_, j) => j !== i) })}
                        aria-label={`${c} 빼기`}
                        className={`absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10px] leading-none text-neutral-600 shadow-sm ring-1 ring-neutral-300 hover:text-neutral-900 ${showX}`}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
                {item.colors.length > SHOW_MAX && (
                  <button type="button" onPointerDown={stop} onClick={() => setAllColors(!allColors)} className="mt-1 text-[11px] text-neutral-500 hover:text-neutral-900">
                    {allColors ? "접기" : `+${item.colors.length - SHOW_MAX}개 더 보기`}
                  </button>
                )}
              </section>
            )}

            {/* 글꼴 */}
            {has.fonts && (
              <section aria-label="글꼴">
                <Head title="글꼴" onAdd={() => add("fonts")} addLabel="글꼴 추가" />
                <div className="flex flex-col gap-3.5">
                  {item.fonts.map((f, i) => {
                    const def = fontOf(f.font);
                    return (
                      <div key={i} className="group/sw relative min-w-0">
                        <div className="truncate leading-tight text-neutral-900" style={{ fontFamily: def.family, fontWeight: nearestWeight(f.font, f.weight), fontSize: Math.max(14, Math.min(f.size, SAMPLE_MAX)) }}>
                          {f.sample}
                        </div>
                        <button type="button" onPointerDown={stop} onClick={() => setFontAt(fontAt === i ? null : i)} className="mt-1.5 block max-w-full truncate text-left text-[13px] font-medium text-neutral-800 hover:underline" title="글꼴 바꾸기">
                          {def.label}
                        </button>
                        <div className="mt-0.5 flex items-center gap-1 text-[12px] text-neutral-500">
                          {weightName(f.weight)} · {f.size}px · <span className="inline-block h-3 w-3 rounded-sm border border-neutral-300" style={{ background: f.color }} /> <span className="font-mono">{f.color}</span>
                        </div>
                        {fontAt === i && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1" onPointerDown={stop} onKeyDown={stop}>
                            <select aria-label="글꼴" value={f.font} onChange={(e) => setFont(i, { font: e.target.value as FontId })} className="h-6 max-w-32 rounded border border-neutral-200 text-[11px]">
                              {FONTS.map((x) => (
                                <option key={x.id} value={x.id}>
                                  {x.label}
                                </option>
                              ))}
                            </select>
                            <select aria-label="굵기" value={nearestWeight(f.font, f.weight)} onChange={(e) => setFont(i, { weight: Number(e.target.value) })} className="h-6 rounded border border-neutral-200 text-[11px]">
                              {def.weights.map(([w, n]) => (
                                <option key={w} value={w}>
                                  {n}
                                </option>
                              ))}
                            </select>
                            <input aria-label="크기(px)" type="number" min={8} max={200} defaultValue={f.size} onBlur={(e) => setFont(i, { size: Math.max(8, Math.min(200, Number(e.target.value) || f.size)) })} className="h-6 w-12 rounded border border-neutral-200 px-1 text-[11px]" />
                            <input aria-label="견본 글" defaultValue={f.sample} onBlur={(e) => setFont(i, { sample: e.target.value.slice(0, 24) || f.sample })} className="h-6 w-24 rounded border border-neutral-200 px-1 text-[11px]" />
                          </div>
                        )}
                        <button
                          type="button"
                          onPointerDown={stop}
                          onClick={() => {
                            setFontAt(null);
                            onChange({ fonts: item.fonts.filter((_, j) => j !== i) });
                          }}
                          aria-label={`${def.label} 빼기`}
                          className={`absolute right-0 top-0 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10px] text-neutral-600 ring-1 ring-neutral-300 hover:text-neutral-900 ${showX}`}
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 키워드 */}
            {has.tags && (
              <section aria-label="키워드">
                <Head title="키워드" onAdd={() => setAdding("tags")} addLabel="키워드 추가" />
                <div className="flex flex-wrap items-center gap-1">
                  {item.tags.map((t) => (
                    <span key={t} className="group/sw inline-flex items-center gap-0.5 rounded-full border border-neutral-300 py-0.5 pl-2 pr-1 text-[12px]">
                      {t}
                      <button type="button" onPointerDown={stop} onClick={() => onChange({ tags: item.tags.filter((x) => x !== t) })} aria-label={`${t} 빼기`} className={`px-0.5 text-[10px] text-neutral-500 hover:text-neutral-900 ${showX}`}>
                        ✕
                      </button>
                    </span>
                  ))}
                  {adding === "tags" && (
                    <input
                      autoFocus
                      value={tag}
                      placeholder="따뜻한"
                      aria-label="키워드"
                      onPointerDown={stop}
                      onChange={(e) => setTag(e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === "Enter" && !e.nativeEvent.isComposing) addTag();
                        if (e.key === "Escape") setAdding(null);
                      }}
                      onBlur={() => {
                        addTag();
                        setAdding(null);
                      }}
                      className="h-6 w-20 rounded-full border border-sky-400 px-2 text-[12px] outline-none"
                    />
                  )}
                </div>
              </section>
            )}

            {/* 메모 */}
            {has.memo && (
              <section aria-label="메모">
                <Head title="메모" />
                <textarea
                  key={item.memo}
                  autoFocus={memoOn && !item.memo}
                  defaultValue={item.memo}
                  rows={Math.min(6, Math.max(2, item.memo.split("\n").length))}
                  placeholder="이 스타일에 대해 적어요"
                  aria-label="메모"
                  onPointerDown={stop}
                  onKeyDown={stop}
                  onBlur={(e) => {
                    const v = e.currentTarget.value.trim().slice(0, 500);
                    if (v !== item.memo) onChange({ memo: v });
                    if (!v) setMemoOn(false);
                  }}
                  className="w-full resize-none rounded-md border border-transparent bg-neutral-50 px-2 py-1 text-[12px] leading-5 outline-none focus:border-sky-400 focus:bg-white"
                />
              </section>
            )}

            {/* 고를 대표 이미지 */}
            {choosing && <PhotoChooser photos={photos()} onPick={usePhoto} onClose={() => setChoosing(false)} />}

            {/* + 항목 추가 */}
            {missing.length > 0 && (
              <div className="relative mt-1">
                <button type="button" onPointerDown={stop} onClick={() => setMenu(!menu)} aria-expanded={menu} className="flex h-8 w-full items-center justify-center gap-1 rounded-lg border border-dashed border-neutral-300 text-[13px] text-neutral-600 hover:border-neutral-400 hover:bg-neutral-50 hover:text-neutral-900">
                  <span aria-hidden>＋</span> 항목 추가
                </button>
                {menu && (
                  <div role="menu" className="absolute left-0 top-9 z-10 flex min-w-28 flex-col rounded-lg bg-white py-1 shadow-lg ring-1 ring-neutral-200" onPointerDown={stop}>
                    {missing.map(([k, label]) => (
                      <button key={k} type="button" role="menuitem" onClick={() => add(k)} className="px-3 py-1.5 text-left text-[13px] hover:bg-neutral-100">
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Head({ title, onAdd, addLabel }: { title: string; onAdd?: () => void; addLabel?: string }) {
  return (
    <div className="mb-2 flex h-5 items-center text-[13px] font-medium text-neutral-600">
      <span className="flex-1">{title}</span>
      {onAdd && (
        <button type="button" onPointerDown={stop} onClick={onAdd} aria-label={addLabel} title={addLabel} className={small}>
          ＋
        </button>
      )}
    </div>
  );
}

export function PhotoChooser({ photos, onPick, onClose }: { photos: StylePhoto[]; onPick: (p: StylePhoto) => void; onClose: () => void }) {
  return (
    <div className="rounded-lg border border-neutral-200 p-2" onPointerDown={stop}>
      <div className="mb-1.5 flex items-center text-[11px] text-neutral-500">
        <span className="flex-1">대표 이미지 선택 · 이 보드의 사진</span>
        <button type="button" onClick={onClose} aria-label="닫기" className={small}>
          ✕
        </button>
      </div>
      {photos.length === 0 ? (
        <p className="text-[12px] text-neutral-500">보드에 사진이 없어요.</p>
      ) : (
        <div className="grid max-h-40 grid-cols-4 gap-1 overflow-y-auto">
          {photos.slice(0, 40).map((p) => (
            <PhotoTile key={p.id} photo={p} onPick={() => onPick(p)} />
          ))}
        </div>
      )}
    </div>
  );
}

function PhotoTile({ photo, onPick }: { photo: StylePhoto; onPick: () => void }) {
  const url = useObjectUrl(photo.blob);
  return (
    <button type="button" onClick={onPick} title={photo.label} className="aspect-square overflow-hidden rounded border border-neutral-200 bg-neutral-50 hover:ring-2 hover:ring-sky-400">
      {/* eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob */}
      {url && <img src={url} alt={photo.label} className="h-full w-full object-contain" />}
    </button>
  );
}
