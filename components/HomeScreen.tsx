"use client";

// 홈 화면 (slices S1·S2): 큰 창 + 픽하기 창 + 이미지 픽 목록
// 페이지 어디서나 Ctrl/⌘+V로 링크를 붙여 넣으면 픽하기 창이 떠요 (D26).

import { useCallback, useEffect, useState } from "react";
import BigBox from "./BigBox";
import PickDialog, { type Incoming } from "./PickDialog";
import PickList from "./PickList";
import { listDrawers, listPicks, onStoreChange } from "@/lib/store";
import { fillMissingPreviews } from "@/lib/preview";
import type { Drawer, Pick } from "@/lib/types";
import { isImageFile } from "@/lib/image";
import { toPickableUrl } from "@/lib/url";

function isOtherTextField(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest("[data-bigbox]")) return false;
  return target.isContentEditable || target.tagName === "INPUT" || target.tagName === "TEXTAREA";
}

export default function HomeScreen() {
  const [pending, setPending] = useState<Incoming | null>(null);
  const [picks, setPicks] = useState<Pick[] | null>(null);
  const [drawers, setDrawers] = useState<Drawer[]>([]);
  const [loadError, setLoadError] = useState("");

  // 저장소에서 읽어 오고, 픽·드로어가 바뀔 때마다 다시 읽어요
  useEffect(() => {
    let alive = true;
    const load = () => {
      Promise.all([listPicks(), listDrawers()])
        .then(([p, d]) => {
          if (!alive) return;
          setPicks(p);
          setDrawers(d);
          fillMissingPreviews(p); // 제목·썸네일이 아직 없는 픽은 채워요 (S2)
        })
        .catch(() => {
          if (!alive) return;
          setLoadError("이 브라우저에서는 저장소를 열 수 없어요. (사생활 보호 창이면 일반 창으로 열어 주세요)");
          setPicks([]);
        });
    };
    load();
    const off = onStoreChange(load);
    return () => {
      alive = false;
      off();
    };
  }, []);

  // 페이지 어디서나 붙여 넣기 (픽하기 창이 열려 있거나, 메모 같은 다른 칸에 쓰는 중이면 그대로 둬요)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (pending || isOtherTextField(e.target)) return;
      // 캡처가 있으면 이미지 픽 (S7)
      const file = Array.from(e.clipboardData?.files ?? []).find(isImageFile);
      if (file) {
        e.preventDefault();
        setPending({ kind: "image", file });
        return;
      }
      const url = toPickableUrl(e.clipboardData?.getData("text") ?? "");
      if (!url) return; // 링크가 아니면 큰 창에 글자로 들어가요 (S4 디그)
      e.preventDefault();
      setPending({ kind: "link", url });
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [pending]);

  const closeDialog = useCallback(() => setPending(null), []);
  const onUrl = useCallback((url: string) => setPending({ kind: "link", url }), []);
  const onImage = useCallback((file: Blob) => setPending({ kind: "image", file }), []);

  return (
    <main className="flex flex-1 flex-col items-center gap-6 px-4 py-10 sm:py-16">
      <h1 className="text-2xl font-semibold tracking-tight">리픽</h1>

      <BigBox onUrl={onUrl} onImage={onImage} />

      {loadError && <p className="text-sm text-red-600">{loadError}</p>}

      {picks === null ? null : picks.length === 0 ? (
        <p className="text-sm text-neutral-500">아직 픽이 없어요. 마음에 드는 레퍼런스 링크나 캡처를 붙여 넣어 보세요.</p>
      ) : (
        <PickList picks={picks} drawers={drawers} />
      )}

      {pending && <PickDialog incoming={pending} onClose={closeDialog} onSaved={closeDialog} />}
    </main>
  );
}
