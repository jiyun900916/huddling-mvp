"use client";

// 📥 백업 되살리기 창 (slices S20 · decisions D22 · D94)
// 몇 개인지 보여 주고 [합치기] 하나. 전부 바꾸기 · 따로 넣기는 [다른 방법 ▾]에 접어 둬요.
// 고른 프로젝트만 담은 파일은 (D142) 그 프로젝트를 바로 열어요. 같은 프로젝트가 이미 있으면 [복사본으로 열기] · [합치기]를 골라요
// 끝나면 화면을 새로 열어요 (열려 있던 보드가 옛 모습으로 다시 저장하지 않게)

import { useEffect, useRef, useState } from "react";
import { BackupError, type BackupFile, type RestoreCount } from "@/lib/backup";
import { FilesBlockedError, StorageFullError, countPicks, listDrawers, openBackup, restoreBackup } from "@/lib/store";
import Icon from "./Icon";
import { downloadBackup } from "./backupFile";
import { fillSampleOrigins } from "./sampleDrawer";

type How = "merge" | "replace" | "aside" | "copy";

const whenText = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("ko-KR", { dateStyle: "long", timeStyle: "short" });
};

/** 끝난 뒤 한 줄 (D22) */
function doneText(how: How, c: RestoreCount): string {
  if (how === "replace") return `자료 ${c.added}개로 모두 바꿨어요.`;
  if (how === "aside") return `새 프로젝트에 자료 ${c.added}개를 넣었어요.`;
  const came = c.added + c.revived;
  const total = came + c.known;
  if (!c.known) return `자료 ${came}개를 되살렸어요.`;
  if (!came) return `자료 ${total}개가 모두 이미 있어서 최신으로 맞췄어요.`;
  return `자료 ${came}개를 되살렸어요. ${total}개 중 ${c.known}개는 이미 있어서 최신으로 맞췄어요.`;
}

export default function RestoreDialog({ file, onClose }: { file: File; onClose: () => void }) {
  const [backup, setBackup] = useState<BackupFile | null>(null);
  const [twins, setTwins] = useState<string[]>([]); // 이미 있는 프로젝트 이름 (D142)
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);
  const [sure, setSure] = useState<number | null>(null); // 전부 바꾸기 전에 한 번 더. 숫자 = 지금 자료 수
  const [busy, setBusy] = useState("");
  const [result, setResult] = useState("");
  const main = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let alive = true;
    openBackup(file)
      .then(async (b) => {
        const now = b.partial ? await listDrawers() : [];
        const same = b.drawers.filter((d) => now.some((x) => x.id === d.id || x.name.trim().toLowerCase() === d.name.trim().toLowerCase()));
        if (!alive) return;
        setTwins(same.map((d) => d.name));
        setBackup(b);
      })
      .catch((e) => alive && setError(e instanceof BackupError ? e.message : "파일을 읽지 못했어요. 다시 골라 주세요."));
    return () => {
      alive = false;
    };
  }, [file]);

  const close = () => {
    if (busy) return;
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- 화면을 통째로 새로 열어야 옛 보드 · 설정이 안 남아요
    if (result) window.location.assign("/");
    else onClose();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => main.current?.focus(), [backup, result]);

  const run = async (how: How) => {
    if (!backup || busy) return;
    setError("");
    try {
      if (how === "replace") {
        setBusy("지금 자료를 먼저 내려받는 중…");
        await downloadBackup(undefined, false); // 지금 자료를 지키는 백업이라 묻지 않아요 (D174)
      }
      setBusy(backup.partial ? "여는 중…" : "되살리는 중…");
      const count = await restoreBackup(backup, how);
      await fillSampleOrigins().catch(() => 0); // 🎁 옛 백업의 예시 자료에도 출처 (D174)
      const ids = count.opened ?? [];
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- 위와 같은 까닭으로 통째로 새로 열어요
      if (backup.partial && ids.length === 1) return window.location.assign(`/drawer/${ids[0]}`); // 하나면 바로 그 화면으로
      setResult(backup.partial ? `프로젝트 ${ids.length}개를 불러왔어요.` : doneText(how, count));
    } catch (e) {
      setError(e instanceof FilesBlockedError ? e.message : e instanceof StorageFullError ? "저장 공간이 모자라서 멈췄어요. 바뀐 건 없어요." : "되살리지 못했어요. 바뀐 건 없어요. 다시 해 주세요.");
    } finally {
      setBusy("");
      setSure(null);
    }
  };

  const strong = "w-full rounded-xl bg-neutral-900 py-2.5 text-sm font-medium text-white hover:bg-neutral-700 disabled:opacity-50";
  const way = "flex w-full flex-col gap-0.5 rounded-xl border border-neutral-200 px-3 py-2.5 text-left hover:border-neutral-500 disabled:opacity-50";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onMouseDown={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="불러오기"
        onMouseDown={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-sm flex-col gap-4 overflow-y-auto rounded-t-2xl bg-white p-5 text-sm text-neutral-800 shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold"><Icon name="inbox" /> {backup?.partial ? "프로젝트 불러오기" : "불러오기"}</h2>
          <button type="button" aria-label="닫기" onClick={close} disabled={!!busy} className="grid h-8 w-8 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 disabled:opacity-40">
            ✕
          </button>
        </div>

        {result ? (
          <>
            <p role="status" className="rounded-xl bg-neutral-50 px-4 py-3 leading-relaxed">
              <Icon name="ok" /> {result}
            </p>
            <button ref={main} type="button" onClick={close} className={strong}>
              확인
            </button>
          </>
        ) : sure !== null ? (
          <>
            <p className="leading-relaxed">
              지금 있는 <b>자료 {sure}개를 지우고</b> 이 백업으로 모두 바꿔요.
              <br />
              <span className="text-neutral-500">바꾸기 전에 지금 자료를 백업 파일로 먼저 내려받아요.</span>
            </p>
            <div className="flex gap-2">
              <button type="button" disabled={!!busy} onClick={() => setSure(null)} className="flex-1 rounded-xl bg-neutral-100 py-2.5 text-neutral-700 hover:bg-neutral-200 disabled:opacity-50">
                그만두기
              </button>
              <button type="button" disabled={!!busy} onClick={() => void run("replace")} className="flex-1 rounded-xl bg-red-600 py-2.5 font-medium text-white hover:bg-red-700 disabled:opacity-50">
                {busy ? "잠깐만요…" : "모두 바꾸기"}
              </button>
            </div>
          </>
        ) : backup?.partial ? (
          <>
            <ul aria-label="파일에 든 프로젝트" className="flex max-h-48 flex-col gap-2 overflow-y-auto rounded-xl bg-neutral-50 px-4 py-3">
              {backup.drawers.map((d) => (
                <li key={d.id} className="flex items-center gap-2.5">
                  <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: d.color }} />
                  <span className="min-w-0 flex-1 truncate font-medium">{d.name}</span>
                  <span className="shrink-0 text-xs text-neutral-500">자료 {backup.picks.filter((p) => p.drawerIds.includes(d.id)).length}개</span>
                </li>
              ))}
              <li className="text-xs text-neutral-500">{whenText(backup.at)}에 내려받음</li>
            </ul>
            {twins.length ? (
              <>
                <p className="leading-relaxed">
                  <b className="font-medium">{twins[0]}</b>
                  {twins.length > 1 && ` 외 ${twins.length - 1}개`} 프로젝트가 이미 있어요. 어떻게 열까요?
                </p>
                <div className="flex flex-col gap-2">
                  <button ref={main} type="button" disabled={!!busy} onClick={() => void run("copy")} className={strong}>
                    {busy || "복사본으로 열기"}
                  </button>
                  <button type="button" disabled={!!busy} onClick={() => void run("merge")} className={way}>
                    <span className="font-medium">지금 프로젝트와 합치기</span>
                    <span className="text-xs text-neutral-500">빠진 자료를 채워요 · 겹치는 건 최근 것만 남아요</span>
                  </button>
                </div>
              </>
            ) : (
              <button ref={main} type="button" disabled={!!busy || !backup.drawers.length} onClick={() => void run("merge")} className={strong}>
                {busy || "열기"}
              </button>
            )}
          </>
        ) : backup ? (
          <>
            <div className="rounded-xl bg-neutral-50 px-4 py-3">
              <p className="font-medium">
                자료 {backup.picks.length}개 · 프로젝트 {backup.drawers.length}개 · 보드 {backup.boards.length}개
              </p>
              <p className="mt-0.5 text-xs text-neutral-500">{whenText(backup.at)}에 만든 백업</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <button ref={main} type="button" disabled={!!busy} onClick={() => void run("merge")} className={strong}>
                {busy || "합치기"}
              </button>
              <p className="text-center text-xs text-neutral-500">지금 자료는 그대로 · 겹치는 건 최근 것만 남아요</p>
            </div>
            <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="self-center rounded-lg px-2 py-1 text-xs text-neutral-500 hover:bg-neutral-100">
              다른 방법 {more ? "▴" : "▾"}
            </button>
            {more && (
              <div className="flex flex-col gap-2">
                <button type="button" disabled={!!busy} onClick={() => void run("aside")} className={way}>
                  <span className="font-medium">따로 넣기</span>
                  <span className="text-xs text-neutral-500">새 프로젝트에 자료만 넣어요 · 보드와 일정은 빼고</span>
                </button>
                <button type="button" disabled={!!busy} onClick={() => void countPicks().then(setSure)} className={way}>
                  <span className="font-medium text-red-600">전부 바꾸기</span>
                  <span className="text-xs text-neutral-500">지금 자료를 지우고 백업한 때로 돌아가요</span>
                </button>
              </div>
            )}
          </>
        ) : (
          !error && <p className="py-4 text-center text-neutral-500">파일을 읽는 중…</p>
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 leading-relaxed text-red-700">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
