// 📖 디자인 시스템 가이드 (/design · D332): 색 · 글자 · 간격 · 버튼 · 입력칸 · 아이콘 · 창 · 상태를 실제 부품으로 눌러 봐요
// 견본을 따로 그리지 않고 앱이 쓰는 것(ui.ts · Icon · WorkState …)과 토큰(app/tokens.css)을 그대로 가져와요
// 만드는 사람만 봐요: 개발 중이거나 DESIGN_GUIDE=1로 만들었을 때만 열리고, 실제 사이트에서는 404
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Guide from "./Guide";

export const metadata: Metadata = { title: "디자인 시스템 · 리픽", robots: { index: false } };

export default function Page() {
  if (process.env.NODE_ENV !== "development" && process.env.DESIGN_GUIDE !== "1") notFound();
  return <Guide />;
}
