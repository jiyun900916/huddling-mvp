// 🎨 분위기 바꾸기 (2026-12-27 대문 시안): 사진에서 브랜드 색이 칠해진 곳만 다른 색으로 다시 칠해요
// - 사진 전체를 물들이지 않아요: 나무 · 벽 · 햇빛 · 그림자는 그대로, 칠한 면의 밝고 어두움도 그대로
// - 원본은 건드리지 않아요: 받은 픽셀을 새로 만들어 돌려줘요. 보드에는 '어떤 색 → 어떤 색'만 저장해요 (PickItem.mood)
type Lab = [number, number, number];
/** 🖌 손으로 고친 범위. 자리와 굵기는 모두 사진 너비를 1로 재요 (작은 그림은 긴 사진의 위쪽만 있기도 해서) */
export interface Touch {
  p: number[]; // x, y, x, y …
  how?: "lasso" | "wand"; // 올가미 · 마술봉 (없으면 붓)
  r: number; // 붓: 반지름 · 마술봉: 비슷한 정도 (색 차이)
  cut?: true; // 빼기 (없으면 더하기)
}
/** 누른 물건을 얼마나 넓게 볼지: -1 좁게 · 없으면 보통 · 1 넓게 */
export type Wide = -1 | 0 | 1;
export interface Mood {
  /** 바꿀 색 (사진의 주인공 색) → 칠할 색 */
  from: string;
  to: string;
  /** 바꿀 색을 사진에서 스포이드로 뽑았어요 → 이미 빛을 받은 색이라 그 둘레만 고르게 찾아요 */
  seen?: true;
  /** 🎯 사진에서 누른 자리 [x, y] (너비를 1로): 여기서 이어진 물건만 바꿔요. 없으면 비슷한 색 모두 */
  only?: { at: [number, number]; wide?: Wide };
  /** 포인트 색도 함께 바꿀 때 (주황 벽에 주황 해가 묻히지 않게) */
  point?: { from: string; to: string };
  /** 색으로 찾은 범위에서 더하고 뺀 곳 (차례대로) */
  touch?: Touch[];
  /** 빛의 느낌을 아주 옅게 [밝기, 붉은 기, 노란 기] */
  light?: Lab;
}

const LIN = Float32Array.from({ length: 256 }, (_, v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
const t1 = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
const t2 = (t: number) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787);
const gam = (v: number) => {
  const c = Math.max(0, Math.min(1, v));
  return 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
};
function lab(r: number, g: number, b: number): Lab {
  const [R, G, B] = [LIN[r], LIN[g], LIN[b]];
  const x = t1((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047);
  const y = t1(0.2126 * R + 0.7152 * G + 0.0722 * B);
  const z = t1((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const labOf = (h: string) => lab(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16));
const smooth = (x: number, a: number, b: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hueOf = (a: number, b: number) => (Math.atan2(b, a) * 180) / Math.PI;
/** 두 색상각의 차이 (-180 ~ 180) */
const turn = (h: number, to: number) => ((((h - to + 540) % 360) + 360) % 360) - 180;

/** 가로 → 세로로 번지게: 평균(mean) 또는 가장 큰 값(max). 넓게 번져도 느려지지 않게 앞 칸의 결과를 이어서 써요 */
function spread(src: Float32Array, w: number, h: number, r: number, max = false) {
  let from = src;
  const queue = new Int32Array(Math.max(w, h));
  for (const across of [true, false]) {
    const out = new Float32Array(src.length);
    const [len, lines, step, jump] = across ? [w, h, 1, w] : [h, w, w, 1];
    for (let l = 0; l < lines; l++) {
      const base = l * jump;
      if (max) {
        let head = 0;
        let tail = 0;
        for (let i = 0, next = 0; i < len; i++) {
          for (; next < len && next <= i + r; next++) {
            while (tail > head && from[base + queue[tail - 1] * step] <= from[base + next * step]) tail--;
            queue[tail++] = next;
          }
          while (queue[head] < i - r) head++;
          out[base + i * step] = from[base + queue[head] * step];
        }
        continue;
      }
      let sum = 0;
      for (let k = 0; k < Math.min(len, r); k++) sum += from[base + k * step];
      for (let i = 0; i < len; i++) {
        if (i + r < len) sum += from[base + (i + r) * step];
        if (i - r > 0) sum -= from[base + (i - r - 1) * step];
        out[base + i * step] = sum / (Math.min(len - 1, i + r) - Math.max(0, i - r) + 1);
      }
    }
    from = out;
  }
  return from;
}

/** 사진에서 찾을 수 있는 색인가요? 회색 · 흰색 · 크림처럼 옅은 색은 벽 · 빛과 구분이 안 돼요 */
export function canPaint(hex: string) {
  const [L, a, b] = labOf(hex);
  return Math.hypot(a, b) >= 9 && L < 78;
}
/** 🖌 손으로 고친 범위를 차례대로 반영해요. back = 뺀 정도 (포인트 색도 안 바꾸게), mids = 더한 곳의 보통 밝기 */
function retouch(paint: Float32Array, L: Float32Array, A: Float32Array, B: Float32Array, w: number, h: number, mid: number, list: Touch[]) {
  const n = w * h;
  const back = new Float32Array(n);
  const mids = new Float32Array(n).fill(mid);
  const fresh = new Float32Array(n); // 색으로는 못 찾은 곳을 손으로 더한 자리
  for (const t of list) {
    const added: number[] = [];
    let sum = 0;
    const put = (i: number, v: number) => {
      if (v <= 0) return;
      if (t.cut) {
        paint[i] = Math.min(paint[i], 1 - v);
        back[i] = Math.max(back[i], v);
        return;
      }
      if (paint[i] < 0.5 && !fresh[i]) {
        added.push(i);
        sum += L[i];
      }
      paint[i] = Math.max(paint[i], v);
      back[i] = Math.min(back[i], 1 - v);
    };
    if (t.how === "wand") wand(L, A, B, w, h, t, put);
    else if (t.how === "lasso") lasso(w, h, t.p, put);
    else brush(w, h, t, put);
    for (const i of added) {
      fresh[i] = 1;
      mids[i] = sum / added.length;
    }
  }
  if (!fresh.some(Boolean)) return { back, mids };
  // 이어 칠한 자국마다 밝기가 달라 줄이 생기지 않게 부드럽게 이어요
  const wide = Math.max(2, Math.round(w / 14));
  const total = spread(fresh.map((v, i) => v * mids[i]), w, h, wide);
  const count = spread(fresh, w, h, wide);
  return { back, mids: mids.map((v, i) => (fresh[i] && Math.abs(total[i] / count[i] - v) < 8 ? total[i] / count[i] : v)) }; // 밝기가 아주 다른 두 곳은 섞지 않아요 (경계가 번져요)
}
type Put = (i: number, v: number) => void;
function brush(w: number, h: number, { p, r: size }: Touch, put: Put) {
  const r = Math.max(0.7, size * w);
  const soft = Math.max(1, Math.min(3, r * 0.25)); // 가장자리는 살짝 부드럽게
  for (let k = 0; k < p.length; k += 2) {
    const [bx, by] = [p[k] * w, p[k + 1] * w];
    const [ax, ay] = k ? [p[k - 2] * w, p[k - 1] * w] : [bx, by];
    const [dx, dy] = [bx - ax, by - ay];
    const len = dx * dx + dy * dy;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by) - r)); y <= Math.min(h - 1, Math.max(ay, by) + r); y++)
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - r)); x <= Math.min(w - 1, Math.max(ax, bx) + r); x++) {
        const t = len ? Math.max(0, Math.min(1, ((x + 0.5 - ax) * dx + (y + 0.5 - ay) * dy) / len)) : 0;
        put(y * w + x, Math.min(1, (r - Math.hypot(x + 0.5 - ax - t * dx, y + 0.5 - ay - t * dy)) / soft));
      }
  }
}
/** 그린 테두리 안쪽. 한 줄을 4번 나눠 재서 비스듬한 가장자리도 매끈하게 */
function lasso(w: number, h: number, p: number[], put: Put) {
  const ys = p.filter((_, i) => i % 2);
  const row = new Float32Array(w);
  for (let y = Math.max(0, Math.floor(Math.min(...ys) * w)); y <= Math.min(h - 1, Math.max(...ys) * w); y++) {
    row.fill(0);
    for (let s = 0; s < 4; s++) {
      const at = y + (s + 0.5) / 4;
      const cross: number[] = [];
      for (let k = 0; k < p.length; k += 2) {
        const j = (k + 2) % p.length;
        const [x1, y1, x2, y2] = [p[k] * w, p[k + 1] * w, p[j] * w, p[j + 1] * w];
        if (y1 <= at !== y2 <= at) cross.push(x1 + ((at - y1) / (y2 - y1)) * (x2 - x1));
      }
      cross.sort((a, b) => a - b);
      for (let k = 0; k + 1 < cross.length; k += 2) {
        const [l, r] = [Math.max(0, cross[k]), Math.min(w, cross[k + 1])];
        for (let x = Math.floor(l); x < r; x++) row[x] += (Math.min(r, x + 1) - Math.max(l, x)) / 4;
      }
    }
    for (let x = 0; x < w; x++) put(y * w + x, row[x]);
  }
}
/** 누른 곳과 이어진 비슷한 색. 작은 그림과 큰 그림이 같은 결과가 되게 긴 쪽 320칸으로 줄여 찾고, 가장자리만 원래 크기로 맞춰요 */
function wand(L: Float32Array, A: Float32Array, B: Float32Array, w: number, h: number, { p, r: tol }: Touch, put: Put) {
  const k = Math.min(1, 320 / Math.max(w, h));
  const [sw, sh] = [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
  const small = [L, A, B].map((src) => {
    const sum = new Float32Array(sw * sh);
    const num = new Float32Array(sw * sh);
    for (let y = 0; y < h; y++) {
      const base = Math.min(sh - 1, Math.floor((y * sh) / h)) * sw;
      for (let x = 0; x < w; x++) {
        const j = base + Math.min(sw - 1, Math.floor((x * sw) / w));
        sum[j] += src[y * w + x];
        num[j]++;
      }
    }
    return spread(sum.map((v, j) => v / Math.max(1, num[j])), sw, sh, 1);
  });
  const seed = Math.max(0, Math.min(sh - 1, Math.floor(p[1] * sw))) * sw + Math.max(0, Math.min(sw - 1, Math.floor(p[0] * sw)));
  const [l0, a0, b0] = small.map((s) => s[seed]);
  const far = (l: number, a: number, b: number) => Math.hypot((l - l0) * 0.6, a - a0, b - b0); // 그늘은 너그럽게, 색은 꼼꼼하게
  const hit = new Float32Array(sw * sh);
  const go = [seed];
  hit[seed] = 1;
  while (go.length) {
    const j = go.pop()!;
    const x = j % sw;
    for (const q of [x ? j - 1 : -1, x < sw - 1 ? j + 1 : -1, j - sw, j + sw])
      if (q >= 0 && q < hit.length && !hit[q] && far(small[0][q], small[1][q], small[2][q]) <= tol) {
        hit[q] = 1;
        go.push(q);
      }
  }
  // 점처럼 빠진 구멍은 메워요
  const wider = spread(hit, sw, sh, 1, true);
  const full = spread(wider.map((v) => 1 - v), sw, sh, 1, true).map((v) => 1 - v);
  const deep = spread(full, sw, sh, 2);
  const read = (s: Float32Array, x: number, y: number) => {
    const [fx, fy] = [Math.max(0, Math.min(sw - 1, ((x + 0.5) * sw) / w - 0.5)), Math.max(0, Math.min(sh - 1, ((y + 0.5) * sh) / h - 0.5))];
    const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
    const [x1, y1] = [Math.min(sw - 1, x0 + 1), Math.min(sh - 1, y0 + 1)];
    const [u, v] = [fx - x0, fy - y0];
    return (s[y0 * sw + x0] * (1 - u) + s[y0 * sw + x1] * u) * (1 - v) + (s[y1 * sw + x0] * (1 - u) + s[y1 * sw + x1] * u) * v;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const e = read(wider, x, y);
      if (!e) continue;
      const i = y * w + x;
      const inside = smooth(read(deep, x, y), 0.75, 0.98);
      put(i, Math.max(inside, smooth(e, 0.3, 0.7) * (1 - smooth(far(L[i], A[i], B[i]), tol, tol * 1.35 + 2))));
    }
}

/** 🎯 누른 물건 하나 찾기 (2026-12-28 사용자: "셀로판지 그냥 통으로 툭 한 느낌"): 색이 같고 끊기지 않고 이어진 곳만
 * - 그늘에서는 색도 같이 옅어지니 밝기에 맞춰 견줘요. 가는 틈으로 옆 물건까지 새지 않게 한 번 깎았다가 되돌려요 */
function thing(L: Float32Array, A: Float32Array, B: Float32Array, w: number, h: number, { at: [px, py], wide: how = 0 }: NonNullable<Mood["only"]>): Float32Array {
  // 테두리로 볼 색 차이 · 이을 조각의 크기(지금까지의 몇 배) · 이을 조각의 색 차이 · 밝은 쪽 너그러움 [가정: 예시 사진 16곳으로 맞췄어요]
  const [rim, much, same, bright] = how < 0 ? [5, 0.3, 0.5, 0.2] : how > 0 ? [12, 3, 0.7, 0.1] : [7, 1.6, 0.5, 0.2];
  const k = Math.min(1, 320 / Math.max(w, h));
  const [sw, sh] = [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
  const small = [L, A, B].map((src) => {
    const sum = new Float32Array(sw * sh);
    const num = new Float32Array(sw * sh);
    for (let y = 0; y < h; y++) {
      const base = Math.min(sh - 1, Math.floor((y * sh) / h)) * sw;
      for (let x = 0; x < w; x++) {
        const j = base + Math.min(sw - 1, Math.floor((x * sw) / w));
        sum[j] += src[y * w + x];
        num[j]++;
      }
    }
    return sum.map((v, j) => v / Math.max(1, num[j]));
  });
  const [cx, cy] = [Math.max(0, Math.min(sw - 1, Math.floor(px * sw))), Math.max(0, Math.min(sh - 1, Math.floor(py * sw)))];
  // 누른 둘레의 가운데값 (점 하나가 튀어도 괜찮게)
  const around: number[] = [];
  for (let y = Math.max(0, cy - 2); y <= Math.min(sh - 1, cy + 2); y++) for (let x = Math.max(0, cx - 2); x <= Math.min(sw - 1, cx + 2); x++) around.push(y * sw + x);
  const [l0, a0, b0] = small.map((v) => around.map((j) => v[j]).sort((a, b) => a - b)[around.length >> 1]);
  const c0 = Math.hypot(a0, b0);
  const tol = 8 + Math.min(8, c0 * 0.14); // 또렷한 색일수록 빛에 따라 더 많이 달라져요
  const far = (l: number, a: number, b: number) => {
    const q = Math.max(0.35, Math.min(1.8, (l + 8) / (l0 + 8)));
    return Math.hypot(a - a0 * q, b - b0 * q, (l - l0) * (l > l0 ? bright : 0.16));
  };
  const ok = new Float32Array(sw * sh);
  for (let j = 0; j < ok.length; j++) ok[j] = far(small[0][j], small[1][j], small[2][j]) <= tol ? 1 : 0;
  // 물건의 테두리(색이 갑자기 바뀌는 곳)는 넘어가지 않아요 → 비슷한 색의 바닥 · 그림자로 새지 않게
  const step = (p: number, q: number) => Math.hypot((small[0][p] - small[0][q]) * 0.6, small[1][p] - small[1][q], small[2][p] - small[2][q]);
  const wall = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y++)
    for (let x = 0; x < sw; x++) {
      const j = y * sw + x;
      const e = Math.max(x && x < sw - 1 ? step(j - 1, j + 1) : 0, y && y < sh - 1 ? step(j - sw, j + sw) : 0);
      wall[j] = e > rim ? 1 : 0;
    }
  const pass = ok.map((v, j) => (v && !wall[j] ? 1 : 0));
  const thin = spread(pass.map((v) => 1 - v), sw, sh, 1, true).map((v) => 1 - v); // 한 칸 깎아 가는 틈을 끊어요
  // 이어진 조각마다 번호 · 크기 · 평균 색
  const tag = new Int32Array(sw * sh);
  const parts: { size: number; sum: Lab }[] = [{ size: 0, sum: [0, 0, 0] }];
  for (let s = 0; s < tag.length; s++) {
    if (!thin[s] || tag[s]) continue;
    const one = { size: 0, sum: [0, 0, 0] as Lab };
    const go = [s];
    tag[s] = parts.length;
    while (go.length) {
      const j = go.pop()!;
      const x = j % sw;
      one.size++;
      for (let k = 0; k < 3; k++) one.sum[k] += small[k][j];
      for (const q of [x ? j - 1 : -1, x < sw - 1 ? j + 1 : -1, j - sw, j + sw])
        if (q >= 0 && q < tag.length && !tag[q] && thin[q]) {
          tag[q] = parts.length;
          go.push(q);
        }
    }
    parts.push(one);
  }
  // 누른 자리에서 가장 가까운 조각 (테두리 위를 눌러도 되게)
  let first = 0;
  let best = 99;
  for (let y = Math.max(0, cy - 8); y <= Math.min(sh - 1, cy + 8); y++)
    for (let x = Math.max(0, cx - 8); x <= Math.min(sw - 1, cx + 8); x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (tag[y * sw + x] && d < best) [best, first] = [d, tag[y * sw + x]];
    }
  let core: Float32Array;
  if (!first) {
    // 아주 가는 물건(글자 획 등): 누른 곳에 이어진 것만
    core = new Float32Array(sw * sh);
    const go = around.filter((j) => ok[j]);
    for (const j of go) core[j] = 1;
    while (go.length) {
      const j = go.pop()!;
      const x = j % sw;
      for (const q of [x ? j - 1 : -1, x < sw - 1 ? j + 1 : -1, j - sw, j + sw])
        if (q >= 0 && q < ok.length && !core[q] && ok[q]) {
          core[q] = 1;
          go.push(q);
        }
    }
  } else {
    // 줄눈 · 글자 · 라벨로 끊긴 같은 물건: 바로 옆의, 색이 같고 더 크지 않은 조각은 이어요. 큰 벽 · 바닥은 안 이어요
    const mine = new Set([first]);
    const mean = parts.map((q) => q.sum.map((v) => v / Math.max(1, q.size)) as Lab);
    const [l1, a1, b1] = mean[first];
    const alike = mean.map(([l, a, b], n) => {
      const q = Math.max(0.35, Math.min(1.35, (l + 8) / (l1 + 8)));
      return Math.hypot(a - a1 * q, b - b1 * q) < tol * same && Math.abs(l - l1) < 14;
    });
    let total = parts[first].size;
    for (let more = true; more; ) {
      more = false;
      const reach = spread(tag.map((t) => (mine.has(t) ? 1 : 0)) as unknown as Float32Array, sw, sh, 8, true);
      const touch = new Map<number, number>();
      for (let j = 0; j < tag.length; j++) if (tag[j] && reach[j] && !mine.has(tag[j]) && alike[tag[j]]) touch.set(tag[j], (touch.get(tag[j]) ?? 0) + 1);
      for (const [t, n] of touch)
        if (n > Math.min(10, parts[t].size * 0.15) && parts[t].size <= Math.max(40, total * much)) {
          mine.add(t);
          total += parts[t].size;
          more = true;
        }
    }
    core = spread(Float32Array.from(tag, (t) => (mine.has(t) ? 1 : 0)), sw, sh, 3, true).map((v, j) => Math.min(v, ok[j]));
  }
  // 물건에 둘러싸인 안쪽(글자 O · R의 속)도 살펴봐요. 글자 획 · 라벨은 색이 달라서 아래에서 빠져요 (2026-12-28 사용자: "O랑 R 안쪽은 안 칠해져?")
  const outer = new Uint8Array(sw * sh); // 사진 가장자리에서 닿는 바깥
  const go: number[] = [];
  const open = (j: number) => {
    if (outer[j] || core[j]) return;
    outer[j] = 1;
    go.push(j);
  };
  for (let x = 0; x < sw; x++) (open(x), open((sh - 1) * sw + x));
  for (let y = 0; y < sh; y++) (open(y * sw), open(y * sw + sw - 1));
  while (go.length) {
    const j = go.pop()!;
    const x = j % sw;
    if (x) open(j - 1);
    if (x < sw - 1) open(j + 1);
    if (j >= sw) open(j - sw);
    if (j < outer.length - sw) open(j + sw);
  }
  for (let j = 0; j < core.length; j++) if (!outer[j]) core[j] = 1;
  // 점처럼 빠진 구멍 메우기 (글자 · 라벨은 큰 구멍이라 남아요)
  const wide = spread(core, sw, sh, 1, true);
  const out = new Float32Array(w * h);
  const read = (v: Float32Array, x: number, y: number) => {
    const [fx, fy] = [Math.max(0, Math.min(sw - 1, ((x + 0.5) * sw) / w - 0.5)), Math.max(0, Math.min(sh - 1, ((y + 0.5) * sh) / h - 0.5))];
    const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
    const [x1, y1] = [Math.min(sw - 1, x0 + 1), Math.min(sh - 1, y0 + 1)];
    const [u, t] = [fx - x0, fy - y0];
    return (v[y0 * sw + x0] * (1 - u) + v[y0 * sw + x1] * u) * (1 - t) + (v[y1 * sw + x0] * (1 - u) + v[y1 * sw + x1] * u) * t;
  };
  // 가장자리는 원래 크기의 색으로 다시 재서 물건 테두리에 딱 맞춰요
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const e = read(wide, x, y);
      if (e < 0.05) continue;
      const i = y * w + x;
      out[i] = smooth(e, 0.15, 0.6) * (1 - smooth(far(L[i], A[i], B[i]), tol * 1.25, tol * 2.4));
    }
  return out;
}

/** 비슷한 색 모두: 흐릿하게 걸쳤거나 점점이 흩어진 곳은 물건이 아니라 얼룩이에요 → 빼요 (0 = 뺄 곳) */
function spots(mask: Float32Array, w: number, h: number): Float32Array {
  const r = Math.max(2, Math.round(Math.max(w, h) / 60));
  const thick = spread(mask, w, h, r);
  const best = spread(thick, w, h, r, true); // 가장자리도 바로 옆 물건의 진하기로 봐요
  return best.map((v) => smooth(v, 0.35, 0.6));
}

/** 고른 색으로 칠할 때 묻혀 버리는 포인트 색이 있으면 → 가장 밝은 색으로 같이 바꿔요 */
export function moodOf(from: string, to: string, palette: string[], seen?: true): Mood {
  const base: Mood = seen ? { from, to, seen } : { from, to };
  const t = labOf(to);
  const hit = palette.find((c) => {
    const q = labOf(c);
    return c !== from && Math.hypot(q[1], q[2]) > 35 && Math.hypot(q[0] - t[0], q[1] - t[1], q[2] - t[2]) < 25;
  });
  if (!hit) return base;
  const light = [...palette].sort((a, b) => labOf(b)[0] - labOf(a)[0])[0];
  return { ...base, point: { from: hit, to: light && labOf(light)[0] > 80 ? light : "#FAF1DD" } };
}
export const moodKey = (m: Mood) => [m.from, m.to, m.point?.from, m.point?.to, m.seen, m.light, m.only && [m.only.at, m.only.wide], m.touch?.length ? JSON.stringify(m.touch) : ""].join();

/** RGBA 픽셀 → 분위기를 바꾼 새 픽셀 */
export function moodPixels(d: Uint8ClampedArray, w: number, h: number, m: Mood): { data: Uint8ClampedArray<ArrayBuffer>; share: number } {
  const n = w * h;
  const L = new Float32Array(n);
  const A = new Float32Array(n);
  const B = new Float32Array(n);
  for (let i = 0; i < n; i++) [L[i], A[i], B[i]] = lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  // 사진 압축 때문에 색이 칸칸이 튀어요 → 색만 살짝 흐려서 재요
  const r = Math.max(2, Math.round(Math.max(w, h) / 170));
  const sA = spread(A, w, h, r);
  const sB = spread(B, w, h, r);
  // 가는 획(글자)을 메운 밝기 → 원래 밝기와 차이가 크면 밝은 바탕 위의 글자예요
  const filled = spread(spread(L, w, h, r * 3, true).map((v) => 100 - v), w, h, r * 3, true).map((v) => 100 - v);

  const from = labOf(m.from);
  const to = labOf(m.to);
  // 아주 밝은 색은 면의 그늘이 보이게 조금만 낮춰 칠해요
  if (to[0] > 84) [to[0], to[1], to[2]] = [84, to[1] + 4, to[2] * 1.4];
  const calm = spread(L, w, h, r); // 그늘 정도는 흐린 밝기로 재요 (압축 칸이 드러나지 않게)
  const h0 = hueOf(from[1], from[2]);
  const isLight = to[0] > 70;
  // 햇빛을 받으면 노란 쪽으로 기울어서 그쪽을 넓게 잡아요. 잎사귀(더 노란 초록)는 빠져요
  // 밤색 · 주황처럼 따뜻한 색은 나무 · 살색과 가까워서 좁게 잡고 진하기 · 밝기도 따져요
  const c0 = Math.hypot(from[1], from[2]);
  const warm = h0 > 5 && h0 < 105;
  const match = (a: number, b: number, wide: number, L1: number) => {
    const t = turn(hueOf(a, b), h0);
    if (warm) {
      const c = Math.hypot(a, b);
      const near = (1 - smooth(Math.abs(t), 16 + wide / 2, 26 + wide / 2)) * smooth(c, c0 * 0.4, c0 * 0.6);
      return c0 > 40 ? near : near * (1 - smooth(c, c0 * 1.3, c0 * 1.7)) * (1 - smooth(L1, from[0] + 12, from[0] + 24));
    }
    if (m.seen) return (1 - smooth(Math.abs(t), 24 + wide / 2, 36 + wide / 2)) * smooth(Math.hypot(a, b), 2, 5.5);
    return smooth(t, -58 - wide, -46 - wide) * (1 - smooth(t, 35, 52)) * smooth(Math.hypot(a, b), 2, 5.5);
  };
  const top = Math.max(62, from[0] + 14);
  const sure = new Float32Array(n);
  for (let i = 0; i < n; i++) sure[i] = match(sA[i], sB[i], 0, L[i]) * (1 - smooth(L[i], top, top + 16));
  // 확실한 곳 가까이면 조금 더 너그럽게 → 반짝이는 면이나 그림자에 옛 색이 남지 않아요
  const near = spread(spread(sure, w, h, r), w, h, r * 4, true);
  // 🎯 누른 물건만: 색으로 찾은 범위 대신 그 물건의 범위를 써요
  const one = m.only ? thing(L, sA, sB, w, h, m.only) : null;
  if (one) sure.set(one);
  const mask = new Float32Array(n);
  let sum = 0;
  let tone = 0;
  for (let i = 0; i < n; i++) {
    mask[i] = one ? one[i] : Math.max(sure[i], smooth(near[i], 0.25, 0.7) * Math.max(match(A[i], B[i], 14, L[i]), match(sA[i], sB[i], 12, L[i])) * (1 - smooth(L[i], top, top + 16)));
    sum += mask[i];
    tone += mask[i] * L[i];
  }
  if (!one) {
    const solid = spots(mask, w, h);
    sum = tone = 0;
    for (let i = 0; i < n; i++) {
      mask[i] *= solid[i];
      sum += mask[i];
      tone += mask[i] * L[i];
    }
  }
  const mid = sum > (one ? 1 : n * 0.002) ? tone / sum : from[0]; // 이 사진 속 그 색의 보통 밝기

  const cover = spread(sure, w, h, r * 8); // 둘레에 칠한 면이 얼마나 있는지 (넓은 벽의 타일 줄눈을 글자로 보지 않게)
  // 칠한 면에 바로 붙은 어두운 테두리까지 칠하고, 경계는 한 픽셀만 부드럽게
  const edge = spread(mask, w, h, Math.max(1, r - 1), true);
  for (let i = 0; i < n; i++) {
    let v = one ? mask[i] : Math.max(mask[i], edge[i] * (1 - smooth(L[i], mid + 2, mid + 12)));
    // 밝은 바탕 위의 글자는 그대로 (읽을 수 있게)
    v *= 1 - smooth(filled[i] - L[i], 12, 24) * smooth(filled[i], 48, 58) * (1 - smooth(cover[i], 0.1, 0.22));
    mask[i] = v;
  }
  const paint = spread(mask, w, h, 1);
  const hand = m.touch?.length ? retouch(paint, L, sA, sB, w, h, mid, m.touch) : null;
  // 밝은 색으로 칠하면 그 위의 밝은 글자가 묻혀요 → 글자는 원래의 진한 색으로 뒤집어요
  const inv = (v: number) => 100 - v;
  const opened = isLight ? spread(spread(L.map(inv), w, h, r * 3, true).map(inv), w, h, r * 3, true) : L;

  const pt = !m.only && m.point && ([labOf(m.point.from), labOf(m.point.to)] as const);
  const ptHue = pt ? hueOf(pt[0][1], pt[0][2]) : 0;
  const light = m.light ?? [0, 0, 0];
  const out = new Uint8ClampedArray(d.length);
  for (let i = 0; i < n; i++) {
    let v = paint[i];
    const free = 1 - (hand?.back[i] ?? 0); // 손으로 뺀 곳은 포인트 색 · 글자도 그대로
    const mine = hand ? hand.mids[i] : mid;
    // 밝고 어두움은 그대로 옮겨요. 밝은 색일수록 차이를 조금 눌러서 얼룩지지 않게
    let nL = to[0] + (L[i] - mine) * (isLight ? 0.9 : 1);
    if (isLight) nL *= Math.min(1, (calm[i] + 2) / (mine * 0.45 + 2)); // 유리 안쪽처럼 깊은 그늘은 어둡게 남겨요
    else if (nL < to[0]) nL = to[0] * Math.max(0.2, (L[i] + 6) / (mine + 6));
    const q = isLight ? 1 : Math.max(0.45, Math.min(1.12, nL / to[0]));
    let nA = to[1] * q;
    let nB = to[2] * q;
    if (pt) {
      const p = smooth(Math.hypot(sA[i], sB[i]), 34, 48) * (1 - smooth(Math.abs(turn(hueOf(sA[i], sB[i]), ptHue)), 14, 24)) * free;
      if (p > v) {
        v = p;
        nL = Math.min(96, (L[i] * pt[1][0]) / pt[0][0]);
        [nA, nB] = [pt[1][1], pt[1][2] + 3];
      }
    }
    if (isLight) {
      const ink = smooth(L[i] - opened[i], 14, 44) * smooth(cover[i], 0.4, 0.6) * smooth(L[i], 52, 80) * (1 - smooth(Math.hypot(A[i], B[i]), 26, 36)) * free;
      nL += (from[0] - nL) * ink;
      nA += (from[1] - nA) * ink;
      nB += (from[2] - nB) * ink;
      v = Math.max(v, ink);
    }
    const lit = L[i] / 100 + 0.2;
    const y = (L[i] + (Math.max(0, Math.min(97, nL)) - L[i]) * v + light[0] + 16) / 116;
    const X = t2(y + (A[i] + (nA - A[i]) * v + light[1] * lit) / 500) * 0.95047;
    const Z = t2(y - (B[i] + (nB - B[i]) * v + light[2] * lit) / 200) * 1.08883;
    const Y = t2(y);
    out[i * 4] = gam(3.2406 * X - 1.5372 * Y - 0.4986 * Z);
    out[i * 4 + 1] = gam(-0.9689 * X + 1.8758 * Y + 0.0415 * Z);
    out[i * 4 + 2] = gam(0.0557 * X - 0.204 * Y + 1.057 * Z);
    out[i * 4 + 3] = d[i * 4 + 3];
  }
  return { data: out, share: hand ? paint.reduce((a, v) => a + v, 0) / n : sum / n };
}
