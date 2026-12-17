"use client";

import { useRef, useState, type ReactNode } from "react";
import { addFiles } from "./addFiles";
import { showUndo } from "./Undo";
import { usePickInfo } from "./PickMenu";
import type { PickStage } from "@/lib/types";

/** ＋ 문서 추가: 바로 파일 고르기 (D114). 모양은 AddMenu에서 정해요 */
export default function AddHere({ drawerId, stage, what, className, onAdded, tellDoc, label, onStart, children = `＋ ${what} 추가` }: { drawerId: string; onStart?: () => void; /** 파일을 고르자마자 (메뉴를 닫아요 · D212) */ label?: string; /** 버튼 이름 (보조 설명은 빼고 읽혀요) */ stage: PickStage | "doc"; what: string; className: string; onAdded?: () => void; /** 다른 종류를 보는 중이라 담은 문서가 안 보일 때 알려 줘요 */ tellDoc?: boolean; children?: ReactNode }) {
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const openInfo = usePickInfo();
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => ref.current?.click()}
        aria-label={label}
        title={`내 컴퓨터 · 폰에 있는 파일을 ${what}(으)로 담아요`}
        className={`${className} disabled:opacity-50`}
      >
        {busy ? "담는 중…" : children}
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
          onStart?.();
          setBusy(true);
          let docs = 0;
          const first = await addFiles(files, { drawerId, stage, onPick: () => docs++ });
          setBusy(false);
          onAdded?.();
          if (docs && tellDoc) showUndo("[문서]에 담았어요", () => {}, "");
          if (first && stage !== "ref") openInfo(first); // 시안 · 최종본은 어떤 작업인지 골라요
        }}
      />
    </>
  );
}
