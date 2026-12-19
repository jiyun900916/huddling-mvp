"use client";

// 🎮 게스트 표시 + 📦 백업 (slices S10 · decisions D1 · D14 · D31-5)
// - 모든 화면 맨 위에 작게: "게스트로 쓰는 중 · 이 브라우저에만 저장돼요 [📦 백업 내려받기] [📥 불러오기]"
//   떠 있는 막대가 아니라 화면 맨 위 한 줄이라, 폰에서도 픽을 가리지 않아요
// - 픽이 20개가 되면 "📦 백업해 둘까요?"를 한 번만 띄워요 ([나중에]를 눌러도 다시 안 떠요)

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { canKeepFiles, countOwnPicks, markBackupPromptShown, onStoreChange, wasBackupPromptShown } from "@/lib/store";
import CloseX from "./CloseX";
import Icon from "./Icon";
import { downloadBackup, onRepickFile } from "./backupFile";
import BackupMenu, { TOP_PILL } from "./BackupMenu";
import RestoreDialog from "./RestoreDialog";

const PROMPT_AT = 20; // D31-5

export default function GuestBar() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [blocked, setBlocked] = useState(false); // 🕶️ 사진을 못 담는 시크릿 창 (D104)
  useEffect(() => {
    void canKeepFiles().then((ok) => setBlocked(!ok));
  }, []);
  const [prompt, setPrompt] = useState(false);
  const [file, setFile] = useState<File | null>(null); // 📥 되살릴 백업 (D94)
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => onRepickFile(setFile), []); // 홈에 끌어다 놓은 리픽 파일 (D142)

  // 픽 수를 보고 20개째에 권유를 한 번만
  useEffect(() => {
    let alive = true;
    const check = () => {
      Promise.all([countOwnPicks(), wasBackupPromptShown()])
        .then(([n, shown]) => {
          if (!alive || shown || n < PROMPT_AT) return;
          setPrompt(true); // 먼저 띄우고
          void markBackupPromptShown(); // 띄운 것을 기록 (새로고침해도 다시 안 떠요)
        })
        .catch(() => {});
    };
    check();
    const off = onStoreChange(check);
    return () => {
      alive = false;
      off();
    };
  }, []);

  const download = useCallback(async (ids?: string[]) => {
    if (busy) return;
    setBusy(true);
    setNote("");
    try {
      const got = await downloadBackup(ids);
      if (!got) return; // 🎁 예시 안내에서 취소 (D174)
      const { picks, drawers, fileName } = got;
      setNote(ids ? `${fileName} 파일로 내려받았어요` : `자료 ${picks}개 · 프로젝트 ${drawers}개를 담았어요`);
      if (!ids) setPrompt(false);
      setTimeout(() => setNote(""), 4000);
    } catch {
      setNote("백업 파일을 만들지 못했어요. 다시 눌러 주세요.");
    } finally {
      setBusy(false);
    }
  }, [busy]);

  return (
    <>
      <div data-guestbar className="relative flex w-full items-center justify-end gap-2 border-b border-neutral-100 px-4 py-3 text-xs text-neutral-500 sm:px-6">
        {/* 모든 화면 왼쪽 위 리픽 로고 · 누르면 홈 (소개 페이지 위 막대와 같은 가로형 로고 · 124px, 폰 112px) */}
        <Link href="/" aria-label="리픽 홈으로" className="mr-auto shrink-0 rounded-md py-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/repick-horizontal.svg" alt="리픽" width={124} height={33} className="h-auto w-[124px] max-sm:w-[112px]" />
        </Link>
        <span className="min-w-0 truncate" title="체험 중 · 이 브라우저에만 저장돼요">
          <span aria-hidden className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 align-middle" />
          {/* 폰은 자리가 좁아 초록 점만 (읽기 프로그램엔 글로 읽혀요) */}
          <span className="max-sm:sr-only">체험 중<span className="hidden sm:inline"> · 이 브라우저에만 저장돼요</span></span>
        </span>
        <BackupMenu busy={busy} onDownload={(ids) => void download(ids)} onRestore={() => fileRef.current?.click()} />
        <button type="button" onClick={() => fileRef.current?.click()} className={`shrink-0 hover:border-neutral-400 max-sm:hidden ${TOP_PILL}`}>
          <Icon name="inbox" /> 백업 불러오기
        </button>
        <input
          ref={fileRef}
          type="file"
          // accept는 일부러 안 써요: 아이폰이 .repick을 모르는 형식이라며 못 고르게 할 수 있어요 [가정]. 틀린 파일은 열 때 알려 줘요
          hidden
          aria-label="백업 파일 고르기"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            e.target.value = ""; // 같은 파일을 또 고를 수 있게
          }}
        />
      </div>
      {blocked && (
        <p role="alert" className="mx-4 mt-2 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <Icon name="info" /> 시크릿(개인정보 보호) 창에서는 사진 · 파일이 저장되지 않아요. 보통 창에서 열어 주세요.
        </p>
      )}
      <p className="min-h-0 px-4 text-right text-xs text-neutral-500" role="status">
        {note}
      </p>

      {file && <RestoreDialog file={file} onClose={() => setFile(null)} />}

      {prompt && (
        <div
          role="dialog"
          aria-label="백업 권유"
          className="fixed inset-x-0 bottom-24 z-40 mx-auto flex w-[calc(100%-2rem)] max-w-md flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-4 text-sm shadow-lg"
        >
          <CloseX onClose={() => setPrompt(false)} className="absolute right-2 top-2" />
          <p>
            <b className="font-semibold"><Icon name="box" /> 백업해 둘까요?</b>
            <br />
            <span className="text-neutral-600">자료가 {PROMPT_AT}개예요 · 이 브라우저에만 있어요</span>
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPrompt(false)}
              className="rounded-lg px-3 py-1.5 text-neutral-600 hover:bg-neutral-100"
            >
              나중에
            </button>
            <button
              type="button"
              onClick={() => void download()}
              className="rounded-lg bg-ink px-4 py-1.5 font-medium text-white hover:bg-ink-soft"
            >
              프로젝트 백업
            </button>
          </div>
        </div>
      )}
    </>
  );
}
