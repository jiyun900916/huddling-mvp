"use client";
// 🗂 고른 것을 다른 보드로 (2026-12-27 사용자): 있는 보드로 옮기기 · 새 보드를 만들며 옮기기 · 복사. 단축키가 없는 폰에서도 같은 일을 해요
import { useState } from "react";
import { nextName, type BoardTab } from "@/lib/boards";
import Icon from "./Icon";
import Pop, { POP_ITEM } from "./Pop";

export default function SendMenu({ tabs, full, taken, count, onSend, onTake }: { tabs: BoardTab[]; full: boolean; taken: string[]; count: number; onSend: (key: string | null, stay: boolean, name: string) => void; onTake: (cut: boolean) => unknown }) {
  const [by, setBy] = useState<HTMLElement | null>(null);
  const [stay, setStay] = useState(false);
  const go = (f: () => void) => {
    setBy(null);
    f();
  };
  const fresh = nextName(taken);
  return (
    <>
      <button type="button" aria-haspopup="menu" aria-expanded={!!by} onClick={(e) => setBy(by ? null : e.currentTarget)} title="고른 것을 다른 보드로 옮겨요" className={`tap flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-default px-2.5 text-xs font-medium text-secondary hover:bg-hover pointer-coarse:h-9 ${by ? "bg-muted" : ""}`}>
        <Icon name="board" /> 보드로 보내기
      </button>
      {by && (
        <Pop by={by} label="보드로 보내기" onClose={() => setBy(null)}>
          <button type="button" role="menuitemcheckbox" aria-checked={stay} onClick={() => setStay(!stay)} className={POP_ITEM}>
            <span aria-hidden className={`grid h-5 w-5 shrink-0 place-items-center rounded-badge border text-xs ${stay ? "border-selected bg-selected text-selected" : "border-mark"}`}>{stay && <Icon name="check" />}</span>
            여기에도 남기기
          </button>
          <div className="my-1 border-t border-subtle" />
          {tabs.map((t) => (
            <button key={t.key} type="button" role="menuitem" onClick={() => go(() => onSend(t.key, stay, ""))} className={POP_ITEM}>
              <Icon name="board" /> <span className="truncate">{t.name}</span>
            </button>
          ))}
          <button type="button" role="menuitem" disabled={full} onClick={() => go(() => onSend(null, stay, fresh))} className={POP_ITEM}>
            <Icon name="plus" /> 새 보드 만들어 {stay ? "복사" : "옮기기"}
          </button>
          {full && <p className="px-2.5 pb-1 text-xs text-secondary">보드는 5개까지예요</p>}
          <div className="my-1 border-t border-subtle" />
          <button type="button" role="menuitem" onClick={() => go(() => onTake(false))} className={POP_ITEM}>
            {count}개 복사 <kbd className="ml-auto font-sans text-xs text-tertiary pointer-coarse:hidden">Ctrl+C</kbd>
          </button>
          <button type="button" role="menuitem" onClick={() => go(() => onTake(true))} className={POP_ITEM}>
            {count}개 잘라내기 <kbd className="ml-auto font-sans text-xs text-tertiary pointer-coarse:hidden">Ctrl+X</kbd>
          </button>
        </Pop>
      )}
    </>
  );
}
