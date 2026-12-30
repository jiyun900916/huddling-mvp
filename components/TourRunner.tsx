"use client";

// 🧭 따라 하기 화면 (D168): 화면을 어둡게 하고 지금 누를 버튼만 밝게 비춰요.
// 진짜로 누르면 다음 단계로 넘어가요. 다른 곳을 누르면 누를 곳을 먼저 보여 준 뒤 대신 눌러 줘요 (D359). [그만하기]는 늘 있어요.

import { useEffect, useMemo, useRef, useState } from "react";
import { useTouch } from "./camera";
import { useRouter } from "next/navigation";
import { sampleForTour } from "./sampleDrawer";
import { FilesBlockedError, markTourDone } from "@/lib/store";
import type { Tour, TourStep } from "./tours";
import { endTourShow, resetForTour } from "./tourReset";

const PICK = "button,[role=tab],[role=menuitem],[role=menuitemradio],[role=application],a,input,textarea,label";
const PAD = 6;

/** 굴리는 목록(메뉴 등)에 가려져 안 보이는 줄인지 */
function cut(el: HTMLElement, y: number) {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    if (!/auto|scroll/.test(getComputedStyle(p).overflowY)) continue;
    const r = p.getBoundingClientRect();
    if (y < r.top || y > r.bottom) return true;
  }
  return false;
}

/** 화면에 보이는 것 중에서 이름표나 글자가 맞는 것 */
function findAll(s: TourStep): HTMLElement[] {
  const out: HTMLElement[] = [];
  let under: HTMLElement | undefined;
  for (const el of document.querySelectorAll<HTMLElement>(PICK)) {
    if (el.closest("[data-tour-ui]") || (s.sel && !el.matches(s.sel))) continue;
    const names = [el.getAttribute("aria-label"), el.getAttribute("placeholder"), el.textContent?.trim()];
    if (!names.some((n) => n && s.t.test(n))) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || getComputedStyle(el).visibility === "hidden") continue;
    // 다른 창이나 막대에 가려져 있으면 아직 못 누르니 건너뛰어요 (화면 밖이면 굴려서 보여 줘요)
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (top && !el.contains(top) && !top.closest("[data-tour-ui]")) {
      if (top.closest("[data-tool-dock]")) under ??= el; // 📱 보드 아래 도구 막대에 깔린 것은 굴리면 보여요
      continue;
    }
    if (s.all && cut(el, r.top + r.height / 2)) {
      under ??= el; // 여러 개를 비출 때 목록 안에 가려진 줄은 빼요
      continue;
    }
    out.push(el);
    if (!s.all) break;
  }
  return out.length || !under ? out : [under]; // 모두 가려져 있으면 첫 줄까지 굴려 가요
}

type Box = { x: number; y: number; w: number; h: number; r?: number }; // r = 버튼 모서리 둥글기 + 띄운 만큼
const boxOf = (els: HTMLElement[]): Box | null => {
  if (!els.length) return null;
  const rs = els.map((e) => e.getBoundingClientRect());
  const x = Math.min(...rs.map((r) => r.left)) - PAD;
  const y = Math.min(...rs.map((r) => r.top)) - PAD;
  const css = getComputedStyle(els[0]).borderTopLeftRadius;
  const r = (css.endsWith("%") ? (rs[0].width * parseFloat(css)) / 100 : parseFloat(css) || 0) + PAD;
  return { x, y, w: Math.max(...rs.map((r) => r.right)) + PAD - x, h: Math.max(...rs.map((r) => r.bottom)) + PAD - y, r };
};

const WORD_W = 142; // 말풍선 크기
const WORD_H = 40;
const roundOf = (b: Box) => Math.min(b.w / 2, b.h / 2, b.r ?? PAD); // 밝은 칸과 실선의 둥글기: 버튼 생김새대로, 변은 직선 (2026-12-27 사용자)
type Way = { x: number; y: number; line: string; gap: number; start: number };
type Guide = { n: number; step: number; b: Box; way: Way; from?: { x: number; y: number } };
const apart = (a: Box, b: Box) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.w - b.w), Math.abs(a.h - b.h));

type Dot = [number, number];
const midOf = (b: Box): Dot => [b.x + b.w / 2, b.y + b.h / 2];

/** 도형 가운데에서 to 쪽으로 나갈 때 만나는 테두리 자리 (모서리 둥글기 r까지 맞춰요) */
function edgeOf(b: Box, r: number, to: Dot): Dot {
  const [cx, cy] = midOf(b);
  const at = (t: number): Dot => [cx + (to[0] - cx) * t, cy + (to[1] - cy) * t];
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 16; i++) {
    const t = (lo + hi) / 2;
    const [x, y] = at(t);
    const [dx, dy] = [Math.abs(x - cx) - b.w / 2 + r, Math.abs(y - cy) - b.h / 2 + r];
    if (Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) < r) lo = t;
    else hi = t;
  }
  return at(lo);
}

/** 테두리(왼쪽 위에서 시계 방향)의 몇 번째 자리인지 0~1. 점선이 닿은 곳에서 실선이 돌기 시작하게 */
function turnOf(b: Box, r: number, [x, y]: Dot) {
  const [w, h, a] = [b.w - 2 * r, b.h - 2 * r, (Math.PI * r) / 2];
  const [l, t] = [b.x + r, b.y + r];
  const [e, d] = [l + w, t + h];
  const [cx, cy] = midOf(b);
  let at: number;
  if (x >= l && x <= e) at = y < cy ? x - l : w + h + 2 * a + e - x;
  else if (y >= t && y <= d) at = x > cx ? w + a + y - t : 2 * w + h + 3 * a + d - y;
  else if (x > cx) at = y < cy ? w + r * Math.atan2(x - e, t - y) : w + a + h + r * Math.atan2(y - d, x - e);
  else at = y > cy ? 2 * w + h + 2 * a + r * Math.atan2(l - x, y - d) : 2 * w + 2 * h + 3 * a + r * Math.atan2(t - y, l - x);
  return at / (2 * w + 2 * h + 4 * a);
}

/** 💬 말풍선 자리: 버튼 · 글 · 안내 창을 가리지 않는 여백 중 누를 곳에서 가장 가까운 곳 (2026-12-27) */
function wordSpot(b: Box): Way {
  const walls: [DOMRect, number][] = [];
  for (const el of document.querySelectorAll<HTMLElement>(`${PICK},[data-tour-ui],h1,h2,h3,p,[data-board-item],img`)) {
    if (el.parentElement?.closest("[data-board-item],[data-tour-ui]")) continue; // 보드 자료 속 글은 한 장으로 셈해요
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.bottom < 0 || r.top > innerHeight || (r.width * r.height > innerWidth * innerHeight * 0.3 && !el.matches("[data-tour-ui]"))) continue;
    walls.push([r, el.matches("[data-tour-ui]") ? 9000 : el.matches("[data-board-item]") ? 60 : el.matches(PICK) ? 900 : 200]);
  }
  const mid = midOf(b);
  // 말풍선 가운데 ↔ 누를 곳 가운데를 잇는 직선 중 두 테두리 사이 (2026-12-27 사용자)
  const path = (x: number, y: number) => {
    const word = { x, y, w: WORD_W, h: WORD_H };
    return [...edgeOf(word, 12, mid), ...edgeOf(b, roundOf(b), midOf(word))];
  };
  let best = { x: 12, y: 12, cost: Infinity };
  for (let y = 12; y <= innerHeight - WORD_H - 12; y += 8)
    for (let x = 12; x <= innerWidth - WORD_W - 12; x += 8) {
      const far = Math.hypot(Math.max(b.x - x - WORD_W, x - b.x - b.w, 0), Math.max(b.y - y - WORD_H, y - b.y - b.h, 0));
      if (far < 34) continue;
      let cost = far;
      if (cost >= best.cost) continue;
      const [x1, y1, x2, y2] = path(x, y);
      for (const [r, bad] of walls) {
        if (cost > best.cost) break;
        if (x < r.right + 4 && x + WORD_W > r.left - 4 && y < r.bottom + 6 && y + WORD_H > r.top - 6) cost += bad;
        // 이어 주는 점선도 다른 버튼 위로 안 지나가게
        else if ([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].some((t) => { const [px, py] = [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]; return px > r.left && px < r.right && py > r.top && py < r.bottom; })) cost += bad / 2;
      }
      if (cost < best.cost) best = { x, y, cost };
    }
  const [, , x2, y2] = path(best.x, best.y);
  // 점(지름 6)이 말풍선 · 실선(굵기 3)에 닿거나 삐져나오지 않게, 6만큼 키운 도형의 테두리까지만 그리고 점 사이를 고르게 나눠요 (2026-12-27 사용자)
  const grow = (o: Box): Box => ({ x: o.x - 6, y: o.y - 6, w: o.w + 12, h: o.h + 12 });
  const word = { x: best.x, y: best.y, w: WORD_W, h: WORD_H };
  const [sx, sy] = edgeOf(grow(word), 18, mid);
  const [ex, ey] = edgeOf(grow(b), roundOf(b) + 6, midOf(word));
  const long = Math.hypot(ex - sx, ey - sy);
  const gap = long / Math.max(1, Math.round(long / 12)) - 0.001;
  return { x: best.x, y: best.y, line: `M${sx} ${sy}L${ex} ${ey}`, gap, start: turnOf(b, roundOf(b), [x2, y2]) };
}

/** [예시 링크 넣기] (1-5) · [대신 써 주기] (D355): 비춘 글 칸에 대신 써 줘요. React가 알아채게 값 바꾸기 + input 이벤트. send = Enter까지 */
function fillIn(els: HTMLElement[], text: string, send?: boolean) {
  const box = els.find((e): e is HTMLInputElement => e instanceof HTMLInputElement);
  if (!box) return;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(box, text);
  box.dispatchEvent(new Event("input", { bubbles: true }));
  box.focus();
  // 화면이 쓴 글을 알아챈 다음에 Enter (너무 빨리 누르면 빈 칸으로 보내요)
  if (send) setTimeout(() => {
    if (box.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }))) box.form?.requestSubmit();
  }, 400);
}

/** 대신 누르기 (D359): 글 칸은 예시 글을 써 주고, 꾹 누르기는 손가락을 0.8초 댄 것처럼 */
function pressFor(els: HTMLElement[], s: TourStep, via: boolean) {
  const el = els[0];
  if (!via && (s.type || s.sent)) return s.fill ? fillIn(els, s.fill, s.sent) : el.focus();
  if (!via && s.hold) {
    const r = el.getBoundingClientRect();
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    const at = [{ identifier: 1, target: el, clientX: x, clientY: y }];
    // 카드의 꾹 누르기(hold.ts)는 손가락 신호를 들어요. 사파리에는 TouchEvent를 만드는 법이 달라서 값만 얹어요
    const touch = (kind: string, now: typeof at) => {
      const e = new Event(kind, { bubbles: true, cancelable: true });
      for (const [k, v] of Object.entries({ touches: now, targetTouches: now, changedTouches: at })) Object.defineProperty(e, k, { value: v });
      el.dispatchEvent(e);
    };
    touch("touchstart", at);
    setTimeout(() => touch("touchend", []), 800);
    return;
  }
  el.focus({ preventScroll: true });
  el.click();
}
const SHOW = 1700; // 점선 → 실선 한 바퀴가 끝날 때까지 (globals.css tour-*)
const TAP = 350; // 누르는 모습

/** 열려 있던 창 · 메뉴를 모두 닫아요. 창이 겹쳐 있으면 Esc 한 번에 맨 위 하나만 닫혀서, 남은 창이 없을 때까지 (2026-12-27 사용자: 다시 하기가 막힘) */
async function closeAll() {
  for (let i = 0; i < 8; i++) {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await new Promise((r) => setTimeout(r, 50));
    if (!document.querySelector("[aria-modal=true]")) return;
  }
}

/** 누를 곳이 보이는 맨 아래: 폰은 아래 탭 막대에 가려지는 만큼 위예요 (탭 안이나 창 안의 버튼은 빼고) */
function floorOf(el: Element) {
  const tabs = document.querySelector("[data-app-tabs]");
  const top = tabs?.getBoundingClientRect();
  const dock = el.closest("[data-board-item]") && document.querySelector("[data-tool-dock]")?.getBoundingClientRect();
  if (dock && dock.height) return dock.top; // 보드 위의 단추는 도구 막대 위까지
  return top?.height && !tabs!.contains(el) && !el.closest("[role=dialog]") ? top.top : innerHeight;
}

export default function TourRunner({ tour, onEnd, onList, onAgain, endLabel }: { tour: Tour; onEnd: () => void; onList: () => void; onAgain: () => void; endLabel?: string }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [finished, setFinished] = useState(false);
  const targets = useRef<HTMLElement[]>([]);
  const [inMenu, setInMenu] = useState(false);
  const [busy, setBusy] = useState(false); // 누를 버튼이 아직 준비 중 (그림을 그리는 중 등)
  const viaOn = useRef(false); // 지금 비춘 곳이 메뉴 버튼(via)이면 눌러도 다음으로 안 가요
  // 💬 말풍선 + 점선: 단계가 시작되면 바로 떠서 누를 때까지 남아 있어요. 다른 곳을 누르면 거기서부터 다시 짚어 줘요 (2026-12-27)
  const [guide, setGuide] = useState<Guide | null>(null);
  const shown = useRef<Guide | null>(null);
  const lost = useRef(0);
  const [filled, setFilled] = useState(false); // 글 칸에 이미 글이 있어요
  const [stuck, setStuck] = useState(false); // 누를 곳을 몇 초 동안 못 찾았어요 (1-3)
  const [asked, setAsked] = useState(-1); // 빈 글 칸을 누른 단계: [예시 링크 넣기]에도 실선이 한 바퀴 돌아요 (2026-12-27 사용자)
  const [auto, setAuto] = useState<"show" | "tap" | null>(null); // 대신 눌러 주는 중: 보여 주기 → 누르는 모습
  const autoOn = useRef(false);
  const fired = useRef(false); // 한 번 누르면 한 단계만 (글자 칸을 감싼 이름표는 두 번 눌려요)

  // 1. 모루 커피 예시를 열고 시작해요
  useEffect(() => {
    let alive = true;
    let extra = "";
    closeAll()
      .then(() => (tour.needs ? sampleForTour(tour.needs) : ""))
      .then((x) => {
        extra = x;
        return sampleForTour();
      })
      .then((id) => {
        if (!alive) return;
        // 검색어 · 찾을 곳 · 거르기 · 보기를 처음 상태로, 숨긴 연습 예시도 보이게 (D239)
        resetForTour([id, extra], tour.list);
        router.push(tour.start === "home" ? "/" : `/drawer/${id}${tour.start === "board" ? "?view=board" : ""}`);
        window.scrollTo(0, 0); // 같은 화면이면 아래로 내려가 있을 수 있어요 (D169)
        setReady(true);
      })
      .catch((e) => alive && setError(e instanceof FilesBlockedError ? e.message : "예시 프로젝트를 열지 못했어요. 브라우저 저장 공간을 확인해 주세요."));
    return () => {
      alive = false;
      endTourShow();
    };
  }, [tour, router]);

  const touch = useTouch();
  const raw = tour.steps[step];
  // 폰에서는 누를 곳이 다를 때가 있어요 (⋮ 대신 꾹 누르기 등)
  const s = useMemo(() => (touch && raw.touch ? { ...raw, ...raw.touch } : raw), [touch, raw]);
  const total = tour.steps.length;

  const next = () => {
    setStuck(false);
    if (step + 1 < total) setStep(step + 1);
    else {
      setFinished(true);
      void markTourDone(tour.id);
    }
  };
  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  });

  /** 누를 곳을 가리켜요: 말풍선 → 직선 점선 → 닿은 자리에서 실선이 한 바퀴 */
  const aim = (b: Box, from?: { x: number; y: number }) => {
    const g: Guide = { n: (shown.current?.n ?? 0) + 1, step, b, way: wordSpot(b), from };
    shown.current = g;
    setGuide(g);
  };
  const aimRef = useRef(aim);
  useEffect(() => {
    aimRef.current = aim;
  });

  // 2. 누를 곳을 계속 찾아 비춰요 (화면이 바뀌거나 움직여도 따라가요)
  useEffect(() => {
    if (!ready || finished) return;
    lost.current = 0;
    fired.current = false;
    let scrolled = 0;
    let scrolledAt = 0;
    const count = (t?: RegExp) => (t ? findAll({ t, all: true, title: "" }).length : 0);
    const base = count(s.grow);
    let wrote = false;
    let last: Box | null = null;
    const look = () => {
      // 벌써 된 단계면 넘어가요 (D239)
      // 방금 눌러서 넘어가는 중이면 건너뛰기까지 겹쳐 두 단계를 넘지 않게 (2026-12-28)
      if (s.skip && !fired.current && findAll({ ...s.skip, title: "" }).length) {
        fired.current = true;
        return nextRef.current();
      }
      let els = findAll(s);
      viaOn.current = false;
      if (!els.length && s.via) {
        els = findAll({ t: s.via, title: "" });
        viaOn.current = els.length > 0;
      }
      if (autoOn.current) els = els.slice(0, 1); // 여럿 중 고르기도 대신 누를 하나만 비춰요
      // 마우스를 올려야 보이는 ⋮(hover-dots)도 비추는 동안은 늘 보이게 (1-4)
      for (const el of targets.current) if (!els.includes(el)) el.removeAttribute("data-tour-on");
      for (const el of els) el.setAttribute("data-tour-on", "");
      targets.current = els;
      setInMenu(viaOn.current);
      setBusy(els.length > 0 && els.every((el) => el.matches(":disabled")));
      const b = boxOf(els);
      setBox(b);
      // 자리가 멈추면 말풍선과 점선을 띄우고, 움직이면 치웠다가 새 자리에 다시 띄워요
      const g = shown.current?.step === step ? shown.current : null;
      if (!b) setGuide(null);
      if (b) {
        if (last && apart(last, b) < 2 && (!g || apart(g.b, b) > 3)) aimRef.current(b);
        else if (g && apart(g.b, b) > 3) setGuide(null);
        else if (g) setGuide(g);
      }
      last = b;
      // 화면 밖에 있으면 굴려서 보여 줘요 (자리가 늦게 잡힐 수 있어 몇 번까지)
      if (els[0] && scrolled < 3 && Date.now() - scrolledAt > 1200) {
        const r = els[0].getBoundingClientRect();
        if (r.top < 0 || r.bottom > floorOf(els[0])) {
          els[0].scrollIntoView({ block: "center" });
          scrolled += 1;
          scrolledAt = Date.now();
        }
      }
      // 메뉴를 닫아 버려서 누를 곳이 없어지면 한 단계 앞으로 돌아가요.
      // 앞 단계도 없으면 [다시 시도] · [그만하기]를 보여 줘요 (1-3)
      if (b) {
        lost.current = 0;
        setStuck(false);
      } else if ((lost.current += 1) > 30) {
        if (step > 0 && findAll(tour.steps[step - 1]).length) {
          setStuck(false);
          setStep(step - 1);
        }
        else setStuck(true);
      }
      setFilled(els.some((el) => el instanceof HTMLInputElement && !!el.value));
      // 글자 쓰기 단계
      if (s.type && els[0] && s.type.test((els[0] as HTMLInputElement).value ?? "")) nextRef.current();
      // 무언가 새로 생기면 넘어가는 단계 (Enter로 할 일 더하기 등)
      else if (s.grow && count(s.grow) > base) nextRef.current();
      else if (s.sent && els[0]) {
        if ((els[0] as HTMLInputElement).value) wrote = true;
        else if (wrote) nextRef.current();
      }
    };
    look();
    const id = setInterval(look, 150);
    return () => {
      clearInterval(id);
      for (const el of targets.current) el.removeAttribute("data-tour-on");
    };
  }, [ready, finished, s, step, tour]);

  // 누른 신호는 연습 내내 한 번만 등록해서, 나중에 열리는 메뉴보다 늘 먼저 들어요 (D359)
  const heard = useRef<((e: Event) => void) | null>(null);
  useEffect(() => {
    const on = (e: Event) => heard.current?.(e);
    const kinds = ["pointerdown", "mousedown", "touchstart", "pointerup", "mouseup", "dblclick", "contextmenu", "click"];
    for (const k of kinds) window.addEventListener(k, on, { capture: true, passive: false });
    return () => {
      for (const k of kinds) window.removeEventListener(k, on, { capture: true });
    };
  }, []);

  // 3. 비춘 곳만 눌려요. 누르면 다음으로
  useEffect(() => {
    if (finished) return;
    const inTarget = (e: Event) => targets.current.some((el) => el.contains(e.target as Node));
    const inUi = (e: Event) => !!(e.target as Element | null)?.closest?.("[data-tour-ui]");
    /** 누른 자리에서 눌러야 할 곳까지 점이 날아가고, 그 자리가 반짝여요 */
    const point = (x: number, y: number) => {
      const el = targets.current[0];
      if (!ready || !el) return;
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > floorOf(el)) el.scrollIntoView({ block: "center" });
      aimRef.current(boxOf(targets.current)!, { x, y });
    };
    // 👉 다른 곳을 눌렀을 때 (D359): 누를 곳을 보여 주고 → 누르는 모습 → 진짜로 대신 눌러요. 그 사이 직접 눌러도 돼요
    let timer = 0;
    const wait = (f: () => void, ms: number) => {
      timer = window.setTimeout(f, ms);
    };
    const quit = () => {
      clearTimeout(timer);
      autoOn.current = false;
      setAuto(null);
    };
    const tap = (tries = 0) => {
      const el = targets.current[0];
      if (fired.current) return quit();
      if (!el || el.matches(":disabled")) return tries < 60 ? wait(() => tap(tries + 1), 250) : quit(); // 아직 준비 중
      setAuto("tap");
      wait(() => {
        const via = viaOn.current;
        if (!fired.current && targets.current[0]) pressFor(targets.current, s, via);
        if (!via) return wait(quit, 1500); // 넘어가면 이 단계와 함께 지워져요
        setAuto("show"); // 메뉴를 열었으면 그 안의 것까지 이어서
        wait(tap, SHOW + 400);
      }, TAP);
    };
    const help = (x: number, y: number) => {
      if (!ready || autoOn.current || fired.current || !targets.current[0]) return;
      autoOn.current = true;
      targets.current = targets.current.slice(0, 1);
      setAuto("show");
      point(x, y);
      wait(tap, matchMedia("(prefers-reduced-motion: reduce)").matches ? 1200 : SHOW);
    };
    let down: { x: number; y: number } | null = null; // 끌거나 굴리려던 것은 누른 게 아니에요
    const lift = (e: PointerEvent) => {
      const from = down;
      down = null;
      const button = inUi(e) && (e.target as Element).closest("button");
      if (e.isTrusted && from && !button && !inTarget(e) && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 10) help(e.clientX, e.clientY);
    };
    const press = (e: PointerEvent) => {
      down = e.isTrusted && !inTarget(e) ? { x: e.clientX, y: e.clientY } : null;
    };
    const block = (e: Event) => {
      if (ready && e.type === "pointerdown" && inTarget(e)) setAsked(step);
      if (ready && inTarget(e)) return;
      // 열려 있는 메뉴 · 창이 "바깥을 눌렀다"고 닫히지 않게 (같은 window에서 듣는 것까지 멈춰요). 안내 창의 버튼은 그대로 눌려요
      if (inUi(e)) return void (e.type === "pointerdown" && e.stopImmediatePropagation());
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    // 글 칸에서 Enter를 누르면 브라우저가 그 양식의 보내기 버튼을 대신 눌러요. 이건 막지 않아요
    const submit = (e: Event) => {
      const b = e.target;
      return b instanceof HTMLButtonElement && b.type === "submit" && !!b.form && targets.current.some((el) => el.closest("form") === b.form);
    };
    const click = (e: Event) => {
      if (inUi(e) || submit(e)) return;
      if (ready && inTarget(e)) {
        // 꾹 누르기 단계에서 살짝 누르면 아무 일도 없게 (크게 보기 창이 열리지 않게)
        if (s.hold) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (!s.type && !s.grow && !s.sent && !fired.current && !viaOn.current) {
          fired.current = true;
          setTimeout(() => nextRef.current(), 60);
        }
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      if ((e as MouseEvent).detail === 0 && e.isTrusted) help(innerWidth / 2, innerHeight / 2); // 키보드로 다른 곳을 눌렀을 때
    };
    heard.current = (e) => {
      if (e.type === "click") return click(e);
      if (e.type === "pointerdown") press(e as PointerEvent);
      if (e.type === "pointerup") lift(e as PointerEvent);
      block(e);
    };
    return () => {
      quit();
      heard.current = null;
    };
  }, [finished, ready, s, step]);

  const here = guide && guide.step === step && box && !finished ? guide : null;
  const hole = here ? here.b : finished ? null : box; // 짚어 주는 동안은 제자리에
  const hereWord = busy ? "잠깐만 기다려요" : auto ? (s.type || s.sent ? "여기에 쓰면 돼요" : s.hold ? "여기를 꾹 눌러요" : "여기를 누르면 돼요") : inMenu ? "여기를 눌러보세요" : (s.word ?? (s.hold ? "여기를 꾹 눌러보세요" : s.type || s.sent ? "여기에 써보세요" : s.all ? "여기서 골라보세요" : "여기를 눌러보세요"));

  // 아래가 가려지면 말풍선은 위로
  const top = !!box && box.y + box.h > innerHeight - 220;

  return (
    <div className="pointer-events-none fixed inset-0 z-[200]" aria-live="polite">
      {/* 어둡게 + 구멍 */}
      {hole ? (
        <div
          key={here ? `here-${here.n}` : "hole"}
          className="absolute transition-all duration-200"
          style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderRadius: roundOf(hole), boxShadow: "0 0 0 9999px rgba(15,23,42,.55)" }}
        />
      ) : (
        <div className="absolute inset-0 bg-gray-900/55" />
      )}
      {here && (
        <div key={here.n} aria-hidden>
          {here.from && <span
            className="tour-fly absolute -ml-3 -mt-3 h-6 w-6 rounded-full bg-yellow-500 shadow-lg"
            style={{ left: here.b.x + here.b.w / 2, top: here.b.y + here.b.h / 2, "--dx": `${here.from.x - here.b.x - here.b.w / 2}px`, "--dy": `${here.from.y - here.b.y - here.b.h / 2}px` } as React.CSSProperties}
          />}
          {/* 누를 곳을 두른 실선 하나 + 말풍선까지 잇는 동그란 점 (2026-12-27 사용자) */}
          <svg className="absolute inset-0 h-full w-full overflow-visible text-yellow-500" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
            <rect className="tour-ring" pathLength={1} style={{ strokeDashoffset: -here.way.start }} x={here.b.x} y={here.b.y} width={here.b.w} height={here.b.h} rx={roundOf(here.b)} />
            <mask id="tour-line" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
              <path className="tour-draw" d={here.way.line} pathLength={1} stroke="#fff" strokeWidth="12" />
            </mask>
            <path d={here.way.line} strokeWidth="6" strokeDasharray={`0 ${here.way.gap}`} mask="url(#tour-line)" />
          </svg>
          <span
            className="tour-word absolute flex items-center justify-center whitespace-nowrap rounded-xl bg-yellow-500 text-sm font-semibold text-primary shadow-lg"
            style={{ left: here.way.x, top: here.way.y, width: WORD_W, height: WORD_H }}
          >
            {hereWord}
          </span>
          {auto === "tap" && (
            <span data-tour-tap className="tour-tap absolute -ml-5 -mt-5 h-10 w-10 rounded-full bg-yellow-500" style={{ left: here.b.x + here.b.w / 2, top: here.b.y + here.b.h / 2 }} />
          )}
        </div>
      )}
      <p role="status" className="sr-only">{here?.from ? `${hereWord}. ${s.title}` : ""}</p>

      <div
        data-tour-ui
        role="dialog"
        aria-label={`${tour.name} 연습`}
        className={`pointer-events-auto absolute inset-x-3 mx-auto max-w-md rounded-2xl bg-white p-4 shadow-xl ${top ? "top-3" : "bottom-3"}`}
      >
        {error ? (
          <>
            <p className="text-sm text-secondary">{error}</p>
            <div className="mt-3 flex justify-end">
              <button type="button" onClick={onEnd} className="tap rounded-lg bg-action px-4 h-10 text-sm text-on-action">
                닫기
              </button>
            </div>
          </>
        ) : finished ? (
          <>
            <p className="text-xs text-tertiary">
              {total} / {total} · {tour.name} 끝
            </p>
            <h2 className="mt-1 text-base font-semibold">{tour.done.title}</h2>
            <p className="mt-0.5 text-sm text-secondary">{tour.done.sub}</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={onAgain}
                className="flex-1 rounded-lg py-2.5 text-sm text-secondary hover:bg-hover"
              >
                다시 하기
              </button>
              <button type="button" onClick={onList} className="flex-1 rounded-xl bg-surface ring-1 ring-inset ring-default py-2.5 text-sm text-secondary hover:bg-hover">
                다른 연습 보기
              </button>
              <button type="button" onClick={onEnd} className="tap flex-1 rounded-lg bg-action h-10 text-sm text-on-action hover:bg-action-hover">
                {endLabel ?? "닫기"}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-tertiary">
                {tour.name} · {step + 1} / {total}
              </p>
              <button type="button" onClick={onEnd} className="rounded-lg px-2 py-1 text-xs text-tertiary hover:bg-hover">
                그만하기
              </button>
            </div>
            <div className="mt-1.5 flex gap-1" aria-hidden>
              {tour.steps.map((_, i) => (
                <span key={i} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-selected-strong" : "bg-press"}`} />
              ))}
            </div>
            {/* 첫 단계에서만: 이 연습으로 무엇을 할 수 있는지 */}
            {step === 0 && <p className="mt-2.5 rounded-lg bg-info px-3 py-2 text-sm text-primary">{tour.why}</p>}
            <h2 className="mt-2.5 text-base font-semibold">{ready ? s.title : "연습을 준비하고 있어요"}</h2>
            {ready ? s.sub && <p className="mt-0.5 text-sm text-secondary">{s.sub}</p> : <p className="mt-0.5 text-sm text-secondary">예시 프로젝트를 만들어요. 처음 한 번만 20초쯤 걸려요.</p>}
            {ready && step === 0 && !inMenu && <p className="mt-2 text-xs text-tertiary">다른 곳을 눌러도 대신 눌러 줘요.</p>}
            {s.fill && box && !inMenu && (
              <button type="button" onMouseDown={(e) => e.preventDefault() /* 글 칸이 초점을 잃으면 닫혀 버려요 (보드 이름) */} onClick={() => fillIn(targets.current, s.fill!, s.sent)} className="tap mt-2 min-h-9 rounded-lg border border-default px-3 text-sm text-secondary hover:bg-hover">
                {asked === step && !filled && (
                  <svg aria-hidden data-fill-ring className="pointer-events-none absolute -left-1 -top-1 h-[calc(100%+8px)] w-[calc(100%+8px)] overflow-visible text-yellow-500" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                    <rect className="tour-ring tour-ring-now" pathLength={1} width="100%" height="100%" rx="12" />
                  </svg>
                )}
                {s.fill.startsWith("http") ? "예시 링크 넣기" : "대신 써 주기"}
              </button>
            )}
            {stuck && !box ? (
              <>
                <p className="mt-2 text-xs text-tertiary">다음에 누를 곳을 찾지 못했어요.</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={onEnd} className="tap min-h-9 flex-1 rounded-lg text-sm text-secondary hover:bg-hover">
                    그만하기
                  </button>
                  <button type="button" onClick={onAgain} className="tap min-h-9 flex-1 rounded-lg bg-action text-sm text-on-action hover:bg-action-hover">
                    다시 시도
                  </button>
                </div>
              </>
            ) : (
              // 그냥 누르는 단계의 "밝게 표시된 곳을 눌러 주세요"는 뺐어요 (검토 · 사용자, D275). 무엇을 할지 다를 때만 한 줄
              ready && (inMenu || !box || s.type || s.sent || s.hold) && (
                <p className="mt-2 text-xs text-tertiary">{inMenu ? "메뉴 안에 있어요. 밝게 표시된 메뉴를 먼저 눌러 주세요." : !box ? "다음 단계를 불러오고 있어요…" : s.type || s.sent ? (s.fill ? "직접 써도 돼요." : "밝게 표시된 칸에 써 주세요.") : "밝게 표시된 자료를 꾹 눌러 주세요."}</p>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}
