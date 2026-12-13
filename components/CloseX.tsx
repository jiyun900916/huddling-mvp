"use client";

// ✕ 모든 창의 오른쪽 위 닫기 (decisions D136): [취소]와 같아요 — 아무것도 바꾸지 않고 닫아요

export default function CloseX({ onClose, className = "", keep = false }: { onClose: () => void; className?: string; keep?: boolean }) {
  return (
    <button
      type="button"
      aria-label="닫기"
      title="닫기"
      onMouseDown={keep ? (e) => e.preventDefault() : undefined} // keep: 쓰던 칸이 먼저 저장되며 닫히지 않게
      onPointerDown={keep ? (e) => e.preventDefault() : undefined}
      onClick={onClose}
      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 ${className}`}
    >
      ✕
    </button>
  );
}
