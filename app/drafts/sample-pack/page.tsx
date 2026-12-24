// 🧰 예시 짐(pack.json) 만들기 — 개발 서버에서만 열려요. 기록/도구/sample-pack.mjs 가 열어서 씁니다 (처음 로딩 줄이기)
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Pack from "./Pack";

export const metadata: Metadata = { title: "예시 짐 만들기 · 리픽", robots: { index: false } };

export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <Pack />;
}
