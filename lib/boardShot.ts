// 🖼️ 보드를 이미지(PNG)로 (slices S32 · decisions D95)
// 보드 화면을 그대로 베껴 → 그림 · 글꼴 · 모양(CSS)을 안에 다 넣은 SVG로 만들고 → 캔버스에 그려요.
// SVG 안에서는 바깥 파일을 못 불러와서, 쓴 글꼴 조각까지 모두 글자(data URL)로 넣어야 해요.
import { bitmapOf } from "./image";

export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}

const SIDE_MAX = 8000; // 한 변 (픽셀) [가정]
const PIXELS_MAX = 16_000_000; // 아이폰 캔버스 한도 근처 [가정]

const readUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });

// ---------- 글꼴 ----------

const fileCache = new Map<string, Promise<string>>();
const asDataUrl = (url: string) => {
  let got = fileCache.get(url);
  if (!got) {
    got = fetch(url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then(readUrl);
    got.catch(() => fileCache.delete(url));
    fileCache.set(url, got);
  }
  return got;
};

const cssCache = new Map<string, Promise<string>>();
const cssOf = (url: string) => {
  let got = cssCache.get(url);
  if (!got) {
    got = fetch(url).then((r) => (r.ok ? r.text() : ""));
    got.catch(() => cssCache.delete(url));
    cssCache.set(url, got);
  }
  return got;
};

const bare = (s: string) => s.trim().replace(/^["']|["']$/g, "").toLowerCase();

/** unicode-range 안에 쓴 글자가 있나요? */
function covers(range: string, codes: number[]): boolean {
  if (!range) return true;
  return range.split(",").some((part) => {
    const m = /U\+([0-9A-F?]+)(?:-([0-9A-F]+))?/i.exec(part);
    if (!m) return true;
    const from = parseInt(m[1].replace(/\?/g, "0"), 16);
    const to = parseInt(m[2] ?? m[1].replace(/\?/g, "F"), 16);
    return codes.some((c) => c >= from && c <= to);
  });
}

/** 보드 글에 쓴 글꼴 조각만 골라 안에 넣은 @font-face들 */
async function fontCss(root: HTMLElement): Promise<string> {
  const used = new Map<string, { codes: Set<number>; weights: Set<number> }>();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement;
    const text = walker.currentNode.textContent ?? "";
    if (!el || !text.trim()) continue;
    const st = getComputedStyle(el);
    for (const f of st.fontFamily.split(",").map(bare)) {
      const u = used.get(f) ?? { codes: new Set<number>(), weights: new Set<number>() };
      for (const ch of text) u.codes.add(ch.codePointAt(0)!);
      u.weights.add(Number(st.fontWeight) || 400);
      used.set(f, u);
    }
  }

  // 앱 안의 글꼴 규칙 + 공개 서버 글꼴 CSS (다른 사이트 것은 규칙을 못 읽어서 글로 다시 받아요)
  const faces: { rule: CSSFontFaceRule; base: string }[] = [];
  const pull = (rules: CSSRuleList, base: string) => {
    for (const r of rules) if (r instanceof CSSFontFaceRule) faces.push({ rule: r, base });
  };
  for (const sheet of document.styleSheets) {
    try {
      pull(sheet.cssRules, sheet.href ?? document.baseURI);
    } catch {
      if (!sheet.href) continue;
      try {
        const copy = new CSSStyleSheet();
        copy.replaceSync(await cssOf(sheet.href));
        pull(copy.cssRules, sheet.href);
      } catch {
        // 못 받은 글꼴은 기본 글꼴로 나와요
      }
    }
  }

  const out: Promise<string>[] = [];
  for (const { rule, base } of faces) {
    const s = rule.style;
    const u = used.get(bare(s.getPropertyValue("font-family")));
    if (!u) continue;
    const [lo, hi = lo] = (s.getPropertyValue("font-weight") || "400").replace("normal", "400").replace("bold", "700").split(/\s+/).map(Number);
    if (![...u.weights].some((w) => w >= lo && w <= hi)) continue;
    if (!covers(s.getPropertyValue("unicode-range"), [...u.codes])) continue;
    const src = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(s.getPropertyValue("src"))?.[1];
    if (!src) continue;
    out.push(
      asDataUrl(new URL(src, base).href)
        .then((data) => {
          const range = s.getPropertyValue("unicode-range");
          return `@font-face{font-family:${s.getPropertyValue("font-family")};font-weight:${s.getPropertyValue("font-weight") || "400"};font-style:${s.getPropertyValue("font-style") || "normal"};src:url(${data})${range ? `;unicode-range:${range}` : ""}}`;
        })
        .catch(() => ""),
    );
  }
  return (await Promise.all(out)).join("");
}

/** 앱의 모양 규칙 (글꼴 규칙은 빼고) */
function appCss(): string {
  let css = "";
  for (const sheet of document.styleSheets) {
    try {
      for (const r of sheet.cssRules) if (!(r instanceof CSSFontFaceRule)) css += r.cssText + "\n";
    } catch {
      // 다른 사이트 글꼴 CSS → fontCss에서 따로
    }
  }
  return css;
}

// ---------- 그림 ----------

/** 화면에 놓인 크기에 맞춰 그림을 안에 넣어요. sharp가 있으면 작은 그림 대신 원본으로 */
async function inlineImage(from: HTMLImageElement, to: HTMLImageElement, ratio: number, sharp?: Blob) {
  to.removeAttribute("srcset");
  to.removeAttribute("loading");
  to.setAttribute("decoding", "sync");
  try {
    if (!from.complete) await from.decode();
    let src: ImageBitmap | HTMLImageElement = from;
    let [nw, nh] = [from.naturalWidth, from.naturalHeight];
    if (sharp) {
      try {
        src = await bitmapOf(sharp);
        [nw, nh] = [src.width, src.height];
      } catch {
        // 원본을 못 읽으면 화면의 그림으로
      }
    }
    if (!nw || !nh) return;
    const k = Math.min(1, ratio * Math.max(from.clientWidth / nw, from.clientHeight / nh));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(nw * k));
    c.height = Math.max(1, Math.round(nh * k));
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src, 0, 0, c.width, c.height);
    if (src instanceof ImageBitmap) src.close();
    to.src = c.toDataURL("image/webp", 0.92); // webp를 못 만드는 브라우저는 저절로 PNG
  } catch {
    to.removeAttribute("src"); // 못 읽은 그림은 빈 칸
  }
}

async function toDataUrl(href: string): Promise<string> {
  const b = await (await fetch(href)).blob();
  return await new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = no;
    r.readAsDataURL(b);
  });
}

// ---------- 찍기 ----------

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * 안에 넣은 글꼴은 그림이 열린 뒤 한 박자 늦게 떠요 (그 전에 찍으면 글자가 비어요).
 * 작게 그려 보며 모습이 더 안 바뀔 때까지 기다려요. 길어도 5초 [가정]
 */
async function settled(img: HTMLImageElement, w: number, h: number) {
  const c = document.createElement("canvas");
  const k = Math.min(1, 900 / Math.max(w, h));
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  let last = "";
  let same = 0;
  for (let i = 0; i < 25 && same < 3; i++) {
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const now = c.toDataURL("image/png");
    same = now === last ? same + 1 : 0;
    last = now;
    await wait(200);
  }
}

/**
 * 보드를 찍어요.
 * area = 보드 판 왼쪽 위에서 잰 화면 픽셀 · dense = 화면 픽셀 하나를 몇 픽셀로 · sharp = 칸 id → 원본 그림
 */
export async function shootBoard(board: HTMLElement, area: Area, opts: { dense: number; paper: string; mark: boolean; sharp: Map<string, Blob>; back?: { image: string; gap: number } }): Promise<Blob> {
  const dense = Math.min(opts.dense, SIDE_MAX / area.w, SIDE_MAX / area.h, Math.sqrt(PIXELS_MAX / (area.w * area.h)));
  const W = Math.max(1, Math.round(area.w * dense));
  const H = Math.max(1, Math.round(area.h * dense));

  // 칸과 연결선만 베껴요 (의견 핀 · 그리기 판 · 손잡이는 빼고)
  const keep = [...board.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el.matches("[data-board-item], [data-board-links]"));
  const copy = board.cloneNode(false) as HTMLElement;
  copy.style.transform = "none";
  copy.style.boxShadow = "none";
  const work: Promise<void>[] = [];
  for (const el of keep) {
    const twin = el.cloneNode(true) as HTMLElement;
    twin.querySelectorAll("[data-no-shot]").forEach((x) => x.remove());
    const was = el.querySelectorAll("img");
    const now = twin.querySelectorAll("img");
    const sharp = opts.sharp.get(el.dataset.boardItem ?? "");
    was.forEach((img, i) => now[i] && work.push(inlineImage(img, now[i], dense, sharp)));
    // 🖼 도형 이미지 채우기 (SVG <image>): blob 주소는 그림 파일 밖에서 못 읽어서 안에 넣어요
    twin.querySelectorAll("image").forEach((im) => {
      const href = im.getAttribute("href");
      if (href?.startsWith("blob:")) work.push(toDataUrl(href).then((d) => void im.setAttribute("href", d), () => im.removeAttribute("href")));
    });
    copy.append(twin);
  }
  const [fonts] = await Promise.all([fontCss(board), ...work]);

  const body = getComputedStyle(document.body);
  const wrap = document.createElement("div");
  wrap.style.cssText = `position:relative;width:${board.offsetWidth}px;height:${board.offsetHeight}px;font-family:${body.fontFamily};font-size:${body.fontSize};line-height:${body.lineHeight};color:${body.color};-webkit-font-smoothing:antialiased`;
  // next/font 글꼴 이름표가 <html> class에 있어요
  wrap.className = document.documentElement.className.replace(/\bh-full\b/, "");
  const safari = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg\/|Android/.test(navigator.userAgent); // 그림자가 옆으로 밀려 나와서 빼요
  const style = document.createElement("style");
  style.textContent = `${fonts}${appCss()}*{animation:none!important;transition:none!important}${safari ? "[data-board-item] *{box-shadow:none!important}" : ""}`;
  if (opts.back) {
    // 바탕 점: 찍는 자리만큼만 깔아요 (대지에는 끝이 없어요, D143)
    const dots = document.createElement("div");
    const { image, gap } = opts.back;
    dots.style.cssText = `position:absolute;left:${area.x}px;top:${area.y}px;width:${area.w}px;height:${area.h}px;background-image:${image};background-size:${gap}px ${gap}px;background-position:${-area.x}px ${-area.y}px`;
    wrap.append(dots);
  }
  wrap.prepend(style);
  wrap.append(copy);

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", String(W));
  svg.setAttribute("height", String(H));
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  // 사파리는 SVG의 확대를 안쪽 글 · 그림에 안 먹여서, 확대와 자리 옮기기를 CSS로 해요 (D112)
  wrap.style.transformOrigin = "0 0";
  wrap.style.transform = `scale(${dense}) translate(${-area.x}px, ${-area.y}px)`;
  const fo = document.createElementNS("http://www.w3.org/2000/svg", "foreignObject");
  fo.setAttribute("x", "0");
  fo.setAttribute("y", "0");
  fo.setAttribute("width", String(W));
  fo.setAttribute("height", String(H));
  fo.setAttribute("style", "overflow:visible");
  fo.append(wrap);
  svg.append(fo);

  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  await img.decode();
  await settled(img, W, H);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = opts.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(img, 0, 0, W, H);
  if (opts.mark) {
    const s = Math.max(14, Math.round(Math.min(W, H) * 0.018));
    ctx.font = `600 ${s}px "Pretendard Variable", system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    const tw = ctx.measureText("repick").width;
    const [pw, ph] = [tw + s * 1.2, s * 1.8];
    const [px, py] = [W - pw - s, H - ph - s];
    ctx.fillStyle = "rgba(255,255,255,.85)";
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, ph / 2);
    ctx.fill();
    ctx.fillStyle = "#404040";
    ctx.fillText("repick", px + s * 0.6, py + ph / 2 + s * 0.05);
  }
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/png"));
}
