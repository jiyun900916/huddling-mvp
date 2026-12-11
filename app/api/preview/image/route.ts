// 대표 이미지 전달 (slices S2): 남의 사이트 이미지를 브라우저가 직접 못 받을 때(CORS) 대신 받아 넘겨줘요.
// 받은 이미지는 브라우저에서 긴 쪽 400px 썸네일로 줄여 내 저장소에 복사해 둬요 (D11).
// GET /api/preview/image?src=https://...

import { readLimited, safeFetch } from "@/lib/safe-fetch";

const IMAGE_LIMIT = 8_000_000; // 8MB

export async function GET(request: Request) {
  const src = new URL(request.url).searchParams.get("src") ?? "";
  try {
    const { res } = await safeFetch(src, "image/avif,image/webp,image/png,image/jpeg,image/*");
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/") || type.includes("svg")) {
      await res.body?.cancel();
      return new Response(null, { status: 404 });
    }
    const bytes = await readLimited(res, IMAGE_LIMIT, false);
    if (!bytes) return new Response(null, { status: 413 });
    return new Response(new Blob([bytes as Uint8Array<ArrayBuffer>]), {
      headers: { "content-type": type, "cache-control": "private, max-age=86400", "x-content-type-options": "nosniff" },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}
