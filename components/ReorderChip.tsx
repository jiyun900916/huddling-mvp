"use client";

// ↔ 내가 더한 색 칸 — 색이 들어가는 모든 곳(노트 꾸미기 · 보드 색 막대 · 팔레트 관리)이 같이 써요 (사용자 2026-12-22, D304)
// - 누르면 골라요
// - 길게 누르거나 우클릭하면 오른쪽 위에 X 표시가 떠요 (실수로 바로 지워지지 않게)
// - X 표시가 뜬 상태에서 끌면 순서가 바뀌어요. 키보드는 Shift + ← →
// - X나 Delete 키로 지워요
import { useEffect, useRef } from "react";
import Icon from "./Icon";

/** 끄는 자리(x)에 맞춰 새 순서 — 같은 group의 칸들 가운데 x보다 왼쪽에 있는 개수가 새 자리예요 */
export function reorderAt(list: string[], key: string, x: number, group: string): string[] {
  const boxes = [...document.querySelectorAll<HTMLElement>(`[data-reorder="${group}"]`)].filter((el) => el.dataset.key !== key);
  const at = boxes.filter((el) => {
    const r = el.getBoundingClientRect();
    return r.left + r.width / 2 < x;
  }).length;
  const rest = list.filter((v) => v !== key);
  return [...rest.slice(0, at), key, ...rest.slice(at)];
}

/** 한 칸 옆으로 (Shift + ← →) */
export function reorderStep(list: string[], key: string, by: -1 | 1): string[] {
  const i = list.indexOf(key);
  const j = i + by;
  if (i < 0 || j < 0 || j >= list.length) return list;
  const next = [...list];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

/** X 표시가 떠 있을 때 그 무리 바깥을 누르면 표시를 거둬요 */
export function useEditingOff(editing: boolean, group: string, off: () => void) {
  useEffect(() => {
    if (!editing) return;
    const f = (e: PointerEvent) => !(e.target as Element | null)?.closest?.(`[data-reorder="${group}"]`) && off();
    window.addEventListener("pointerdown", f, true);
    return () => window.removeEventListener("pointerdown", f, true);
  }, [editing, group, off]);
}

export default function ReorderChip({
  group,
  id,
  editing,
  lifted,
  onEdit,
  onTap,
  onMove,
  onMoveEnd,
  onStep,
  onRemove,
  label,
  removeLabel,
  pressed,
  tabIndex,
  className,
  style,
  bigX = false,
  children,
}: {
  group: string; // 같은 무리끼리만 순서를 바꿔요
  id: string;
  editing: boolean; // X 표시가 떠 있어요
  lifted: boolean; // 지금 끄는 칸
  onEdit: (v: boolean) => void;
  onTap: () => void;
  onMove: (x: number) => void;
  onMoveEnd: () => void;
  onStep: (by: -1 | 1) => void;
  onRemove?: () => void;
  label: string;
  removeLabel: string;
  pressed?: boolean;
  tabIndex?: number;
  className: string;
  style?: React.CSSProperties;
  bigX?: boolean; // 큰 칸(44px): X 누르는 자리도 44px. 작은 색 막대는 옆 칸을 가리지 않게 작게
  children?: React.ReactNode;
}) {
  const t = useRef<number | null>(null);
  const long = useRef(false);
  const down = useRef<{ x: number; moving: boolean } | null>(null);
  const stop = () => {
    if (t.current) window.clearTimeout(t.current);
    t.current = null;
  };
  const end = () => {
    stop();
    if (down.current?.moving) onMoveEnd();
    down.current = null;
  };
  return (
    <span className="relative inline-flex shrink-0" data-reorder={group} data-key={id}>
      <button
        type="button"
        tabIndex={tabIndex}
        aria-label={label}
        aria-pressed={pressed}
        title={`${label} · 길게 누르거나 우클릭하면 X 표시 · 그 상태에서 끌면 순서 바꾸기`}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          long.current = false;
          stop();
          down.current = { x: e.clientX, moving: false };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // 붙잡기를 못 해도 괜찮아요
          }
          t.current = window.setTimeout(() => {
            long.current = true;
            onEdit(true);
          }, 500);
        }}
        onPointerMove={(e) => {
          const d = down.current;
          if (!d) return;
          if (!d.moving && Math.abs(e.clientX - d.x) < 6) return;
          // X 표시가 뜬 뒤(또는 길게 눌러 막 뜬 참)에만 순서 바꾸기. 그 전에 움직이면 길게 누르기를 그만둬요
          if (!editing && !long.current) return stop();
          d.moving = true;
          long.current = true; // 끈 뒤 클릭으로 고르지 않게
          stop();
          onMove(e.clientX);
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onContextMenu={(e) => {
          e.preventDefault();
          stop();
          onEdit(true);
        }}
        onClick={() => {
          if (long.current) return void (long.current = false);
          onTap();
        }}
        onKeyDown={(e) => {
          if (e.shiftKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
            e.preventDefault();
            e.stopPropagation();
            return onStep(e.key === "ArrowLeft" ? -1 : 1);
          }
          if ((e.key === "Delete" || e.key === "Backspace") && onRemove) {
            e.preventDefault();
            e.stopPropagation();
            onRemove();
          }
        }}
        className={`touch-none select-none [-webkit-touch-callout:none] transition-transform ${editing ? "cursor-grab" : ""} ${lifted ? "z-10 scale-110 cursor-grabbing shadow-md" : ""} ${className}`}
        style={style}
      >
        {children}
      </button>
      {editing && onRemove && (
        <button
          type="button"
          aria-label={removeLabel}
          title="지우기"
          onClick={onRemove}
          className={`absolute z-20 flex items-start justify-end ${bigX ? "-top-1.5 -right-1.5 h-11 w-11 p-1.5" : "-top-2 -right-2 h-6 w-6"}`}
        >
          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white text-[10px] text-neutral-500 shadow-sm ring-1 ring-neutral-300">
            <Icon name="close" />
          </span>
        </button>
      )}
    </span>
  );
}
