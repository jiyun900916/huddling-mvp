"use client";

// 🔑 로그인하면 열리는 기능 (D376): 보정 · 효과 · 배경 지우기 · 디자인 시스템 · 분위기 바꾸기
// - 예시 프로젝트에서는 누구나 써요. 내 프로젝트에서만 물어봐요
// - 이미 만든 것은 그대로 보고 · 내보내고 · 원래대로 돌려요. 새로 만들거나 바꿀 때만 막아요
// - 로그인을 아직 열지 않은 사이트(LOGIN_OPEN)와, 확인하지 못했을 때(인터넷 끊김)는 막지 않아요
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { authInfo, keepGoing, LOGIN_OPEN, onSigned, setEditBack, type GoOn } from "@/lib/login";
import { listDrawers } from "@/lib/store";
import { FilesBlockedError, StorageFullError } from "@/lib/store";
import { isMine, SampleDownloadError, sampleForTour } from "./sampleDrawer";
import { tellUser } from "./DoneAsk";
import { failNote } from "./failNote";
import CloseX from "./CloseX";
import Icon from "./Icon";
import { BTN_MAIN, BTN_SUB } from "./ui";
import { useDialog } from "./useDialog";

export type MemberTool = "보정 · 효과" | "배경 지우기" | "디자인 시스템" | "분위기 바꾸기";
const TAIL: Record<MemberTool, string> = { "보정 · 효과": "는", "배경 지우기": "는", "디자인 시스템": "은", "분위기 바꾸기": "는" };
// 로그인하면 무엇을 할 수 있는지 한 줄 (D394)
const GAIN: Record<MemberTool, string> = {
  "보정 · 효과": "밝기와 색을 맞추고 그림자를 더해요.",
  "배경 지우기": "사진에서 필요한 부분만 남겨요.",
  "디자인 시스템": "모아 둔 자료의 색과 글꼴을 한 장으로 정리해요.",
  "분위기 바꾸기": "사진 속 색 하나를 다른 색으로 바꿔 봐요.",
};

const TRY: Record<MemberTool, GoOn["do"]> = { "보정 · 효과": "fx", "배경 지우기": "cut", "디자인 시스템": "system", "분위기 바꾸기": "mood" };

export function MemberAsk({ tool, go, onClose }: { tool: MemberTool; go?: GoOn; onClose: () => void }) {
  const box = useDialog<HTMLDivElement>();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  /** 🎁 예시(모루 커피)의 보드에서 그 기능을 바로 열어요 (D397). 내 프로젝트는 그대로예요 */
  const tryIt = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const id = await sampleForTour("moru");
      setEditBack({ id, sel: [], go: { do: TRY[tool], try: true } });
      router.push(`/drawer/${id}?view=board`);
    } catch (e) {
      setBusy(false);
      void tellUser(e instanceof FilesBlockedError || e instanceof SampleDownloadError ? e.message : e instanceof StorageFullError ? "브라우저 저장 공간이 부족해서 예시를 열지 못했어요." : failNote("sample-try", "예시를 열지 못했어요. 잠시 뒤 다시 눌러 주세요."));
    }
  };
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
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="member-title" aria-describedby="member-text" className="relative w-full rounded-t-sheet sm:max-w-sm bg-surface p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center text-primary shadow-xl sm:rounded-2xl sm:pb-6">
        <CloseX onClose={onClose} className="tap !absolute right-4 top-4" />
        <span aria-hidden className="mx-auto grid size-12 place-items-center rounded-2xl bg-selected text-2xl text-selected"><Icon name="person" /></span>
        <h2 id="member-title" className="mt-4 text-xl font-bold tracking-tight break-keep">{tool}{TAIL[tool]} 로그인하면 열려요</h2>
        <p id="member-text" className="mt-2 text-body text-secondary break-keep">{GAIN[tool]}<span className="mt-1 block">예시 프로젝트에서는 로그인 없이 써 볼 수 있어요.</span></p>
        <div className="mt-6 grid grid-cols-2 gap-2 max-[359px]:grid-cols-1">
          <button type="button" onClick={() => void tryIt()} disabled={busy} aria-busy={busy} className={`${BTN_SUB} w-full !px-3`}>{busy ? "여는 중" : "예시로 체험하기"}</button>
          <Link href="/login?step=login" onClick={() => keepGoing(go)} className={`${BTN_MAIN} w-full`}>로그인</Link>
        </div>
      </div>
    </div>
  );
}

/** can("배경 지우기")가 false면 안내 창이 떠요. ask는 화면 끝에 그려 주세요 */
export function useMemberGate(drawerId: string): { can: (tool: MemberTool, go?: GoOn) => boolean; ask: ReactNode } {
  const shut = useRef(false); // 확인이 끝나기 전에는 막지 않아요
  const [tool, setTool] = useState<MemberTool | null>(null);
  const [go, setGo] = useState<GoOn>(); // 로그인하고 오면 이어서 할 일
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
      } catch {} // 확인하지 못하면 앞서 알던 대로 둬요 (처음이면 열려 있어요)
    };
    void look();
    // 다른 탭에서 로그인 · 로그아웃하면 바로 따라가요 (D394). 돌아왔을 때도 한 번 더 확인해요
    const again = () => { if (document.visibilityState === "visible") void look(); };
    document.addEventListener("visibilitychange", again);
    const off = onSigned(() => void look());
    return () => { alive = false; document.removeEventListener("visibilitychange", again); off(); };
  }, [drawerId]);
  const can = useCallback((t: MemberTool, next?: GoOn) => {
    if (!shut.current) return true;
    setGo(next);
    setTool(t);
    return false;
  }, []);
  return { can, ask: tool && <MemberAsk tool={tool} go={go} onClose={() => setTool(null)} /> };
}
