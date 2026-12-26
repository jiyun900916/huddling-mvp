import type { Metadata } from "next";
import MakerSetting from "@/components/MakerSetting";

export const metadata: Metadata = { title: "내 이용 따로 세기", robots: { index: false, follow: false } };

export default function MePage() {
  return <MakerSetting />;
}
