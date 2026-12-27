---
paths: ["app/**", "components/**", "lib/**", "public/about/**", "stories/**", "tests/**"]
---
# 검사

- 고치는 동안: 고친 화면만 보여 주고 멈춰요 (CLAUDE.md의 화면 고치는 순서). 사용자가 OK 하면 아래를 한 번 돌려요.
- 늘: `npm run check:tokens`, `npm run lint`, `npx tsc --noEmit`, `npm run build`.
- 화면을 바꿨으면: `npm run test:a11y`, `npm run test:e2e`, `npm run test:visual`. 부품을 바꿨으면 `npm run test:storybook`. 기능에 닿았으면 `npm run test:regression`.
- 일부러 바꾼 화면이면 사진 비교 결과를 눈으로 본 다음 `npm run test:visual:save`.
- `tests/browser/e2e/a11y-known.json`은 고칠 목록이에요. 새 문제를 숨기려고 늘리지 않아요.
- 시험할 상황: 처음 온 사람, 자료 없음, 자료 많음, 긴 이름, 사진 실패, 저장 실패, 두 번 누르기, 지우고 되돌리기, 키보드.
- 검사는 새 저장소에서만. 사용자의 자료로 시험하지 않아요.
- 자동으로 못 보는 것은 docs/16_manual-check.md. 돌리지 않은 검사를 통과했다고 말하지 않아요. 통과 · 실패 · 확인 못 함을 나눠 말해요.
