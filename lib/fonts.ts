// ✍️ 보드 글꼴 = 한글 9 + 영문 9 (decisions D28 · D39 · D46). 모두 상업적으로 써도 되는 무료 글꼴 (OFL)
// 글꼴은 공개 서버에서 "쓴 것만" 불러와요. 글꼴 CSS를 붙여도 실제 파일은 그 글자가 화면에 나올 때만 내려받아져요.
// 저장소가 아니라 화면 꾸미기용이라 store.ts 밖에 둬요.

import type { FontId, TextStyle } from "./types";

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

const ALL: [number, string][] = [
  [300, "가늘게"],
  [400, "보통"],
  [500, "중간"],
  [700, "굵게"],
  [800, "아주 굵게"],
];
const google = (q: string) => `https://fonts.googleapis.com/css2?family=${q}&display=swap`;
const MARU = "https://hangeul.pstatic.net/hangeul_static/webfont/MaruBuri/MaruBuri-";

export const FONTS: FontDef[] = [
  {
    id: "pretendard",
    label: "Pretendard",
    group: "산세리프",
    family: '"Pretendard Variable", sans-serif',
    weights: ALL,
    css: "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css",
  },
  {
    id: "notoSans",
    label: "본고딕",
    group: "산세리프",
    family: '"Noto Sans KR", sans-serif',
    weights: ALL,
    css: google("Noto+Sans+KR:wght@300;400;500;700;800"),
  },
  {
    id: "suit",
    label: "SUIT",
    group: "산세리프",
    family: '"SUIT Variable", sans-serif',
    weights: ALL,
    css: "https://cdn.jsdelivr.net/gh/sun-typeface/SUIT@2/fonts/variable/woff2/SUIT-Variable.css",
  },
  {
    id: "notoSerif",
    label: "본명조",
    group: "세리프",
    family: '"Noto Serif KR", serif',
    weights: ALL,
    css: google("Noto+Serif+KR:wght@300;400;500;700;800"),
  },
  {
    id: "maruBuri",
    label: "마루 부리",
    group: "세리프",
    family: '"Repick MaruBuri", serif',
    weights: [
      [300, "가늘게"],
      [400, "보통"],
      [600, "중간"],
      [700, "굵게"],
    ],
    faces: (
      [
        [300, "Light"],
        [400, "Regular"],
        [600, "SemiBold"],
        [700, "Bold"],
      ] as const
    )
      .map(
        ([w, f]) =>
          `@font-face{font-family:"Repick MaruBuri";font-weight:${w};font-display:swap;src:url(${MARU}${f}.woff2) format("woff2")}`,
      )
      .join(""),
  },
  {
    id: "nanumMyeongjo",
    label: "나눔명조",
    group: "세리프",
    family: '"Nanum Myeongjo", serif',
    weights: [
      [400, "보통"],
      [700, "굵게"],
      [800, "아주 굵게"],
    ],
    css: google("Nanum+Myeongjo:wght@400;700;800"),
  },
  {
    id: "nanumPen",
    label: "나눔손글씨 펜",
    group: "필기체",
    family: '"Nanum Pen Script", cursive',
    weights: [[400, "보통"]],
    css: google("Nanum+Pen+Script"),
  },
  {
    id: "gaegu",
    label: "개구",
    group: "필기체",
    family: '"Gaegu", cursive',
    weights: [
      [300, "가늘게"],
      [400, "보통"],
      [700, "굵게"],
    ],
    css: google("Gaegu:wght@300;400;700"),
  },
  {
    id: "gamja",
    label: "감자꽃",
    group: "필기체",
    family: '"Gamja Flower", cursive',
    weights: [[400, "보통"]],
    css: google("Gamja+Flower"),
  },
  // ---------- 영문 (D46) — 한글은 Pretendard로 이어서 보여요 ----------
  ...(
    [
      ["inter", "Inter", "산세리프", "Inter", "sans-serif", [300, 400, 500, 700, 800]],
      ["dmSans", "DM Sans", "산세리프", "DM Sans", "sans-serif", [300, 400, 500, 700, 800]],
      ["poppins", "Poppins", "산세리프", "Poppins", "sans-serif", [300, 400, 500, 700, 800]],
      ["playfair", "Playfair Display", "세리프", "Playfair Display", "serif", [400, 500, 700, 800]],
      ["lora", "Lora", "세리프", "Lora", "serif", [400, 500, 700]],
      ["garamond", "EB Garamond", "세리프", "EB Garamond", "serif", [400, 500, 700, 800]],
      ["caveat", "Caveat", "필기체", "Caveat", "cursive", [400, 500, 700]],
      ["dancing", "Dancing Script", "필기체", "Dancing Script", "cursive", [400, 500, 700]],
      ["shadows", "Shadows Into Light", "필기체", "Shadows Into Light", "cursive", [400]],
    ] as [FontId, string, FontGroup, string, string, number[]][]
  ).map(
    ([id, label, group, name, generic, ws]): FontDef => ({
      id,
      label,
      group,
      lang: "영문",
      family: `"${name}", "Pretendard Variable", ${generic}`,
      weights: ALL.filter(([w]) => ws.includes(w)),
      css: google(`${name.replace(/ /g, "+")}${ws.length > 1 ? `:wght@${ws.join(";")}` : ""}`),
    }),
  ),
];

export const FONT_GROUPS: FontGroup[] = ["산세리프", "세리프", "필기체"];
export const FONT_LANGS: FontLang[] = ["한글", "영문"];

export const fontOf = (id: FontId): FontDef => FONTS.find((f) => f.id === id) ?? FONTS[0];

/** 글꼴에 없는 두께면 가장 가까운 두께로 (D28) */
export function nearestWeight(id: FontId, w: number): number {
  return fontOf(id).weights.reduce((best, [fw]) => (Math.abs(fw - w) < Math.abs(best - w) ? fw : best), 400);
}

const loaded = new Set<FontId>();

/** 이 글꼴의 CSS를 한 번만 붙여요 */
export function ensureFont(id: FontId) {
  if (typeof document === "undefined" || loaded.has(id)) return;
  loaded.add(id);
  const f = fontOf(id);
  if (f.css) {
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
  [16, "작게"],
  [24, "보통"],
  [36, "크게"],
  [56, "제목"],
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
];

export const NOTE_COLORS: [string, string][] = [
  ["#FFF3A3", "노랑"],
  ["#FFD6E0", "분홍"],
  ["#FFE0B8", "살구"],
  ["#D9F5C5", "연두"],
  ["#CDEBFF", "하늘"],
  ["#E6DBFF", "보라"],
];

export const DEFAULT_TEXT_STYLE: TextStyle = {
  font: "pretendard",
  weight: 400,
  size: 24,
  color: "#171717",
  align: "left",
};
