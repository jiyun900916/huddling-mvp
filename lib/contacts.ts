// 💬 다른 연락 수단 · 🔗 공유 공간 (D224)
// 주소를 붙여 넣으면 어느 서비스인지 알아봐요. 목록에 없으면 "기타"(연락) · "링크"(공유)
// 공식 로고는 안 써요 — 리픽 아이콘 + 서비스 이름 글자만 (깔끔하게 · 상표 규칙)

/** 사람마다 연락 수단 하나: 주소면 누르면 열리고, 아이디면 누르면 복사돼요 */
export interface Contact {
  kind: string; // MESSENGERS의 key · "etc"
  value: string; // 주소 또는 아이디
  label?: string; // 기타일 때 직접 적은 이름 (예: 회사 메신저)
}
/** 프로젝트마다 공유 공간 하나 (웹하드 · 피그마 · 노션 …) — 비밀번호는 저장하지 않아요 */
export interface Share {
  url: string;
  name?: string; // 직접 단 이름표 (예: 최종 시안 피그마). 없으면 서비스 이름
}

export const CONTACTS_MAX = 4; // 한 사람당
export const SHARES_MAX = 5; // 한 프로젝트당
export const CONTACT_LEN = 200;
export const SHARE_NAME_LEN = 30;

export const MESSENGERS: { key: string; name: string; short: string; hosts: string[] }[] = [
  { key: "kakao", name: "카카오톡", short: "카톡", hosts: ["open.kakao.com", "pf.kakao.com", "qr.kakao.com"] },
  { key: "slack", name: "슬랙", short: "슬랙", hosts: ["slack.com"] },
  { key: "discord", name: "디스코드", short: "디스코드", hosts: ["discord.gg", "discord.com"] },
  { key: "teams", name: "팀즈", short: "팀즈", hosts: ["teams.microsoft.com", "teams.live.com"] },
  { key: "jandi", name: "잔디", short: "잔디", hosts: ["jandi.com"] },
  { key: "telegram", name: "텔레그램", short: "텔레그램", hosts: ["t.me", "telegram.me"] },
  { key: "line", name: "라인", short: "라인", hosts: ["line.me"] },
  { key: "instagram", name: "인스타그램", short: "인스타", hosts: ["instagram.com", "ig.me"] },
  { key: "etc", name: "기타", short: "기타", hosts: [] },
];

const PLACES: [string, string[], string?][] = [
  ["피그마", ["figma.com"]],
  ["캔바", ["canva.com"]],
  ["미로", ["miro.com"]],
  ["비핸스", ["behance.net"]],
  ["제플린", ["zeplin.io"]],
  ["어도비", ["adobe.com"]],
  ["노션", ["notion.so", "notion.site"]],
  ["구글 시트", ["docs.google.com"], "/spreadsheets"],
  ["구글 슬라이드", ["docs.google.com"], "/presentation"],
  ["구글 문서", ["docs.google.com"]],
  ["구글 드라이브", ["drive.google.com"]],
  ["드롭박스", ["dropbox.com", "db.tt"]],
  ["네이버 MYBOX", ["mybox.naver.com"]],
  ["원드라이브", ["onedrive.live.com", "1drv.ms", "sharepoint.com"]],
  ["위트랜스퍼", ["wetransfer.com", "we.tl"]],
];

/** 주소처럼 생겼으면 https://를 붙여 열 수 있는 주소로. 아니면 null (javascript: 같은 건 절대 안 열어요) */
export function linkOf(raw: string): URL | null {
  const s = raw.trim();
  if (!s || /\s/.test(s)) return null;
  const withScheme = /^https?:\/\//i.test(s) ? s : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(s) ? `https://${s}` : "";
  if (!withScheme) return null;
  try {
    const u = new URL(withScheme);
    return u.protocol === "https:" || u.protocol === "http:" ? u : null;
  } catch {
    return null;
  }
}

const on = (host: string, list: string[]) => list.some((h) => host === h || host.endsWith(`.${h}`));

/** 주소로 메신저 알아보기 — 못 알아보면 undefined */
export function messengerOf(raw: string): string | undefined {
  const u = linkOf(raw);
  return u ? MESSENGERS.find((m) => on(u.hostname, m.hosts))?.key : undefined;
}

/** 연락 수단 이름 (짧게): 카톡 · 슬랙 · 기타면 직접 적은 이름 */
export function contactName(c: Contact): string {
  if (c.kind === "etc") return c.label?.trim() || "기타";
  return MESSENGERS.find((m) => m.key === c.kind)?.short ?? "기타";
}

/** 공유 주소가 어느 서비스인지: 피그마 · 노션 · 구글 드라이브 … 못 알아보면 "링크" */
export function placeOf(raw: string): string {
  const u = linkOf(raw);
  if (!u) return "링크";
  const hit = PLACES.find(([, hosts, path]) => on(u.hostname, hosts) && (!path || u.pathname.startsWith(path)));
  return hit?.[0] ?? (on(u.hostname, ["naver.com"]) ? "네이버" : "링크");
}

/** 저장 전에 정리: 빈 줄 · 넘치는 것 빼기 */
export function cleanContacts(list: Contact[] | undefined): Contact[] {
  return (list ?? [])
    .map((c) => {
      const value = c.value.trim().slice(0, CONTACT_LEN);
      const kind = MESSENGERS.some((m) => m.key === c.kind) ? c.kind : "etc";
      const label = kind === "etc" ? (c.label ?? "").trim().slice(0, 12) : "";
      return { kind, value, ...(label ? { label } : {}) };
    })
    .filter((c) => c.value)
    .slice(0, CONTACTS_MAX);
}
export function cleanShares(list: Share[] | undefined): Share[] {
  return (list ?? [])
    .map((s) => {
      const u = linkOf(s.url);
      const name = (s.name ?? "").trim().slice(0, SHARE_NAME_LEN);
      return u ? { url: u.href.slice(0, 500), ...(name ? { name } : {}) } : null;
    })
    .filter((s): s is Share => !!s)
    .slice(0, SHARES_MAX);
}
