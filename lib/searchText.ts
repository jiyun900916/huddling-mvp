// 🔍 검색용 글자 다듬기 (D247) — 사용자가 받은 지저분한 파일 이름 · 제각각인 띄어쓰기 · 오타를 위한 도구.
// 원래 이름은 그대로 두고, 검색 장부에 넣을 때만 다듬어요.

// ---------- 다듬기 ----------

/**
 * 검색용으로 다듬기:
 * - 맥에서 받은 이름처럼 자음 · 모음이 쪼개진 한글을 하나로 합쳐요 (NFC)
 * - 한글과 영문이 붙은 곳을 띄워요 (MORU최종v3 → MORU 최종 v3)
 * - 버전 앞 0을 떼요 (v03 → v3)
 */
export function tidyText(s: string): string {
  return s
    .normalize("NFC")
    .replace(/([가-힣])(?=[A-Za-z])|([A-Za-z])(?=[가-힣])/g, "$1$2 ")
    .replace(/\b([vV])0+(\d)/g, "$1$2");
}

// ---------- 두 글자 조각 (낱말 중간 · 띄어쓰기 무시) ----------

/** 띄어쓰기 · 기호를 빼고 붙인 말 ("브랜드 리뉴얼_시안" → "브랜드리뉴얼시안") */
export const squash = (s: string) => tidyText(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** 한글 두 글자 조각 ("달항아리" → 달항 항아 아리). 띄어쓰기를 빼고 만들어서 붙여 치든 띄워 치든 같아요 */
export function grams(s: string): string[] {
  const out = new Set<string>();
  for (const run of squash(s).match(/[가-힣]{2,}/g) ?? []) for (let i = 0; i + 1 < run.length; i++) out.add(run.slice(i, i + 2));
  return [...out];
}

// ---------- 이름 속 날짜 ----------

const ok = (y: number, m: number, d: number) => y >= 2000 && y <= 2099 && m >= 1 && m <= 12 && d >= 1 && d <= 31;
/** 파일 이름 속 날짜 → 찾을 말 ("KakaoTalk_20251203_143022" → 2025년 12월 3일 12월3일 1203) */
export function dateWords(name: string): string {
  const out = new Set<string>();
  const add = (y: number, m: number, d: number) => {
    if (!ok(y, m, d)) return;
    const mm = String(m).padStart(2, "0"), dd = String(d).padStart(2, "0");
    for (const w of [`${y}년`, `${m}월`, `${d}일`, `${m}월${d}일`, `${mm}${dd}`]) out.add(w);
  };
  // 2025-12-03 · 2025.12.03 · 2025_12_03 · 20251203
  for (const x of name.matchAll(/(?<!\d)(20\d{2})[-._ ]?(\d{2})[-._ ]?(\d{2})(?!\d)/g)) add(+x[1], +x[2], +x[3]);
  // 251203 (앞뒤가 숫자가 아닐 때만)
  for (const x of name.matchAll(/(?<!\d)(\d{2})(\d{2})(\d{2})(?!\d)/g)) add(2000 + +x[1], +x[2], +x[3]);
  return [...out].join(" ");
}

// ---------- 자음 · 모음 ----------

const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const JUNG = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
const JONG = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

/** 한글 글자를 자음 · 모음 칸으로 ("롷" → 초ㄹ 중ㅗ 끝ㅎ). 자리를 붙여서 "로"의 ㄹ과 "올"의 ㄹ을 다르게 봐요 */
function jamo(word: string): string[] {
  const out: string[] = [];
  for (const ch of word) {
    const c = ch.codePointAt(0)! - 0xac00;
    if (c < 0 || c > 11171) {
      out.push(ch);
      continue;
    }
    out.push("a" + Math.floor(c / 588), "b" + Math.floor((c % 588) / 28));
    if (c % 28) out.push("c" + (c % 28));
  }
  return out;
}

/** 자음 · 모음 단위로 몇 개가 다른지 (편집 거리) */
export function jamoDistance(a: string, b: string): number {
  const x = jamo(a), y = jamo(b);
  let prev = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[y.length];
}

// ---------- 한/영 전환을 깜빡했을 때 ----------

const KEY: Record<string, string> = {
  q: "ㅂ", w: "ㅈ", e: "ㄷ", r: "ㄱ", t: "ㅅ", y: "ㅛ", u: "ㅕ", i: "ㅑ", o: "ㅐ", p: "ㅔ",
  a: "ㅁ", s: "ㄴ", d: "ㅇ", f: "ㄹ", g: "ㅎ", h: "ㅗ", j: "ㅓ", k: "ㅏ", l: "ㅣ",
  z: "ㅋ", x: "ㅌ", c: "ㅊ", v: "ㅍ", b: "ㅠ", n: "ㅜ", m: "ㅡ",
  Q: "ㅃ", W: "ㅉ", E: "ㄸ", R: "ㄲ", T: "ㅆ", O: "ㅒ", P: "ㅖ",
};
const VOWEL_PAIR: Record<string, string> = { ㅗㅏ: "ㅘ", ㅗㅐ: "ㅙ", ㅗㅣ: "ㅚ", ㅜㅓ: "ㅝ", ㅜㅔ: "ㅞ", ㅜㅣ: "ㅟ", ㅡㅣ: "ㅢ" };
const FINAL_PAIR: Record<string, string> = { ㄱㅅ: "ㄳ", ㄴㅈ: "ㄵ", ㄴㅎ: "ㄶ", ㄹㄱ: "ㄺ", ㄹㅁ: "ㄻ", ㄹㅂ: "ㄼ", ㄹㅅ: "ㄽ", ㄹㅌ: "ㄾ", ㄹㅍ: "ㄿ", ㄹㅎ: "ㅀ", ㅂㅅ: "ㅄ" };
const isV = (j: string) => j.length === 1 && JUNG.includes(j); // 빈 글자는 모음이 아니에요

/** 영문 자판으로 친 말을 한글로 ("fhrh" → "로고"). 한글 글자가 제대로 안 만들어지면 null */
export function engToKor(s: string): string | null {
  if (!/^[a-zA-Z]+$/.test(s)) return null;
  const js = [...s].map((c) => KEY[c] ?? KEY[c.toLowerCase()]);
  if (js.some((j) => !j)) return null;
  let out = "";
  let i = 0;
  while (i < js.length) {
    const c = js[i];
    if (isV(c) || c.length !== 1 || !CHO.includes(c) || !isV(js[i + 1] ?? "")) return null; // 첫소리 + 모음으로 시작해야 해요
    let v = js[i + 1];
    i += 2;
    if (VOWEL_PAIR[v + (js[i] ?? "")]) v = VOWEL_PAIR[v + js[i++]];
    let f = "";
    // 받침: 다음이 자음이고, 그다음이 모음이 아니면 받침
    if (js[i] && !isV(js[i]) && !isV(js[i + 1] ?? "")) {
      f = js[i++];
      if (js[i] && !isV(js[i]) && !isV(js[i + 1] ?? "") && FINAL_PAIR[f + js[i]]) f = FINAL_PAIR[f + js[i++]];
      if (!JONG.includes(f)) return null;
    }
    out += String.fromCharCode(0xac00 + CHO.indexOf(c) * 588 + JUNG.indexOf(v) * 28 + JONG.indexOf(f));
  }
  return out;
}

// ---------- 한글 자판인 채로 영어를 쳤을 때 (D248) ----------

const KEY_OF: Record<string, string> = Object.fromEntries(Object.entries(KEY).map(([k, j]) => [j, k]));
const VOWEL_SPLIT: Record<string, string> = Object.fromEntries(Object.entries(VOWEL_PAIR).map(([k, v]) => [v, k]));
const FINAL_SPLIT: Record<string, string> = Object.fromEntries(Object.entries(FINAL_PAIR).map(([k, v]) => [v, k]));
/** 한글로 찍힌 말을 영문 자판 글자로 ("ㅣㅐ해" → "logo"). 한글이 하나도 없으면 null */
export function korToEng(s: string): string | null {
  if (!/[ㄱ-ㅣ가-힣]/.test(s) || /[^ㄱ-ㅣ가-힣]/.test(s)) return null;
  const keys = (j: string) => [...(VOWEL_SPLIT[j] ?? FINAL_SPLIT[j] ?? j)].map((x) => KEY_OF[x] ?? "").join("");
  let out = "";
  for (const ch of s) {
    const c = ch.codePointAt(0)! - 0xac00;
    if (c < 0 || c > 11171) out += keys(ch);
    else out += keys(CHO[Math.floor(c / 588)]) + keys(JUNG[Math.floor((c % 588) / 28)]) + (c % 28 ? keys(JONG[c % 28]) : "");
  }
  return out.toLowerCase();
}

/** 영어 글자 단위 거리 (바뀐 순서도 1로) */
export function letterDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

// ---------- 혹시 이걸 찾으세요? ----------

/**
 * 친 말과 가까운 말 후보 (가까운 순 · 자료에 많이 나오는 순). 찾아서 결과가 있는지는 부르는 쪽에서 봐요.
 * - 한/영 전환을 깜빡한 말 (fhrh → 로고 · ㅣㅐ해 → logo)
 * - 자음 · 모음 하나 틀린 한글 (롷고 → 로고). 다섯 글자 넘으면 두 개까지. 낱말 중간도 봐요 (브랜드리뉴얼 속 리뉴얼)
 * - 글자 하나 틀린 영어 (logp → logo · posetr → poster). 일곱 글자 넘으면 두 개까지, 세 글자 이하는 안 봐요
 * words = 자료에 있는 말(나온 횟수), dict = 용어 사전 말(자료에 없어도 같은 뜻 자료를 찾아 줘요)
 */
export function closestWords(term: string, words: Map<string, number>, dict: string[] = []): string[] {
  const t = term.toLowerCase();
  const out: [string, number, number][] = []; // 말 · 거리 · 횟수
  const push = (w: string, d: number, n: number) => {
    if (w !== t && !out.some((x) => x[0] === w)) out.push([w, d, n]);
  };
  const has = (w: string) => [...words.keys()].some((k) => k.includes(w));
  const dictSet = new Set(dict.map((w) => w.toLowerCase()));
  // ⌨ 영문 자판으로 친 한글 (tldks → 시안). 치는 중이라 끝 자음이 받침으로 붙었으면 (fhr → 록) 다음 글자 첫소리로도 (→ 로고)
  const kor = engToKor(term);
  if (kor) {
    if ([...words.keys()].some((k) => k.startsWith(kor)) || dictSet.has(kor)) push(kor, -1, 0);
    const c = kor.codePointAt(kor.length - 1)! - 0xac00;
    const fin = c % 28;
    if (fin && CHO.includes(JONG[fin])) {
      const base = kor.slice(0, -1) + String.fromCharCode(0xac00 + c - fin);
      const cho = CHO.indexOf(JONG[fin]);
      for (const [w, n] of words) {
        const at = w.indexOf(base);
        if (at < 0) continue;
        const next = w.codePointAt(at + base.length)! - 0xac00;
        if (next >= 0 && next <= 11171 && Math.floor(next / 588) === cho) push(w.slice(at, at + base.length + 1), -0.5, n);
      }
    }
    if (has(kor)) push(kor, -0.2, 0);
  }
  // ⌨ 한글 자판인 채로 친 영어 (ㅣㅐ해 → logo)
  const eng = korToEng(term);
  if (eng && eng.length >= 2) {
    if ([...words.keys()].some((k) => k.startsWith(eng)) || dictSet.has(eng)) push(eng, -1, 0);
  }
  // 한글 오타 (자음 · 모음)
  if (/^[가-힣]{2,}$/.test(t)) {
    const limit = t.length >= 5 ? 2 : 1;
    const look = (w: string, n: number) => {
      for (let len = Math.max(2, t.length - 1); len <= t.length + 1; len++)
        for (let i = 0; i + len <= w.length; i++) {
          const piece = w.slice(i, i + len);
          if (!/^[가-힣]+$/.test(piece)) continue;
          const d = jamoDistance(t, piece);
          if (d <= limit) push(piece, d, n);
        }
    };
    for (const [w, n] of words) if (/[가-힣]/.test(w)) look(w, n);
    for (const w of dictSet) if (/^[가-힣]+$/.test(w)) look(w, 0);
  }
  // 영어 오타 (글자)
  if (/^[a-z]{4,}$/.test(t)) {
    const limit = t.length >= 7 ? 2 : 1;
    const look = (w: string, n: number) => {
      if (/^[a-z]+$/.test(w) && Math.abs(w.length - t.length) <= limit) {
        const d = letterDistance(t, w);
        if (d <= limit) push(w, d, n);
      }
    };
    for (const [w, n] of words) look(w, n);
    for (const w of dictSet) look(w, 0);
  }
  return out.sort((a, b) => a[1] - b[1] || b[2] - a[2]).map((x) => x[0]);
}

/** 가장 가까운 말 하나 (없으면 null) */
export const closestWord = (term: string, words: Map<string, number>, dict: string[] = []) => closestWords(term, words, dict)[0] ?? null;
