"use client";

// ↺ "○○했어요 [되돌리기]" 알림 하나 (decisions D30 · D97 · D98) — layout에 한 번 두고, 어디서든 showUndo()로 불러요.
// 화면을 옮겨도 남아 있어요 (프로젝트를 지우면 홈으로 가니까요).

import { useEffect, useState } from "react";

const UNDO_MS = 5000; // D30
type Go = { label: string; run: () => unknown };
type Note = { text: string; undo: () => unknown; label: string; go?: Go; key: number };
let tell: (n: Note) => void = () => {};

/** label: 버튼 이름. [한 장 더 찍기]처럼 되돌리기가 아닌 것도 있어요. 비우면 알리기만 해요 */
export function showUndo(text: string, undo: () => unknown, label = "되돌리기", go?: Go) {
  tell({ text, undo, label, go, key: Date.now() });
}

/** 뺀 것을 원래 자리에 다시 끼워요 (D148) */
export const putAt = <T,>(list: T[], at: number, x: T) => [...list.slice(0, at), x, ...list.slice(at)];

export default function UndoHost() {
  const [note, setNote] = useState<Note | null>(null);
  useEffect(() => {
    tell = setNote;
    return () => {
      tell = () => {};
    };
  }, []);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), UNDO_MS);
    return () => clearTimeout(t);
  }, [note]);
  if (!note) return null;
  return (
    <div
      key={note.key}
      role="status"
      data-toast
      data-lift className="fixed inset-x-0 bottom-5 z-[95] mx-auto flex w-[calc(100%-2rem)] max-w-md items-center gap-3 rounded-2xl bg-neutral-900 px-4 py-3 text-sm text-white shadow-lg"
    >
      <span className="mr-auto min-w-0 whitespace-pre-line break-keep [overflow-wrap:anywhere]">{note.text}</span>
      {note.label && <button
        type="button"
        onClick={() => {
          setNote(null);
          void note.undo();
        }}
        className="shrink-0 rounded-lg bg-white/15 px-3 py-1.5 font-medium hover:bg-white/25"
      >
        {note.label}
      </button>}
      {note.go && (
        // ➜ 결과가 다른 화면에 생길 때 바로 보러 가요 (D181)
        <button
          type="button"
          onClick={() => {
            setNote(null);
            void note.go?.run();
          }}
          className="-ml-1 shrink-0 rounded-lg bg-white px-3 py-1.5 font-semibold text-neutral-900 hover:bg-neutral-200"
        >
          {note.go.label}
        </button>
      )}
    </div>
  );
}
