// 👆 버튼 횟수에 쓰는 이름 (D333). 여기 있는 이름만 세고, 나머지는 "그 밖의 버튼"으로만 세요.
// 버튼 글자에는 프로젝트 이름 · 메모가 들어갈 수 있어서, 화면의 글자를 그대로 보내지 않아요.

export const OTHER = "그 밖의 버튼";
/** 버튼이 아니라 화면을 연 횟수 */
export const OPENED = "화면 열기";

const SAME = [
  // 메뉴
  "홈", "전체 자료", "보드", "일정", "자료", "찾기", "담기", "더 보기", "새 프로젝트", "사용 가이드", "설정 · 백업", "리픽 소개", "리픽 홈으로", "맨 위로", "리모컨 · 도움말",
  "따라 해보기", "자주 묻는 질문", "의견 보내기", "프로젝트 백업", "도움말 닫기",
  // 담기 · 자료
  "자료 추가", "추가하기", "내 프로젝트 만들기", "새 프로젝트 만들기", "자료 메뉴", "내려받기", "선택", "예시 삭제", "프로젝트 정보 수정", "만들기", "취소", "저장",
  // 보드
  "편집하기", "편집 끝내기", "자동 정리", "디자인 시스템", "배경", "이미지로 내보내기", "전체 보기", "실행 취소", "다시 실행",
  // 일정
  "달력", "타임라인", "할 일", "일정 추가", "오늘", "지난달", "다음 달",
  // 소개
  "리픽 시작하기", "브랜드", "브랜드 자료", "이전 슬라이드", "다음 슬라이드",
] as const;

/** 앞뒤만 정해져 있고 가운데에 이름 · 숫자가 들어가는 버튼 → 정해진 이름 하나로 */
const LIKE: [RegExp, string][] = [
  [/^예시 .+ 열기$/, "예시 프로젝트 열기"],
  [/^캡처 크게 보기/, "사진 크게 보기"],
  [/^진행 상태:/, "진행 상태 바꾸기"],
  [/^이 브라우저에만 저장/, "저장 안내 보기"],
  [/^(내 보드에서 )?(따라 )?해 ?보기 ›$/, "체험에서 따라 해 보기"],
  [/ 프로젝트 열기$/, "프로젝트 열기"],
];

export const TAP_NAMES: ReadonlySet<string> = new Set([...SAME, ...LIKE.map(([, name]) => name), OTHER, OPENED]);

export function tapName(label: string): string {
  const t = label.replace(/\s+/g, " ").trim().replace(/^[＋+] ?/, "");
  if (TAP_NAMES.has(t)) return t;
  return LIKE.find(([re]) => re.test(t))?.[1] ?? OTHER;
}

export const TAP_SCREENS = ["홈", "소개", "프로젝트 자료", "보드", "일정", "그 밖의 화면"] as const;
export type TapScreen = (typeof TAP_SCREENS)[number];

export function tapScreen(path: string, view: string | null): TapScreen {
  if (path === "/") return "홈";
  if (path.startsWith("/about")) return "소개";
  if (!path.startsWith("/drawer/")) return "그 밖의 화면";
  return view === "board" ? "보드" : view === "plan" ? "일정" : "프로젝트 자료";
}
