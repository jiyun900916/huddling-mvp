# 디자인 시스템 (전체 명세)

> 색 · 글자 · 모서리 · 그림자 · 움직임의 **값은 [`app/tokens.css`](../app/tokens.css) 한 곳에만 적어요.** 아래 표와 소개 페이지 토큰, 가이드 목록은 거기서 저절로 만들어져요 (`npm run tokens`).
> 검사: `npm run check:tokens` (대비 · 문서와 코드가 같은지 · 색을 또 적은 곳) · 견본: 개발 서버의 `/design`(색 · 대비 · 눌러 보기)과 `npm run storybook`(부품별 상태 · 접근성). 둘 다 실제 부품을 가져다 써요
> 역할별 규칙: [`.claude/rules/`](../.claude/rules) · 화면별 세부 결정: [design.md](design.md) · 왜 이렇게 정했는지: [decisions.md](decisions.md) D332

## 1. 방향

- 맑고 새롭고 정돈되고 쓰기 쉬운 화면. 사용자의 자료가 먼저 보이고 화면은 비켜 줘요.
- 방향: 깊은 남색 + 연보라 + 맑은 하늘. 핵심 버튼은 로고의 남색, 강조는 연보라, 고른 것은 하늘과 파랑, 주의는 노랑이에요. 로고(남색 R · 노랑 화살표)는 바꾸지 않아요.
- 색의 몫: 흰색 · 중립 약 80%, 옅은 보조색 약 15%, 브랜드 · 강조 약 5%. 픽셀을 재는 규칙이 아니라 방향이에요.
- 통일하는 것: 색의 뜻, 글자, 버튼, 입력칸, 아이콘, 상태, 메뉴, 창, 말. 화면마다 다르게 하는 것: 배치, 사진 크기, 정보의 밀도, 여백의 양.

### 색의 역할

| 역할 | 색 | 쓰는 곳 | 쓰지 않는 곳 |
|---|---|---|---|
| 핵심 행동 | 로고 남색 + 흰 글자 (`bg-action`) | 새 프로젝트, 내 프로젝트 만들기, 자료 추가, 리픽 시작하기, 폰의 [담기], 창의 확인 버튼 | 배지, 이름표, 고른 것 |
| 브랜드 강조 | 연보라 (`brand`), 글자는 `text-brand` | 제목 형광펜, 소개 구역의 짧은 문구, 일정 기간 | 버튼 |
| 고른 것 | 하늘 + 파랑 | 메뉴, 필터, 자료, 초점, 켜진 스위치 | 핵심 버튼 |
| 비활성 | 실버 + 다크 실버 (`bg-disabled`, `text-disabled`) | 지금 사용할 수 없는 버튼, 칸, 도구 | 그 밖의 모든 곳. 금속 결과 광택도 쓰지 않아요 |
| 상태 | 파스텔 배지 | 진행 상태 | 버튼, 제목 |
| 주의 · 표시 | 노랑 | 저장 공간 안내, 찾은 말, 최종본 별표 | 버튼 |
| 되돌리기 어려운 일 | 빨강 | 삭제, 모두 바꾸기 | |

### 안 고름 · 비활성 · 읽기 전용 · 처리 중

| 상태 | 모습 | 동작 |
|---|---|---|
| 안 고름 | 흰 바탕 + 선 + 본문 글자 | 누를 수 있고 올림, 누름이 있어요 |
| 비활성 | 실버 바탕 `#E8EBF0`, 글자와 아이콘 `#626B78`, 선 `#D8DCE5` | 눌리지 않고 초점도 받지 않아요. 까닭과 켜는 법을 알려요 |
| 읽기 전용 | 화면 바탕 + 옅은 선 + 또렷한 글자 | 초점과 복사는 되고 고칠 수 없어요 |
| 처리 중 | 원래 모습 + "저장하는 중…" 같은 말 | 끝날 때까지 다시 눌리지 않아요 |

비활성 모습은 `app/globals.css`의 규칙 하나가 맡아요. 부품에서는 `disabled`만 줘요. 어두운 막대 안에서는 실버 바탕이 오히려 밝게 튀어서 글자색만 바꿔요. 바탕도 선도 없는 버튼(`.quiet`: 이전 · 다음, 되돌리기, 아이콘 버튼)도 글자색만 바꿔요. 실버 바탕을 깔면 오히려 고른 것처럼 보여요 (D337).

### 버튼의 위계

한 작업 영역에 남색 채움은 하나만 둬요. 폰은 가운데 [담기]가 늘 있어서, 위쪽에는 추가 버튼을 두지 않아요 (D402).

| 화면 | 남색 채움 | 선 버튼 | 글자만 · 그 밖 |
|---|---|---|---|
| 예시 프로젝트 · 자료 | 자료 추가 (폰은 아래 [담기]) | 내 프로젝트 만들기, 예시 삭제 | 선택 |
| 예시 프로젝트 · 보드와 일정 | 자료 추가 | 내 프로젝트 만들기, 편집하기, 예시 삭제 | |
| 내 프로젝트 · 자료 | 자료 추가 (폰은 아래 [담기]) | | 선택 |
| 내 프로젝트 · 보드와 일정 | 자료 추가 | 편집하기 | |
| 소개 페이지 | 본문의 리픽 시작하기 | 위쪽 막대의 리픽 시작하기, 따라 해보기 | |
| 창 | 만들기, 저장 | | 취소 |

## 2. 토큰

이름은 세 층이에요: 원본(색 이름) → 의미(쓰임) → 부품. 화면과 부품은 의미 이름만 써요. 원본 이름(`gray-200` 등)은 의미 이름이 없는 자리에만 써요. 확정 규격의 `background-default`는 코드에서 `bg-page`예요 (Tailwind의 `border-default`와 헷갈리지 않게).

<!-- 자동:토큰 시작 -->

### 원본 색

| 토큰 | 값 | 쓰임 |
| --- | --- | --- |
| `--color-brand-50` | `#F3EFFF` | 옅은 연보라: 강조 바탕 |
| `--color-brand-500` | `#C4B5FD` | 연보라 강조: 작은 표시. 버튼에는 쓰지 않아요 |
| `--color-brand-700` | `#6841B7` | 연보라 계열 글자 |
| `--color-pencil` | `#D3B4FB` | 작은 제목 뒤 색연필 칠: 분홍이 조금 섞인 보라 (D395 사용자 선택). 옅게 비치게 써요 (PencilMark) |
| `--color-navy-700` | `#303A4D` | 핵심 버튼에 올렸을 때 |
| `--color-navy-900` | `#19212D` | 로고의 남색. 핵심 버튼 |
| `--color-navy-950` | `#121925` | 핵심 버튼을 누르는 동안 |
| `--color-yellow-50` | `#FFFAE8` | 은은한 강조 바탕 |
| `--color-yellow-100` | `#FFF4C7` | 찾은 말 표시 |
| `--color-yellow-500` | `#FFD84D` | 제목 형광펜, 주의 안내의 선, 보드에서 찾은 자리 |
| `--color-yellow-700` | `#E8B91C` | [파생] 주의 안내의 선에 올렸을 때 |
| `--color-blue-50` | `#F2F8FF` | 정보 안내 바탕 |
| `--color-blue-75` | `#EAF0FF` | 옅은 파랑: 소개 화면 "후" 칸 바탕. 짙은 파랑 배지와 짝 |
| `--color-blue-100` | `#DFEEFF` | 선택된 영역 |
| `--color-blue-200` | `#C2DCFB` | [파생] 보드 선택의 옅은 선 |
| `--color-blue-400` | `#7FB0EE` | [파생] 보드 안내선 |
| `--color-blue-500` | `#2F6FD4` | [파생] 키보드 초점. 흰 바탕과 남색 버튼 모두에서 보여요 |
| `--color-blue-600` | `#2563C5` | 선택 테두리 |
| `--color-blue-700` | `#245DB5` | 링크, 선택 글자 |
| `--color-blue-800` | `#1E3A9E` | 짙은 파랑: 소개 화면 이름표 · "후" 배지 (2026-12-27 사용자 선택) |
| `--color-gray-50` | `#F8F9FB` | 전체 바탕 |
| `--color-gray-100` | `#F0F3F7` | 올렸을 때, 빈 칸 |
| `--color-gray-200` | `#E8EBF0` | 장식용 구분선 |
| `--color-gray-300` | `#DCE1E8` | 일반 영역 구분 |
| `--color-gray-250` | `#E0E8F3` | [파생] 누르는 동안, 진행 막대의 빈 길. 실버와 헷갈리지 않게 푸른 쪽으로 |
| `--color-gray-400` | `#9AA4B2` | [파생] 장식용 옅은 기호. 글자에는 쓰지 않아요 |
| `--color-gray-500` | `#8791A0` | 체크 상자처럼 선으로 알아보는 것. 3 : 1을 지키는 가장 밝은 회색 (D395) |
| `--color-gray-600` | `#626D7C` | 날짜, 보조 정보 |
| `--color-gray-700` | `#4B5563` | 본문, 설명 |
| `--color-gray-800` | `#343B47` | [파생] 어두운 막대의 올림 바탕 |
| `--color-gray-900` | `#20242C` | 제목, 주요 정보 |
| `--color-silver-100` | `#E8EBF0` | 비활성 전용: 바탕 |
| `--color-silver-200` | `#D8DCE5` | 비활성 전용: 선 |
| `--color-silver-700` | `#626B78` | 비활성 전용: 글자, 아이콘 |

### 상태 색

| 토큰 | 값 | 쓰임 |
| --- | --- | --- |
| `--color-state-todo` | `#3F66B0` | 시작 전 |
| `--color-state-todo-bg` | `#EEF4FF` |  |
| `--color-state-doing` | `#1A5FE0` | 진행 중 |
| `--color-state-doing-bg` | `#E7F2FF` |  |
| `--color-state-hold` | `#9A5B00` | 보류 · 피드백 대기 |
| `--color-state-hold-bg` | `#FFF4BE` |  |
| `--color-state-done` | `#007A55` | 완료 |
| `--color-state-done-bg` | `#DCFFF1` |  |
| `--color-state-fix` | `#BE3F0A` | 수정 필요 |
| `--color-state-fix-bg` | `#FFEDE1` |  |
| `--color-state-part` | `#7438E0` | 미완성 |
| `--color-state-part-bg` | `#F4EBFF` |  |
| `--color-state-urgent` | `#CC1148` | 긴급 |
| `--color-state-urgent-bg` | `#FFE8F0` |  |
| `--color-state-excluded` | `#515564` | 제외 · 미완성 마무리 |
| `--color-state-excluded-bg` | `#F3F4F7` |  |
| `--color-state-fixing` | `#A21CC9` | [파생] 수정 중 |
| `--color-state-fixing-bg` | `#FBEAFF` |  |
| `--color-state-wrap` | `#007596` | [파생] 마무리 중 |
| `--color-state-wrap-bg` | `#DDF7FF` |  |
| `--color-state-review` | `#C41C7C` | [파생] 검토 중 |
| `--color-state-review-bg` | `#FFE9F5` |  |
| `--color-state-todo-icon` | `#4C82EA` | 시작 전 아이콘 |
| `--color-state-todo-bar` | `#A9C4FF` | 시작 전 막대 |
| `--color-state-doing-icon` | `#2F7BFF` | 진행 중 아이콘 |
| `--color-state-doing-bar` | `#8DB8FF` | 진행 중 막대 |
| `--color-state-hold-icon` | `#F5B800` | 보류 · 피드백 대기 아이콘: 개나리색 선. 3:1보다 옅어서 옆에 이름을 두거나 읽어 주는 이름을 꼭 붙여요 |
| `--color-state-hold-bar` | `#FFDD4A` | 보류 · 피드백 대기 막대 (개나리색) |
| `--color-state-done-icon` | `#00996B` | 완료 아이콘 |
| `--color-state-done-bar` | `#6EDDB8` | 완료 막대 |
| `--color-state-fix-icon` | `#E8551C` | 수정 필요 아이콘 |
| `--color-state-fix-bar` | `#FFAE8C` | 수정 필요 막대 |
| `--color-state-part-icon` | `#8F5BF5` | 미완성 아이콘 |
| `--color-state-part-bar` | `#CDB6FF` | 미완성 막대 |
| `--color-state-urgent-icon` | `#EB3562` | 긴급 아이콘 |
| `--color-state-urgent-bar` | `#FF9DB3` | 긴급 막대 |
| `--color-state-excluded-icon` | `#6B7280` | 제외 · 미완성 마무리 아이콘 |
| `--color-state-excluded-bar` | `#C3CAD6` | 제외 · 미완성 마무리 막대 |
| `--color-state-fixing-icon` | `#B84BE6` | 수정 중 아이콘 |
| `--color-state-fixing-bar` | `#DDA8F7` | 수정 중 막대 |
| `--color-state-wrap-icon` | `#0090B8` | 마무리 중 아이콘 |
| `--color-state-wrap-bar` | `#7DD9F0` | 마무리 중 막대 |
| `--color-state-review-icon` | `#E0408F` | 검토 중 아이콘 |
| `--color-state-review-bar` | `#FFA6CE` | 검토 중 막대 |

### 문서 아이콘 (D407)

| 토큰 | 값 | 쓰임 |
| --- | --- | --- |
| `--color-doc-blue` | `#245DB5` | [파생] 워드 · Google 문서 · Keynote: 글자 · 선 |
| `--color-doc-blue-bg` | `#DFEEFF` | [파생] 그 종이 바탕 |
| `--color-doc-green` | `#007A55` | [파생] 엑셀 · 시트 · 한셀: 글자 · 선 |
| `--color-doc-green-bg` | `#DDF5EA` | [파생] 그 종이 바탕 |
| `--color-doc-orange` | `#B4470F` | [파생] PPT · 한쇼: 글자 · 선 |
| `--color-doc-orange-bg` | `#FFEDE1` | [파생] 그 종이 바탕 |
| `--color-doc-teal` | `#007596` | [파생] 한글 · 사진 파일: 글자 · 선 |
| `--color-doc-teal-bg` | `#DDF3FA` | [파생] 그 종이 바탕 |
| `--color-doc-red` | `#B72F4A` | [파생] PDF · 영상과 소리: 글자 · 선 |
| `--color-doc-red-bg` | `#FFE9ED` | [파생] 그 종이 바탕 |
| `--color-doc-amber` | `#8A5A00` | [파생] Google 슬라이드 · Pages: 글자 · 선 |
| `--color-doc-amber-bg` | `#FFF4D6` | [파생] 그 종이 바탕 |
| `--color-doc-violet` | `#6841B7` | [파생] 디자인 파일 · Google 설문: 글자 · 선 |
| `--color-doc-violet-bg` | `#F1EBFF` | [파생] 그 종이 바탕 |
| `--color-doc-gray` | `#4B5563` | [파생] 압축 · 글 · 노션 · 그 밖: 글자 · 선 |
| `--color-doc-gray-bg` | `#EEF1F5` | [파생] 그 종이 바탕 |

### 프로필 그림 바탕

| 토큰 | 값 | 쓰임 |
| --- | --- | --- |
| `--color-avatar-sky` | `color-blue-100` #DFEEFF | 프로필 그림 바탕: 하늘 |
| `--color-avatar-sky-ink` | `color-blue-700` #245DB5 | 그 위 아이콘 |
| `--color-avatar-violet` | `color-state-part-bg` #F4EBFF | 프로필 그림 바탕: 보라 |
| `--color-avatar-violet-ink` | `color-brand-700` #6841B7 | 그 위 아이콘 |
| `--color-avatar-peach` | `color-state-fix-bg` #FFEDE1 | 프로필 그림 바탕: 살구 |
| `--color-avatar-peach-ink` | `color-state-fix` #BE3F0A | 그 위 아이콘 |
| `--color-avatar-lemon` | `color-yellow-100` #FFF4C7 | 프로필 그림 바탕: 노랑 |
| `--color-avatar-lemon-ink` | `color-state-hold` #9A5B00 | 그 위 아이콘 |
| `--color-avatar-mint` | `color-state-done-bg` #DCFFF1 | 프로필 그림 바탕: 민트 |
| `--color-avatar-mint-ink` | `color-state-done` #007A55 | 그 위 아이콘 |
| `--color-avatar-pink` | `color-state-review-bg` #FFE9F5 | 프로필 그림 바탕: 분홍 |
| `--color-avatar-pink-ink` | `color-state-review` #C41C7C | 그 위 아이콘 |
| `--color-avatar-gray` | `color-gray-100` #F0F3F7 | 프로필 그림 바탕: 회색 |
| `--color-avatar-gray-ink` | `color-gray-700` #4B5563 | 그 위 아이콘 |

### 의미 색 · 글자

| 토큰 | 값 | 쓰임 |
| --- | --- | --- |
| `--text-color-primary` | `color-gray-900` #20242C | 제목, 주요 정보 |
| `--text-color-secondary` | `color-gray-700` #4B5563 | 본문, 설명. 선택 바탕에서도 써요 |
| `--text-color-tertiary` | `color-gray-600` #626D7C | 날짜, 개수. 선택 바탕에는 쓰지 않아요 (4.46 : 1) |
| `--text-color-disabled` | `color-silver-700` #626B78 | 사용할 수 없는 것의 글자 · 아이콘. 비활성 바탕과 늘 함께 |
| `--text-color-disabled-on-dark` | `#A3ADBA` | [파생] 어두운 막대에서 사용할 수 없는 것 |
| `--text-color-disabled-quiet` | `#C8CFD8` | [파생] 바탕이 없는 글자 · 아이콘 버튼에서 사용할 수 없는 것 (실버 바탕을 깔지 않아요) |
| `--text-color-faint` | `color-gray-400` #9AA4B2 | 구분 기호, 빈 칸의 장식 글자. 읽어야 하는 글에는 쓰지 않아요 |
| `--text-color-readonly` | `color-gray-900` #20242C | 읽기 전용 값. 또렷하게 |
| `--text-color-link` | `color-blue-700` #245DB5 | 링크 |
| `--text-color-selected` | `color-blue-700` #245DB5 | 고른 것 |
| `--text-color-brand` | `color-blue-800` #1E3A9E | 소개 화면 이름표처럼 짧은 강조 문구. 링크에는 쓰지 않아요 |
| `--text-color-on-action` | `#FFFFFF` | 핵심 버튼 위 글자 |
| `--text-color-on-kakao` | `#191919` | 카카오 버튼 위 글자 |
| `--text-color-error` | `color-state-urgent` #CC1148 | 오류, 삭제 |
| `--text-color-warning` | `color-state-hold` #9A5B00 | 주의, 켜진 표시 |
| `--text-color-success` | `color-state-done` #007A55 | 잘 됨 |

### 의미 색 · 바탕

| 토큰 | 값 | 쓰임 |
| --- | --- | --- |
| `--background-color-page` | `color-gray-50` #F8F9FB | 화면 전체 (background-default) |
| `--background-color-surface` | `#FFFFFF` | 콘텐츠, 패널, 창 |
| `--background-color-hover` | `color-gray-100` #F0F3F7 | 올렸을 때 |
| `--background-color-muted` | `color-gray-100` #F0F3F7 | 사진 없는 칸, 고르지 않은 칩 |
| `--background-color-press` | `color-gray-250` #E0E8F3 | 누르는 동안, 펼쳐 둔 버튼 |
| `--background-color-disabled` | `color-silver-100` #E8EBF0 | 사용할 수 없는 것. 다른 곳에는 쓰지 않아요 |
| `--background-color-readonly` | `color-gray-50` #F8F9FB | 읽기 전용 칸 |
| `--background-color-selected` | `color-blue-100` #DFEEFF | 고른 것 |
| `--background-color-chip-on` | `color-state-doing-bg` #E7F2FF | 고른 칩. 진행 중 바탕과 같은 옅은 하늘색. 넓은 선택 바탕(selected)보다 옅어요 |
| `--background-color-chip-hover` | `color-blue-50` #F2F8FF | 칩에 올렸을 때. 회색 대신 맑은 하늘빛 |
| `--background-color-selected-strong` | `color-blue-600` #2563C5 | 켜진 스위치, 오늘, 진행 막대처럼 작은 것 |
| `--background-color-action` | `color-navy-900` #19212D | 핵심 버튼 |
| `--background-color-action-hover` | `color-navy-700` #303A4D | 핵심 버튼 올림 |
| `--background-color-action-press` | `color-navy-950` #121925 | 핵심 버튼 누름 |
| `--background-color-kakao` | `#FEE500` | 카카오 로그인 버튼 전용 (카카오가 정한 색). 다른 곳에는 쓰지 않아요 |
| `--background-color-kakao-hover` | `#F5DC00` | [파생] 카카오 버튼 올림 |
| `--background-color-inverse` | `color-gray-900` #20242C | 결과 알림, 말풍선 |
| `--background-color-info` | `color-blue-50` #F2F8FF | 정보 안내, 소개 구역 바탕 |
| `--background-color-off-period` | `color-gray-50` #F8F9FB | 일정에서 프로젝트 기간 밖의 날. 기간 안은 흰 바탕 |
| `--background-color-warning` | `color-yellow-50` #FFFAE8 | 주의 안내, 켜진 표시 |
| `--background-color-danger` | `color-state-urgent-bg` #FFE8F0 | 삭제 버튼, 오류 안내 |
| `--background-color-success` | `color-state-done-bg` #DCFFF1 | 잘 됨 안내 |

### 의미 색 · 선

| 토큰 | 값 | 쓰임 |
| --- | --- | --- |
| `--border-color-subtle` | `color-gray-200` #E8EBF0 | 장식용 구분선 |
| `--border-color-default` | `color-gray-300` #DCE1E8 | 카드, 보조 버튼 |
| `--border-color-control` | `color-gray-300` #DCE1E8 | 평소. 흰 바탕과 함께 |
| `--border-color-control-hover` | `#A9C4E3` | 마우스를 올렸을 때: 회색과 하늘의 중간인 연한 색 (D396 사용자) |
| `--border-color-control-on` | `color-gray-500` #8791A0 | 누르는 중 · 쓰는 중 · 펼쳤을 때 |
| `--border-color-mark` | `color-gray-500` #8791A0 | 체크 상자, 끌어 놓을 자리, 색 없음 표시 |
| `--border-color-strong` | `color-gray-900` #20242C | 꼭 도드라져야 하는 고른 것 |
| `--border-color-disabled` | `color-silver-200` #D8DCE5 | 사용할 수 없는 것 |
| `--border-color-readonly` | `color-gray-300` #DCE1E8 | 읽기 전용 칸 |
| `--border-color-hover` | `border-color-control-hover` #A9C4E3 | 마우스를 올렸을 때 선. 시선을 뺏지 않게 옅게, 모든 화면 공통 |
| `--border-color-picked` | `#8EC6FF` | 고르는 네모 버튼에서 고른 것: 하늘 바탕을 이어 가는 반 단계 짙은 하늘 (D396) |
| `--border-color-selected` | `color-blue-600` #2563C5 | 고른 것 |
| `--border-color-error` | `color-state-urgent` #CC1148 | 오류 입력칸 |
| `--ring-color-subtle` | `color-gray-200` #E8EBF0 |  |
| `--ring-color-default` | `color-gray-300` #DCE1E8 |  |
| `--ring-color-hover` | `border-color-control-hover` #A9C4E3 | 위와 같은 옅은 선 |
| `--ring-color-today` | `color-blue-200` #C2DCFB | 달력의 오늘: 튀지 않는 옅은 선 |
| `--ring-color-control` | `border-color-control` #DCE1E8 |  |
| `--ring-color-picked` | `border-color-picked` #8EC6FF | 고른 것을 두르는 연한 하늘 |
| `--ring-color-mark` | `color-gray-500` #8791A0 |  |
| `--ring-color-strong` | `color-gray-900` #20242C |  |
| `--ring-color-selected` | `color-blue-600` #2563C5 |  |
| `--ring-color-focus` | `color-blue-500` #2F6FD4 | 키보드 초점 |
| `--outline-color-focus` | `color-blue-500` #2F6FD4 |  |
| `--accent-color-selected` | `color-blue-600` #2563C5 |  |
| `--divide-color-subtle` | `color-gray-200` #E8EBF0 |  |

### 글자

| 토큰 | 값 | 쓰임 |
| --- | --- | --- |
| `--text-display` | `3rem` · 줄 높이 1.25 · 굵기 700 | 소개와 첫 방문의 큰 제목 |
| `--text-h1` | `2.25rem` · 줄 높이 1.3 · 굵기 700 | 페이지 제목 |
| `--text-h2` | `1.75rem` · 줄 높이 1.35 · 굵기 700 | 큰 구역 제목 |
| `--text-h3` | `1.375rem` · 줄 높이 1.4 · 굵기 600 | 묶음 제목 |
| `--text-title` | `1.125rem` · 줄 높이 1.45 · 굵기 600 | 창 제목 |
| `--text-body-lg` | `1rem` · 줄 높이 1.6 | 긴 글, 입력칸 |
| `--text-body` | `0.9375rem` · 줄 높이 1.55 | 본문 |
| `--text-ui` | `0.875rem` · 줄 높이 1.5 | 버튼, 메뉴, 목록 |
| `--text-caption` | `0.8125rem` · 줄 높이 1.5 | 날짜, 개수, 짧은 설명 |

### 모서리

| 토큰 | 값 | 쓰임 |
| --- | --- | --- |
| `--radius-badge` | `0.375rem` | 상태 배지, 작은 버튼 |
| `--radius-menu` | `0.625rem` | 드롭다운, 큰 버튼 |
| `--radius-sheet` | `1.25rem` | 아래 시트 |

### 그림자

| 토큰 | 값 | 쓰임 |
| --- | --- | --- |
| `--shadow-sm` | `0 1px 2px rgb(32 36 44 / 0.08)` | 1단계: 가볍게 뜬 것 |
| `--shadow-md` | `0 2px 8px rgb(32 36 44 / 0.10)` | 2단계: 드롭다운, 말풍선 |
| `--shadow-lg` | `0 8px 20px rgb(32 36 44 / 0.14)` | 3단계: 보드 도구, 떠 있는 칸 |
| `--shadow-xl` | `0 16px 40px rgb(32 36 44 / 0.20)` | 4단계: 창, 아래 시트 |

### 움직임

| 토큰 | 값 | 쓰임 |
| --- | --- | --- |
| `--ease-soft` | `cubic-bezier(0.3, 0.1, 0.2, 1)` | 모든 움직임의 결: 살며시 출발해 스르륵 멈춰요 |
| `--ease-out` | `ease-soft` cubic-bezier(0.3, 0.1, 0.2, 1) | 나타날 때도 같은 결 |
| `--default-transition-timing-function` | `ease-soft` cubic-bezier(0.3, 0.1, 0.2, 1) | 따로 안 적은 움직임 |
| `--default-transition-duration` | `160ms` | 올렸을 때 |
| `--motion-press` | `150ms` | 버튼 반응, 말풍선 |
| `--motion-menu` | `200ms` | 드롭다운 |
| `--motion-fold` | `260ms` | 펼치기, 접기 |
| `--motion-dialog` | `300ms` | 창 |
| `--motion-panel` | `320ms` | 옆 패널, 아래 시트 |
| `--motion-show` | `600ms` | 사진, 설명이 바뀌어 나타날 때 |

<!-- 자동:토큰 끝 -->

## 3. 대비

함께 쓰는 색 짝을 바탕까지 합쳐서 잰 값이에요. 연보라와 노랑은 흰색과의 대비가 약해서 버튼, 글자, 경계에 쓰지 않고 꾸밈에만 써요.

<!-- 자동:대비 시작 -->

| 자리 | 글자 · 선 | 바탕 | 대비 | 기준 |
| --- | --- | --- | --- | --- |
| 제목 | `--text-color-primary` | `--background-color-page` | 14.76 : 1 | 4.5 : 1 |
| 제목 | `--text-color-primary` | `--background-color-surface` | 15.55 : 1 | 4.5 : 1 |
| 제목 | `--text-color-primary` | `--background-color-muted` | 13.98 : 1 | 4.5 : 1 |
| 본문 | `--text-color-secondary` | `--background-color-page` | 7.17 : 1 | 4.5 : 1 |
| 본문 | `--text-color-secondary` | `--background-color-surface` | 7.56 : 1 | 4.5 : 1 |
| 본문 | `--text-color-secondary` | `--background-color-muted` | 6.79 : 1 | 4.5 : 1 |
| 날짜, 개수 | `--text-color-tertiary` | `--background-color-page` | 4.99 : 1 | 4.5 : 1 |
| 날짜, 개수 | `--text-color-tertiary` | `--background-color-surface` | 5.25 : 1 | 4.5 : 1 |
| 날짜, 개수 | `--text-color-tertiary` | `--background-color-muted` | 4.72 : 1 | 4.5 : 1 |
| 링크 | `--text-color-link` | `--background-color-page` | 6.03 : 1 | 4.5 : 1 |
| 링크 | `--text-color-link` | `--background-color-surface` | 6.35 : 1 | 4.5 : 1 |
| 비활성 글자 · 아이콘 | `--text-color-disabled` | `--background-color-disabled` | 4.51 : 1 | 4.5 : 1 |
| 읽기 전용 값 | `--text-color-readonly` | `--background-color-readonly` | 14.76 : 1 | 4.5 : 1 |
| 누르는 동안의 글자 | `--text-color-secondary` | `--background-color-press` | 6.12 : 1 | 4.5 : 1 |
| 핵심 버튼 | `--text-color-on-action` | `--background-color-action` | 16.19 : 1 | 4.5 : 1 |
| 핵심 버튼 올림 | `--text-color-on-action` | `--background-color-action-hover` | 11.43 : 1 | 4.5 : 1 |
| 핵심 버튼 누름 | `--text-color-on-action` | `--background-color-action-press` | 17.63 : 1 | 4.5 : 1 |
| 고른 것 | `--text-color-selected` | `--background-color-selected` | 5.38 : 1 | 4.5 : 1 |
| 고른 영역의 설명 | `--text-color-secondary` | `--background-color-selected` | 6.41 : 1 | 4.5 : 1 |
| 일정 기간 밖의 날짜 | `--text-color-secondary` | `--background-color-off-period` | 7.17 : 1 | 4.5 : 1 |
| 일정 기간 밖의 다른 달 날짜 | `--text-color-tertiary` | `--background-color-off-period` | 4.99 : 1 | 4.5 : 1 |
| 브랜드 강조 문구 | `--text-color-brand` | `--background-color-page` | 9.25 : 1 | 4.5 : 1 |
| 브랜드 강조 문구 | `--text-color-brand` | `--background-color-info` | 9.12 : 1 | 4.5 : 1 |
| 브랜드 강조 문구 | `--text-color-brand` | `--color-brand-50` | 8.64 : 1 | 4.5 : 1 |
| 소개 "후" 배지 | `--text-color-on-action` | `--color-blue-800` | 9.75 : 1 | 4.5 : 1 |
| 소개 "후" 칸 제목 | `--text-color-primary` | `--color-blue-75` | 13.63 : 1 | 4.5 : 1 |
| 형광펜 위 제목 | `--text-color-primary` | `--color-yellow-500` | 11.24 : 1 | 4.5 : 1 |
| 오류 글자 | `--text-color-error` | `--background-color-surface` | 5.61 : 1 | 4.5 : 1 |
| 삭제 버튼 | `--text-color-error` | `--background-color-danger` | 4.83 : 1 | 4.5 : 1 |
| 주의 글자 | `--text-color-warning` | `--background-color-warning` | 5.19 : 1 | 4.5 : 1 |
| 안내 칸: 정보 | `--text-color-primary` | `--background-color-info` | 14.55 : 1 | 4.5 : 1 |
| 안내 칸: 주의 | `--text-color-primary` | `--background-color-warning` | 14.88 : 1 | 4.5 : 1 |
| 안내 칸: 오류 | `--text-color-primary` | `--background-color-danger` | 13.37 : 1 | 4.5 : 1 |
| 안내 칸: 잘 됨 | `--text-color-primary` | `--background-color-success` | 14.53 : 1 | 4.5 : 1 |
| 체크 상자 경계 | `--border-color-mark` | `--background-color-surface` | 3.19 : 1 | 3 : 1 |
| 체크 상자 경계 | `--border-color-mark` | `--background-color-page` | 3.03 : 1 | 3 : 1 |
| 선택 테두리 | `--border-color-selected` | `--background-color-surface` | 5.72 : 1 | 3 : 1 |
| 초점 테두리 | `--ring-color-focus` | `--background-color-page` | 4.59 : 1 | 3 : 1 |
| 초점 테두리 | `--ring-color-focus` | `--background-color-action` | 3.35 : 1 | 3 : 1 |
| 문서 아이콘: blue | `--color-doc-blue` | `--color-doc-blue-bg` | 5.38 : 1 | 4.5 : 1 |
| 문서 아이콘: green | `--color-doc-green` | `--color-doc-green-bg` | 4.68 : 1 | 4.5 : 1 |
| 문서 아이콘: orange | `--color-doc-orange` | `--color-doc-orange-bg` | 4.79 : 1 | 4.5 : 1 |
| 문서 아이콘: teal | `--color-doc-teal` | `--color-doc-teal-bg` | 4.59 : 1 | 4.5 : 1 |
| 문서 아이콘: red | `--color-doc-red` | `--color-doc-red-bg` | 5.15 : 1 | 4.5 : 1 |
| 문서 아이콘: amber | `--color-doc-amber` | `--color-doc-amber-bg` | 5.41 : 1 | 4.5 : 1 |
| 문서 아이콘: violet | `--color-doc-violet` | `--color-doc-violet-bg` | 5.97 : 1 | 4.5 : 1 |
| 문서 아이콘: gray | `--color-doc-gray` | `--color-doc-gray-bg` | 6.67 : 1 | 4.5 : 1 |
| 배지: 시작 전 | `--color-state-todo` | `--color-state-todo-bg` | 5.09 : 1 | 4.5 : 1 |
| 배지: 진행 중 | `--color-state-doing` | `--color-state-doing-bg` | 4.94 : 1 | 4.5 : 1 |
| 배지: 보류 | `--color-state-hold` | `--color-state-hold-bg` | 4.89 : 1 | 4.5 : 1 |
| 배지: 완료 | `--color-state-done` | `--color-state-done-bg` | 5.01 : 1 | 4.5 : 1 |
| 배지: 수정 필요 | `--color-state-fix` | `--color-state-fix-bg` | 4.73 : 1 | 4.5 : 1 |
| 배지: 미완성 | `--color-state-part` | `--color-state-part-bg` | 5.37 : 1 | 4.5 : 1 |
| 배지: 긴급 | `--color-state-urgent` | `--color-state-urgent-bg` | 4.83 : 1 | 4.5 : 1 |
| 배지: 제외 | `--color-state-excluded` | `--color-state-excluded-bg` | 6.74 : 1 | 4.5 : 1 |
| 배지: 수정 중 | `--color-state-fixing` | `--color-state-fixing-bg` | 5.17 : 1 | 4.5 : 1 |
| 배지: 마무리 중 | `--color-state-wrap` | `--color-state-wrap-bg` | 4.72 : 1 | 4.5 : 1 |
| 배지: 검토 중 | `--color-state-review` | `--color-state-review-bg` | 4.79 : 1 | 4.5 : 1 |
| 홀로 있는 아이콘: 시작 전 | `--color-state-todo-icon` | `--background-color-surface` | 3.69 : 1 | 3 : 1 |
| 오늘 칸 위 아이콘: 시작 전 | `--color-state-todo-icon` | `--background-color-selected` | 3.13 : 1 | 3 : 1 |
| 홀로 있는 아이콘: 진행 중 | `--color-state-doing-icon` | `--background-color-surface` | 3.89 : 1 | 3 : 1 |
| 오늘 칸 위 아이콘: 진행 중 | `--color-state-doing-icon` | `--background-color-selected` | 3.30 : 1 | 3 : 1 |
| 홀로 있는 아이콘: 완료 | `--color-state-done-icon` | `--background-color-surface` | 3.64 : 1 | 3 : 1 |
| 오늘 칸 위 아이콘: 완료 | `--color-state-done-icon` | `--background-color-selected` | 3.09 : 1 | 3 : 1 |
| 홀로 있는 아이콘: 수정 필요 | `--color-state-fix-icon` | `--background-color-surface` | 3.65 : 1 | 3 : 1 |
| 오늘 칸 위 아이콘: 수정 필요 | `--color-state-fix-icon` | `--background-color-selected` | 3.10 : 1 | 3 : 1 |
| 홀로 있는 아이콘: 미완성 | `--color-state-part-icon` | `--background-color-surface` | 4.21 : 1 | 3 : 1 |
| 오늘 칸 위 아이콘: 미완성 | `--color-state-part-icon` | `--background-color-selected` | 3.57 : 1 | 3 : 1 |
| 홀로 있는 아이콘: 긴급 | `--color-state-urgent-icon` | `--background-color-surface` | 4.02 : 1 | 3 : 1 |
| 오늘 칸 위 아이콘: 긴급 | `--color-state-urgent-icon` | `--background-color-selected` | 3.41 : 1 | 3 : 1 |
| 홀로 있는 아이콘: 제외 | `--color-state-excluded-icon` | `--background-color-surface` | 4.83 : 1 | 3 : 1 |
| 오늘 칸 위 아이콘: 제외 | `--color-state-excluded-icon` | `--background-color-selected` | 4.10 : 1 | 3 : 1 |
| 홀로 있는 아이콘: 수정 중 | `--color-state-fixing-icon` | `--background-color-surface` | 4.05 : 1 | 3 : 1 |
| 오늘 칸 위 아이콘: 수정 중 | `--color-state-fixing-icon` | `--background-color-selected` | 3.43 : 1 | 3 : 1 |
| 홀로 있는 아이콘: 마무리 중 | `--color-state-wrap-icon` | `--background-color-surface` | 3.70 : 1 | 3 : 1 |
| 오늘 칸 위 아이콘: 마무리 중 | `--color-state-wrap-icon` | `--background-color-selected` | 3.14 : 1 | 3 : 1 |
| 홀로 있는 아이콘: 검토 중 | `--color-state-review-icon` | `--background-color-surface` | 3.96 : 1 | 3 : 1 |
| 오늘 칸 위 아이콘: 검토 중 | `--color-state-review-icon` | `--background-color-selected` | 3.36 : 1 | 3 : 1 |

<!-- 자동:대비 끝 -->

## 4. 상태 배지

모양은 `StateBadge`(`components/WorkState.tsx`), 크기는 `BADGE`(`components/ui.ts`)에 있어요. 저장된 상태 값은 바꾸지 않고 보이는 모습만 정해요.

| 상태 | 저장 값 | 색 | 아이콘 |
|---|---|---|---|
| 시작 전 | `todo` | `state-todo` | 새싹 |
| 진행 중 | `doing` | `state-doing` | 반쯤 찬 원 (연필은 고치기 버튼에만) |
| 보류 | `hold` | `state-hold` | 원 안 대각선 |
| 완료 | `done` | `state-done` | 원 안 체크 |
| 수정 필요 | `fix` | `state-fix` | 세모 느낌표 |
| 미완성 | `part` | `state-part` | 네모 세 개 |
| 긴급 | 할 일의 우선순위 `urgent` | `state-urgent` | 원 안 느낌표 |
| 제외 | **앱에 없음** | `state-excluded` | 대각선 |
| 수정 중 · 마무리 중 · 검토 중 | `fixing` · `wrap` · `review` | [파생] `state-fixing` · `state-wrap` · `state-review` | 수정 중은 지우개 (연필은 고치기 버튼에만), 나머지는 기존 그대로 |
| 피드백 대기 | `reply` | 보류와 같은 색 | 기존 그대로 |
| 미완성 마무리 | `closed` | 제외와 같은 색 | 대각선 |
| 상태 없음 | 값 없음 | 회색 | 점선 원 |

## 5. 부품

| 부품 | 코드 | 모양 |
|---|---|---|
| 상태 배지 | `StateBadge` | 작게 12px · 기본 13px · 크게 14px. 그림자 · 투명도 없이 |
| 버튼 | `BTN_MAIN` `BTN_SUB` `BTN_TEXT` `BTN_DANGER` | 어디서나 40px · 14px · 모서리 8. 손가락 화면은 보이지 않는 칸(`tap`)으로 44px까지 눌려요 (D395) |
| 작은 버튼 | `…_SM` | 32px, 손가락 화면 36px · 13px · 모서리 6. 눌리는 높이는 44px (D395) |
| 큰 버튼 | `…_LG` | 48px · 16px · 모서리 10 |
| 입력칸 | `INPUT` `TEXTAREA` `FIELD` | 44px (폰 48px) · 16px · 모서리 8 · 경계 `border-control` |
| 고르는 네모 버튼 | `pickTile()` | 흰 바탕 + 옅은 회색 실선, 고르면 하늘 바탕 + 하늘 실선. 크기 · 모서리는 쓰는 곳에서 (D396) |
| 칩 · 작은 판 · 스위치 | `chip()` `SEG` `Switch` | 칩은 어디서나 36px, 손가락 화면은 44px까지 눌려요. 고른 것은 하늘 바탕 + 파랑 굵은 글자(테두리 없음), 나머지는 흰 바탕 + 회색 선. 대문의 체험 버튼은 `chipBig()` — 크기는 같고 고른 바탕만 진해요 (D395) |
| 안내 칸 | `NOTICE` | 정보 · 주의 · 오류 · 잘 됨. 아이콘과 문장을 함께 |
| 창 | `useDialog` | 모서리 16, 폰은 아래 시트 20. 초점을 가두고 닫으면 돌려줘요 |
| 도구 패널 | `DockPanel` `EdgePanel` | 넓은 화면은 옆에 붙고, 폰은 밀어서 꺼내요 |

### 기능 안내

"누르면 크게 · 길게 누르면 선택"처럼 쓰는 방법을 알려 주는 글이에요. `components/FeatureHint.tsx` 한 곳에만 적어요.

- 앞에 물음표 아이콘(가는 선)을 달고 12px 보조 글자로 써요. 다른 글에는 이 아이콘을 쓰지 않아요.
- 글은 `HINTS`, 아이콘은 `HINT_ICON`에서 바꿔요. `SHOW_HINTS`를 끄면 모든 화면에서 한꺼번에 사라져요.
- 오류, 저장 알림, 지금 하는 일 설명은 기능 안내가 아니에요.

## 6. 화면 너비

| 화면 | 너비 | 규격의 칸 | 양옆 여백 |
|---|---|---|---|
| 폰 | 320~767 | 4 | 16 |
| 태블릿 | 768~1023 | 8 | 약 26~34 |
| 노트북 | 1024~1439 | 12 | 약 34~48 |
| 데스크톱 | 1440 이상 | 12 | 48 |

양옆 여백은 폰 20 · 태블릿 30 · 노트북 40 · 1280px부터 50px이에요 (`PAGE_PAD`). 보드는 최대 너비 없이 화면을 다 써요.

## 7. 규격과 다르게 한 것

| 규격 | 한 것 | 이유 |
|---|---|---|
| 4 · 8 · 12칸 그리드 | 카드가 들어가는 만큼 채우는 그리드 | 자료 수와 사진 비율이 제각각이라 고정 칸은 빈자리가 생겨요. 여백과 경계 너비는 규격을 따라요 |
| 여백이 너비마다 계단식 | 같은 끝값 사이를 이어서 | 경계에서 화면이 갑자기 바뀌지 않아요 |
| 가장 작은 글자 13px | 보드 도구와 작은 이름표는 12px, 보드 안 문서 견본은 그대로 | 좁은 도구 칸에서 13px는 이름이 잘려요. 문서 견본은 사용자의 작업물이라 바꾸지 않아요 |
| 노랑을 핵심 버튼 색으로 | 로고 남색 버튼 + 연보라 강조 + 옅은 하늘 바탕 | 2026-12-26 화면을 견줘 보고 사용자가 고름 (D332). 연보라 버튼은 바탕과 약 1.8 : 1이라 덜 눈에 띄었어요. 노랑은 주의와 표시, 로고에만 남겨요 |
| 안내 바탕 `#EFF6FF` | 더 옅은 하늘 | 넓은 면이라 눌러 놓음. 선택 바탕은 규격대로 `#DFEEFF` |
| 추천 남색 `#1E2533` | 로고의 실제 남색 `#19212D` | 로고와 버튼을 같은 값으로 (D332). 올림 · 누름은 추천값 그대로 |
| 키보드 초점 = 선택 파랑 `#2563C5` | 조금 밝은 파랑 | 남색 버튼과의 대비가 2.83이라 기준 3에 모자랐어요 |
| 누르는 칸 24px | 보드를 축소해서 볼 때의 글 조각은 예외 | 글 조각 크기는 사용자가 정한 작업물이고, 늘리면 옆 글과 겹쳐요. 확대하면 24px을 넘어요 |
| `src/styles`, `src/components/ui` | `app/tokens.css`, `components/ui.ts` | 이 프로젝트에는 `src/`가 없어요 |
| 로고 색 | `#19212D` · `#F5B91F` 그대로 | 브랜드 자산이라 화면 토큰과 따로 둬요 |
