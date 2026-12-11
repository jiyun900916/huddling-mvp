// 서버에서만 써요 (app/api/preview). 남의 사이트를 대신 읽어 올 때 안전하게 가져와요 (slices S2).
// - http/https만, 내부망·내 컴퓨터 주소(localhost, 10.x, 192.168.x …)는 막아요.
// - 오래 걸리면(6초) 끊고, 너무 큰 응답은 앞부분만 읽어요.

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const TIMEOUT_MS = 6000;
const MAX_REDIRECTS = 3;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 repick-preview";

function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || a >= 224
    );
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return isPrivateIp(v.slice(7));
  return v === "::" || v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
}

async function assertPublic(url: URL) {
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("bad-protocol");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) throw new Error("private");
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (addrs.length === 0 || addrs.some((a) => isPrivateIp(a.address))) throw new Error("private");
}

/** 공개 사이트만, 넘겨주기(redirect)도 한 번씩 다시 검사하며 가져와요. */
export async function safeFetch(raw: string, accept: string): Promise<{ res: Response; finalUrl: string }> {
  let url = new URL(raw);
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    await assertPublic(url);
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "user-agent": UA, accept, "accept-language": "ko,en;q=0.8" },
    });
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      url = new URL(loc, url);
      continue;
    }
    return { res, finalUrl: url.toString() };
  }
  throw new Error("too-many-redirects");
}

/** 응답을 최대 limit 바이트까지만 읽어요. 넘으면 null(이미지) 또는 앞부분(글)만. */
export async function readLimited(res: Response, limit: number, cutOk: boolean): Promise<Uint8Array | null> {
  if (!res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    chunks.push(value);
    if (size > limit) {
      await reader.cancel();
      if (!cutOk) return null;
      break;
    }
  }
  const out = new Uint8Array(Math.min(size, limit));
  let off = 0;
  for (const c of chunks) {
    const part = c.subarray(0, Math.min(c.byteLength, out.byteLength - off));
    out.set(part, off);
    off += part.byteLength;
    if (off >= out.byteLength) break;
  }
  return out;
}
