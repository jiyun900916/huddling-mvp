"use client";

// 🔑 로그인하면 열리는 기능 (D376): 보정 · 효과 · 배경 지우기 · 디자인 시스템 · 분위기 바꾸기
// - 예시 프로젝트에서는 누구나 써요. 내 프로젝트에서만 물어봐요
// - 이미 만든 것은 그대로 보고 · 내보내고 · 원래대로 돌려요. 새로 만들거나 바꿀 때만 막아요
// - 로그인을 아직 열지 않은 사이트(LOGIN_OPEN)와, 확인하지 못했을 때(인터넷 끊김)는 막지 않아요
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { authInfo, keepBack, LOGIN_OPEN } from "@/lib/login";
import { listDrawers } from "@/lib/store";
import { isMine } from "./sampleDrawer";
import Icon from "./Icon";
import { BTN_MAIN, BTN_SUB } from "./ui";
import { useDialog } from "./useDialog";

export type MemberTool = "보정 · 효과" | "배경 지우기" | "디자인 시스템" | "분위기 바꾸기";
const TAIL: Record<MemberTool, string> = { "보정 · 효과": "는", "배경 지우기": "는", "디자인 시스템": "은", "분위기 바꾸기": "는" };

export function MemberAsk({ tool, onClose }: { tool: MemberTool; onClose: () => void }) {
  const box = useDialog<HTMLDivElement>();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation(); // 보드의 Esc(고르기 풀기)까지 가지 않게
      onClose();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onPointerDown={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="member-title" aria-describedby="member-text" className="w-full rounded-t-sheet sm:max-w-sm bg-surface p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center text-primary shadow-xl sm:rounded-2xl sm:pb-6">
        <span aria-hidden className="mx-auto grid size-12 place-items-center rounded-2xl bg-selected text-2xl text-selected"><Icon name="person" /></span>
        <h2 id="member-title" className="mt-4 text-xl font-bold tracking-tight break-keep">{tool}{TAIL[tool]} 로그인하면 열려요</h2>
        <p id="member-text" className="mt-2 text-body text-secondary break-keep">예시 프로젝트에서는 로그인 없이 써 볼 수 있어요.</p>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} className={`${BTN_SUB} min-h-11 w-full`}>나중에</button>
          <Link href="/login?step=login" onClick={keepBack} className={`${BTN_MAIN} min-h-11 w-full`}>로그인</Link>
        </div>
      </div>
    </div>
  );
}

/** can("배경 지우기")가 false면 안내 창이 떠요. ask는 화면 끝에 그려 주세요 */
export function useMemberGate(drawerId: string): { can: (tool: MemberTool) => boolean; ask: ReactNode } {
  const shut = useRef(false); // 확인이 끝나기 전에는 막지 않아요
  const [tool, setTool] = useState<MemberTool | null>(null);
  useEffect(() => {
    if (!LOGIN_OPEN) return;
    let alive = true;
    const look = async () => {
      try {
        const d = (await listDrawers()).find((x) => x.id === drawerId);
        const lock = !!d && isMine(d) && !(await authInfo()).me;
        if (!alive) return;
        shut.current = lock;
        if (!lock) setTool(null);
      } catch {
        if (alive) shut.current = false;
      }
    };
    void look();
    const again = () => { if (document.visibilityState === "visible" && shut.current) void look(); }; // 다른 탭에서 로그인하고 돌아왔을 때
    document.addEventListener("visibilitychange", again);
    return () => { alive = false; document.removeEventListener("visibilitychange", again); };
  }, [drawerId]);
  const can = useCallback((t: MemberTool) => {
    if (!shut.current) return true;
    setTool(t);
    return false;
  }, []);
  return { can, ask: tool && <MemberAsk tool={tool} onClose={() => setTool(null)} /> };
}
