"use client";

// 🎞️ 리모컨 — 드로어로 바로 가기 (decisions D36)
// - 맨 위 바로가기 칩 줄(navRef)이 화면 밖으로 나가면 오른쪽 아래에 버튼이 나타나요
// - 누르면 드로어 목록(지금 보고 있는 드로어 진하게) + [↑ 맨 위로]
// - PC: 숫자 1~9 → 그 순서의 드로어로 (글 쓰는 중 · 창이 열려 있으면 안 움직여요)
// - 저장 알림([data-toast])이 떠 있는 동안 위로 비켜요

import { useEffect, useRef, useState, type RefObject } from "react";
import { FilmCan } from "./Film";
import type { Drawer } from "@/lib/types";

const go = (id: string) =>
  document.getElementById(`shelf-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

/** 지금 화면 위쪽에 걸쳐 있는 드로어 */
function currentId(drawers: Drawer[]): string | null {
  let cur: string | null = null;
  for (const d of drawers) {
    const el = document.getElementById(`shelf-${d.id}`);
    if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.35) cur = d.id;
  }
  return cur;
}

export default function ShelfRemote({ drawers, navRef }: { drawers: Drawer[]; navRef: RefObject<HTMLElement | null> }) {
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // 칩 줄이 안 보이면 버튼 보이기
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const io = new IntersectionObserver(([e]) => {
      setShow(!e.isIntersecting && e.boundingClientRect.top < 0);
      if (e.isIntersecting) setOpen(false);
    });
    io.observe(nav);
    return () => io.disconnect();
  }, [navRef]);

  // 판 닫기: 바깥 누르기 · Esc
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);

  // PC 숫자 단축키 1~9
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.querySelector('[role="dialog"], [role="menu"]')) return;
      const n = Number(e.key);
      if (!Number.isInteger(n) || n < 1 || n > 9 || !drawers[n - 1]) return;
      e.preventDefault();
      go(drawers[n - 1].id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawers]);

  if (drawers.length < 2) return null;

  return (
    <div
      ref={boxRef}
      className={`fixed bottom-5 right-4 z-30 flex flex-col items-end gap-2 transition-all duration-200 sm:right-6 [body:has([data-toast])_&]:bottom-24 ${
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
      }`}
    >
      {open && (
        <nav
          aria-label="드로어 리모컨"
          className="max-h-[60vh] w-56 overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-xl"
        >
          {drawers.map((d, i) => {
            const on = d.id === cur;
            return (
              <button
                key={d.id}
                type="button"
                aria-current={on ? "true" : undefined}
                onClick={() => {
                  setOpen(false);
                  go(d.id);
                }}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm hover:bg-neutral-100 ${
                  on ? "bg-neutral-100 font-semibold text-neutral-900" : "text-neutral-600"
                }`}
              >
                <FilmCan color={d.color} />
                <span className="min-w-0 flex-1 truncate">{d.name}</span>
                {d.pinnedAt && <span aria-hidden className="text-xs">📌</span>}
                {i < 9 && (
                  <kbd className="hidden rounded border border-neutral-200 px-1.5 text-[10px] font-normal text-neutral-400 [@media(hover:hover)]:inline">
                    {i + 1}
                  </kbd>
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="mt-1 flex w-full items-center gap-2.5 rounded-xl border-t border-neutral-100 px-3 py-2 text-left text-sm text-neutral-500 hover:bg-neutral-100"
          >
            ↑ 맨 위로
          </button>
        </nav>
      )}
      <button
        type="button"
        aria-label="드로어 리모컨"
        aria-expanded={open}
        tabIndex={show ? 0 : -1}
        onClick={() => {
          setCur(currentId(drawers));
          setOpen((v) => !v);
        }}
        className={`flex h-12 w-12 items-center justify-center rounded-full text-xl shadow-lg ring-1 ring-neutral-200 transition-colors ${
          open ? "bg-neutral-900 text-white" : "bg-white hover:bg-neutral-50"
        }`}
      >
        🎞️
      </button>
    </div>
  );
}
