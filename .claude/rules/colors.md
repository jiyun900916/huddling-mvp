---
paths: ["app/**", "components/**", "public/about/**", "stories/**", "scripts/*tokens*"]
---
# 색

- 실버(`#E8EBF0` · `#D8DCE5` · `#626B78`)는 비활성 전용이에요. 판 · 버튼 바탕 · 그라데이션 · 광택에 쓰지 않아요.
- 값은 `app/tokens.css`에만 적어요. 다른 파일이나 문서에 HEX를 다시 적지 않아요. 고친 뒤 `npm run tokens` → `npm run check:tokens`.
- 화면과 부품은 쓰임 이름을 써요: `text-primary/secondary/tertiary`, `bg-page/surface/muted/hover`, `bg-action`, `bg-selected`, `bg-info/warning/danger/success`, `border-subtle/default/control`. 원본 이름(`gray-200`)은 맞는 쓰임 이름이 없을 때만.
- 남색(`bg-action` + `text-on-action`)은 핵심 버튼에만. 연보라(`brand`)는 제목 형광펜과 일정 기간 같은 작은 강조에만 쓰고 버튼에는 쓰지 않아요. 소개 화면 이름표처럼 짧은 강조 글자는 짙은 파랑 `text-brand` (2026-12-27 사용자 선택, 링크에는 쓰지 않아요). 버튼 색을 바꿀 때는 `--color-navy-*`, 강조색은 `--color-brand-*`만 고쳐요.
- 고른 것은 `bg-selected` + `text-selected` + 굵게. 글자 칩 · 탭에는 파랑 테두리를 넣지 않아요 (2026-12-27 사용자: 바탕과 굵은 글자로 충분해요). 바탕이 안 보이는 사진 · 보드의 칸만 파랑 테두리로 알려요. 그 위 보조 글자는 `text-secondary`를 써요 (`text-tertiary`는 4.46 : 1).
- 노랑은 주의와 표시에만. 연보라와 노랑은 글자색으로 쓰지 않고, 그 위에 흰 글자를 쓰지 않아요.
- `border-subtle/default`는 장식용이에요. 글 입력칸은 카드 선과 같은 옅은 `border-control`에 흰 바탕(`bg-surface`)을 꼭 함께, 올렸을 때 · 누를 때 · 쓰는 중의 선은 `app/globals.css`의 공통 규칙이 정해요(회색 선 버튼도 같아요, 색은 `tokens.css`의 `--border-color-control` 세 줄). 화면에 따로 적지 않아요, 체크 상자처럼 선으로 알아보는 것은 `border-mark` (D395).
- 색을 고르는 단추에서 고른 것은 둘레 선 없이 **칸 안의 ✓** (`lib/softColor.ts`의 `pickVar` + `PICK_ON`). 진한 색에는 흰 ✓, 옅은 색에는 회색 ✓(`checkInk`). 이름이 있으면 파랑 대신 검정 굵은 글씨예요. 색이 없는 칸은 `PICK_BLANK`(하늘 바탕), 끌어다 놓을 자리만 `PICK_RING` (D397).
- 색만으로 알리지 않아요. 아이콘이나 글을 함께 써요.
- 투명도를 쓰면 겹친 뒤의 색으로 대비를 다시 재요.
- 사용자 사진 · 파일 · 고른 색과 로고 색은 건드리지 않아요. 보드와 크게 보기의 바탕은 중립색이에요.
- 카드 · 사진에 마우스를 올린 선은 `hover:border-hover` · `hover:ring-hover`(옅은 하늘색)만 써요. 고르는 칩은 `hover:text-selected`도 함께 (D374).
