"use client";

// ⧉ 홈(전체 보기)의 [자료 복사·이동] (D236 · 사용자 검토): "보내기"는 남에게 공유로 오해할 수 있어서 이름을 바꿨어요
// 창: 왼쪽 자료 선택 · 오른쪽 대상 프로젝트(기존 | ＋ 새) + 작업 방식(복사 | 이동). 마우스를 올리면 설명이 떠요

import { useState } from "react";
import BringDialog from "./BringDialog";
import Icon from "./Icon";
import { TIP } from "./look";

export default function MoveMenu() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className="group relative">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-describedby="move-tip"
          className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-sm font-medium text-neutral-800 hover:border-neutral-500 hover:bg-neutral-50"
        >
          <Icon name="copy" /> 자료 복사·이동
        </button>
        <span id="move-tip" role="tooltip" className={`${TIP} pointer-events-none absolute right-0 top-full z-30 mt-2 hidden whitespace-nowrap [@media(hover:hover)]:group-hover:block [@media(hover:hover)]:group-focus-within:block`}>
          다른 프로젝트로 자료를 복사하거나 옮겨요.
        </span>
      </span>
      {open && <BringDialog fixed onClose={() => setOpen(false)} />}
    </>
  );
}
