---
paths: ["components/**", "stories/**", "lib/types.ts"]
---
# 상태 배지

- `StateBadge`(`components/WorkState.tsx`)를 써요. 누르는 배지는 `BADGE` 크기 + `statePill`. 색과 아이콘을 따로 만들지 않아요.
- 색 + 아이콘 + 이름을 함께. 이름을 숨기면 `nameless`로 읽어 주는 이름을 남겨요. 아이콘과 글자는 같은 색.
- 색 배지 밖의 아이콘(달력 · 고르기 단추 · 목록)은 `StateIcon bright`(맑은 색 `state-*-icon`)이고 옆 이름은 보통 글자색이에요. 진행 막대는 `stateBar`(`state-*-bar`). 배지 안에는 쓰지 않아요 (D384).
- 크기: `sm` 표와 좁은 칸, `md` 기본, `lg` 강조. 그림자 · 투명도 · 테두리 없음.
- 상태의 이름과 저장 값은 `lib/types.ts`의 `WORK_STATES`. 모양을 고치면서 값을 바꾸지 않아요.
- '제외'는 앱에 없는 상태예요. 기능이 정해지기 전에는 화면에 넣지 않아요.
- 배지 색은 버튼과 제목에 쓰지 않아요. 모든 정보를 배지로 만들지 않아요.
