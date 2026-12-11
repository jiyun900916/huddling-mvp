// 주소 다루기 (decisions D3)

/** 붙여 넣은 글자가 픽할 수 있는 주소인지 봐요. http/https로 시작하는 것만 [가정 D26]. */
export function toPickableUrl(text: string): string | null {
  const t = text.trim();
  if (!/^https?:\/\//i.test(t) || /\s/.test(t)) return null;
  try {
    const u = new URL(t);
    if (!u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

const DROP_PARAMS = new Set(["fbclid", "gclid"]);

/**
 * 같은 링크인지 비교하려고 주소를 맞춰요 (D3).
 * 무시: http/https · www. · 끝의 / · utm_ 꼬리표 · # 뒤 · fbclid/gclid
 */
export function urlKey(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    const params = new URLSearchParams();
    u.searchParams.forEach((value, key) => {
      const k = key.toLowerCase();
      if (k.startsWith("utm_") || DROP_PARAMS.has(k)) return;
      params.append(key, value);
    });
    const path = u.pathname.replace(/\/+$/, "");
    const query = params.toString();
    return host + path + (query ? `?${query}` : "");
  } catch {
    return url.trim();
  }
}

/** 사이트 이름 (예: www.dribbble.com → dribbble.com) */
export function siteNameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
