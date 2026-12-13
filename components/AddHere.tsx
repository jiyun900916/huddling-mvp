"use client";

import { useRef, useState } from "react";
import { addFiles } from "./addFiles";
import { usePickInfo } from "./PickMenu";
import type { PickStage } from "@/lib/types";

/** ＋ 문서 추가: 바로 파일 고르기 (D114). 홈 빈 줄 · 프로젝트 화면이 같이 써요 (⋮이 붙은 것은 AddMenu) */
export default function AddHere({ drawerId, stage, what, className = "rounded-full bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700" }: { drawerId: string; stage: PickStage | "doc"; what: string; className?: string }) {
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const openInfo = usePickInfo();
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => ref.current?.click()}
        title={`내 컴퓨터 · 폰에 있는 파일을 ${what}(으)로 담아요`}
        className={`${className} disabled:opacity-50`}
      >
        {busy ? "담는 중…" : `＋ ${what} 추가`}
      </button>
      <input
        ref={ref}
        type="file"
        multiple
        accept={stage === "doc" ? undefined : "image/*"}
        aria-label={`${what} 파일 고르기`}
        className="hidden"
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (!files.length) return;
          setBusy(true);
          const first = await addFiles(files, { drawerId, stage });
          setBusy(false);
          if (first && stage !== "ref") openInfo(first); // 시안 · 최종본은 어떤 작업인지 골라요
        }}
      />
    </>
  );
}
