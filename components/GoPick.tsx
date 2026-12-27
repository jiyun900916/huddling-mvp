"use client";
// 🗂 어느 프로젝트의 보드 · 일정을 열까요 (2026-12-27 사용자: "실제 사용자가 프로젝트를 만들었을 때 이렇게 적용되어선 안 된다")
// 프로젝트가 둘 이상이고 홈에 있을 때만 떠요. 하나뿐이거나 이미 프로젝트 안이면 바로 열어요 (AppNav.tsx)
import Link from "next/link";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import type { Drawer } from "@/lib/types";
import CloseX from "./CloseX";
import { useDialog } from "./useDialog";

export default function GoPick({ view, list, last, onClose }: { view: "board" | "plan"; list: Drawer[]; last: string | null; onClose: () => void }) {
  const box = useDialog<HTMLDivElement>();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const what = view === "board" ? "보드" : "일정";
  const rows = [...list.filter((d) => d.id === last), ...list.filter((d) => d.id !== last)]; // 방금 보던 것부터
  return createPortal(
    <div className="dim-in fixed inset-0 z-[90] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={`어느 프로젝트의 ${what}`} className="rise-in flex max-h-[80dvh] w-full max-w-sm flex-col rounded-t-2xl bg-surface pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:pb-3">
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <h2 className="text-lg font-semibold text-primary">어느 프로젝트의 {what}?</h2>
          <CloseX onClose={onClose} />
        </div>
        <ul className="flex flex-col overflow-y-auto px-3">
          {rows.map((d) => (
            <li key={d.id}>
              <Link href={`/drawer/${d.id}?view=${view}`} onClick={onClose} className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-body text-primary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus">
                <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
                <span className="min-w-0 flex-1 truncate">{d.name.replace(/^예시\s*·\s*/, "")}</span>
                {d.id === last && <span className="shrink-0 text-xs text-tertiary">최근에 봄</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
