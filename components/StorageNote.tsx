"use client";

// 💾 눌러서 보는 저장 안내 (D240 · 2차-6): 맨 위 "체험 중"(폰은 초록 점)을 누르면
// 어디에 저장되는지 · 언제 안 보이게 되는지 · 마지막 백업 · [프로젝트 백업]을 보여 줘요. 겁주는 빨강은 쓰지 않아요

import { useEffect, useRef, useState } from "react";
import { backupSummary } from "@/lib/store";
import Icon from "./Icon";

/** "오늘" · "어제" · "3일 전" */
export function agoText(iso: string): string {
  const day = (d: Date) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
  const n = day(new Date()) - day(new Date(iso));
  return n <= 0 ? "오늘" : n === 1 ? "어제" : `${n}일 전`;
}

export default function StorageNote({ busy, onBackup }: { busy: boolean; onBackup: () => void }) {
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState<{ lastAt: string | null; changed: number } | null>(null);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    let alive = true;
    backupSummary()
      .then((s) => alive && setInfo({ lastAt: s.lastAt, changed: s.changed }))
      .catch(() => alive && setInfo({ lastAt: null, changed: 0 }));
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      alive = false;
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open, busy]);

  return (
    <span ref={box} className="relative min-w-0">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="이 브라우저에만 저장. 눌러서 자세히 보기"
        title="어디에 저장되나요?"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-8 max-w-full items-center truncate rounded-full px-2 hover:bg-hover hover:text-primary max-sm:min-h-[min(2.75rem,48px)] max-sm:min-w-[min(2.75rem,48px)] max-sm:px-0 max-sm:justify-center"
      >
        <span aria-hidden className="mr-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-state-done max-sm:mr-0 max-sm:h-2 max-sm:w-2" />
        <span className="truncate max-sm:sr-only">
          <span className="hidden sm:inline">이 브라우저에만 저장</span>
        </span>
      </button>
      {open && (
        <span role="dialog" aria-label="저장 안내" className="absolute right-0 top-full z-50 mt-2 flex w-72 flex-col gap-2.5 rounded-2xl border border-default bg-white p-4 text-left text-sm text-secondary shadow-lg max-sm:-right-24">
          <b className="font-semibold text-primary">
            <Icon name="box" /> 자료는 이 기기의 이 브라우저에만 있어요
          </b>
          <span className="text-caption leading-5 text-secondary">브라우저 기록(사이트 데이터)을 지우거나, 다른 기기 · 다른 브라우저 · 시크릿 창에서는 보이지 않아요. 가끔 백업 파일로 받아 두세요.</span>
          <span className="rounded-lg border border-default bg-white px-3 py-2 text-caption">
            {!info ? "확인하는 중…" : info.lastAt ? <>마지막 백업: <b className="font-medium text-primary">{agoText(info.lastAt)}</b>{info.changed > 0 && <> · 그 뒤로 바뀐 자료 {info.changed}개</>}</> : "아직 백업한 적이 없어요"}
          </span>
          <button type="button" disabled={busy} aria-busy={busy} onClick={onBackup} className="tap self-end rounded-lg bg-action px-4 h-8 pointer-coarse:h-9 font-medium text-on-action hover:bg-action-hover">
            {busy ? "만드는 중…" : "프로젝트 백업"}
          </button>
        </span>
      )}
    </span>
  );
}
