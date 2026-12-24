"use client";

// 🧩 디자인 시스템 [업데이트] 창 (사용자 2026-12-23)
// 직접 고친 곳이 있을 때만 떠요. 세 가지 중 하나를 고르면 바로 바뀌고, 되돌리기(Ctrl+Z) 한 번이면 전으로 돌아가요.
// 말은 Word 목차 "업데이트"와 Figma "재설정"을 참고했어요.

import { useEffect } from "react";
import CloseX from "./CloseX";
import { BTN_TEXT } from "./ui";
import { PART_NAME } from "./SystemFace";
import type { SysEdit } from "@/lib/types";

const EDIT_NAME: Record<SysEdit, string> = { ...PART_NAME, title: "제목", labels: "자리 이름" };

export default function SystemUpdateDialog({ edited, onPick, onClose }: { edited: SysEdit[]; onPick: (mode: "keep" | "merge" | "reset") => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const opts = [
    { k: "keep", t: "고친 곳 그대로", d: "내가 쓴 건 손대지 않고, 자동으로 채운 곳만 지금 자료로 바꿔요" },
    { k: "merge", t: "합쳐서 정리", d: "내가 고친 것과 새 자료를 합쳐요 · 겹치는 건 하나로, 색은 진한 색부터, 글꼴은 큰 것부터, 로고 먼저 · 내가 쓴 글은 지우지 않아요" },
    { k: "reset", t: "처음 상태로", d: "고친 것은 지우고 자료로만 다시 채워요" },
  ] as const;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onPointerDown={onClose}>
      <div role="dialog" aria-modal aria-label="디자인 시스템 업데이트" className="relative w-full max-w-[440px] rounded-2xl bg-white p-5 shadow-xl" onPointerDown={(e) => e.stopPropagation()}>
        <CloseX onClose={onClose} className="absolute right-3 top-3" />
        <h2 className="pr-10 text-base font-bold text-neutral-900">디자인 시스템 업데이트</h2>
        <p className="mt-1 text-sm text-neutral-600">
          직접 고친 곳 {edited.length}곳 · {edited.map((k) => EDIT_NAME[k]).join(", ")}
        </p>
        <div className="mt-4 flex flex-col gap-2">
          {opts.map((o, i) => (
            <button key={o.k} type="button" autoFocus={i === 0} onClick={() => onPick(o.k)} title={o.d} className="flex min-h-11 items-center rounded-xl border border-neutral-200 px-4 text-left text-sm font-semibold text-neutral-900 hover:border-neutral-400 hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-ink">
              {o.t}
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs text-neutral-500">어느 쪽이든 Ctrl+Z로 되돌릴 수 있어요</span>
          <button type="button" onClick={onClose} className={BTN_TEXT}>
            취소
          </button>
        </div>
      </div>
    </div>
  );
}
