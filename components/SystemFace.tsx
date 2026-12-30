"use client";

// 🧩 디자인 시스템 틀 (2026-12-23 사용자)
// - 정해진 자리: 컬러 · 톤 | 글꼴 · 규칙 | 이미지. 몇 개를 넣든 여백 · 간격은 아래 값 그대로 (사용자: "여백 사이간격이 정리되어 보여야")
// - 리픽이 채운 자리에는 "자동으로 채움 · 어디서" 표시. 고치면 표시가 빠지고 "직접 고친 자리"로 기억해요
// - 안의 글은 전부(제목 · 자리 이름 · 색 코드 · 색 이름 · 톤 · 견본 글 · 규칙) 두 번 클릭 · 길게 눌러 그 자리에서 고쳐요
//   한 번 누르기는 틀을 고르고 옮기는 데만 써요
// - [업데이트]: 직접 고친 곳이 있으면 남길지 · 합칠지 · 처음 상태로 할지 물어봐요 (Board가 창을 띄워요)
// - [배열 정리 끄기]를 누르면 안의 것들이 보드의 낱개(글 · 네모 · 사진)로 풀려서 마음대로 옮겨요
// 보드 칸 크기로 그리고 화면 배율만큼 줄여요 (StyleGuideFace와 같은 방식). 높이는 내용에 맞춰 저절로

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";
import { PhotoChooser, type StylePhoto } from "./StyleGuideFace";
import { FONTS, ensureFont, fontOf, nearestWeight } from "@/lib/fonts";
import { normHex, styleImageOf, weightName } from "@/lib/styleExtract";
import { colorName, shownName } from "@/lib/colorNames";
import { dropColor, firstColors, recolor } from "@/lib/recolor";
import { DARK_BACK } from "@/lib/image";
import type { FontId, StyleFont, StyleItem, SysEdit, SysRole, SystemPart } from "@/lib/types";

/** 여백 · 간격 (보드 칸 단위) — 이 값만 바꾸면 틀 전체가 같이 바뀌어요 */
export const SYS = { pad: 48, col: 48, sec: 36, gap: 16, head: 12, w: 1200 } as const;

/** 자리 이름 기본값 */
export const PART_NAME: Record<SystemPart, string> = { colors: "컬러", tone: "톤", fonts: "글꼴", rules: "규칙", images: "이미지" };

type At = { x: number; y: number; w: number; h: number; s: SysRole };
export type UnlockPart =
  | (At & { k: "text"; text: string; size: number; weight: number; font: FontId; color: string })
  | (At & { k: "rect"; fill: string })
  | (At & { k: "img"; pickId: string });

type Patch = Partial<Omit<StyleItem, "type" | "id">>;
const stop = (e: React.SyntheticEvent) => e.stopPropagation();
const dashed = "flex items-center justify-center rounded-xl border border-dashed border-default text-tertiary hover:border-hover hover:bg-hover hover:text-primary";
const u = (o: object) => JSON.stringify(o);

export default function SystemFace({
  item,
  scale,
  active,
  photos,
  renaming,
  onChange,
  onFit,
  onRename,
  onUpdate,
  onUnlock,
  locked,
  onColor,
  onMood,
}: {
  item: StyleItem;
  scale: number;
  active: boolean;
  photos: () => StylePhoto[];
  renaming: boolean;
  onChange: (patch: Patch) => void;
  onFit: (h: number) => void;
  onRename: (name: string) => void;
  onUpdate: () => void;
  onUnlock: (parts: UnlockPart[]) => void;
  locked: boolean; // 보는 중: 색 = 출처 보기 · 코드 = 복사
  onColor: (i: number, rect: DOMRect) => void; // i = -1이면 새 색
  onMood: () => void; // 보드 사진의 색 바꿔 보기
}) {
  const colors = item.colors ?? [];
  const names = colors.map((c, i) => shownName(item.names?.[i], c));
  const fonts = useMemo(() => item.fonts ?? [], [item.fonts]);
  const rules = item.rules ?? [];
  const images = item.images ?? [];
  const drafted = new Set(item.drafted ?? []);
  const box = useRef<HTMLDivElement>(null);
  const [fontAt, setFontAt] = useState<number | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [newRule, setNewRule] = useState(-1); // 방금 더한 규칙은 바로 쓰기 상태로

  /** 고친 자리: 자동 표시를 빼고 "직접 고친 자리"로 기억 */
  const mark = (it: StyleItem, key: SysEdit) => ({
    drafted: (it.drafted ?? []).filter((p) => p !== key),
    edited: [...new Set([...(it.edited ?? []), key])],
  });
  const edit = (part: SystemPart, patch: Patch) => onChange({ ...patch, ...mark(item, part) });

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
    for (const f of fonts) ensureFont(f.font);
  }, [fonts]);

  const rectOf = (el: Element) => el.getBoundingClientRect();
  const [copied, setCopied] = useState<string | null>(null);
  const copyTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(copyTimer.current), []);
  /** 보는 중: 코드를 누르면 복사 (잠깐 "복사했어요", 1.5초 뒤 코드로) */
  const copy = async (hex: string) => {
    const ok = await (navigator.clipboard?.writeText(hex) ?? Promise.reject()).then(() => true, () => false);
    setCopied(ok ? hex : null);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(null), 1500);
  };
  /** 색 코드를 글로 고쳤을 때: 맞는 코드면 칩 색도 같이 (틀리면 원래대로) */
  const setHex = (i: number, v: string) => {
    const hex = normHex(v.startsWith("#") ? v : `#${v}`);
    if (!hex || hex === colors[i]) return;
    onChange(recolor(item, i, hex));
  };
  const setFont = (i: number, patch: Partial<StyleFont>) => edit("fonts", { fonts: fonts.map((f, j) => (j === i ? { ...f, ...patch } : f)) });
  const addImage = async (p: StylePhoto) => {
    setChoosing(false);
    const img = await styleImageOf(p.blob, p.id, p.logo, p.origin);
    if (img) edit("images", { images: [...images, img] });
  };
  const label = (part: SystemPart) => item.labels?.[part] || PART_NAME[part];
  const setLabel = (part: SystemPart, v: string) => {
    if (v === label(part)) return;
    onChange({ labels: { ...item.labels, [part]: v || undefined }, ...mark(item, "labels") });
  };

  /** 배열 정리 끄기: 지금 보이는 자리 그대로 낱개로 */
  const unlock = () => {
    const root = box.current;
    if (!root) return;
    const r = root.getBoundingClientRect();
    const k = r.width / item.w || 1;
    const parts: UnlockPart[] = [];
    root.querySelectorAll<HTMLElement>("[data-u]").forEach((el) => {
      const b = el.getBoundingClientRect();
      const pos = { x: Math.round((b.left - r.left) / k), y: Math.round((b.top - r.top) / k), w: Math.round(b.width / k), h: Math.round(b.height / k) };
      const d = JSON.parse(el.dataset.u!);
      const text = el.dataset.text ?? el.textContent ?? "";
      if (d.k === "text" && !String(text).trim()) return;
      parts.push({ ...d, ...pos, ...(d.k === "text" ? { text } : {}) });
    });
    onUnlock(parts);
  };

  /** 자동으로 채운 자리 표시 글 (없으면 null) */
  const noteOf = (part: SystemPart) => (drafted.has(part) ? `자동으로 채움${item.from?.[part] ? ` · ${item.from[part].replace(/^.* 외 (?=사진 \d+장$)/, "")}에서` : ""}` : null);

  return (
    <div className="absolute left-0 top-0" style={{ width: item.w, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
      <div ref={box} className="rounded-2xl border border-default bg-white text-primary" style={{ padding: SYS.pad }}>

        {/* 머리: 이름 · 업데이트 · 배열 정리 */}
        <div className="flex items-center gap-3" style={{ marginBottom: SYS.sec }}>
          <h3 className="min-w-0 flex-1 text-[26px] font-extrabold leading-tight">
            <EditText
              value={item.name}
              can={active}
              open={renaming}
              onSave={(v) => onRename(v || item.name)}
              max={60}
              aria="디자인 시스템 이름"
              u={u({ k: "text", s: "title", size: 26, weight: 800, font: "pretendard", color: "#262626" })}
              className="block truncate"
            />
          </h3>
          <div className={`mr-12 flex shrink-0 items-center gap-1.5 ${active ? "" : "opacity-60"}`} onPointerDown={stop}>
            <button type="button" onClick={onUpdate} title="담은 자료가 바뀐 걸 틀에 반영해요" className="flex h-8 items-center gap-1 rounded-lg border border-default px-2.5 text-caption text-secondary hover:bg-hover">
              <Icon name="retry" /> 업데이트
            </button>
            <button type="button" onClick={unlock} title="안의 색 · 글 · 사진을 낱개로 풀어서 마음대로 옮겨요" className="flex h-8 items-center gap-1.5 rounded-lg border border-default px-2.5 text-caption text-secondary hover:bg-hover">
              <span aria-hidden className="relative inline-block h-4 w-7 rounded-full bg-selected-strong">
                <span className="absolute right-0.5 top-0.5 h-3 w-3 rounded-full bg-white" />
              </span>
              배열 정리 켜짐
            </button>
          </div>
        </div>

        {/* 세 칸: 칸 사이 간격 SYS.col 같게 */}
        <div className="grid items-start" style={{ gridTemplateColumns: "minmax(0,5fr) minmax(0,4fr) minmax(0,3fr)", columnGap: SYS.col }}>
          {/* ① 컬러 · 톤 */}
          <div className="flex flex-col" style={{ rowGap: SYS.sec }}>
            <section aria-label="컬러">
              <Label title={label("colors")} onTitle={(v) => setLabel("colors", v)} can={active} note={noteOf("colors")} onAdd={locked ? undefined : (el) => onColor(-1, rectOf(el))} add="색 추가">
                {!locked && colors.length > 1 && (
                  <button type="button" onPointerDown={stop} onClick={onMood} title="보드 사진에서 이 색이 칠해진 곳을 다른 색으로 바꿔 봐요" className="ml-auto flex h-6 shrink-0 items-center gap-1 rounded px-1.5 text-[12px] font-medium text-link hover:bg-hover">
                    <Icon name="palette" className="h-3 w-3" /> 분위기 바꾸기
                  </button>
                )}
                {item.first && !locked && (
                  <button type="button" onPointerDown={stop} onClick={() => onChange(firstColors(item))} title="리픽이 처음 추천한 색으로 되돌려요" className="flex h-6 shrink-0 items-center gap-1 rounded px-1.5 text-[12px] text-secondary hover:bg-hover">
                    <Icon name="retry" className="h-3 w-3" /> 추천 조합으로
                  </button>
                )}
              </Label>
              <div className="grid grid-cols-4" style={{ gap: SYS.gap }}>
                {colors.map((c, i) => (
                  <div key={i} className="group/sw relative min-w-0">
                    <button type="button" data-u={u({ k: "rect", s: "color", fill: c })} onPointerDown={stop} onClick={(e) => onColor(i, rectOf(e.currentTarget))} aria-label={locked ? `${names[i]} 색 출처 보기` : `${c} 색 바꾸기`} title={locked ? "색 출처 보기" : "색 바꾸기"} className="block aspect-square w-full rounded-xl border border-default" style={{ background: c }} />
                    <div className="mt-2 font-mono text-[14px] font-bold leading-5">
                      {locked ? (
                        <button type="button" data-u={u({ k: "text", s: "hex", size: 14, weight: 700, font: "pretendard", color: "#262626" })} data-text={c} onPointerDown={stop} onClick={() => void copy(c)} aria-label={`${names[i]} ${c} 복사`} title="색상 코드 복사" className="block w-full whitespace-nowrap rounded text-left hover:underline">
                          <span role="status">{copied === c ? "복사했어요" : c}</span>
                        </button>
                      ) : (
                      <EditText value={c} can={active} onSave={(v) => setHex(i, v)} max={9} aria={`${c} 색 코드`} className="block" u={u({ k: "text", s: "hex", size: 14, weight: 700, font: "pretendard", color: "#262626" })} />
                      )}
                    </div>
                    <div className="text-[12px] leading-5 text-secondary">
                      <EditText
                        value={names[i]}
                        can={active}
                        onSave={(v) => v !== names[i] && edit("colors", { names: names.map((n, j) => (j === i ? v || colorName(c) : n)) })}
                        max={16}
                        aria={`${c} 색 이름`} className="block"
                        empty="이름"
                        u={u({ k: "text", s: "name", size: 12, weight: 400, font: "pretendard", color: "#525252" })}
                      />
                    </div>
                    {!locked && (
                    <button
                      type="button"
                      onPointerDown={stop}
                      onClick={() => onChange(dropColor(item, i))}
                      aria-label={`${c} 빼기`}
                      className={`absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[11px] text-secondary shadow-sm ring-1 ring-default hover:text-primary ${active ? "opacity-100" : "opacity-0 group-hover/sw:opacity-100"}`}
                    >
                      ✕
                    </button>
                    )}
                  </div>
                ))}
                {colors.length === 0 && (
                  <button type="button" onPointerDown={stop} onClick={(e) => onColor(-1, rectOf(e.currentTarget))} className={`${dashed} aspect-square text-caption`}>
                    ＋ 색
                  </button>
                )}
              </div>
            </section>
            <section aria-label="톤">
              <Label title={label("tone")} onTitle={(v) => setLabel("tone", v)} can={active} note={noteOf("tone")} />
              <div className="text-[20px] font-bold leading-7" style={{ color: colors[0] ?? "#262626" }}>
                <EditText
                  value={item.tone ?? ""}
                  can={active}
                  multi
                  onSave={(v) => v !== (item.tone ?? "") && edit("tone", { tone: v })}
                  max={140}
                  aria="톤"
                  empty="두 번 눌러 톤을 적어 보세요 (예: 따뜻하고 단정하게)"
                  u={u({ k: "text", s: "tone", size: 20, weight: 700, font: "pretendard", color: colors[0] ?? "#262626" })}
                />
              </div>
            </section>
          </div>

          {/* ② 글꼴 · 규칙 */}
          <div className="flex flex-col" style={{ rowGap: SYS.sec }}>
            <section aria-label="글꼴">
              <Label title={label("fonts")} onTitle={(v) => setLabel("fonts", v)} can={active} note={noteOf("fonts")} onAdd={() => edit("fonts", { fonts: [...fonts, { font: "pretendard", weight: 400, size: 16, color: "#262626", sample: "본문 글자 가나다" }] })} add="글꼴 추가" />
              <div className="flex flex-col" style={{ rowGap: SYS.gap + 4 }}>
                {fonts.map((f, i) => {
                  const def = fontOf(f.font);
                  const big = i === 0 ? 34 : 17;
                  const color = i === 0 ? (colors[0] ?? f.color) : f.color;
                  return (
                    <div key={i} className="group/sw relative min-w-0 pr-6">
                      <div className="leading-tight" style={{ fontFamily: def.family, fontWeight: nearestWeight(f.font, f.weight), fontSize: big, color }}>
                        <EditText
                          value={f.sample}
                          can={active}
                          onSave={(v) => v && v !== f.sample && setFont(i, { sample: v })}
                          max={24}
                          aria={`${def.label} 견본 글`}
                          className="block truncate"
                          u={u({ k: "text", s: "font", size: big, weight: f.weight, font: f.font, color })}
                        />
                      </div>
                      <button type="button" onPointerDown={stop} onClick={() => setFontAt(fontAt === i ? null : i)} className="mt-1 block max-w-full truncate text-left text-[12px] text-tertiary hover:text-primary hover:underline" title="글꼴 바꾸기">
                        {def.label} · {weightName(f.weight)}
                      </button>
                      {fontAt === i && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1" onPointerDown={stop} onKeyDown={stop}>
                          <select aria-label="글꼴" value={f.font} onChange={(e) => setFont(i, { font: e.target.value as FontId })} className="h-7 max-w-36 rounded border border-default text-[12px]">
                            {FONTS.map((x) => (
                              <option key={x.id} value={x.id}>
                                {x.label}
                              </option>
                            ))}
                          </select>
                          <select aria-label="굵기" value={nearestWeight(f.font, f.weight)} onChange={(e) => setFont(i, { weight: Number(e.target.value) })} className="h-7 rounded border border-default text-[12px]">
                            {def.weights.map(([w, n]) => (
                              <option key={w} value={w}>
                                {n}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <button
                        type="button"
                        onPointerDown={stop}
                        onClick={() => {
                          setFontAt(null);
                          edit("fonts", { fonts: fonts.filter((_, j) => j !== i) });
                        }}
                        aria-label={`${def.label} 빼기`}
                        className={`absolute right-0 top-0 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[11px] text-secondary ring-1 ring-default hover:text-primary ${active ? "opacity-100" : "opacity-0 group-hover/sw:opacity-100"}`}
                      >
                        ✕
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
            <section aria-label="규칙">
              <Label
                title={label("rules")}
                onTitle={(v) => setLabel("rules", v)}
                can={active}
                note={noteOf("rules")}
                onAdd={() => {
                  setNewRule(rules.length);
                  edit("rules", { rules: [...rules, ""] });
                }}
                add="규칙 추가"
              />
              <div className="flex flex-col" style={{ rowGap: 6 }}>
                {rules.map((r, i) => (
                  <div key={`${i}-${r}`} className="flex items-start gap-1.5 text-[14px] leading-6 text-secondary">
                    <span aria-hidden className="leading-6">·</span>
                    <div className="min-w-0 flex-1">
                      <EditText
                        value={r}
                        can={active}
                        multi
                        open={newRule === i && r === ""}
                        onSave={(v) => {
                          setNewRule(-1);
                          if (v !== r) edit("rules", { rules: v ? rules.map((x, j) => (j === i ? v : x)) : rules.filter((_, j) => j !== i) });
                        }}
                        max={120}
                        aria={`규칙 ${i + 1}`}
                        empty="두 번 눌러 규칙을 적어 보세요"
                        u={u({ k: "text", s: "rule", size: 14, weight: 400, font: "pretendard", color: "#404040" })}
                      />
                    </div>
                  </div>
                ))}
                {rules.length === 0 && (
                  <button
                    type="button"
                    onPointerDown={stop}
                    onClick={() => {
                      setNewRule(0);
                      edit("rules", { rules: [""] });
                    }}
                    className="text-left text-[14px] text-tertiary hover:text-secondary"
                  >
                    ＋ 규칙을 적어 보세요 (예: 로고는 딥그린 바탕에만)
                  </button>
                )}
              </div>
            </section>
          </div>

          {/* ③ 이미지 */}
          <section aria-label="이미지">
            <Label title={label("images")} onTitle={(v) => setLabel("images", v)} can={active} note={noteOf("images")} onAdd={() => setChoosing(true)} add="이미지 추가" />
            <div className="grid grid-cols-2" style={{ gap: SYS.gap }}>
              {images.map((im, i) => (
                <div key={i} className={`group/sw relative ${i === 0 ? "col-span-2" : ""}`}>
                  <div
                    data-u={im.pickId ? u({ k: "img", s: "image", pickId: im.pickId }) : undefined}
                    className="overflow-hidden rounded-xl border border-subtle"
                    style={{ aspectRatio: i === 0 ? "4 / 3" : "1 / 1", background: im.light ? DARK_BACK : "#fafafa" }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- 틀 안에 담아 둔 작은 그림 */}
                    <img src={im.src} alt="" className={`h-full w-full ${im.fit === "cover" ? "object-cover" : "object-contain p-3"}`} />
                  </div>
                  <button
                    type="button"
                    onPointerDown={stop}
                    onClick={() => edit("images", { images: images.filter((_, j) => j !== i) })}
                    aria-label="이미지 빼기"
                    className={`absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[11px] text-secondary shadow-sm ring-1 ring-default hover:text-primary ${active ? "opacity-100" : "opacity-0 group-hover/sw:opacity-100"}`}
                  >
                    ✕
                  </button>
                </div>
              ))}
              {images.length === 0 && (
                <button type="button" onPointerDown={stop} onClick={() => setChoosing(true)} className={`${dashed} col-span-2 aspect-[4/3] text-caption`}>
                  ＋ 이미지
                </button>
              )}
            </div>
            {choosing && (
              <div className="mt-3">
                <PhotoChooser photos={photos()} onPick={(p) => void addImage(p)} onClose={() => setChoosing(false)} />
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function Label({ title, onTitle, can, note, onAdd, add, children }: { title: string; onTitle: (v: string) => void; can: boolean; note?: string | null; onAdd?: (el: HTMLElement) => void; add?: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2" style={{ marginBottom: SYS.head, height: 20 }}>
      <span className="shrink-0 text-[14px] font-semibold text-tertiary">
        <EditText value={title} can={can} onSave={(v) => onTitle(v)} max={12} aria={`${title} 자리 이름`} u={u({ k: "text", s: "label", size: 14, weight: 600, font: "pretendard", color: "#737373" })} />
      </span>
      {note && (
        <span className="truncate rounded-full bg-warning px-2 py-0.5 text-[11px] text-warning ring-1 ring-yellow-500" title="리픽이 담긴 자료를 보고 자동으로 채웠어요. 고치면 표시가 사라져요">
          {note}
        </span>
      )}
      {children}
      {onAdd && (
        <button type="button" onPointerDown={stop} onClick={(e) => onAdd(e.currentTarget)} aria-label={add} title={add} className={`${children ? "" : "ml-auto"} flex h-6 w-6 items-center justify-center rounded text-tertiary hover:bg-hover hover:text-primary`}>
          ＋
        </button>
      )}
    </div>
  );
}

/**
 * 틀 안의 글 하나: 평소엔 글자만 (한 번 누르면 틀을 고르고 옮겨요)
 * - PC: 두 번 클릭 · 폰: 길게 누르기(0.5초) → 그 자리에서 고쳐요
 * - Enter 또는 바깥을 누르면 저장, Esc는 취소. 여러 줄 글은 Shift+Enter로 줄 바꿈
 * - can: 틀을 고른 상태(편집 중)일 때만 고칠 수 있어요
 */
function EditText({
  value,
  can,
  open = false,
  multi = false,
  onSave,
  max,
  aria,
  empty,
  className = "",
  u: data,
}: {
  value: string;
  can: boolean;
  open?: boolean;
  multi?: boolean;
  onSave: (v: string) => void;
  max: number;
  aria: string;
  empty?: string;
  className?: string;
  u: string;
}) {
  const [on, setOn] = useState(false);
  const hold = useRef({ t: 0, x: 0, y: 0 });
  const done = useRef(false);
  const last = useRef(0);
  const text = useRef<HTMLSpanElement>(null);
  const back = useRef(false); // 키보드로 끝냈으면 글자로 초점을 돌려줘요
  const editing = on || open;
  useEffect(() => () => window.clearTimeout(hold.current.t), []);
  useEffect(() => {
    if (editing || !back.current) return;
    back.current = false;
    text.current?.focus({ preventScroll: true });
  }, [editing]);

  /** 길게 누르기 (손가락 · 마우스): 끌거나 떼면 취소. 보드가 누른 칸을 붙잡아서 창 전체에서 지켜봐요 */
  const watchHold = (x: number, y: number) => {
    window.clearTimeout(hold.current.t);
    const off = () => {
      window.clearTimeout(hold.current.t);
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", off, true);
      window.removeEventListener("pointercancel", off, true);
    };
    const move = (e: PointerEvent) => Math.hypot(e.clientX - x, e.clientY - y) > 8 && off();
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", off, true);
    window.addEventListener("pointercancel", off, true);
    hold.current = { x, y, t: window.setTimeout(() => (off(), begin()), 500) };
  };

  const begin = () => {
    if (!can) return;
    done.current = false;
    setOn(true);
  };
  const finish = (v: string | null) => {
    if (done.current) return;
    done.current = true;
    setOn(false);
    onSave(v === null ? value : v.replace(/\s+$/g, "").replace(/^\s+/g, "").slice(0, max));
  };

  if (editing) {
    const common = {
      autoFocus: true,
      defaultValue: value,
      "aria-label": aria,
      onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => e.currentTarget.select(),
      onPointerDown: stop,
      onDoubleClick: stop,
      onKeyDown: (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          back.current = true;
          finish(null);
        }
        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
          e.preventDefault();
          back.current = true;
          finish(e.currentTarget.value);
        }
      },
      onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => finish(e.currentTarget.value),
      style: { font: "inherit", color: "inherit", letterSpacing: "inherit" },
    };
    const look = "block w-full rounded-md border border-blue-400 bg-white px-1 -mx-1 outline-none";
    return multi ? <textarea {...common} rows={Math.max(2, Math.ceil(value.length / 26))} className={`${look} resize-none`} /> : <input {...common} className={look} />;
  }

  return (
    <span
      ref={text}
      data-u={data}
      data-text={value}
      title={can ? "두 번 누르거나 길게 눌러 고치기" : undefined}
      {...(can ? { role: "button", tabIndex: 0, "aria-label": `${aria} 고치기${value ? `, ${value}` : ""}` } : {})}
      onKeyDown={(e) => {
        if (!can || (e.key !== "Enter" && e.key !== "F2")) return;
        e.preventDefault();
        e.stopPropagation();
        begin();
      }}
      onDoubleClick={(e) => {
        if (!can) return;
        e.stopPropagation();
        begin();
      }}
      onPointerDown={(e) => {
        if (!can) return;
        // 두 번 누르기: 보드가 누른 칸을 붙잡아(pointer capture) dblclick이 여기까지 안 와서, 누르는 간격으로 직접 알아봐요
        const now = Date.now();
        if (now - last.current < 400 && Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) < 8) {
          e.stopPropagation();
          e.preventDefault();
          last.current = 0;
          return begin();
        }
        last.current = now;
        if (e.button === 0) watchHold(e.clientX, e.clientY);
      }}
      className={`${multi ? "block whitespace-pre-wrap break-words" : ""} ${can ? "cursor-text rounded-md outline-none hover:bg-info focus-visible:ring-2 focus-visible:ring-focus" : ""} ${className}`}
    >
      {value || (empty ? <span className="text-[0.8em] font-normal text-tertiary">{empty}</span> : "\u00a0")}
    </span>
  );
}
