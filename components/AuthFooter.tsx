"use client";

// 🧾 가입 · 로그인 화면 맨 아래: 약관 · 개인정보 · 문의 (D352)
import { useEffect, useState } from "react";
import { CONTACT_FORM_URL } from "@/lib/links";
import { POLICY } from "./AuthParts";
import CloseX from "./CloseX";
import { useDialog } from "./useDialog";

type Kind = keyof typeof POLICY;
const ITEM = "inline-flex min-h-11 items-center px-2 hover:text-primary hover:underline";

function Policy({ kind, onClose }: { kind: Kind; onClose: () => void }) {
  const box = useDialog<HTMLDivElement>();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="dim-in fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-5" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="policy-title" className="rise-in max-h-[80dvh] w-full overflow-y-auto rounded-t-2xl bg-surface p-5 shadow-lg sm:max-w-[440px] sm:rounded-2xl">
        <div className="flex items-center justify-between"><h2 id="policy-title" className="text-title">{POLICY[kind].title}</h2><CloseX onClose={onClose} className="pointer-coarse:size-11!" /></div>
        <ul className="mt-3 grid list-disc gap-2 pl-5 text-body text-secondary">{POLICY[kind].rows.map((t) => <li key={t}>{t}</li>)}</ul>
      </div>
    </div>
  );
}

export default function AuthFooter() {
  const [open, setOpen] = useState<Kind | null>(null);
  return (
    <footer className="flex flex-wrap items-center justify-center gap-x-2 px-5 pb-4 text-caption text-tertiary lg:pb-6">
      <button type="button" onClick={() => setOpen("terms")} className={ITEM}>이용약관</button>
      <button type="button" onClick={() => setOpen("privacy")} className={`${ITEM} font-semibold`}>개인정보 처리방침</button>
      <a href={CONTACT_FORM_URL} target="_blank" rel="noopener noreferrer" className={ITEM}>문의하기<span className="sr-only"> (새 창)</span></a>
      <span className="px-2">© 2026 Repick</span>
      {open && <Policy kind={open} onClose={() => setOpen(null)} />}
    </footer>
  );
}
