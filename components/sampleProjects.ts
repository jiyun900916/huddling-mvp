// 🎁 예시 프로젝트 다섯 개의 내용 (decisions D169)
// 진짜 회사 일처럼 꾸민 가상 프로젝트예요. 실제 회사 · 사람이 아니에요.
// 날짜는 숫자 하나: 오늘(처음 들어온 날)에서 며칠 앞(-) · 뒤(+)인지. 진행 상태에 맞게 놓았어요.
// 그림 · 문서는 public/samples/<key>/에 있어요. 그림은 가볍게 WebP로 줄여 두었어요.
// 진행 상태는 이미 있는 것(WORK_STATES)만 써요. 새 상태를 만들지 않아요.

import type { DayCheck, FontId, PickStage, WorkState } from "@/lib/types";
import type { DrawerInfo } from "@/lib/store";

export type SampleImg = {
  f: string;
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
  label: "모루 커피 리뉴얼",
  field: "브랜딩",
  basic: true,
  status: "fixing",
  period: [-14, 13],
  info: {
    ownerKind: "협업",
    owner: "모루 커피",
    note: "동네 로스터리 리뉴얼 — 로고 · 원두 라벨 2종 · 메뉴판 · 매장 홍보물. 간판의 해 모양을 원두 봉투에서도 알아보게." + NOTE,
    people: [
      { role: "운영팀", name: "서지우 매니저", confirm: true },
      { role: "디자인", name: "나" },
      { role: "인쇄", name: "한빛인쇄" },
    ],
  },
  tasks: [
    { key: "survey", name: "매장 조사", color: "#d9cbb8", plan: [-14, -12], actual: [-14, -11] },
    { key: "logo", name: "로고", color: "#a8d8c5", plan: [-10, -6], actual: [-10, -1] },
    { key: "label", name: "라벨", color: "#f4b98f", plan: [-3, 0], actual: [-3, 0] },
    { key: "menu", name: "메뉴판", color: "#c9b8ef", plan: [1, 2], actual: null },
    { key: "promo", name: "홍보물", color: "#f4a68f", plan: [3, 6], actual: null },
    { key: "print", name: "인쇄 교정", color: "#b8c9e8", plan: [7, 13], actual: null },
  ],
  days: {
    [-11]: [["매장 사진 · 소재 정리해서 공유", true, { task: "survey" }]],
    [-6]: [["로고 A · B안 운영팀에 보내기", true, { task: "logo", rank: "high" }]],
    [-1]: [["시안 회의 — B안으로 결정", true, { task: "logo" }]],
    0: [
      ["블렌드 라벨 300g 표기 접착선 다시 보기", false, { task: "label", state: "fixing", rank: "high" }],
      ["디카페인 라벨 노트 문구 확인", false, { task: "label" }],
    ],
    2: [["운영팀 검토 의견 받기", false, { task: "label", state: "reply" }], ["메뉴 가격 최종본 받기", false, { task: "menu", state: "hold", rank: "high" }]],
    5: [["쿠폰 도장 칸 수 정하기", false, { task: "promo", rank: "low" }]],
    13: [["승인본 · 작업 기록 따로 전달", false, { task: "print", rank: "urgent" }]],
  },
  items: [
    { f: "01.webp", stage: "ref", task: "logo", d: -14, t: "10:12:05", memo: "간판 해 모양 — 여기서 출발" },
    { f: "06.webp", stage: "ref", task: "survey", d: -14, t: "10:20:41", memo: "타일 딥그린, 브랜드 메인 컬러 후보" },
    { f: "02.webp", stage: "ref", task: "menu", d: -13, t: "15:03:10", memo: "추출 컷 톤 좋음. 메뉴판 사진 참고" },
    { f: "03.webp", stage: "ref", task: "label", d: -13, t: "15:08:30", memo: "파우치 접착선 위치 꼭 체크" },
    { f: "04.webp", stage: "ref", task: "label", d: -12, t: "11:40:00", memo: "컵에도 같은 영문 로고 쓰기로" },
    { f: "05.webp", stage: "ref", task: "survey", d: -12, t: "11:45:12", memo: "크라프트 + 딥그린 + 오렌지 조합" },
    { f: "07.webp", stage: "confirm", task: "logo", d: -6, t: "17:02:44", memo: "A안 글자만 — 간판에선 잘 읽히는데 좀 심심함" },
    { f: "08.webp", stage: "confirm", task: "logo", d: -6, t: "17:05:20", memo: "B안 해 + 세리프 로고. 운영팀 픽", changes: ["A안 글자에 해 심볼 얹음", "세리프 글꼴로 바꿈"] },
    { f: "09.webp", stage: "confirm", task: "logo", d: -1, t: "16:30:00", memo: "회의 반영: 해 폭 180 → 120, 자간은 그대로", changes: ["해 폭 180 → 120", "글자 간격 유지"] },
    { f: "10.webp", stage: "final", task: "logo", d: 0, t: "10:05:00", memo: "로고 확정 — 딥그린 배경 버전", approve: true, cover: true, changes: ["B안 수정본 그대로 확정", "딥그린 배경 · 크림 글자"] },
    { f: "11.webp", stage: "final", task: "logo", d: 0, t: "10:08:00", memo: "작은 크기용 해 심볼만" },
    { f: "12.webp", stage: "final", task: "logo", d: 0, t: "10:10:00", memo: "브랜드 3색 #19382C · #E56926 · #FAF1DD" },
    { f: "13.webp", stage: "confirm", task: "label", d: 0, t: "14:20:00", memo: "블렌드 라벨 — 300g 표기 접착선에 걸리는지 다시" },
    { f: "14.webp", stage: "confirm", task: "label", d: 0, t: "14:25:00", memo: "디카페인은 코코아 · 아몬드 노트로" },
    { f: "15.webp", stage: "confirm", task: "menu", d: -2, t: "18:10:00", memo: "메뉴판 1차, 가격은 아직 확정 전" },
    { f: "16.webp", stage: "confirm", task: "promo", d: -2, t: "18:20:00", memo: "모닝클럽 쿠폰 앞면" },
    { f: "17.webp", stage: "confirm", task: "promo", d: -2, t: "18:21:00", memo: "도장 8칸? 10칸? 고민 중" },
    { f: "18.webp", stage: "confirm", task: "promo", d: -2, t: "18:30:00", memo: "리오픈 포스터 1차" },
    { f: "19.webp", stage: "confirm", task: "promo", d: -2, t: "18:35:00", memo: "영업시간 안내, 화요일 휴무 맞는지 확인" },
  ],
  docs: [
    { f: "d5.docx", name: "MORU_작업의뢰서.docx", memo: "처음 받은 의뢰서", d: -14 },
    { f: "d1.pptx", name: "MORU_디자인제안.pptx", memo: "회의 때 띄운 A · B안 제안서", d: -6 },
    { f: "d3.hwpx", name: "MORU_시안회의록.hwpx", memo: "회의록 — B안 채택, 해 폭 줄이기", d: -1 },
    { f: "d4.xlsx", name: "MORU_일정과견적.xlsx", memo: "일정이랑 견적", d: -14 },
    { f: "d2.pdf", name: "MORU_수정본검수표.pdf", memo: "수정본 검수표, 라벨 체크 남음", d: 0 },
  ],
  system: {
    colors: [["#19382C", "딥그린 · 메인"], ["#E56926", "선셋 오렌지 · 포인트"], ["#FAF1DD", "크림 · 바탕"], ["#2B2B2B", "먹색 · 글자"]],
    title: ["playfair", "MORU Coffee", 700],
    body: ["pretendard", "본문 · 가격 Pretendard"],
    rules: ["로고 최소 24mm, 해 심볼만 쓸 땐 12mm", "로고 둘레 여백 = 해 높이만큼", "해는 한 면에 하나만", "라벨 300g 표기는 접착선 위로"],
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

// ---------- 3. 2027 바다빛 문화축제 · 홍보물 · 진행 중 ----------
const TIDE: SampleSpec = {
  name: "예시 · 2027 바다빛 문화축제",
  label: "바다빛 문화축제",
  field: "홍보물",
  basic: true,
  status: "doing",
  period: [-12, 15],
  info: {
    ownerKind: "협업",
    owner: "바다빛 축제 기획단",
    note: "해변 야간 공연 축제 — 포스터 · SNS 피드 · 가로 배너. 8월 6~8일, 해솔해변, 무료 공연을 모든 매체에 똑같이." + NOTE,
    people: [
      { role: "기획단", name: "오하람 주무관", confirm: true },
      { role: "디자인", name: "나" },
    ],
  },
  tasks: [
    { key: "site", name: "현장 조사", color: "#b8c9e8", plan: [-12, -10], actual: [-12, -10] },
    { key: "poster", name: "포스터", color: "#f4a68f", plan: [-8, 1], actual: [-8, 0] },
    { key: "feed", name: "피드", color: "#a8d8c5", plan: [3, 5], actual: null },
    { key: "banner", name: "배너", color: "#c9b8ef", plan: [7, 9], actual: null },
    { key: "print", name: "출력 확인", color: "#d9cbb8", plan: [13, 15], actual: null },
  ],
  days: {
    [-4]: [["포스터 A · B안 기획단에 보내기", true, { task: "poster" }]],
    [-1]: [["시안 회의 — 파도 그래픽 B안", true, { task: "poster" }]],
    0: [
      ["날짜를 위로, 해솔해변 크게", false, { task: "poster", state: "doing", rank: "high" }],
      ["8.6~8.8 날짜 모든 매체 통일 확인", false, { task: "poster" }],
    ],
    2: [["기획단 검토 의견 받기", false, { task: "poster", state: "reply" }]],
    4: [["피드 정사각 변환", false, { task: "feed" }]],
  },
  items: [
    { f: "01.webp", stage: "ref", task: "site", d: -12, t: "11:00:00", memo: "해솔해변 항공샷, 지도 대신 써 볼까" },
    { f: "02.webp", stage: "ref", task: "poster", d: -12, t: "18:40:00", memo: "노을 톤 — A안 배경으로" },
    { f: "03.webp", stage: "ref", task: "poster", d: -11, t: "17:55:00", memo: "윤슬 반짝임, 패턴으로 풀어 보기" },
    { f: "04.webp", stage: "ref", task: "poster", d: -11, t: "21:10:00", memo: "빛 궤적 → 파도 그래픽 아이디어" },
    { f: "05.webp", stage: "ref", task: "site", d: -10, t: "20:30:00", memo: "야외 공연 분위기, 무대 크기 참고" },
    { f: "06.webp", stage: "ref", task: "banner", d: -10, t: "20:35:00", memo: "현수막 실제로 걸린 모습" },
    { f: "07.webp", stage: "confirm", task: "poster", d: -4, t: "15:00:00", memo: "A안 노을 사진" },
    { f: "08.webp", stage: "confirm", task: "poster", d: -4, t: "15:05:00", memo: "B안 파도 그래픽 — 채택", changes: ["노을 사진 대신 파도 그래픽", "주황 · 파랑 두 색으로"] },
    { f: "09.webp", stage: "confirm", task: "poster", d: 0, t: "11:20:00", memo: "날짜 위로, 해솔해변 키움", cover: true, changes: ["날짜를 맨 위로", "장소명 크게", "무료 입장 추가"] },
    { f: "10.webp", stage: "confirm", task: "feed", d: 0, t: "16:00:00", memo: "피드 정사각 변환 1차" },
    { f: "11.webp", stage: "confirm", task: "banner", d: 0, t: "16:10:00", memo: "가로 배너, 날짜 글자 작아 보임" },
  ],
  docs: [
    { f: "d5.docx", name: "TIDE_작업의뢰서.docx", memo: "의뢰서 — 8월 6일 저녁 7시 개막", d: -12 },
    { f: "d1.pptx", name: "TIDE_디자인제안.pptx", memo: "포스터 A · B안 제안서", d: -4 },
    { f: "d3.hwpx", name: "TIDE_시안회의록.hwpx", memo: "회의록 — 파도 그래픽으로", d: -1 },
    { f: "d4.xlsx", name: "TIDE_일정과견적.xlsx", memo: "일정이랑 견적", d: -12 },
    { f: "d2.pdf", name: "TIDE_수정본검수표.pdf", memo: "수정본 검수표", d: 0 },
  ],
  system: {
    colors: [["#1F3FAE", "바다 블루 · 제목"], ["#FF5A36", "노을 오렌지 · 파도"], ["#2F6BFF", "윤슬 블루 · 파도"], ["#FFF3D6", "모래 · 바탕"]],
    title: ["pretendard", "바다빛 문화축제", 800],
    body: ["montserrat", "08.06 — 08.08 숫자 Montserrat"],
    rules: ["날짜 → 장소 → 무료 입장 순서 그대로", "날짜는 늘 맨 위", "파도는 주황 · 파랑 두 줄씩", "배너는 날짜를 포스터보다 크게"],
    tone: "시원하고 들뜨게, 멀리서도 읽히게",
  },
};

// ---------- 4. 온결 스킨케어 · 콘텐츠 · 시작 전 (자료가 가장 적어요) ----------
const ONGYEOL: SampleSpec = {
  name: "예시 · 온결 스킨케어",
  label: "온결 스킨케어",
  field: "콘텐츠",
  basic: false,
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
  basic: false,
  status: "done",
  period: [-28, -8],
  info: {
    ownerKind: "협업",
    owner: "여백 편집실",
    note: "독립 잡지 03호 도예 특집 — 표지 · 목차 · 인터뷰 · 화보 8쪽. 열람용 PDF 납품 완료." + NOTE,
    people: [
      { role: "편집장", name: "윤소담", confirm: true },
      { role: "디자인", name: "나" },
      { role: "사진", name: "백마루" },
    ],
  },
  tasks: [
    { key: "photo", name: "취재 사진", color: "#d9cbb8", plan: [-28, -25], actual: [-28, -25] },
    { key: "cover", name: "표지", color: "#a8d8c5", plan: [-24, -18], actual: [-24, -17] },
    { key: "inner", name: "내지", color: "#c9b8ef", plan: [-20, -13], actual: [-20, -12] },
    { key: "proof", name: "교정", color: "#f4b98f", plan: [-11, -9], actual: [-11, -9] },
    { key: "deliver", name: "납품", color: "#b8c9e8", plan: [-8, -8], actual: [-8, -8] },
  ],
  days: {
    [-11]: [["2차 교정 받기", true, { task: "proof" }]],
    [-9]: [["수정본 대조", true, { task: "proof" }]],
    [-8]: [["열람용 PDF 납품", true, { task: "deliver", rank: "high" }]],
  },
  items: [
    { f: "01.webp", stage: "ref", task: "cover", d: -28, t: "11:00:00", memo: "공방 사진 — 표지 A안 후보였음" },
    { f: "02.webp", stage: "ref", task: "inner", d: -28, t: "11:05:00", memo: "물레 손 클로즈업, 인터뷰 펼침면" },
    { f: "03.webp", stage: "ref", task: "cover", d: -27, t: "15:30:00", memo: "달항아리, 결국 표지로" },
    { f: "04.webp", stage: "confirm", task: "cover", d: -20, t: "17:00:00", memo: "표지 A — 비교용으로 보관" },
    { f: "05.webp", stage: "final", task: "cover", d: -17, t: "10:00:00", memo: "표지 B 확정, 제호는 그대로", approve: true, cover: true, changes: ["공방 사진 대신 달항아리"] },
    { f: "06.webp", stage: "final", task: "inner", d: -9, t: "14:00:00", memo: "목차 — 인터뷰 시작 03쪽으로 고침", changes: ["인터뷰 시작 04쪽 → 03쪽"] },
    { f: "07.webp", stage: "final", task: "inner", d: -9, t: "14:05:00", memo: "작가 이름 한이서로 통일", changes: ["작가 이름 표기 통일"] },
    { f: "08.webp", stage: "final", task: "inner", d: -9, t: "14:10:00", memo: "캡션 빛 방향 왼쪽으로 바로잡음", changes: ["캡션의 빛 방향을 사진과 맞춤"] },
  ],
  docs: [
    { f: "d1.pdf", name: "YEOBAEK_09_도예특집_최종본.pdf", memo: "납품한 최종 PDF", d: -8 },
    { f: "d2.hwpx", name: "YEOBAEK_10_교정이력.hwpx", memo: "2차 교정 기록", d: -9 },
    { f: "d3.docx", name: "YEOBAEK_11_납품확인서.docx", memo: "납품 확인서", d: -8 },
    { f: "d4.xlsx", name: "YEOBAEK_12_인쇄견적.xlsx", memo: "실물 인쇄 견적 (따로)", d: -10 },
  ],
  system: {
    colors: [["#2A2622", "먹 · 글자"], ["#F5F0E6", "한지 · 바탕"], ["#A0785A", "흙 · 포인트"], ["#D9D3C7", "회백 · 구분선"]],
    title: ["nanumMyeongjo", "여 백", 800],
    body: ["notoSerif", "본문 Noto Serif, 캡션 7pt"],
    rules: ["제호 크기 · 자리는 호마다 같게", "사진은 한 쪽에 한 장", "캡션은 사진의 빛 방향과 맞게", "작가 이름 표기 하나로 통일"],
    tone: "느리고 단정하게, 흙 냄새 나게",
  },
};

export const SAMPLE_SPECS = { moru: MORU, objet: OBJET, tide: TIDE, ongyeol: ONGYEOL, yeobaek: YEOBAEK } as const;
