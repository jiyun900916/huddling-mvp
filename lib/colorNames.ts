// 🎨 색 하나의 자동 이름: 미술 · 디자인에서 쓰는 말로 (2026-12-27 사용자 "지금 이름표로")
// - 색 코드와 눈으로 볼 때 가장 가까운 이름을 골라요 (CIEDE2000: 사람 눈에 맞춘 색 차이 계산)
// - 대표 색 코드는 책 · 물감 회사마다 조금씩 달라서 [가정]. KS · 팬톤 표를 옮긴 것이 아니에요
// - 브라우저 안에서 표로만 골라요 (AI · 서버 없음). 이름을 더할 때는 "이름RRGGBB"를 띄어쓰기로 이어 적어요
import { oldColorName } from "./paletteName";

const TABLE = `
  버밀리언E34234 스칼렛F0321E 크림슨C8193C 카민960018 카드뮴 레드D81E2C 버건디6D1027 와인722F37 마룬7A1518 옥스블러드4A1012 루비9B1B30 브릭 레드9C3F2E 러스트A8441C 테라코타C96F53 코랄FF7F5C 살몬FA8F7E
  마젠타D6258F 푸시아C64BB0 핫 핑크FF5FA8 로즈E0607E 더스티 로즈BE8485 베이비 핑크F6C9CF 블러시EBC3B8 모브B08AA5 피치FFCBA4 애프리콧F7B587 샴페인F1DDC0
  번트 오렌지C8571B 탠저린F28A1E 퍼시먼E8662A 앰버F9B51B 코퍼B06F42 브론즈8F6A3A
  로 시에나C7873F 번트 시에나9A4B2C 로 엄버7C6245 번트 엄버5E3426 세피아6B4A2B 옐로 오커C9962F 체스트넛7C4030 마호가니5A2119 초콜릿47271B 에스프레소2E1C15 월넛5D4632 모카8D6E5A 카멜BE9562 탠D0B08A 토프8A7D72 샌드D9C6A5 베이지E8DAC2 에크루CFC3A0
  머스터드D3A21D 사프란F2BE2E 카드뮴 옐로FFD21A 레몬 옐로FBEF4A 네이플스 옐로F6DC83 골드C9A53A 버터FAEDB0 크림FBEFD9 아이보리FAF4E1 에그셸F0EAD9 리넨F6EBE0
  올리브6F7430 올리브 드랩474A22 카키A09A6A 모스 그린7F8C50 샙 그린4E7A2C 세이지9CAB8C 피스타치오A9CB7C 샤르트뢰즈C3DB2E 라임8FD02E 셀라돈B4DCC0 민트9FE3CB 에메랄드2FA874 제이드1C8F68 비리디언3A7D6B 유칼립투스7C9F91 헌터 그린35593B 포레스트 그린24502F 보틀 그린1A3A2D
  틸0F7C7C 터콰이즈3CC8C0 아쿠아마린8CE8DC 페트롤 블루1E4B57 피콕 블루08708A 시안19B5DE 세룰리안2C82BE 스카이 블루86C5EA 파우더 블루B4CEDD 아이스 블루E1EFF5 코발트 블루1549AC 사파이어1F57B8 울트라마린2B2EA6 로열 블루3F64DE 일렉트릭 블루2F6BFF 프러시안 블루14324F 네이비1E2C52 미드나이트 블루141C33 인디고343B7C 데님44698F 슬레이트60717F
  라벤더BBAEE0 라일락CDA9D2 위스테리아9C86C6 애머시스트9560C4 바이올렛6B36A8 플럼6A2E58 에그플랜트3A2038
  화이트FFFFFF 스노F6F8FA 오프화이트F5F2EC 펄 그레이DDDDDA 실버C3C6CA 애시 그레이AEB2AE 쿨 그레이8B929B 웜 그레이9B928A 뉴트럴 그레이808080 스틸 그레이66707A 그래파이트4C4E51 페인즈 그레이43505D 건메탈343D44 차콜35373A 램프 블랙242527 제트 블랙0E0F11
`;

type Lab = [number, number, number];
export const COLOR_NAMES: { name: string; hex: string }[] = [...TABLE.matchAll(/([가-힣][가-힣 ]*?)([0-9A-F]{6})(?=\s|$)/g)].map((m) => ({ name: m[1].trim(), hex: `#${m[2]}` }));

const lab = (h: string): Lab => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92;
  }), f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const R = Math.PI / 180;
function diff([L1, a1, b1]: Lab, [L2, a2, b2]: Lab): number {
  const C = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, G = 0.5 * (1 - Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7))), p1 = a1 * (1 + G), p2 = a2 * (1 + G), c1 = Math.hypot(p1, b1), c2 = Math.hypot(p2, b2), hue = (a: number, b: number) => (a || b ? (Math.atan2(b, a) / R + 360) % 360 : 0), h1 = hue(p1, b1), h2 = hue(p2, b2);
  let d = c1 * c2 ? h2 - h1 : 0; if (d > 180) d -= 360; else if (d < -180) d += 360;
  const dH = 2 * Math.sqrt(c1 * c2) * Math.sin((d / 2) * R), Lm = (L1 + L2) / 2, Cm = (c1 + c2) / 2, s = h1 + h2, H = !(c1 * c2) ? s : Math.abs(h1 - h2) <= 180 ? s / 2 : s < 360 ? (s + 360) / 2 : (s - 360) / 2;
  const t = 1 - 0.17 * Math.cos((H - 30) * R) + 0.24 * Math.cos(2 * H * R) + 0.32 * Math.cos((3 * H + 6) * R) - 0.2 * Math.cos((4 * H - 63) * R), SL = 1 + (0.015 * (Lm - 50) ** 2) / Math.sqrt(20 + (Lm - 50) ** 2), SC = 1 + 0.045 * Cm, SH = 1 + 0.015 * Cm * t, RT = -2 * Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)) * Math.sin(60 * R * Math.exp(-(((H - 275) / 25) ** 2)));
  const l = (L2 - L1) / SL, c = (c2 - c1) / SC, h = dH / SH; return Math.sqrt(l * l + c * c + h * h + RT * c * h);
}

const LABS = COLOR_NAMES.map((n) => lab(n.hex));
const seen = new Map<string, string>(); // 같은 색은 한 번만 계산

/** 색 코드에 가장 가까운 이름: "보틀 그린" · "번트 시에나" */
export function colorName(hex: string): string {
  const key = hex.slice(0, 7).toUpperCase();
  const known = seen.get(key);
  if (known) return known;
  const v = lab(key);
  let at = 0;
  let best = Infinity;
  LABS.forEach((l, i) => {
    const d = diff(v, l);
    if (d < best) [best, at] = [d, i];
  });
  const name = COLOR_NAMES[at].name;
  seen.set(key, name);
  return name;
}

/** 화면에 보일 이름: 직접 고친 이름은 그대로. 비었거나 예전 자동 이름("딥 그린")이면 지금 자동 이름으로 */
export function shownName(name: string | undefined, hex: string): string {
  return !name?.trim() || name === oldColorName(hex) ? colorName(hex) : name;
}
