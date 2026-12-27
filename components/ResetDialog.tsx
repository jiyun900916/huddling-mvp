"use client";

// 🧨 처음 상태로 초기화 (D237 · 사용자): 이 브라우저의 리픽을 모두 지우고 처음 들어온 상태로
// 되돌릴 수 없어서: 무엇이 지워지는지 숫자로 보여 주고 · 백업 먼저 권하고 · "초기화"를 적어야 버튼이 눌려요

import { useEffect, useState } from "react";
import CloseX from "./CloseX";
import { useDialog } from "./useDialog";
import Icon from "./Icon";
import { BTN_DANGER, BTN_SUB, BTN_TEXT, INPUT, NOTICE } from "./ui";
import { resetEverything } from "@/lib/store";

/** ⑦ 내 프로젝트를 만들어 본 적이 있어요 (D243) */
export const MADE_KEY = "repick:madeOnce";
export const START_KEY = "repick:samples-started"; // D254 기본 예시 3개를 한 번 켜 뒀어요

const WORD = "초기화";

export default function ResetDialog({ projects, picks, onBackup, onClose }: { projects: number; picks: number; onBackup: () => void; onClose: () => void }) {
  const box = useDialog<HTMLDivElement>();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);
  const ok = typed.trim() === WORD && !busy;
  const run = async () => {
    if (!ok) return;
    setBusy(true);
    setFail("");
    try {
      await resetEverything();
      try {
        localStorage.removeItem(START_KEY); // 처음 상태 = 기본 예시 3개도 다시 (D254)
        localStorage.removeItem(MADE_KEY); // ⑦ 완전히 처음 상태로 (D237 · D243)
      } catch {}
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- 메모리에 남은 것까지 비우려고 일부러 새로 열어요
      window.location.assign("/"); // 새로 열어서 처음 들어온 화면으로
    } catch {
      setBusy(false);
      setFail("지우지 못했어요. 다른 탭에서 리픽을 닫고 다시 눌러 주세요.");
    }
  };
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 text-left sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div ref={box} role="alertdialog" aria-modal="true" aria-labelledby="reset-title" className="flex w-full max-w-md flex-col rounded-t-sheet bg-white text-sm text-primary shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-subtle px-5 py-3">
          <h2 id="reset-title" className="text-title">
            리픽을 처음 상태로 초기화할까요?
          </h2>
          <CloseX onClose={onClose} className="-mr-2" />
        </div>
        <div className="flex flex-col gap-3 p-5">
          <p className="font-medium text-error">이 브라우저에 저장된 것이 모두 삭제돼요. 되돌릴 수 없어요.</p>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-secondary">
            <li>
              프로젝트 {projects}개 · 자료 {picks}개 · 보드 · 일정
            </li>
            <li>예시 프로젝트, 숨기기 설정, 보기 설정</li>
          </ul>
          <p className="text-caption text-tertiary">다른 기기 · 다른 브라우저의 리픽과, 내려받아 둔 백업 파일은 그대로예요.</p>
          <div className={`flex flex-wrap items-center gap-2 ${NOTICE.info}`}>
            <Icon name="info" />
            <span className="min-w-48 flex-1">백업이 없으면 다시 살릴 수 없어요. 받아 둔 백업 파일은 [백업 불러오기]로 되살려요.</span>
            <button type="button" onClick={onBackup} className={`${BTN_SUB} shrink-0`}>
              백업 먼저 하기
            </button>
          </div>
          <label className="mt-1 flex flex-col gap-1.5">
            <span>
              확인하려면 아래 칸에 <b>{WORD}</b>라고 적어 주세요.
            </span>
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void run()}
              placeholder={WORD}
              aria-label="확인 글자"
              autoComplete="off"
              className={INPUT}
            />
          </label>
          {fail && (
            <p role="alert" className="text-error">
              {fail}
            </p>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t border-subtle px-5 py-3">
          <button type="button" onClick={onClose} disabled={busy} aria-busy={busy} className={BTN_TEXT}>
            취소
          </button>
          <button type="button" disabled={!ok} title={!ok ? "확인 글자를 똑같이 적으면 누를 수 있어요" : undefined} onClick={() => void run()} className={BTN_DANGER}>
            {busy ? "지우는 중…" : "모두 지우고 처음으로"}
          </button>
        </div>
      </div>
    </div>
  );
}
