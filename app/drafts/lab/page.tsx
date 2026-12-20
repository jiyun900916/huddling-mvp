// 🧪 디자인 실험실 (/drafts/lab · D240 · 3주차 수업 틀): design.md 값을 고를 때마다 견본을 그려 봐요.
// 실제 화면이 아니에요. 검색에 안 잡히게 robots noindex

import type { Metadata } from "next";
import Lab from "./Lab";

export const metadata: Metadata = { title: "디자인 실험실 · 리픽", robots: { index: false } };

export default function Page() {
  return <Lab />;
}
