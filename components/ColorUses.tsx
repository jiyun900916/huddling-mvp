"use client";

// 🎨 용도별 프로젝트 색 (decisions D134): 기본 제공 팔레트 + 내 팔레트(보드와 같은 것)
// - 색을 누르면 칠하고, 오른쪽 위 [－]로 빼요 · 빈칸 [＋] = 보드와 같은 색 만들기 · 끌어서 옮기기 · 이름을 길게 누르거나 [수정]으로 고치기

import { useEffect, useRef, useState } from "react";
import { askUser } from "./DoneAsk";
import { putAt, showUndo } from "./Undo";
import { COLOR_MAX, ColorMaker, SET_MAX, nameOf, nowPalettes, savePalettes, usePalettes } from "./NoteColors";
import { getUsePalettes, setUsePalettes, type Palette } from "@/lib/store";

const SLOTS = 5; // 한 줄에 보이는 칸 [가정]
const HOLD_MS = 450;
// 처음 용도와 색 [가정]
const USES: Palette[] = [
  { name: "브랜딩", colors: ["#D8E4F8", "#A9C4EE", "#5B86CC", "#314E80"] },
  { name: "포스터", colors: ["#FBE0CF", "#F4BC98", "#E0874F", "#8E3B3B"] },
  { name: "편집 · 책", colors: ["#F1E9DC", "#DCCBB2", "#B39B78", "#6E5C45"] },
  { name: "웹 · 앱", colors: ["#E4DCF6", "#C3B2E8", "#8B72C4", "#503F80"] },
  { name: "패키지", colors: ["#F9DCE8", "#F0B0CB", "#D3709A", "#8A3F62"] },
  { name: "공모전", colors: ["#D6EADB", "#A5D0B0", "#5C9E73", "#34604A"] },
];
const MAKER_BASE: [string, string][] = [
  ["#EFA9A4", "빨강"],
  ["#F4BC98", "주황"],
  ["#F2D98C", "노랑"],
  ["#A5D0B0", "초록"],
  ["#97CDCB", "청록"],
  ["#A9C4EE", "파랑"],
  ["#C3B2E8", "보라"],
  ["#F0B0CB", "분홍"],
];
type Spot = { r: number; i: number };
type Drag = Spot & { x: number; y: number; over: Spot | null };

export default function ColorUses({ value, onPick }: { value: string | null; onPick: (c: string) => void }) {
  const { sets, on } = usePalettes();
  const [uses, setUses] = useState<Palette[]>(USES);
  const [ready, setReady] = useState(false); // 고쳐 둔 것을 불러오기 전에 누르면 덮어쓰니까 그때까지 숨겨요
  const [sel, setSel] = useState<Spot | null>(null);
  const [naming, setNaming] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [maker, setMaker] = useState<{ at: DOMRect; r: number } | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const press = useRef<(Spot & { x: number; y: number; moved: boolean }) | null>(null);
  const dragged = useRef(false); // 끌고 난 뒤의 클릭은 색 고르기가 아니에요
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    void getUsePalettes()
      .then((saved) => saved && setUses(saved))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  useEffect(() => () => void (hold.current && clearTimeout(hold.current)), []);

  // 줄 번호 하나로 다뤄요: 기본 제공이 먼저, 그다음 내 팔레트
  const rows = [...uses.map((u) => ({ name: u.name ?? "", colors: u.colors })), ...sets.map((s, i) => ({ name: s.name ?? (s.colors.length ? nameOf(sets, i) : "새 팔레트"), colors: s.colors }))];
  const isMine = (r: number) => r >= uses.length;
  const saveUses = (next: Palette[]) => {
    setUses(next);
    void setUsePalettes(next).catch(() => {});
  };
  const putColors = (changes: Map<number, string[]>) => {
    if ([...changes.keys()].some((r) => !isMine(r))) saveUses(uses.map((u, r) => (changes.has(r) ? { ...u, colors: changes.get(r)! } : u)));
    if ([...changes.keys()].some(isMine)) savePalettes(sets.map((s, i) => (changes.has(i + uses.length) ? { ...s, colors: changes.get(i + uses.length)! } : s)), on);
  };
  const slotsOf = (r: number) => Math.min(COLOR_MAX, Math.max(SLOTS, rows[r].colors.length));

  const pick = (r: number, i: number) => {
    setSel({ r, i });
    onPick(rows[r].colors[i]);
  };
  const takeOut = ({ r, i }: Spot) => {
    putColors(new Map([[r, rows[r].colors.filter((_, j) => j !== i)]]));
    setSel(null);
  };
  const add = (r: number, c: string) => {
    if (!rows[r]) return;
    const at = rows[r].colors.indexOf(c);
    if (at < 0) putColors(new Map([[r, [...rows[r].colors, c]]]));
    setSel({ r, i: at < 0 ? rows[r].colors.length : at });
    onPick(c);
  };
  /** 옮기기: 같은 줄이면 순서, 다른 줄이면 그 자리로. 꽉 찬 줄이면 서로 바꿔요 */
  const move = (from: Spot, to: Spot) => {
    const c = rows[from.r].colors[from.i];
    if (from.r === to.r) {
      const list = rows[from.r].colors.filter((_, j) => j !== from.i);
      const at = Math.min(to.i, list.length);
      list.splice(at, 0, c);
      putColors(new Map([[from.r, list]]));
      setSel({ r: to.r, i: at });
      return;
    }
    const there = rows[to.r].colors;
    if (there.includes(c)) return; // 이미 있는 색
    const here = [...rows[from.r].colors];
    const next = [...there];
    const at = Math.min(to.i, next.length);
    if (next.length < slotsOf(to.r)) {
      here.splice(from.i, 1);
      next.splice(at, 0, c);
    } else {
      if (here.includes(next[at])) return;
      here[from.i] = next[at];
      next[at] = c;
    }
    putColors(new Map([[from.r, here], [to.r, next]]));
    setSel({ r: to.r, i: at });
  };
  const spotAt = (x: number, y: number): Spot | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-color-slot]");
    if (!el) return null;
    const [r, i] = el.dataset.colorSlot!.split(" ").map(Number);
    return { r, i };
  };

  const startNaming = (r: number) => {
    setText(rows[r].name);
    setNaming(r);
    setSel(null);
  };
  const saveName = () => {
    if (naming === null) return;
    const name = text.trim().slice(0, 20);
    if (name && isMine(naming)) savePalettes(sets.map((s, i) => (i === naming - uses.length ? { ...s, name } : s)), on);
    else if (name) saveUses(uses.map((u, r) => (r === naming ? { ...u, name } : u)));
    setNaming(null);
  };
  const letGo = () => {
    if (hold.current) clearTimeout(hold.current);
    hold.current = null;
  };

  const row = (r: number) => {
    const { name, colors } = rows[r];
    const size = "h-6 w-6 rounded-md";
    return (
      <div key={r} role="group" aria-label={`${name} 색`} className="flex min-h-9 items-center gap-2">
        {naming === r ? (
          <input
            autoFocus
            aria-label="용도 이름"
            value={text}
            maxLength={20}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setText(e.target.value)}
            onBlur={saveName}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                saveName();
              } else if (e.key === "Escape") {
                e.stopPropagation();
                setNaming(null);
              }
            }}
            className="h-8 min-w-0 flex-1 rounded-md border border-neutral-300 px-2 text-base outline-none focus:border-neutral-900 sm:text-sm"
          />
        ) : (
          <span
            title="길게 누르면 이름을 고쳐요"
            onPointerDown={() => {
              letGo();
              hold.current = setTimeout(() => startNaming(r), HOLD_MS);
            }}
            onPointerUp={letGo}
            onPointerLeave={letGo}
            onPointerCancel={letGo}
            onDoubleClick={() => startNaming(r)}
            onContextMenu={(e) => e.preventDefault()}
            className="min-w-0 flex-1 cursor-default select-none truncate py-1.5 text-sm text-neutral-800 [-webkit-touch-callout:none]"
          >
            {name}
          </span>
        )}
        <span className="flex shrink-0 gap-1.5">
          {Array.from({ length: slotsOf(r) }, (_, i) => {
            const c = colors[i];
            const over = drag?.over?.r === r && drag.over.i === i;
            const mine = sel?.r === r && sel.i === i;
            if (!c)
              return (
                <button
                  key={i}
                  type="button"
                  data-color-slot={`${r} ${i}`}
                  aria-label={`${name}에 색 추가`}
                  title="색 추가"
                  aria-haspopup="dialog"
                  onClick={(e) => setMaker({ at: e.currentTarget.getBoundingClientRect(), r })}
                  className={`${size} flex items-center justify-center border border-dashed text-sm leading-none ${over ? "border-neutral-900 bg-neutral-100 text-neutral-900" : "border-neutral-300 text-neutral-400 hover:border-neutral-900 hover:text-neutral-900"}`}
                >
                  ＋
                </button>
              );
            return (
              <span key={i} data-color-slot={`${r} ${i}`} className="relative">
                <button
                  type="button"
                  aria-label={`${name} ${i + 1}번째 색 ${c}`}
                  title={`${c} · 끌어서 옮길 수 있어요`}
                  aria-pressed={mine || (!sel && value === c)}
                  onPointerDown={(e) => {
                    if (e.button) return;
                    dragged.current = false;
                    press.current = { r, i, x: e.clientX, y: e.clientY, moved: false };
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    const p = press.current;
                    if (!p) return;
                    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 6) return;
                    p.moved = true;
                    setDrag({ r: p.r, i: p.i, x: e.clientX, y: e.clientY, over: spotAt(e.clientX, e.clientY) });
                  }}
                  onPointerUp={(e) => {
                    const p = press.current;
                    press.current = null;
                    setDrag(null);
                    if (!p?.moved) return;
                    dragged.current = true;
                    const to = spotAt(e.clientX, e.clientY);
                    if (to && (to.r !== p.r || to.i !== p.i)) move(p, to);
                  }}
                  onPointerCancel={() => {
                    press.current = null;
                    setDrag(null);
                  }}
                  onClick={() => {
                    if (dragged.current) dragged.current = false;
                    else pick(r, i);
                  }}
                  onKeyDown={(e) => {
                    const to = e.key === "ArrowLeft" ? i - 1 : e.key === "ArrowRight" ? i + 1 : -1;
                    if (to < 0 || to >= colors.length) return;
                    e.preventDefault();
                    move({ r, i }, { r, i: to });
                    (e.currentTarget.parentElement?.parentElement?.children[to]?.firstElementChild as HTMLElement | null)?.focus();
                  }}
                  className={`${size} block cursor-grab touch-none active:cursor-grabbing ${drag?.r === r && drag.i === i ? "opacity-30" : ""} ${over || mine || (!sel && value === c) ? "ring-2 ring-neutral-900 ring-offset-1" : "ring-1 ring-inset ring-black/10"}`}
                  style={{ background: c }}
                />
                {mine && !drag && (
                  <button
                    type="button"
                    aria-label={`${c} 빼기`}
                    title="이 색 빼기"
                    onClick={() => takeOut({ r, i })}
                    className="absolute -right-2 -top-2 z-[1] flex h-4 w-4 items-center justify-center rounded-full bg-neutral-900 text-[11px] font-bold leading-none text-white ring-2 ring-white after:absolute after:inset-x-0 after:-top-2 after:bottom-0 hover:bg-red-600"
                  >
                    －
                  </button>
                )}
              </span>
            );
          })}
        </span>
        {naming === r && isMine(r) ? (
          <button
            type="button"
            onPointerDown={(e) => e.preventDefault()} // 이름 칸이 먼저 닫히지 않게
            onClick={() => {
              setNaming(null);
              setSel(null);
              const at = r - uses.length;
              const gone = sets[at];
              savePalettes(sets.filter((_, i) => i !== at), on);
              showUndo(`‘${gone.name}’ 팔레트를 지웠어요`, () => savePalettes(putAt(nowPalettes().sets, at, gone), on));
            }}
            className="w-9 shrink-0 whitespace-nowrap text-right text-xs text-red-600 hover:underline"
          >
            지우기
          </button>
        ) : (
          <button
            type="button"
            aria-label={`${name} 이름 ${naming === r ? "저장" : "수정"}`}
            onPointerDown={(e) => naming === r && e.preventDefault()}
            onClick={() => (naming === r ? saveName() : startNaming(r))}
            className="w-9 shrink-0 whitespace-nowrap text-right text-xs text-neutral-500 hover:text-neutral-900 hover:underline"
          >
            {naming === r ? "저장" : "수정"}
          </button>
        )}
      </div>
    );
  };
  const head = "flex items-center justify-between text-xs text-neutral-500";
  const link = "hover:text-neutral-900 hover:underline disabled:opacity-40 disabled:hover:no-underline";
  const changed = JSON.stringify(uses) !== JSON.stringify(USES);

  return (
    <div className={`flex flex-col gap-0.5 ${ready ? "" : "invisible"}`}>
      <div className={head}>
        <span>기본 제공 팔레트</span>
        <button
          type="button"
          disabled={!changed}
          onClick={async () => {
            if (!(await askUser({ title: "기본 제공 팔레트를 처음으로 돌릴까요?", more: "고친 이름과 색이 사라져요. 내 팔레트는 그대로예요.", no: "취소", yes: "처음으로", danger: true }))) return;
            saveUses(USES);
            setSel(null);
          }}
          className={link}
        >
          처음으로
        </button>
      </div>
      {uses.map((_, r) => row(r))}
      <div className={`${head} mt-3`}>
        <span>내 팔레트</span>
        <button
          type="button"
          disabled={sets.length >= SET_MAX}
          title={sets.length >= SET_MAX ? `내 팔레트는 ${SET_MAX}개까지예요` : undefined}
          onClick={() => {
            savePalettes([...sets, { name: "새 팔레트", colors: value ? [value] : [] }], sets.length ? on : 0);
            setText("새 팔레트");
            setSel(null);
            setNaming(uses.length + sets.length);
          }}
          className={link}
        >
          ＋ 새 팔레트
        </button>
      </div>
      {sets.length ? sets.map((_, i) => row(uses.length + i)) : <p className="py-1.5 text-xs text-neutral-400">자주 쓰는 색을 모아 이름을 붙여요. 보드에서도 같이 써요</p>}
      {drag && <span aria-hidden className="pointer-events-none fixed z-[90] h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-md shadow-lg ring-2 ring-white" style={{ left: drag.x, top: drag.y, background: rows[drag.r].colors[drag.i] }} />}
      {maker && (
        <ColorMaker
          at={maker.at}
          start={value ?? "#A9C4EE"}
          base={MAKER_BASE}
          ink={false}
          label="프로젝트 색 만들기"
          sets={sets}
          on={on}
          onClose={() => setMaker(null)}
          onUse={(c) => {
            add(maker.r, c);
            setMaker(null);
          }}
        />
      )}
    </div>
  );
}
