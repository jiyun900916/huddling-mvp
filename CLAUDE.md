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
- 화면을 고치면 이 순서로 해 줘 (decisions D117):
  1. 고친 즉시 사진과 "어디를 누르면 보이는지"를 먼저 보여 주고 멈춰. (나는 http://localhost:3000 에서 바로 봐요)
  2. 내가 더 고쳐 달라고 하면 고치고 다시 보여 줘. 이때는 전체 검사 · 배포를 하지 마.
  3. 내가 OK 하면 모아서 **한 번만** `node tests/browser/run.mjs` 검사(모두 ✅) → 커밋 → 배포 확인.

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
- docs/15_usability-review-2026-12-25.md 사용성 평가 (U-01~U-24 · A는 D331로 고침)
- docs/09_browser-check.md 브라우저 확인표 (어디서 되고 안 되는지)
- docs/10_handoff.md 인수인계 (다른 AI · 새 대화에 붙여 넣는 한 장 요약. 기능이 바뀌면 같이 고쳐요)
- docs/12_week3-class-guide.md 3주차 수업 정리 (처음 본 사람도 쓰게 다듬기 · 트랙 · 제출)
- docs/13_week3-apply.md 3주차 → 리픽 적용 목록 (제출 4개 · 랜딩 체크 · 고칠 후보)
- docs/design.md 디자인 기준 (토큰 · 컴포넌트 · 하지 말 것 · 처음 본 사람 테스트). **화면을 만들거나 고치기 전에 먼저 읽어요**
- docs/decisions.md 구현 전 결정 (D1~)
- docs/slices.md 버티컬 슬라이스 목록 (주차별 · 만드는 순서)

### 문서 우선순위 (내용이 다르면 앞의 문서를 따라요)
**decisions.md > slices.md > 06_skeleton.md > 04_prd.md > 05_ideas.md**
- 04 PRD에는 옛 내용(localStorage, 서버 저장, "리픽하기" 등)이 남아 있어요. decisions·slices와 다르면 따르지 말고, 이상하면 먼저 물어봐요.
- 저장은 `lib/store.ts` 창구로만 해요 (decisions D21).

## 내 서비스 (필요하면 나중에 채워요)

- 사용자:
- 서비스 구조:
- 디자인 규칙: docs/design.md (곤색 #1E2B45 · Pretendard · 밝은 화면 하나 · 색은 자료와 상태에만)
- 안전 규칙:
