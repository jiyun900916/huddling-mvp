"use client";
/**
 * 🔗 사진의 원본 링크 (D405 · 05_ideas 13-2): 어디서 본 사진인지 주소를 달아 둬요
 * - 크게 보기의 [원본 링크 달기]로 열려요 (PickMenu의 useEditSource)
 * - 비우고 저장하면 링크가 빠져요
 */
import { useEffect, useState } from "react";
import CloseX from "./CloseX";
import Icon from "./Icon";
import { failNote } from "./failNote";
import { useDialog } from "./useDialog";
import { BTN_MAIN, BTN_SUB, BTN_TEXT, INPUT } from "./ui";
import { updatePickSource } from "@/lib/store";
import { findUrl } from "@/lib/url";
import type { Pick } from "@/lib/types";

const WRONG = "주소를 확인해 주세요. 예: pinterest.com/pin/123";

export default function SourceLink({ pick, onClose }: { pick: Pick; onClose: () => void }) {
  const box = useDialog<HTMLDivElement>();
  const [text, setText] = useState(pick.sourceUrl ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const had = !!pick.sourceUrl;

  // 열리면 바로 주소 칸으로
  useEffect(() => document.getElementById("source-url")?.focus(), []);
  // Esc는 이 창만 닫아요 (뒤의 크게 보기는 그대로)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  async function paste() {
    setError("");
    try {
      const got = findUrl(await navigator.clipboard.readText(), true);
      if (got) setText(got.url);
      else setError("복사한 것에 링크가 없어요.");
    } catch {
      setError("붙여넣기를 쓸 수 없어요. 칸을 길게 누르거나 Ctrl+V 해 주세요.");
    }
    document.getElementById("source-url")?.focus();
  }

  async function save() {
    if (busy) return;
    const url = text.trim() ? findUrl(text, true)?.url : "";
    if (url === undefined) {
      setError(WRONG);
      document.getElementById("source-url")?.focus();
      return;
    }
    setBusy(true);
    try {
      await updatePickSource(pick.id, url);
      onClose();
    } catch {
      setError(failNote("pick-save", "저장하지 못했어요. 다시 눌러 주세요."));
      setBusy(false);
    }
  }

  return (
    <div
      data-over-viewer
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="source-title" className="relative max-h-dvh w-full max-w-sm overflow-y-auto rounded-t-sheet bg-white p-5 shadow-xl sm:rounded-2xl">
        <CloseX onClose={onClose} className="absolute right-3 top-3" />
        <h2 id="source-title" className="font-semibold">
          <Icon name="link" /> 원본 링크
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            id="source-url"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError("");
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
              e.preventDefault();
              void save();
            }}
            aria-label="원본 링크 주소"
            aria-describedby="source-help"
            aria-invalid={error === WRONG || undefined}
            placeholder="https://"
            inputMode="url"
            autoComplete="off"
            className={`${INPUT} min-w-0 flex-1 basis-40`}
          />
          <button type="button" className={`${BTN_SUB} !h-12 sm:!h-11`} onClick={() => void paste()}>
            붙여넣기
          </button>
        </div>
        <p id="source-help" role="alert" className={`mt-2 min-h-5 text-sm ${error ? "text-error" : "text-secondary"}`}>
          {error || (had ? "비우고 저장하면 링크가 빠져요." : "사진을 본 페이지 주소를 넣어요.")}
        </p>
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={BTN_TEXT}>
            취소
          </button>
          <button type="button" disabled={busy} onClick={() => void save()} className={BTN_MAIN}>
            저장
          </button>
        </div>
      </div>
    </div>
  );
}
