"use client";
import { useEffect } from "react";
import { makeSamplePack, SAMPLES } from "@/components/sampleDrawer";

declare global {
  interface Window {
    __packSample?: typeof makeSamplePack;
  }
}

export default function Pack() {
  useEffect(() => {
    window.__packSample = makeSamplePack; // 기록/도구/sample-pack.mjs 가 불러요
  }, []);
  return (
    <main className="p-8 text-sm">
      <h1 className="text-lg font-bold">예시 짐 만들기</h1>
      <p>예시 {SAMPLES.length}개 · 기록/도구/sample-pack.mjs 로 돌려요</p>
    </main>
  );
}
