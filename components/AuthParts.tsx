"use client";

// 🔑 가입 · 로그인 화면의 부품 (D350): 방법 버튼 · 이메일 칸 · 비밀번호 칸 · 동의 목록
import { useId, useState } from "react";
import Icon from "./Icon";
import { BTN_SUB_LG, BTN_SUB_SM, INPUT } from "./ui";
import { fixEmail } from "@/lib/email";

export type Way = "google" | "kakao" | "email";
export const WAY_NAME: Record<Way, string> = { google: "Google", kakao: "카카오", email: "이메일" };
export const LINK = "rounded-sm font-semibold text-link underline underline-offset-4 inline-flex min-h-11 items-center";

const Google = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true" className="size-5 shrink-0">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 32 47 24.6z" />
    <path fill="#FBBC05" d="M10.5 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-8-6.2C1 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z" />
  </svg>
);
const Kakao = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-5 shrink-0">
    <path d="M12 3C6.5 3 2 6.5 2 10.8c0 2.8 1.9 5.2 4.7 6.6l-1 3.6c-.1.4.3.7.6.4l4.3-2.8c.5 0 .9.1 1.4.1 5.5 0 10-3.5 10-7.9S17.5 3 12 3z" />
  </svg>
);

const ALL: Way[] = ["google", "kakao", "email"];
/** Google · 카카오 · 이메일 버튼. ways = 서버에 켜 둔 방법 (null이면 물어보는 중), last = 이 기기에서 지난번에 쓴 방법 */
export function WayButtons({ verb, ways = ALL, last, onPick }: { verb: string; ways?: Way[] | null; last?: Way | null; onPick: (w: Way) => void }) {
  if (!ways) return <div role="status" className="grid h-12 place-items-center text-ui text-tertiary lg:h-[52px]">불러오는 중</div>;
  return (
    <div className="grid gap-2.5">
      {ways.map((w) => (
        <button key={w} type="button" onClick={() => onPick(w)} className={`${BTN_SUB_LG} relative w-full lg:h-[52px]! ${w === "kakao" ? "border-transparent! bg-kakao! text-on-kakao! enabled:hover:bg-kakao-hover!" : ""}`}>
          {w === "google" ? <Google /> : w === "kakao" ? <Kakao /> : <Icon name="mail" className="text-xl" />}
          {WAY_NAME[w]}로 {verb}
          {last === w && <span className="absolute -top-4 right-3 rounded-full bg-blue-800 px-2.5 py-0.5 text-xs font-semibold text-on-action">지난번에 쓴 방법</span>}
        </button>
      ))}
    </div>
  );
}

const LABEL = "mb-1.5 block text-body font-semibold text-primary";
const HINT = "mt-1.5 text-caption";

/** 이메일 칸 + 흔한 오타 묻기. kept = [그대로 쓸게요]를 누른 주소 */
export function EmailField({ value, onChange, error, hint, kept, onKeep }: { value: string; onChange: (v: string) => void; error?: string; hint?: string; kept: string; onKeep: (v: string) => void }) {
  const id = useId();
  const fix = value !== kept ? fixEmail(value) : null;
  const back = () => document.getElementById(id)?.focus();
  return (
    <div>
      <label htmlFor={id} className={LABEL}>이메일</label>
      <input id={id} data-email type="email" name="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} placeholder="name@example.com" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error || undefined} aria-describedby={error || hint ? `${id}-h` : undefined} className={INPUT} />
      {(error || hint) && <p id={`${id}-h`} className={`${HINT} ${error ? "text-error" : "text-tertiary"}`}>{error || hint}</p>}
      <div role="status">
        {fix && (
          <div data-fix className="mt-2.5 rounded-xl bg-info p-3.5 text-body text-primary">
            <p className="[overflow-wrap:anywhere]"><b className="font-semibold">{fix}</b> 아닌가요?</p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button type="button" className={`${BTN_SUB_SM} h-11!`} onClick={() => { onChange(fix); back(); }}>네, 고칠게요</button>
              <button type="button" className={`${BTN_SUB_SM} h-11!`} onClick={() => { onKeep(value); back(); }}>그대로 쓸게요</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** 비밀번호 칸 + [보기]. 두 번 적게 하지 않고 눈으로 확인해요 */
export function PasswordField({ label = "비밀번호", value, onChange, error, hint, ok, isNew }: { label?: string; value: string; onChange: (v: string) => void; error?: string; hint?: string; ok?: string; isNew?: boolean }) {
  const id = useId();
  const [show, setShow] = useState(false);
  const note = error || ok || hint;
  return (
    <div>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <div className="relative">
        <input id={id} type={show ? "text" : "password"} name="password" autoComplete={isNew ? "new-password" : "current-password"} autoCapitalize="none" spellCheck={false} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error || undefined} aria-describedby={note ? `${id}-h` : undefined} className={`${INPUT} pr-20!`} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? "비밀번호 숨기기" : "비밀번호 보기"} className="absolute inset-y-0 right-0 min-w-11 rounded-lg px-3 text-ui font-semibold text-secondary hover:text-primary">{show ? "숨기기" : "보기"}</button>
      </div>
      {note && <p id={`${id}-h`} className={`${HINT} ${error ? "text-error" : ok ? "text-success" : "text-tertiary"}`}>{note}</p>}
    </div>
  );
}

export type Agree = { age: boolean; terms: boolean; privacy: boolean; news: boolean };
export const NO_AGREE: Agree = { age: false, terms: false, privacy: false, news: false };
export const agreedAll = (a: Agree) => a.age && a.terms && a.privacy;

// 가입 화면의 짧은 글. 전체 글은 lib/policy.ts (D391)
const ROWS: { key: keyof Agree; name: string; need: boolean; hint?: string; more?: string[]; full?: string }[] = [
  { key: "age", name: "만 14세 이상이에요", need: true },
  { key: "terms", name: "이용약관", need: true, full: "/terms", more: ["담은 자료는 이 브라우저에만 저장돼요. 중요한 자료는 백업해 주세요.", "담은 사진과 글의 권리는 원래 주인에게 있어요.", "무료 서비스라 바뀌거나 멈출 수 있어요."] },
  { key: "privacy", name: "개인정보 수집 · 이용", need: true, hint: "이메일을 로그인과 계정 안내에만 써요.", full: "/privacy", more: ["수집 항목: 이메일, 비밀번호, 만 14세 이상 확인, 약관 동의 일시, IP 주소, 브라우저 정보", "이용 목적: 로그인, 이메일 인증, 비밀번호 재설정, 주요 안내", "보유기간: 회원 탈퇴 시까지", "동의하지 않으면 가입할 수 없지만, 로그인 없이 쓸 수 있어요."] },
  { key: "news", name: "새 기능 소식 받기", need: false, hint: "가끔 이메일로 보내요. 내 프로필에서 언제든 꺼요." },
];
export const BOX = "size-[22px] shrink-0 cursor-pointer accent-selected";

/** 동의 목록: 모두 동의 + 하나씩. 선택은 안 눌러도 가입돼요 */
export function AgreeList({ value, onChange, error }: { value: Agree; onChange: (a: Agree) => void; error?: string }) {
  const id = useId();
  const [open, setOpen] = useState<keyof Agree | null>(null);
  const all = agreedAll(value) && value.news;
  return (
    <fieldset aria-describedby={error ? `${id}-e` : undefined} className="border-t border-default pt-2">
      <legend className="sr-only">동의</legend>
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-body font-bold">
        <input type="checkbox" className={BOX} checked={all} onChange={() => onChange({ age: !all, terms: !all, privacy: !all, news: !all })} />
        모두 동의해요
      </label>
      {ROWS.map((r) => (
        <div key={r.key}>
          <div className="flex items-center gap-2">
            <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-body">
              <input type="checkbox" data-need={r.need || undefined} className={BOX} checked={value[r.key]} onChange={(e) => onChange({ ...value, [r.key]: e.target.checked })} aria-describedby={r.hint ? `${id}-${r.key}` : undefined} aria-invalid={(!!error && r.need && !value[r.key]) || undefined} />
              <span><span className={`mr-1 font-semibold ${r.need ? "text-link" : "text-tertiary"}`}>{r.need ? "필수" : "선택"}</span>{r.name}</span>
            </label>
            {r.more && (
              <button type="button" aria-expanded={open === r.key} aria-controls={`${id}-${r.key}-more`} aria-label={`${r.name} ${open === r.key ? "접기" : "보기"}`} onClick={() => setOpen(open === r.key ? null : r.key)} className="min-h-11 min-w-11 shrink-0 rounded-sm text-right text-caption font-medium text-secondary underline underline-offset-4 hover:text-primary">
                {open === r.key ? "접기" : "보기"}
              </button>
            )}
          </div>
          {r.hint && <p id={`${id}-${r.key}`} className="-mt-1.5 mb-1.5 pl-8 text-caption text-tertiary">{r.hint}</p>}
          {r.more && (
            <div id={`${id}-${r.key}-more`} hidden={open !== r.key} className="mb-2 rounded-xl bg-info p-3.5 text-ui text-secondary">
              <ul className="grid list-disc gap-1 pl-4">{r.more.map((t) => <li key={t}>{t}</li>)}</ul>
              {r.full && <a href={r.full} target="_blank" rel="noopener noreferrer" className={LINK}>전체 보기<span className="sr-only"> ({r.name}, 새 창)</span></a>}
            </div>
          )}
        </div>
      ))}
      {error && <p id={`${id}-e`} role="alert" className={`${HINT} text-error`}>{error}</p>}
    </fieldset>
  );
}
