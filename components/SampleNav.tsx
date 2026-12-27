"use client";

// 🧭 예시 내비게이션 줄 (2026-12-24 사용자: "가로에 예시 목록 썸네일을 눌러서 갈 수 있게 · 네비게이션 바처럼 따라다니게")
// - 예시 프로젝트 화면에만 보여요. 화면 맨 위에 붙어서 스크롤해도 따라와요
// - 지금 보는 예시 = 옅은 파랑 바탕 + 남색 글자 (둘러보기 칸의 켜짐과 같은 색)
// - 아직 안 만든 예시는 누르면 만든 뒤 바로 열려요 (몇 초) · 폰은 옆으로 밀어서 봐요

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { listDrawers, onStoreChange } from "@/lib/store";
import type { Drawer } from "@/lib/types";
import { SAMPLES, createSampleDrawer, type SampleKey } from "./sampleDrawer";
import { tellUser } from "./DoneAsk";
import Icon from "./Icon";
import CloseX from "./CloseX";
import { useDialog } from "./useDialog";
import { useHiddenSamples } from "./useHiddenSamples";

/** grid = R → 따라 해보기 · 홈 [예시 둘러보기] 창 안의 예시 목록 (2026-12-24 사용자) · onGo = 고르면 창 닫기
 *  목록(grid)에는 눈 단추 = 홈 목록에 보이기 · 숨기기 (흐름도 개선 3: 숨기기 설정은 이 목록 한 곳에) */
export default function SampleNav({ currentId, grid, onGo }: { currentId?: string; grid?: boolean; onGo?: () => void }) {
  const [hidden, change] = useHiddenSamples();
  const router = useRouter();
  const [drawers, setDrawers] = useState<Drawer[]>([]);
  const [making, setMaking] = useState<SampleKey | null>(null);
  const nowRef = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => void listDrawers().then((ds) => alive && setDrawers(ds)).catch(() => {});
    load();
    const off = onStoreChange(load);
    return () => {
      alive = false;
      off();
    };
  }, []);
  // 지금 보는 예시가 폰에서도 보이게 (옆으로 밀린 줄 안)
  useEffect(() => {
    nowRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [currentId, drawers.length]);
  // ↔ 넘칠 때만 옆으로 넘기기 (2026-12-25 사용자: "밀어서 옆으로 넘길 수 있게 · 목록이 넘칠 때")
  // 폰 = 손가락으로 밀기 · PC = 마우스로 끌기 · 휠 · 양 끝 ‹ › · 넘치는 쪽 끝은 흐리게
  const rowRef = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ l: false, r: false });
  const dragged = useRef(false);
  useEffect(() => {
    const el = rowRef.current;
    if (grid || !el) return;
    const look = () => setEdge({ l: el.scrollLeft > 2, r: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
    const ro = new ResizeObserver(look);
    ro.observe(el);
    el.addEventListener("scroll", look, { passive: true });
    // 세로 휠도 옆으로 (넘칠 때만, 끝에 닿으면 화면 스크롤로 넘겨요)
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
      const max = el.scrollWidth - el.clientWidth;
      if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", look);
      el.removeEventListener("wheel", wheel);
    };
  }, [grid]);
  const slide = (dir: 1 | -1) => {
    const el = rowRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const grab = (e: React.PointerEvent<HTMLUListElement>) => {
    const el = rowRef.current;
    if (e.pointerType !== "mouse" || e.button !== 0 || !el || el.scrollWidth <= el.clientWidth) return;
    const x0 = e.clientX;
    const s0 = el.scrollLeft;
    dragged.current = false;
    const move = (m: PointerEvent) => {
      const dx = m.clientX - x0;
      if (Math.abs(dx) > 5) dragged.current = true;
      if (dragged.current) el.scrollLeft = s0 - dx;
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const fade = edge.l || edge.r ? `linear-gradient(to right, ${edge.l ? "transparent, #000 48px" : "#000"}, ${edge.r ? "#000 calc(100% - 48px), transparent" : "#000"})` : undefined;
  const arrow = "absolute top-1/2 z-10 grid h-11 w-9 -translate-y-1/2 place-items-center rounded-lg bg-white/85 text-xl leading-none text-secondary backdrop-blur-sm hover:text-link pointer-coarse:hidden"; // 테두리 없이 · 반투명 흰 바탕 살짝 (사용자 2026-12-25)
  const made = (name: string) => drawers.find((d) => d.sample && d.name === name);
  const go = async (key: SampleKey, name: string) => {
    const d = made(name);
    if (d) {
      onGo?.();
      return router.push(`/drawer/${d.id}`);
    }
    if (making) return;
    setMaking(key);
    try {
      const id = await createSampleDrawer(key);
      onGo?.();
      router.push(`/drawer/${id}`);
    } catch {
      void tellUser("예시를 열지 못했어요. 잠시 뒤 다시 눌러 주세요.");
    } finally {
      setMaking(null);
    }
  };
  return (
    <nav aria-label={grid ? "예시로 둘러보기" : "다른 예시"} className={grid ? "" : "sticky top-0 z-30 -my-2 bg-page/95 py-2 backdrop-blur"}>
      {!grid && edge.l && (
        <button type="button" aria-label="앞 예시 보기" onClick={() => slide(-1)} className={`${arrow} left-0`}>
          ‹
        </button>
      )}
      {!grid && edge.r && (
        <button type="button" aria-label="다음 예시 보기" onClick={() => slide(1)} className={`${arrow} right-0`}>
          ›
        </button>
      )}
      <ul
        ref={grid ? undefined : rowRef}
        onPointerDown={grid ? undefined : grab}
        onClickCapture={(e) => {
          if (!dragged.current) return;
          dragged.current = false; // 끌어서 넘긴 건 누른 걸로 치지 않아요
          e.preventDefault();
          e.stopPropagation();
        }}
        onDragStart={(e) => e.preventDefault()}
        style={fade ? { maskImage: fade, WebkitMaskImage: fade } : undefined}
        className={grid ? "grid grid-cols-2 gap-1" : "flex select-none gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"}
      >
        {SAMPLES.map((s) => {
          const d = made(s.spec.name);
          const now = !!currentId && d?.id === currentId; // 도움말 안(지금 보는 예시 없음)에선 다 꺼진 모양
          const cover = s.spec.items.find((it) => it.cover) ?? s.spec.items[0];
          return (
            <li key={s.key} className={grid ? "flex min-w-0 items-center" : "shrink-0"}>
              <button
                ref={now ? (el) => { nowRef.current = el; } : undefined}
                type="button"
                aria-current={now ? "page" : undefined}
                disabled={making !== null} aria-busy={making !== null}
                onClick={() => void go(s.key, s.spec.name)}
                className={`flex h-11 items-center gap-2 rounded-full py-1 pl-1 pr-3 text-caption ${grid ? "min-w-0 flex-1 text-left" : ""} transition-colors ${now ? "bg-selected font-semibold text-link" : "text-secondary hover:bg-hover hover:text-primary"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/samples/${s.key}/${s.spec.card ?? cover.f}`} alt="" loading="lazy" decoding="async" className="h-8 w-8 rounded-full bg-muted object-cover" />
                <span className={grid ? "truncate" : "whitespace-nowrap"}>{making === s.key ? "여는 중…" : s.spec.label}</span>
              </button>
              {grid && d && (() => {
                const shown = !hidden.ids.includes(d.id);
                return (
                  <button
                    type="button"
                    aria-pressed={shown}
                    aria-label={`${s.spec.label} 홈 목록에 보이기`}
                    title={shown ? "홈 목록에 보이는 중 · 누르면 숨기기" : "홈 목록에 보이기"}
                    onClick={() => void change({ ...hidden, band: false, ids: shown ? [...hidden.ids, d.id] : hidden.ids.filter((x) => x !== d.id) })}
                    className={`grid h-11 w-9 shrink-0 place-items-center rounded-full text-sm hover:bg-hover hover:text-link ${shown ? "text-link" : "text-tertiary"}`}
                  >
                    <Icon name={shown ? "eye" : "eyeOff"} />
                  </button>
                );
              })()}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** 🏠 홈의 예시 입구 한 줄 (2026-12-24 흐름도 개선 3 · 사용자 "추천대로"): 둘러보기 칸 · 접힌 줄 · 아래 예시 카드 · [예시 표시 설정]을 이 한 줄로 */
export function SampleLine({ drawers }: { drawers: Drawer[] }) {
  const [open, setOpen] = useState(false);
  const [hidden] = useHiddenSamples();
  const on = drawers.filter((d) => d.sample && !hidden.ids.includes(d.id)).length;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex min-h-11 w-full max-w-2xl items-center gap-2 self-center rounded-lg px-3 text-left text-sm text-secondary hover:bg-hover hover:text-link"
      >
        <Icon name="gift" />
        <span className="font-medium text-primary">예시 둘러보기</span>
        <span className="text-caption text-tertiary">{SAMPLES.length}개{on > 0 && ` · 홈에 ${on}개`}</span>
        <span aria-hidden className="ml-auto text-base leading-none">›</span>
      </button>
      {open && <SampleDialog onClose={() => setOpen(false)} />}
    </>
  );
}

export function SampleDialog({ currentId, onClose }: { currentId?: string; onClose: () => void }) {
  const box = useDialog<HTMLDivElement>();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="sample-dialog-title" className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-sheet bg-white p-5 shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-2">
          <h2 id="sample-dialog-title" className="text-title">예시 둘러보기</h2>
          <CloseX onClose={onClose} className="-mr-2 -mt-1" />
        </div>
        <p className="mb-3 mt-1 text-xs text-tertiary">누르면 그 예시가 열려요 · 눈 = 홈 목록에 보이기</p>
        <SampleNav grid currentId={currentId} onGo={onClose} />
      </div>
    </div>
  );
}
