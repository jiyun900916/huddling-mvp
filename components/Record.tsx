"use client";
/**
 * 📊 이용 기록 (D333)
 * 1. 방문자 수: Vercel Web Analytics. 주소에서 프로젝트 번호를 빼고 보내요
 * 2. 버튼 횟수: 정해 둔 이름(lib/tapNames.ts)과 숫자만 모아서 /api/taps로
 *    몇 명이 어디까지 왔는지도 여기로 (D358, lib/steps.ts): 번호 없이 처음 닿았을 때만 +1
 *    홍보 링크로 왔으면 채널 이름도 하루 한 번 (D399, lib/channels.ts)
 * 3. 누른 곳 그림(Clarity): 허용한 사람만, 내 프로젝트가 없는 홈에서만. 다른 화면으로 가면 멈춰요
 *    글자 · 주소 · 그림 주소는 <body data-clarity-mask>로 가리고, 대문의 고정된 글만 보여요
 */
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cameFrom } from "@/lib/channels";
import { CLARITY_ID, counting, onRecordChange, recordChoice, setRecordChoice } from "@/lib/record";
import { firstToday, openToday, reach, reached, usedDays, type Step } from "@/lib/steps";
import { listDrawers, listPicks, onStoreChange } from "@/lib/store";
import { tapName, tapScreen } from "@/lib/tapNames";
import { MADE_KEY } from "./ResetDialog";
import { isMine } from "./sampleDrawer";
import { BTN_MAIN_SM, BTN_SUB_SM, BTN_TEXT_SM } from "./ui";

type Clarity = ((...a: unknown[]) => void) & { q?: unknown[] };
declare global {
  interface Window {
    clarity?: Clarity;
  }
}

const device = () => (window.matchMedia("(pointer: coarse)").matches ? "폰" : "PC");
const beacon = (screen: string, more: object) => void navigator.sendBeacon("/api/taps", JSON.stringify({ screen, device: device(), ...more }));

const hideId = (e: BeforeSendEvent) => {
  if (!counting()) return null;
  const u = new URL(e.url);
  return { ...e, url: u.origin + u.pathname.replace(/^\/drawer\/[^/]+/, "/drawer") };
};

function startClarity() {
  if (window.clarity) return;
  const c: Clarity = (...a) => void (c.q = c.q ?? []).push(a);
  window.clarity = c;
  c("consentv2", { ad_Storage: "denied", analytics_Storage: "granted" });
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.clarity.ms/tag/${CLARITY_ID}`;
  document.head.appendChild(s);
}

export default function Record() {
  const path = usePathname();
  const view = useSearchParams().get("view");
  const screen = tapScreen(path, view);
  const choice = useSyncExternalStore(onRecordChange, recordChoice, () => null);

  // 내 프로젝트가 없는 홈인지. 확인하기 전에는 아니라고 봐요
  const [noMine, setNoMine] = useState(false);
  useEffect(() => {
    if (!CLARITY_ID) return;
    let alive = true;
    const load = () =>
      void listDrawers()
        .then((d) => alive && setNoMine(!d.some(isMine) && localStorage.getItem(MADE_KEY) !== "1"))
        .catch(() => alive && setNoMine(false));
    load();
    const off = onStoreChange(load);
    return () => {
      alive = false;
      off();
    };
  }, []);
  const open = !!CLARITY_ID && path === "/" && noMine;

  const ran = useRef(false);
  useEffect(() => {
    if (open && choice === "yes" && !ran.current) {
      ran.current = true;
      startClarity();
    } else if (ran.current && (!open || choice !== "yes")) window.clarity?.("stop"); // 다시 켜는 건 새로 열 때
  }, [open, choice]);

  // 🪜 어디까지 왔는지 (D358): 열 때 · 내 프로젝트가 생겼을 때 · 화면을 떠날 때 살펴봐요
  const at = useRef(screen);
  useEffect(() => {
    at.current = screen;
  }, [screen]);
  useEffect(() => {
    let timer = 0;
    let asked = false; // 채널은 이 페이지를 연 뒤 한 번만 봐요
    const look = async () => {
      if (!counting()) return;
      if (document.visibilityState === "visible") { // 밤새 열어 둔 창을 닫기만 한 것은 다시 온 게 아니에요
        const { steps, today } = openToday();
        if (today) beacon(at.current, { steps, today });
        const from = asked ? null : cameFrom();
        asked = true;
        if (from && firstToday(`유입 · ${from}`)) beacon(at.current, { from });
      }
      if (reached("사용자")) return;
      const mine = new Set((await listDrawers()).filter(isMine).map((d) => d.id));
      if (!mine.size) return;
      const got: Step[] = reach("시작함") ? ["시작함"] : [];
      if (usedDays(await listPicks(), mine) > 1 && reach("사용자")) got.push("사용자");
      if (got.length) beacon(at.current, { steps: got });
    };
    const safe = () => void look().catch(() => {}); // 못 세도 쓰는 데는 지장 없어요
    const soon = () => {
      if (reached("시작함")) return; // 시작한 뒤에는 열 때와 떠날 때만 봐요
      clearTimeout(timer);
      timer = window.setTimeout(safe, 2000);
    };
    safe();
    const off = onStoreChange(soon);
    document.addEventListener("visibilitychange", safe);
    return () => {
      off();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", safe);
    };
  }, []);

  // 👆 버튼 횟수: 모아 두었다가 20초마다 · 화면을 떠날 때 한 번에
  useEffect(() => {
    let taps: Record<string, number> = {};
    let people: string[] = [];
    const send = () => {
      if (!Object.keys(taps).length) return;
      beacon(screen, { taps, people });
      taps = {};
      people = [];
    };
    const onClick = (e: MouseEvent) => {
      if (!counting()) return;
      const el = (e.target as Element | null)?.closest?.("button, a, [role=button], [role=tab], [role=menuitem]");
      if (!el) return;
      const name = tapName(el.getAttribute("aria-label") || el.textContent || "");
      taps[name] = (taps[name] ?? 0) + 1;
      if (firstToday(name)) people.push(name);
      if ((screen === "프로젝트 자료" || screen === "보드" || screen === "일정") && reach("써 봄")) beacon(screen, { steps: ["써 봄"] });
    };
    const onHide = () => document.visibilityState === "hidden" && send();
    document.addEventListener("click", onClick, true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", send);
    const t = setInterval(send, 20_000);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", send);
      clearInterval(t);
      send();
    };
  }, [screen]);

  return (
    <>
      <Analytics beforeSend={hideId} />
      {open && choice === null && <RecordAsk />}
    </>
  );
}

/** 처음 한 번 묻는 칸. 화면을 막지 않고, 답하지 않아도 그대로 쓸 수 있어요 */
export function RecordAsk() {
  return (
    <section
      aria-label="화면 기록 허용"
      data-ask="2"
      data-hush
      className="fixed inset-x-3 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-md flex-col gap-3 rounded-2xl border border-default bg-surface p-4 shadow-lg lg:bottom-6"
    >
      <p className="text-ui text-primary break-keep">
        어디에서 헷갈리는지 알 수 있게, 홈과 소개에서 누른 곳을 기록해도 될까요? 내 자료와 입력한 글은 기록하지 않아요.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setRecordChoice("yes")} className={BTN_SUB_SM}>기록 허용</button>
        <button type="button" onClick={() => setRecordChoice("no")} className={BTN_SUB_SM}>허용 안 함</button>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- 도움말은 새로 열 때 떠요 (Remote.tsx) */}
        <a href="/?help=faq" className={BTN_TEXT_SM}>자세히</a>
      </div>
    </section>
  );
}

/** 도움말 답 안의 설정: 언제든 바꿀 수 있어요 */
export function RecordSetting() {
  const choice = useSyncExternalStore(onRecordChange, recordChoice, () => null);
  const off = choice === "no";
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span role="status">{off ? "지금은 아무것도 기록하지 않아요." : choice === "yes" ? "지금은 화면 기록까지 허용했어요." : "지금은 방문, 버튼 횟수, 쓰는 단계만 세요."}</span>
      <button type="button" onClick={() => setRecordChoice(off ? "yes" : "no")} className={off ? BTN_MAIN_SM : BTN_SUB_SM}>
        {off ? "기록 허용" : "기록 끄기"}
      </button>
    </div>
  );
}
