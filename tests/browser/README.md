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

✅면 통과, ❌면 어디서 안 됐는지 아래에 나와요. 화면 사진은 내 사용자 폴더의 `repick-check/result`에 있어요.

## 새 컴퓨터에서는 (한 번만)

`tests/browser` 폴더에서 `npm install` → `npm run setup` (약 540MB를 `repick-check` 폴더에 받아요. 프로젝트 안에 두면 켜져 있는 앱이 멈춰서 밖에 둬요)

## 한계

- 사파리는 같은 엔진을 윈도우에서, 폰은 화면 크기와 터치를 흉내 낸 거예요. 진짜 기기 확인은 [docs/09_browser-check.md](../../docs/09_browser-check.md)에 적어요.
- 붙여 넣기 · 끌어다 놓기는 신호를 흉내 내요.
- 버튼 이름을 바꾸면 검사도 같이 고쳐야 해요.
