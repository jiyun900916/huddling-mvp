"use client";

// 🧭 따라 하기 화면 (D168): 화면을 어둡게 하고 지금 누를 버튼만 밝게 비춰요.
// 진짜로 누르면 다음 단계로 넘어가요. 다른 곳은 눌리지 않아요. [건너뛰기]는 늘 있어요.

import { useEffect, useMemo, useRef, useState } from "react";
import { useTouch } from "./camera";
import { useRouter } from "next/navigation";
import { sampleForTour } from "./sampleDrawer";
import { FilesBlockedError, markTourDone } from "@/lib/store";
import type { Tour, TourStep } from "./tours";
import { endTourShow, resetForTour } from "./tourReset";

const PICK = "button,[role=tab],[role=menuitem],[role=menuitemradio],[role=application],a,input,textarea,label";
const PAD = 6;

/** 화면에 보이는 것 중에서 이름표나 글자가 맞는 것 */
function findAll(s: TourStep): HTMLElement[] {
  const out: HTMLElement[] = [];
  for (const el of document.querySelectorAll<HTMLElement>(PICK)) {
    if (el.closest("[data-tour-ui]") || (s.sel && !el.matches(s.sel))) continue;
    const names = [el.getAttribute("aria-label"), el.getAttribute("placeholder"), el.textContent?.trim()];
    if (!names.some((n) => n && s.t.test(n))) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || getComputedStyle(el).visibility === "hidden") continue;
    // 다른 창이나 막대에 가려져 있으면 아직 못 누르니 건너뛰어요 (화면 밖이면 굴려서 보여 줘요)
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (top && !el.contains(top) && !top.closest("[data-tour-ui]")) continue;
    out.push(el);
    if (!s.all) break;
  }
  return out;
}

type Box = { x: number; y: number; w: number; h: number };
const boxOf = (els: HTMLElement[]): Box | null => {
  if (!els.length) return null;
  const rs = els.map((e) => e.getBoundingClientRect());
  const x = Math.min(...rs.map((r) => r.left)) - PAD;
  const y = Math.min(...rs.map((r) => r.top)) - PAD;
  return { x, y, w: Math.max(...rs.map((r) => r.right)) + PAD - x, h: Math.max(...rs.map((r) => r.bottom)) + PAD - y };
};

/** [예시 링크 넣기] (1-5): 비춘 글 칸에 대신 써 줘요. React가 알아채게 값 바꾸기 + input 이벤트 */
function fillIn(els: HTMLElement[], text: string) {
  const box = els.find((e): e is HTMLInputElement => e instanceof HTMLInputElement);
  if (!box) return;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(box, text);
  box.dispatchEvent(new Event("input", { bubbles: true }));
  box.focus();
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
  const viaOn = useRef(false); // 지금 비춘 곳이 메뉴 버튼(via)이면 눌러도 다음으로 안 가요
  const lost = useRef(0);
  const [stuck, setStuck] = useState(false); // 누를 곳을 몇 초 동안 못 찾았어요 (1-3)
  const fired = useRef(false); // 한 번 누르면 한 단계만 (글자 칸을 감싼 이름표는 두 번 눌려요)

  // 1. 모루 커피 예시를 열고 시작해요
  useEffect(() => {
    let alive = true;
    // 열려 있던 창 · 메뉴는 닫고 시작해요
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    let extra = "";
    (tour.needs ? sampleForTour(tour.needs) : Promise.resolve(""))
      .then((x) => {
        extra = x;
        return sampleForTour();
      })
      .then((id) => {
        if (!alive) return;
        // 검색어 · 찾을 곳 · 거르기 · 보기를 처음 상태로, 숨긴 연습 예시도 보이게 (D239)
        resetForTour([id, extra]);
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
    const look = () => {
      // 벌써 된 단계면 넘어가요 (D239)
      if (s.skip && findAll({ ...s.skip, title: "" }).length) return nextRef.current();
      let els = findAll(s);
      viaOn.current = false;
      if (!els.length && s.via) {
        els = findAll({ t: s.via, title: "" });
        viaOn.current = els.length > 0;
      }
      // 마우스를 올려야 보이는 ⋮(hover-dots)도 비추는 동안은 늘 보이게 (1-4)
      for (const el of targets.current) if (!els.includes(el)) el.removeAttribute("data-tour-on");
      for (const el of els) el.setAttribute("data-tour-on", "");
      targets.current = els;
      setInMenu(viaOn.current);
      const b = boxOf(els);
      setBox(b);
      // 화면 밖에 있으면 굴려서 보여 줘요 (자리가 늦게 잡힐 수 있어 몇 번까지)
      if (els[0] && scrolled < 3 && Date.now() - scrolledAt > 1200) {
        const r = els[0].getBoundingClientRect();
        if (r.top < 0 || r.bottom > innerHeight) {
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

  // 3. 비춘 곳만 눌려요. 누르면 다음으로
  useEffect(() => {
    if (finished) return;
    const inTarget = (e: Event) => targets.current.some((el) => el.contains(e.target as Node));
    const inUi = (e: Event) => !!(e.target as Element | null)?.closest?.("[data-tour-ui]");
    const block = (e: Event) => {
      if (inUi(e) || (ready && inTarget(e))) return;
      e.preventDefault();
      e.stopPropagation();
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
      e.stopPropagation();
    };
    const kinds = ["pointerdown", "mousedown", "touchstart", "pointerup", "mouseup", "dblclick", "contextmenu"] as const;
    for (const k of kinds) window.addEventListener(k, block, { capture: true, passive: false });
    window.addEventListener("click", click, true);
    return () => {
      for (const k of kinds) window.removeEventListener(k, block, { capture: true });
      window.removeEventListener("click", click, true);
    };
  }, [finished, ready, s]);

  // 아래가 가려지면 말풍선은 위로
  const top = !!box && box.y + box.h > innerHeight - 220;

  return (
    <div className="pointer-events-none fixed inset-0 z-[200]" aria-live="polite">
      {/* 어둡게 + 구멍 */}
      {box && !finished ? (
        <div
          className="absolute rounded-xl ring-2 ring-white transition-all duration-200"
          style={{ left: box.x, top: box.y, width: box.w, height: box.h, boxShadow: "0 0 0 9999px rgba(15,23,42,.55)" }}
        />
      ) : (
        <div className="absolute inset-0 bg-slate-900/55" />
      )}

      <div
        data-tour-ui
        role="dialog"
        aria-label={`${tour.name} 연습`}
        className={`pointer-events-auto absolute inset-x-3 mx-auto max-w-md rounded-2xl bg-white p-4 shadow-xl ${top ? "top-3" : "bottom-3"}`}
      >
        {error ? (
          <>
            <p className="text-sm text-neutral-700">{error}</p>
            <div className="mt-3 flex justify-end">
              <button type="button" onClick={onEnd} className="rounded-lg bg-ink px-4 py-2 text-sm text-white">
                닫기
              </button>
            </div>
          </>
        ) : finished ? (
          <>
            <p className="text-xs text-neutral-500">
              {total} / {total} · {tour.name} 끝
            </p>
            <h2 className="mt-1 text-base font-semibold">{tour.done.title}</h2>
            <p className="mt-0.5 text-sm text-neutral-600">{tour.done.sub}</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={onAgain}
                className="flex-1 rounded-lg py-2.5 text-sm text-neutral-600 hover:bg-neutral-100"
              >
                다시 하기
              </button>
              <button type="button" onClick={onList} className="flex-1 rounded-xl bg-neutral-100 py-2.5 text-sm text-neutral-700 hover:bg-neutral-200">
                다른 연습 보기
              </button>
              <button type="button" onClick={onEnd} className="flex-1 rounded-lg bg-ink py-2.5 text-sm text-white hover:bg-ink-soft">
                {endLabel ?? "닫기"}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-neutral-500">
                {tour.name} · {step + 1} / {total}
              </p>
              <button type="button" onClick={onEnd} className="rounded-lg px-2 py-1 text-xs text-neutral-500 hover:bg-neutral-100">
                건너뛰기
              </button>
            </div>
            <div className="mt-1.5 flex gap-1" aria-hidden>
              {tour.steps.map((_, i) => (
                <span key={i} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-ink" : "bg-neutral-200"}`} />
              ))}
            </div>
            <h2 className="mt-2.5 text-base font-semibold">{s.title}</h2>
            {s.sub && <p className="mt-0.5 text-sm text-neutral-600">{s.sub}</p>}
            {s.fill && box && !inMenu && (
              <button type="button" onClick={() => fillIn(targets.current, s.fill!)} className="mt-2 min-h-11 rounded-lg border border-neutral-300 px-3 text-sm text-neutral-700 hover:bg-neutral-100">
                예시 링크 넣기
              </button>
            )}
            {stuck && !box ? (
              <>
                <p className="mt-2 text-xs text-neutral-500">다음에 누를 곳을 찾지 못했어요.</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={onEnd} className="min-h-11 flex-1 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100">
                    그만하기
                  </button>
                  <button type="button" onClick={onAgain} className="min-h-11 flex-1 rounded-lg bg-ink text-sm text-white hover:bg-ink-soft">
                    다시 시도
                  </button>
                </div>
              </>
            ) : (
              // 그냥 누르는 단계의 "밝게 표시된 곳을 눌러 주세요"는 뺐어요 (검토 · 사용자, D275). 무엇을 할지 다를 때만 한 줄
              (inMenu || !ready || !box || s.type || s.sent || s.hold) && (
                <p className="mt-2 text-xs text-neutral-500">{inMenu ? "메뉴 안에 있어요. 밝게 표시된 메뉴를 먼저 눌러 주세요." : !ready ? "연습할 예시 프로젝트를 만들고 있어요. 처음 한 번은 20초쯤 걸릴 수 있어요…" : !box ? "다음 단계를 불러오고 있어요…" : s.type || s.sent ? "밝게 표시된 칸에 써 주세요." : "밝게 표시된 자료를 꾹 눌러 주세요."}</p>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}
