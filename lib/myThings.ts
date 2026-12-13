// ＋ 내 것: 내 스티커 · 내 글꼴 (slices S25d · decisions D28 · D100)
// 저장은 lib/store.ts, 여기서는 꺼내 온 것을 화면이 바로 쓰게 들고 있어요. 보드에서는 "my:아이디"로 가리켜요
// 빼도 파일은 남겨 둬요 → 이미 보드에 붙인 것은 그대로 보여요

import { useSyncExternalStore } from "react";
import { addAsset, listAssets, liveBlob, setAssetGone } from "./store";
import type { Asset } from "./types";

export type MyId = `my:${string}`;
export interface MyThing {
  id: MyId;
  kind: Asset["kind"];
  name: string;
  url: string;
  w: number; // 스티커 처음 크기 (보드 칸)
  h: number;
  gone: boolean; // 목록에서 뺐어요
}

const STICKER_SIDE = 160; // 보드에 처음 붙는 크기 (긴 쪽)
const PICTURE_SIDE = 800; // 저장하는 그림 크기 (긴 쪽) [가정]
const PICTURE_MAX = 20 * 1024 * 1024; // [가정]
const FONT_MAX = 20 * 1024 * 1024; // [가정] 한글 글꼴은 보통 2 ~ 15MB
export const MY_FILES = "image/*,.ttf,.otf,.woff,.woff2";

/** 사용자에게 그대로 보여 줄 말이 담긴 오류 */
export class MyThingError extends Error {}

const EMPTY: MyThing[] = [];
let things: MyThing[] = EMPTY;
let first: Promise<void> | null = null;
const subs = new Set<() => void>();
const show = (next: MyThing[]) => {
  things = next;
  subs.forEach((f) => f());
};
const toThing = (a: Asset): MyThing => {
  const long = Math.max(a.w ?? 1, a.h ?? 1);
  return {
    id: `my:${a.id}`,
    kind: a.kind,
    name: a.name,
    url: URL.createObjectURL(a.blob),
    w: Math.round(((a.w ?? 1) / long) * STICKER_SIDE),
    h: Math.round(((a.h ?? 1) / long) * STICKER_SIDE),
    gone: !!a.deletedAt,
  };
};

/** 저장해 둔 내 것을 한 번만 꺼내 와요 */
export function loadMyThings(): Promise<void> {
  first ??= listAssets()
    .then((all) => Promise.all(all.map(async (a) => ({ ...a, blob: await liveBlob(a.blob) }))))
    .then((all) => show(all.map(toThing)))
    .catch(() => {
      first = null;
    });
  return first;
}
const subscribe = (f: () => void) => {
  subs.add(f);
  void loadMyThings();
  return () => {
    subs.delete(f);
  };
};
export const useMyThings = () => useSyncExternalStore(subscribe, () => things, () => EMPTY);
export const isMine = (id: string): id is MyId => id.startsWith("my:");
export const myThing = (id: string) => things.find((t) => t.id === id);

/** 그림을 투명한 바탕 그대로 알맞은 크기로 (SVG도 그림으로 바꿔요) */
async function picture(file: Blob): Promise<{ blob: Blob; w: number; h: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const [nw, nh] = [img.naturalWidth || PICTURE_SIDE, img.naturalHeight || PICTURE_SIDE]; // 크기를 안 적은 SVG
    const svg = file.type.includes("svg");
    const k = svg ? PICTURE_SIDE / Math.max(nw, nh) : Math.min(1, PICTURE_SIDE / Math.max(nw, nh));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(nw * k));
    c.height = Math.max(1, Math.round(nh * k));
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.92)); // 못 만드는 브라우저는 저절로 PNG
    if (!blob) throw new Error("빈 그림");
    return { blob, w: c.width, h: c.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const FONT_EXT = /\.(ttf|otf|woff2?)$/i;

/** 파일 하나 넣기: 글꼴 파일이면 내 글꼴, 그림이면 내 스티커 */
export async function addMyThing(given: Blob, rawName: string): Promise<MyThing> {
  const file = await liveBlob(given);
  const name = rawName.replace(/\.[a-z0-9]+$/i, "").trim().slice(0, 40) || "내 스티커";
  let made: Pick<Asset, "kind" | "blob" | "w" | "h">;
  if (FONT_EXT.test(rawName) || file.type.startsWith("font/")) {
    if (file.size > FONT_MAX) throw new MyThingError("글꼴 파일이 너무 커요 (20MB까지)");
    try {
      await new FontFace("repick-check", await file.arrayBuffer()).load();
    } catch {
      throw new MyThingError("이 글꼴 파일은 읽지 못했어요");
    }
    made = { kind: "font", blob: file };
  } else if (file.type.startsWith("image/")) {
    if (file.size > PICTURE_MAX) throw new MyThingError("그림이 너무 커요 (20MB까지)");
    try {
      made = { kind: "sticker", ...(await picture(file)) };
    } catch {
      throw new MyThingError("이 그림은 읽지 못했어요");
    }
  } else throw new MyThingError("그림(PNG · SVG · JPG)이나 글꼴(TTF · OTF · WOFF2)만 넣을 수 있어요");
  await loadMyThings();
  const thing = toThing(await addAsset({ ...made, name }));
  show([...things, thing]);
  return thing;
}

/** 목록에서 빼기(true) · 되돌리기(false) */
export async function hideMyThing(id: MyId, gone: boolean) {
  await setAssetGone(id.slice(3), gone);
  show(things.map((t) => (t.id === id ? { ...t, gone } : t)));
}
