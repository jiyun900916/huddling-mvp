// 🪟 소개 페이지(/about) 위에 도움말 창만 띄우는 빈 화면 (D194)
// /about이 이 주소를 투명한 iframe으로 얹어요. 리모컨(Remote)은 이 주소에선 도움말 창만, 맨 위 줄(GuestBar)은 숨겨요.
export const metadata = { title: "리픽 도움말" };

export default function HelpEmbed() {
  return <style>{"html,body{background:transparent!important}[data-guestbar]{display:none!important}"}</style>;
}
