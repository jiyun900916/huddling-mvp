// 링크 미리보기 (slices S2): 주소를 받아 제목·사이트 이름·대표 이미지 주소를 알려 줘요.
// GET /api/preview?url=https://...  →  { title, description, siteName, image }

import { readLimited, safeFetch } from "@/lib/safe-fetch";

const HTML_LIMIT = 600_000; // 앞부분 600KB 안에 <head>가 있어요 [가정]

function decode(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

function metaContent(html: string, keys: string[]): string {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = /(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    if (!key || !keys.includes(key)) continue;
    const content = /content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i.exec(tag);
    const v = content?.[1] ?? content?.[2];
    if (v) return decode(v);
  }
  return "";
}

export async function GET(request: Request) {
  const target = new URL(request.url).searchParams.get("url") ?? "";
  try {
    const { res, finalUrl } = await safeFetch(target, "text/html,application/xhtml+xml");
    const type = res.headers.get("content-type") ?? "";

    // 주소 자체가 이미지면 그 이미지를 그대로 써요
    if (type.startsWith("image/")) {
      await res.body?.cancel();
      return Response.json({ title: "", description: "", siteName: "", image: finalUrl });
    }
    if (!res.ok || !type.includes("html")) {
      await res.body?.cancel();
      return Response.json({ title: "", description: "", siteName: "", image: "" });
    }

    const bytes = await readLimited(res, HTML_LIMIT, true);
    const html = new TextDecoder("utf-8").decode(bytes ?? new Uint8Array());
    const title =
      metaContent(html, ["og:title", "twitter:title"]) ||
      decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");
    const siteName = metaContent(html, ["og:site_name", "application-name"]);
    const description = metaContent(html, ["og:description", "twitter:description", "description"]);
    const rawImage = metaContent(html, ["og:image", "og:image:url", "og:image:secure_url", "twitter:image", "twitter:image:src", "image"]);
    let image = "";
    if (rawImage) {
      try {
        image = new URL(rawImage, finalUrl).toString();
      } catch {}
    }
    return Response.json({
      title: title.slice(0, 200),
      description: description.slice(0, 300),
      siteName: siteName.slice(0, 60),
      image,
    });
  } catch {
    // 못 읽어도 픽은 그대로 남아요. 화면은 사이트 이름 카드로 보여 줘요.
    return Response.json({ title: "", description: "", siteName: "", image: "" });
  }
}
