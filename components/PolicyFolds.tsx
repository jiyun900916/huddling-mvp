"use client";
// 🧾 약관 · 개인정보의 세부 내용: 접힌 글을 한 번에 펼치고 접어요 (D391). 인쇄할 때는 모두 펼쳐요
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BTN_TEXT_SM } from "./ui";

export default function PolicyFolds({ title, children }: { title: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [all, setAll] = useState(false);
  const items = () => [...(box.current?.querySelectorAll("details") ?? [])];
  useEffect(() => {
    const el = box.current;
    const sync = () => setAll(items().every((d) => d.open));
    el?.addEventListener("toggle", sync, true); // toggle은 위로 올라오지 않아서 내려가는 길에 받아요
    let was: HTMLDetailsElement[] = [];
    const before = () => { was = items().filter((d) => !d.open); was.forEach((d) => (d.open = true)); };
    const after = () => was.forEach((d) => (d.open = false));
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => { el?.removeEventListener("toggle", sync, true); window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", after); };
  }, []);
  return (
    <section aria-labelledby="policy-more" className="mt-14">
      <div className="flex items-center justify-between gap-4 border-b border-default pb-2">
        <h2 id="policy-more" className="text-h3 text-primary">{title}</h2>
        <button type="button" onClick={() => items().forEach((d) => (d.open = !all))} className={`${BTN_TEXT_SM} shrink-0`}>{all ? "전체 접기" : "전체 펼치기"}</button>
      </div>
      <div ref={box}>{children}</div>
    </section>
  );
}
