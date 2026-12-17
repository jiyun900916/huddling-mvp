"use client";

// 👁 사진 속 낱말 읽기를 앱 어디서든 켜 둬요 (D202). 화면에는 아무것도 안 보여요
import { useEffect } from "react";
import { startSeeing } from "@/lib/see";

export default function SeeRunner() {
  useEffect(() => startSeeing(), []);
  return null;
}
