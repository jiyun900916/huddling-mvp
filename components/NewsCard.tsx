"use client";

// 📣 새 기능 알림 (2026-12-27 사용자): 쓰던 사람이 배포 뒤 처음 들어오면 한 번 알려요
// - 그림만 보고 [확인]으로 끝내요. 해 보고 싶을 때만 [따라 해보기] · [소식 그만 보기]는 R → 따라 해보기에서 다시 켜요 (D356)
// - 처음 온 사람에게는 안 떠요 (모두 새 기능이라 알릴 것이 없어요). 화면을 막지 않고, 닫거나 써 보면 다시 안 떠요
// - 보드에서는 도구 막대를 가리지 않게 안 떠요. 홈이나 자료 화면에서 보여요
import { usePathname, useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { tellUser } from "./DoneAsk";
import { NEWS } from "./news";
import Switch from "./Switch";
import { BTN_SUB, BTN_TEXT, BTN_TEXT_SM } from "./ui";

const KEY = "repick:news"; // 마지막으로 본 소식의 id
const OFF = "repick:news-off"; // "1" = 소식 그만 보기
/** 못 본 소식 가운데 오래된 것부터, 한 번 들어올 때 하나씩. 오래 쉬었어도 새것 둘까지만 */
const now = (() => {
  try {
    const seen = NEWS.findIndex((n) => n.id === localStorage.getItem(KEY));
    // 이 화면에서 못 쓰는 기능은 건너뛰어요 (폰 세로의 창 떼기)
    return NEWS.slice(0, seen < 0 ? 2 : Math.min(2, seen)).filter((n) => !n.wide || innerWidth >= 640).at(-1);
  } catch {
    return undefined;
  }
})();
const isOff = () => {
  try {
    return localStorage.getItem(OFF) === "1";
  } catch {
    return false;
  }
};
let fresh: boolean | null = null; // 이번 방문에 보여 줄까요
const ears = new Set<() => void>();
const hear = (f: () => void) => (ears.add(f), () => void ears.delete(f));
function hide() {
  fresh = false;
  ears.forEach((f) => f());
}
function saw() {
  try {
    if (now) localStorage.setItem(KEY, now.id);
  } catch {}
  hide();
}
function stop() {
  try {
    localStorage.setItem(OFF, "1");
  } catch {}
  saw();
  tellUser("새 기능 소식을 껐어요. 사용 가이드 → 따라 해보기에서 켜요");
}
/** 다른 부품이 기록을 남기기 전에 한 번만 봐요: 남은 기록이 하나라도 있으면 쓰던 사람 */
function check() {
  if (fresh !== null) return fresh;
  try {
    const used = Object.keys(localStorage).some((k) => /^repick[-:.]/.test(k));
    fresh = !!now && used && !isOff() && localStorage.getItem(KEY) !== now?.id && !navigator.webdriver;
    if (!used) localStorage.setItem(KEY, NEWS[0].id); // 처음 온 사람: 지금까지의 소식은 본 것으로
  } catch {
    fresh = false;
  }
  return fresh;
}
if (typeof window !== "undefined") check(); // 파일을 읽자마자: 화면이 그려진 뒤면 다른 부품의 기록이 섞여요
/** 알림이 떠 있는 동안 다른 묻는 칸은 기다려요 (Record.tsx) */
export const useNews = () => useSyncExternalStore(hear, check, () => false);

/** R → 따라 해보기: [새 기능 소식] 켜기 · 끄기. 꺼 둔 동안의 소식은 다시 켜도 몰아서 뜨지 않아요 */
export function NewsSwitch() {
  const [off, setOff] = useState(isOff);
  const flip = () => {
    try {
      if (off) {
        localStorage.removeItem(OFF);
        localStorage.setItem(KEY, NEWS[0].id);
      } else localStorage.setItem(OFF, "1");
    } catch {}
    if (!off) hide();
    setOff(!off);
  };
  return (
    <Switch on={!off} onFlip={flip} className="self-start">
      새 기능 소식 {off ? "꺼짐" : "켜짐"}
    </Switch>
  );
}

export default function NewsCard() {
  const on = useNews();
  const path = usePathname();
  const q = useSearchParams();
  if (!on || !now || q.get("view") === "board" || q.get("tour") || q.get("help") || !(path === "/" || path.startsWith("/drawer"))) return null;
  return (
    <section
      aria-label="새 기능 소식"
      data-news
      className="fixed inset-x-3 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-[400px] flex-col gap-3 rounded-2xl border border-default bg-surface p-4 shadow-lg lg:bottom-6"
    >
      <div className="flex items-center justify-between gap-2">
        <p role="status" className="text-sm font-semibold text-link">
          새 기능<span className="sr-only">: {now.title}</span>
        </p>
        <button type="button" onClick={stop} className={`${BTN_TEXT_SM} -my-2 -mr-2`}>
          소식 그만 보기
        </button>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- 미리 줄여 둔 그림 */}
      <img src={now.pic} alt={now.alt} width={420} height={220} className="h-auto w-full rounded-xl border border-default" />
      <div>
        <h2 className="text-lg font-semibold text-primary">{now.title}</h2>
        <p className="mt-1 break-keep text-ui text-secondary">{now.text}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {/* 따라 하기는 새로 열 때 시작돼요 (Remote.tsx) */}
        <a href={`/?tour=${now.tour}`} onClick={saw} className={BTN_TEXT}>
          따라 해보기
        </a>
        <button type="button" onClick={saw} className={BTN_SUB}>
          확인
        </button>
      </div>
    </section>
  );
}
