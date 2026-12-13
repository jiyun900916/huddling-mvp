// 🧩 스티커를 낱개 도형 · 글로 풀기 (slices S65 · decisions D102)
// 화면에 그려진 그림(SVG)을 읽어서 보드가 이미 아는 칸으로 바꿔요:
// 네모 · 동그라미 → 도형, 그 밖의 모양 → 면이 있는 그림(점을 이은 것), 글씨 → 글상자
import type { BoardItem, InkItem, StickerItem, TextItem } from "./types";

const STEP = 2.5; // 굽은 선을 몇 칸마다 점으로 [가정]
const BALL = 0.4; // 볼펜은 두께의 0.4배로 보여요 (Stickers.tsx strokeOf)
const r1 = (n: number) => Math.round(n * 10) / 10;

type Pt = [number, number];

/** 거의 한 줄 위에 있는 점은 빼요 (모서리만 남게) */
function slim(p: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const q of p) {
    const n = out.length;
    if (n && Math.hypot(q[0] - out[n - 1][0], q[1] - out[n - 1][1]) < 0.2) continue;
    if (n > 1) {
      const [a, b] = [out[n - 2], out[n - 1]];
      const far = Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / (Math.hypot(q[0] - a[0], q[1] - a[1]) || 1);
      if (far < 0.06) out.pop();
    }
    out.push(q);
  }
  return out;
}

/** 여러 조각으로 된 길을 조각마다 (M으로 시작하는 곳에서 나눠요. 작은 m은 앞 자리에 이어져서 안 나눠요) */
function piecesOf(el: SVGGeometryElement): { el: SVGGeometryElement; closed: boolean }[] {
  if (el.tagName !== "path") return [{ el, closed: true }];
  const d = el.getAttribute("d") ?? "";
  // "…z" 바로 뒤의 M도, 안 닫힌 조각 뒤의 M도
  const parts = d.match(/M[^M]*/g) ?? [];
  return parts.map((part) => {
    const one = document.createElementNS("http://www.w3.org/2000/svg", "path");
    one.setAttribute("d", part);
    return { el: one, closed: /z\s*$/i.test(part) };
  });
}

const visible = (paint: string) => paint !== "none" && paint !== "transparent" && !/^rgba\(.*, 0\)$/.test(paint);
const hexOf = (paint: string) => {
  const m = paint.match(/[\d.]+/g);
  const two = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  return m && paint.startsWith("rgb") ? `#${m.slice(0, 3).map((n) => two(Number(n))).join("")}${m[3] && Number(m[3]) < 1 ? two(Number(m[3]) * 255) : ""}` : paint;
};

/**
 * svg = 보드에 그려진 그 스티커의 그림. 돌린 각도 · 뒤집기 · 투명도 · 크기를 그대로 지켜요.
 * z는 차례대로 1, 2, 3 … (보드에 넣을 때 자리를 다시 매겨요)
 */
export function unpackSticker(svg: SVGSVGElement, it: StickerItem): BoardItem[] {
  const vb = svg.viewBox.baseVal;
  const k = it.w / vb.width;
  const group = crypto.randomUUID();
  const toRoot = svg.getCTM()?.inverse() ?? null;
  const turn = (it.rotate * Math.PI) / 180;
  const [cx, cy] = [it.x + it.w / 2, it.y + it.h / 2];
  const out: BoardItem[] = [];

  /** 그림 속 네모 칸 → 보드 칸 (뒤집고, 스티커 가운데를 축으로 돌려요) */
  const seat = (x: number, y: number, w: number, h: number) => {
    let [mx, my] = [(x + w / 2) * k - it.w / 2, (y + h / 2) * k - it.h / 2];
    if (it.flipX) mx = -mx;
    if (it.flipY) my = -my;
    return {
      id: crypto.randomUUID() as string,
      x: r1(cx + mx * Math.cos(turn) - my * Math.sin(turn) - (w * k) / 2),
      y: r1(cy + mx * Math.sin(turn) + my * Math.cos(turn) - (h * k) / 2),
      w: r1(w * k),
      h: r1(h * k),
      rotate: it.rotate,
      z: out.length + 1,
      group,
    };
  };

  for (const el of svg.querySelectorAll<SVGGraphicsElement>("rect, circle, ellipse, path, text")) {
    if (el.closest("defs, filter") || el.matches("rect[data-word], [data-word] > rect")) continue; // 글 칸 표시는 그림이 아니에요
    const st = getComputedStyle(el);
    const own = el.getCTM();
    const m = own && toRoot ? toRoot.multiply(own) : new DOMMatrix();
    const opacity = (a: string) => {
      const n = Math.round(100 * Number(st.opacity) * Number(a) * ((it.opacity ?? 100) / 100));
      return n < 100 ? { opacity: n } : {};
    };

    if (el instanceof SVGTextElement) {
      // 표 칸의 여러 줄은 글상자 하나로
      const box = el.parentElement?.closest("[data-word]");
      const kin = box ? [...box.querySelectorAll("text")] : [el];
      if (kin[0] !== el) continue;
      const text = kin.map((t) => t.textContent?.trim() ?? "").join("\n").trim();
      if (!text) continue;
      const all = kin.map((t) => t.getBBox());
      const left = Math.min(...all.map((r) => r.x));
      const top = Math.min(...all.map((r) => r.y));
      const b = { x: left, y: top, width: Math.max(...all.map((r) => r.x + r.width)) - left, height: Math.max(...all.map((r) => r.y + r.height)) - top };
      const mid = new DOMPoint(b.x + b.width / 2, b.y + b.height / 2).matrixTransform(m);
      const size = Math.max(8, r1(parseFloat(st.fontSize) * m.a * k));
      const start = st.textAnchor === "start";
      const end = st.textAnchor === "end";
      const pad = 8 / k;
      const w = b.width + pad + (size * 0.6) / k; // 글이 다음 줄로 넘어가지 않게 조금 넉넉히
      const h = (size * 1.35 * kin.length) / k + pad;
      const at = seat(start ? mid.x - b.width / 2 - 4 / k : end ? mid.x + b.width / 2 + 4 / k - w : mid.x - w / 2, mid.y - h / 2, w, h);
      out.push({ ...at, type: "text", text, bg: null, font: "pretendard", weight: Number(st.fontWeight) || 700, size, color: hexOf(st.fill), align: start ? "left" : end ? "right" : "center", ...opacity(st.fillOpacity) } satisfies TextItem);
      continue;
    }
    if (!(el instanceof SVGGeometryElement)) continue;
    const fill = visible(st.fill) ? hexOf(st.fill) : undefined;
    const sw = parseFloat(st.strokeWidth) * Math.abs(m.a || 1) * k;
    const line = visible(st.stroke) && sw > 0 ? hexOf(st.stroke) : undefined;
    if (!fill && !line) continue; // 누르는 자리만 있는 투명한 칸
    const dash = line && st.strokeDasharray !== "none" ? { dash: "dash" as const } : {};
    const see = opacity(fill ? st.fillOpacity : st.strokeOpacity);

    // 기울지 않은 네모 · 동그라미 → ◇ 도형 (모양 바꾸기 · 모서리 둥글기까지 돼요)
    if (el.tagName !== "path" && Math.abs(m.b) < 0.001) {
      const b = el.getBBox();
      const p = new DOMPoint(b.x, b.y).matrixTransform(m);
      const edge = sw / k / 2; // 도형은 선까지 칸 안에 들어와요
      const o = line ? edge : 0;
      const at = seat(p.x - o, p.y - o, b.width * m.a + o * 2, b.height * m.d + o * 2);
      const rect = el.tagName === "rect";
      out.push({
        ...at,
        type: "shape",
        kind: rect ? "rect" : "ellipse",
        color: line ?? fill!,
        size: line ? r1(sw) : 0.5,
        ...dash,
        ...(fill ? { fillColor: fill } : {}),
        ...(line ? {} : { noLine: true }),
        ...(rect ? { radius: r1((el as SVGRectElement).rx.baseVal.value * m.a * k) } : {}),
        ...see,
      });
      continue;
    }

    // 그 밖의 모양 → 점을 이은 그림
    piecesOf(el).forEach(({ el: one, closed }, i) => {
      const len = one.getTotalLength();
      if (!len) return;
      const n = Math.max(2, Math.ceil(len / STEP));
      const all = slim(
        Array.from({ length: n + 1 }, (_, j): Pt => {
          const p = one.getPointAtLength((len * j) / n).matrixTransform(m);
          return [p.x, p.y];
        }),
      );
      const xs = all.map((p) => p[0]);
      const ys = all.map((p) => p[1]);
      const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
      const w = Math.max(...xs) - x0;
      const h = Math.max(...ys) - y0;
      // 똑바른 선은 높이가 0이라 잡을 수 있게 조금 키워요
      const [gx, gy] = [w * k < 12 ? (12 / k - w) / 2 : 0, h * k < 12 ? (12 / k - h) / 2 : 0];
      const at = seat(x0 - gx, y0 - gy, w + gx * 2, h + gy * 2);
      const flip = (v: number, size: number, on?: boolean) => r1(on ? size - v : v);
      out.push({
        ...at,
        type: "ink",
        brush: "ballpoint",
        color: line ?? fill!,
        size: line ? r1(sw / BALL) : 5,
        ...dash,
        poly: true,
        free: true,
        ...(fill || closed ? { closed: true } : {}),
        // 구멍(문걸이)은 보드에 뚫을 수 없어서 흰 면으로
        ...(fill ? { fillColor: i > 0 && st.fillRule === "evenodd" ? "#FFFFFF" : fill } : {}),
        ...(line ? {} : { noLine: true }),
        pts: all.flatMap(([x, y]) => [flip((x - x0 + gx) * k, at.w, it.flipX), flip((y - y0 + gy) * k, at.h, it.flipY)]),
        vw: at.w,
        vh: at.h,
        ...see,
      } satisfies InkItem);
    });
  }
  return out;
}

/** 풀린 그림을 늘리고 줄이기: 점을 옮겨서 선 굵기는 그대로 두고 모양만 바꿔요 */
export function stretchInk(from: InkItem, w: number, h: number): Partial<InkItem> {
  const [fx, fy] = [w / from.vw, h / from.vh];
  return { w, h, vw: w, vh: h, pts: from.pts.map((v, i) => r1(v * (i % 2 ? fy : fx))) };
}
