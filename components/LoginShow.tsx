"use client";

// 🎞️ 가입 · 로그인 화면 왼쪽 (PC에서만): 리픽 실제 화면 넷이 차례로 바뀌어요 (D352, 시안 E)
// 사진은 tests/browser/loginshots.mjs가 예시 프로젝트를 열어 찍은 것 (public/signup). 화면이 크게 바뀌면 다시 찍어요
import { useEffect, useState } from "react";

const HOLD = 4800; // 한 화면을 보여 주는 시간
const SCENES = [
  { f: "items", name: "자료", text: "사진과 문서를 프로젝트별로 모아요" },
  { f: "find", name: "검색", text: "기억나는 말 하나로 찾아요" },
  { f: "board", name: "보드", text: "골라서 한 장으로 정리하고 공유해요" },
  { f: "cal", name: "일정", text: "할 일과 진행 상황을 함께 봐요" },
];

export default function LoginShow() {
  const [at, setAt] = useState(0);
  const [run, setRun] = useState(false);
  const [typing, setTyping] = useState(false); // 적는 동안에는 옆에서 움직이지 않게
  useEffect(() => {
    const t = setTimeout(() => setRun(!matchMedia("(prefers-reduced-motion: reduce)").matches), 0);
    const look = () => setTyping(!!document.activeElement?.matches("main input:not([type=checkbox])"));
    const later = () => setTimeout(look, 0);
    document.addEventListener("focusin", look);
    document.addEventListener("focusout", later);
    return () => { clearTimeout(t); document.removeEventListener("focusin", look); document.removeEventListener("focusout", later); };
  }, []);
  useEffect(() => {
    if (!run || typing) return;
    const t = setTimeout(() => setAt((n) => (n + 1) % SCENES.length), HOLD);
    return () => clearTimeout(t);
  }, [run, typing, at]);

  return (
    <section aria-label="리픽 주요 기능" data-show={at} className="flex flex-1 flex-col items-center justify-center">
      <p className="text-center text-[2.125rem] font-bold leading-[1.35] tracking-[-0.04em] break-keep">흩어진 자료, 한곳에</p>
      <p key={at} className="soft-in mt-2 text-center text-body-lg text-secondary break-keep">{SCENES[at].text}</p>
      <div className="mt-6 flex items-center gap-1">
        {SCENES.map((s, i) => (
          <button key={s.f} type="button" aria-pressed={at === i} onClick={() => { setAt(i); setRun(false); }} className={`relative h-9 rounded-full px-3.5 text-ui pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-1 ${at === i ? "bg-surface font-semibold text-selected shadow-sm" : "text-secondary hover:text-primary"}`}>{s.name}</button>
        ))}
        <button type="button" aria-label={run ? "넘김 멈추기" : "넘김 다시 하기"} title={run ? "멈추기" : "다시 하기"} onClick={() => setRun(!run)} className="grid size-9 shrink-0 place-items-center rounded-full text-secondary hover:text-primary pointer-coarse:size-11">
          <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true">{run ? <path d="M7 5h3v14H7zM14 5h3v14h-3z" /> : <path d="M8 5l11 7-11 7z" />}</svg>
        </button>
      </div>
      <div aria-hidden="true" className="mt-7 w-full overflow-hidden rounded-2xl border border-default bg-surface shadow-lg">
        <div className="grid">
          {SCENES.map((s, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- 폰에서는 숨겨져 있어서 lazy면 받지 않아요
            <img key={s.f} src={`/signup/${s.f}.webp`} alt="" width={1680} height={1140} loading="lazy" draggable={false} className={`col-start-1 row-start-1 h-auto w-full transition-opacity duration-(--motion-show) motion-reduce:transition-none ${at === i ? "opacity-100" : "opacity-0"}`} />
          ))}
        </div>
      </div>
    </section>
  );
}
