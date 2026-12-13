"use client";

// ⭐ 내 묶음 · ＋ 내 것 (slices S25c · S25d · decisions D28 · D99 · D100)
// - KitTab: 스티커 상자의 [⭐ 묶음] 칸 · KitSave: 보드에서 고른 것을 이름 붙여 저장하는 창
// - MineTab: 스티커 상자의 [내 것] 칸 — 내 스티커 · 내 글꼴. 귀퉁이 −로 빼요

import { useEffect, useRef, useState } from "react";
import { ensureFont, fontOf } from "@/lib/fonts";
import { BASE_KITS, KIT_NAME_MAX, kitSize } from "@/lib/kits";
import { MY_FILES, MyThingError, addMyThing, hideMyThing, useMyThings, type MyId, type MyThing } from "@/lib/myThings";
import { FilesBlockedError, StorageFullError, getKits, setKits } from "@/lib/store";
import type { BoardItem, Kit } from "@/lib/types";
import CloseX from "./CloseX";
import { ShapeArt } from "./Shapes";
import { InkArt, StickerArt, tapeStyle } from "./Stickers";
import { showUndo } from "./Undo";

/** 귀퉁이 − (도장 목록과 같은 모양, D93) */
function Minus({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title="목록에서 빼기"
      onClick={onClick}
      className="absolute -right-1 -top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-white text-sm font-bold leading-none text-neutral-500 shadow-sm ring-1 ring-neutral-300 hover:bg-red-500 hover:text-white hover:ring-red-500"
    >
      −
    </button>
  );
}

/** 묶음을 작게 그려 보여요 */
function KitPeek({ items, w, h }: { items: BoardItem[]; w: number; h: number }) {
  const size = kitSize(items);
  const s = Math.min(w / size.w, h / size.h);
  return (
    <span className="relative block overflow-hidden" style={{ width: size.w * s, height: size.h * s }} aria-hidden>
      {items.map((it) => {
        if (it.type === "link" || it.type === "pick") return null;
        const box: React.CSSProperties = { left: it.x * s, top: it.y * s, width: it.w * s, height: it.h * s, transform: it.rotate ? `rotate(${it.rotate}deg)` : undefined };
        return (
          <span key={it.id} className={`absolute block ${it.type === "frame" ? "rounded-sm border border-dashed border-neutral-400" : ""}`} style={box}>
            {it.type === "text" && (
              <span className="block h-full w-full overflow-hidden whitespace-pre-wrap rounded-[1px]" style={{ background: it.bg && it.bg !== "none" ? it.bg : undefined, color: it.color, fontSize: it.size * s, fontWeight: it.weight, lineHeight: 1.35, textAlign: it.align, padding: (it.bg ? 16 : 4) * s }}>
                {it.text}
              </span>
            )}
            {it.type === "sticker" && <StickerArt name={it.name} on={it.on} date={it.date} line={it.line} color={it.color} text={it.text} frame={it.frame} words={it.words} checks={it.checks} grid={it} />}
            {it.type === "tape" && <span className="block h-full w-full" style={tapeStyle(it.pattern, it.color, s, it.h * s)} />}
            {it.type === "ink" && <InkArt brush={it.brush} color={it.color} size={it.size} dash={it.dash} closed={it.closed} poly={it.poly} fillColor={it.fillColor} noLine={it.noLine} pts={it.pts} vw={it.vw} vh={it.vh} />}
            {it.type === "shape" && <ShapeArt kind={it.kind} color={it.color} size={it.size} dash={it.dash} fill={it.fill} fillColor={it.fillColor} noLine={it.noLine} w={it.w} h={it.h} radius={it.radius} />}
          </span>
        );
      })}
    </span>
  );
}

const tileCls = "flex w-full flex-col items-center gap-1.5 rounded-xl p-2 text-xs text-neutral-700 ring-1 ring-neutral-200 hover:bg-neutral-50 hover:ring-neutral-400 focus-visible:outline-2 focus-visible:outline-neutral-900";

/** ＋ 고쳐서 저장한 스티커 (D103): [스티커] 칸 맨 위. 귀퉁이 −로 빼요 */
export function SavedStickers({ onKit }: { onKit: (k: Kit) => void }) {
  const [all, setAll] = useState<Kit[]>([]);
  useEffect(() => {
    getKits()
      .then(setAll)
      .catch(() => {});
  }, []);
  const mine = all.filter((k) => k.sticker);
  if (!mine.length) return null;
  const save = (next: Kit[]) => {
    setAll(next);
    void setKits(next);
  };
  return (
    <div className="flex flex-col gap-1">
      <p className="text-xs text-neutral-500">내가 고친 스티커</p>
      <ul className="grid grid-cols-3 gap-1 pr-1 pt-1">
        {mine.map((k) => (
          <li key={k.id} className="relative">
            <button type="button" onClick={() => onKit(k)} aria-label={`${k.name} 붙이기`} title={k.name} className="flex h-20 w-full items-center justify-center rounded-lg p-1 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-neutral-900">
              <KitPeek items={k.items} w={84} h={70} />
            </button>
            <Minus
              label={`${k.name} 스티커 빼기`}
              onClick={() => {
                save(all.filter((x) => x.id !== k.id));
                showUndo(`‘${k.name}’ 스티커를 뺐어요`, () => save(all));
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function KitTab({ onKit }: { onKit: (k: Kit) => void }) {
  const [all, setMine] = useState<Kit[]>([]);
  const mine = all.filter((k) => !k.sticker); // 저장한 스티커는 [스티커] 칸에 (D103)
  const [naming, setNaming] = useState<string | null>(null);
  useEffect(() => {
    getKits()
      .then(setMine)
      .catch(() => {});
  }, []);
  const save = (next: Kit[]) => {
    setMine(next);
    void setKits(next);
  };
  const rename = (k: Kit, raw: string) => {
    setNaming(null);
    const name = raw.trim().slice(0, KIT_NAME_MAX);
    if (name && name !== k.name) save(all.map((x) => (x.id === k.id ? { ...x, name } : x)));
  };
  const drop = (k: Kit) => {
    const was = all;
    save(all.filter((x) => x.id !== k.id));
    showUndo(`‘${k.name}’ 묶음을 뺐어요`, () => save(was));
  };
  const face = (k: Kit) => (
    <button type="button" onClick={() => onKit(k)} aria-label={`${k.name} 묶음 꺼내기`} title="누르면 보드에 통째로 꺼내요" className={tileCls}>
      <span className="flex h-20 w-full items-center justify-center">
        <KitPeek items={k.items} w={116} h={80} />
      </span>
    </button>
  );
  return (
    <div className="flex max-h-[min(22rem,48vh)] max-sm:max-h-[min(22rem,38dvh)] flex-col gap-2 overflow-y-auto p-1">
      <p className="text-xs text-neutral-500">내 묶음</p>
      {mine.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2">
          {mine.map((k) => (
            <li key={k.id} className="relative flex min-w-0 flex-col gap-1">
              {face(k)}
              <Minus label={`${k.name} 묶음 빼기`} onClick={() => drop(k)} />
              {naming === k.id ? (
                <input
                  autoFocus
                  aria-label="묶음 이름"
                  defaultValue={k.name}
                  maxLength={KIT_NAME_MAX}
                  onFocus={(e) => e.currentTarget.select()}
                  onBlur={(e) => rename(k, e.currentTarget.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur();
                    if (e.key === "Escape") setNaming(null);
                  }}
                  className="h-7 w-full min-w-0 rounded-md border border-neutral-300 px-2 text-xs outline-none focus:border-neutral-900 max-sm:text-base"
                />
              ) : (
                <button type="button" onClick={() => setNaming(k.id)} title="이름 바꾸기" aria-label={`${k.name} 이름 바꾸기`} className="flex h-7 min-w-0 items-center justify-center gap-1 text-xs text-neutral-700 hover:text-neutral-900">
                  <span className="truncate">{k.name}</span>
                  <span className="text-neutral-400" aria-hidden>
                    ✎
                  </span>
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl bg-neutral-50 px-3 py-2.5 text-xs leading-relaxed text-neutral-500">보드에서 여러 개를 고르면 위에 [⭐ 내 묶음으로]가 나와요. 자주 쓰는 조합을 저장해 두세요.</p>
      )}
      <p className="pt-1 text-xs text-neutral-500">기본 묶음</p>
      <ul className="grid grid-cols-2 gap-2">
        {BASE_KITS.map((k) => (
          <li key={k.id} className="flex min-w-0 flex-col items-center gap-1 text-xs text-neutral-700">
            {face(k)}
            {k.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** ⭐ 묶음으로 저장하는 작은 창 */
export function KitSave({ items, left, onClose, onDone }: { items: BoardItem[]; left: number; onClose: () => void; onDone: (name: string) => void }) {
  const [name, setName] = useState("");
  const [fail, setFail] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  const save = async () => {
    try {
      const all = await getKits();
      const title = name.trim().slice(0, KIT_NAME_MAX) || `내 묶음 ${all.filter((k) => !k.sticker).length + 1}`;
      await setKits([{ id: crypto.randomUUID(), name: title, items }, ...all]);
      onDone(title);
    } catch {
      setFail(true);
    }
  };
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label="내 묶음으로 저장"
        className="flex w-full max-w-sm flex-col gap-3 rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">내 묶음으로 저장</h2>
          <CloseX onClose={onClose} className="-mr-2 -mt-1" />
        </div>
        <span className="flex h-44 items-center justify-center rounded-xl bg-neutral-50">
          <KitPeek items={items} w={280} h={156} />
        </span>
        <input
          autoFocus
          aria-label="묶음 이름"
          value={name}
          maxLength={KIT_NAME_MAX}
          onChange={(e) => setName(e.target.value)}
          placeholder="이름 (예: 주간 회의)"
          className="h-11 rounded-xl border border-neutral-300 px-4 text-base outline-none focus:border-neutral-900 sm:text-sm"
        />
        <p className={`text-xs ${fail ? "text-red-600" : "text-neutral-500"}`}>{fail ? "저장하지 못했어요. 다시 눌러 주세요." : left ? `자료(사진 · 링크) ${left}개는 빼고 저장해요` : "다른 프로젝트 보드에서도 꺼내 쓸 수 있어요"}</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-neutral-600 hover:bg-neutral-100">
            취소
          </button>
          <button type="submit" className="rounded-lg bg-neutral-900 px-5 py-2 text-sm font-medium text-white hover:bg-neutral-700">
            저장
          </button>
        </div>
      </form>
    </div>
  );
}

/** ＋ 파일 고르기 단추: 그림은 스티커로, 글꼴은 글꼴로 */
export function AddMine({ label, accept = MY_FILES, onAdded, className }: { label: string; accept?: string; onAdded?: (t: MyThing) => void; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const put = async (files: File[]) => {
    setBusy(true);
    setFail("");
    let last: MyThing | null = null;
    for (const f of files) {
      try {
        last = await addMyThing(f, f.name);
      } catch (e) {
        setFail(e instanceof MyThingError ? e.message : e instanceof FilesBlockedError ? e.message : e instanceof StorageFullError ? "브라우저 저장 공간이 가득 찼어요" : "넣지 못했어요. 다시 해 주세요");
      }
    }
    setBusy(false);
    if (last) onAdded?.(last);
  };
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => ref.current?.click()}
        className={className ?? "h-9 w-full rounded-lg border border-dashed border-neutral-300 text-sm text-neutral-600 hover:border-neutral-600 hover:text-neutral-900 disabled:opacity-50"}
      >
        {busy ? "넣는 중…" : label}
      </button>
      {fail && (
        <p role="alert" className="text-xs text-red-600">
          {fail}
        </p>
      )}
      <input
        ref={ref}
        type="file"
        aria-label={label}
        accept={accept}
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) void put(files);
        }}
      />
    </>
  );
}

export function MineTab({ onSticker, onFont }: { onSticker: (id: MyId) => void; onFont: (id: MyId) => void }) {
  const all = useMyThings().filter((t) => !t.gone);
  const stickers = all.filter((t) => t.kind === "sticker");
  const fonts = all.filter((t) => t.kind === "font");
  const key = fonts.map((f) => f.id).join();
  useEffect(() => {
    for (const id of key.split(",")) if (id) ensureFont(id as MyId);
  }, [key]);
  const drop = (t: MyThing) => {
    void hideMyThing(t.id, true);
    showUndo(`‘${t.name}’ 뺐어요 · 보드에 붙인 건 남아요`, () => hideMyThing(t.id, false));
  };
  return (
    <div className="flex max-h-[min(22rem,48vh)] max-sm:max-h-[min(22rem,38dvh)] flex-col gap-2 overflow-y-auto p-1">
      <AddMine label="＋ 그림 · 글꼴 파일 넣기" />
      {stickers.length > 0 && (
        <>
          <p className="pt-1 text-xs text-neutral-500">내 스티커</p>
          <div className="grid grid-cols-4 gap-2">
            {stickers.map((t) => (
              <span key={t.id} className="relative">
                <button type="button" onClick={() => onSticker(t.id)} aria-label={`${t.name} 붙이기`} title={t.name} className="flex h-16 w-full items-center justify-center rounded-lg p-1.5 ring-1 ring-neutral-200 hover:bg-neutral-50 hover:ring-neutral-400">
                  <StickerArt name={t.id} />
                </button>
                <Minus label={`${t.name} 빼기`} onClick={() => drop(t)} />
              </span>
            ))}
          </div>
        </>
      )}
      {fonts.length > 0 && (
        <>
          <p className="pt-1 text-xs text-neutral-500">내 글꼴</p>
          <ul className="flex flex-col gap-1.5">
            {fonts.map((t) => (
              <li key={t.id} className="relative">
                <button type="button" onClick={() => onFont(t.id)} aria-label={`${t.name} 글꼴로 글 쓰기`} title="누르면 이 글꼴로 글을 써요" className="flex w-full items-baseline justify-between gap-2 rounded-lg px-3 py-2 text-left ring-1 ring-neutral-200 hover:bg-neutral-50 hover:ring-neutral-400">
                  <span className="truncate text-lg leading-tight" style={{ fontFamily: fontOf(t.id).family }}>
                    가나다 Abc
                  </span>
                  <span className="max-w-32 shrink-0 truncate text-xs text-neutral-500">{t.name}</span>
                </button>
                <Minus label={`${t.name} 빼기`} onClick={() => drop(t)} />
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="text-xs leading-relaxed text-neutral-500">
        {all.length ? "" : "로고 · 아이콘(PNG · SVG · JPG)은 스티커로, 글꼴 파일(TTF · OTF · WOFF2)은 글꼴로 들어가요. "}쓸 권리가 있는 파일만 넣어 주세요.
      </p>
    </div>
  );
}
