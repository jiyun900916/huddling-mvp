"use client";

// ＋ 자료 추가 창 (2026-12-25 사용자: 참고 레이아웃 + "저장할 곳을 드롭다운해서 보거나 추가할 수 있게")
// 시안: 기록/대문-시안/자료추가/시안.png
// - 맨 위 [저장할 곳 ▾]: 프로젝트 찾기 · 목록(색 점 · ✓) · ＋ 새 프로젝트(그 자리에서 이름 적고 만들기)
// - 담을 것: [새 프로젝트 만들기] 창과 같은 카드 (AddWays · 2026-12-31 사용자: "같은 기능인데 다른 레이아웃"). 파일마다 레퍼런스 · 시안 · 최종본, 링크는 카드 아래 칸
// - 메모 한 줄 (선택) · [취소] [담기] · 옆 (폰은 아래) [다른 프로젝트에서 가져오기]

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BringDialog from "./BringDialog";
import CloseX from "./CloseX";
import { useDialog } from "./useDialog";
import DocMark from "./DocMark";
import Icon from "./Icon";
import { addFiles } from "./addFiles";
import { askIfDone, askUser } from "./DoneAsk";
import AddWays from "./AddWays";
import { useTakeIn } from "./useTakeIn";
import { BTN_MAIN, BTN_SUB, BTN_TEXT, INPUT } from "./ui";
import { failNote } from "./failNote";
import { tourRunning } from "./tourReset";
import { isImageFile } from "@/lib/image";
import { hasChosung, isChosungOnly } from "@/lib/search";
import { createDrawer, findDuplicates, getLastDrawerId, listDrawers, savePick } from "@/lib/store";
import { MEMO_MAX, PICK_STAGES, isDone, type Drawer, type PickStage } from "@/lib/types";
import { findUrl, siteNameOf } from "@/lib/url";

type One = { id: number; file: File; stage: PickStage | "doc"; url?: string; from?: string /* 🔗 웹에서 끌어온 사진의 주소 (D405) */ };
const STAGE_NAME: Record<string, string> = Object.fromEntries(PICK_STAGES.map(([s, , n]) => [s, n]));
const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const matches = (name: string, q: string) => {
  const n = name.toLowerCase();
  const t = q.trim().toLowerCase();
  return !t || n.includes(t) || (isChosungOnly(t) && hasChosung(n, t));
};
let seq = 0;
/** 예시는 이름 앞 "예시 · "를 빼고 옆에 [예시]로만 */
const nameOf = (d: Drawer) => d.name.replace(/^예시\s*·\s*/, "");

export default function AddDialog({
  drawerId,
  stage = "ref",
  onClose,
}: {
  drawerId?: string;
  stage?: PickStage | "doc" | "all";
  onClose: () => void;
}) {
  const box = useDialog<HTMLDivElement>();
  const router = useRouter();
  const first = stage === "all" || stage === "doc" ? "ref" : stage;
  const [drawers, setDrawers] = useState<Drawer[] | null>(null);
  const [to, setTo] = useState<string | null>(drawerId ?? null);
  const [open, setOpen] = useState(false); // 저장할 곳 목록
  const [q, setQ] = useState("");
  const [making, setMaking] = useState(false); // ＋ 새 프로젝트 이름 적는 중 (저장할 때 같이 만들어요)
  const [typing, setTyping] = useState(false); // 목록에서 직접 고른 때만 이름 칸으로 (처음부터 폰 자판이 올라오지 않게)
  const [newName, setNewName] = useState("");
  const [linkOpen, setLinkOpen] = useState(false); // 링크 칸 펼침
  const [files, setFiles] = useState<One[]>([]);
  const [url, setUrl] = useState("");
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [bring, setBring] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    void Promise.all([listDrawers(), drawerId ? Promise.resolve(drawerId) : getLastDrawerId().catch(() => null)]).then(([ds, last]) => {
      if (!alive) return;
      const sorted = [...ds].sort((a, b) => (b.lastUsedAt ?? b.createdAt).localeCompare(a.lastUsedAt ?? a.createdAt));
      setDrawers(sorted);
      // 기본값 (2026-12-28 사용자: "새 프로젝트가 기본값이어야지"): 연 프로젝트 → 최근에 쓴 내 프로젝트 → 없으면 새 프로젝트. 예시는 저절로 고르지 않아요
      const mine = sorted.filter((d) => !d.sample);
      const start = drawerId ?? (mine.find((d) => d.id === last) ?? mine[0])?.id ?? null;
      setTo((now) => now ?? start);
      if (!start) setMaking(true);
    });
    return () => {
      alive = false;
    };
  }, [drawerId]);

  // 미리보기 주소는 창을 닫거나 파일을 빼면 풀어요
  useEffect(() => () => files.forEach((f) => f.url && URL.revokeObjectURL(f.url)), [files]);

  // Esc: 목록이 열려 있으면 목록만 닫아요
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || bring) return;
      e.stopPropagation();
      if (open) setOpen(false);
      else onClose();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [open, bring, onClose]);
  // 목록 밖을 누르면 닫아요
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !pickerRef.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("mousedown", away);
    return () => window.removeEventListener("mousedown", away);
  }, [open]);

  const here = drawers?.find((d) => d.id === to) ?? null;
  const shown = useMemo(() => (drawers ?? []).filter((d) => matches(nameOf(d), q)), [drawers, q]);
  const put = (list: FileList | File[] | null, from?: string) => {
    const got = [...(list ?? [])];
    if (!got.length) return;
    setError("");
    setFiles((now) => [
      ...now,
      ...got.map((file) => {
        const image = isImageFile(file);
        return { id: ++seq, file, stage: image ? first : ("doc" as const), url: image ? URL.createObjectURL(file) : undefined, from };
      }),
    ]);
  };

  const putUrl = (got: string) => {
    setLinkOpen(true);
    setUrl(got);
    setError("");
  };
  // 📋 창 위로 끌어다 놓기 · Ctrl+V (D397): 캡처는 파일 목록에, 링크는 링크 칸에
  const { over, drop } = useTakeIn({ onFiles: put, onUrl: putUrl, off: bring || busy });
  const site = findUrl(url, true);
  const badUrl = linkOpen && !!url.trim() && !site;
  const ready = (making ? !!newName.trim() : !!here) && (files.length > 0 || !!site) && !badUrl;

  /** 복사해 둔 것 읽기. 캡처면 파일로, 링크면 칸에. quiet: 카드를 막 눌렀을 때는 못 읽어도 칸만 보여 줘요 */
  async function readClip(quiet = false) {
    try {
      for (const one of (await navigator.clipboard.read?.().catch(() => [])) ?? []) {
        const type = one.types.find((t) => t.startsWith("image/"));
        if (!type) continue;
        put([new File([await one.getType(type)], `캡처.${type.split("/")[1]}`, { type })]);
        return setLinkOpen(false);
      }
      const got = findUrl(await navigator.clipboard.readText(), true);
      if (got) return putUrl(got.url);
      if (!quiet) return setError("복사한 것에 링크나 캡처가 없어요.");
    } catch {
      if (!quiet) return setError("붙여넣기를 쓸 수 없어요. 칸을 누르고 Ctrl+V 해 주세요.");
    }
    document.getElementById("add-link")?.focus();
  }
  const openLink = () => {
    setError("");
    if (linkOpen) {
      setUrl("");
      return setLinkOpen(false);
    }
    setLinkOpen(true);
    if (!tourRunning()) void readClip(true); // 따라 하기는 칸에 직접 넣어 봐요
  };

  async function makeProject() {
    const name = newName.trim();
    if (!name) {
      setError("새 프로젝트 이름을 적어 주세요.");
      document.getElementById("add-new-name")?.focus();
      return null;
    }
    const d = await createDrawer(name);
    setDrawers((now) => [d, ...(now ?? []).filter((x) => x.id !== d.id)]);
    setTo(d.id);
    setMaking(false);
    setNewName("");
    setOpen(false);
    setError("");
    return d.id;
  }

  async function save() {
    if (busy) return;
    if (!ready) return;
    setBusy(true);
    try {
      const to = making ? await makeProject() : here!.id; // 새 프로젝트는 담을 것이 준비된 뒤에 만들어요
      if (!to) return;
      if ((await askIfDone(to)) === "no") return;
      if (site) {
        const dupes = await findDuplicates({ kind: "link", url: site.url });
        // 🧭 따라 하기를 다시 하면 예시 링크가 이미 있어요: 묻지 않고, 같은 자료를 또 만들지도 않아요 (2026-12-27)
        if (tourRunning() && dupes.some((p) => p.drawerIds.includes(to))) return onClose();
        if (dupes.length && !tourRunning() && !(await askUser({ title: "이미 리픽에 있는 링크예요", more: `${dupes.length}곳에 담겨 있어요.`, no: "취소", yes: "그래도 담기" }))) return;
        await savePick({ kind: "link", url: site.url, memo: memo.trim() || site.note || undefined, drawerId: to });
        setUrl(""); // 아래 파일을 못 담아 다시 눌러도 링크를 또 담지 않게
      }
      if (files.length) {
        // 종류가 같은 것끼리 한 번에 담아요 (못 담은 까닭은 addFiles가 알려 줘요)
        const groups = new Map<PickStage | "doc", File[]>();
        for (const f of files) groups.set(f.stage, [...(groups.get(f.stage) ?? []), f.file]);
        const sources = new Map(files.flatMap((f) => (f.from ? [[f.file, f.from] as const] : [])));
        let saved = 0;
        for (const [s, list] of groups) await addFiles(list, { drawerId: to, stage: s, memo: memo.trim() || undefined, sources, onSaved: () => saved++ });
        if (!saved) return; // 하나도 못 담았으면 창과 적은 메모를 그대로 둬요 (D332)
      }
      onClose();
      if (to !== drawerId) router.push(`/drawer/${to}`);
    } catch {
      setError(failNote("add-dialog", "저장하지 못했어요. 다시 눌러 주세요."));
    } finally {
      setBusy(false);
    }
  }

  if (bring && to) return <BringDialog into={to} start={stage ?? "all"} onClose={onClose} />; // 가져오기는 보던 칸 그대로 (문서 칸이면 문서)
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="add-title" {...drop} className={`flex max-h-[92dvh] w-full max-w-md flex-col overflow-y-auto rounded-t-sheet bg-white p-5 shadow-xl sm:rounded-2xl ${over ? "ring-2 ring-focus" : ""}`}>
        <div className="flex items-center justify-between gap-2">
          <h2 id="add-title" className="text-title">
            자료 추가
          </h2>
          <CloseX onClose={onClose} className="-mr-2 -mt-1" />
        </div>

        {/* 📍 저장할 곳 */}
        <div className="mt-4 text-sm">
          <span className="block font-medium">저장할 곳</span>
          <div ref={pickerRef} className="relative mt-2">
            {making ? (
              <form
                className="relative"
                onSubmit={(e) => {
                  e.preventDefault();
                  void makeProject();
                }}
              >
                <input
                  id="add-new-name"
                  autoFocus={typing}
                  aria-label="새 프로젝트 이름"
                  value={newName}
                  maxLength={40}
                  onChange={(e) => (setNewName(e.target.value), setError(""))}
                  placeholder={drawers?.length ? "프로젝트를 고르거나 새 이름 적기" : "새 프로젝트 이름"}
                  className={`${INPUT} ${drawers?.length ? "pr-12" : ""}`}
                />
                {!!drawers?.length && (
                  <button type="button" onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open} aria-label="있는 프로젝트에서 고르기" className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-lg text-[10px] text-tertiary hover:text-primary">
                    <span aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`}>▼</span>
                  </button>
                )}
              </form>
            ) : (
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className={`flex h-12 w-full items-center gap-2 rounded-lg border bg-white px-3 text-body-lg font-medium text-primary sm:h-11 ${open ? "border-selected" : "border-control"}`}
              >
                {here ? (
                  <>
                    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: here.color }} />
                    <span className="truncate">{nameOf(here)}</span>
                  </>
                ) : (
                  <span className="text-tertiary">{drawers?.length === 0 ? "프로젝트 만들기" : "고르기"}</span>
                )}
                <span aria-hidden className={`ml-auto text-[10px] text-tertiary transition-transform ${open ? "rotate-180" : ""}`}>
                  ▼
                </span>
              </button>
            )}
            {open && (
              <div className="absolute left-0 top-full z-10 mt-1.5 w-full rounded-xl border border-default bg-white p-1.5 shadow-lg">
                {(drawers?.length ?? 0) > 5 && (
                  <input autoFocus aria-label="프로젝트 찾기" value={q} onChange={(e) => setQ(e.target.value)} placeholder="프로젝트 찾기" className="mb-1 h-10 w-full rounded-lg bg-surface ring-1 ring-inset ring-control px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-focus" />
                )}
                <ul role="listbox" aria-label="저장할 곳" className="max-h-60 overflow-y-auto">
                  {shown.map((d) => (
                    <li key={d.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={!making && d.id === to}
                        onClick={() => {
                          setTo(d.id);
                          setMaking(false);
                          setOpen(false);
                          setError("");
                        }}
                        className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm ${!making && d.id === to ? "bg-selected font-semibold text-selected" : "text-primary hover:bg-hover"}`}
                      >
                        <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} />
                        <span className="min-w-0 flex-1 truncate">{nameOf(d)}</span>
                        {d.sample && <span className="shrink-0 text-xs font-normal text-tertiary">예시</span>}
                        {isDone(d) && <span className="shrink-0 text-xs font-normal text-tertiary">완료</span>}
                        {!making && d.id === to && (
                          <span aria-hidden className="shrink-0">
                            <Icon name="check" />
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                  {!shown.length && <li className="px-3 py-2 text-sm text-tertiary">찾는 프로젝트가 없어요</li>}
                </ul>
                <div className="mx-2 my-1 h-px bg-muted" />
                <button
                  type="button"
                  onClick={() => {
                    if (q) setNewName(q);
                    setTyping(true);
                    if (making) document.getElementById("add-new-name")?.focus();
                    setMaking(true);
                    setOpen(false);
                  }}
                  className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm font-semibold ${making ? "bg-selected text-selected" : "text-link hover:bg-hover"}`}
                >
                  ＋ 새 프로젝트
                  {making && (
                    <span aria-hidden className="ml-auto">
                      <Icon name="check" />
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        <div role="group" aria-labelledby="add-what">
          <p id="add-what" className="mb-2 mt-5 text-sm font-medium">
            담을 것
          </p>
          <AddWays hint linkOpen={linkOpen} onLink={openLink} onUrl={putUrl} onImage={(f) => put([f instanceof File ? f : new File([f], "캡처.png", { type: f.type })])} onDocs={put} />
            {files.length > 0 && (
              <ul aria-label="담을 파일" className="mt-3 flex max-h-56 flex-col gap-1 overflow-y-auto">
                {files.map((f) => (
                  <li key={f.id} className="flex items-center gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-xl text-tertiary">
                      {/* eslint-disable-next-line @next/next/no-img-element -- 고른 파일 미리보기 */}
                      {f.url ? <img src={f.url} alt="" className="h-full w-full object-cover" /> : <DocMark name={f.file.name} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-primary">{f.file.name || "찍은 사진"}</span>
                      <span className="block truncate text-xs text-tertiary">{kb(f.file.size)}{f.from && ` · 원본 링크 ${siteNameOf(f.from)}`}</span>
                    </span>
                    {f.stage === "doc" ? (
                      <span className="shrink-0 px-2 text-xs text-tertiary">문서</span>
                    ) : (
                      <select
                        aria-label={`${f.file.name || "찍은 사진"} 자료 구분`}
                        value={f.stage}
                        onChange={(e) => setFiles((now) => now.map((x) => (x.id === f.id ? { ...x, stage: e.target.value as PickStage } : x)))}
                        className="h-9 shrink-0 cursor-pointer rounded-lg bg-surface ring-1 ring-inset ring-control px-2 text-caption font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-11"
                      >
                        {PICK_STAGES.map(([s]) => (
                          <option key={s} value={s}>
                            {STAGE_NAME[s]}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      aria-label={`${f.file.name || "찍은 사진"} 빼기`}
                      onClick={() => setFiles((now) => now.filter((x) => x.id !== f.id))}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-tertiary hover:bg-hover hover:text-secondary"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {linkOpen && (
            <div className="mt-3 flex gap-2">
              <input
                id="add-link"
                aria-label="링크 주소"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setError("");
                }}
                placeholder="https://"
                inputMode="url"
                aria-invalid={badUrl || undefined}
                className={`${INPUT} min-w-0 flex-1`}
              />
              <button
                type="button"
                className={`${BTN_SUB} !h-12 sm:!h-11`}
                onClick={() => void readClip()}
              >
                붙여넣기
              </button>
            </div>
            )}
            {badUrl && <p className="mt-2 text-xs text-secondary">주소를 확인해 주세요. 예: https://…</p>}
            {linkOpen && site && (
              <p className="mt-2 flex items-center gap-2 text-xs text-secondary">
                <span className="min-w-0 truncate">{siteNameOf(site.url)}</span>
                <span className="shrink-0 text-tertiary">레퍼런스로 담아요</span>
              </p>
            )}
        </div>

        <label htmlFor="add-memo" className="mt-5 text-sm font-medium">
          메모 <span className="font-normal text-tertiary">(선택)</span>
        </label>
        <input
          id="add-memo"
          value={memo}
          maxLength={MEMO_MAX}
          onChange={(e) => setMemo(e.target.value)}
          placeholder="왜 담았는지 한 줄"
          className={`${INPUT} mt-2 shrink-0`}
        />

        {error && (
          <p role="alert" className="mt-3 text-sm text-error">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center gap-2 max-sm:flex-col-reverse max-sm:items-stretch">
          <button type="button" onClick={() => to && setBring(true)} disabled={!to || making} title={!to || making ? "먼저 담을 프로젝트를 골라 주세요" : undefined} className={`${BTN_TEXT} -ml-4 mr-auto underline-offset-4 enabled:hover:!bg-transparent enabled:hover:text-primary enabled:hover:underline max-sm:mx-auto`}>
            다른 프로젝트에서 가져오기
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className={BTN_TEXT}>
              취소
            </button>
            <button type="button" onClick={() => void save()} disabled={!ready || busy} title={!ready ? "저장할 곳과 담을 것을 넣으면 담을 수 있어요" : undefined} aria-label={busy ? undefined : "자료 담기"} aria-busy={busy} className={`${BTN_MAIN} max-sm:flex-1`}>
              {busy ? "담는 중…" : "담기"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
