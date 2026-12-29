# 한글 메일 양식 (D377)

사용자가 준 시안(`기록/메일-시안/Repick-Reset.html`)을 기준으로 만들었어요. Supabase에 붙여 넣어야 바뀌어요. 코드로 자동 적용되지 않아요.

## 붙여 넣는 곳: Authentication → Emails → Templates

| Supabase 이름 | 제목 | 본문 파일 |
|---|---|---|
| Reset password | [리픽] 비밀번호 재설정 안내 | `reset-password.html` |
| Confirm sign up | [리픽] 이메일 확인 안내 | `confirm-signup.html` |
| Change email address | [리픽] 이메일 변경 안내 | `change-email.html` (리픽에 이메일 바꾸기 기능은 아직 없어요) |
| Password changed (보안 알림, 따로 켜야 해요) | [리픽] 비밀번호 변경 완료 안내 | `password-changed.html` |

## 먼저 필요한 설정

1. **Custom SMTP** — 메일 보내는 계정 연결. 2026-06-03 뒤에 만든 무료 프로젝트는 이것이 없으면 양식을 고칠 수 없어요.
2. **Sender name** — `리픽(Repick)`. SMTP 설정에 있어요.
3. **Sender email** — 리픽 전용 주소. 자체 도메인이 있으면 가장 좋아요.
4. **Redirect URLs** — Authentication → URL Configuration에 로그인 주소 `/api/auth/callback`을 등록.
5. **링크 추적 끄기** — 메일 서비스가 링크를 바꾸면 버튼이 동작하지 않아요.
6. 저장한 뒤 Gmail · 네이버 메일, PC · 폰에서 받아 보기. 하단의 Supabase 영문 문구가 사라졌는지도 확인.

가입 · 재설정 양식의 버튼은 `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=…`이에요. 어느 기기에서 눌러도 열려요 (D389). 고치지 마세요.

`{{ .ConfirmationURL }}`과 `{{ .NewEmail }}`은 고치지 마세요. 색은 `app/tokens.css`의 값을 옮겨 적었어요. 메일은 토큰을 읽지 못해서, 토큰을 바꾸면 여기도 같이 고쳐요. SMTP 비밀번호는 Supabase 화면에만 넣고, 여기와 GitHub에는 적지 않아요.
