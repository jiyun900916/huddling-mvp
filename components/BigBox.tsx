"use client";

// 홈 가운데 큰 창 (decisions D26, slices S1 · S7)
// 링크·캡처 모두 이 창 하나로 들어와요: 붙여 넣기 · [📋] · 끌어다 놓기 · [🖼️](폰은 갤러리에서 고르기)
// 글자를 치면 그 자리에서 🔍 디그 (S4). 페이지 어디서나 Ctrl/⌘+V와 `/`는 HomeScreen이 받아요.

import { useRef, useState } from "react";
import { isImageFile } from "@/lib/image";
import { toPickableUrl } from "@/lib/url";

export default function BigBox({
  query,
  onQuery,
  onDig,
  onUrl,
  onImage,
}: {
  query: string;
  onQuery: (text: string) => void;
  onDig: (text: string) => void; // Enter로 찾기를 마칠 때 (최근 디그에 남겨요)
  onUrl: (url: string) => void;
  onImage: (file: Blob) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [hint, setHint] = useState("");
  const [dragging, setDragging] = useState(false);

  function tryText(raw: string) {
    const url = toPickableUrl(raw);
    if (url) {
      onQuery("");
      setHint("");
      onUrl(url);
      return true;
    }
    return false;
  }

  function takeImage(file: Blob) {
    setHint("");
    onImage(file);
  }

  async function readClipboard() {
    try {
      // 캡처가 복사돼 있으면 이미지부터 (브라우저가 허락할 때만 돼요)
      if (navigator.clipboard.read) {
        for (const item of await navigator.clipboard.read()) {
          const type = item.types.find((t) => t.startsWith("image/") && !t.includes("svg"));
          if (type) return takeImage(await item.getType(type));
        }
      }
      const clip = await navigator.clipboard.readText();
      if (!tryText(clip)) setHint("복사한 내용이 링크나 캡처가 아니에요. 복사한 뒤 다시 눌러 주세요.");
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
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = Array.from(e.dataTransfer.files).find(isImageFile);
        if (file) return takeImage(file);
        const raw = e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain");
        if (!tryText(raw.split("\n")[0] ?? "")) setHint("링크나 캡처 이미지를 끌어다 놓아 주세요.");
      }}
    >
      <div
        className={`flex items-center gap-2 rounded-2xl border-2 bg-white py-3 pl-4 pr-2 sm:px-4 focus-within:border-neutral-900 ${
          dragging ? "border-dashed border-neutral-900 bg-neutral-50" : "border-neutral-300"
        }`}
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setHint("");
            // 주소를 직접 쳐 넣었으면 Enter로 픽하기, 그 밖엔 바로 디그
            onQuery(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              if (!tryText(query) && query.trim()) onDig(query);
            }
            if (e.key === "Escape" && query) {
              e.preventDefault();
              onQuery(""); // Esc = 찾기 지우고 원래 목록
            }
          }}
          aria-label="링크·캡처를 붙여 넣거나, 기억나는 말로 찾기"
          placeholder={dragging ? "여기에 놓으면 픽해요" : "링크·캡처를 붙여 넣거나, 기억나는 말로 찾기"}
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-neutral-400 sm:text-lg"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="shrink-0 rounded-xl border border-neutral-300 px-3 py-2 text-sm hover:border-neutral-700"
          aria-label="캡처 이미지 고르기"
          title="캡처 이미지 고르기"
        >
          🖼️
        </button>
        <button
          type="button"
          onClick={readClipboard}
          className="shrink-0 rounded-xl bg-neutral-100 px-3 py-2 text-sm font-medium text-neutral-900 hover:bg-neutral-200"
          aria-label="복사한 링크·캡처 붙여 넣기"
        >
          📋<span className="hidden sm:inline"> 붙여 넣기</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // 같은 파일을 다시 골라도 되게
            if (isImageFile(file)) takeImage(file);
            else if (file) setHint("이미지 파일만 픽할 수 있어요.");
          }}
        />
      </div>
      <p className="mt-2 min-h-5 text-sm text-neutral-500" role="status">
        {hint}
      </p>
    </div>
  );
}
