"use client";

// ✂️ 배경 지우기 (D370 · 시안: 기록/배경지우기-시안): 열면 바로 지워 보여 주고, 아쉬운 곳만 직접 고쳐요
// - PC는 사진 옆에 도구, 좁은 화면은 사진이 위에 머물고 도구만 아래에서 바뀌어요
// - 손가락 하나 = 문지르기, 둘 = 확대 · 옮기기. 휠 = 확대. 키보드: 화살표 = 붓 옮기기, 스페이스 = 칠하기, + − = 확대
// - 원본은 그대로예요. [적용]하면 딴 모양과 고친 자국만 보드에 저장돼서 다시 열어 이어 고칠 수 있어요
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";
import Switch from "./Switch";
import { BTN_MAIN_SM, BTN_SUB, BTN_MAIN, BTN_TEXT, BTN_SUB_SM, CAPTION, NOTICE, SEG } from "./ui";
import { openCut, pngSize, type CutDesk } from "./useCut";
import { useDialog } from "./useDialog";
import { NEW_CUT, type CutEdge, type CutPlan, type CutSeen, type CutShade, type PickCut } from "@/lib/cut";

type Mode = "area" | "edge" | "shade";
type Kind = CutEdge["kind"] | CutShade["kind"];
const BACKS = [["", "투명"], ["#f4f1ec", "크림"], ["#ffffff", "흰색"], ["#c9d6e8", "하늘"], ["#24324a", "남색"]] as const; // 미리 보기에만 깔아요
const CHECKER = "conic-gradient(#e3e7ec 25%, #fff 0 50%, #e3e7ec 0 75%, #fff 0)";
const NAMES: Record<Kind, string> = { hard: "또렷", soft: "섬세", add: "그림자", cut: "뺌" };
const ZOOM = 8;
const round = (v: number) => Math.round(v * 10000) / 10000;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const canvasOf = (d: Uint8ClampedArray, w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(d), w, h), 0, 0);
  return c;
};
type View = { z: number; x: number; y: number };

export default function CutDialog({ image, name, size, cut, onApply, onClose }: {
  image: Blob;
  name: string;
  /** 원본 크기 (내보낼 PNG 크기를 미리 알려 줘요) */
  size?: [number, number];
  cut?: PickCut; // 전에 지운 것이 있으면 이어서 고쳐요
  onApply: (cut: PickCut) => void;
  onClose: () => void;
}) {
  const [desk, setDesk] = useState<CutDesk | null>(null);
  const [seen, setSeen] = useState<CutSeen | null>(null);
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(true); // 찾는 중
  const [saving, setSaving] = useState<"" | "png" | "apply">("");
  const [hist, setHist] = useState<CutPlan[]>(() => [cut ? { strokes: cut.strokes, edges: cut.edges, shades: cut.shades, shadow: cut.shadow, dark: cut.dark } : NEW_CUT]);
  const [raw, setRaw] = useState(false); // 원래 사진 보기
  const [back, setBack] = useState("");
  const [fix, setFix] = useState(false);
  const [mode, setMode] = useState<Mode>("area");
  const [minus, setMinus] = useState(false); // 남길 곳: 지우기
  const [lasso, setLasso] = useState(false);
  const [snap, setSnap] = useState(true);
  const [edge, setEdge] = useState<CutEdge["kind"]>("soft");
  const [shade, setShade] = useState<CutShade["kind"]>("add");
  const [amt, setAmt] = useState<Record<Kind, number>>({ hard: 50, soft: 50, add: 100, cut: 100 });
  const [sel, setSel] = useState(-1); // 고른 자국
  const [brush, setBrush] = useState(6);
  const [hand, setHand] = useState(false);
  const [line, setLine] = useState<number[] | null>(null);
  const [at, setAt] = useState<[number, number] | null>(null);
  const [view, setView] = useState<View>({ z: 1, x: 0, y: 0 });
  const [room, setRoom] = useState({ w: 0, h: 0 });

  const plan = hist[hist.length - 1];
  const marks: (CutEdge | CutShade)[] = mode === "edge" ? plan.edges : mode === "shade" ? plan.shades : [];
  const on = sel >= 0 && sel < marks.length ? sel : -1;
  const kind: Kind = mode === "shade" ? shade : edge;
  const brushing = mode !== "area" || !lasso;
  const edited = plan.strokes.length + plan.edges.length + plan.shades.length > 0;

  const box = useDialog<HTMLDivElement>();
  const stage = useRef<HTMLDivElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLCanvasElement>(null);
  const over = useRef<HTMLCanvasElement>(null);

  // 사진 열기
  useEffect(() => {
    let live = true;
    let mine: CutDesk | null = null;
    openCut(image).then(
      (d) => {
        mine = d;
        if (live) setDesk(d);
        else d.close();
      },
      () => {
        if (!live) return;
        setBusy(false);
        setFail("이 사진은 배경을 지우지 못했어요. 원본은 그대로예요");
      },
    );
    return () => {
      live = false;
      mine?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 열 때 한 번만
  }, []);

  // 고친 대로 다시 보여 주기: 막대를 빨리 움직이면 지나간 값은 건너뛰어요
  const want = useRef<CutPlan | null>(null);
  const running = useRef(false);
  const show = useCallback(async (d: CutDesk, p: CutPlan) => {
    want.current = p;
    if (running.current) return;
    running.current = true;
    try {
      while (want.current) {
        const next = want.current;
        want.current = null;
        setSeen(await d.view(next));
      }
      setFail("");
    } catch {
      setFail("고치지 못했어요. 창을 닫고 다시 열어 주세요");
    }
    running.current = false;
    setBusy(false);
    setLine(null);
  }, []);
  useEffect(() => {
    if (desk) void show(desk, plan);
  }, [desk, plan, show]);

  const put = (p: CutPlan) => {
    setBusy(true);
    setHist((h) => [...h, p]);
  };
  const undo = () => {
    if (busy || hist.length < 2) return;
    setBusy(true);
    setSel(-1);
    setHist((h) => h.slice(0, -1));
  };

  // ---------- 그리기 ----------
  const [w, h] = desk ? [desk.w, desk.h] : [1, 1];
  const base = desk && room.w ? Math.min(room.w / w, room.h / h) : 0; // 전체가 다 보이는 크기
  const parts = useRef<{ d: CutDesk; raw: HTMLCanvasElement; from?: CutSeen; cut?: HTMLCanvasElement; shade?: HTMLCanvasElement } | null>(null);
  useEffect(() => {
    const x = face.current?.getContext("2d");
    if (!x || !desk) return;
    if (parts.current?.d !== desk) parts.current = { d: desk, raw: canvasOf(desk.raw, w, h) };
    const p = parts.current;
    if (seen && p.from !== seen) Object.assign(p, { from: seen, cut: canvasOf(seen.cut, seen.w, seen.h), shade: canvasOf(seen.shade, seen.w, seen.h) });
    x.clearRect(0, 0, w, h);
    x.globalAlpha = 1;
    if (!p.cut || !p.shade || (raw && !fix)) return void x.drawImage(p.raw, 0, 0);
    const layer = (paint: (g: CanvasRenderingContext2D) => void, alpha: number) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      paint(c.getContext("2d")!);
      x.globalAlpha = alpha;
      x.drawImage(c, 0, 0);
      x.globalAlpha = 1;
    };
    // 고치는 동안에는 지운 곳이 흐리게 비쳐요
    if (fix)
      layer((g) => {
        g.drawImage(p.raw, 0, 0);
        g.globalCompositeOperation = "destination-out";
        g.drawImage(p.cut!, 0, 0, w, h);
      }, 0.3);
    if (plan.shadow)
      for (const a of [Math.min(1, plan.dark / 100), plan.dark / 100 - 1])
        if (a > 0) {
          x.globalAlpha = a;
          x.drawImage(p.shade, 0, 0, w, h);
          x.globalAlpha = 1;
        }
    if (fix && mode === "shade")
      layer((g) => {
        for (let i = 0; i < 3; i++) g.drawImage(p.shade!, 0, 0, w, h);
        g.globalCompositeOperation = "source-in";
        g.fillStyle = "#7c5cd6";
        g.fillRect(0, 0, w, h);
      }, 0.6);
    x.drawImage(p.cut, 0, 0, w, h);
  }, [desk, seen, raw, fix, mode, plan, w, h]);

  const reach = brush / 200 / view.z; // 확대하면 붓은 화면에서 같은 크기라, 더 가늘게 칠해요
  useEffect(() => {
    const x = over.current?.getContext("2d");
    if (!x) return;
    x.clearRect(0, 0, w, h);
    if (!fix || !base) return;
    const u = 1 / base / view.z; // 화면 1px
    const red = mode === "area" ? minus : kind === "cut";
    const ink = red ? "220,38,38" : mode === "area" ? "37,99,197" : "124,92,214";
    x.lineJoin = x.lineCap = "round";
    const path = (p: number[]) => {
      x.beginPath();
      for (let i = 0; i < p.length; i += 2) x.lineTo(p[i] * w, p[i + 1] * w);
      if (p.length < 3) x.lineTo(p[0] * w + 0.1, p[1] * w);
    };
    const outline = () => {
      for (const [c, k] of [["#000a", 4], ["#fff", 2]] as const) {
        x.strokeStyle = c;
        x.lineWidth = k * u;
        x.stroke();
      }
    };
    if (on >= 0 && !line) {
      path(marks[on].p);
      for (const [c, off] of [["#fff", 0], [`rgb(${ink})`, 6]] as const) {
        x.setLineDash([6 * u, 6 * u]);
        x.lineDashOffset = off * u;
        x.lineWidth = 2 * u;
        x.strokeStyle = c;
        x.stroke();
      }
      x.setLineDash([]);
    }
    if (line) {
      path(line);
      if (brushing) {
        x.strokeStyle = `rgba(${ink},.5)`;
        x.lineWidth = reach * 2 * w;
        x.stroke();
      } else {
        x.closePath();
        x.fillStyle = `rgba(${ink},.2)`;
        x.fill();
        outline();
      }
    }
    if (at && !hand) {
      x.beginPath();
      x.arc(at[0] * w, at[1] * w, brushing ? reach * w : 4 * u, 0, 7);
      outline();
    }
  });

  // ---------- 확대 · 옮기기 ----------
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setRoom({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  /** 사진이 창 밖으로 사라지지 않게 */
  const hold = (v: View): View => {
    const lim = (t: number, side: number, all: number) => (side <= all ? 0 : clamp(t, (all - side) / 2, (side - all) / 2));
    return { z: v.z, x: lim(v.x, w * base * v.z, room.w), y: lim(v.y, h * base * v.z, room.h) };
  };
  /** (cx, cy) = 화면에서 그대로 있을 자리 */
  const zoom = (k: number, cx?: number, cy?: number, dx = 0, dy = 0) => {
    const r = stage.current?.getBoundingClientRect();
    if (!r) return;
    const [mx, my] = [(cx ?? r.left + r.width / 2) - r.left - r.width / 2, (cy ?? r.top + r.height / 2) - r.top - r.height / 2];
    setView((v) => {
      const z = clamp(v.z * k, 1, ZOOM);
      const q = z / v.z;
      return hold({ z, x: mx - (mx - v.x - dx) * q, y: my - (my - v.y - dy) * q });
    });
  };
  const wheel = useRef(zoom);
  useEffect(() => {
    wheel.current = zoom;
  });
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const go = (e: WheelEvent) => {
      e.preventDefault();
      wheel.current(Math.exp(-e.deltaY * 0.0016), e.clientX, e.clientY);
    };
    el.addEventListener("wheel", go, { passive: false });
    return () => el.removeEventListener("wheel", go);
  }, []);
  const grab = hand && view.z > 1;

  // ---------- 문지르기 ----------
  const pts = useRef(new Map<number, [number, number]>());
  const pinch = useRef<{ d: number; x: number; y: number } | null>(null);
  const pan = useRef<[number, number] | null>(null);
  const draft = useRef<number[] | null>(null);
  const posOf = (e: { clientX: number; clientY: number }): [number, number] => {
    const b = pad.current!.getBoundingClientRect();
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.width];
  };
  const pair = () => {
    const [a, b] = [...pts.current.values()];
    return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
  };
  const add = (p: number[]) => {
    if (!brushing && p.length < 8) return setLine(null);
    const s = { p: p.map(round), r: round(reach) };
    if (mode === "area") return put({ ...plan, strokes: [...plan.strokes, { ...s, ...(minus && { cut: true }), ...(lasso && { lasso: true }), ...(snap && { snap: true }) }] });
    setSel(marks.length);
    put(mode === "edge" ? { ...plan, edges: [...plan.edges, { ...s, kind: edge, amt: amt[edge] }] } : { ...plan, shades: [...plan.shades, { ...s, kind: shade, amt: amt[shade] }] });
  };
  const down = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button > 1) return;
    e.preventDefault();
    pad.current?.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.current.size === 2) {
      draft.current = pan.current = null;
      setLine(null);
      setAt(null);
      pinch.current = pair();
      return;
    }
    if (pts.current.size > 2) return;
    if (!fix || grab || e.button === 1) return void (pan.current = [e.clientX, e.clientY]);
    if (busy) return;
    const p = posOf(e);
    draft.current = [...p];
    setAt(p);
    setLine([...p]);
  };
  const move = (e: React.PointerEvent) => {
    const had = pts.current.has(e.pointerId);
    if (had) pts.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch.current && pts.current.size === 2) {
      const n = pair();
      const was = pinch.current;
      pinch.current = n;
      return zoom(n.d / was.d, n.x, n.y, n.x - was.x, n.y - was.y);
    }
    if (pan.current && had) {
      const [dx, dy] = [e.clientX - pan.current[0], e.clientY - pan.current[1]];
      pan.current = [e.clientX, e.clientY];
      return setView((v) => hold({ z: v.z, x: v.x + dx, y: v.y + dy }));
    }
    if (!fix || pinch.current) return;
    const p = posOf(e);
    setAt(p);
    const d = draft.current;
    if (!d || !had) return;
    if (Math.hypot(p[0] - d[d.length - 2], p[1] - d[d.length - 1]) < Math.max(0.0015 / view.z, brushing ? reach / 4 : 0)) return;
    d.push(...p);
    setLine([...d]);
  };
  const up = (e: React.PointerEvent) => {
    if (!pts.current.delete(e.pointerId)) return;
    if (pinch.current) return void (pts.current.size || (pinch.current = null)); // 두 손가락을 다 떼야 다시 칠해요
    if (pan.current) return void (pan.current = null);
    if (e.pointerType !== "mouse") setAt(null);
    const d = draft.current;
    draft.current = null;
    if (!d) return;
    if (e.type === "pointerup") add(d);
    else setLine(null);
  };
  const keys = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const s = (e.shiftKey ? 0.05 : 0.012) / view.z;
    const m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
    if (e.key === "+" || e.key === "=") zoom(1.5);
    else if (e.key === "-") zoom(1 / 1.5);
    else if (!fix) return;
    else if (m) setAt((a) => [clamp((a?.[0] ?? 0.5) + m[0], 0, 1), clamp((a?.[1] ?? h / w / 2) + m[1], 0, h / w)]);
    else if (busy) return;
    else if (e.key === " " && at) {
      if (brushing) add([...at]);
      else setLine((l) => [...(l ?? []), ...at]);
    } else if (e.key === "Enter" && !brushing && line) add(line);
    else if (e.key === "[" || e.key === "]") setBrush((v) => clamp(v + (e.key === "]" ? 1 : -1), 1, 24));
    else return;
    e.preventDefault();
  };

  // ---------- 막대: 움직이는 동안은 한 번만 되돌리기에 남겨요 ----------
  const sliding = useRef(false);
  const slide = (p: CutPlan) => {
    setHist((l) => (sliding.current ? [...l.slice(0, -1), p] : [...l, p]));
    sliding.current = true;
  };
  const whole = mode === "shade" && on < 0;
  const level = whole ? plan.dark : on >= 0 ? marks[on].amt : amt[kind];
  const setLevel = (v: number) => {
    if (whole) return slide({ ...plan, dark: v });
    setAmt((a) => ({ ...a, [kind]: v }));
    if (on < 0) return;
    slide(mode === "edge" ? { ...plan, edges: plan.edges.map((x, i) => (i === on ? { ...x, amt: v } : x)) } : { ...plan, shades: plan.shades.map((x, i) => (i === on ? { ...x, amt: v } : x)) });
  };
  const pickKind = (k: Kind) => {
    if (mode === "shade") {
      setShade(k as CutShade["kind"]);
      return setSel(-1);
    }
    setEdge(k as CutEdge["kind"]);
    if (on >= 0 && marks[on].kind !== k) put({ ...plan, edges: plan.edges.map((x, i) => (i === on ? { ...x, kind: k as CutEdge["kind"], amt: amt[k] } : x)) });
  };
  const pickMode = (m: Mode) => {
    setMode(m);
    setSel(-1);
    setLine(null);
    if (m === "shade" && !plan.shadow) put({ ...plan, shadow: true });
  };
  const endFix = () => {
    setFix(false);
    setHand(false);
    setSel(-1);
    setAt(null);
    setLine(null);
    setView({ z: 1, x: 0, y: 0 });
  };

  const savePng = async () => {
    if (!desk) return;
    setSaving("png");
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await desk.png(plan));
      a.download = `${name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 60)}-배경지움.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 20000);
      setFail("");
    } catch {
      setFail("PNG를 만들지 못했어요. 다른 창을 닫고 다시 눌러 주세요");
    }
    setSaving("");
  };
  const apply = async () => {
    if (!desk) return;
    setSaving("apply");
    try {
      onApply(await desk.save(plan));
    } catch {
      setSaving("");
      setFail("적용하지 못했어요. 다시 눌러 주세요");
    }
  };

  // Esc: 고치는 중이면 고치기를 끝내고, 아니면 창을 닫아요. Ctrl+Z는 이 창 안에서만
  const hear = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    hear.current = (e) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        if (line && !busy) setLine(null);
        else if (fix) endFix();
        else onClose();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.stopImmediatePropagation();
        undo();
      }
    };
  });
  useEffect(() => {
    const go = (e: KeyboardEvent) => hear.current(e);
    window.addEventListener("keydown", go, true);
    return () => window.removeEventListener("keydown", go, true);
  }, []);

  const seg = (is: boolean) => `flex h-9 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-11 ${is ? "bg-surface font-semibold text-selected shadow-sm" : "text-secondary"}`;
  const range = "h-8 min-w-0 flex-1 accent-selected pointer-coarse:h-11";
  const tip = mode === "area" ? (lasso ? `${minus ? "지울" : "남길"} 곳을 빙 둘러 그려요` : `${minus ? "지울" : "남길"} 곳을 문질러요`) : { hard: "컵 · 상자의 가장자리를 문질러요", soft: "털 · 술 · 잎의 가장자리를 문질러요", add: "보라색이 그림자예요. 빠진 곳을 문질러요", cut: "그림자가 아닌 곳을 문질러요" }[kind];
  const out = pngSize(...(size ?? [w, h]));
  const wait = busy || !!saving || !seen;

  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/50 p-3" onPointerDown={(e) => e.target === e.currentTarget && hist.length < 2 && onClose()}>
      <div ref={box} data-cut role="dialog" aria-modal="true" aria-label="배경 지우기" aria-busy={busy} onKeyDown={(e) => e.stopPropagation()} className="flex h-full max-h-[820px] w-full max-w-[1120px] select-none flex-col gap-3 rounded-2xl bg-surface p-3 shadow-lg md:flex-row md:p-4 max-md:landscape:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
          <div ref={stage} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => !draft.current && setAt(null)} className={`relative min-h-0 flex-1 touch-none overflow-hidden rounded-xl bg-muted ${grab ? "cursor-grab" : fix ? "cursor-crosshair" : ""}`}>
            <div
              ref={pad}
              tabIndex={0}
              role="application"
              aria-label={fix ? `${name} · 화살표로 옮기고 ${brushing ? "스페이스로 칠해요" : "스페이스로 점을 찍고 엔터로 닫아요"}` : `${name} · 더하기와 빼기 키로 확대해요`}
              onKeyDown={keys}
              className="absolute left-1/2 top-1/2 outline-none focus-visible:ring-2 focus-visible:ring-focus"
              style={{ width: w * base, height: h * base, transform: `translate(-50%, -50%) translate(${view.x}px, ${view.y}px) scale(${view.z})`, background: raw && !fix ? undefined : back || `${CHECKER} 0 0 / 20px 20px` }}
            >
              <canvas ref={face} width={w} height={h} className="absolute inset-0 h-full w-full" />
              <canvas ref={over} width={w} height={h} className="absolute inset-0 h-full w-full" />
            </div>
            {!seen && !fail && <span className="absolute inset-x-0 top-1/2 mx-auto w-fit rounded-lg bg-surface px-3 py-2 text-sm text-primary shadow-lg">배경을 지우는 중…</span>}
          </div>
          <div className="flex min-h-9 items-center justify-between gap-2">
            <div role="group" aria-label="깔아 볼 색" className={`flex items-center gap-2 ${fix ? "max-md:hidden" : ""}`}>
              {BACKS.map(([v, n]) => (
                <button key={n} type="button" aria-pressed={back === v} aria-label={`${n} 위에 보기`} title={`${n} 위에 보기`} onClick={() => setBack(v)} className={`relative h-7 w-7 rounded-full outline-none ring-offset-2 before:absolute before:-inset-x-1 before:-inset-y-2 focus-visible:ring-2 focus-visible:ring-focus ${back === v ? "ring-2 ring-selected" : "ring-1 ring-control"}`} style={{ background: v || `${CHECKER} 0 0 / 10px 10px` }} />
              ))}
            </div>
            <div role="group" aria-label="확대" className={`ml-auto flex items-center gap-1 ${fix ? "" : "max-md:hidden"}`}>
              {fix && view.z > 1 && (
                <button type="button" aria-pressed={hand} onClick={() => setHand(!hand)} className={`${BTN_SUB_SM} ${hand ? "border-selected text-selected" : ""}`}>
                  옮기기
                </button>
              )}
              <button type="button" aria-label="작게" onClick={() => zoom(1 / 1.5)} disabled={view.z <= 1} title={view.z <= 1 ? "전체가 다 보여요" : "작게"} className={BTN_SUB_SM}><Icon name="minus" /></button>
              <button type="button" aria-label={`지금 ${Math.round(view.z * 100)}%, 전체 보기`} title="전체 보기" onClick={() => setView({ z: 1, x: 0, y: 0 })} className="h-8 min-w-14 rounded-lg text-sm tabular-nums text-secondary outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-11">{Math.round(view.z * 100)}%</button>
              <button type="button" aria-label="크게" onClick={() => zoom(1.5)} disabled={view.z >= ZOOM} title={view.z >= ZOOM ? "가장 크게 봤어요" : "크게"} className={BTN_SUB_SM}><Icon name="plus" /></button>
            </div>
          </div>
        </div>

        <div className="flex max-h-[51dvh] shrink-0 flex-col gap-2 overflow-y-auto p-0.5 md:max-h-none md:w-[300px] md:gap-3 max-md:landscape:max-h-none max-md:landscape:w-[280px] *:shrink-0">
          {fail && <p role="alert" className={NOTICE.error}>{fail}</p>}
          {!fix ? (
            <>
              <h2 className="text-title font-semibold text-primary">배경 지우기</h2>
              <div role="group" aria-label="보기" className={SEG}>
                <button type="button" aria-pressed={!raw} onClick={() => setRaw(false)} className={seg(!raw)}>지운 모습</button>
                <button type="button" aria-pressed={raw} onClick={() => setRaw(true)} className={seg(raw)}>원래 사진</button>
              </div>
              <div role="group" aria-label="남길 것" className={SEG}>
                {[false, true].map((v) => (
                  <button key={String(v)} type="button" aria-pressed={plan.shadow === v} disabled={wait} onClick={() => plan.shadow !== v && put({ ...plan, shadow: v })} className={seg(plan.shadow === v)}>{v ? "그림자까지" : "물건만"}</button>
                ))}
              </div>
              <button type="button" disabled={wait} onClick={() => (setRaw(false), setFix(true))} className={BTN_SUB}>직접 고치기</button>
              <button type="button" disabled={wait} aria-busy={saving === "png"} onClick={() => void savePng()} className={BTN_SUB}>{saving === "png" ? "만드는 중…" : "PNG로 내보내기"}</button>
              <p className={CAPTION}>{desk ? `PNG ${out[0]} × ${out[1]}px · 투명 배경` : " "}</p>
              <div className="mt-auto flex items-center justify-end gap-2">
                <button type="button" onClick={onClose} className={BTN_TEXT}>취소</button>
                <button type="button" disabled={wait} aria-busy={saving === "apply"} onClick={() => void apply()} className={BTN_MAIN}>적용</button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <h2 className="min-w-0 flex-1 truncate text-title font-semibold text-primary">직접 고치기</h2>
                <button type="button" disabled={busy || hist.length < 2} title={hist.length < 2 ? "아직 고친 곳이 없어요" : "되돌리기 (Ctrl+Z)"} onClick={undo} className={BTN_SUB_SM}>되돌리기</button>
                <button type="button" onClick={endFix} className={BTN_MAIN_SM}>완료</button>
              </div>
              <div role="group" aria-label="고칠 것" className={SEG}>
                {([["area", "남길 곳"], ["edge", "가장자리"], ["shade", "그림자"]] as const).map(([m, n]) => (
                  <button key={m} type="button" aria-pressed={mode === m} onClick={() => pickMode(m)} className={seg(mode === m)}>{n}</button>
                ))}
              </div>
              {mode === "area" ? (
                <div role="group" aria-label="남길 곳" className={SEG}>
                  <button type="button" aria-pressed={!minus} onClick={() => setMinus(false)} className={seg(!minus)}><Icon name="plus" /> 남기기</button>
                  <button type="button" aria-pressed={minus} onClick={() => setMinus(true)} className={seg(minus)}><Icon name="minus" /> 지우기</button>
                </div>
              ) : (
                <div role="group" aria-label={mode === "edge" ? "가장자리" : "그림자"} className={SEG}>
                  {(mode === "edge" ? ([["hard", "또렷하게"], ["soft", "섬세하게"]] as const) : ([["add", "그림자예요"], ["cut", "아니에요"]] as const)).map(([k, n]) => (
                    <button key={k} type="button" aria-pressed={kind === k} onClick={() => pickKind(k)} className={seg(kind === k)}>{mode === "shade" && <Icon name={k === "add" ? "plus" : "minus"} />}{n}</button>
                  ))}
                </div>
              )}
              <p role="status" className={CAPTION}>{busy ? "찾는 중…" : tip}</p>
              {marks.length > 0 && (
                <div role="group" aria-label="고친 곳" className="flex gap-1.5 overflow-x-auto p-0.5">
                  {marks.map((m, i) => (
                    <button key={i} type="button" aria-pressed={i === on} onClick={() => { setSel(i === on ? -1 : i); if (i !== on) { if (mode === "edge") setEdge(m.kind as CutEdge["kind"]); else setShade(m.kind as CutShade["kind"]); } }} className={`h-8 shrink-0 rounded-full px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:h-11 ${i === on ? "bg-chip-on font-semibold text-selected" : "text-secondary ring-1 ring-inset ring-default"}`}>
                      {i + 1} {NAMES[m.kind]}{m.kind === "cut" ? "" : ` ${m.amt}%`}
                    </button>
                  ))}
                </div>
              )}
              {mode !== "area" && !(mode === "shade" && on >= 0 && kind === "cut") && (
                <label className="flex items-center gap-2.5 text-sm text-secondary">
                  <span className="min-w-16">{mode === "edge" ? (kind === "hard" ? "매끈하게" : "살리기") : whole ? "전체 진하기" : "고른 곳 진하기"}</span>
                  <input type="range" min={0} max={mode === "shade" ? 150 : 100} value={level} onChange={(e) => setLevel(Number(e.target.value))} onPointerUp={() => (sliding.current = false)} onKeyUp={() => (sliding.current = false)} onBlur={() => (sliding.current = false)} className={range} />
                  <span className="w-10 text-right tabular-nums">{level}%</span>
                </label>
              )}
              {brushing && (
                <label className="flex items-center gap-2.5 text-sm text-secondary">
                  <span className="min-w-16">붓 크기</span>
                  <input type="range" min={1} max={24} value={brush} onChange={(e) => { setBrush(Number(e.target.value)); setAt([0.5, h / w / 2]); }} onPointerUp={() => setAt(null)} className={range} />
                  <span className="w-10 text-right tabular-nums">{brush}</span>
                </label>
              )}
              <details>
                <summary className="flex min-h-8 cursor-pointer items-center text-sm text-secondary outline-none focus-visible:ring-2 focus-visible:ring-focus pointer-coarse:min-h-11">더 보기</summary>
                <div className="flex flex-col gap-2 pt-2">
                  {mode === "area" && (
                    <>
                      <div role="group" aria-label="도구" className={SEG}>
                        <button type="button" aria-pressed={!lasso} onClick={() => (setLasso(false), setLine(null))} className={seg(!lasso)}>붓</button>
                        <button type="button" aria-pressed={lasso} onClick={() => (setLasso(true), setLine(null))} className={seg(lasso)}>올가미</button>
                      </div>
                      <Switch on={snap} onFlip={() => setSnap(!snap)} className="self-start">윤곽에 맞추기</Switch>
                    </>
                  )}
                  <button type="button" disabled={busy || !edited} title={edited ? undefined : "아직 고친 곳이 없어요"} onClick={() => (setSel(-1), put({ ...plan, strokes: [], edges: [], shades: [] }))} className={BTN_SUB_SM}>처음 결과로</button>
                </div>
              </details>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
