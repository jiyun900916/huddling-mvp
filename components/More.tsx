"use client";
// 📖 긴 글을 정한 줄 수까지만 보여 주고, 넘칠 때만 [자세히 ⌄]로 그 자리에서 펼쳐요 (D222)
// - 짧은 글은 지금과 똑같이 보여요 (버튼이 안 생겨요)
// - 카드 전체가 버튼인 곳(누르면 이미 전체가 보이는 곳)에는 쓰지 않아요 — 버튼 안의 버튼이 돼요
// - 누르는 칸은 높이 24px 이상 (국제 웹 접근성 기준 WCAG 2.2 · 누르는 칸 크기)
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "./Icon";

const CLAMP = { 1: "line-clamp-1", 2: "line-clamp-2", 3: "line-clamp-3", 4: "line-clamp-4" } as const;

// box: 안에 목록처럼 여러 상자가 있으면 줄 수만큼의 높이로 잘라요 (line-clamp는 글 한 덩어리에만 맞아요)
export default function More({ lines = 2, box, className = "", children }: { lines?: keyof typeof CLAMP; box?: boolean; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    const check = () => setOver(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, children]);

  return (
    <div className="min-w-0">
      <div ref={ref} className={`${className} ${open ? "" : box ? "overflow-hidden" : CLAMP[lines]}`} style={box && !open ? { maxHeight: `${lines}lh` } : undefined}>
        {children}
      </div>
      {(over || open) && (
        <button
          type="button"
          aria-expanded={open}
          onClick={(e) => {
            e.stopPropagation();
            setOpen(!open);
          }}
          className="relative z-[2] -ml-1 mt-0.5 inline-flex min-h-6 items-center gap-0.5 rounded px-1 text-xs font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:outline-none"
        >
          {open ? "접기" : "자세히"}
          <Icon name="down" className={open ? "rotate-180" : ""} />
        </button>
      )}
    </div>
  );
}
