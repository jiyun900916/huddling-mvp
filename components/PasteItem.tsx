"use client";

// [링크 · 캡처 붙여 넣기] 버튼 (D26 · D128): 복사해 둔 것을 읽어 와요.
// 브라우저가 막으면 직접 붙여 넣을 칸을 보여 줘요. 처음 화면 · 새 프로젝트 창 · 프로젝트의 추가하기가 같이 써요

import { useState, type ReactNode } from "react";
import { isImageFile } from "@/lib/image";
import { toPickableUrl } from "@/lib/url";

export interface PasteActions {
  onUrl: (url: string) => void;
  onImage: (file: Blob) => void;
}

export default function PasteItem({ onUrl, onImage, className, helpClass = "", label, children }: PasteActions & { className: string; helpClass?: string; label?: string; children: ReactNode }) {
  const [hint, setHint] = useState("");
  const [byHand, setByHand] = useState(false);
  const done = (go: () => void) => {
    setHint("");
    setByHand(false);
    go();
  };

  async function read() {
    setHint("");
    try {
      // 캡처가 복사돼 있으면 이미지부터 (브라우저가 허락할 때만 돼요)
      if (navigator.clipboard.read) {
        for (const item of await navigator.clipboard.read()) {
          const type = item.types.find((t) => t.startsWith("image/") && !t.includes("svg"));
          if (type) {
            const image = await item.getType(type);
            return done(() => onImage(image));
          }
        }
      }
      const url = toPickableUrl(await navigator.clipboard.readText());
      if (url) done(() => onUrl(url));
      else setHint("복사한 내용이 링크나 캡처가 아니에요. 복사한 뒤 다시 눌러 주세요.");
    } catch {
      setHint("아래 칸에 바로 붙여 넣어 주세요 (Ctrl+V · ⌘V · 폰은 길게 눌러 붙여넣기)");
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
            <p role="status" className="text-xs text-neutral-600">
              {hint}
            </p>
          )}
          {byHand && (
            <input
              autoFocus
              aria-label="여기에 붙여 넣기"
              placeholder="여기에 붙여 넣기"
              onPaste={(e) => {
                e.stopPropagation(); // 홈의 어디서나 붙여 넣기와 두 번 받지 않게
                const file = Array.from(e.clipboardData.files).find(isImageFile);
                if (!file) return;
                e.preventDefault();
                done(() => onImage(file));
              }}
              onChange={(e) => {
                const url = toPickableUrl(e.target.value);
                if (url) done(() => onUrl(url));
              }}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-base text-neutral-900 outline-none focus:border-neutral-900"
            />
          )}
        </div>
      )}
    </>
  );
}
