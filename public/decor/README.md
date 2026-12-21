# 노트 꾸밈 SVG (D295)

노트 사진 위에 붙는 꾸밈 그림이에요. **여기 파일을 바꾸면 앱에 그대로 반영돼요.**

## 폴더 = 종류 (영문 4가지)

| 폴더 | 꾸미기 창 이름 |
|---|---|
| `tape/` | 테이프 |
| `masking-tape/` | 마스킹 테이프 |
| `sticker/` | 스티커 |
| `ribbon/` | 리본 |

## 파일 이름 = 모양 · 무늬 특징

- 영문 소문자, 낱말 사이는 `-` (예: `zigzag-check.svg` = 톱니 끝 + 체크)
- 앞: 모양(`zigzag`, `corner`, `banner-v-cut`) → 뒤: 무늬(`stripe-diagonal`, `check`, `dot`)
- 색은 이름에 넣지 않아요 — 색은 앱에서 골라 칠해요 (아래 규칙)

## 그리는 규칙

- 고른 색으로 칠할 곳: `fill="currentColor"` (반투명은 `fill-opacity`)
- 흰 무늬 · 테두리: `#fff`, 그림자 선: `#000` + 낮은 opacity
- `viewBox` 크기 = 기본 크기(px). 더 크게 붙일 땐 `DECOR_VARIANTS`의 `scale`로 키워요 (벡터라 안 깨져요). 기울기는 앱이 그림 안에서 돌려요 (CSS로 돌리면 가장자리가 깨져요)
- 무늬 `<pattern id>`는 파일 안에서만 겹치지 않으면 돼요 (앱이 이름 앞에 고유 번호를 붙여요)

## 새 꾸밈 더하기

1. 알맞은 폴더에 SVG를 넣어요
2. `components/NoteTape.tsx`의 `DECOR_VARIANTS`에 한 줄(한글 이름 · 붙는 자리)을 더해요
3. `npm run decor` → `lib/decor-art.ts`가 다시 만들어져요 (`npm run dev` · `npm run build` 때도 저절로 돌아요)
