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

/**
 * 🔗 글 속에서 링크를 찾아요 (D240). 공유하면 "[네이버 블로그] 제목 https://…"처럼 글이 붙어 와요
 * - note: 링크 말고 남은 글 (메모 칸에 미리 넣어요)
 * - bare: https:// 없이 적은 주소도 링크로 (naver.com/abc · www.…). [링크 붙여넣기] 칸처럼 링크를 넣는 곳에서만 켜요
 */
export function findUrl(text: string, bare = false): { url: string; note: string } | null {
  const t = text.trim();
  if (!t) return null;
  const m = t.match(/https?:\/\/[^\s<>"'“”‘’]+/i);
  if (m) {
    const raw = m[0].replace(/[)\]}>.,;:!?。、」』]+$/, ""); // 문장 끝 문장부호는 빼요
    const url = toPickableUrl(raw);
    if (!url) return null;
    const note = (t.slice(0, m.index) + " " + t.slice((m.index ?? 0) + m[0].length))
      .replace(/\s+/g, " ")
      .replace(/^[\s\-–—:|·)\]}>」』）.,]+|[\s\-–—:|·(\[{<「『（]+$/g, "") // 링크를 감쌌던 괄호 · 이음표는 빼요
      .trim();
    return { url, note };
  }
  if (bare && !/\s/.test(t) && /^(www\.)?[a-z0-9가-힣-]+(\.[a-z0-9가-힣-]+)*\.[a-z가-힣]{2,}(:\d+)?([/?#]\S*)?$/i.test(t)) {
    const url = toPickableUrl("https://" + t);
    return url ? { url, note: "" } : null;
  }
  return null;
}

/** 🔗 웹에서 사진을 끌어왔을 때 브라우저가 같이 주는 주소 (D405). 안 주는 사이트도 있어요 · 내 컴퓨터 파일이면 없어요 */
export function draggedFrom(data: DataTransfer): string | undefined {
  const first = data.getData("text/uri-list").split(/\r?\n/).find((l) => l && !l.startsWith("#"));
  return toPickableUrl(first ?? "") ?? undefined;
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
