"use client";
// 📤 고른 자료 다운로드 · 공유 (2026-12-27 사용자): 여러 개면 원본 그대로인지 ZIP 하나인지 먼저 물어요
// - 파일은 이 기기 안에서만 묶어요 (서버로 안 올라가요). 링크 자료는 주소를 '링크.txt' 한 장에 모아요
// - 공유는 기기의 공유 창으로: 거기서 카톡 · 메일을 골라요. 누르는 순간 바로 열려야 해서 파일을 미리 준비해 둬요
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { liveBlob } from "@/lib/store";
import { packZip, readable, saveFile } from "@/lib/save";
import { nameOf, shareBlob } from "@/lib/share";
import type { Pick } from "@/lib/types";
import CloseX from "./CloseX";
import Icon from "./Icon";
import { useDialog } from "./useDialog";
import { showUndo } from "./Undo";
import { BTN_MAIN, BTN_SUB, BTN_TEXT } from "./ui";

export type Out = "down" | "share";
type Way = "each" | "zip";
const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`);

/** 고른 자료 → 파일들. 이름이 겹치면 (2)를 붙여요. 원본이 없는 자료는 lost로 세요 */
export async function filesOf(picks: Pick[]): Promise<{ files: File[]; lost: number }> {
  const taken = new Set<string>();
  const files: File[] = [];
  let lost = 0;
  for (const p of picks) {
    if (p.kind === "link") continue;
    const raw = shareBlob(p);
    const blob = raw && (await liveBlob(raw).then(async (b) => (await readable(b), b)).catch(() => null)); // 못 읽는 원본은 깨진 채 주지 않고 빼요
    if (!blob) {
      lost++;
      continue;
    }
    const want = nameOf(p, blob);
    const dot = want.lastIndexOf(".");
    const [head, tail] = dot > 0 ? [want.slice(0, dot), want.slice(dot)] : [want, ""];
    let name = want;
    for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${head} (${i})${tail}`;
    taken.add(name.toLowerCase());
    files.push(new File([blob], name, { type: blob.type || p.fileType || "application/octet-stream" }));
  }
  const links = picks.filter((p) => p.kind === "link");
  if (links.length) files.push(new File([`\uFEFF${links.map((p) => `${p.title || p.siteName}\r\n${p.url}${p.memo ? `\r\n${p.memo}` : ""}`).join("\r\n\r\n")}`], "링크.txt", { type: "text/plain" }));
  return { files, lost };
}
async function zipOf(files: File[]): Promise<File> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  for (const f of files) zip.file(f.name, f);
  const d = new Date();
  const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return new File([await packZip(zip)], `리픽 자료 ${ymd}.zip`, { type: "application/zip" });
}
const canShare = (files: File[]) => {
  try {
    return !!files.length && !!navigator.canShare?.({ files });
  } catch {
    return false;
  }
};

export default function SendOut({ picks, out, onClose, onDone }: { picks: Pick[]; out: Out; onClose: () => void; onDone: () => void }) {
  const box = useDialog<HTMLDivElement>();
  const [way, setWay] = useState<Way>("each");
  const [got, setGot] = useState<{ files: File[]; lost: number } | null>(null);
  const [zip, setZip] = useState<File | null>(null);
  const [fail, setFail] = useState("");
  const saving = useRef(false); // 두 번 눌러도 한 번만
  const many = !!got && got.files.length > 1;
  useEffect(() => {
    let alive = true;
    filesOf(picks).then(
      (r) => alive && setGot(r),
      () => alive && setFail("파일을 읽지 못했어요. 새로고침한 뒤 다시 해 주세요."),
    );
    return () => {
      alive = false;
    };
  }, [picks]);
  useEffect(() => {
    if (way !== "zip" || zip || !got) return;
    let alive = true;
    zipOf(got.files).then(
      (z) => alive && setZip(z),
      () => alive && setFail("ZIP으로 묶지 못했어요. 원본 그대로 받아 주세요."),
    );
    return () => {
      alive = false;
    };
  }, [way, zip, got]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const files = useMemo(() => (way === "zip" && many ? (zip ? [zip] : null) : (got?.files ?? null)), [way, many, zip, got]);
  const able = files ? canShare(files) : true;
  const total = got?.files.reduce((n, f) => n + f.size, 0) ?? 0;
  const save = async () => {
    if (!files || saving.current) return;
    saving.current = true;
    setFail("");
    try {
      for (const [i, f] of files.entries()) {
        if (i) await new Promise((r) => setTimeout(r, 300)); // 한꺼번에 받으면 브라우저가 막아요
        await saveFile(f, f.name);
      }
    } catch {
      saving.current = false;
      return setFail("내려받지 못했어요. 새로고침한 뒤 다시 해 주세요.");
    }
    showUndo(files.length > 1 ? `파일 ${files.length}개를 내려받아요 · 브라우저가 물으면 [허용]` : `‘${files[0].name}’ 내려받았어요`, () => {}, "");
    onDone();
  };
  const share = async () => {
    if (!files) return;
    setFail("");
    try {
      await navigator.share({ files });
      onDone();
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setFail(way === "zip" ? "이 기기에서는 ZIP을 바로 못 보내요. 원본 그대로 보내거나 다운로드해 주세요." : "공유 창을 열지 못했어요. 다운로드한 뒤 보내 주세요.");
    }
  };
  const sharing = out === "share" && able;
  const empty = !!got && !got.files.length;
  return createPortal(
    <div className="fixed inset-0 z-[96] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={out === "share" ? "고른 자료 공유" : "고른 자료 다운로드"} className="w-full max-w-sm rounded-t-2xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-lg sm:rounded-2xl sm:pb-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-primary">자료 {picks.length}개 {out === "share" ? "공유" : "다운로드"}</h2>
          <CloseX onClose={onClose} />
        </div>
        {many && (
          <div role="radiogroup" aria-label="보내는 방식" className="mt-4 flex flex-col gap-2">
            {(
              [
                ["each", "원본 그대로", `파일 ${got.files.length}개 · ${size(total)}`],
                ["zip", "ZIP으로 묶기", "파일 하나로"],
              ] as const
            ).map(([k, label, sub]) => (
              <label key={k} className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-3.5 has-focus-visible:ring-2 has-focus-visible:ring-focus ${way === k ? "border-transparent bg-selected" : "border-default hover:bg-hover"}`}>
                <input type="radio" name="send-way" checked={way === k} onChange={() => { setWay(k); setFail(""); }} className="accent-selected outline-none" />
                <span className="flex-1">
                  <span className={`block text-body ${way === k ? "font-semibold text-selected" : "text-primary"}`}>{label}</span>
                  <span className="block text-xs text-secondary">{sub}</span>
                </span>
              </label>
            ))}
          </div>
        )}
        {got && !many && !empty && <p className="mt-3 truncate text-sm text-secondary">{got.files[0].name} · {size(total)}</p>}
        {empty && <p className="mt-3 text-sm text-secondary">원본 파일이 없는 자료예요.</p>}
        {!!got?.lost && !empty && <p className="mt-3 text-sm text-secondary">원본이 없거나 읽지 못한 {got.lost}개는 빠져요.</p>}
        {out === "share" && !able && <p className="mt-3 text-sm text-secondary">이 브라우저는 이 파일을 바로 못 보내요. 다운로드한 뒤 보내 주세요.</p>}
        {fail && <p role="alert" className="mt-3 text-sm text-error">{fail}</p>}
        <div className="mt-5 flex justify-end gap-2">
          {sharing ? <button type="button" disabled={!files || empty} onClick={() => void save()} className={BTN_SUB}>다운로드</button> : <button type="button" onClick={onClose} className={BTN_TEXT}>취소</button>}
          <button type="button" disabled={!files || empty} aria-busy={!files && !fail} onClick={() => void (sharing ? share() : save())} className={BTN_MAIN}>
            <Icon name={sharing ? "share" : "download"} /> {!files && !fail ? "준비 중" : sharing ? "공유하기" : "다운로드"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
