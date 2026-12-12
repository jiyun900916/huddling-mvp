"use client";

// 🗺️ 보드 (slices S25a · decisions D28 · D38)
// - 넓이 1200칸 판을 화면 폭에 맞춰 줄여 보여 줘요 (폰에서도 같은 모양, 작게)
// - 아직 안 옮긴 픽은 맨 위(또는 놓인 것 아래)에 자동 줄 · 드로어에서 빠진 픽은 사라져요
// - 끌기 = 옮기기 · 그냥 떼면 열기 (D26) · 모서리 = 크기(비율 유지) · 위 동그라미 = 돌리기
// - [⋯] / 우클릭 = 앞으로·뒤로 메뉴 · 화살표로 10칸씩 · 자동 저장 · ↶↷ (Ctrl+Z / Ctrl+Shift+Z)

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { pickLabel, useObjectUrl } from "./PickTile";
import { useRatios } from "./useRatios";
import { getBoard, markOpened, saveBoard } from "@/lib/store";
import { BOARD_W, type BoardItem, type Pick } from "@/lib/types";

const PAD = 40; // 판 가장자리 여백 (칸)
const GAP = 24; // 자동 줄 간격 (칸)
const AUTO_W = 200; // 자동으로 놓일 때 폭 (칸)
const MIN_W = 60; // 가장 작은 폭 (칸)
const MIN_H = 800; // 판 최소 높이 (칸)
const HISTORY_MAX = 50;
const SAVE_DELAY = 400;

type MenuAct = "open" | "front" | "forward" | "backward" | "back" | "reset";
const MENU: [string, MenuAct][] = [
  ["열기", "open"],
  ["맨 앞으로", "front"],
  ["앞으로", "forward"],
  ["뒤로", "backward"],
  ["맨 뒤로", "back"],
  ["크기·돌리기 처음대로", "reset"],
];

type Drag =
  | { kind: "move"; id: string; px: number; py: number; x: number; y: number; moved: boolean }
  | { kind: "size"; id: string; px: number; py: number; w: number; h: number; rotate: number }
  | { kind: "turn"; id: string; cx: number; cy: number };

/** 놓인 칸 + 아직 안 놓인 픽을 줄지어 붙인 목록 */
function arrange(saved: BoardItem[], picks: Pick[], ratioOf: (p: Pick) => number): BoardItem[] {
  const ids = new Set(picks.map((p) => p.id));
  const kept = saved.filter((it) => ids.has(it.pickId));
  const placed = new Set(kept.map((it) => it.pickId));
  const rest = picks.filter((p) => !placed.has(p.id));
  if (rest.length === 0) return kept;
  let y = kept.length ? Math.max(...kept.map((it) => it.y + it.h)) + GAP * 2 : PAD;
  let x = PAD;
  let rowH = 0;
  const out = [...kept];
  for (const p of rest) {
    const w = AUTO_W;
    const h = Math.round(Math.min(Math.max(w / ratioOf(p), 110), 320));
    if (x + w > BOARD_W - PAD) {
      x = PAD;
      y += rowH + GAP;
      rowH = 0;
    }
    out.push({ id: p.id, type: "pick", pickId: p.id, x, y, w, h, rotate: 0, z: 0 });
    x += w + GAP;
    rowH = Math.max(rowH, h);
  }
  return out;
}

export default function Board({
  drawerId,
  picks,
  onView,
}: {
  drawerId: string;
  picks: Pick[];
  onView: (p: Pick) => void;
}) {
  const [saved, setSaved] = useState<BoardItem[] | null>(null); // null = 불러오는 중
  const [past, setPast] = useState<BoardItem[][]>([]);
  const [future, setFuture] = useState<BoardItem[][]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  const [width, setWidth] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const before = useRef<BoardItem[] | null>(null); // 끌기 시작 전 모습 (실행 취소용)
  const justDragged = useRef(false); // 방금 끌었거나 손으로 열었으면 뒤따르는 클릭은 무시
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<BoardItem[] | null>(null);
  const ratioOf = useRatios(picks);

  useEffect(() => {
    let alive = true;
    getBoard(drawerId)
      .then((b) => alive && setSaved(b.items))
      .catch(() => alive && setSaved([]));
    return () => {
      alive = false;
    };
  }, [drawerId]);

  // 화면을 떠날 때 못 한 저장을 마저 해요
  useEffect(
    () => () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (pending.current) void saveBoard(drawerId, pending.current);
    },
    [drawerId],
  );

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, [saved === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = useMemo(() => (saved ? arrange(saved, picks, ratioOf) : []), [saved, picks, ratioOf]);
  const pickOf = useMemo(() => new Map(picks.map((p) => [p.id, p])), [picks]);
  const scale = width > 0 ? width / BOARD_W : 0;
  const boardH = Math.max(MIN_H, ...items.map((it) => it.y + it.h + PAD * 4));

  const scheduleSave = useCallback(
    (next: BoardItem[]) => {
      pending.current = next;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        pending.current = null;
        void saveBoard(drawerId, next);
      }, SAVE_DELAY);
    },
    [drawerId],
  );

  /** 바뀐 모습을 확정: 실행 취소 기록에 이전 모습을 넣고 저장해요 */
  const commit = useCallback(
    (next: BoardItem[], prev: BoardItem[] = items) => {
      setPast((p) => [...p, prev].slice(-HISTORY_MAX));
      setFuture([]);
      setSaved(next);
      scheduleSave(next);
    },
    [items, scheduleSave],
  );

  const undo = useCallback(() => {
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [items, ...f]);
    setSaved(prev);
    scheduleSave(prev);
  }, [past, items, scheduleSave]);

  const redo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p, items]);
    setSaved(next);
    scheduleSave(next);
  }, [future, items, scheduleSave]);

  // Ctrl+Z · Ctrl+Shift+Z · Ctrl+Y (글 칸·창이 열려 있으면 안 해요)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, [contenteditable=true], [role=dialog]")) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((k === "z" && e.shiftKey) || k === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  // 메뉴 바깥을 누르거나 Esc면 닫아요
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (e.target instanceof Element && e.target.closest("[data-board-menu]")) return;
      setMenu(null);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [menu]);

  const update = (id: string, patch: Partial<BoardItem>) => items.map((it) => (it.id === id ? { ...it, ...patch } : it));
  const topZ = () => Math.max(0, ...items.map((it) => it.z)) + 1;

  const open = (p: Pick) => {
    void markOpened(p.id);
    if (p.kind === "image") onView(p);
    else window.open(p.url, "_blank", "noopener,noreferrer");
  };

  // ---------- 끌기 ----------
  const start = (e: React.PointerEvent, d: Drag) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = d;
    before.current = items;
    setActive(d.id);
    setMenu(null);
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !scale) return;
    if (d.kind === "move") {
      const dx = (e.clientX - d.px) / scale;
      const dy = (e.clientY - d.py) / scale;
      if (!d.moved) {
        if (Math.hypot(e.clientX - d.px, e.clientY - d.py) < 5) return;
        d.moved = true;
      }
      const it = items.find((s) => s.id === d.id);
      if (!it) return;
      setSaved(
        update(d.id, {
          x: Math.round(Math.min(Math.max(d.x + dx, -it.w / 2), BOARD_W - it.w / 2)),
          y: Math.round(Math.max(d.y + dy, 0)),
          z: it.z === topZ() - 1 && it.z > 0 ? it.z : topZ(), // 끌면 맨 앞으로
        }),
      );
    } else if (d.kind === "size") {
      // 돌린 칸이면 손 움직임을 칸 방향으로 바꿔서 재요
      const rad = (-d.rotate * Math.PI) / 180;
      const rx = (e.clientX - d.px) / scale;
      const ry = (e.clientY - d.py) / scale;
      const along = rx * Math.cos(rad) - ry * Math.sin(rad);
      const down = rx * Math.sin(rad) + ry * Math.cos(rad);
      const grow = Math.max(along, down * (d.w / d.h));
      const w = Math.round(Math.min(Math.max(d.w + grow, MIN_W), BOARD_W));
      const h = Math.round((w * d.h) / d.w);
      setSaved(update(d.id, { w, h }));
    } else {
      let deg = (Math.atan2(e.clientY - d.cy, e.clientX - d.cx) * 180) / Math.PI + 90;
      deg = ((deg + 540) % 360) - 180;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      else if (Math.abs(deg) < 4) deg = 0; // 똑바로 근처면 딱 맞춰요
      setSaved(update(d.id, { rotate: Math.round(deg) }));
    }
  };

  const onUp = (e: React.PointerEvent | React.SyntheticEvent) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const prev = before.current ?? items;
    before.current = null;
    if (d.kind === "move" && !d.moved) {
      if (e.type !== "pointerup") return; // 취소·놓침이면 열지 않아요
      // 그냥 뗀 거예요 → 열기 (D26). 뒤따르는 클릭은 한 번 더 열지 않게 막아요
      justDragged.current = true;
      setTimeout(() => (justDragged.current = false), 0);
      const it = items.find((s) => s.id === d.id);
      const p = it && pickOf.get(it.pickId);
      if (p) open(p);
      return;
    }
    justDragged.current = true;
    setTimeout(() => (justDragged.current = false), 0);
    commit(items, prev);
  };

  const nudge = (it: BoardItem, e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 1 : 10;
    const dir: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const m = dir[e.key];
    if (!m) return;
    e.preventDefault();
    commit(update(it.id, { x: it.x + m[0], y: Math.max(0, it.y + m[1]) }));
  };

  const reorder = (id: string, how: "front" | "forward" | "backward" | "back") => {
    const sorted = [...items].sort((a, b) => a.z - b.z);
    const i = sorted.findIndex((it) => it.id === id);
    const [it] = sorted.splice(i, 1);
    const to = how === "front" ? sorted.length : how === "back" ? 0 : how === "forward" ? Math.min(i + 1, sorted.length) : Math.max(i - 1, 0);
    sorted.splice(to, 0, it);
    const zOf = new Map(sorted.map((s, n) => [s.id, n + 1]));
    commit(items.map((s) => ({ ...s, z: zOf.get(s.id) ?? s.z })));
  };

  const runMenu = (act: MenuAct, id: string, p: Pick) => {
    if (act === "open") open(p);
    else if (act === "reset") {
      const auto = arrange([], [p], ratioOf)[0];
      commit(update(id, { w: auto.w, h: auto.h, rotate: 0 }));
    } else reorder(id, act);
  };

  if (saved === null) return <p className="py-16 text-center text-sm text-neutral-400">보드 불러오는 중…</p>;

  const menuItem = menu && items.find((it) => it.id === menu.id);
  const menuPick = menuItem && pickOf.get(menuItem.pickId);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1 text-sm">
        <button
          type="button"
          onClick={undo}
          disabled={past.length === 0}
          aria-label="실행 취소"
          title="실행 취소 (Ctrl+Z)"
          className="h-9 w-9 rounded-full text-lg text-neutral-700 hover:bg-neutral-100 disabled:text-neutral-300 disabled:hover:bg-transparent"
        >
          ↶
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={future.length === 0}
          aria-label="다시 하기"
          title="다시 하기 (Ctrl+Shift+Z)"
          className="h-9 w-9 rounded-full text-lg text-neutral-700 hover:bg-neutral-100 disabled:text-neutral-300 disabled:hover:bg-transparent"
        >
          ↷
        </button>
        <p className="ml-2 min-w-0 truncate text-xs text-neutral-500">
          <span className="sm:hidden">끌어서 옮겨요 · 누르면 열려요</span>
          <span className="hidden sm:inline">끌어서 옮겨요 · 모서리로 크기, 위 동그라미로 돌려요 · 그냥 누르면 열려요 · 자동 저장</span>
        </p>
      </div>

      <div
        ref={boxRef}
        className="relative w-full overflow-hidden rounded-xl bg-neutral-50 ring-1 ring-neutral-200"
        style={{
          height: scale ? boardH * scale : 400,
          backgroundImage: "radial-gradient(circle, #d4d4d4 1px, transparent 1px)",
          backgroundSize: scale ? `${40 * scale}px ${40 * scale}px` : undefined,
        }}
        onPointerDown={() => setActive(null)}
        aria-label="보드"
        role="region"
      >
        {scale > 0 &&
          // 순서를 바꾸지 않아요 (DOM이 움직이면 끌던 손을 놓쳐요). 앞뒤는 zIndex로만
          items.map((it) => {
              const p = pickOf.get(it.pickId);
              if (!p) return null;
              return (
                <BoardPick
                  key={it.id}
                  item={it}
                  pick={p}
                  scale={scale}
                  active={active === it.id}
                  onPointerDown={(e) => start(e, { kind: "move", id: it.id, px: e.clientX, py: e.clientY, x: it.x, y: it.y, moved: false })}
                  onSizeDown={(e) => start(e, { kind: "size", id: it.id, px: e.clientX, py: e.clientY, w: it.w, h: it.h, rotate: it.rotate })}
                  onTurnDown={(e) => {
                    const r = boxRef.current!.getBoundingClientRect();
                    start(e, { kind: "turn", id: it.id, cx: r.left + (it.x + it.w / 2) * scale, cy: r.top + (it.y + it.h / 2) * scale });
                  }}
                  onMove={onMove}
                  onUp={onUp}
                  onOpen={() => {
                    if (justDragged.current) return;
                    open(p);
                  }}
                  onFocus={() => setActive(it.id)}
                  onKeyDown={(e) => nudge(it, e)}
                  onMenu={(x, y) => {
                    setActive(it.id);
                    setMenu({ id: it.id, x, y });
                  }}
                />
              );
            })}
      </div>

      {menu && menuItem && menuPick && (
        <div
          data-board-menu
          role="menu"
          aria-label="보드 메뉴"
          className="fixed z-50 flex w-48 flex-col rounded-xl bg-white py-1 text-sm shadow-lg ring-1 ring-neutral-200"
          style={{ left: Math.min(menu.x, window.innerWidth - 200), top: Math.min(menu.y, window.innerHeight - 260) }}
        >
          {MENU.map(([label, act]) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              onClick={() => {
                runMenu(act, menu.id, menuPick);
                setMenu(null);
              }}
              className="px-4 py-2 text-left hover:bg-neutral-100 focus-visible:bg-neutral-100 focus-visible:outline-none"
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function BoardPick({
  item,
  pick,
  scale,
  active,
  onPointerDown,
  onSizeDown,
  onTurnDown,
  onMove,
  onUp,
  onOpen,
  onFocus,
  onKeyDown,
  onMenu,
}: {
  item: BoardItem;
  pick: Pick;
  scale: number;
  active: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onSizeDown: (e: React.PointerEvent) => void;
  onTurnDown: (e: React.PointerEvent) => void;
  onMove: (e: React.PointerEvent) => void;
  onUp: (e: React.SyntheticEvent) => void;
  onOpen: () => void;
  onFocus: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  onMenu: (x: number, y: number) => void;
}) {
  const src = useObjectUrl(pick.thumb);
  const label = pickLabel(pick);
  const show = active ? "opacity-100" : "opacity-0 [@media(hover:hover)]:group-hover/bp:opacity-100";
  // 안 보일 땐 눌리지도 않게 (폰에서 작은 그림 귀퉁이를 가려서 끌기가 안 됐어요)
  const hit = active ? "" : "pointer-events-none [@media(hover:hover)]:group-hover/bp:pointer-events-auto";
  const inner = src ? (
    // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
    <img src={src} alt="" draggable={false} className="block h-full w-full object-cover" />
  ) : (
    <span className="flex h-full w-full flex-col items-center justify-center gap-1 bg-white p-2 text-center">
      <span className="text-2xl font-semibold text-neutral-300">{pick.siteName.slice(0, 1).toUpperCase()}</span>
      <span className="line-clamp-2 text-[11px] text-neutral-500">{label}</span>
    </span>
  );
  const cls =
    "block h-full w-full overflow-hidden rounded-md bg-neutral-100 shadow-md outline-none focus-visible:ring-2 focus-visible:ring-neutral-900";
  const common = {
    draggable: false,
    onClick: (e: React.MouseEvent) => {
      e.preventDefault();
      onOpen();
    },
    onFocus,
    onKeyDown,
    className: cls,
  };

  return (
    <div
      data-board-item={item.id}
      className="group/bp absolute touch-none select-none"
      style={{
        left: item.x * scale,
        top: item.y * scale,
        width: item.w * scale,
        height: item.h * scale,
        transform: item.rotate ? `rotate(${item.rotate}deg)` : undefined,
        zIndex: item.z,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
      onContextMenu={(e) => {
        e.preventDefault();
        onMenu(e.clientX, e.clientY);
      }}
    >
      {pick.kind === "image" ? (
        <button type="button" aria-label={`캡처 크게 보기: ${label} (화살표로 옮기기)`} {...common}>
          {inner}
        </button>
      ) : (
        <a href={pick.url} target="_blank" rel="noopener noreferrer" aria-label={`${label} — 새 탭으로 열기 (화살표로 옮기기)`} {...common}>
          {inner}
        </a>
      )}
      {active && <span className="pointer-events-none absolute -inset-1 rounded-lg ring-2 ring-sky-500" aria-hidden />}

      {/* [⋯] 메뉴 */}
      <button
        type="button"
        aria-label={`${label} 메뉴`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          onMenu(r.left, r.bottom + 4);
        }}
        className={`absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-sm shadow ring-1 ring-neutral-200 focus-visible:opacity-100 ${show} ${hit}`}
      >
        ⋯
      </button>
      {/* 돌리기 손잡이 */}
      <span
        role="presentation"
        title="돌리기 (Shift: 15°씩)"
        onPointerDown={onTurnDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        className={`absolute -top-7 left-1/2 -ml-2.5 h-5 w-5 cursor-grab rounded-full border-2 border-sky-500 bg-white shadow ${show} ${hit}`}
      />
      {/* 크기 손잡이 */}
      <span
        role="presentation"
        title="크기"
        onPointerDown={onSizeDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        className={`absolute -bottom-2 -right-2 h-5 w-5 cursor-nwse-resize rounded-full border-2 border-sky-500 bg-white shadow ${show} ${hit}`}
      />
    </div>
  );
}
