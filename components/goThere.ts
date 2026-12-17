// ➜ 결과가 다른 화면에 생길 때 바로 보러 가기 (decisions D181)
// - 스티커: 보드 편집 + 스티커 상자 [내 것]을 연 채로 (Board · ToolDock이 OPEN_MINE을 읽고 지워요)
// - 표지: 홈 [묶음 보기]에서 그 카드로 (DrawerShelves가 ?card= 를 읽어요)

import { setHomeView } from "@/lib/store";

export const OPEN_MINE = "repick:open-mine";

type Router = { push: (href: string) => void };

export async function goHomeCard(router: Router, drawerId: string) {
  await setHomeView("bundles").catch(() => {});
  router.push(`/?card=${encodeURIComponent(drawerId)}`);
}
