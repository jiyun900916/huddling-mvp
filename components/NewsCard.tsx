"use client";

// 📣 새 기능 알림 (2026-12-27 사용자): 쓰던 사람이 배포 뒤 처음 들어오면 한 번 알리고, [써 보기]로 따라 하기를 바로 시작해요
// - 처음 온 사람에게는 안 떠요 (모두 새 기능이라 알릴 것이 없어요). 화면을 막지 않고, 닫거나 써 보면 다시 안 떠요
// - 보드에서는 도구 막대를 가리지 않게 안 떠요. 홈이나 자료 화면에서 보여요
import { usePathname, useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import CloseX from "./CloseX";
import { NEWS } from "./news";
import { BTN_SUB_SM } from "./ui";

const KEY = "repick:news"; // 마지막으로 본 소식의 id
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
let fresh: boolean | null = null; // 이번 방문에 보여 줄까요
const ears = new Set<() => void>();
const hear = (f: () => void) => (ears.add(f), () => void ears.delete(f));
function saw() {
  fresh = false;
  try {
    if (now) localStorage.setItem(KEY, now.id);
  } catch {}
  ears.forEach((f) => f());
}
/** 다른 부품이 기록을 남기기 전에 한 번만 봐요: 남은 기록이 하나라도 있으면 쓰던 사람 */
function check() {
  if (fresh !== null) return fresh;
  try {
    const used = Object.keys(localStorage).some((k) => /^repick[-:.]/.test(k));
    fresh = !!now && used && localStorage.getItem(KEY) !== now?.id && !navigator.webdriver;
    if (!used) localStorage.setItem(KEY, NEWS[0].id); // 처음 온 사람: 지금까지의 소식은 본 것으로
  } catch {
    fresh = false;
  }
  return fresh;
}
if (typeof window !== "undefined") check(); // 파일을 읽자마자: 화면이 그려진 뒤면 다른 부품의 기록이 섞여요
/** 알림이 떠 있는 동안 다른 묻는 칸은 기다려요 (Record.tsx) */
export const useNews = () => useSyncExternalStore(hear, check, () => false);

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
      <div className="flex items-center gap-2">
        <p role="status" className="min-w-0 flex-1 text-sm font-semibold text-link">새로운 기능이 업데이트됐어요</p>
        <CloseX onClose={saw} className="-my-1 -mr-1 pointer-coarse:h-11 pointer-coarse:w-11" />
      </div>
      <div className="flex items-center gap-4">
        {now.pics && (
          <span aria-hidden className="flex shrink-0 gap-2">
            {now.pics.map((src) => (
              // eslint-disable-next-line @next/next/no-img-element -- 작은 꾸밈 그림
              <img key={src} src={src} alt="" className="h-20 w-16 rounded-lg border border-default object-cover object-right" />
            ))}
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <h2 className="text-ui font-semibold text-primary">{now.title}</h2>
          <p className="break-keep text-sm text-secondary">{now.text}</p>
        </div>
      </div>
      {/* 따라 하기는 새로 열 때 시작돼요 (Remote.tsx) */}
      <a href={`/?tour=${now.tour}`} onClick={saw} className={`${BTN_SUB_SM} w-full`}>
        써 보기
      </a>
    </section>
  );
}
