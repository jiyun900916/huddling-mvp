"use client";

// 🎮 게스트 표시 + 📦 백업 (slices S10 · decisions D1 · D14 · D31-5)
// - 모든 화면 맨 위에 작게: "게스트로 쓰는 중 · 이 브라우저에만 저장돼요 [📦 백업 내려받기] [📥 불러오기]"
//   떠 있는 막대가 아니라 화면 맨 위 한 줄이라, 폰에서도 픽을 가리지 않아요
// - 픽이 20개가 되면 "📦 백업해 둘까요?"를 한 번만 띄워요 ([나중에]를 눌러도 다시 안 떠요)

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { backupLaterAt, backupSummary, canKeepFiles, countOwnPicks, emptyDeleted, markBackupLater, markBackupPromptShown, onStoreChange, wasBackupPromptShown } from "@/lib/store";
import StorageNote, { agoText } from "./StorageNote";
import CloseX from "./CloseX";
import Icon from "./Icon";
import { downloadBackup, onRepickFile } from "./backupFile";
import AccountLink from "./Account";
import BackupMenu from "./BackupMenu";
import RestoreDialog from "./RestoreDialog";

const PROMPT_AT = 20; // D31-5
const DAY = 86400000;
const LATER_DAYS = 7; // [나중에] 뒤 다시 묻지 않는 날 (D240) [가정]
const STALE_DAYS = 14; // 마지막 백업에서 이만큼 지나고 바뀐 게 있으면 다시 권해요

export default function GuestBar() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [blocked, setBlocked] = useState(false); // 🕶️ 사진을 못 담는 시크릿 창 (D104)
  useEffect(() => {
    void canKeepFiles().then((ok) => setBlocked(!ok));
  }, []);
  const [prompt, setPrompt] = useState<false | { lastAt: string | null; changed: number }>(false);
  const [file, setFile] = useState<File | null>(null); // 📥 되살릴 백업 (D94)
  const fileRef = useRef<HTMLInputElement>(null);
  // 🧹 전에 지운 자료 비우기 (D367): 화면이 다 뜬 뒤에 조용히
  useEffect(() => {
    const t = setTimeout(() => void emptyDeleted().catch(() => {}), 8000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => onRepickFile(setFile), []); // 홈에 끌어다 놓은 리픽 파일 (D142)

  // 💾 백업 권유 (D31-5 → D240): 내 자료 20개부터. 처음 한 번 + 마지막 백업 뒤 20개가 더 바뀌었거나 14일이 지나고 바뀐 게 있으면 다시.
  // [나중에] · ✕를 누르면 7일 동안은 묻지 않아요. 한 번 띄운 화면에서는 다시 안 띄워요
  const asked = useRef(false);
  useEffect(() => {
    let alive = true;
    const check = () => {
      if (asked.current || ["/login", "/profile"].includes(window.location.pathname)) return; // 가입 칸을 가리지 않게 (D350)
      Promise.all([countOwnPicks(), wasBackupPromptShown(), backupLaterAt(), backupSummary()])
        .then(([n, shown, later, sum]) => {
          if (!alive || asked.current || n < PROMPT_AT) return;
          if (later && Date.now() - Date.parse(later) < LATER_DAYS * DAY) return;
          const due = !shown || (sum.lastAt ? sum.changed >= PROMPT_AT || (sum.changed > 0 && Date.now() - Date.parse(sum.lastAt) >= STALE_DAYS * DAY) : sum.changed >= PROMPT_AT);
          if (!due) return;
          asked.current = true;
          setPrompt({ lastAt: sum.lastAt, changed: sum.changed }); // 먼저 띄우고
          void markBackupPromptShown(); // 띄운 것을 기록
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
      if (!ids) setPrompt(false); // 끝난 것은 아래 막대가 말해요 (D379)
    } catch {
      setNote("백업 파일을 만들지 못했어요. [프로젝트 선택해서 백업]으로 나눠 받아 주세요.");
    } finally {
      setBusy(false);
    }
  }, [busy]);

  const later = () => {
    setPrompt(false);
    void markBackupLater();
  };

  return (
    <>
      <div data-guestbar className="relative flex w-full items-center justify-end gap-[min(0.5rem,8px)] border-b border-subtle px-[min(1rem,16px)] py-[min(0.75rem,12px)] text-xs text-tertiary sm:px-6">
        {/* 모든 화면 왼쪽 위 리픽 로고 · 누르면 홈 (소개 페이지 위 막대와 같은 가로형 로고 · 112px, 왼쪽 메뉴와 같게 · 사용성 평가 U-23) */}
        <Link href="/" aria-label="리픽 홈으로" className="mr-auto shrink-0 rounded-md py-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/repick-horizontal.svg" alt="리픽" width={112} height={30} className="h-auto w-[112px]" />
        </Link>
        {/* 폰은 자리가 좁아 초록 점만 — 누르면 저장 안내가 열려요 (D240) */}
        <StorageNote busy={busy} onBackup={() => void download()} />
        {/* 폰은 저장 점 · 로그인 · 메뉴(☰) 차례, PC는 로그인이 맨 오른쪽 (D393 · 사용자) */}
        <div className="max-sm:order-1"><BackupMenu busy={busy} onDownload={(ids) => void download(ids)} onRestore={() => fileRef.current?.click()} /></div>
        <AccountLink />
        <input
          ref={fileRef}
          type="file"
          // accept는 일부러 안 써요: 아이폰이 .repick을 모르는 형식이라며 못 고르게 할 수 있어요 [가정]. 틀린 파일은 열 때 알려 줘요
          hidden
          aria-label="백업 파일 선택"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            e.target.value = ""; // 같은 파일을 또 고를 수 있게
          }}
        />
      </div>
      {blocked && (
        <p role="alert" className="mx-4 mt-2 rounded-xl bg-warning px-4 py-2.5 text-sm text-warning">
          <Icon name="info" /> 시크릿(개인정보 보호) 창에서는 사진 · 파일이 저장되지 않아요. 보통 창에서 열어 주세요.
        </p>
      )}
      <p className="min-h-0 px-4 text-right text-xs text-tertiary" role="status">
        {note}
      </p>

      {file && <RestoreDialog file={file} onClose={() => setFile(null)} />}

      {prompt && (
        <div
          role="dialog"
          aria-label="백업 권유"
          data-ask="1"
          data-hush
          data-lift
          className="fixed inset-x-0 bottom-24 z-40 mx-auto flex w-[calc(100%-2rem)] max-w-md flex-col gap-3 rounded-2xl border border-default bg-white p-4 text-sm shadow-lg"
        >
          <CloseX onClose={later} className="absolute right-2 top-2" />
          <p>
            <b className="font-semibold"><Icon name="box" /> 백업해 둘까요?</b>
            <br />
            <span className="text-secondary">{prompt.lastAt ? `마지막 백업 ${agoText(prompt.lastAt)} · 그 뒤로 바뀐 자료 ${prompt.changed}개` : "자료가 이 브라우저에만 있어요 · 아직 백업한 적이 없어요"}</span>
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={later}
              className="rounded-lg px-3 py-1.5 text-secondary hover:bg-hover"
            >
              나중에
            </button>
            <button
              type="button"
              onClick={() => void download()}
              className="tap rounded-lg bg-action px-4 h-8 pointer-coarse:h-9 font-medium text-on-action hover:bg-action-hover"
            >
              프로젝트 백업
            </button>
          </div>
        </div>
      )}
    </>
  );
}
