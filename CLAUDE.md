# CLAUDE.md

허들링 클럽 6회차 사이클 "나만의 MVP 만들고 홍보하기" 스타터 템플릿이에요.
Claude는 작업을 시작하기 전에 이 파일을 먼저 읽어요.

@AGENTS.md

## 기본 세팅

### 기술 스택
- Next.js (App Router, TypeScript) + Tailwind CSS
- 배포: Vercel — https://huddling-mvp-jet.vercel.app (2026-12-08 첫 배포, GitHub main에 푸시하면 자동 배포)
- 데이터베이스와 로그인(Supabase)은 필요한 주차에 연결해요.

### 기본 규칙
- 설명은 코딩을 처음 하는 사람도 이해할 수 있는 쉬운 말로 해 줘.
- 파일을 바꾸거나 명령을 실행하기 전에 무엇을 할지 먼저 말해 줘.
- 기능을 만들기 전에 docs/ 폴더의 문서를 먼저 읽어 줘.
- 근거가 없는 내용은 '가정'이라고 표시해 줘.
- 모르거나 애매한 부분은 나에게 먼저 질문해 줘.
- 내가 직접 클릭하거나 로그인해야 하는 건 한 단계씩 알려 줘.
- 비밀 키(.env, API 키, 비밀번호)는 코드나 GitHub에 올리지 마.
- 기능을 만들거나 고치면 커밋 전에 `node tests/browser/run.mjs`로 검사하고, 모두 ✅인지 확인해 줘 (앱이 켜져 있어야 해요 · decisions D115).

### 문서 위치
- docs/01_market.md 시장조사
- docs/02_interview.md 인터뷰
- docs/03_domain-story.md 도메인 스토리
- docs/04_prd.md PRD
- docs/05_ideas.md 아이디어 모음 (상태 표시 포함)
- docs/06_skeleton.md 프로젝트 뼈대 (2주차 만들기 기준 — 여기 없는 기능은 만들지 않아요)
- docs/07_recruit-survey.md 테스터 모집 설문 (Tally)
- docs/08_week2-class-guide.md 2주차 수업 → 리픽 적용 가이드 (실습 프롬프트·제출)
- docs/08b_week2-transcript.md 2주차 라이브 강사 말 받아쓰기 정리본 (영상 시간 포함)
- docs/09_browser-check.md 브라우저 확인표 (어디서 되고 안 되는지)
- docs/decisions.md 구현 전 결정 (D1~)
- docs/slices.md 버티컬 슬라이스 목록 (주차별 · 만드는 순서)

### 문서 우선순위 (내용이 다르면 앞의 문서를 따라요)
**decisions.md > slices.md > 06_skeleton.md > 04_prd.md > 05_ideas.md**
- 04 PRD에는 옛 내용(localStorage, 서버 저장, "리픽하기" 등)이 남아 있어요. decisions·slices와 다르면 따르지 말고, 이상하면 먼저 물어봐요.
- 저장은 `lib/store.ts` 창구로만 해요 (decisions D21).

## 내 서비스 (필요하면 나중에 채워요)

- 사용자:
- 서비스 구조:
- 디자인 규칙:
- 안전 규칙:
