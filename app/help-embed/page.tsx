// 🪟 소개 페이지(/about) 위에 도움말 창만 띄우는 빈 화면 (D194)
// /about이 이 주소를 투명한 iframe으로 얹어요. 리모컨(Remote)은 이 주소에선 도움말 창만, 맨 위 줄(GuestBar)은 숨겨요.
// R 단추는 처음부터 CSS로 숨겨요: 화면이 뜬 뒤에 숨기면 소개 페이지의 R 위에 잠깐 하나 더 보여요 (2026-12-27 사용자 발견)
export const metadata = { title: "리픽 도움말" };

export default function HelpEmbed() {
  return <style>{"html{scrollbar-gutter:auto!important}html,body{background:transparent!important}[data-guestbar],[data-remote]{display:none!important}"}</style>;
}
