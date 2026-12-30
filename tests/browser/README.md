# 🧪 브라우저 검사

기능을 만들거나 고친 뒤, 다른 브라우저에서도 되는지 자동으로 눌러 보는 검사예요.
매번 새 창 · 새 저장소로 열어서 **내가 쓰는 브라우저의 자료와 복사한 내용은 건드리지 않아요.**

## 돌리는 법

앱이 켜져 있어야 해요 (`npm run dev`). 프로젝트 폴더에서:

| 명령 | 무엇을 | 언제 |
|---|---|---|
| `node tests/browser/run.mjs` | 크롬 · 사파리 · 아이폰 | 기능 하나 끝낼 때마다 |
| `node tests/browser/run.mjs all` | 여섯 가지 + 스티커 모두 | 크게 바꿨을 때 |
| `node tests/browser/run.mjs live` | 배포된 사이트 | 배포한 뒤 |
| `node tests/browser/run.mjs safari` | 하나만 | 고치는 중에 |
| `node tests/browser/steps.mjs` | 이용 통계가 무엇을 보내는지 (진짜 통계에는 안 더해져요) | `lib/steps.ts` · `lib/channels.ts` · `Record.tsx`를 고쳤을 때 |
| `node tests/browser/backup-device.mjs chrome:iphone` | 다른 기기에서 되살리기 (사진 내용까지 견줘요) | 백업 · 저장을 고쳤을 때 |
| `node tests/browser/backup-big.mjs` | 사진 600MB 백업 | 백업을 고쳤을 때 |
| `node tests/browser/backup-old.mjs <옛 파일>` | 옛 백업 · 덜 받아진 파일 | 백업 모양을 바꿨을 때 |
| `node tests/browser/pick-delete.mjs iphone` | 지우기 · 되돌리기 · 1분 뒤 비우기 | 지우기를 고쳤을 때 |
| `node tests/browser/cutout.mjs chrome` (android · iphone) | 배경 지우기 처음부터 끝까지 | 배경 지우기 · 보드의 누르기를 고쳤을 때 |
| `node tests/browser/board-wide.mjs` | 디자인 시스템 둘레 여덟 방향 · 옮긴 자료 지키기 | 보드 배치를 고쳤을 때 |
| `node tests/browser/board-spot.mjs chrome` (android) | 보던 자리로 다시 열기 · 전체 보기 | 보드 확대 · 옮기기를 고쳤을 때 |
| `SITE=http://localhost:3001 node tests/browser/backup-bar.mjs chrome` · `backup-when.mjs chrome` (android) | 백업 진행 막대 · 취소 · 끝남 (D379), 프로젝트별 · 전체 백업 날짜 (D378) |
| `SITE=http://localhost:3001 node tests/browser/backup-safe.mjs chrome` (safari · android · iphone) | 백업을 일부러 깨뜨려 다시 만들기 · 멈추기 · 불러올 때 알기 (D380) |
| `SITE=http://localhost:3001 node tests/browser/save-safe.mjs chrome` (safari · android · iphone) | 모든 내려받기가 끊기거나 깨지지 않는지 (D381) |
| `SITE=http://localhost:3001 node tests/browser/dates-steps.mjs chrome` (safari · android · iphone) | 날짜 앞뒤 · 업무별 기본 할 일 · 무드보드 개수 · 자동 정리 크기 (D384) |
| `SITE=http://localhost:3001 node tests/browser/task-color.mjs chrome` (safari · android · iphone) | 일정 색 직접 고르기 · 연한 톤 (D384) |
| `SITE=http://localhost:3001 node tests/browser/work-tabs.mjs chrome` (safari · android · iphone) | 업무 탭 · 직접 추가 · 예시 표시 · 달력 개수 · 색 구분 (D385) |
| `SITE=http://localhost:3001 node tests/browser/todo-pick.mjs chrome` (safari · android · iphone) | 아이콘으로 상태 고르기 · 길게 눌러 여러 개 바꾸기 (D385) |
| `node tests/browser/landing-gain.mjs chrome` (safari · android · iphone) | 대문 '로그인하면' 칸: 차례로 체크 · 줄은 하나 · 사진 비율 · 키보드 · 움직임 줄이기 (D394) |
| `SITE=http://localhost:3002 node tests/browser/auth.mjs chrome` · `member.mjs chrome` (android) | 로그인 · 로그인하면 열리는 기능. 흉내 서버를 써서 `SUPABASE_URL=http://localhost:3399`로 켠 개발 서버가 필요하고, 한 번에 하나씩 | 로그인을 고쳤을 때 |
| `SITE=http://localhost:3001 node tests/browser/fix-flow.mjs chrome` (android) | 붙여 넣기 · 자동 정리와 되돌리기 · 초성과 똑같은 이름 찾기 · 백업 보드 수 (D397) | 찾기 · 보드 정리 · 백업을 고쳤을 때 |
| `SITE=http://localhost:3001 node tests/browser/account.mjs chrome` (android · iphone) | 오른쪽 위 로그인 자리 · 이메일 칸으로 바로 가기 · 약관 요약. 진짜 설정을 읽기만 하고 아무것도 보내지 않아요 | 로그인 자리나 위쪽 막대를 고쳤을 때 |
| `SITE=http://localhost:3001 node tests/browser/member-tone.mjs` | 로그인 전 보정 막대가 값을 지우지 않는지 | 보정 · 잠금을 고쳤을 때 |
| `node tests/browser/shape-hold.mjs` | 폰에서 작은 도형 길게 눌러 고르기 (진짜 손가락 신호) | 보드의 누르기를 고쳤을 때 |
| `node tests/browser/storage-full.mjs <사진 폴더>` · `storage-delete.mjs` · `many-photos.mjs` | 꽉 찬 공간 · 사진 수백 장 (몇 분 걸려요) | 저장을 크게 바꿨을 때 |

✅면 통과, ❌면 어디서 안 됐는지 아래에 나와요. 화면 사진은 내 사용자 폴더의 `repick-check/result`에 있어요.

## 접근성 · 화면 크기 · 흐름 · 사진 비교 · 스토리북 (Playwright + axe)

앱을 켜 두지 않아도 돼요. 배포용으로 만들어 3300번에서 켰다가, 끝나면 저절로 꺼요. 프로젝트 폴더에서:

| 명령 | 무엇을 |
|---|---|
| `npm run test:a11y` | 화면 8가지 × 폰 390 · 태블릿 820 · 노트북 1280 · PC 1920, WCAG 2.2 AA |
| `npm run test:e2e` | 옆으로 밀림 · 화면 밖 버튼 · 깨진 그림 + 사용자 흐름 7가지 |
| `npm run test:visual:save` | 지금 화면을 기준 사진으로 저장 (**처음 한 번**, 일부러 화면을 바꾼 뒤) |
| `npm run test:visual` | 기준 사진과 달라진 곳 찾기 |
| `npm run storybook` | 부품 보기 → http://localhost:6006 |
| `npm run test:storybook` | 부품마다 오류 · 접근성 |
| `npm run test:regression` | 원래 있던 자세한 기능 검사 (`npm run dev`를 켜 두고) |

- 하나만: `npm run test:a11y -- --project=폰 -g 일정`
- 켜 둔 앱을 검사 (PowerShell): `$env:SITE="http://localhost:3000"; npm run test:a11y` → 끝나면 `Remove-Item Env:SITE`
- 실패한 사진과 기록: `repick-check/result/playwright-report/index.html`
- **이미 있는 접근성 문제**는 `e2e/a11y-known.json`에 개수로 적혀 있어요. 새로 생기거나 늘면 ❌예요. 고친 뒤 다시 적기: `$env:UPDATE_A11Y="1"; npm run test:a11y` → `Remove-Item Env:UPDATE_A11Y`
- 자동으로 못 보는 것은 [docs/16_manual-check.md](../../docs/16_manual-check.md)

## 새 컴퓨터에서는 (한 번만)

프로젝트 폴더에서 `npm install`, 그다음 `tests/browser` 폴더에서 `npm install` → `npm run setup` (약 540MB를 `repick-check` 폴더에 받아요. 프로젝트 안에 두면 켜져 있는 앱이 멈춰서 밖에 둬요)

## 한계

- 사파리는 같은 엔진을 윈도우에서, 폰은 화면 크기와 터치를 흉내 낸 거예요. 진짜 기기 확인은 [docs/09_browser-check.md](../../docs/09_browser-check.md)에 적어요.
- 붙여 넣기 · 끌어다 놓기는 신호를 흉내 내요.
- 버튼 이름을 바꾸면 검사도 같이 고쳐야 해요.

## 사파리 엔진을 못 받는 곳 (클라우드 · 리눅스)

`tests/browser/webkit/check.py`가 우분투의 WebKitGTK로 사파리 · 아이폰 크기를 13가지로 검사해요. 준비와 실행은 파일 맨 위에 있어요.
