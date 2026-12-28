"use client";

// 📣 새 소식 (D362 · 2026-12-29 사용자: "들어오자마자 하는 거로 하지 말고"): 저절로 뜨지 않아요
// - 메뉴의 [새 소식](폰은 더 보기 안)에 작은 점 → 눌러서 볼 때만 목록이 열려요. 열면 점이 없어져요
// - 쓰는 자리에는 그 버튼 옆에 "새 기능" 이름표(NewsTag) → 그 버튼을 한 번 쓰면 없어져요
// - 처음 온 사람에게는 점도 이름표도 없어요 (모두 새 기능이라 알릴 것이 없어요). [새 기능 소식]을 꺼도 없어요
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import CloseX from "./CloseX";
import { NEWS } from "./news";
import Switch from "./Switch";
import { BTN_SUB_SM } from "./ui";

const KEY = "repick:news"; // 마지막으로 본 소식의 id
const USED = "repick:news-used"; // 이름표를 더 안 붙일 소식 (써 봤거나, 전에 본 것)
const OFF = "repick:news-off"; // "1" = 점 · 이름표 안 보기
const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {}
};
const ears = new Set<() => void>();
const hear = (f: () => void) => (ears.add(f), () => void ears.delete(f));
const tell = () => ears.forEach((f) => f());
const isOff = () => get(OFF) === "1";
/** 이 화면에서 못 쓰는 기능은 빼요 (폰 세로의 창 떼기) */
const fits = () => NEWS.filter((n) => !n.wide || innerWidth >= 640);
const usedIds = () => (get(USED) ?? "").split(",");

// 다른 부품이 기록을 남기기 전에 한 번만: 남은 기록이 하나라도 있으면 쓰던 사람
if (typeof window !== "undefined")
  try {
    if (!Object.keys(localStorage).some((k) => /^repick[-:.]/.test(k))) set(KEY, NEWS[0].id); // 처음 온 사람: 지금까지의 소식은 본 것으로
    if (get(USED) === null) {
      const seen = NEWS.findIndex((n) => n.id === get(KEY));
      set(USED, NEWS.slice(seen < 0 ? 2 : seen).map((n) => n.id).join(",")); // 오래 쉬었어도 새것 둘까지만
    }
  } catch {}

const dotNow = () => {
  if (isOff()) return false;
  const seen = NEWS.findIndex((n) => n.id === get(KEY));
  return fits().some((n) => seen < 0 || NEWS.indexOf(n) < seen);
};
/** 못 본 소식이 있는지 */
export const useNewsDot = () => useSyncExternalStore(hear, dotNow, () => false);
/** 그 기능을 써 봤어요 → 이름표를 치워요 */
export function newsUsed(id: string) {
  if (usedIds().includes(id)) return;
  set(USED, [...usedIds(), id].join(","));
  tell();
}

/** 새 기능 버튼 옆 이름표. 누르는 것이 아니라서 글자만 (id = news.ts). more = 자리가 넉넉한 화면에서만 덧붙이는 말 */
export function NewsTag({ id, more }: { id: string; more?: string }) {
  const on = useSyncExternalStore(hear, () => !isOff() && NEWS.some((n) => n.id === id) && !usedIds().includes(id), () => false);
  return on ? (
    <span data-news-tag data-hush className="pointer-events-none shrink-0 whitespace-nowrap rounded-badge bg-selected px-2 py-1 text-xs font-semibold leading-[1.4] text-selected">
      새 기능{more && <span className="max-sm:hidden">{more}</span>}
    </span>
  ) : null;
}

/** R → 따라 해보기: 점 · 이름표 켜기 · 끄기. 꺼 둔 동안의 소식은 다시 켜도 몰아서 알리지 않아요 */
export function NewsSwitch() {
  const off = useSyncExternalStore(hear, isOff, () => false);
  const flip = () => {
    if (off) {
      set(KEY, NEWS[0].id);
      set(USED, NEWS.map((n) => n.id).join(","));
    }
    set(OFF, off ? null : "1");
    tell();
  };
  return (
    <Switch on={!off} onFlip={flip} className="self-start">
      새 기능 표시 {off ? "꺼짐" : "켜짐"}
    </Switch>
  );
}

const OPEN = "repick:news-open";
export const openNews = () => window.dispatchEvent(new Event(OPEN));

/** [새 소식]을 눌렀을 때 메뉴 옆(폰은 아래 탭 위)에 열리는 목록. 화면을 막지 않아요 */
export default function NewsPanel() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLElement>(null);
  const by = useRef<Element | null>(null);
  useEffect(() => {
    const go = () => {
      by.current = document.activeElement;
      setOpen((v) => !v);
      set(KEY, NEWS[0].id);
      tell();
    };
    window.addEventListener(OPEN, go);
    return () => window.removeEventListener(OPEN, go);
  }, []);
  const close = () => {
    setOpen(false);
    // 폰은 [더 보기] 판이 닫혀서 눌렀던 줄이 없어요 → 아래 탭의 [더 보기]로
    const back = by.current?.isConnected && by.current !== document.body ? by.current : document.querySelector("[data-app-tabs] > button:last-child");
    (back as HTMLElement | null)?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!open) return;
    box.current?.focus({ preventScroll: true });
    const out = (e: Event) => {
      const t = e.target as Element;
      if (!box.current?.contains(t) && !t.closest?.("[data-news-open]")) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("pointerdown", out, true);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", out, true);
      window.removeEventListener("keydown", key);
    };
  }, [open]);
  if (!open) return null;
  return (
    <section
      ref={box}
      tabIndex={-1}
      role="dialog"
      aria-labelledby="news-title"
      data-news
      className="rise-in fixed inset-x-3 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-h-[calc(100dvh-8rem)] max-w-[400px] flex-col gap-1 overflow-y-auto rounded-2xl border border-default bg-surface p-4 shadow-lg outline-none lg:inset-x-auto lg:bottom-4 lg:left-[15.5rem] lg:w-[400px]"
    >
      <div className="flex items-center justify-between">
        <h2 id="news-title" className="text-lg font-semibold text-primary">새 소식</h2>
        <CloseX onClose={close} className="-my-1 -mr-2" />
      </div>
      <ul className="flex flex-col divide-y divide-subtle">
        {fits().map((n) => (
          <li key={n.id} className="flex items-center gap-3 py-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- 미리 줄여 둔 그림 */}
            <img src={n.pic} alt={n.alt} width={420} height={220} className="h-auto w-[130px] shrink-0 rounded-lg border border-default object-cover [aspect-ratio:21/11]" />
            <div className="flex min-w-0 flex-col items-start gap-1">
              <h3 className="text-ui font-semibold text-primary">{n.title}</h3>
              <p className="break-keep text-sm text-secondary">{n.text}</p>
              {/* 따라 하기는 새로 열 때 시작돼요 (Remote.tsx) */}
              <a href={`/?tour=${n.tour}`} aria-label={`${n.title} 따라 해보기`} className={`${BTN_SUB_SM} mt-1`}>
                따라 해보기
              </a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
