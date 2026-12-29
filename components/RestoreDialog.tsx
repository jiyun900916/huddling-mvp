"use client";

// 📥 백업 되살리기 창 (slices S20 · decisions D22 · D94)
// 몇 개인지 보여 주고 [합치기] 하나. 전부 바꾸기 · 따로 넣기는 [다른 방법 ▾]에 접어 둬요.
// 고른 프로젝트만 담은 파일은 (D142) 그 프로젝트를 바로 열어요. 같은 프로젝트가 이미 있으면 [복사본으로 열기] · [합치기]를 골라요
// 끝나면 화면을 새로 열어요 (열려 있던 보드가 옛 모습으로 다시 저장하지 않게)

import { useEffect, useRef, useState } from "react";
import { BackupError, type BackupFile, type RestoreCount } from "@/lib/backup";
import { BackupBroken, FilesBlockedError, StorageFullError, countPicks, listDrawers, openBackup, previewRestore, restoreBackup } from "@/lib/store";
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

/** 👀 불러오기 전 미리보기 (D215): 프로젝트마다 사진 몇 장 · 자료 수 */
function Peek({ backup }: { backup: BackupFile }) {
  const [urls, setUrls] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    const made = new Map<string, string>();
    for (const d of backup.drawers)
      for (const p of backup.picks.filter((x) => x.drawerIds.includes(d.id) && x.thumb instanceof Blob).slice(0, 4)) made.set(p.id, URL.createObjectURL(p.thumb as Blob));
    const t = setTimeout(() => setUrls(made), 0);
    return () => {
      clearTimeout(t);
      made.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [backup]);
  return (
    <ul aria-label="파일에 든 프로젝트" className="flex max-h-60 shrink-0 flex-col gap-2.5 overflow-y-auto rounded-xl border border-default bg-white px-3 py-3">
      {backup.drawers.map((d) => {
        const ps = backup.picks.filter((p) => p.drawerIds.includes(d.id));
        const shots = ps.filter((p) => urls.has(p.id)).slice(0, 4);
        return (
          <li key={d.id} className="flex flex-col gap-1.5">
            <span className="flex items-center gap-2">
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: d.color }} />
              <span className="min-w-0 flex-1 truncate font-medium">{d.name}</span>
              <span className="shrink-0 text-xs text-tertiary">자료 {ps.length}개</span>
            </span>
            {shots.length > 0 && (
              <span className="flex gap-1.5 pl-4.5">
                {shots.map((p) => (
                  // eslint-disable-next-line @next/next/no-img-element -- 파일 속 미리보기 (blob)
                  <img key={p.id} src={urls.get(p.id)} alt="" className="h-11 w-11 rounded-md object-cover ring-1 ring-black/5" />
                ))}
                {ps.length > shots.length && <span className="grid h-11 w-11 place-items-center rounded-md bg-white text-xs text-tertiary ring-1 ring-black/5">+{ps.length - shots.length}</span>}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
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
  const [plan, setPlan] = useState<(RestoreCount & { sameDrawers: string[] }) | null>(null); // 합치면 어떻게 되는지 (D215)
  const [dup, setDup] = useState<"merge" | "copy">("merge"); // 겹치는 자료: 최근 것만 · 둘 다

  useEffect(() => {
    let alive = true;
    openBackup(file)
      .then(async (b) => {
        const now = b.partial ? await listDrawers() : [];
        const same = b.drawers.filter((d) => now.some((x) => x.id === d.id || x.name.trim().toLowerCase() === d.name.trim().toLowerCase()));
        if (!alive) return;
        setTwins(same.map((d) => d.name));
        setBackup(b);
        if (!b.partial) setPlan(await previewRestore(b).catch(() => null));
      })
      .catch((e) => alive && setError(e instanceof BackupError ? e.message : "파일을 읽지 못했어요. 다시 선택해 주세요."));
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
      setError(e instanceof BackupBroken ? "지금 자료를 온전히 백업하지 못해서 멈췄어요. 바뀐 건 없어요. 새로고침한 뒤 다시 해 주세요." : e instanceof FilesBlockedError ? e.message : e instanceof StorageFullError ? "저장 공간이 모자라서 멈췄어요. 바뀐 건 없어요." : "되살리지 못했어요. 바뀐 건 없어요. 다시 해 주세요.");
    } finally {
      setBusy("");
      setSure(null);
    }
  };

  const strong = "w-full rounded-lg bg-action py-2.5 text-sm font-medium text-on-action hover:bg-action-hover";
  const way = "flex w-full flex-col gap-0.5 rounded-xl border border-default px-3 py-2.5 text-left hover:border-hover";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onMouseDown={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="백업 불러오기"
        onMouseDown={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-sm flex-col gap-4 overflow-y-auto rounded-t-sheet bg-white p-5 text-sm text-primary shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-title"><Icon name="inbox" /> {backup?.partial ? "프로젝트 백업 불러오기" : "백업 불러오기"}</h2>
          <button type="button" aria-label="닫기" onClick={close} disabled={!!busy} aria-busy={!!busy} className="grid h-8 w-8 place-items-center rounded-full text-tertiary hover:bg-hover">
            ✕
          </button>
        </div>

        {backup && !result && sure === null && backup.checked && (
          backup.broken?.length ? (
            <p role="alert" className="break-keep rounded-xl bg-warning px-4 py-3 leading-relaxed text-warning">
              <Icon name="info" /> 옮기는 중에 자료 {backup.broken.length}개의 원본이 깨졌어요: {backup.broken.slice(0, 5).join(", ")}{backup.broken.length > 5 && ` 외 ${backup.broken.length - 5}개`}. 처음 받은 파일을 다시 옮겨 주세요. 그대로 불러오면 이 자료는 이름 · 메모만 들어오고, 지금 있는 자료는 바뀌지 않아요.
            </p>
          ) : (
            <p role="status" className="text-xs text-secondary"><Icon name="ok" /> 깨진 곳 없이 백업한 그대로예요</p>
          )
        )}
        {result ? (
          <>
            <p role="status" className="rounded-xl border border-default bg-white px-4 py-3 leading-relaxed">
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
              <span className="text-tertiary">바꾸기 전에 지금 자료를 백업 파일로 먼저 내려받아요.</span>
            </p>
            <div className="flex gap-2">
              <button type="button" disabled={!!busy} aria-busy={!!busy} onClick={() => setSure(null)} className="flex-1 rounded-lg py-2.5 text-secondary hover:bg-hover">
                그만두기
              </button>
              <button type="button" disabled={!!busy} aria-busy={!!busy} onClick={() => void run("replace")} className="flex-1 rounded-lg bg-danger py-2.5 font-medium text-error hover:bg-state-urgent-bg/70">
                {busy ? "잠깐만요…" : "모두 바꾸기"}
              </button>
            </div>
          </>
        ) : backup?.partial ? (
          <>
            <Peek backup={backup} />
            <p className="-mt-2 text-xs text-tertiary">{whenText(backup.at)}에 내려받음</p>
            {twins.length ? (
              <>
                <p className="leading-relaxed">
                  <b className="font-medium">{twins[0]}</b>
                  {twins.length > 1 && ` 외 ${twins.length - 1}개`} 프로젝트가 이미 있어요. 어떻게 열까요?
                </p>
                <div className="flex flex-col gap-2">
                  <button ref={main} type="button" disabled={!!busy} aria-busy={!!busy} onClick={() => void run("copy")} className={way}>
                    <span className="font-medium">{busy || "복사본 만들기"}</span>
                    <span className="text-xs text-tertiary">기존 프로젝트를 유지하고 별도로 추가해요</span>
                  </button>
                  <button type="button" disabled={!!busy} aria-busy={!!busy} onClick={() => void run("merge")} className={way}>
                    <span className="font-medium">기존 프로젝트와 합치기</span>
                    <span className="text-xs text-tertiary">기존 프로젝트에 백업 자료를 함께 정리해요 · 겹치는 건 최근 것만</span>
                  </button>
                </div>
              </>
            ) : (
              <button ref={main} type="button" disabled={!!busy || !backup.drawers.length} title={!backup.drawers.length ? "파일에 프로젝트가 없어요" : undefined} aria-busy={!!busy} onClick={() => void run("merge")} className={strong}>
                {busy || "열기"}
              </button>
            )}
          </>
        ) : backup ? (
          <>
            <div>
              <p className="font-medium">
                자료 {backup.picks.length}개 · 프로젝트 {backup.drawers.length}개 · 보드 {backup.boards.length}개
              </p>
              <p className="mt-0.5 text-xs text-tertiary">{whenText(backup.at)}에 만든 백업</p>
            </div>
            <Peek backup={backup} />
            {plan && (
              <p className="text-xs leading-relaxed text-secondary">
                {plan.added + plan.revived ? (
                  <>
                    불러오면 <b className="font-medium text-primary">새 자료 {plan.added + plan.revived}개</b>가 들어와요
                  </>
                ) : (
                  "새로 들어오는 자료는 없어요"
                )}
                {plan.known > 0 && <> · <b className="font-medium text-primary">{plan.known}개</b>는 지금도 있는 자료예요</>}
                {plan.sameDrawers.length > 0 && <> · 같은 이름 프로젝트 {plan.sameDrawers.length}개</>}
              </p>
            )}
            {plan && (plan.known > 0 || plan.sameDrawers.length > 0) && (
              <fieldset className="flex flex-col gap-1.5">
                <legend className="mb-1 text-xs font-medium text-secondary">겹치는 자료는 어떻게 할까요?</legend>
                {(
                  [
                    ["merge", "기존 프로젝트와 합치기", "기존 프로젝트에 백업 자료를 함께 정리해요 · 겹치는 건 최근 것만"],
                    ["copy", "복사본 만들기", "기존 프로젝트를 유지하고 별도로 추가해요"],
                  ] as const
                ).map(([k, t, sub]) => (
                  <label key={k} className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 ${dup === k ? "border-strong" : "border-default hover:border-hover"}`}>
                    <input type="radio" name="dup" checked={dup === k} onChange={() => setDup(k)} className="mt-1 accent-selected" />
                    <span className="flex flex-col gap-0.5">
                      <span className="font-medium">{t}</span>
                      <span className="text-xs text-tertiary">{sub}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            )}
            <div className="flex flex-col gap-1.5">
              <button ref={main} type="button" disabled={!!busy} aria-busy={!!busy} onClick={() => void run(dup)} className={strong}>
                {busy || (dup === "copy" ? "복사본 만들기" : "불러오기")}
              </button>
              {!(plan && (plan.known > 0 || plan.sameDrawers.length > 0)) && <p className="text-center text-xs text-tertiary">지금 자료는 그대로 · 백업에만 있는 것을 더해요</p>}
            </div>
            <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="self-center rounded-lg px-2 py-1 text-xs text-tertiary hover:bg-hover">
              다른 방법 {more ? "▴" : "▾"}
            </button>
            {more && (
              <div className="flex flex-col gap-2">
                <button type="button" disabled={!!busy} aria-busy={!!busy} onClick={() => void run("aside")} className={way}>
                  <span className="font-medium">따로 추가</span>
                  <span className="text-xs text-tertiary">새 프로젝트에 자료만 넣어요 · 보드와 일정은 빼고</span>
                </button>
                <button type="button" disabled={!!busy || !!backup.broken?.length} aria-busy={!!busy} onClick={() => void countPicks().then(setSure)} className={`${way} disabled:opacity-60`}>
                  <span className="font-medium text-error">전부 바꾸기</span>
                  <span className="text-xs text-tertiary">{backup.broken?.length ? "깨진 파일로는 바꿀 수 없어요" : "지금 자료를 지우고 백업한 때로 돌아가요"}</span>
                </button>
              </div>
            )}
          </>
        ) : (
          !error && <p className="py-4 text-center text-tertiary">파일을 읽는 중…</p>
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-danger px-4 py-3 leading-relaxed text-error">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
