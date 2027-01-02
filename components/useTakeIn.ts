"use client";

// 📥 창 위로 끌어다 놓기 · Ctrl+V (2026-12-31): [자료 추가]와 [새 프로젝트 만들기]가 똑같이 받아요
// - 캡처는 어디에 커서가 있어도 받고, 글 칸에 붙인 글은 그 칸에 그대로 둬요
import { useEffect, useRef, useState, type DragEvent } from "react";
import { isImageFile } from "@/lib/image";
import { draggedFrom, findUrl } from "@/lib/url";

export function useTakeIn({ onFiles, onUrl, off }: { onFiles: (files: File[], from?: string /* 웹에서 끌어온 사진 한 장의 주소 (D405) */) => void; onUrl: (url: string, note?: string) => void; off?: boolean }) {
  const [over, setOver] = useState(false);
  const take = useRef<(e: ClipboardEvent) => void>(() => {});
  useEffect(() => {
    take.current = (e) => {
      if (off || e.defaultPrevented) return;
      const images = [...(e.clipboardData?.files ?? [])].filter(isImageFile);
      if (images.length) {
        e.preventDefault();
        return onFiles(images);
      }
      if (e.target instanceof Element && e.target.closest("input, textarea")) return;
      const link = findUrl(e.clipboardData?.getData("text") ?? "");
      if (!link) return;
      e.preventDefault();
      onUrl(link.url, link.note);
    };
  });
  useEffect(() => {
    const on = (e: ClipboardEvent) => take.current(e);
    document.addEventListener("paste", on);
    return () => document.removeEventListener("paste", on);
  }, []);

  const drop = {
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      e.stopPropagation(); // 뒤에 있는 홈이 같이 받지 않게
      setOver(!off);
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
    },
    onDrop: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes("Files")) return;
      e.preventDefault();
      e.stopPropagation();
      setOver(false);
      const files = [...e.dataTransfer.files];
      if (!off && files.length) onFiles(files, files.length === 1 && isImageFile(files[0]) ? draggedFrom(e.dataTransfer) : undefined);
    },
  };
  return { over, drop };
}
