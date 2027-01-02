// 📚 리픽 기능 목록 — 대문 "할 수 있는 것" · 기능 전체 페이지 · 도움말이 함께 읽어요
// 기능이 생기거나 바뀌면 여기만 고쳐요. 근거: docs/slices.md · docs/decisions.md (D 번호)
// line = 20자 안쪽 한 줄 · steps = 펼쳤을 때 3단계 (중요 기능만) · tour = 따라 해 보기 id (components/tours.ts)

export type FeatureArea = "add" | "find" | "sort" | "project" | "board" | "plan" | "keep" | "learn";

export const FEATURE_AREAS: { id: FeatureArea; label: string; line: string }[] = [
  { id: "add", label: "담기", line: "링크 · 캡처 · 사진 · 문서를 붙여 넣어요" },
  { id: "find", label: "찾기", line: "기억나는 한마디면 돼요" },
  { id: "sort", label: "정리", line: "레퍼런스 · 시안 · 최종본을 나눠요" },
  { id: "project", label: "프로젝트", line: "상태 · 담당자 · 표지까지 한곳에" },
  { id: "board", label: "보드", line: "펼쳐 놓고 꾸며요" },
  { id: "plan", label: "일정", line: "할 일과 기한을 한눈에" },
  { id: "keep", label: "보관", line: "백업하고 다시 불러와요" },
  { id: "learn", label: "배우기", line: "예시와 따라 해 보기" },
];

export interface Feature {
  id: string;
  area: FeatureArea;
  name: string;
  line: string;
  keys?: string; // 단축키
  steps?: [string, string, string];
  tour?: string;
  isNew?: boolean;
  d?: string; // 근거 결정 번호
}

export const FEATURES: Feature[] = [
  // ── 담기 ──
  { id: "add-link", area: "add", name: "링크 붙여 넣기", line: "제목 · 썸네일이 저절로", tour: "add-link", d: "S1 · S2", steps: ["홈이나 프로젝트에서 [＋ 자료 추가]나 폰 아래 [담기]를 눌러요", "[링크 붙여넣기]를 골라 주소를 붙여 넣어요", "[담기]를 누르면 제목과 썸네일이 붙어요"] },
  { id: "add-shot", area: "add", name: "캡처 붙여 넣기", line: "Ctrl V 한 번으로", keys: "Ctrl V", d: "S7" },
  { id: "add-image", area: "add", name: "사진 올리기", line: "여러 장도 한 번에", d: "D212" },
  { id: "add-camera", area: "add", name: "폰 카메라로 담기", line: "찍자마자 프로젝트로", d: "D167 · D233" },
  { id: "add-doc", area: "add", name: "문서 올리기", line: "한글 · 엑셀 · PDF 무엇이든", d: "S27" },
  { id: "add-doc-preview", area: "add", name: "문서 미리보기", line: "열지 않고 첫 장을 봐요", d: "S27b · S27d" },
  { id: "add-gdoc", area: "add", name: "구글 문서 담기", line: "공개 문서는 미리보기까지", d: "S27d" },
  { id: "add-memo", area: "add", name: "담으며 한 줄 메모", line: "나중에 찾을 말을 같이", d: "S1" },
  { id: "add-dup", area: "add", name: "이미 담은 자료 알림", line: "어디 있는지 바로 가요", d: "S8" },
  { id: "add-similar", area: "add", name: "비슷한 캡처 알림", line: "거의 같은 그림을 알려요", d: "S22 · D71" },
  { id: "add-remote", area: "add", name: "어디서나 R 버튼", line: "어느 화면에서든 바로 담기", d: "D139" },
  { id: "add-bring", area: "add", name: "다른 프로젝트에서 가져오기", line: "원본은 그대로 두고", tour: "add-bring", d: "D131", steps: ["프로젝트에서 [＋ 자료 추가]나 폰 아래 [담기]를 눌러요", "[다른 프로젝트에서 가져오기]를 골라요", "가져올 자료를 고르고 [담기]를 눌러요"] },
  { id: "add-progress", area: "add", name: "담는 중 진행 · 취소", line: "많이 담아도 멈추지 않게", d: "D212" },

  // ── 찾기 ──
  { id: "find-word", area: "find", name: "기억나는 말로 찾기", line: "제목 · 메모 · 사이트 이름", keys: "/", tour: "find-word", d: "S4", steps: ["맨 위 검색창을 눌러요 (/ 키도 돼요)", "기억나는 말을 써요", "찾은 자료를 눌러 크게 봐요"] },
  { id: "find-chosung", area: "find", name: "초성으로 찾기", line: "ㄹㄱ → 로고", tour: "find-chosung", d: "S9" },
  { id: "find-josa", area: "find", name: "조사 붙여도 찾기", line: "파랑을 → 파랑", d: "S9" },
  { id: "find-similar", area: "find", name: "비슷한 말로 찾기", line: "주황 → 오렌지", d: "D185 · D200" },
  { id: "find-dict", area: "find", name: "내 사전", line: "나만의 같은 말 등록", d: "D210 · D249" },
  { id: "find-typo", area: "find", name: "오타 · 영어 · 디자인 용어", line: "logo · 로고 · 심벌", d: "D247 · D248" },
  { id: "find-color", area: "find", name: "사진 색으로 찾기", line: "오렌지 → 주황 사진", d: "D200" },
  { id: "find-object", area: "find", name: "사진 속 물건으로 찾기", line: "컵 → 컵이 나온 사진", d: "D202" },
  { id: "find-doc", area: "find", name: "문서 속 글자로 찾기", line: "PDF · 엑셀 안까지", d: "S37" },
  { id: "find-why", area: "find", name: "왜 걸렸는지", line: "찾은 이유를 보여 줘요", d: "D206" },
  { id: "find-tabs", area: "find", name: "결과 좁히기", line: "자료 · 할 일 · 프로젝트 탭", d: "D244" },
  { id: "find-recent", area: "find", name: "최근 · 추천 검색어", line: "검색창을 누르면 펼쳐져요", isNew: true, d: "D338" },
  { id: "find-pick", area: "find", name: "골라서 받기 · 보내기", line: "길게 눌러 선택해요", tour: "sort-out", isNew: true, d: "D338" },

  // ── 정리 ──
  { id: "sort-kind", area: "sort", name: "종류 나누기", line: "레퍼런스 · 시안 · 최종본 · 문서", tour: "stage-kind", d: "S26b", steps: ["프로젝트 [자료] 탭을 열어요", "자료 [⋮]에서 종류를 골라요", "위 탭으로 종류별로 모아 봐요"] },
  { id: "sort-memo", area: "sort", name: "메모 남기기", line: "자료마다 기억할 한 줄", tour: "sort-memo", d: "S31" },
  { id: "sort-copy", area: "sort", name: "골라서 복사 · 이동", line: "여러 자료를 한 번에", tour: "sort-copy", d: "D145 · D236" },
  { id: "sort-select", area: "sort", name: "☑ 선택", line: "골라서 옮기고 지우고", d: "S29 · D271" },
  { id: "sort-note", area: "sort", name: "시안 노트", line: "날짜별로 넘겨 보는 시안", d: "S26d · S26g" },
  { id: "sort-flip", area: "sort", name: "노트 넘김 방식", line: "부드럽게 · 책처럼", d: "D291 ~ D293" },
  { id: "sort-deco", area: "sort", name: "노트 꾸미기", line: "테이프 · 꾸밈 그림", d: "D294 ~ D296" },
  { id: "sort-version", area: "sort", name: "최종본 버전", line: "v1 · v2 · v3로 쌓여요", d: "S26c · D201" },
  { id: "sort-final", area: "sort", name: "확정본 ⭐", line: "결정한 안을 표시", d: "S26c · D197" },
  { id: "sort-changes", area: "sort", name: "바뀐 점", line: "시안마다 고친 내용 목록", d: "S26d" },
  { id: "sort-request", area: "sort", name: "수정 요청", line: "기한 · 요청자와 함께", d: "D204 · D288" },
  { id: "sort-done", area: "sort", name: "✓ 처리 기록", line: "고친 것은 체크", d: "D186" },
  { id: "sort-review", area: "sort", name: "검토 칸", line: "자료 [⋮] 맨 위에서", d: "D184" },
  { id: "sort-big", area: "sort", name: "크게 보기", line: "그림 · 정보 · 메모를 한 창에", d: "D199" },
  { id: "sort-source", area: "sort", name: "사진 원본 링크", line: "어디서 봤는지 · 바로 돌아가기", isNew: true, tour: "sort-source", d: "D405" },
  { id: "sort-doc-view", area: "sort", name: "문서 보기 세 가지", line: "미리보기 · 아이콘 · 목록", d: "S27c" },
  { id: "sort-doc-hide", area: "sort", name: "문서 미리보기 가리기", line: "민감한 문서는 흐리게", d: "S27e" },

  // ── 프로젝트 ──
  { id: "proj-make", area: "project", name: "프로젝트 만들기", line: "이름 하나로 시작", d: "D241" },
  { id: "proj-edit", area: "project", name: "이름 바꾸기 · 지우기", line: "지워도 되돌릴 수 있어요", d: "S13" },
  { id: "proj-dup", area: "project", name: "프로젝트 복제", line: "틀 그대로 새 프로젝트", d: "D129" },
  { id: "proj-pin", area: "project", name: "맨 위 고정", line: "자주 여는 프로젝트를 위로", tour: "sort-pin" },
  { id: "proj-color", area: "project", name: "프로젝트 색", line: "팔레트에서 차례로 · 직접 고르기", d: "D134 · D178" },
  { id: "proj-cover", area: "project", name: "표지 고르기", line: "보이는 위치까지 맞춰요", tour: "sort-cover-pos", d: "S34 · D172" },
  { id: "proj-thumb", area: "project", name: "홈 카드 썸네일", line: "카드에만 보이는 사진", d: "D173" },
  { id: "proj-film", area: "project", name: "필름통 · 묶음 보기", line: "홈에서 보는 두 가지 모양", tour: "sort-card", d: "S34 · D133" },
  { id: "proj-home-kind", area: "project", name: "홈에서 종류 고르기", line: "레퍼런스 · 시안 · 최종본만", d: "S26e" },
  { id: "proj-state", area: "project", name: "진행 상태", line: "시작 전 · 진행 중 · 완료 · 보류", tour: "plan-state", d: "S25m · D157" },
  { id: "proj-people", area: "project", name: "담당자 · 결정권자", line: "역할 · 왕관 · 컨펌", d: "S25n · D226" },
  { id: "proj-contact", area: "project", name: "담당자 연락처", line: "누르면 메일 · 전화 · 메신저", d: "S25o · D224" },
  { id: "proj-space", area: "project", name: "공유 공간 링크", line: "드라이브 · 드롭박스 바로가기", d: "D224" },
  { id: "proj-lock", area: "project", name: "완료한 프로젝트 지키기", line: "넣기 전에 한 번 물어요", d: "D132" },

  // ── 보드 ──
  { id: "board-edit", area: "board", name: "편집하기 · 보기", line: "평소엔 잠금, 누르면 편집", d: "S41 · D74", steps: ["프로젝트 [보드] 탭을 열어요", "[편집하기]를 누르면 옮기고 꾸밀 수 있어요", "[편집 끝내기]를 누르면 배치가 잠겨요"] },
  { id: "board-canvas", area: "board", name: "넓은 대지", line: "피그잼처럼 끝없이", keys: "Space 끌기", d: "D143" },
  { id: "board-zoom", area: "board", name: "확대 · 축소 · 전체 보기", line: "한 화면에 보드 전체", keys: "Ctrl 휠 · Shift 1", tour: "board-overview", d: "S25f · S25g" },
  { id: "board-area", area: "board", name: "구역", line: "이름 붙은 묶음 · 바로 이동", keys: "F", d: "S25g · D268" },
  { id: "board-layer", area: "board", name: "레이어", line: "숨기기 · 잠금 · 순서", keys: "Ctrl Shift H", d: "S25i · D214" },
  { id: "board-undo", area: "board", name: "되돌리기", line: "옮기기 · 지우기까지", keys: "Ctrl Z", d: "D148" },
  { id: "board-mood", area: "board", name: "무드보드 정리", line: "세로 흐름 · 가로 줄", isNew: true, steps: ["[편집하기]를 누르고 [무드보드]를 눌러요", "방향 · 기둥 수 · 간격 · 모서리를 골라요", "안 고르면 사진 전체, 고르면 고른 것만 정리돼요"] },
  { id: "board-tidy", area: "board", name: "자동 정리", line: "비슷한 것끼리 7가지 모양", tour: "board-tidy", d: "D144 · D149", steps: ["[편집하기]를 누르고 [자동 정리]를 눌러요", "모양과 나눌 기준을 골라요", "미리 보고 [적용]을 눌러요"] },
  { id: "board-photo", area: "board", name: "사진 옮기기", line: "틀 안의 사진만 옮기고 키워요", keys: "두 번 누르기", isNew: true, d: "D161", steps: ["틀에 넣은 사진을 두 번 눌러요", "끌어서 옮기고, 흐린 원본 모서리로 키워요", "Enter를 누르면 끝나요"] },
  { id: "board-mask", area: "board", name: "도형 틀에 사진", line: "원 · 별 · 하트 모양으로", d: "D161" },
  { id: "board-link", area: "board", name: "링크 걸기", line: "객체 · 글자 · 프로젝트로", keys: "Ctrl K", isNew: true, steps: ["글자나 객체를 골라요", "Ctrl K를 누르고 주소나 프로젝트 이름을 써요", "링크 해제는 사선 🔗 버튼을 눌러요"] },
  { id: "board-autolink", area: "board", name: "주소 자동 링크", line: "글에 쓴 주소가 링크로", isNew: true },
  { id: "board-linklook", area: "board", name: "링크 색 · 밑줄", line: "글 색 그대로 · 원하는 색", isNew: true },
  { id: "board-num", area: "board", name: "숫자로 위치 · 크기", line: "X Y W H · 회전 · 투명도", d: "S49 · D79", steps: ["보드에서 무엇이든 하나를 골라요", "위에 나온 숫자 칸에 숫자를 써요", "↑↓는 1씩, Shift+↑↓는 10씩 바뀌어요"] },
  { id: "board-flip", area: "board", name: "뒤집기 · 90° 돌리기", line: "좌우 · 위아래", keys: "Shift H · Shift V", d: "D79" },
  { id: "board-rotate", area: "board", name: "자유 회전", line: "모서리 바깥을 끌어요 · Shift 15°", d: "S58 · D88" },
  { id: "board-copy", area: "board", name: "복제", line: "Alt 끌기 · Ctrl D", keys: "Ctrl D", d: "D88" },
  { id: "board-select", area: "board", name: "여러 개 고르기", line: "끌기 · Shift · 올가미", keys: "Ctrl A · Q", d: "S25j · S44" },
  { id: "board-align", area: "board", name: "정렬 · 간격", line: "하나만 골라도 구역 기준", d: "S25j · S55" },
  { id: "board-group", area: "board", name: "그룹", line: "묶어서 같이 옮겨요", keys: "Ctrl G", d: "S50" },
  { id: "board-order", area: "board", name: "맨 앞 · 맨 뒤", line: "겹친 순서 바꾸기", d: "D209" },
  { id: "board-note", area: "board", name: "포스트잇", line: "일반 · 줄 · 체크칸", keys: "M", d: "S38" },
  { id: "board-text", area: "board", name: "글상자", line: "저절로 커지거나 크기 고정", keys: "T", d: "S45" },
  { id: "board-font", area: "board", name: "서체 30개", line: "한글 · 영문 · 필기체", d: "S25k" },
  { id: "board-role", area: "board", name: "글 역할", line: "제목 · 본문을 한 번에 바꿔요", d: "S25l" },
  { id: "board-list", area: "board", name: "목록 · 들여쓰기", line: "☑ · • · 1.", d: "S64" },
  { id: "board-curve", area: "board", name: "휘는 글자", line: "볼록 · 물결 · 동그라미", d: "S48" },
  { id: "board-sticker", area: "board", name: "스티커 · 테이프", line: "글 · 색 · 조각까지 고쳐요", d: "S25b · S65" },
  { id: "board-stamp", area: "board", name: "도장", line: "결재 · 반응 · 내 도장", keys: "D", d: "S60 ~ S63" },
  { id: "board-comment", area: "board", name: "말풍선 의견", line: "답글 · ✓ 해결", keys: "C", d: "S56" },
  { id: "board-pen", area: "board", name: "펜 4종", line: "색연필 · 보드마카 · 붓펜 · 형광펜", keys: "P", d: "S25e · S42" },
  { id: "board-snap", area: "board", name: "꾹 누르면 반듯하게", line: "곧은 선 · 도형으로", d: "S53" },
  { id: "board-eraser", area: "board", name: "지우개", line: "통째로 · 한 변만", keys: "E", d: "S42 · D164 · D166" },
  { id: "board-laser", area: "board", name: "레이저", line: "가리키면 잠깐 남아요", keys: "K", d: "S42" },
  { id: "board-shape", area: "board", name: "도형", line: "네모 · 원 · 다각형 · 별 · 화살표", keys: "S", d: "S43 · D160" },
  { id: "board-face", area: "board", name: "면 나누기", line: "겹친 도형을 조각으로", d: "D165" },
  { id: "board-stroke", area: "board", name: "획 설정", line: "실선 · 파선 · 점선 · 두께", d: "S51" },
  { id: "board-line", area: "board", name: "연결선", line: "옮겨도 따라와요", keys: "L", d: "S25h · D147" },
  { id: "board-color", area: "board", name: "색 만들기", line: "색상환 · 스포이드 · HEX", d: "S39 · D336" },
  { id: "board-source", area: "board", name: "색 출처 · 색 뽑기", line: "색이 나온 사진 자리 보기 · 옮기기", d: "D336" },
  { id: "board-mood", area: "board", name: "분위기 바꾸기", line: "사진 속 색 하나를 바꿔 봐요", tour: "board-mood", isNew: true, d: "D340" },
  { id: "board-cutout", area: "board", name: "배경 지우기", line: "물건만 남기고 PNG로 저장", tour: "board-cutout", isNew: true, d: "D370" },
  { id: "board-flow", area: "board", name: "자료 놓을 곳", line: "디자인 시스템의 상하좌우 · 대각선", isNew: true, d: "D371", steps: ["[편집하기]를 누르고 [자동 정리]를 눌러요", "화살표로 자료 놓을 쪽을 골라요", "대각선은 [함께 채우기]와 [모서리만] 중에 골라요"] },
  { id: "board-palette", area: "board", name: "내 팔레트", line: "6색 × 5세트 · 이름까지", d: "S39 · S40" },
  { id: "board-alpha", area: "board", name: "불투명도 · 색 없음", line: "색 고르는 모든 곳에서", d: "S52" },
  { id: "board-bg", area: "board", name: "보드 배경", line: "배경색 · 도트 켜고 끄기", d: "S54 · S57" },
  { id: "board-kit", area: "board", name: "내 묶음", line: "나만의 템플릿으로 저장", d: "S25c" },
  { id: "board-mine", area: "board", name: "내 스티커 · 내 글꼴", line: "자료에서 스티커 만들기", d: "S25d" },
  { id: "board-system", area: "board", name: "디자인 시스템 틀", line: "색 · 글꼴 · 규칙 · 이미지", d: "D169" },
  { id: "board-style", area: "board", name: "스타일 추출", line: "고른 것에서 색 · 글꼴 뽑기", d: "D170" },
  { id: "board-export", area: "board", name: "이미지로 내보내기", line: "PNG 한 장으로", tour: "board-image", d: "S32 · D95" },
  { id: "board-more", area: "board", name: "보드 여러 개", line: "프로젝트마다 5개까지", tour: "board-more", isNew: true, d: "D339" },
  { id: "board-file", area: "board", name: "보드 내보내기", line: "파일로 받아 이어서 써요", isNew: true, d: "D339" },

  // ── 일정 ──
  { id: "plan-cal", area: "plan", name: "달력", line: "한 달을 한눈에", d: "S26" },
  { id: "plan-timeline", area: "plan", name: "타임라인", line: "끌어서 계획 · 실제 막대", d: "S26 · D274" },
  { id: "plan-todo", area: "plan", name: "할 일 등록", line: "기간 · 담당자 · 우선순위", tour: "plan-todo", d: "D155 · D156", steps: ["프로젝트 [일정] 탭을 열어요", "[＋ 일정 추가]를 눌러 할 일을 써요", "기간과 담당자를 고르면 달력에 보여요"] },
  { id: "plan-work", area: "plan", name: "업무 탭", line: "일반 · 디자인 · 기획별로, 직접 추가도", d: "D385" },
  { id: "plan-pick", area: "plan", name: "여러 개 상태 변경", line: "할 일을 골라 한 번에", tour: "plan-pick", d: "D385" },
  { id: "plan-progress", area: "plan", name: "진행 · 기한 표시", line: "기한 초과도 바로 보여요", d: "D211 · D264" },
  { id: "plan-source", area: "plan", name: "할 일 출처", line: "수정 요청에서 온 할 일", d: "D204 · D211" },
  { id: "plan-sync", area: "plan", name: "상태와 일정이 같이", line: "할 일을 끝내면 상태도", d: "D246" },
  { id: "plan-all", area: "plan", name: "전체를 기간으로", line: "모든 프로젝트 일정 한눈에", d: "D140" },

  // ── 보관 ──
  { id: "keep-backup", area: "keep", name: "백업 내려받기", line: "파일 하나로 전부", tour: "keep-backup", d: "S10", steps: ["오른쪽 위 [프로젝트 백업]을 눌러요", "막대가 다 차면 파일이 내려받아져요", "안전한 곳에 보관해요"] },
  { id: "keep-restore", area: "keep", name: "백업 불러오기", line: "미리 보고 합치기", tour: "keep-restore", d: "S20 · D215" },
  { id: "keep-one", area: "keep", name: "프로젝트 하나만 백업", line: ".repick 파일로", tour: "keep-one", d: "D142" },
  { id: "keep-reset", area: "keep", name: "처음 상태로", line: "모두 지우고 예시부터", d: "D237" },
  { id: "keep-quality", area: "keep", name: "사진 화질 지키기", line: "받은 그대로 저장", d: "D195" },

  // ── 배우기 ──
  { id: "learn-sample", area: "learn", name: "예시 프로젝트 8개", line: "카페 · 축제 · 인테리어…", d: "D171" },
  { id: "learn-hide", area: "learn", name: "예시 숨기기 · 보이기", line: "골라서 · 모두", d: "D235 · D254" },
  { id: "learn-tour", area: "learn", name: "따라 해 보기", line: "실제 화면에서 연습", d: "D168" },
  { id: "learn-faq", area: "learn", name: "자주 묻는 질문", line: "버튼까지 그림으로", d: "D190" },
  { id: "learn-ask", area: "learn", name: "1:1 문의", line: "리픽 안에서 바로", d: "D189" },
];
