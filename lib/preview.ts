// 링크 미리보기 붙이기 (slices S2) — 브라우저에서 돌아요.
// 1) /api/preview로 제목·대표 이미지 주소를 받고
// 2) /api/preview/image로 이미지를 받아 긴 쪽 400px 썸네일로 줄여서 (D11)
// 3) lib/store.ts 창구로 픽에 붙여요 (D21). 실패해도 픽은 그대로예요.

import { setPickPreview } from "./store";
import type { Pick } from "./types";

const THUMB_MAX = 400; // D11

async function makeThumb(src: string): Promise<Blob | null> {
  const res = await fetch(`/api/preview/image?src=${encodeURIComponent(src)}`);
  if (!res.ok) return null;
  const bitmap = await createImageBitmap(await res.blob());
  const scale = Math.min(1, THUMB_MAX / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#fff"; // 투명 PNG도 흰 바탕으로 (JPEG엔 투명이 없어요)
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.82));
}

const running = new Set<string>();

export async function fillPreview(pick: Pick): Promise<void> {
  if (pick.kind !== "link" || running.has(pick.id)) return;
  running.add(pick.id);
  try {
    let title = "";
    let description = "";
    let siteName = "";
    let thumb: Blob | null = null;
    try {
      const res = await fetch(`/api/preview?url=${encodeURIComponent(pick.url)}`);
      const data = (await res.json()) as { title?: string; description?: string; siteName?: string; image?: string };
      title = data.title ?? "";
      description = data.description ?? "";
      siteName = data.siteName ?? "";
      if (data.image) thumb = await makeThumb(data.image).catch(() => null);
    } catch {
      // 인터넷이 끊겼거나 사이트가 막았어요. 빈 값으로 표시만 해 둬요.
    }
    await setPickPreview(pick.id, { title, description, siteName, thumb });
  } finally {
    running.delete(pick.id);
  }
}

/** 아직 미리보기를 안 해 본 픽만 골라 차례로 채워요 (S1 때 저장한 픽 포함). */
export function fillMissingPreviews(picks: Pick[]): void {
  for (const p of picks) {
    // 설명(description)은 S4에서 더했어요. 그 전에 저장한 링크 픽도 한 번만 다시 채워요
    if (!p.previewAt || (p.kind === "link" && p.description === undefined)) void fillPreview(p);
  }
}
