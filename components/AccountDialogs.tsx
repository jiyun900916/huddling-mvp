"use client";
// 🔐 내 프로필의 두 창 (D390): 비밀번호 바꾸기 · 회원 탈퇴. 둘 다 지금 비밀번호를 먼저 확인해요

import Link from "next/link";
import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { BOX, LINK, PasswordField } from "./AuthParts";
import CloseX from "./CloseX";
import { BTN_DANGER, BTN_MAIN, BTN_TEXT } from "./ui";
import { useDialog } from "./useDialog";
import { isGoodPassword } from "@/lib/email";
import { auth, type AuthFail, type Me } from "@/lib/login";

const WHY: Partial<Record<AuthFail, string>> = {
  many: "너무 여러 번 했어요. 잠시 뒤에 다시 해 주세요.",
  out: "로그인이 풀렸어요. 다시 로그인해 주세요.",
};
const say = (why: AuthFail) => WHY[why] ?? "연결하지 못했어요. 잠시 뒤에 다시 해 주세요.";

function Frame({ title, alert, busy, onClose, onSubmit, children, foot }: { title: string; alert?: boolean; busy: boolean; onClose: () => void; onSubmit: () => void; children: ReactNode; foot: ReactNode }) {
  const box = useDialog<HTMLFormElement>();
  const id = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-5" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form ref={box} noValidate method="post" role={alert ? "alertdialog" : "dialog"} aria-modal="true" aria-labelledby={id} onSubmit={(e: FormEvent) => { e.preventDefault(); if (!busy) onSubmit(); }} className="max-h-full w-full max-w-[420px] overflow-y-auto rounded-2xl bg-surface p-6 text-body text-primary shadow-xl max-sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <h2 id={id} className="text-title">{title}</h2>
          <CloseX onClose={() => { if (!busy) onClose(); }} className="-mr-2 -mt-2" />
        </div>
        {children}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={onClose} className={BTN_TEXT}>취소</button>
          {foot}
        </div>
      </form>
    </div>
  );
}

const toFirstBad = () => requestAnimationFrame(() => document.querySelector<HTMLElement>('form[aria-modal] [aria-invalid="true"]')?.focus());

export function PasswordDialog({ email, onDone, onClose }: { email: string; onDone: () => void; onClose: () => void }) {
  const [now, setNow] = useState("");
  const [next, setNext] = useState("");
  const [bad, setBad] = useState<{ now?: string; next?: string }>({});
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async () => {
    const b: typeof bad = {};
    if (!now) b.now = "지금 비밀번호를 적어 주세요.";
    if (!isGoodPassword(next)) b.next = "10자 이상, 영문과 숫자를 함께 써 주세요.";
    else if (now === next) b.next = "지금 쓰는 비밀번호와 같아요. 새 비밀번호를 적어 주세요.";
    setBad(b); setFail("");
    if (b.now || b.next) return void toFirstBad();
    setBusy(true);
    const why = await auth("change", { password: now, next });
    setBusy(false);
    if (!why) return onDone();
    if (why === "wrong") setBad({ now: "비밀번호가 맞지 않아요." });
    else if (why === "same" || why === "weak") setBad({ next: why === "same" ? "지금 쓰는 비밀번호와 같아요. 새 비밀번호를 적어 주세요." : "더 어려운 비밀번호로 정해 주세요." });
    else return setFail(say(why));
    toFirstBad();
  };
  return (
    <Frame title="비밀번호 바꾸기" busy={busy} onClose={onClose} onSubmit={() => void run()} foot={<button disabled={busy} aria-busy={busy} className={BTN_MAIN}>{busy ? "바꾸는 중" : "바꾸기"}</button>}>
      <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
      <div className="mt-4"><PasswordField label="지금 비밀번호" value={now} onChange={(v) => { setNow(v); setBad((x) => ({ ...x, now: undefined })); }} error={bad.now} /></div>
      <Link href="/login?step=forgot" className={`${LINK} text-ui`}>비밀번호를 잊었어요</Link>
      <div className="mt-2"><PasswordField isNew label="새 비밀번호" value={next} onChange={(v) => { setNext(v); setBad((x) => ({ ...x, next: undefined })); }} error={bad.next} hint="10자 이상, 영문과 숫자를 함께 써요." ok={isGoodPassword(next) ? "쓸 수 있는 비밀번호예요." : undefined} /></div>
      <p role="alert" className="mt-2 text-caption text-error empty:hidden">{fail}</p>
    </Frame>
  );
}

const ROW = "flex gap-3 py-3 max-[359px]:flex-col max-[359px]:gap-0.5";

export function LeaveDialog({ who, onDone, onClose }: { who: Me; onDone: () => void; onClose: () => void }) {
  const byMail = who.ways.includes("email");
  const [pw, setPw] = useState("");
  const [sure, setSure] = useState(false);
  const [bad, setBad] = useState("");
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!sure || (byMail && !pw)) return;
    setBad(""); setFail(""); setBusy(true);
    const why = await auth("leave", { password: pw });
    setBusy(false);
    if (!why) return onDone();
    if (why !== "wrong") return setFail(say(why));
    setBad("비밀번호가 맞지 않아요.");
    toFirstBad();
  };
  return (
    <Frame alert title="회원 탈퇴할까요?" busy={busy} onClose={onClose} onSubmit={() => void run()} foot={<button disabled={busy || !sure || (byMail && !pw)} aria-busy={busy} className={BTN_DANGER}>{busy ? "탈퇴하는 중" : "탈퇴하기"}</button>}>
      <dl className="mt-2 divide-y divide-subtle">
        <div className={ROW}><dt className="w-20 shrink-0 font-semibold">지워져요</dt><dd className="text-secondary">계정, 이메일, 소식 받기 설정</dd></div>
        <div className={ROW}><dt className="w-20 shrink-0 font-semibold">남아 있어요</dt><dd className="text-secondary">이 브라우저의 프로젝트, 자료, 보드<span className="mt-1 block text-caption text-tertiary">공용 PC라면 [설정 · 백업]의 [처음 상태로 초기화]로 지워 주세요.</span></dd></div>
      </dl>
      {byMail && (
        <div className="mt-2">
          <input type="hidden" name="username" autoComplete="username" value={who.email} readOnly />
          <PasswordField value={pw} onChange={(v) => { setPw(v); setBad(""); }} error={bad} hint="본인인지 확인해요." />
        </div>
      )}
      <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2.5"><input type="checkbox" className={BOX} checked={sure} onChange={(e) => setSure(e.target.checked)} />되돌릴 수 없는 걸 확인했어요</label>
      <p role="alert" className="mt-1 text-caption text-error empty:hidden">{fail}</p>
    </Frame>
  );
}
