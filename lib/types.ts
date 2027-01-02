import type { PickCut } from "./cut";
import type { Mood } from "./mood";
import type { BlendMode, Gradient } from "./gradient";
import type { Effects } from "./effects";
import type { ImageFill } from "./adjust";
import type { Contact, Share } from "./contacts";
// 리픽 데이터 설계도 (decisions D1 · D21 · D25, slices S1)
// 시간은 서버(Supabase)로 옮기기 쉽게 ISO 문자열로 저장해요.

export type PickKind = "link" | "image" | "file"; // file = 📄 서류 (D60)

export interface Pick {
  id: string; // UUID
  kind: PickKind;
  url: string; // 원래 주소 (이미지 픽은 빈 값)
  urlKey: string; // 비교용으로 맞춘 주소 (D3, S8에서 씀)
  siteName: string; // 예: dribbble.com
  memo: string; // 한 줄 메모 (빈 값 가능, D25)
  sourceUrl?: string; // 🔗 사진을 본 페이지 주소 (D405). url은 링크 자료의 것이라 따로 둬요 (중복 찾기 · 열기가 안 섞이게)
  title?: string; // 사이트 제목 (S2, 못 읽으면 빈 값)
  description?: string; // 사이트 설명 (S2·S4 디그 대상)
  thumb?: Blob | null; // 긴 쪽 400px 썸네일 복사본 (S2 · D11). 없으면 사이트 이름 카드로 보여요
  previewAt?: string | null; // 미리보기를 시도한 때 (S2). 없으면 아직 안 해 본 픽
  image?: Blob | null; // 캡처 원본 (S7 · D11 · D195: 긴 쪽 3000px, 아주 긴 세로 캡처는 가로 기준)
  imageHash?: string; // 원래 파일의 SHA-256 지문 (D4, S8에서 씀)
  openCount?: number; // 한 번 눌러 연 횟수 (S3, 다시 찾기 지표)
  lastOpenedAt?: string | null;
  width?: number; // 저장한 원본 크기
  height?: number;
  // 📄 서류 (D60) — kind "file"
  file?: Blob | null; // 원래 파일 그대로
  fileName?: string; // 원래 파일 이름 (내려받을 때 이 이름으로)
  fileType?: string; // MIME (없으면 빈 값)
  fileSize?: number;
  thumbPage?: number; // 📄 PDF 미리보기로 쓰는 쪽 (1부터, 없으면 1) (D61)
  pageCount?: number; // 📄 PDF 전체 쪽 수 (D61)
  docText?: string; // 🔎 문서 속 글자 (D70, 찾기용 · 5만 자까지). 없으면 아직 안 꺼냄, 빈 글이면 꺼낼 게 없음
  lookHash?: string; // 🪞 캡처 생김새 지문: 8×8 색 그림 (D71)
  seen?: string[]; // 👁 사진 속에서 AI가 찾은 낱말 (D202, 파라솔 · 등대 …). 없으면 아직 안 읽음, 빈 칸이면 읽었는데 없음
  hideLook?: boolean; // 🙈 이 서류 미리보기 가리기 (D67) — 화면에서만, 늘 아이콘
  drawerIds: string[]; // 한 픽이 여러 드로어에 있을 수 있어요 (D27)
  chips: string[]; // 나중을 위한 자리 (지금은 비어 있음)
  // 🏷️ 자료 정보 (D53) — 모두 선택
  stage?: PickStage; // 없으면 📌 레퍼런스
  topic?: string; // 📌 어떤 것에 대한 레퍼런스인지 (주제 제목)
  fromName?: string; // ⧉ 다른 프로젝트에서 골라 담았을 때 원래 프로젝트 이름 (D129 · D131)
  fromPick?: string; // 원래 자료의 id (같은 것을 두 번 안 가져오게, D131)
  taskId?: string | null; // ✅ 📅 일정의 어떤 일인지
  stampAt?: string; // 🕒 보여 줄 시간 (고친 컨펌 시간). 없으면 createdAt
  approved?: boolean; // ⭐ 최종본 묶음의 확정본 (D54 · D197: 한 작업에 여러 개 가능)
  tapeShape?: "corners" | "washi" | "sticker" | "ribbon"; // 🎀 노트 꾸미기 (D294 · D295): 꾸밈 종류 · 모양. 없으면 테이프 가운데 한 줄 (corners = 테이프 양쪽 모서리, washi = 마스킹 테이프)
  tapeColor?: string; // 🎀 꾸밈 색: pink · sky · mint · white 또는 내 색 헥스코드(#rrggbb). 없으면 연노랑
  decorPlace?: "corners" | "free"; // 🎀 꾸밈 위치 (D296): 모서리 · 직접 배치. 없으면 가운데
  decorAt?: { x: number; y: number }; // 🎀 직접 배치 자리 — 사진 너비 · 높이에 대한 % (조각 가운데). 없으면 오른쪽 위쯤
  decorScale?: number; // 🎀 꾸밈 크기 배율 (0.5~2.5). 없으면 1
  decorTurn?: number; // 🎀 꾸밈 회전 (도, -179~180) — 모양마다 정한 기본 기울기에 더해요. 없으면 0
  decorFlipX?: boolean; // 🎀 좌우 반전
  decorFlipY?: boolean; // 🎀 상하 반전
  decorSide?: "bottom" | "left" | "right"; // 🎀 가운데일 때 붙는 변. 없으면 위쪽
  decorCorners?: ("tl" | "tr" | "bl" | "br")[]; // 🎀 모서리일 때 붙는 귀퉁이. 없으면 네 귀퉁이 모두
  tapePattern?: "check" | "heart" | "circle" | "band"; // 🎀 종류 안 모양. 없으면 첫 모양 (마스킹 사선 · 스티커 별 · 리본 매듭)
  noTape?: boolean; // 🩹 시안 노트 사진의 테이프를 뗐어요 (D289). 없으면 붙어 있어요
  verName?: string; // 🏷️ 최종본 버전 이름 (D197). 버전 번호 앞에 붙는 이름 (예: 앞 · 뒤 → "리플렛 앞 v5" · "리플렛 뒤 v5". 이어서 오면 같은 번호)
  product?: string; // 🏁 결과물 이름 (D201, 예: 세로 현수막 · 리플렛). 최종본 버전은 같은 일 + 같은 결과물끼리 묶어요. 없으면 메모에서 자동
  changes?: string[]; // ✍️ 바뀐 점 목록 (D55, 컨펌 자료 · 최종본)
  asks?: CheckLine[]; // 📮 받은 수정 요청 (D186) — ○ 남음 / ✓ 처리함 + ↳ 처리 내용
  origin?: SampleOrigin; // 🎁 예시 자료 출처 (D174). 없으면 내가 넣은 자료 · 복사 · 이동 · 백업해도 따라가요
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  emptied?: true; // 🧹 지운 뒤 사진 · 글까지 비웠어요 (D367)
}

/** 🏷️ 자료 종류 (D53): [값, 아이콘 이름(components/Icon.tsx), 이름] */
/** 🎁 예시 자료 출처 (D174): 리픽이 체험용으로 넣은 자료에만 붙어요 */
export interface SampleOrigin {
  sample: string; // 예시 키 (moru · tide …)
  name: string; // 예시 이름 (모루 커피 리뉴얼) — 예시를 지워도 남아요
  file?: string; // 원래 파일 (10.webp · d1.pdf)
  v: number; // 이용 안내 버전
}
export const SAMPLE_POLICY_V = 1;
export const isSampleOrigin = (v: unknown): v is SampleOrigin =>
  typeof v === "object" && v !== null && typeof (v as SampleOrigin).sample === "string" && typeof (v as SampleOrigin).name === "string";

export const PICK_STAGES = [
  ["ref", "ref", "레퍼런스"],
  ["confirm", "draft", "시안"],
  ["final", "final", "최종본"],
] as const;
export type PickStage = (typeof PICK_STAGES)[number][0];
export const TOPIC_MAX = 30;
/** ✓ 처리 기록 한 줄 (D186): 누가 · 언제 적었고, 처리하면 누가 · 언제 · 어떻게 */
export interface CheckLine {
  id: string;
  text: string;
  by: string; // 누가 적었는지 ("나" · "클라이언트" · 직접 쓴 이름)
  at: string; // 언제 적었는지 (ISO)
  due?: string; // 언제까지 원하는지 (YYYY-MM-DD)
  done?: { by: string; at: string; how: string }; // ✓ 처리함 — how = ↳ 어떻게 처리했는지 (빈 값 가능)
}
export const CHECK_BY_LEN = 20;
export const CHANGES_MAX = 20; // ✍️ 바뀐 점 줄 수 (D55) [가정]
export const CHANGE_LEN = 80;

export const OWNER_KINDS = ["개인", "협업"] as const; // D49 (예전 주최·클라이언트·팀 = 협업으로 보여요)
export type OwnerKind = (typeof OWNER_KINDS)[number];

/** 🤝 협업 담당자 한 사람 (D50) */
export interface Person {
  role: string; // 디자인 · 회계 · 대표 …
  name: string;
  confirm?: boolean; // 👑 결정권자 = 최종 컨펌하는 사람
  confirmState?: ConfirmState; // 결정권자의 컨펌 상태 (D226). 없으면 "wait"
  email?: string; // ✉️ (D51)
  phone?: string; // 📞 (D51)
  contacts?: Contact[]; // 💬 다른 연락 수단: 카톡 · 슬랙 · 디스코드 … (D224)
}
/** 컨펌 상태 (D226): 컨펌 전 · 컨펌 중 · 컨펌됨 — 프로젝트 상태와 따로예요 */
export const CONFIRM_STATES = [
  ["wait", "컨펌 전"],
  ["doing", "컨펌 중"],
  ["done", "컨펌됨"],
] as const;
export type ConfirmState = (typeof CONFIRM_STATES)[number][0];
export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
export const PEOPLE_MAX = 12;
export const ROLE_HINTS = ["대표", "기획", "디자인", "개발", "마케팅", "회계", "운영"];

/** 📅 드로어 일정 (D52) — 날짜는 "YYYY-MM-DD" */
export interface DateRange {
  start: string;
  end: string; // 마지막 날 (그날 포함)
}
/** 업무 종류 (D384 · D385): 일정 위 탭과 기본 할 일이 같이 써요 */
export type StepKind = "design" | "plan" | "shoot" | "dev" | "any";
/** 직접 만든 업무는 "w:이름" — 이름이 곧 번호라 프로젝트를 합쳐도 같은 이름끼리 모여요 (D385) */
export type WorkKind = StepKind | `w:${string}`;
export const WORK_LEN = 10;
export const WORKS_MAX = 10; // 직접 만드는 업무 수 [가정]
export interface PlanTask {
  steps?: WorkKind; // 어느 업무인지. 없으면 아직 안 정한 것: 탭은 [전체]에만, 기본 할 일은 디자인 (예전 일정 그대로)
  noSteps?: boolean; // 기본 할 일(시안 → 컨펌 → 최종본)을 안 넣어요 (D363). 예전에 만든 일정은 값이 없어서 그대로예요
  id: string;
  name: string;
  color: string;
  plan: DateRange | null; // ◻ 계획
  actual: DateRange | null; // ■ 실제
}
/** 진행 상태 한 벌 (D157): 프로젝트와 할 일이 같이 써요. 차례는 준비 → 하는 중 → 기다리는 중 → 끝 */
export const WORK_STATES = [
  ["todo", "시작 전"],
  ["doing", "진행 중"],
  ["fixing", "수정 중"],
  ["wrap", "마무리 중"],
  ["review", "검토 중"],
  ["reply", "피드백 대기"],
  ["fix", "수정 필요"],
  ["hold", "보류"],
  ["done", "완료"],
  ["part", "미완성"],
  ["closed", "미완성 마무리"],
] as const;
export type WorkState = (typeof WORK_STATES)[number][0];
/** 할 일의 진행 상황 · 우선순위 (D155) */
export type TodoState = WorkState;
export type TodoRank = "urgent" | "high" | "mid" | "low";
export interface DayCheck {
  id: string;
  text: string;
  done: boolean; // state가 done일 때만 true (예전 할 일은 이것만 있어요)
  state?: TodoState; // 없으면 시작 전
  rank?: TodoRank; // 없으면 보통
  taskId?: string; // 카테고리 = 일정의 일
  work?: WorkKind; // 카테고리 없이 업무 탭에서 적은 할 일 (D385). 카테고리가 있으면 그 일정의 업무를 따라요
  auto?: string; // 자료에서 채운 할 일 (일 id:단계, D156). 고쳤을 때만 저장돼요
  own?: boolean; // 자동으로 채운 것의 진행 상황을 직접 골랐어요
  by?: string; // ✓ 처리 기록 (D186): 누가 지시했는지 (빈 값 = 공란 · 없음 · 모름 · 이름)
  at?: string; // 언제 적었는지 (ISO)
  doneBy?: string; // 누가 처리했는지 (완료로 바꾸면 '나')
  doneAt?: string; // 언제 처리했는지
  how?: string; // ↳ 어떻게 처리했는지
  owner?: string; // 👤 담당자 (D210)
  link?: string; // 🔗 연결된 자료 (pick id, 같은 프로젝트) (D210)
  ask?: { drawer: string; pick: string; line: string; noDue?: boolean }; // 📮 자료 노트의 수정 요청을 할 일에 보여 준 것 (D204). 저장은 그 자료에만 해요
}
export interface Schedule {
  tasks: PlanTask[];
  days: Record<string, DayCheck[]>; // 날짜 → 그날 할 일
  skip?: string[]; // 지운 자동 할 일 (D156)
  noAuto?: boolean; // 자료에서 자동으로 채우기를 껐어요
  works?: string[]; // 🗂 직접 만든 업무 이름 (D385)
}

/** 🎞️ 필름통에 보일 것 — 이름은 늘 보이고, 나머지는 프로젝트마다 골라요 (D133) */
export const CAN_ITEMS = [
  ["photo", "대표 사진"],
  ["status", "진행 상태"],
  ["period", "기간"],
  ["who", "담당자"],
  ["note", "설명"],
  ["count", "자료 수"],
] as const;
export type CanItem = (typeof CAN_ITEMS)[number][0];
export const CAN_DEFAULT: CanItem[] = ["photo", "status", "period"];

export interface Drawer {
  id: string; // UUID
  name: string;
  color: string; // 추천 8색 차례대로, 또는 직접 고른 색
  colorOwn?: boolean; // 🎨 색을 직접 골랐어요 → 필름통에 그 색 그대로 (D134)
  order: number;
  lastUsedAt?: string | null; // 마지막으로 픽을 넣은 때 (S1b 칩 순서, D31-2)
  coverPickId?: string | null; // 📔 직접 고른 표지 (S34). 없으면 아래 자동 표지
  coverStyle?: "single" | "grid"; // 자동 표지 모양: 최근 1장(기본) · 최근 4장 모음
  cardPhoto?: Blob | null; // 🖼 홈 카드에만 보이는 썸네일 (D173). 프로젝트 자료에는 안 들어가요 · 다른 표지를 고르면 풀려요
  coverPos?: { x: number; y: number } | null; // 📔 표지 사진이 보이는 위치 (0~100%). 없으면 가운데 (D172) · 표지가 바뀌면 풀려요
  pinnedAt?: string | null; // 📌 홈 맨 위에 고정한 때 (S5 · D32). 없으면 고정 안 함
  note?: string; // 📄 내가 적은 프로젝트 설명 (S34 · D33). 없으면 빈 값
  hoverShows?: "memos" | "note"; // 📔 묶음에 마우스 올리면: 사진 메모(기본) · 내 설명
  // 🎞️ 필름통 프로젝트 정보 (D35) — 모두 선택
  periodStart?: string | null; // 시작일 YYYY-MM-DD
  periodEnd?: string | null; // 마감일 YYYY-MM-DD (없으면 진행 중)
  periodText?: string; // 날짜 대신 글자로 ("11월 중"). 있으면 이걸 보여 줘요
  ownerKind?: OwnerKind | "주최" | "클라이언트" | "팀" | null; // 주체 종류 (뒤의 셋은 예전 값)
  withWhom?: string; // 🤝 누구랑 한 줄 (D49, 예전 값 — D50부터 people)
  people?: Person[]; // 🤝 협업 담당자 (D50)
  shares?: Share[]; // 🔗 공유 공간: 웹하드 · 피그마 · 노션 … 주소만 (D224)
  status?: WorkState | null; // 📌 진행 상태 (D49)
  owner?: string; // 주체 이름 (예: OO문화재단)
  labelPhoto?: Blob | null; // 새로 올린 대표 사진 (긴 쪽 400px)
  labelPickId?: string | null; // 드로어 사진에서 고른 대표 사진
  words?: string[]; // 🗂️ 내가 더한 프로젝트 검색어 (D251)
  wordsOff?: string[]; // 🗂️ 자동으로 모은 검색어 중 뺀 말 (D251)
  canShows?: CanItem[]; // 🎞️ 필름통에 보일 것 (D133). 없으면 CAN_DEFAULT
  sample?: boolean; // 🎁 예시 드로어 (D55)
  building?: boolean; // 🎁 예시를 아직 만드는 중 (D205). 끝나면 떼요 — 남아 있으면 만들다 멈춘 것
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

/** 완료한 프로젝트: 자료를 넣으려면 상태를 먼저 바꿔요 (D132) */
export const isDone = (d?: Drawer | null) => d?.status === "done";

export const FILE_MAX = 50 * 1024 * 1024; // 📄 서류 한 파일 50MB [가정] D60
export const MEMO_MAX = 100; // [가정] D25
export const NOTE_MAX = 200; // 드로어 설명 [가정] D33

// 🗺️ 보드 (D28 · D38, slices S25a) — 드로어마다 한 장. 자리는 1200칸 넓이 판 기준이에요
export const BOARD_W = 1200;

export type FontId =
  | "pretendard"
  | "notoSans"
  | "suit"
  | "notoSerif"
  | "maruBuri"
  | "nanumMyeongjo"
  | "nanumPen"
  | "gaegu"
  | "gamja"
  // 영문 (D46)
  | "inter"
  | "dmSans"
  | "poppins"
  | "playfair"
  | "lora"
  | "garamond"
  | "caveat"
  | "dancing"
  | "shadows"
  // 묶음마다 5개로 (D47)
  | "gothicA1"
  | "ibmPlexKr"
  | "gowunBatang"
  | "songMyung"
  | "nanumBrush"
  | "hiMelody"
  | "montserrat"
  | "workSans"
  | "cormorant"
  | "baskerville"
  | "kalam"
  | "greatVibes"
  | `my:${string}`; // 내 글꼴 (D100)

/** ✍️ 글 모양 (D28 · D39). size는 보드 칸 기준이에요 */
export interface TextStyle {
  font: FontId;
  weight: number;
  size: number;
  color: string;
  align: "left" | "center" | "right";
}

interface BoardItemBase {
  id: string; // 보드 위 칸 id (픽은 pickId와 같아요)
  x: number;
  y: number;
  w: number;
  h: number;
  rotate: number; // 도 (deg)
  z: number; // 클수록 앞
  locked?: boolean; // 🔒 잠금 (D214): 옮기기 · 크기 · 돌리기 · 고치기 · 지우기를 막아요. 잠금 풀기만 돼요
  hidden?: boolean; // 👁 눈 끄기 — 보드에서 안 보여요, 레이어 목록에서 다시 켜요 (D44)
  opacity?: number; // 투명도 0~100 (D79). 없으면 100
  fx?: Effects; // ✨ 그림자 · 흐림 (2026-12-25)
  blend?: BlendMode; // 🎚 블렌드 모드 (2026-12-25): 아래와 섞이는 방식. 없으면 보통
  href?: string; // 🔗 객체 링크: 모서리 🔗 표시를 누르면 새 탭으로 열려요 (http · https만)
  flipX?: boolean; // 좌우 뒤집기 (D79)
  flipY?: boolean; // 위아래 뒤집기
  radius?: number; // 모서리 둥글기, 보드 칸 (D79). 자료 · 포스트잇 · 네모
  group?: string; // 같은 값끼리 한 묶음 (D80)
  sys?: SysRole; // 🧩 디자인 시스템 틀에서 풀어 나온 칸이면 무슨 자리였는지 — 다시 묶을 때 그 자리로 돌아가요
  tidy?: boolean; // 🧹 자동 정리가 만든 구역 · 제목 (D144). 다시 정리하면 새로 만들어요. 내가 고치면 내 것이 돼요
  set?: string; // 어느 묶음이 만들었나요 (D149)
}

export interface PickItem extends BoardItemBase {
  type: "pick";
  pickId: string;
  mark?: TidyMark;
  mask?: PickMask; // ◇ 도형 모양대로 잘라 보여요 (D161)
  cut?: PickCut; // ✂️ 배경 지우기 (D370): 딴 모양과 고친 자국만 기억해요. 사진 원본은 그대로
  mood?: Mood; // 🎨 분위기 바꾸기 (2026-12-27): 어떤 색을 어떤 색으로 칠해 보일지만 기억해요. 사진 원본은 그대로
  crop?: PickCrop; // ✂️ 원본에서 보이는 범위 (2026-12-25). 원본은 그대로, 칸이 크롭 상자예요. 없으면 가운데를 꽉 채워요
  bin?: string; // 🧹 직접 나눈 이름 "후보 A" (D152). 보드를 정리할 때만 써요. 자료 정보는 안 바꿔요
}

/** ✂️ 자르기: 원본 너비 · 높이를 1로 본 보이는 범위 (lib/crop.ts) */
export interface PickCrop {
  x: number;
  y: number;
  w: number;
  h: number;
  auto?: true; // 🍱 벤토 정리가 칸에 맞춰 자른 것. 다른 모양으로 정리하면 원래 사진으로 돌아가요
}

/** ◇ 클리핑 마스크 (D161): 칸의 자리 · 크기 = 도형, 사진은 그 안에서 따로 움직여요 */
export interface PickMask {
  shape: ShapeStyle & { radius?: number };
  dx: number; // 도형 가운데에서 사진 가운데까지 (칸 너비 · 높이를 1로)
  dy: number;
  k: number; // 사진 크기. 1 = 도형 칸을 꼭 채워요
  ratio: number; // 사진 칸의 가로 ÷ 세로
  rotate?: number;
  flipX?: boolean;
  flipY?: boolean;
  opacity?: number;
}

/** 🧹 나누는 기준 (D152): 작업물 · 종류 · 날짜 · 색감 · 직접 */
export type TidyBy = "work" | "stage" | "date" | "tone" | "hand";

/** 🧹 자동 정리가 이 자료를 어떻게 놓았나요 (D149). x · y · w · h · turn이 지금과 다르면 사람이 옮긴 거예요 */
export interface TidyMark {
  set: string;
  style: "grid" | "treeH" | "treeV" | "time" | "mind" | "gallery" | "collage" | "herring" | "bento";
  tilt: number; // 기울기 0~45도
  way: "sym" | "left" | "right"; // 대칭 · 왼쪽 · 오른쪽
  by?: TidyBy; // 나누는 기준. 없으면 작업물 (D152)
  gap?: number; // 자료 사이 간격(%). 없으면 100 (D151)
  px: number; // 기울기의 가운데 점
  py: number;
  ox: number; // 처음 정리한 자리 (왼쪽 위)
  oy: number;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number; // 놓았을 때의 돌린 각도
  turn: number; // 그중 자동 정리가 돌린 만큼
  open?: boolean; // 헤링본에서 원본으로 펼쳤나요
  free?: boolean; // 사람이 직접 옮기거나 키웠어요: 자리와 크기는 안 바꿔요 (D150)
  tie?: "with" | "solo"; // 기울기 같이 · 따로. 없으면 놓인 자료는 같이, 직접 옮긴 자료는 따로 (D150)
}

/** 〰️ 글이 따라가는 선 (D78). pts = 직접 그은 선: 칸을 1000×1000으로 본 x, y, x, y, … */
export type CurveKind = "arch" | "dip" | "wave" | "circle" | "draw";
export type Curve = { kind: CurveKind; pts?: number[] };

/** 포스트잇(bg 있음) · 글상자(bg 없음) — S25b ① */
/** 🔗 글 속 링크: text의 from ~ to 글자에 건 주소 */
export interface TextLink {
  from: number;
  to: number;
  href: string;
}

/** 🅰️ 글 역할 (D48): 역할을 지정한 글은 그 역할 스타일(글꼴·두께·크기·색)로 보여요 */
export type TextRole = "title" | "subtitle" | "body" | "caption";
export type RoleLook = Omit<TextStyle, "align">;
export type RoleStyles = Record<TextRole, RoleLook>;

export interface TextItem extends BoardItemBase, TextStyle {
  type: "text";
  role?: TextRole; // 있으면 글꼴·두께·크기·색은 역할 스타일을 따라요 (자기 값은 역할을 풀 때 씀)
  text: string;
  bg: string | null;
  auto?: boolean; // 글에 맞춰 저절로 커지는 글상자 (D75). 크기 손잡이를 끌면 고정돼요
  strike?: boolean; // 취소선 (D77)
  links?: TextLink[]; // 🔗 글자 일부에 건 링크 (text 안의 자리)
  linkColor?: string | null; // 링크 글자 색. 없으면 기본 파랑, null = 글 색 그대로
  linkLine?: boolean; // false = 링크 밑줄 없애기
  curve?: Curve; // 있으면 선을 따라 휘어요 (D78)
  lined?: boolean; // 🗒️ 줄 메모지: 풀칠 띠 + 옅은 줄 (D72). 체크칸은 글 줄 앞 "☐ " · "☑ "
  list?: boolean; // 예전 ☑ 할 일 메모 (D39) — 보드를 열 때 lib/noteText.ts가 바꿔요
  done?: boolean[]; // 예전 할 일 메모의 줄 체크
}

/** 🏷️ 스티커 — S25b ② (D39). name은 components/Stickers.tsx 목록의 이름 */
export interface StickerItem extends BoardItemBase {
  type: "sticker";
  name: string;
  on?: boolean; // ☐ 체크칸: 눌러서 ☑
  date?: string; // 📆 날짜 도장: 붙인 날 (2026.12.12)
  line?: LineStyle; // 화살표 · 🐷 · 밑줄의 선 모양 (D40). 없으면 "pen"
  color?: string; // 선 색 (D40). 없으면 처음 색
  text?: string; // 🔖 내 도장 글자 (D90)
  frame?: StampFrame; // 🔖 도장 테두리 모양. 없으면 원 (D92)
  words?: string[]; // ✍️ 고친 글씨, 글 칸 차례대로 (D101). 없으면 처음 글
  checks?: number[]; // ☑ 체크한 칸 번호 (D101). 달력은 동그라미 친 날짜 (D106)
  tints?: Record<string, { f?: string; s?: string }>; // 🎨 조각마다 바꾼 색: 면(글씨) · 선 (D109)
  rows?: number[]; // ▦ 표 줄 높이 · 칸 너비 (스티커 처음 크기 기준, D105). 없으면 처음대로
  cols?: number[];
  cells?: Record<number, { a?: "left" | "center" | "right"; v?: "top" | "middle" | "bottom" }>; // 글 칸 번호 → 정렬
  pin?: string; // 🔖 도장이 찍힌 칸 id. 그 칸을 따라다녀요 (D90)
}

/** ✏️ 선 모양 (D40): pen = 처음 모양(밑줄은 형광펜) · pencil = 색연필 · marker = 보드마카 */
export type LineStyle = "pen" | "pencil" | "marker";
export type Brush = "pencil" | "marker" | "ballpoint" | "brushpen" | "highlighter"; // 하이라이터 (D40) · 볼펜 (D41) · 붓펜 (D74)

/** ✏️ 손으로 그린 한 획 (D40). pts는 칸 안 자리 [x, y, x, y, …], 처음 크기 vw × vh 기준 */
/** 선 모양 (D81). 없으면 실선 · dash = 파선 · dot = 점선 */
export type Dash = "dash" | "dot";

export interface InkItem extends BoardItemBase {
  type: "ink";
  brush: Brush;
  color: string;
  size: number; // 선 굵기 (보드 칸)
  dash?: Dash;
  closed?: boolean; // 처음과 끝이 이어진 그림 = 면이 생겨요 (D83)
  poly?: boolean; // 점 사이를 곧게 (다각형)
  fillColor?: string; // 면 색. 없으면 투명
  noLine?: boolean; // 선 없애기
  free?: boolean; // 🧩 스티커에서 풀린 모양: 가로 · 세로를 따로 늘려요 (D102)
  pts: number[];
  vw: number;
  vh: number;
}

export interface PenStyle {
  brush: Brush;
  size: number;
  dash?: Dash;
  color: string;
}

/** 🔖 도장 테두리 모양 (D92). none = 테두리 없이 글자만 */
export type StampFrame = "none" | "circle" | "square" | "round" | "star" | "heart" | "hexagon" | "octagon";

/** ✍️ 내가 만든 도장 하나 (D93) */
export interface MyStamp {
  text: string;
  color?: string; // 없으면 처음 색
  frame?: StampFrame; // 없으면 원
}

/** 🔖 마지막에 쓴 도장 (D90) */
export interface StampStyle {
  name: string; // Stickers.tsx의 STAMPS 이름
  sizes: [number, number, number]; // 소 · 중 · 대 크기 (보드 칸)
  slot: number; // 지금 쓰는 크기 (0 소 · 1 중 · 2 대)
  text: string; // 지금 고른 내 도장 글자
  mine?: MyStamp[]; // 내 도장 목록 (D93). 없으면 예전 하나짜리
  mineAt?: number; // 목록에서 지금 고른 자리
  colors: Record<string, string>; // 바꾼 도장 색 (도장 이름 → 색). 없으면 처음 색
  frames?: Record<string, StampFrame>; // 고른 모양 (도장 이름 → 모양). 없으면 원
  noBar?: boolean; // 크기 막대 · 숫자를 껐나요? (소 · 중 · 대만 보기)
}

/** ◇ 도형 (D74). 선 · 화살표는 "가로로 누운 칸 + rotate"로 담아요 */
export type ShapeKind = "rect" | "ellipse" | "diamond" | "trapezoid" | "parallelogram" | "polygon" | "star" | "line" | "arrow" | "free";
/** 자유 모양의 선 한 줄 (D165): 면 나누기 조각 · 한 변을 지운 도형 */
export interface ShapeLoop {
  p: number[]; // x, y, x, y … 칸의 너비 · 높이를 1로
  r?: number[]; // 꼭짓점마다 둥글기 (보드 칸)
  open?: boolean; // 끊긴 선 (면 색을 못 채워요)
  ends?: number[]; // 변이 나뉘는 점의 번호 (곡선을 잘게 나눈 조각). 없으면 모든 점
}
export interface ShapeStyle {
  kind: ShapeKind;
  color: string;
  size: number; // 선 굵기 (보드 칸)
  dash?: Dash;
  fill?: boolean; // 예전 "채우기": 선 색을 18%로 (D74)
  fillColor?: string; // 면 색 (D83)
  gradient?: Gradient; // 🌈 면 그라데이션 (2026-12-25) — 있으면 fillColor 대신 이걸로 칠해요 (fillColor는 그대로 둬서 단색으로 돌아가면 되살아나요)
  imageFill?: ImageFill; // 🖼 이미지 채우기 + 보정 (2026-12-25) — 있으면 그라데이션 · 면 색보다 먼저
  noLine?: boolean; // 선 없애기 (D83)
  sides?: number; // 다각형의 변 · 별의 꼭짓점 수 (D160)
  ratio?: number; // 별 안쪽 크기 %
  lean?: number; // 사다리꼴 윗변 길이 % · 평행사변형 기울기 %
  corners?: [number, number, number, number]; // 네모의 네 모서리 따로 (왼위 · 오위 · 오아래 · 왼아래)
  loops?: ShapeLoop[]; // kind가 free일 때만
}
export interface ShapeItem extends BoardItemBase, ShapeStyle {
  type: "shape";
}

export type TapePattern = "solid" | "stripe" | "check" | "dot";

/** 🎀 테이프 — 스티커의 한 종류 (D28 · D39) */
export interface TapeItem extends BoardItemBase {
  type: "tape";
  pattern: TapePattern;
  color: string;
}

/** ⌗ 이름 붙은 구역 (프레임) — 늘 다른 것 뒤에 깔려요 (D42) */
/** 디자인 시스템에서 자료를 놓을 쪽 (D371): 상하좌우 + 대각선. 옆이나 위아래 하나면 다른 쪽은 비워 둬요. 대각선은 두 쪽을 같이 써요 */
export type SystemFlow = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
export interface FrameItem extends BoardItemBase {
  type: "frame";
  name: string;
  corner?: boolean; // 대각선일 때 옆과 위아래를 비우고 모서리에만
  flow?: SystemFlow; // ↔️ 디자인 시스템 칸: 자료를 어디에 놓을지 직접 고른 것 (D371). 없으면 화면 폭에 맞춰
}

/** 🎨 스타일 가이드 (D170): 고른 자료에서 뽑은 색 · 글꼴 · 대표 이미지 · 키워드 · 메모.
 * 원본과 따로 저장해요 — 원본을 지워도 값과 작게 줄인 대표 이미지는 남아요. h는 내용에 맞춰 저절로 */
export interface StyleFont {
  font: FontId;
  weight: number;
  size: number;
  color: string;
  sample: string;
}
export interface StyleImage {
  src: string; // 작게 줄인 그림 (data URL)
  ratio: number; // 가로 ÷ 세로
  fit: "contain" | "cover"; // 맞춤 · 채우기
  logo?: boolean;
  clear?: boolean; // 투명 PNG
  light?: boolean; // 투명한데 보이는 부분이 밝아요 (흰 로고) → 어두운 바탕에 보여요
  pickId?: string; // 어디서 왔는지 (지워져도 괜찮아요)
  origin?: SampleOrigin; // 🎁 예시 자료에서 뽑은 대표 이미지 (D174). 색 · 글꼴 값에는 안 붙여요
}
/** 💧 색을 뽑은 자리 (2026-12-27): 원본 사진 너비 · 높이를 1로 본 자리, r = 짧은 변을 1로 본 원 반지름 */
export interface ColorSpot {
  pickId: string;
  x: number;
  y: number;
  r: number;
}
export interface StyleItem extends BoardItemBase {
  type: "style";
  name: string;
  folded?: boolean;
  colors: string[]; // #RRGGBB
  fonts: StyleFont[];
  image?: StyleImage;
  tags: string[];
  memo: string;
  // 🧩 디자인 시스템 틀 (2026-12-23 사용자): 정해진 자리(컬러 · 글꼴 · 톤 · 규칙 · 이미지)에 넣으면 여백 · 간격이 늘 같게 정리돼요
  system?: boolean;
  names?: string[]; // 색 이름 (colors와 같은 차례)
  spots?: Record<string, { at?: ColorSpot; was?: string }>; // 💧 색 코드마다: 뽑은 자리 · 바꾸기 전 추천 색. 자리가 없으면 사진에서 찾아 보여요
  first?: { colors: string[]; names?: string[] }; // 리픽이 처음 추천한 색 조합 — 색을 고친 뒤에만 있어요 ([추천 조합으로])
  tone?: string;
  rules?: string[];
  images?: StyleImage[]; // 이미지 자리 (대표 이미지 image는 안 써요)
  drafted?: SystemPart[]; // 리픽이 자동으로 채운 자리 — 사용자가 고치면 빠져요
  from?: Partial<Record<SystemPart, string>>; // 초안을 어디서 가져왔는지 (자료 이름)
  edited?: SysEdit[]; // 사용자가 직접 고친 자리 — [업데이트]할 때 남길지 물어봐요
  labels?: Partial<Record<SystemPart, string>>; // 자리 이름을 바꿨을 때 (예: 톤 → 말투)
}
export type SysEdit = SystemPart | "title" | "labels";
export type SysRole = "title" | "label" | "color" | "hex" | "name" | "tone" | "font" | "rule" | "image";
export type SystemPart = "colors" | "fonts" | "tone" | "rules" | "images";

/** 🔗 연결선: from 칸 → to 칸. 칸을 옮기면 따라와요. x·y·w·h는 안 써요(0) (D43) */
export interface LinkItem extends BoardItemBase {
  type: "link";
  from: string;
  to: string;
  shape?: "curve" | "straight" | "elbow"; // 기본 곡선 · 꺾은선 (D147)
  axis?: "x" | "y"; // 늘 옆면(x) · 위아래(y)끼리 이어요. 없으면 가까운 쪽 (D147)
  ends?: "none" | "end" | "both"; // 기본 → 한쪽
  dash?: boolean;
  color?: string;
  label?: string;
}

export type BoardItem = PickItem | TextItem | StickerItem | TapeItem | InkItem | ShapeItem | FrameItem | LinkItem | StyleItem;

/** [＋ 꾸미기]에서 고른 것 · [최근]에 남는 것 */
export type DecorPreset =
  | { kind: "text"; bg: string | null; lined?: boolean }
  | { kind: "sticker"; name: string }
  | { kind: "tape"; pattern: TapePattern; color: string };

/** 💬 말 한마디 (D86) */
export interface Remark {
  id: string;
  who: string; // "나" · 담당자 "직함 이름" · 직접 쓴 이름
  text: string;
  at: string; // 쓴 때 (ISO)
  edited?: boolean;
}
/** 💬 보드에 꽂은 말풍선 (D86). 첫 말 + 답글 */
export interface Talk {
  id: string;
  x: number; // 보드 칸
  y: number;
  on?: string; // 꽂힌 칸 id. 있으면 그 칸을 따라가요
  fx?: number; // 칸 안 자리: 가운데에서 폭 · 높이의 몇 배 (돌리기 전 방향)
  fy?: number;
  remarks: Remark[];
  doneAt?: string | null; // ✓ 해결한 때
}

/** ⭐ 묶음 (D99): 왼쪽 위 끝이 (0, 0)인 칸들 */
export interface Kit {
  id: string;
  name: string;
  items: BoardItem[];
  sticker?: boolean; // ＋ 고쳐서 스티커 목록에 넣은 것 (D103). 묶음 칸에는 안 보여요
}

/** ＋ 내 스티커 · 내 글꼴 (D100) */
export interface Asset {
  id: string;
  kind: "sticker" | "font";
  name: string;
  blob: Blob;
  w?: number; // 스티커 그림 크기 (픽셀)
  h?: number;
  createdAt: string;
  deletedAt?: string | null; // 목록에서 뺀 때. 파일은 남겨요 (이미 붙인 보드가 쓰니까)
}

export interface Board {
  drawerId: string;
  items: BoardItem[];
  updatedAt: string;
  comments?: Talk[]; // 💬 말풍선 (D86)
  noDots?: boolean; // 배경 도트 끄기 (D87)
  paper?: string; // 보드 배경색 (D84). 없으면 기본 #FAFAFA
  name?: string; // 첫 보드의 이름. 없으면 "전체 보드"
  more?: MoreBoard[]; // 🗂 더한 보드 (2026-12-27 · 모두 5개까지)
}
/** 🗂 더한 보드: 여기에는 보낸 것만 놓여요 (자료가 저절로 놓이는 건 첫 보드뿐) */
export interface MoreBoard {
  id: string;
  name: string;
  items: BoardItem[];
  updatedAt: string;
  comments?: Talk[];
  noDots?: boolean;
  paper?: string;
}

/** 🙂 내 프로필 (D351). 사진은 320px로 줄인 글자(data:)라 백업 파일에도 그대로 들어가요 */
export type ProfileTone = "sky" | "violet" | "peach" | "lemon" | "mint" | "pink" | "gray";
export type ProfilePicture = { kind: "face" | "icon"; id: string; tone: ProfileTone } | { kind: "photo"; src: string };
export interface Profile { name?: string; pic?: ProfilePicture }
