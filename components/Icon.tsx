// 회색 선 아이콘 한 벌 (D127). 이모지 대신 화면의 모든 버튼 · 안내가 같이 써요.
// 색은 옆 글자 색을, 크기는 옆 글자 크기를 그대로 따라가요. 보드에 붙이는 스티커 · 도장은 꾸미는 재료라서 이모지 그대로예요.

import { Fragment, type ReactNode } from "react";
import { REPICK_PATHS, type RepickIconName } from "./RepickIcon";

const ROUND = "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z";
const STAR = "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z";
const PATHS = {
  // 자료 종류
  all: "M12 3.5 3.5 8l8.5 4.5L20.5 8zM3.5 12l8.5 4.5 8.5-4.5M3.5 16l8.5 4.5 8.5-4.5",
  ref: "M6.5 4h11v16.5L12 16.5l-5.5 4z",
  confirm: "M4 20l1-4.5L16.5 4 20 7.5 8.5 19zM14 6.5l3.5 3.5",
  /** 시안 표시 (자료 종류): 틈이 있는 틀 + 레이아웃 칸 */
  draft: "M6 3H5.5Q3 3 3 5.5V18.5Q3 21 5.5 21H18.5Q21 21 21 18.5V5.5Q21 3 18.5 3H18M9 3H10.5M13.5 3H15M3 9h18M10 9v12M13.5 13h4m-4 3.5h2",
  final: "M5.5 21V4.5c4.5-2.5 8 2.5 13 0v9c-5 2.5-8.5-2.5-13 0",
  doc: "M6 3.5h8L18.5 8v12.5H6zM14 3.5V8h4.5M9 12.5h6.5M9 16.5h6.5",
  // 보기
  grid: "M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z",
  tidy: "M3.5 4.5h4.5v5H3.5zM3.5 14.5h4.5v5H3.5zM11 7h5M11 17h5M14 4.5 16.5 7 14 9.5M14 14.5l2.5 2.5-2.5 2.5M20 4.5v5M20 14.5v5",
  rows: "M4 4.5h16v6H4zM4 13.5h16v6H4z",
  book: "M4 9.5h16v10.5H4zM6 6.5h12M8 3.5h8",
  board: "M4 4.5h16v11.5H4zM7 7.5h4.5v5H7zM14.5 8h2.5M14.5 11.5h2.5M8.5 20.5 10.5 16M15.5 20.5 13.5 16",
  cal: "M4.5 5.5h15v15h-15zM4.5 10h15M8.5 3v4.5M15.5 3v4.5",
  chart: "M4 6h9M8 12h10M6 18h7",
  focus: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5",
  check: "M5 12.5l4.5 4.5L19 7.5", // ✓ 완료
  fill: "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M8.5 8.5h7v7h-7z", // 틀에 꽉 채우기
  filmCan: "M1.8 6H11.2M1.8 21H11.2M2.8 6V21M10.2 6V21M6.5 6V3M10.2 9H22V18H10.2M14 13.5h.01M18 13.5h.01", // 필름통: 통에서 필름이 나오는 모양 (홈 줄 보기와 같게)
  film: "M4 5h16v14H4zM8 5v14M16 5v14M4 9.5h4M4 14.5h4M16 9.5h4M16 14.5h4",
  read: "M12 6.5c-2-1.5-5-2-8.5-2V18c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2V4.5c-3.5 0-6.5.5-8.5 2zM12 6.5V20",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6v.01M4.5 12v.01M4.5 18v.01",
  // 하는 일
  select: "M4.5 4.5h15v15h-15zM8.3 12.2l2.6 2.6 4.8-5.2",
  edit: "M11 5H4.5v14.5H19V13M9 15l.6-3.2L17.6 3.8 20.2 6.4 12.2 14.4z",
  write: "M4 20.5h16M7 16l.6-3.4L16 4.2 18.8 7 10.4 15.4z",
  memo: "M4.5 4.5h15v10l-5 5h-10zM19.5 14.5h-5v5M8 9h8M8 12.5h4",
  trash: "M4.5 6.5h15M9.5 6.5v-3h5v3M6.5 6.5l1 14h9l1-14M10.5 10.5v6M13.5 10.5v6",
  eye: "M2.7 12C3.7 9.2 7 5 12 5s8.3 4.2 9.3 7c-1 2.8-4.3 7-9.3 7s-8.3-4.2-9.3-7zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z",
  eyeOff: "M4 4l16 16M9.8 5.3A9.6 9.6 0 0 1 12 5c5 0 8.3 4.2 9.3 7a12 12 0 0 1-2.6 3.9M6.3 7.2A12.6 12.6 0 0 0 2.7 12c1 2.8 4.3 7 9.3 7a9.3 9.3 0 0 0 4.4-1.1M10 10a2.8 2.8 0 0 0 4 4",
  tag: "M3.5 4.5v7l9 9 7.5-7.5-9-8.5zM7.8 8.5v.01",
  /** 🎀 노트 꾸미기 (D294): 비스듬한 테이프 한 조각 */
  tape: "M3.5 10 18 5.5l2.5 8.5L6 18.5zM8.7 8.6l2.4 8.4M13.6 7.1l2.4 8.4",
  pin: "M8.5 3.5h7M9.5 3.5v6L6.5 13v1.5h11V13l-3-3.5v-6M12 14.5v6",
  star: STAR,
  starOn: STAR,
  search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3 20 20",
  mind: "M8.5 9.5h7v5h-7zM8.5 12H6V6H3.5M6 12v6H3.5M15.5 12H18V6h2.5M18 12v6h2.5",
  treeH: "M3.5 9h5v6h-5zM15.5 3.5h5v5h-5zM15.5 15.5h5v5h-5zM8.5 12H12M15.5 6H12v12h3.5",
  grid2: "M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16",
  time: "M3 7h18M7 5v4M13 5v4M19 5v4M4 12h6v3H4zM10 17h8v3h-8z",
  collage: "M4.5 6.5l8-2 2 8-8 2zM12 13l7.5-1.5 1.5 7.5-7.5 1.5zM5 17l5 3",
  herring: "M3.5 5.5l5-2 2.5 6-5 2zM13 4.5l5-2 2.5 6-5 2zM6.5 14.5l5-2 2.5 6-5 2zM16 13.5l4-1.6",
  treeV: "M9 3.5h6v5H9zM3.5 15.5h5v5h-5zM15.5 15.5h5v5h-5zM12 8.5V12M6 15.5V12h12v3.5",
  gallery: "M4 4h7v10H4zM14 4h6v5h-6zM14 12h6v8h-6zM4 17h7v3H4z",
  next: "M9 5l7 7-7 7",
  prev: "M15 5l-7 7 7 7",
  folder: "M3.5 5h6l2.5 2.5h8.5v12h-17z",
  link: "M9.5 14.5l5-5M11 7l2.3-2.3a4.2 4.2 0 0 1 6 6L17 13M13 17l-2.3 2.3a4.2 4.2 0 0 1-6-6L7 11",
  unlink: "M10 8L14 4A4.243 4.243 0 0 1 20 10L16 14M8 10L4 14A4.243 4.243 0 0 0 10 20L14 16M4 4L20 20", // 링크 해제: 리픽 링크 아이콘 + 사선
  float: "M9 4.5h10.5V15H9zM15 15v4.5H4.5V9H9", // 창으로 떼기
  dock: "M4 4.5h16v15H4zM14.5 4.5v15M6.5 12h5M9.5 9.5 12 12l-2.5 2.5", // 오른쪽에 붙이기
  download: "M12 2V14M7 9L12 14L17 9M3 15V20H21V15", // 파일로 저장
  down: "M12 4v11.5M7.5 11l4.5 4.5 4.5-4.5M4.5 20h15",
  box: "M12 4v11.5M7.5 11l4.5 4.5 4.5-4.5M4.5 15.5v4.5h15v-4.5",
  inbox: "M12 15.5V4M7.5 8.5 12 4l4.5 4.5M4.5 15.5v4.5h15v-4.5",
  clip: "M8.5 5H5.5v15.5h13V5h-3M8.5 3.5h7v3.5h-7z",
  move: "M3.5 12V5h6L12 7.5h8.5v12h-17V17M3.5 14.5H14M11 11.5l3 3-3 3",
  out: "M3.5 5h6l2.5 2.5h8.5v12h-17zM9 13.5h6",
  share: "M12 3.5v11M8 7.5l4-4 4 4M5.5 11v8.5h13V11", // 💬 공유 (카톡 등)
  copy: "M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4",
  lasso: "M7.5 15.5C5 14.6 3.5 12.7 3.5 10.5 3.5 6.9 7.3 4 12 4s8.5 2.9 8.5 6.5S16.7 17 12 17c-.9 0-1.7-.1-2.5-.3M9.5 16.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM7 18.5c.3 1 0 2-1 2.5",
  wand: "M4.5 19.5 14 10M16.5 3.5v3M16.5 12v2.5M11.5 8h2M19 8h2M13.5 5l1 1M19.5 5l-1 1M19.5 11.5l-1-1",
  parts: "M4 4h7v7H4zM16.5 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM7.5 13.5l4 7h-8zM13.5 13.5h6.5V20h-6.5z",
  palette: "M12 3.5a8.5 8.5 0 1 0 0 17c1.5 0 2-1 1.5-2.2-.6-1.5.3-2.8 2-2.8h2c2 0 3-1.3 3-3.5 0-4.7-3.8-8.5-8.5-8.5zM8 11v.01M11 7.5v.01M15.5 8.5v.01",
  smile: `${ROUND}M8.5 14c.8 1.4 2 2.2 3.5 2.2s2.7-.8 3.5-2.2M9 9.8v.01M15 9.8v.01`,
  /** 스포이드: 고무 손잡이 · 목 · 유리관 · 물방울. 연필과 헷갈리지 않게 손잡이와 물방울은 칠해요 (D395) */
  drop: "M12.2 4.7 18.7 11.2M13.9 6.4 8.8 11.5 8.1 15.3 11.9 14.6 17 9.5",
  text: "M5 7V4.5h14V7M12 4.5v15M9 19.5h6",
  size: "M4 8.5h16v7H4zM8 8.5V12M12 8.5V12M16 8.5V12",
  keys: "M3.5 6.5h17v11h-17zM7 10v.01M10.3 10v.01M13.7 10v.01M17 10v.01M8 14h8",
  // 안내 · 사람
  image: "M4 4.5h16v15H4zM4 16l4.5-4.5 4 4L15 13l5 4.5M15.5 8.5v.01",
  camera: "M3.5 7.5h4L9.5 5h5l2 2.5h4v12h-17zM12 10a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z",
  clock: `${ROUND}M12 7.5V12l3 2`,
  ok: `${ROUND}M8.3 12.2l2.6 2.6 4.8-5.2`,
  help: `${ROUND}M9.5 9.7a2.5 2.5 0 1 1 3.7 2.2c-.8.4-1.2.9-1.2 1.7M12 16.5v.01`,
  news: "M4 10v4h2.5L16 18.5v-13L6.5 10zM8 14.5 9.5 20H12l-1.3-4M19 9.5v5", // 새 소식 (확성기)
  info: `${ROUND}M12 11v5.5M12 7.5v.01`,
  infoItalic: `${ROUND}M11.2 10.8h1.5l-1.3 5c-.15.55.2.8.7.6l.7-.3M13.1 7.6v.01`, // 필기체 i (자료 정보, D183)
  globe: `${ROUND}M3.5 12h17M12 3.5c-5 5-5 12 0 17 5-5 5-12 0-17z`,
  bulb: "M9 17.5h6M10 20.5h4M9 17.5c0-2.5-3-3.5-3-7.5a6 6 0 0 1 12 0c0 4-3 5-3 7.5",
  gift: "M4 8h16v4H4zM5.5 12v8.5h13V12M12 8v12.5M12 8C9 8 7 6.5 8 4.8S11.5 4.5 12 8c.5-3.5 3-4.9 4-3.2S15 8 12 8z",
  chat: "M4 4.5h16v12h-9l-4 4v-4H4z",
  lock: "M5.5 10.5h13v10h-13zM8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3",
  person: "M12 4a3.7 3.7 0 1 0 0 7.4A3.7 3.7 0 0 0 12 4zM5 20.5c0-4 3-6.5 7-6.5s7 2.5 7 6.5",
  people: "M9 4.5a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6zM3 20c0-3.6 2.5-6 6-6s6 2.4 6 6M15.5 4.8a3.3 3.3 0 0 1 0 6M17.5 14.5c2.2.8 3.5 2.8 3.5 5.5",
  place: "M5 20.5v-17h9v17M14 9h5v11.5M3 20.5h18M8 7.5h3M8 11.5h3M8 15.5h3",
  mail: "M3.5 5.5h17v13h-17zM3.5 6.5l8.5 7 8.5-7",
  // 크게 보기 (D199)
  close: "M6 6l12 12M18 6 6 18",
  menu: "M4 7h16M4 12h16M4 17h16", // ☰ 폰 맨 위 메뉴
  plus: "M12 5v14M5 12h14",
  external: "M7 17 17 7M9 7h8v8", // ↗ 새 탭으로 열려요 (D405)
  minus: "M5 12h14",
  up: "M12 19V5M5.5 11.5 12 5l6.5 6.5", // 맨 위로
  layoutSide: "M3.5 5h17v14h-17zM14.5 5v14",
  layoutBottom: "M3.5 5h17v14h-17zM3.5 14.5h17",
  retry: "M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v4.5H15",
  // 꾸밈 편집 (피그마 · 일러스트레이터 모양을 따라요)
  flipH: "M9.5 6v12h-6zM14.5 6v12h6zM12 3v2M12 8v2.5M12 13.5v2.5M12 19v2", // 좌우 반전: 점선 세로축 + 마주 보는 삼각형
  flipV: "M6 9.5h12V3.5zM6 14.5h12v6zM3 12h2M8 12h2.5M13.5 12h2.5M19 12h2", // 상하 반전: 점선 가로축 + 마주 보는 삼각형
  turn: "M4.5 10.5h9v9h-9zM10 4.5c5 0 9.5 3.5 9.5 9M17 11.5l2.5 2 2.2-2.6", // 90° 돌리기: 네모 + 시계 방향 화살표
  reset: "M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4v4.5H9", // 원래대로: 반시계 방향 화살표
  home: "M4 11 12 4l8 7v9h-5.5v-6h-5v6H4z", // 🏠 홈 (왼쪽 메뉴 · 아래 탭, 2026-12-25)
  dotsV: "M12 5a1.2 1.2 0 1 0 0 2.4a1.2 1.2 0 1 0 0-2.4M12 10.8a1.2 1.2 0 1 0 0 2.4a1.2 1.2 0 1 0 0-2.4M12 16.6a1.2 1.2 0 1 0 0 2.4a1.2 1.2 0 1 0 0-2.4M12 6.2h.01M12 12h.01M12 17.8h.01", // ⋮ 카드 더보기
  dots: "M5 12a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0M10.8 12a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0M16.6 12a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0M6.2 12h.01M12 12h.01M17.8 12h.01", // ⋯ 더 보기
  phone: "M8.5 3.5 10 8 7.8 9.8a12 12 0 0 0 6.4 6.4L16 14l4.5 1.5v3.2a2 2 0 0 1-2.2 1.9C10.5 20 4 13.5 3.4 5.7a2 2 0 0 1 1.9-2.2z",
} as const;
export type IconName = keyof typeof PATHS;
const DROP_FILL = "M13.5 6.1 16.5 3.1A2.9 2.9 0 0 1 20.3 6.9L17.3 9.9zM5 16.6C3.9 18 3.2 18.9 3.2 19.8a1.8 1.8 0 0 0 3.6 0C6.8 18.9 6.1 18 5 16.6z";

/** 선 아이콘 하나. 크게 쓰려면 className에 글자 크기(text-4xl)를 줘요 */
/** 🎨 리픽 아이콘 묶음으로 그림만 바꿔요 (D188) — 이름은 그대로, 모든 화면이 같은 선으로. 짝이 없거나 사용자가 고른 것(★ · 가리기 · 필기체 i · 책갈피)은 예전 그림 */
const SWAP: Partial<Record<string, RepickIconName>> = {
  all: "all",
  draft: "draft",
  final: "final",
  doc: "document",
  grid: "grid",
  tidy: "auto-layout",
  rows: "rows",
  board: "board",
  cal: "calendar",
  list: "list",
  select: "select",
  edit: "edit",
  write: "edit",
  memo: "memo",
  trash: "delete",
  eye: "preview",
  tag: "tag",
  pin: "pin",
  star: "favorite",
  search: "search",
  next: "chevron-right",
  prev: "chevron-left",
  down: "chevron-down",
  folder: "folder",
  link: "link",
  box: "archive",
  inbox: "upload",
  clip: "attachment",
  move: "move",
  copy: "copy",
  palette: "palette",
  text: "text",
  image: "image",
  clock: "clock",
  ok: "check",
  help: "help",
  info: "info",
  chat: "comment",
  lock: "lock",
  person: "user",
  people: "team",
  read: "guide",
  camera: "capture",
};

/** thin: 작은 안내 글(12px) 앞에 다는 아이콘. 글씨 획과 굵기를 맞춰요 (2026-12-27 사용자) */
export default function Icon({ name, className = "", thin = false }: { name: IconName; className?: string; thin?: boolean }) {
  return (
    <svg
      aria-hidden
      data-icon={name}
      viewBox="0 0 24 24"
      fill={name === "starOn" ? "currentColor" : "none"}
      stroke="currentColor"
      style={{ strokeWidth: thin ? "1.1px" : "clamp(1.5px, 0.08em, 2px)" }} // 작아져도 1.5px보다 가늘어지지 않게 (D332)
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`inline-block h-[1.15em] w-[1.15em] shrink-0 align-[-0.2em] ${className}`}
    >
      <path vectorEffect="non-scaling-stroke" d={SWAP[name] ? REPICK_PATHS[SWAP[name]] : PATHS[name]} />
      {name === "drop" && <path vectorEffect="non-scaling-stroke" fill="currentColor" strokeWidth="1" d={DROP_FILL} />}
    </svg>
  );
}

/** 글 속의 [:이름:]을 아이콘으로 바꿔요. 예: "[:memo:] 메모" (메뉴 · 도움말처럼 글이 목록에 들어 있는 곳) */
export function IconText({ children }: { children: string }): ReactNode {
  return children.split(/\[:(\w+):\]/).map((part, i) => (i % 2 && part in PATHS ? <Icon key={i} name={part as IconName} thin={part === "help"} /> : <Fragment key={i}>{part}</Fragment>));
}
/** 아이콘 자리를 뺀 글만 (화면을 읽어 주는 이름 · 고르기 목록용) */
export const plainText = (s: string) => s.replace(/\[:\w+:\]\s*/g, "");
