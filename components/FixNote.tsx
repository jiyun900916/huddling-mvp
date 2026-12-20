"use client";
// 🔤 오타를 고쳐 찾았을 때 안내 (D248) — 포털처럼 두 줄: "‘로고’로 검색한 결과예요" · "입력하신 ‘롷고’로 다시 검색하기"
// ? 동그라미(설명)를 눌러야 말풍선이 떠요. ! 동그라미는 다른 뜻(주의)으로 쓰고 있어서 ?로 구분해요 (사용자).
import { useEffect, useRef, useState } from "react";
import Icon from "./Icon";
import { TIP_LG } from "./look";

/** 말 끝 받침을 보고 '예요' · '이에요' (커피예요 · 리플렛이에요) */
export function ieyo(word: string): string {
  const c = (word.trim().slice(-1).codePointAt(0) ?? 0) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 ? "이에요" : "예요";
}

/** 말 끝 받침을 보고 '을' · '를' (우주선을 · 커피를). 한글이 아니면 '를' */
export function eul(word: string): string {
  const c = (word.trim().slice(-1).codePointAt(0) ?? 0) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 ? "을" : "를";
}

/** 말 끝 받침을 보고 '로' · '으로' (받침 없음 · ㄹ받침 → 로) */
export function ro(word: string): string {
  const c = (word.trim().slice(-1).codePointAt(0) ?? 0) - 0xac00;
  if (c < 0 || c > 11171) return "로";
  const last = c % 28;
  return last === 0 || last === 8 ? "로" : "으로";
}

export default function FixNote({ from, to, onAsTyped }: { from: string; to: string; onAsTyped: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return (
    <div ref={ref} className="relative flex items-start gap-1 text-sm" role="status">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="왜 다른 말로 찾았나요?"
        aria-describedby="fix-note-tip"
        className="-ml-1.5 -mt-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700 max-sm:h-11 max-sm:w-11 max-sm:-mt-3"
      >
        <Icon name="help" />
      </button>
      <div className="flex flex-col gap-0.5">
        <p className="text-neutral-700">
          <b className="font-semibold text-ink">‘{to}’</b>
          {ro(to)} 검색한 결과예요
        </p>
        <button type="button" onClick={onAsTyped} className="w-fit text-left text-neutral-500 underline underline-offset-2 hover:text-neutral-900 max-sm:min-h-11">
          입력하신 ‘{from}’{ro(from)} 다시 검색하기
        </button>
      </div>
      <p id="fix-note-tip" role="tooltip" className={`${TIP_LG} absolute left-0 top-full z-30 mt-1 text-[13px] leading-relaxed sm:w-max sm:max-w-[20rem] ${open ? "block" : "hidden"}`}>
        입력하신 말로는 맞는 자료가 없어서,
        <br />내 자료에 있는 철자가 가장 가까운 검색어로 바꿔 찾았어요.
        <br />오타 · 한/영 전환 · 영어 철자도 짐작해요.
      </p>
    </div>
  );
}
