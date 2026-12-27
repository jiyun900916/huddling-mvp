// 🎁 예시 프로젝트 여덟 개의 내용 (decisions D169 · D171)
// 진짜 회사 일처럼 꾸민 가상 프로젝트예요. 실제 회사 · 사람이 아니에요.
// 날짜는 숫자 하나: 오늘(처음 들어온 날)에서 며칠 앞(-) · 뒤(+)인지. 진행 상태에 맞게 놓았어요.
// 그림 · 문서는 public/samples/<key>/에 있어요. 그림은 가볍게 WebP로 줄여 두었어요.
// 진행 상태는 이미 있는 것(WORK_STATES)만 써요. 새 상태를 만들지 않아요.

import type { DayCheck, FontId, PickStage, WorkState } from "@/lib/types";
import type { DrawerInfo } from "@/lib/store";

export type SampleImg = {
  f: string;
  ver?: string; // 🏷️ 최종본 버전 이름 (D197)
  stage: PickStage;
  task: string;
  d: number;
  t?: string;
  memo?: string;
  changes?: string[];
  /** 최종본 중 확정한 것 */
  approve?: boolean;
  /** 프로젝트 대표 이미지 */
  cover?: boolean;
  /** 홈 카드(4:3)에서 자르는 위치. 없으면 위쪽부터 (예: "50% 40%" — 가운데 놓인 로고) */
  pos?: string;
};
/** 문서: d = 받은 날 (기준 날에서 며칠 앞뒤) */
export type SampleDoc = { f: string; name: string; memo: string; d: number };
/** 🎨 보드 맨 위 "디자인 시스템" 구역 (D169): 색 · 글꼴 · 규칙 · 톤. 그림은 cover 자료를 써요 */
export type SampleSystem = {
  colors: [string, string][];
  title: [FontId, string, number];
  body: [FontId, string];
  rules: string[];
  tone: string;
};
export type SampleSpec = {
  name: string;
  /** 홈 단추에 쓰는 짧은 이름 · 분야 */
  label: string;
  field: string;
  /** 기본 3개는 처음부터 보여요. 나머지는 [예시 더 보기] */
  basic: boolean;
  /** 처음 오면 켜 두는 기본 예시 (D254) — 여기 true인 것만. 바꾸려면 true를 옮겨요 */
  start?: boolean;
  /** 홈 예시 카드에만 쓰는 썸네일 (4:3). 없으면 cover 자료. 만든 예시에는 들어가지 않아요 */
  card?: string;
  status: WorkState;
  period: [number, number];
  info: Omit<DrawerInfo, "periodStart" | "periodEnd" | "status">;
  tasks: { key: string; name: string; color: string; plan: [number, number]; actual: [number, number] | null }[];
  days: Record<number, [string, boolean, (Pick<DayCheck, "state" | "rank"> & { task?: string })?][]>;
  items: SampleImg[];
  docs: SampleDoc[];
  system: SampleSystem;
};

const NOTE = " (예시 프로젝트예요. 마음껏 눌러 보고 지워도 돼요)";

// ---------- 1. 모루 커피 리뉴얼 · 브랜딩 · 수정 중 (자료가 가장 많아요) ----------
const MORU: SampleSpec = {
  name: "예시 · 모루 커피 리뉴얼",
  start: true,
  label: "모루 커피 리뉴얼",
  field: "브랜딩",
  basic: true,
  status: "fixing",
  period: [-15, 12],
  info: {
    ownerKind: "협업",
    owner: "모루 커피",
    note: "동네 로스터리 리뉴얼 — 로고 · 원두 라벨 2종 · 메뉴판 · 매장 홍보물. 매장의 오렌지색 해와 딥그린 로고를 컵과 원두 파우치에서도 알아보게." + NOTE,
    people: [
      { role: "운영팀", name: "서지우 매니저", confirm: true },
      { role: "디자인", name: "나" },
      { role: "인쇄", name: "한빛인쇄" },
    ],
  },
  tasks: [
    { key: "survey", name: "매장 조사", color: "#d9cbb8", plan: [-15, -13], actual: [-15, -12] },
    { key: "logo", name: "로고", color: "#a8d8c5", plan: [-11, -7], actual: [-11, -1] },
    { key: "label", name: "라벨 · 파우치", color: "#f4b98f", plan: [-3, 1], actual: [-3, 0] },
    { key: "menu", name: "메뉴판", color: "#c9b8ef", plan: [-2, 3], actual: [-2, 0] },
    { key: "promo", name: "홍보물", color: "#f4a68f", plan: [-2, 5], actual: [-2, 0] },
    { key: "print", name: "인쇄 교정", color: "#b8c9e8", plan: [7, 12], actual: null },
  ],
  days: {
    // 대문 예시 검색어(오렌지 · 견적서 · 크라프트 …)가 일정에서도 찾아지게 (2026-12-27 사용자)
    [-14]: [["견적서 확인하고 일정 맞추기", true, { task: "survey" }]],
    [-12]: [["매장 사진 · 소재 정리해서 공유", true, { task: "survey" }]],
    [-7]: [["로고 A · B안 운영팀에 보내기", true, { task: "logo", rank: "high" }]],
    [-2]: [["시안 회의 — B안 해 + 세리프 채택", true, { task: "logo" }]],
    [-3]: [["크라프트 파우치를 밤색으로 바꿔 보기", true, { task: "label" }]],
    [-1]: [["오렌지 해 폭 120으로 줄인 수정본 공유", true, { task: "logo" }]],
    0: [
      ["파우치 밤색 배색 확정", false, { task: "label", state: "fixing", rank: "high" }],
      ["블렌드 딥그린 · 디카페인 크림 라벨 맞추기", false, { task: "label" }],
    ],
    1: [["실물 봉투 접착선 · 300 g 표기 위치 확인", false, { task: "label", rank: "high" }]],
    3: [["운영팀 메뉴판 검토 의견 받기", false, { task: "menu", state: "reply" }]],
    5: [["쿠폰 · 재오픈 포스터 · 영업 안내 시안 보내기", false, { task: "promo" }]],
    12: [["인쇄 교정 — 출력 색상 · 재단 여백 확인", false, { task: "print", rank: "urgent" }]],
  },
  items: [
    { f: "01.webp", stage: "ref", task: "survey", d: -15, t: "10:12:05", memo: "매장 외관 — 간판의 해 모양에서 출발" },
    { f: "06.webp", stage: "ref", task: "survey", d: -15, t: "10:20:41", memo: "매장 내부 타일 딥그린, 메인 컬러 후보" },
    { f: "02.webp", stage: "ref", task: "menu", d: -14, t: "15:03:10", memo: "추출 컷 톤 좋음. 메뉴판 사진 참고" },
    { f: "03.webp", stage: "ref", task: "label", d: -14, t: "15:08:30", memo: "지금 원두 파우치 — 접착선 위치 꼭 체크" },
    { f: "04.webp", stage: "ref", task: "label", d: -13, t: "11:40:00", memo: "컵에도 같은 영문 로고 쓰기로" },
    { f: "05.webp", stage: "ref", task: "survey", d: -13, t: "11:45:12", memo: "크라프트 + 딥그린 + 오렌지 조합" },
    { f: "07.webp", stage: "confirm", task: "logo", d: -7, t: "17:02:44", memo: "A안 글자만 — 간판에선 잘 읽히는데 좀 심심함" },
    { f: "08.webp", stage: "confirm", task: "logo", d: -7, t: "17:05:20", memo: "B안 해 + 세리프 로고. 운영팀 픽", changes: ["A안 글자에 해 심볼 얹음", "세리프 글꼴로 바꿈"] },
    { f: "09.webp", stage: "confirm", task: "logo", d: -1, t: "16:30:00", memo: "회의 반영: 해 폭 180 → 120, 자간은 그대로", changes: ["해 폭 180 → 120", "글자 간격 유지"] },
    { f: "10.webp", stage: "final", task: "logo", d: 0, t: "10:05:00", memo: "로고 확정 — 딥그린 바탕 · 크림 글자 · 오렌지 해", approve: true, cover: true, pos: "50% 40%", changes: ["B안 수정본 그대로 확정", "딥그린 바탕 · 크림 글자"] },
    { f: "11.webp", stage: "final", task: "logo", d: 0, t: "10:08:00", memo: "작은 크기용 해 심볼만" },
    { f: "12.webp", stage: "final", task: "logo", d: 0, t: "10:10:00", memo: "브랜드 4색 — 밤색은 파우치에만", changes: ["밤색 #4D2C21 추가 (원두 파우치 · 디카페인 글자)"] },
    { f: "13.webp", stage: "confirm", task: "label", d: 0, t: "14:20:00", memo: "시즌 블렌드 라벨 — 딥그린, 300 g" },
    { f: "14.webp", stage: "confirm", task: "label", d: 0, t: "14:25:00", memo: "디카페인 라벨 — 크림, 300 g" },
    { f: "21.webp", stage: "confirm", task: "label", d: 0, t: "15:00:00", memo: "밤색 파우치 + 블렌드 라벨" },
    { f: "22.webp", stage: "confirm", task: "label", d: 0, t: "15:02:00", memo: "밤색 파우치 + 디카페인 라벨" },
    { f: "20.webp", stage: "confirm", task: "label", d: 0, t: "15:30:00", memo: "파우치 두 종 + 딥그린 컵 연출 — 제안서 표지", changes: ["파우치 크라프트 → 밤색"] },
    { f: "15.webp", stage: "confirm", task: "menu", d: -2, t: "18:10:00", memo: "메뉴판 — 음료 3종 · 원두별 맛, 운영팀 검토 중" },
    { f: "16.webp", stage: "confirm", task: "promo", d: -2, t: "18:20:00", memo: "모닝클럽 쿠폰 앞면" },
    { f: "17.webp", stage: "confirm", task: "promo", d: -2, t: "18:21:00", memo: "쿠폰 뒷면 — 도장 8칸으로", changes: ["도장 10칸 → 8칸"] },
    { f: "18.webp", stage: "confirm", task: "promo", d: -2, t: "18:30:00", memo: "재오픈 포스터 — 2027.01.04 09:00" },
    { f: "19.webp", stage: "confirm", task: "promo", d: -2, t: "18:35:00", memo: "영업시간 09:00–19:00, 화요일 휴무 맞는지 확인" },
  ],
  docs: [
    { f: "d5.docx", name: "MORU_작업의뢰서.docx", memo: "처음 받은 의뢰서 — 12월 28일 전달", d: -15 },
    { f: "d4.xlsx", name: "MORU_일정과견적.xlsx", memo: "일정이랑 견적", d: -15 },
    { f: "d1.pptx", name: "MORU_디자인제안.pptx", memo: "딥그린 컵 · 밤색 파우치 제안서 5장", d: -7 },
    { f: "d3.hwpx", name: "MORU_시안회의록.hwpx", memo: "회의록 — B안 채택, 해 폭 줄이기", d: -2 },
    { f: "d2.pdf", name: "MORU_수정본검수표.pdf", memo: "수정본 검수표, 라벨 실물 확인 남음", d: 0 },
  ],
  system: {
    colors: [["#19382C", "딥그린 · 로고 · 컵"], ["#4D2C21", "밤색 · 원두 파우치"], ["#E56926", "오렌지 · 해 심볼"], ["#FAF1DD", "크림 · 글자 · 라벨"]],
    title: ["playfair", "MORU", 500],
    body: ["notoSans", "본문 · 가격 Noto Sans KR"],
    rules: ["해 폭은 900px 기준 120px", "대표 로고 · 컵은 딥그린, 파우치는 밤색", "블렌드는 딥그린, 디카페인은 크림 라벨", "300 g 표기는 접착선에 걸리지 않게"],
    tone: "따뜻하고 조용하게, 동네 단골에게 말하듯",
  },
};


// ---------- 2. 오브제 리빙 스토어 · 웹 · 검토 중 ----------
const OBJET: SampleSpec = {
  name: "예시 · 오브제 리빙 스토어",
  label: "오브제 리빙 스토어",
  field: "웹",
  basic: true,
  status: "review",
  period: [-15, 12],
  info: {
    ownerKind: "협업",
    owner: "오브제 온라인팀",
    note: "리빙 소품 쇼핑몰 — 홈 · 상품 목록 · 상세 5종. 공간 사진으로 들어온 사람이 가격과 구매 버튼을 바로 찾게." + NOTE,
    people: [
      { role: "온라인팀", name: "문가온 팀장", confirm: true },
      { role: "디자인", name: "나" },
      { role: "개발", name: "류도현" },
    ],
  },
  tasks: [
    { key: "sort", name: "상품 분류", color: "#d9cbb8", plan: [-15, -13], actual: [-15, -13] },
    { key: "home", name: "홈", color: "#a8d8c5", plan: [-11, -7], actual: [-11, -2] },
    { key: "list", name: "상품 목록", color: "#c9b8ef", plan: [-5, -1], actual: [-5, -1] },
    { key: "detail", name: "상세", color: "#f4b98f", plan: [1, 3], actual: [-1, 0] },
    { key: "button", name: "버튼 수정", color: "#f4a68f", plan: [5, 6], actual: null },
    { key: "mobile", name: "모바일 검수", color: "#b8c9e8", plan: [8, 12], actual: null },
  ],
  days: {
    [-2]: [["홈 B 수정본 공유", true, { task: "home" }]],
    [-1]: [["추천 상품 4개 순서 받기", true, { task: "list" }]],
    0: [
      ["상세 5종 온라인팀 검토 요청", false, { task: "detail", state: "review", rank: "high" }],
      ["홈 · 상세 저그 가격 48,000원 맞는지 대조", false, { task: "detail" }],
    ],
    1: [["모바일에서 구매 버튼 크기 보기", false, { task: "mobile", rank: "low" }]],
    3: [["검토 의견 받기", false, { task: "detail", state: "reply" }]],
  },
  items: [
    { f: "01.webp", stage: "ref", task: "detail", d: -15, t: "09:40:00", memo: "대표 상품 저그 — 48,000원" },
    { f: "06.webp", stage: "ref", task: "home", d: -15, t: "09:45:00", memo: "거실 연출 컷, 홈 첫 화면 후보" },
    { f: "02.webp", stage: "ref", task: "detail", d: -14, t: "13:10:00", memo: "담요 올리브색, 실물보다 진하게 나옴" },
    { f: "03.webp", stage: "ref", task: "detail", d: -14, t: "13:12:00", memo: "오크 스툴 결 살리기" },
    { f: "04.webp", stage: "ref", task: "detail", d: -14, t: "13:15:00", memo: "조명은 켠 컷으로 쓰기" },
    { f: "05.webp", stage: "ref", task: "list", d: -13, t: "10:00:00", memo: "유리컵 배경 너무 밝음 → 톤 다운" },
    { f: "07.webp", stage: "confirm", task: "home", d: -7, t: "16:00:00", memo: "홈 A — 공간 사진 먼저" },
    { f: "08.webp", stage: "confirm", task: "home", d: -7, t: "16:05:00", memo: "홈 B — 제품 먼저. 이걸로 감", changes: ["첫 화면을 저그 사진으로", "공간 사진은 아래로"] },
    { f: "09.webp", stage: "confirm", task: "home", d: -2, t: "11:30:00", memo: "저그 가격 + 상품 보기 버튼 추가", cover: true, changes: ["첫 화면에 저그 가격 48,000원", "상품 보기 버튼 추가"] },
    { f: "10.webp", stage: "final", task: "list", d: -1, t: "15:20:00", memo: "추천 상품 4개 먼저 — 목록 확정", approve: true },
    { f: "11.webp", stage: "confirm", task: "detail", d: 0, t: "10:00:00", memo: "저그 상세, 가격 홈이랑 같은지 다시 보기" },
    { f: "12.webp", stage: "confirm", task: "detail", d: 0, t: "10:02:00", memo: "담요 상세" },
    { f: "13.webp", stage: "confirm", task: "detail", d: 0, t: "10:04:00", memo: "스툴 상세" },
    { f: "14.webp", stage: "confirm", task: "detail", d: 0, t: "10:06:00", memo: "조명 상세, 전구 색 안내 문구 필요" },
    { f: "15.webp", stage: "confirm", task: "detail", d: 0, t: "10:08:00", memo: "유리컵 상세" },
  ],
  docs: [
    { f: "d5.docx", name: "OBJET_작업의뢰서.docx", memo: "의뢰서 — 저그를 대표 상품으로", d: -15 },
    { f: "d1.pptx", name: "OBJET_디자인제안.pptx", memo: "홈 A · B안 제안서", d: -7 },
    { f: "d3.hwpx", name: "OBJET_시안회의록.hwpx", memo: "회의록 — 홈 B안 채택", d: -1 },
    { f: "d4.xlsx", name: "OBJET_일정과견적.xlsx", memo: "일정이랑 견적", d: -15 },
    { f: "d2.pdf", name: "OBJET_수정본검수표.pdf", memo: "수정본 검수표", d: 0 },
  ],
  system: {
    colors: [["#2E2B28", "차콜 · 버튼 · 가격"], ["#EFE8DD", "웜 베이지 · 바탕"], ["#6B6A3A", "올리브 · 포인트"], ["#B08A5C", "오크 · 보조"]],
    title: ["cormorant", "OBJET living", 600],
    body: ["pretendard", "상품명 · 가격 Pretendard"],
    rules: ["상품 사진은 4:5, 배경은 웜 베이지", "가격은 늘 차콜 굵게", "구매 버튼 높이 48px, 화면 폭 가득", "홈 · 상세 가격은 같은 숫자로"],
    tone: "제품이 먼저, 꾸밈은 덜",
  },
};

// ---------- 3. 2027 바닷빛 문화축제 · 홍보물 · 마무리 중 (새 자료 D171) ----------
const TIDE: SampleSpec = {
  name: "예시 · 2027 바닷빛 문화축제",
  start: true,
  label: "바닷빛 문화축제",
  field: "홍보물",
  basic: true,
  card: "card.webp",
  status: "wrap",
  period: [-20, 2],
  info: {
    ownerKind: "협업",
    owner: "바닷빛 기획단",
    note: "여름 해변 문화축제 — 메인 포스터 · 피드 · 가로 배너 · 기념 티켓 · 세로 현수막 · 양문형 4단 8면 리플렛. 8월 6~8일 해솔해변 오후 7시, 무료 입장. 인쇄 제작은 별도." + NOTE,
    people: [
      { role: "기획단", name: "오하람 주무관", confirm: true },
      { role: "디자인", name: "나" },
    ],
  },
  tasks: [
    { key: "dir", name: "방향 조사", color: "#b8c9e8", plan: [-20, -19], actual: [-20, -19] },
    { key: "six", name: "포스터 6안", color: "#a8d8c5", plan: [-18, -13], actual: [-18, -13] },
    { key: "mix", name: "결합안 검토", color: "#c9b8ef", plan: [-12, -10], actual: [-12, -10] },
    { key: "fix", name: "03안 보완", color: "#f4a68f", plan: [-9, -8], actual: [-9, -8] },
    { key: "media", name: "홍보물 · 리플렛", color: "#f4b98f", plan: [-7, -4], actual: [-7, -3] },
    { key: "check", name: "최종 검수", color: "#d9cbb8", plan: [-1, 0], actual: [-1, 0] },
    { key: "print", name: "출력 전 확인", color: "#b8c9e8", plan: [1, 2], actual: null },
  ],
  days: {
    [-13]: [["1차 제안 — 축소 시안 6안 보내기", true, { task: "six" }]],
    [-10]: [["결합안 검토 — 유리 파도 + 붓글씨", true, { task: "mix" }]],
    [-8]: [["방향 확정 — 03안 붓글씨 + 수평선 해변", true, { task: "fix" }]],
    [-4]: [["피드 · 배너 · 티켓 · 현수막 · 리플렛 넘기기", true, { task: "media" }]],
    0: [
      ["기획단 행사 표기 확인", false, { task: "check", state: "doing", rank: "high" }],
      ["무료 입장 안내 매체마다 있는지", false, { task: "check" }],
    ],
    1: [
      ["기획단 검토 의견 받기", false, { task: "check", state: "reply" }],
      ["리플렛 접지 여유 · 도련 확인", false, { task: "print" }],
    ],
    2: [["색상 · 이미지 해상도 출력 전 확인", false, { task: "print" }]],
  },
  items: [
    { f: "01.webp", stage: "ref", task: "dir", d: -20, t: "10:30:00", memo: "파도 형태 — 흰 물보라 결 참고" },
    { f: "02.webp", stage: "ref", task: "dir", d: -20, t: "10:40:00", memo: "해변 무대 저녁 분위기" },
    { f: "06.webp", stage: "confirm", task: "six", d: -13, t: "15:00:00", memo: "시안 02 유리 파도 — 바다 투명감" },
    { f: "07.webp", stage: "confirm", task: "six", d: -13, t: "15:05:00", memo: "시안 03 붓터치 — 한글 붓글씨가 살아 있음" },
    { f: "08.webp", stage: "confirm", task: "mix", d: -11, t: "17:20:00", memo: "02 + 03 결합안 — 질감이 따로 놀아서 보류", changes: ["유리 파도에 붓글씨 제목 얹음", "매끈한 유리 · 거친 먹선이 분리돼 보임"] },
    { f: "09.webp", stage: "confirm", task: "fix", d: -8, t: "14:00:00", memo: "하늘 비교 — 1안(구름 · 갈매기) 채택", changes: ["배경을 수평선 · 모래사장으로", "구름 · 갈매기 추가"] },
    { f: "04.webp", stage: "ref", task: "fix", d: -8, t: "16:00:00", memo: "제목 레터링 투명 PNG — 비율 그대로 배치" },
    { f: "03.webp", stage: "ref", task: "fix", d: -8, t: "16:10:00", memo: "화면용 색 5가지 — 먹색 · 딥블루 · 민트 · 코랄 · 종이색" },
    { f: "10.webp", stage: "confirm", task: "fix", d: -7, t: "11:00:00", memo: "제목 조정 전 — 안내 두 줄 폭이 넓음", changes: ["제목 크게", "달력 · 핀 아이콘 줄 맞춤", "무료 입장 따로 표시"] },
    { f: "11.webp", stage: "confirm", task: "media", d: -6, t: "15:30:00", memo: "리플렛 색 비교 — 아쿠아 민트 1안", changes: ["넓은 딥블루 면을 밝게", "시간 · 설명 두 열로"] },
    { f: "12.webp", stage: "confirm", task: "media", d: -5, t: "13:00:00", memo: "병풍접지 → 양문접지로 바꾸기 전", changes: ["표지를 열면 준비물 · 공연 전 안내", "다 펼치면 전체 일정 · 일별 공연"] },
    { f: "13.webp", stage: "confirm", task: "media", d: -5, t: "13:20:00", memo: "하단 풍경 — 오선 · 음표 빼고 세 풍경 잇기", changes: ["오선 · 음표 삭제", "등대 · 돛배 · 윤슬 · 먼 산을 한 장 수채화로"] },
    { f: "05.webp", stage: "ref", task: "media", d: -5, t: "13:30:00", memo: "리플렛 하단 수채화 풍경 원본" },
    { f: "14.webp", stage: "final", task: "fix", d: -4, t: "10:00:00", memo: "메인 포스터 최종 1024×1536", approve: true, cover: true, changes: ["03안 붓글씨 + 잔잔한 해변", "제목 뒤 청록 붓터치", "사방에 여백"] },
    { f: "15.webp", stage: "final", task: "media", d: -4, t: "10:10:00", memo: "피드 1080×1080 — 위에 제목 · 안내, 아래 해변", approve: true },
    { f: "16.webp", stage: "final", task: "media", d: -4, t: "10:20:00", memo: "가로 배너 1920×640 — 제목 아래 장소 · 시간", approve: true },
    { f: "17.webp", stage: "final", task: "media", d: -3, t: "11:00:00", memo: "기념 티켓 1500×580 — 무료 입장 표시", approve: true },
    { f: "18.webp", stage: "final", task: "media", d: -3, t: "11:10:00", memo: "세로 현수막 720×1800 — 제목 · 일정을 위로", approve: true },
    { f: "19.webp", ver: "앞", stage: "final", task: "media", d: -2, t: "15:00:00", memo: "리플렛 최종 · 바깥면 — 공연 전 한 시간 · 관람 안내 · 표지 · 준비물", approve: true, changes: ["양문접지 4단 8면으로", "하단 수채화 바다를 네 면에 잇기", "표지에 일시 · 장소 · 무료 입장"] },
    { f: "20.webp", ver: "뒤", stage: "final", task: "media", d: -2, t: "15:05:00", memo: "리플렛 최종 · 안쪽면 — 세 저녁 프로그램 · 일별 공연", approve: true, changes: ["다 펼치면 세 저녁 한눈에", "일별 공연 19:00 · 19:20 · 19:45", "등대 · 돛배 · 갈매기 풍경 한 장으로"] },
  ],
  docs: [
    { f: "d1.docx", name: "TIDE_01_작업의뢰서.docx", memo: "의뢰서 — 8월 6~8일 해솔해변 오후 7시, 무료", d: -20 },
    { f: "d2.hwpx", name: "TIDE_02_시안회의록.hwpx", memo: "회의록 — 03안 붓글씨 + 수평선 해변으로", d: -8 },
    { f: "d3.xlsx", name: "TIDE_03_일정_견적_수정이력.xlsx", memo: "일정 · 견적 130만 5천 원 · 수정 이력 8개", d: -4 },
    { f: "d4.pptx", name: "TIDE_04_디자인제안서.pptx", memo: "제안서 — 여섯 방향부터 리플렛까지", d: -4 },
    { f: "d5.pdf", name: "TIDE_05_최종검수표.pdf", memo: "최종 검수표 — 매체별 크기 · 리플렛 4단 8면", d: 0 },
    { f: "d6.pdf", name: "TIDE_06_리플렛_양문접지_최종.pdf", memo: "리플렛 최종 — 양문접지 펼친 양면(바깥면 · 안쪽면)", d: -2 },
  ],
  system: {
    colors: [["#101010", "먹색 · 제목"], ["#07578B", "딥블루 · 행사 정보"], ["#36DFCD", "윤슬 민트 · 붓터치"], ["#F15B22", "파라솔 코랄"]],
    title: ["nanumBrush", "바닷빛 문화축제", 400],
    body: ["pretendard", "08.06 — 08.08 일시 · 장소 Pretendard"],
    rules: ["제목 뒤에 청록 붓터치 한 번", "일시 · 장소는 달력 · 핀 옆 두 줄로", "무료 입장은 따로 배지로", "가로는 제목 · 해변 나란히, 세로는 정보가 위에서부터"],
    tone: "잔잔한 여름 해변, 붓글씨로 힘 있게",
  },
};

// ---------- 4. 온결 스킨케어 · 콘텐츠 · 시작 전 (자료가 가장 적어요) ----------
const ONGYEOL: SampleSpec = {
  name: "예시 · 온결 스킨케어",
  label: "온결 스킨케어",
  field: "콘텐츠",
  basic: false,
  card: "card.webp",
  status: "todo",
  period: [5, 12],
  info: {
    ownerKind: "협업",
    owner: "온결 브랜드팀",
    note: "세럼 출시 캠페인 — 15초 세로 릴스 · 출시 피드. 촬영 전 기획 단계." + NOTE,
    people: [
      { role: "브랜드팀", name: "김새벽", confirm: true },
      { role: "디자인 · 편집", name: "나" },
      { role: "촬영", name: "스튜디오 결" },
    ],
  },
  tasks: [
    { key: "ref", name: "참고안 검토", color: "#d9cbb8", plan: [5, 5], actual: null },
    { key: "shoot", name: "제품 촬영", color: "#a8d8c5", plan: [6, 6], actual: null },
    { key: "reels", name: "릴스 편집", color: "#c9b8ef", plan: [7, 8], actual: null },
    { key: "post", name: "게시", color: "#f4a68f", plan: [9, 10], actual: null },
  ],
  days: {
    0: [["촬영 장소 예약 확인", false, { task: "shoot" }]],
    2: [["실제 용기 · 라벨 받기", false, { task: "shoot", state: "hold", rank: "high" }]],
    8: [["음원 사용 권한 확인", false, { task: "reels", rank: "high" }]],
  },
  items: [
    { f: "01.webp", stage: "ref", task: "shoot", d: -3, t: "10:00:00", memo: "라벨 정면, 왼쪽 위에 문구 자리" },
    { f: "02.webp", stage: "ref", task: "shoot", d: -3, t: "10:05:00", memo: "제형 + 잎, 반사 날아가지 않게" },
    { f: "03.webp", stage: "ref", task: "reels", d: -2, t: "14:00:00", memo: "방울 떨어지기 직전부터 5초 이상" },
    { f: "04.webp", stage: "ref", task: "post", d: -2, t: "14:10:00", memo: "피드 정사각 크롭 구도", cover: true },
  ],
  docs: [
    { f: "d1.hwpx", name: "ONGYEOL_05_촬영요청서.hwpx", memo: "촬영팀에 보낼 요청 목록", d: -2 },
    { f: "d2.docx", name: "ONGYEOL_06_숏폼기획서.docx", memo: "15초 티저 기획", d: -3 },
    { f: "d3.xlsx", name: "ONGYEOL_07_콘텐츠일정.xlsx", memo: "출시 주 콘텐츠 일정", d: -3 },
    { f: "d4.pptx", name: "ONGYEOL_08_15초스토리보드.pptx", memo: "스토리보드 초안", d: -1 },
  ],
  system: {
    colors: [["#6E8B6A", "딥 세이지 · 메인"], ["#C9D6C3", "세이지 · 바탕"], ["#F4F3EE", "밀크 화이트"], ["#9DB59A", "유리 초록 · 포인트"]],
    title: ["montserrat", "ONGYEOL", 300],
    body: ["pretendard", "자막 · 문구 Pretendard"],
    rules: ["라벨은 늘 정면", "왼쪽 위 1/3은 문구 자리로 비우기", "자막은 두 줄까지, 한 줄 14자", "세로 9:16 먼저, 피드는 1:1로 다시"],
    tone: "맑고 촉촉하게, 말수는 적게",
  },
};

// ---------- 5. 여백 매거진 · 편집 · 완료 ----------
const YEOBAEK: SampleSpec = {
  name: "예시 · 여백 매거진",
  label: "여백 매거진",
  field: "편집",
  card: "card.webp", // 표지에는 사방 여백이 있어 카드에서 작아 보여요. 사진 부분만 (2026-12-27)
  basic: false,
  status: "done",
  period: [-28, -8],
  info: {
    ownerKind: "협업",
    owner: "여백 편집실",
    note: "독립 잡지 03호 겨울 도예 특집 「흙이 그릇이 되기까지」 — 표지 · 목차 · 인터뷰 · 화보 · 작업 노트 8쪽. 웹 열람본 납품 완료." + NOTE,
    people: [
      { role: "편집장", name: "윤소담", confirm: true, confirmState: "done" }, // 완료 예시라 컨펌됨 (D245)
      { role: "디자인", name: "나" },
      { role: "사진", name: "백마루" },
    ],
  },
  tasks: [
    { key: "photo", name: "취재 사진", color: "#d9cbb8", plan: [-28, -25], actual: [-28, -25] },
    { key: "cover", name: "표지", color: "#a8d8c5", plan: [-24, -16], actual: [-24, -15] },
    { key: "inner", name: "내지", color: "#c9b8ef", plan: [-20, -13], actual: [-20, -12] },
    { key: "proof", name: "교정", color: "#f4b98f", plan: [-11, -9], actual: [-11, -9] },
    { key: "deliver", name: "납품", color: "#b8c9e8", plan: [-8, -8], actual: [-8, -8] },
  ],
  days: {
    [-11]: [["최종 교정 받기", true, { task: "proof" }]],
    [-9]: [["제호 크기 · 여백 대조", true, { task: "proof" }]],
    [-8]: [["웹 열람본 · PDF 납품", true, { task: "deliver", rank: "high" }]],
  },
  items: [
    { f: "01.webp", stage: "ref", task: "photo", d: -28, t: "11:00:00", memo: "공방 사진 — 창살 빛, 목차와 공방 쪽에 씀" },
    { f: "02.webp", stage: "ref", task: "photo", d: -28, t: "11:05:00", memo: "물레 손 클로즈업, 인터뷰 쪽" },
    { f: "03.webp", stage: "ref", task: "photo", d: -27, t: "15:30:00", memo: "달항아리, 04쪽 화보로" },
    { f: "04.webp", stage: "confirm", task: "cover", d: -24, t: "17:00:00", memo: "표지 첫 시안 — 검은 바탕 · 큰 제호" },
    { f: "05.webp", stage: "confirm", task: "cover", d: -22, t: "14:00:00", memo: "제호 글꼴 비교 — Noto Serif + Bodoni" },
    { f: "06.webp", stage: "confirm", task: "cover", d: -19, t: "16:20:00", memo: "B안 — 제호 띠를 따로 둠", changes: ["검은 바탕 → 크림 바탕", "공방에서 그릇 빚는 손 사진"] },
    { f: "07.webp", stage: "confirm", task: "cover", d: -17, t: "11:10:00", memo: "사방 72px 여백, 제호 161px", changes: ["사진을 띠 없이 바탕 위에", "사방 여백 72px"] },
    { f: "08.webp", stage: "final", task: "cover", d: -9, t: "15:00:00", memo: "표지 확정 — 웹 열람본", approve: true, cover: true, pos: "50% 0%", changes: ["한글 제호 161px → 153px", "영문 제호 양끝을 안쪽에 맞추고 4px 올림"] },
    { f: "09.webp", stage: "final", task: "inner", d: -12, t: "10:00:00", memo: "02 목차 — 03쪽 인터뷰부터 07쪽 작업 노트까지", changes: ["목차 순서 다시 확인"] },
    { f: "10.webp", stage: "final", task: "inner", d: -12, t: "10:05:00", memo: "03 인터뷰 · 손끝으로 읽는 흙" },
    { f: "11.webp", stage: "final", task: "inner", d: -9, t: "14:00:00", memo: "04 화보 · 달항아리의 두 얼굴", changes: ["설명을 오른쪽 빛에 맞춤"] },
    { f: "12.webp", stage: "final", task: "inner", d: -12, t: "10:15:00", memo: "05 공방 · 볕이 먼저 닿는 자리" },
    { f: "13.webp", stage: "final", task: "inner", d: -12, t: "10:20:00", memo: "06 편집 후기 · 기다림의 기록" },
    { f: "14.webp", stage: "final", task: "inner", d: -12, t: "10:25:00", memo: "07 작업 노트 · 물레에서 가마까지" },
    { f: "15.webp", stage: "final", task: "inner", d: -9, t: "14:10:00", memo: "08 뒤표지", changes: ["가상 취재 · 생성 이미지 안내 추가"] },
  ],
  docs: [
    { f: "d1.pdf", name: "여백_03호_도예특집_열람용.pdf", memo: "화면용 8쪽 열람본", d: -8 },
    { f: "d2.hwpx", name: "겨울호_교정이력.hwpx", memo: "최종 교정 기록", d: -9 },
    { f: "d3.docx", name: "겨울호_납품확인서.docx", memo: "납품 확인서 — 편집 원본 · 글꼴 안내", d: -8 },
    { f: "d4.xlsx", name: "인쇄견적_300부.xlsx", memo: "8쪽 300부 인쇄 견적 (가상)", d: -10 },
  ],
  system: {
    colors: [["#482720", "먹밤색 · 글자"], ["#FCF8F0", "한지 · 바탕"], ["#844C38", "흙 · 포인트"], ["#302A24", "먹 · 사진 그늘"]],
    title: ["notoSerif", "여 백", 500],
    body: ["notoSerif", "본문 Noto Serif, 영문 Bodoni Moda"],
    rules: ["표지 좌우 · 아래 여백 72px", "한글 제호 153px, 영문은 양끝 맞춤", "사진은 한 쪽에 한 장", "캡션은 사진의 빛 방향과 맞게"],
    tone: "느리고 단정하게, 흙 냄새 나게",
  },
};


// ---------- 6. 소금빵 가게 첫 오픈 준비 · 가게 준비 · 진행 중 ----------
const BUN: SampleSpec = {
  name: "예시 · 소금빵 가게 첫 오픈 준비",
  start: true,
  label: "소금빵 가게 오픈",
  field: "가게 준비",
  basic: true,
  status: "doing",
  period: [-7, 3],
  info: {
    ownerKind: "개인",
    owner: "나",
    note: "토요일 낮 12시 첫 오픈 — 소금빵 60개 중 30개는 낱개, 나머지는 3개씩 선물 상자 10개. 준비비 8만 원 안에서." + NOTE,
    people: [{ role: "가게 주인", name: "나" }],
  },
  tasks: [
    { key: "look", name: "가게 꾸미기", color: "#f4a68f", plan: [-7, -5], actual: [-7, -5] },
    { key: "photo", name: "빵 사진", color: "#f4b98f", plan: [-5, -4], actual: [-5, -4] },
    { key: "pack", name: "포장", color: "#d9cbb8", plan: [-3, 0], actual: [-3, 0] },
    { key: "notice", name: "오픈 공지", color: "#c9b8ef", plan: [-1, 1], actual: null },
    { key: "open", name: "오픈", color: "#a8d8c5", plan: [3, 3], actual: null },
  ],
  days: {
    [-5]: [["차양 · 진열대 사진 찍기", true, { task: "look" }]],
    [-4]: [["소금빵 · 선물 상자 사진 찍기", true, { task: "photo" }]],
    0: [
      ["상자에 빵 세 개 담아 보고 포장 시간 재기", false, { task: "pack", rank: "high" }],
      ["리본 세트 10개 도착했는지 확인", false, { task: "pack" }],
    ],
    1: [["첫 공지 올리기 — B안 리본 상자", false, { task: "notice", rank: "high" }]],
    2: [["선물 상자 예약 수량 · 수령 시간 다시 확인", false, { task: "open", state: "reply" }]],
    3: [["낱개 3,500원 · 상자 10,500원 표기 확인", false, { task: "open", rank: "urgent" }]],
  },
  items: [
    { f: "01.webp", stage: "ref", task: "look", d: -7, t: "11:00:00", memo: "빨간 줄무늬 차양 — 가게 첫인상" },
    { f: "04.webp", stage: "ref", task: "look", d: -7, t: "11:05:00", memo: "유리 진열대, 빵은 두 줄로" },
    { f: "02.webp", stage: "ref", task: "photo", d: -5, t: "14:20:00", memo: "체크 식탁보 + 버터 — 낱개 판매용 컷" },
    { f: "03.webp", stage: "ref", task: "photo", d: -5, t: "14:30:00", memo: "빨간 리본 상자 — 선물용 컷" },
    { f: "05.webp", stage: "ref", task: "pack", d: -4, t: "10:10:00", memo: "개별 포장지 + 빨간 원 스티커" },
    { f: "06.webp", stage: "ref", task: "pack", d: -4, t: "10:15:00", memo: "크라프트 상자도 후보. 리본은 같은 빨강" },
    { f: "07.webp", stage: "confirm", task: "notice", d: -1, t: "16:00:00", memo: "A안 체크 패턴 — 매장에 붙이기", changes: ["낱개 3,500원 표기"] },
    { f: "08.webp", stage: "confirm", task: "notice", d: -1, t: "16:10:00", memo: "B안 빨간 리본 — 첫 공지는 이걸로", cover: true, changes: ["선물 상자 세 개입 10,500원", "A안 체크 대신 리본 상자 사진"] },
  ],
  docs: [
    { f: "d1.docx", name: "BUN_09_준비노트.docx", memo: "오픈 준비 노트 — 3일 전 · 전날 · 당일", d: -6 },
    { f: "d2.xlsx", name: "BUN_10_예산표.xlsx", memo: "예산 8만 원, 남은 돈 5,100원", d: -6 },
  ],
  system: {
    colors: [["#B3262E", "리본 레드 · 메인"], ["#FBEDE6", "밀크 핑크 · 바탕"], ["#D9963F", "버터 · 빵"], ["#B98A5A", "크라프트 · 보조"]],
    title: ["lora", "Salt Roll", 600],
    body: ["pretendard", "가격 · 안내 Pretendard"],
    rules: ["체크 = 낱개, 리본 = 선물로 나눠 쓰기", "가격은 아래쪽 한 줄, 빨간 글자", "공지는 세로 4:5", "빨강은 리본 · 차양 · 가격에만"],
    tone: "포근하고 달콤하게, 동네 빵집처럼",
  },
};

// ---------- 7. 6평 원룸 셀프 인테리어 · 공간 · 마무리 중 ----------
const ROOM: SampleSpec = {
  name: "예시 · 6평 원룸 셀프 인테리어",
  label: "6평 원룸 인테리어",
  field: "공간",
  basic: true,
  status: "wrap",
  period: [-12, 4],
  info: {
    ownerKind: "개인",
    owner: "나",
    note: "침대 · 붙박이장은 그대로 두고 책상 자리를 새로. 포인트는 파란 의자와 노란 조명 둘만. 예산 50만 원." + NOTE,
    people: [{ role: "집주인 · 꾸미는 사람", name: "나" }],
  },
  tasks: [
    { key: "measure", name: "실측", color: "#d9cbb8", plan: [-12, -11], actual: [-12, -11] },
    { key: "plan", name: "배치 정하기", color: "#b8c9e8", plan: [-10, -6], actual: [-10, -5] },
    { key: "buy", name: "가구 주문", color: "#f4b98f", plan: [-4, -2], actual: [-4, -2] },
    { key: "set", name: "설치", color: "#a8d8c5", plan: [0, 2], actual: [0, 0] },
    { key: "deco", name: "조명 · 액자", color: "#f4e08f", plan: [3, 4], actual: null },
  ],
  days: {
    [-11]: [["입주 전 사진 · 벽 길이 재기", true, { task: "measure" }]],
    [-5]: [["B안 벽면 책상으로 결정", true, { task: "plan", rank: "high" }]],
    [-2]: [["책상 · 의자 · 조명 주문", true, { task: "buy" }]],
    0: [
      ["벽에 120 × 60cm 책상 자리 표시", false, { task: "set", rank: "high" }],
      ["의자 빼고 붙박이장 문 열리는지 보기", false, { task: "set" }],
    ],
    2: [["노트북 화면에 빛 비치는지 → 커튼 조정", false, { task: "set", state: "hold" }]],
    4: [["조명 · 액자 걸기", false, { task: "deco", rank: "low" }]],
  },
  items: [
    { f: "01.webp", stage: "ref", task: "measure", d: -12, t: "10:00:00", memo: "입주 전 — 창 하나, 오른쪽이 붙박이장" },
    { f: "04.webp", stage: "ref", task: "deco", d: -11, t: "21:10:00", memo: "파란 의자 + 노란 조명, 이 조합으로" },
    { f: "05.webp", stage: "ref", task: "deco", d: -11, t: "21:15:00", memo: "침구는 아이보리, 쿠션만 파란 줄무늬" },
    { f: "06.webp", stage: "ref", task: "measure", d: -11, t: "21:20:00", memo: "붙박이장 안 바구니 수납" },
    { f: "07.webp", stage: "confirm", task: "plan", d: -8, t: "15:00:00", memo: "배치도 A — 창가 책상" },
    { f: "08.webp", stage: "confirm", task: "plan", d: -8, t: "15:05:00", memo: "배치도 B — 벽면 책상, 창가를 비워요", changes: ["책상을 창 앞 → 오른쪽 벽으로", "의자도 같이 옮김"] },
    { f: "02.webp", stage: "confirm", task: "plan", d: -6, t: "20:00:00", memo: "A안 그려 봄 — 커튼 열 때 책상 뒤로 손 뻗어야 함" },
    { f: "03.webp", stage: "final", task: "plan", d: -5, t: "20:30:00", memo: "B안 최종 — 창가가 비어서 넓어 보여요", approve: true, cover: true, changes: ["책상 벽면으로", "러그 추가", "파란 의자 · 노란 조명"] },
  ],
  docs: [
    { f: "d1.docx", name: "ROOM_09_준비노트.docx", memo: "준비 노트 — 실측 · 설치 순서", d: -10 },
    { f: "d2.xlsx", name: "ROOM_10_예산표.xlsx", memo: "예산 50만 원, 남은 돈 49,000원", d: -4 },
  ],
  system: {
    colors: [["#1F3FA6", "코발트 · 의자"], ["#F2C94C", "레몬 · 조명"], ["#C89B6A", "오크 · 가구"], ["#F3ECE0", "아이보리 · 벽"]],
    title: ["dmSans", "ROOM / PLAN B", 700],
    body: ["pretendard", "메모 · 치수 Pretendard"],
    rules: ["포인트 색은 파랑 · 노랑 둘만", "책상 120 × 60cm, 벽에 붙여서", "창가는 비워 두기", "붙박이장 문 여는 자리 남기기"],
    tone: "밝고 가볍게, 오래 머물고 싶게",
  },
};

// ---------- 8. 스물네 명의 정원 스몰웨딩 · 행사 · 진행 중 ----------
const VOW: SampleSpec = {
  name: "예시 · 스물네 명의 정원 스몰웨딩",
  label: "정원 스몰웨딩",
  field: "행사",
  basic: true,
  status: "doing",
  period: [-20, 18],
  info: {
    ownerKind: "협업",
    owner: "두 사람",
    note: "하객 24명과 저녁 식사까지 — 아이보리 · 피치 핑크, 초대장과 부케에 같은 리본. 비 오면 실내 B안." + NOTE,
    people: [
      { role: "신랑 · 신부", name: "두 사람", confirm: true },
      { role: "준비 · 디자인", name: "나" },
      { role: "꽃", name: "정원꽃방" },
      { role: "사진", name: "빛담스냅" },
    ],
  },
  tasks: [
    { key: "place", name: "장소 답사", color: "#a8d8c5", plan: [-20, -18], actual: [-20, -18] },
    { key: "card", name: "초대장", color: "#f4b9c8", plan: [-15, -10], actual: [-15, -9] },
    { key: "rsvp", name: "참석 확인", color: "#d9cbb8", plan: [-12, 11], actual: [-12, 0] },
    { key: "seat", name: "자리 배치", color: "#c9b8ef", plan: [-3, 3], actual: [-3, 0] },
    { key: "flower", name: "꽃 · 사진", color: "#f4b98f", plan: [5, 16], actual: null },
    { key: "day", name: "예식", color: "#b8c9e8", plan: [18, 18], actual: null },
  ],
  days: {
    [-18]: [["정원 답사 · 사진", true, { task: "place" }]],
    [-9]: [["초대장 24장 보내기", true, { task: "card", rank: "high" }]],
    0: [
      ["배치도 A · B 두 사람에게 보내기", false, { task: "seat", state: "review", rank: "high" }],
      ["참석 답장 정리 (지금 19명)", false, { task: "rsvp" }],
    ],
    11: [["식사 26인분 · 알레르기 요청 업체에 전달", false, { task: "rsvp", rank: "urgent" }]],
    16: [["비 소식 보고 정원 · 실내 결정", false, { task: "day", state: "hold", rank: "high" }]],
    18: [["15시 꽃 · 16시 가족 사진 · 17시 예식 · 18시 식사", false, { task: "day" }]],
  },
  items: [
    { f: "01.webp", stage: "ref", task: "place", d: -18, t: "14:00:00", memo: "정원 답사 — 연못 쪽 잔디가 평평해요" },
    { f: "02.webp", stage: "ref", task: "flower", d: -17, t: "22:00:00", memo: "플라워 아치 + 의자에 핑크 리본" },
    { f: "03.webp", stage: "ref", task: "flower", d: -17, t: "22:05:00", memo: "긴 식탁 하나, 아치 꽃은 식탁으로 옮기기" },
    { f: "04.webp", stage: "ref", task: "flower", d: -16, t: "10:30:00", memo: "부케 피치 핑크 — 리본은 초대장과 같게" },
    { f: "05.webp", stage: "final", task: "card", d: -10, t: "19:00:00", memo: "초대장 확정 — 세이지 봉투 + 핑크 리본", approve: true, cover: true, changes: ["봉투 아이보리 → 세이지", "리본 폭 넓게"] },
    { f: "06.webp", stage: "ref", task: "flower", d: -8, t: "21:00:00", memo: "촬영 구도 — 아치 아래 뒷모습" },
    { f: "07.webp", stage: "confirm", task: "seat", d: -1, t: "17:00:00", memo: "A안 정원 예식 — 3석씩 4열 양쪽" },
    { f: "08.webp", stage: "confirm", task: "seat", d: -1, t: "17:10:00", memo: "B안 비 오면 실내 — 2석씩 6열", changes: ["아치 대신 실내 꽃 장식", "좌우 3석 × 4열 → 2석 × 6열"] },
  ],
  docs: [
    { f: "d1.docx", name: "VOW_09_준비노트.docx", memo: "준비 노트 — 참석 확인 · 우천 · 시간표", d: -15 },
    { f: "d2.xlsx", name: "VOW_10_예산표.xlsx", memo: "예산 500만 원, 남은 돈 30만 원", d: -12 },
  ],
  system: {
    colors: [["#A4505C", "로즈 · 글자"], ["#EBB5A8", "피치 핑크 · 리본"], ["#8E9E7E", "세이지 · 봉투"], ["#F7F1E8", "아이보리 · 바탕"]],
    title: ["garamond", "Garden Vow", 500],
    body: ["gowunBatang", "안내문 고운바탕"],
    rules: ["초대장 · 부케 · 의자에 같은 리본", "하객 24명, 식사는 26인분", "비 오면 이틀 전 실내 B안", "글자는 로즈, 바탕은 아이보리"],
    tone: "다정하고 조용하게, 저녁빛처럼",
  },
};

export const SAMPLE_SPECS = { moru: MORU, objet: OBJET, tide: TIDE, bun: BUN, room: ROOM, vow: VOW, ongyeol: ONGYEOL, yeobaek: YEOBAEK } as const;
