// 📐 폰 · 태블릿 · PC 크기를 한 화면에 나란히 보는 확인용 페이지 (개발 중에만, D222)
// 실제 사이트(배포)에서는 열리지 않아요 → 404
import { notFound } from "next/navigation";
import Sizes from "./Sizes";

export const metadata = { title: "리픽 · 크기 나란히 보기" };

export default function SizesPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <Sizes />;
}
