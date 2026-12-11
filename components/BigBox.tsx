"use client";

// 홈 가운데 큰 창 (decisions D26, slices S1)
// 붙여 넣기·[📋]·끌어다 놓기가 모두 이 창 안에서 돼요. 글자 검색(디그)은 S4에서 붙여요.
// 페이지 어디서나 Ctrl/⌘+V는 HomeScreen이 받아요.

import { useRef, useState } from "react";
import { toPickableUrl } from "@/lib/url";

export default function BigBox({ onUrl }: { onUrl: (url: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [hint, setHint] = useState("");

  function tryText(raw: string) {
    const url = toPickableUrl(raw);
    if (url) {
      setText("");
      setHint("");
      onUrl(url);
      return true;
    }
    return false;
  }

  async function readClipboard() {
    try {
      const clip = await navigator.clipboard.readText();
      if (!tryText(clip)) setHint("복사한 내용이 링크가 아니에요. 링크를 복사한 뒤 다시 눌러 주세요.");
    } catch {
      // 브라우저가 막으면 창에 직접 붙여 넣게 안내해요 (D18 · D26)
      setHint("여기에 바로 붙여 넣어 주세요 (Ctrl+V · ⌘V · 폰은 길게 눌러 붙여넣기)");
      inputRef.current?.focus();
    }
  }

  return (
    <div
      data-bigbox
      className="w-full max-w-2xl"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const raw = e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain");
        if (!tryText(raw.split("\n")[0] ?? "")) setHint("링크를 끌어다 놓아 주세요.");
      }}
    >
      <div className="flex items-center gap-2 rounded-2xl border-2 border-neutral-300 bg-white px-4 py-3 focus-within:border-neutral-900">
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setHint("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              if (!tryText(text) && text.trim()) setHint("주소(https://…)를 붙여 넣으면 픽할 수 있어요. 검색은 곧 생겨요.");
            }
          }}
          aria-label="링크·캡처를 붙여 넣거나, 기억나는 말로 찾기"
          placeholder="링크·캡처를 붙여 넣거나, 기억나는 말로 찾기"
          className="min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-neutral-400"
        />
        <button
          type="button"
          onClick={readClipboard}
          className="shrink-0 rounded-xl bg-neutral-900 px-3 py-2 text-sm font-medium text-white hover:bg-neutral-700"
          aria-label="복사한 링크 붙여 넣기"
        >
          📋 붙여 넣기
        </button>
      </div>
      <p className="mt-2 min-h-5 text-sm text-neutral-500" role="status">
        {hint}
      </p>
    </div>
  );
}
