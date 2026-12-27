// 🎨 팔레트 이름 추천 (slices S40 · decisions D73): 분위기 + 톤, 두 마디로 짧게 (사용자가 고름)
// 예: "산뜻한 파스텔" · "강렬한 비비드" · "내추럴 어스톤" · "블루 톤온톤" · "모던 모노톤"
// 브라우저 안에서 정해진 표로만 지어요 (AI·서버 없음)
import { hexToRgb, rgbToHsv } from "./color";

type Tone = "light" | "vivid" | "deep" | "muted"; // 연한 · 쨍한 · 깊은 · 차분한
type Family = "red" | "orange" | "yellow" | "green" | "teal" | "blue" | "purple" | "pink" | "gray";

const COLOR: Record<Family, string> = {
  red: "레드",
  orange: "오렌지",
  yellow: "옐로",
  green: "그린",
  teal: "민트",
  blue: "블루",
  purple: "퍼플",
  pink: "핑크",
  gray: "그레이",
};
const TONE: Record<Tone, string> = { light: "파스텔", vivid: "비비드", deep: "딥톤", muted: "뮤트톤" };
/** 여러 색깔일 때의 분위기: 따뜻한 색끼리 · 차가운 색끼리 · 섞임 */
const MOOD: Record<Tone, { warm: string; cool: string; both: string }> = {
  light: { warm: "포근한", cool: "맑은", both: "산뜻한" },
  vivid: { warm: "강렬한", cool: "시원한", both: "경쾌한" },
  deep: { warm: "따뜻한", cool: "시원한", both: "클래식" },
  muted: { warm: "따뜻한", cool: "차분한", both: "빈티지" },
};
const WARM: Family[] = ["red", "orange", "yellow", "pink"];
const EARTH: Family[] = ["red", "orange", "yellow", "green"]; // 흙 · 나무 · 풀 색

type Look = { family: Family; tone: Tone };

function lookAt(hex: string): Look {
  const { h, s, v } = rgbToHsv(hexToRgb(hex));
  if (s < 9 || v < 12) return { family: "gray", tone: v >= 85 ? "light" : v < 45 ? "deep" : "muted" };
  const family: Family =
    h < 14 || h >= 346 ? "red" : h < 42 ? "orange" : h < 68 ? "yellow" : h < 155 ? "green" : h < 192 ? "teal" : h < 252 ? "blue" : h < 292 ? "purple" : "pink";
  const pale = EARTH.includes(family) ? 88 : 82; // 베이지 · 올리브는 조금 밝아도 차분한 색으로 봐요
  const tone: Tone = v < 50 ? "deep" : s >= 55 ? (v < 68 ? "deep" : "vivid") : v >= pale ? "light" : "muted";
  return { family, tone };
}

/** 많이 나온 순서 (같으면 먼저 담은 순서) */
function ranked<T>(list: T[]): T[] {
  const n = new Map<T, number>();
  for (const x of list) n.set(x, (n.get(x) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([x]) => x);
}

function nameFor(looks: Look[]): string {
  const hued = looks.filter((l) => l.family !== "gray");
  const grays = looks.filter((l) => l.family === "gray");

  if (!hued.length) {
    const tones = ranked(grays.map((l) => l.tone));
    if (tones.length > 1) return "모던 모노톤";
    return tones[0] === "light" ? "깨끗한 화이트" : tones[0] === "deep" ? "시크한 블랙" : "차분한 그레이";
  }

  const families = ranked(hued.map((l) => l.family));
  const tones = ranked(hued.map((l) => l.tone));
  const tone = tones[0];
  const tail = tone === "muted" && families.every((f) => EARTH.includes(f)) ? "어스톤" : TONE[tone];

  if (families.length === 1) {
    const color = COLOR[families[0]];
    if (grays.length >= 2 && grays.length > hued.length) return `모노톤 + ${color}`; // 포인트 색 하나
    if (tones.length > 1) return `${color} 톤온톤`;
    if (families[0] === "orange" && tone !== "vivid") return tone === "light" ? "베이지 파스텔" : tone === "deep" ? "브라운 딥톤" : "베이지 어스톤";
    return `${color} ${tail}`;
  }
  if (families.length >= 4 && (tone === "light" || tone === "vivid")) return `컬러풀 ${tail}`;
  if (families.length >= 4) return `레트로 ${tail}`;
  if (tail === "어스톤") return "내추럴 어스톤";
  const warm = families.filter((f) => WARM.includes(f)).length;
  return `${MOOD[tone][warm === families.length ? "warm" : warm === 0 ? "cool" : "both"]} ${tail}`;
}

/** 담은 색들에 어울리는 이름. taken = 이미 쓰는 이름 (겹치면 뒤에 숫자) */
export function paletteName(colors: string[], taken: string[] = []): string {
  if (!colors.length) return "새 팔레트";
  const name = nameFor(colors.map(lookAt));
  let out = name;
  for (let i = 2; taken.includes(out); i++) out = `${name} ${i}`;
  return out;
}

/** 예전 자동 이름 ("딥 그린" · "차콜"). 저장된 보드에서 자동 이름인지 알아볼 때만 써요. 새 이름은 lib/colorNames.ts */
export function oldColorName(hex: string): string {
  const { family, tone } = lookAt(hex);
  if (family === "gray") return tone === "light" ? "화이트" : tone === "deep" ? "차콜" : "그레이";
  if (family === "orange" && tone === "light") return "크림";
  if (family === "orange" && tone === "deep") return "브라운";
  if (family === "yellow" && tone === "light") return "아이보리";
  const head = tone === "light" ? "라이트 " : tone === "deep" ? "딥 " : tone === "muted" ? "소프트 " : "";
  return head + COLOR[family];
}
