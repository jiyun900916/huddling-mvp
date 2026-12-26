---
paths: ["app/**", "components/**", "stories/**"]
---
# 글자

- Pretendard 하나. 보드에서 사용자가 고르는 글꼴은 예외예요.
- `text-display` `text-h1` `text-h2` `text-h3` `text-title` `text-body-lg` `text-body` `text-ui` `text-caption`. 새 크기를 만들지 않아요. 큰 제목은 폰에서 저절로 작아져요.
- 12px(`text-xs`)은 도구 칸의 짧은 이름표까지만. 놓치면 안 되는 말에는 쓰지 않아요.
- 입력칸은 16px (폰에서 화면이 확대되지 않게).
- 굵기 400 · 500 · 600, 700은 큰 제목 셋에만. 모든 글을 굵게 하지 않아요.
- 한글 낱말은 중간에서 끊지 않아요. 긴 이름 · 파일 이름 · 주소 · 메모로 확인하고, 줄이면 `title`로 전체를 보여 줘요. 글자 수 안내는 `LenHint`.
