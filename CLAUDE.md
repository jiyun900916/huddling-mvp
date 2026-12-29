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
  4. **⏸ 새 소식은 쉬는 중 (2026-12-29 사용자: "새소식을 한동안 하지 말자").** 다시 하자고 할 때까지 소식 줄 · 이름표를 만들지 마. 따라 하기는 계속 만들어. 다시 시작하면 기능마다 알리지 말고 **큰 기능만 가끔 모아 한 번에** 알려.
     아래는 소식을 만들 때의 순서:
     - 순서: `components/news.ts` 맨 위에 한 줄(이름 · 한 문장 · 그림) + `components/tours.ts`에 따라 하기 + 그 버튼 옆 "새 기능" 이름표(`NewsTag`) → 저절로 뜨지 않고 메뉴의 [새 소식]에 모여요 (D362) → 뜬 모습을 사진으로 보여 주고 내 확인 받기 → 기능과 **함께** 배포.
     - 확인받기 전에는 배포하지 마. 색 · 간격 · 문구처럼 작은 고침에는 만들지 마.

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
- docs/design-system.md 디자인 시스템 전체 명세 (토큰 표 · 대비 · 배지 · 부품 · 규격과 다르게 한 것). **화면을 만들거나 고치기 전에 먼저 읽어요**
- docs/design.md 화면별 세부 결정과 까닭 · 처음 본 사람 테스트 (design-system.md와 다르면 그쪽을 따라요)
- docs/16_manual-check.md 사람이 직접 봐야 하는 것 (자동 검사가 못 보는 것)
- docs/17_policy-draft.md 이용약관 · 개인정보 초안과 확인 목록 (지금 쓰는 글은 lib/policy.ts)
- 자동 검사 · 스토리북 명령: tests/browser/README.md
- docs/decisions.md 구현 전 결정 (D1~)
- docs/slices.md 버티컬 슬라이스 목록 (주차별 · 만드는 순서)

### 문서 우선순위 (내용이 다르면 앞의 문서를 따라요)
**decisions.md > slices.md > 06_skeleton.md > 04_prd.md > 05_ideas.md**
- 04 PRD에는 옛 내용(localStorage, 서버 저장, "리픽하기" 등)이 남아 있어요. decisions·slices와 다르면 따르지 말고, 이상하면 먼저 물어봐요.
- 저장은 `lib/store.ts` 창구로만 해요 (decisions D21).

## 내 서비스 (필요하면 나중에 채워요)

- 사용자:
- 서비스 구조:
- 디자인 규칙: 아래 "디자인 핵심 원칙"
- 안전 규칙:

## 디자인 핵심 원칙 (D332)

세부 규칙은 `.claude/rules/`에 역할별로 있어요: design · colors · badges · typography · layout · components · accessibility · ux-writing · testing.

1. **자료가 먼저.** 화면은 사용자의 자료보다 눈에 띄지 않아요. 원본 · 저장된 자료 · 상태 값은 바꾸지 않아요.
2. **값은 `app/tokens.css` 한 곳.** 코드와 문서에 색을 다시 적지 않아요. 고치면 `npm run tokens`, 확인은 `npm run check:tokens`.
3. **색의 뜻은 하나씩.** 로고의 남색은 핵심 버튼, 연보라는 작은 강조, 하늘과 파랑은 고른 것, 노랑은 주의, 상태 색은 배지. 로고는 바꾸지 않아요.
4. **있는 부품을 먼저 써요.** `components/ui.ts`와 공통 부품. 새로 만들면 스토리북에도 넣어요.
5. **누구나 쓸 수 있게.** WCAG 2.2 AA, 키보드, 글자 200%, 너비 320px, 손가락 44px.
6. **하던 곳으로 돌아와요.** 스크롤 · 검색어 · 필터 · 고른 것 · 보드 확대를 지켜요.
7. **있는 그대로 말해요.** 없는 기능을 소개하지 않고, 확인하지 않은 것을 됐다고 하지 않아요. 맞지 않는 규칙은 이유와 대안을 말해요.
