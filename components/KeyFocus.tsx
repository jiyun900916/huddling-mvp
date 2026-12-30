"use client";
import { useEffect } from "react";

/** 마우스 · 손가락으로 누른 뒤인지 html[data-pointer]에 적어 둬요 (D395).
 *  색을 고른 뒤 Shift · 화면 캡처 키만 눌러도 브라우저가 파란 초점 선을 덧그려요. 색 고르는 곳은 이걸 보고, 키보드로 옮겨 다닐 때만 파란 선을 보여요 (globals.css의 key-focus) */
const MOVES = new Set(["Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "Enter", " "]);
export default function KeyFocus() {
  useEffect(() => {
    const root = document.documentElement;
    const point = () => root.setAttribute("data-pointer", "");
    const key = (e: KeyboardEvent) => { if (MOVES.has(e.key)) root.removeAttribute("data-pointer"); };
    addEventListener("pointerdown", point, true);
    addEventListener("keydown", key, true);
    return () => { removeEventListener("pointerdown", point, true); removeEventListener("keydown", key, true); };
  }, []);
  return null;
}
