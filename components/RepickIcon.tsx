// 🎨 리픽 아이콘 96종 (decisions D187) — 사용자가 만든 Repick-Icons 묶음 (선 #294F85 · 점 #FFCA36 · 바탕 #F3F6FA)
// 노란 점(accent)은 "여기가 시작이에요 · 처음 보는 주제" 같은 안내 자리에만 붙여요. 단추 · 메뉴 · 목록처럼 여러 번 나오는 곳은 점 없이.
//   - <RepickIcon name="archive" tile accent />  안내 카드 · 도움말 장 · 빈 화면의 큰 그림 (52px 바탕 타일)
//   - <RepickIcon name="archive" accent />       안내 카드 제목 옆 (24px, 투명)
//   - <RepickIcon name="search" />               단추 · 탭 · 메뉴 (점 없음, 글자색을 따라가요)

export const REPICK_PATHS = {
  "add": "M3 12H21M12 3V21", // 추가
  "all": "M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17", // 전체
  "archive": "M2 8L5 3H19L22 8V20H2ZM2 8H22M9 12H15", // 백업
  "attachment": "M20 11L11 20A5.657 5.657 0 0 1 3 12L12 3A4.243 4.243 0 0 1 18 9L9 18A2.121 2.121 0 0 1 6 15L14 7", // 첨부 (원본의 둥근 반지름을 선 사이 거리의 반으로 맞춤 — 꺾임 없앰)
  "auto-layout": "M3 6H11V14H3ZM15 13H21V21H15ZM3 18H11M18 2V9M14.5 5.5H21.5", // 자동정리
  "board": "M3 3H21V21H3ZM9 3V21M9 11H21", // 보드
  "calendar": "M3 5H21V21H3ZM7 2V8M17 2V8M3 10H21M7 14H9M13 14H15M7 17H9", // 일정
  "capture": "M3 8V3H8M16 3H21V8M21 16V21H16M8 21H3V16 M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0", // 캡처
  "check": "M4 12L10 18L20 6", // 체크
  "chevron-down": "M5 9L12 16L19 9", // 펼치기
  "chevron-left": "M15 5L8 12L15 19", // 이전
  "chevron-right": "M9 5L16 12L9 19", // 다음
  "chevron-up": "M5 15L12 8L19 15", // 접기
  "clock": "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M12 6V12L16 15", // 기한
  "close": "M5 5L19 19M5 19L19 5", // 닫기
  "cloud": "M6 18A5 5 0 0 1 6 8A7 7 0 0 1 19 10A4 4 0 0 1 18 18Z", // 클라우드
  "collapse": "M3 9H9V3M15 3V9H21M21 15H15V21M9 21V15H3", // 축소화면
  "collect": "M2 13H8L10 16H14L16 13H22V21H2ZM6 10V4H18V10M10 8H14", // 자료담기
  "comment": "M3 4H21V17H10L5 21V17H3ZM7 9H17M7 13H13", // 댓글
  "compare": "M3 5H9V19H3ZM15 5H21V19H15ZM12 2V22", // 시안비교
  "complete": "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M7 12L11 16L17 9", // 완료
  "connect": "M7 5H14Q18 5 18 9V15M6 8V15Q6 19 10 19H15 M2 5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M15 19a3 3 0 1 0 6 0a3 3 0 1 0 -6 0", // 연결선
  "contact": "M2 5H22V19H2ZM2 6L12 13L22 6", // 문의
  "copy": "M8 8H21V21H8ZM5 16H3V3H16V5", // 복사
  "cover": "M5 21V3H20V21ZM5 17H20M9 8H16M9 11H13", // 표지
  "delete": "M3 6H21M9 6V3H15V6M5 6L6 21H18L19 6M10 10V17M14 10V17", // 삭제
  "design-system": "M3 4H11V12H3ZM15 4H21V20H15Z M4 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0", // 디자인시스템
  "document": "M5 2H14L20 8V22H5ZM14 2V8H20M9 12H16M9 16H14", // 문서
  "download": "M12 2V14M7 9L12 14L17 9M3 15V20H21V15", // 내려받기
  "draft": "M3 4H21V20H3ZM3 9H21M8 9V20M12 13H17M12 16H15", // 시안
  "duplicate": "M8 8H21V21H8ZM5 16H3V3H16V5M11 14H18M14.5 11V18", // 복제
  "edit": "M4 15L16 3L21 8L9 20L3 21ZM13 6L18 11", // 편집
  "excluded": "M5 19L19 5", // 제외
  "expand": "M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15", // 전체화면
  "faq": "M3 3H21V18H10L5 21V18H3ZM9 8C9 5 15 5 15 8Q15 10 12 11V12M12 15H12.1", // 자주묻는질문
  "favorite": "M12 2L15 9L22 10L17 15L18 22L12 18L6 22L7 15L2 10L9 9Z", // 즐겨찾기
  "feedback": "M2 3H18V14H9L5 17V14H2ZM8 18H15L19 21V18H22V8", // 피드백
  "filter": "M2 4H22L15 12V18L9 21V12Z", // 필터
  "final": "M4 3H20V21H4ZM8 11L11 14L16 8M8 18H16", // 최종본
  "finishing": "M4 20V4H20V20ZM4 12H20M12 4V20M7 8H9M15 8H17M7 16H9", // 마무리중
  "folder": "M2 5Q2 4 4 4H9L12 7H22V20H2ZM2 10H22", // 폴더
  "font": "M2 20L9 4L16 20M5 14H13M16 10H22M19 10V20", // 글꼴
  "grid": "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z", // 묶음보기
  "guide": "M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21", // 사용방법
  "help": "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M9 9C9 5 16 5 15 10Q15 11 12 13V14M12 17H12.1", // 도움말
  "history": "M3 4V10H9M3 10A9 9 0 1 1 5 18M12 6V12L17 12", // 변경이력
  "home": "M2 11L12 3L22 11M5 9V21H10V14H14V21H19V9", // 홈
  "image": "M2 4H22V20H2ZM2 17L8 11L13 16L16 13L22 19 M14 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0", // 이미지
  "in-progress": "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M10 8L16 12L10 16Z", // 진행중
  "incomplete": "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3Z", // 미완성
  "info": "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M12 11V17M12 7H12.1", // 정보
  "layers": "M2 8L12 3L22 8L12 13ZM2 13L12 18L22 13M2 18L12 23L22 18", // 레이어
  "link": "M10 8L14 4A4.243 4.243 0 0 1 20 10L16 14M8 10L4 14A4.243 4.243 0 0 0 10 20L14 16M8 16L16 8", // 링크 (둥근 반지름을 선 사이 거리의 반으로 맞춤)
  "list": "M8 5H21M8 12H21M8 19H21M3 5H4M3 12H4M3 19H4", // 목록
  "lock": "M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17", // 잠금
  "memo": "M3 3H21V15L15 21H3ZM15 21V15H21M7 8H17M7 12H12", // 메모
  "more-vertical": "M12 5H12.1M12 12H12.1M12 19H12.1", // 세로더보기
  "more": "M5 12H5.1M12 12H12.1M19 12H19.1", // 더보기
  "move": "M2 6H10L12 8H22V21H2ZM8 14H16M13 11L16 14L13 17", // 이동
  "needs-revision": "M10 4Q12 1 14 4L22 18Q23 21 20 21H4Q1 21 2 18ZM12 9V14M12 17H12.1", // 수정필요
  "new-project": "M2 5H9L12 8H22V21H2ZM12 11V18M8.5 14.5H15.5", // 새프로젝트
  "not-started": "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M12 2V5M12 19V22M2 12H5M19 12H22M8 12H8.1M12 12H12.1M16 12H16.1", // 시작전
  "notification": "M4 18Q6 15 6 10A6 6 0 0 1 18 10Q18 15 20 18ZM10 21H14M12 2V4", // 알림
  "on-hold": "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M6 18L18 6", // 보류
  "palette": "M12 3C0 3 -1 21 11 21Q14 21 13 17Q12 14 17 14C25 14 22 3 12 3Z M6 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0 M10 8a1 1 0 1 0 2 0a1 1 0 1 0 -2 0 M15 9a1 1 0 1 0 2 0a1 1 0 1 0 -2 0", // 색상
  "pin": "M8 3H18M10 3L8 11L4 15H20L16 11L15 3M12 15V22", // 고정
  "preview": "M2 12Q12 -3 22 12Q12 27 2 12Z M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0", // 미리보기
  "priority": "M5 22V3H19L16 8L19 13H5", // 우선순위
  "project": "M2 6H10L12 8H22V21H2ZM5 3H13L15 5H20", // 프로젝트
  "rename": "M3 6H21V18H3ZM10 3H14M12 3V21M10 21H14", // 이름변경
  "restore": "M3 5V11H9M3 11A9 9 0 1 1 6 19M12 7V12L15 14", // 복원
  "review": "M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0 M15 15L21 21M7 10L9 12L13 8", // 검토중
  "revising": "M3 16L15 4L20 9L8 21H3ZM12 7L17 12M13 20H21", // 수정중
  "rows": "M2 4H22V10H2ZM2 14H22V20H2ZM8 4V10M8 14V20", // 줄보기
  "sample": "M3 10H21V21H3ZM2 6H22V10H2ZM12 6V21M12 6C2 7 6 -3 12 6C18 -3 22 7 12 6", // 예시
  "save": "M3 3H16L21 8V21H3ZM7 3V9H16V3M7 21V14H17V21", // 저장
  "search": "M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0 M15 15L21 21", // 검색
  "select": "M3 3H21V21H3ZM7 12L11 16L17 9", // 다중선택
  "settings": "M3 6H9M15 6H21M3 18H6M12 18H21 M9 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M6 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0", // 설정
  "share": "M2 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M15 5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M15 19a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M8 11L15 6M8 13L15 18", // 공유
  "sort": "M3 5H15M3 11H12M3 17H9M18 6V20M14 16L18 20L22 16", // 정렬
  "sticker": "M3 3H21V14L14 21H3ZM14 21V14H21", // 스티커
  "storage": "M3 15L6 4H18L21 15V20H3ZM3 15H21M7 17.5H9", // 저장공간
  "tag": "M3 3H12L22 13L13 22L3 12Z M6.5 8a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0", // 태그
  "task": "M8 4H4V22H20V4H16M8 2H16V7H8ZM8 14L11 17L16 11", // 할일
  "team": "M5.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0 M2 20C2 11 16 11 16 20ZM16 5C21 5 21 12 16 12M18 14Q22 15 22 20", // 팀
  "text": "M3 7V4H21V7M12 4V20M8 20H16", // 글상자
  "trash-restore": "M3 6H21M9 6V3H15V6M5 6L6 21H18L19 6M9 14L12 11L15 14M12 11V18", // 휴지통복원
  "unlock": "M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7M12 14V17", // 잠금해제
  "upload": "M12 15V3M7 8L12 3L17 8M3 15V20H21V15", // 불러오기
  "urgent": "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M12 7V13M12 17H12.1", // 긴급
  "user": "M8 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M4 21C4 11 20 11 20 21Z", // 사용자
  "video": "M2 5H16V19H2ZM16 10L22 7V17L16 14Z", // 동영상
  "waiting": "M3 4H21V17H10L5 21V17H3ZM7 10H7.1M12 10H12.1M17 10H17.1", // 피드백대기
  "zoom-in": "M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0 M15 15L21 21M7 10H13M10 7V13", // 확대
  "zoom-out": "M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0 M15 15L21 21M7 10H13", // 축소
} as const;
export type RepickIconName = keyof typeof REPICK_PATHS;

export const LINE = "var(--color-gray-900)"; // 값은 app/tokens.css (D332)
export const ACCENT = "var(--color-yellow-500)";
export const TILE = "var(--color-gray-100)";

export default function RepickIcon({
  name,
  accent = false,
  tile = false,
  size,
  className = "",
}: {
  name: RepickIconName;
  accent?: boolean; // 노란 점
  tile?: boolean; // 52px 바탕 타일 (안내용)
  size?: number;
  className?: string;
}) {
  const d = REPICK_PATHS[name];
  if (tile) {
    const s = size ?? 52;
    return (
      <svg aria-hidden width={s} height={s} viewBox="0 0 52 52" className={`shrink-0 ${className}`}>
        <rect width="52" height="52" rx="13" fill={TILE} />
        <g transform="translate(14 14)">
          <path d={d} fill="none" stroke={LINE} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />
        </g>
        {accent && <circle cx="35" cy="34" r="2.5" fill={ACCENT} />}
      </svg>
    );
  }
  const s = size ?? 24;
  return (
    <svg aria-hidden width={s} height={s} viewBox="0 0 24 24" className={`inline-block shrink-0 align-[-0.2em] ${className}`}>
      <path d={d} fill="none" stroke={accent ? LINE : "currentColor"} strokeWidth={Math.max(1.8, 36 / s)} strokeLinejoin="round" strokeLinecap="round" />
      {accent && <circle cx="20.7" cy="20.7" r="2.3" fill={ACCENT} />}
    </svg>
  );
}
