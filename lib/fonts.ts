// ✍️ 보드 글꼴 = 한글 15 + 영문 15, 묶음마다 5개 (decisions D28 · D39 · D46 · D47). 모두 상업적으로 써도 되는 무료 글꼴 (OFL)
// 글꼴은 공개 서버에서 "쓴 것만" 불러와요. 글꼴 CSS를 붙여도 실제 파일은 그 글자가 화면에 나올 때만 내려받아져요.
// 저장소가 아니라 화면 꾸미기용이라 store.ts 밖에 둬요.

import { PRETENDARD_CSS } from "./pretendard";
import { isMine, myThing } from "./myThings";
import type { FontId, RoleStyles, TextRole, TextStyle } from "./types";

export type FontGroup = "산세리프" | "세리프" | "필기체";
export type FontLang = "한글" | "영문";

export interface FontDef {
  id: FontId;
  label: string;
  group: FontGroup;
  lang?: FontLang; // 없으면 한글
  family: string; // CSS font-family
  weights: [number, string][]; // 이 글꼴에 있는 두께만 (D28)
  css?: string; // 붙일 글꼴 CSS 주소
  faces?: string; // 직접 쓰는 @font-face (마루 부리: 서버 CSS가 두께를 따로 나눠서)
}

/** 두께 이름 (D47): 서체가 가진 두께를 100~900 그대로 다 보여줘요 */
const W: Record<number, string> = {
  100: "아주 가늘게",
  200: "더 가늘게",
  300: "가늘게",
  400: "보통",
  500: "중간",
  600: "약간 굵게",
  700: "굵게",
  800: "더 굵게",
  900: "아주 굵게",
};
const weightsOf = (ws: number[]): [number, string][] => ws.map((w) => [w, `${W[w]} ${w}`]);
const ALL9 = [100, 200, 300, 400, 500, 600, 700, 800, 900];
const google = (name: string, ws: number[]) =>
  `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, "+")}${ws.length > 1 || ws[0] !== 400 ? `:wght@${ws.join(";")}` : ""}&display=swap`;
const MARU = "https://hangeul.pstatic.net/hangeul_static/webfont/MaruBuri/MaruBuri-";

/** 구글 폰트 하나 (모두 SIL Open Font License — 상업적으로 써도 돼요) */
const g = (id: FontId, label: string, group: FontGroup, lang: FontLang, name: string, generic: string, ws: number[]): FontDef => ({
  id,
  label,
  group,
  lang,
  // 영문 글꼴에 한글을 쓰면 Pretendard로 이어서 보여요
  family: lang === "영문" ? `"${name}", "Pretendard Variable", ${generic}` : `"${name}", ${generic}`,
  weights: weightsOf(ws),
  css: google(name, ws),
});

const MARU_W: [number, string][] = [
  [200, "ExtraLight"],
  [300, "Light"],
  [400, "Regular"],
  [600, "SemiBold"],
  [700, "Bold"],
];

export const FONTS: FontDef[] = [
  // ---------- 한글 · 산세리프 ----------
  {
    id: "pretendard",
    label: "Pretendard",
    group: "산세리프",
    family: '"Pretendard Variable", sans-serif',
    weights: weightsOf(ALL9),
    css: PRETENDARD_CSS,
  },
  g("notoSans", "본고딕", "산세리프", "한글", "Noto Sans KR", "sans-serif", ALL9),
  {
    id: "suit",
    label: "SUIT",
    group: "산세리프",
    family: '"SUIT Variable", sans-serif',
    weights: weightsOf(ALL9),
    css: "https://cdn.jsdelivr.net/gh/sun-typeface/SUIT@2/fonts/variable/woff2/SUIT-Variable.css",
  },
  g("gothicA1", "고딕 A1", "산세리프", "한글", "Gothic A1", "sans-serif", ALL9),
  g("ibmPlexKr", "IBM Plex 한글", "산세리프", "한글", "IBM Plex Sans KR", "sans-serif", [100, 200, 300, 400, 500, 600, 700]),
  // ---------- 한글 · 세리프 ----------
  g("notoSerif", "본명조", "세리프", "한글", "Noto Serif KR", "serif", [200, 300, 400, 500, 600, 700, 800, 900]),
  {
    id: "maruBuri",
    label: "마루 부리",
    group: "세리프",
    family: '"Repick MaruBuri", serif',
    weights: weightsOf(MARU_W.map(([w]) => w)),
    faces: MARU_W.map(
      ([w, f]) => `@font-face{font-family:"Repick MaruBuri";font-weight:${w};font-display:swap;src:url(${MARU}${f}.woff2) format("woff2")}`,
    ).join(""),
  },
  g("nanumMyeongjo", "나눔명조", "세리프", "한글", "Nanum Myeongjo", "serif", [400, 700, 800]),
  g("gowunBatang", "고운바탕", "세리프", "한글", "Gowun Batang", "serif", [400, 700]),
  g("songMyung", "송명", "세리프", "한글", "Song Myung", "serif", [400]),
  // ---------- 한글 · 필기체 ----------
  g("nanumPen", "나눔손글씨 펜", "필기체", "한글", "Nanum Pen Script", "cursive", [400]),
  g("gaegu", "개구", "필기체", "한글", "Gaegu", "cursive", [300, 400, 700]),
  g("gamja", "감자꽃", "필기체", "한글", "Gamja Flower", "cursive", [400]),
  g("nanumBrush", "나눔손글씨 붓", "필기체", "한글", "Nanum Brush Script", "cursive", [400]),
  g("hiMelody", "하이멜로디", "필기체", "한글", "Hi Melody", "cursive", [400]),
  // ---------- 영문 · 산세리프 (D46 · D47) ----------
  g("inter", "Inter", "산세리프", "영문", "Inter", "sans-serif", ALL9),
  g("dmSans", "DM Sans", "산세리프", "영문", "DM Sans", "sans-serif", ALL9),
  g("poppins", "Poppins", "산세리프", "영문", "Poppins", "sans-serif", ALL9),
  g("montserrat", "Montserrat", "산세리프", "영문", "Montserrat", "sans-serif", ALL9),
  g("workSans", "Work Sans", "산세리프", "영문", "Work Sans", "sans-serif", ALL9),
  // ---------- 영문 · 세리프 ----------
  g("playfair", "Playfair Display", "세리프", "영문", "Playfair Display", "serif", [400, 500, 600, 700, 800, 900]),
  g("lora", "Lora", "세리프", "영문", "Lora", "serif", [400, 500, 600, 700]),
  g("garamond", "EB Garamond", "세리프", "영문", "EB Garamond", "serif", [400, 500, 600, 700, 800]),
  g("cormorant", "Cormorant Garamond", "세리프", "영문", "Cormorant Garamond", "serif", [300, 400, 500, 600, 700]),
  g("baskerville", "Libre Baskerville", "세리프", "영문", "Libre Baskerville", "serif", [400, 700]),
  // ---------- 영문 · 필기체 ----------
  g("caveat", "Caveat", "필기체", "영문", "Caveat", "cursive", [400, 500, 600, 700]),
  g("dancing", "Dancing Script", "필기체", "영문", "Dancing Script", "cursive", [400, 500, 600, 700]),
  g("shadows", "Shadows Into Light", "필기체", "영문", "Shadows Into Light", "cursive", [400]),
  g("kalam", "Kalam", "필기체", "영문", "Kalam", "cursive", [300, 400, 700]),
  g("greatVibes", "Great Vibes", "필기체", "영문", "Great Vibes", "cursive", [400]),
];

export const FONT_GROUPS: FontGroup[] = ["산세리프", "세리프", "필기체"];
export const FONT_LANGS: FontLang[] = ["한글", "영문"];

export const fontOf = (id: FontId): FontDef => FONTS.find((f) => f.id === id) ?? myFont(id) ?? FONTS[0];

/** ＋ 내 글꼴 (D100). 이 브라우저에 없는 글꼴이면 기본 글꼴로 보여요 */
function myFont(id: FontId): FontDef | null {
  const t = isMine(id) ? myThing(id) : undefined;
  if (!t || t.kind !== "font") return null;
  const family = `Repick ${id.slice(3)}`;
  return {
    id,
    label: t.name,
    group: "산세리프",
    family: `"${family}", "Pretendard Variable", sans-serif`,
    weights: weightsOf([400]),
    faces: `@font-face{font-family:"${family}";font-display:swap;src:url(${t.url})}`,
  };
}

/** 글꼴에 없는 두께면 가장 가까운 두께로 (D28) */
export function nearestWeight(id: FontId, w: number): number {
  return fontOf(id).weights.reduce((best, [fw]) => (Math.abs(fw - w) < Math.abs(best - w) ? fw : best), 400);
}

const loaded = new Set<FontId>();

/** 이 글꼴의 CSS를 한 번만 붙여요 */
export function ensureFont(id: FontId) {
  if (typeof document === "undefined" || loaded.has(id) || (isMine(id) && !myThing(id))) return; // 내 글꼴은 꺼내 온 뒤에
  loaded.add(id);
  const f = fontOf(id);
  if (f.css && f.css !== PRETENDARD_CSS) { // 프리텐다드는 앱이 처음부터 붙여 둬요 (app/layout)
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = f.css;
    l.dataset.repickFont = id;
    document.head.appendChild(l);
  }
  if (f.faces) {
    const st = document.createElement("style");
    st.dataset.repickFont = id;
    st.textContent = f.faces;
    document.head.appendChild(st);
  }
}

// 크기 (보드 칸 기준) — D28의 14·18·28·48을 보드가 줄어드는 만큼 키웠어요 (D39 [가정 — 만들며 조정])
export const SIZE_PRESETS: [number, string][] = [
  // 처음 값이에요. 이름마다 내 값으로 바꿀 수 있어요 (D77 · store의 textSizes)
  [16, "소"],
  [24, "중"],
  [36, "대"],
  [56, "특대"],
  [80, "최대"],
];
export const SIZE_MIN = 8;
export const SIZE_MAX = 200;

export const TEXT_COLORS: [string, string][] = [
  ["#171717", "검정"],
  ["#737373", "회색"],
  ["#E5484D", "빨강"],
  ["#F76B15", "주황"],
  ["#30A46C", "초록"],
  ["#3E63DD", "파랑"],
  ["#FFFFFF", "흰색"], // 진한 포스트잇 색용 (D73)
];

export const NOTE_COLORS: [string, string][] = [
  ["#FFF3A3", "노랑"],
  ["#FFD6E0", "분홍"],
  ["#FFE0B8", "살구"],
  ["#D9F5C5", "연두"],
  ["#CDEBFF", "하늘"],
  ["#E6DBFF", "보라"],
  ["#FFFFFF", "흰색"],
  ["#3A3A3C", "먹색"],
];

/** 🅰️ 글 역할 (D48): 처음 값 — 바꿀 수 있어요 */
export const TEXT_ROLES: [TextRole, string, string][] = [
  ["title", "제목", "크고 굵게 · 보드 제목"],
  ["subtitle", "소제목", "구역·묶음 이름"],
  ["body", "본문", "메모·설명 글"],
  ["caption", "설명", "작게 · 레퍼런스 캡션"],
];

export const DEFAULT_ROLES: RoleStyles = {
  title: { font: "pretendard", weight: 700, size: 56, color: "#171717" },
  subtitle: { font: "pretendard", weight: 600, size: 36, color: "#171717" },
  body: { font: "pretendard", weight: 400, size: 24, color: "#171717" },
  caption: { font: "pretendard", weight: 400, size: 16, color: "#737373" },
};

/** 저장된 값에 빠진 역할이 있으면 처음 값으로 채워요 */
export const fillRoles = (r?: Partial<RoleStyles> | null): RoleStyles => ({
  title: { ...DEFAULT_ROLES.title, ...r?.title },
  subtitle: { ...DEFAULT_ROLES.subtitle, ...r?.subtitle },
  body: { ...DEFAULT_ROLES.body, ...r?.body },
  caption: { ...DEFAULT_ROLES.caption, ...r?.caption },
});

export const DEFAULT_TEXT_STYLE: TextStyle = {
  font: "pretendard",
  weight: 400,
  size: 24,
  color: "#171717",
  align: "left",
};
