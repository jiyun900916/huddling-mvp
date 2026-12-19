"use client";

// ⇄ 홈(전체 보기)의 [자료 보내기] (D231): 메뉴 없이 바로 창이 열려요
// 창 안에서 ① 보낼 자료 → ② 보낼 곳(＋ 새 프로젝트 만들기 · 있는 프로젝트) → ③ 원래 프로젝트에는 [그대로 두기 | 빼기]
// 새 프로젝트를 만들어 보낼 때는 사진 · 문서 · 링크 · 캡처도 같이 올릴 수 있어요

import { useState } from "react";
import BringDialog from "./BringDialog";

export default function MoveMenu() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-sm font-medium text-neutral-800 hover:border-neutral-500 hover:bg-neutral-50"
      >
        <span aria-hidden>⇄</span> 자료 보내기
      </button>
      {open && <BringDialog fixed onClose={() => setOpen(false)} />}
    </>
  );
}
