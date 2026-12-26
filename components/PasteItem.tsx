"use client";

// [링크 · 캡처 붙여 넣기] 버튼 (D26 · D128): 복사해 둔 것을 읽어 와요.
// 브라우저가 막거나 복사한 게 링크가 아니면, 링크를 붙여 넣거나 적을 칸을 보여 줘요 (D240).
// 글 속 링크도 찾아요 (공유문의 제목은 메모로) · https:// 없이 적어도 돼요 · 손으로 칠 때는 [담기] · Enter로 저장해요. 처음 화면 · 새 프로젝트 창 · 프로젝트의 추가하기가 같이 써요

import { useState, type ReactNode } from "react";
import { isImageFile } from "@/lib/image";
import { findUrl } from "@/lib/url";

export interface PasteActions {
  onUrl: (url: string, memo?: string) => void;
  onImage: (file: Blob) => void;
}

export default function PasteItem({ onUrl, onImage, className, helpClass = "", label, children }: PasteActions & { className: string; helpClass?: string; label?: string; children: ReactNode }) {
  const [hint, setHint] = useState("");
  const [byHand, setByHand] = useState(false);
  const [typed, setTyped] = useState("");
  const done = (go: () => void) => {
    setHint("");
    setByHand(false);
    setTyped("");
    go();
  };
  /** 링크면 담고 true. 글 속 링크도 · https 없어도 */
  const tryText = (text: string) => {
    const found = findUrl(text, true);
    if (found) done(() => onUrl(found.url, found.note));
    return !!found;
  };

  async function read() {
    setHint("");
    try {
      // 캡처가 복사돼 있으면 이미지부터 (브라우저가 허락할 때만 돼요)
      if (navigator.clipboard.read) {
        for (const item of await navigator.clipboard.read()) {
          const type = item.types.find((t) => t.startsWith("image/"));
          if (type) {
            const image = await item.getType(type);
            return done(() => onImage(image));
          }
        }
      }
      if (tryText(await navigator.clipboard.readText())) return;
      setHint("복사한 것에 링크가 없어요. 아래 칸에 링크를 붙여 넣거나 적어 주세요.");
      setByHand(true);
    } catch {
      setHint(matchMedia("(pointer: coarse)").matches ? "아래 칸을 길게 눌러 링크를 붙여 넣거나 적어 주세요." : "아래 칸에 링크를 붙여 넣거나 (Ctrl+V · ⌘V) 적어 주세요.");
      setByHand(true);
    }
  }

  return (
    <>
      <button type="button" aria-label={label} onClick={() => void read()} className={className}>
        {children}
      </button>
      {(hint || byHand) && (
        <div className={`flex flex-col gap-1.5 ${helpClass}`}>
          {hint && (
            <p role="status" className="text-xs text-secondary">
              {hint}
            </p>
          )}
          {byHand && (
            <form
              data-paste-hand
              className="flex gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!typed.trim()) return;
                if (!tryText(typed)) setHint("링크 주소를 다시 확인해 주세요. 예: naver.com/… · https://…");
              }}
            >
              <input
                autoFocus
                aria-label="링크 붙여 넣기 또는 적기"
                placeholder="링크를 붙여 넣거나 적어 주세요"
                inputMode="url"
                value={typed}
                onPaste={(e) => {
                  e.stopPropagation(); // 홈의 어디서나 붙여 넣기와 두 번 받지 않게
                  const file = Array.from(e.clipboardData.files).find(isImageFile);
                  if (file) {
                    e.preventDefault();
                    return done(() => onImage(file));
                  }
                  // 붙여 넣은 건 바로 담아요. 링크가 없으면 칸에 들어가서 고칠 수 있어요
                  if (tryText(e.clipboardData.getData("text"))) e.preventDefault();
                }}
                onChange={(e) => setTyped(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-control px-3 py-2 text-base text-primary outline-none focus:border-strong"
              />
              <button type="submit" disabled={!typed.trim()} title={!typed.trim() ? "내용을 넣으면 담을 수 있어요" : undefined} className="h-[42px] shrink-0 rounded-lg bg-action px-4 text-sm font-medium text-on-action hover:bg-action-hover">
                담기
              </button>
            </form>
          )}
        </div>
      )}
    </>
  );
}
