"use client";

// 🔑 가입 · 로그인 · 비밀번호 찾기 (D350). 단계는 주소의 ?step= 에 있어서 뒤로 가기가 그대로 돼요
// ⚠️ 아직 서버가 없어요: 적은 이메일 · 비밀번호는 이 화면의 기억에만 있고 저장하거나 보내지 않아요
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AgreeList, agreedAll, EmailField, LINK, NO_AGREE, PasswordField, WAY_NAME, WayButtons, type Way } from "@/components/AuthParts";
import Icon, { type IconName } from "@/components/Icon";
import AuthFooter from "@/components/AuthFooter";
import LoginShow from "@/components/LoginShow";
import { BTN_MAIN_LG, BTN_SUB_LG, BTN_TEXT_SM } from "@/components/ui";
import { fixEmail, isGoodPassword } from "@/lib/email";
import { listDrawers, listPicks, liveBlob } from "@/lib/store";
import { isEmail } from "@/lib/types";

const STEPS = {
  start: "처음 화면", signup: "이메일로 가입", agree: "Google · 카카오 동의", verify: "가입 메일 확인", move: "자료 옮기기",
  login: "로그인", signin: "이메일로 로그인", forgot: "비밀번호 찾기", sent: "비밀번호 메일 확인", reset: "새 비밀번호", done: "바꾼 뒤", expired: "오래된 링크", end: "미리 보기 끝",
} as const;
type Step = keyof typeof STEPS;
const LAST = "repick-last-login"; // 이 기기에서 지난번에 쓴 방법 (방법 이름만, 주소는 적지 않아요)
const WRONG = "이메일이나 비밀번호가 맞지 않아요. 다시 적거나 새 비밀번호를 정해 주세요.";

type Mine = { projects: number; items: number; docs: number; pics: string[] };
/** 이 브라우저에 담아 둔 내 자료 (예시는 빼고) */
function useMine() {
  const [mine, setMine] = useState<Mine | null>(null);
  useEffect(() => {
    let alive = true;
    const urls: string[] = [];
    void Promise.all([listDrawers(), listPicks()]).then(async ([ds, ps]) => {
      const samples = new Set(ds.filter((d) => d.sample).map((d) => d.id));
      const own = ps.filter((p) => !p.drawerIds.length || p.drawerIds.some((id) => !samples.has(id)));
      for (const p of own) {
        const b = p.thumb ?? p.image;
        if (b && urls.length < 3) urls.push(URL.createObjectURL(await liveBlob(b)));
      }
      const docs = own.filter((p) => p.kind === "file").length;
      if (alive) setMine({ projects: ds.length - samples.size, items: own.length - docs, docs, pics: urls });
      else urls.forEach((u) => URL.revokeObjectURL(u));
    }).catch(() => {});
    return () => { alive = false; urls.forEach((u) => URL.revokeObjectURL(u)); };
  }, []);
  return mine;
}

/** 단계 제목: 단계가 바뀌면 여기로 초점이 와요 */
const H = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => (
    <><h1 tabIndex={-1} className="text-center text-[1.625rem] lg:text-[2rem] font-bold leading-[1.35] tracking-[-0.03em] text-primary outline-none">{children}</h1>{sub && <p className="mt-2 text-center text-body text-secondary break-keep">{sub}</p>}</>
);

export default function Login() {
  const q = useSearchParams();
  const raw = q.get("step") ?? "start";
  const step: Step = raw in STEPS ? (raw as Step) : "start";
  const by: Way = q.get("by") === "kakao" ? "kakao" : "google";
  const mine = useMine();
  const total = mine ? mine.items + mine.docs : 0;

  const [email, setEmail] = useState("");
  const [kept, setKept] = useState("");
  const [pw, setPw] = useState("");
  const [agree, setAgree] = useState(NO_AGREE);
  const [err, setErr] = useState<{ email?: string; pw?: string; agree?: string }>({});
  const [note, setNote] = useState("");
  const [last, setLast] = useState<Way | null>(null);
  const [moved, setMoved] = useState(0);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let v: string | null = null;
    try { v = localStorage.getItem(LAST); } catch {}
    void Promise.resolve().then(() => setLast(v && v in WAY_NAME ? (v as Way) : null));
  }, [step]);

  // 단계가 바뀌면 오류와 비밀번호를 바로 비워요 (그린 뒤에 비우면 새로 적은 글이 지워질 수 있어요)
  const [seen, setSeen] = useState(step);
  if (seen !== step) { setSeen(step); setErr({}); setNote(""); setPw(""); }

  // 단계가 바뀌면 제목으로 초점을 옮겨요 (화면을 읽어 주는 기기가 새 화면을 알게)
  // 그리는 것과 동시에(useLayoutEffect): 그린 뒤에 옮기면 바로 적기 시작한 글이 사라져요
  const before = useRef(step);
  useLayoutEffect(() => {
    if (before.current === step) return;
    before.current = step;
    window.scrollTo(0, 0);
    body.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [step]);

  const real = q.has("real"); // 실제처럼 보기: 미리 보기 띠를 숨겨요 (주소에 &real, 뒤로 가기로 돌아와요)
  const go = (s: Step, more = "") => window.history.pushState(null, "", `/login?step=${s}${more}${real ? "&real" : ""}`);
  const remember = (w: Way) => { try { localStorage.setItem(LAST, w); } catch {} };
  const enter = (w: Way) => { remember(w); go(total ? "move" : "end"); };

  // 자료 옮기기: 지금은 움직임만 보여 줘요 (실제로 보내지 않아요)
  useEffect(() => {
    if (step !== "move" || !total) return;
    let n = 0;
    const t = setInterval(() => { n = Math.min(total, n + Math.max(1, Math.ceil(total / 24))); setMoved(n); if (n >= total) clearInterval(t); }, 140);
    return () => { clearInterval(t); setMoved(0); };
  }, [step, total]);

  /** 보내기 전 확인: 틀린 곳이 있으면 첫 칸으로 데려가요 */
  const submit = (need: ("email" | "pw" | "agree")[], then: () => void, isNew = false) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const bad: typeof err = {};
    if (need.includes("email") && !isEmail(email.trim())) bad.email = email.trim() ? "주소를 끝까지 적었는지 확인해 주세요. 예: name@example.com" : "이메일을 적어 주세요.";
    if (need.includes("pw") && (isNew ? !isGoodPassword(pw) : !pw)) bad.pw = !pw ? "비밀번호를 적어 주세요." : "10자 이상, 영문과 숫자를 함께 써 주세요.";
    if (need.includes("agree") && !agreedAll(agree)) bad.agree = "필수 항목에 모두 동의하면 가입할 수 있어요.";
    setErr(bad);
    if (Object.keys(bad).length) return void requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    if (need.includes("email") && email !== kept && fixEmail(email)) return void form.querySelector<HTMLElement>("[data-fix] button")?.focus();
    then();
  };
  const typeEmail = (v: string) => { setEmail(v); setErr((x) => ({ ...x, email: undefined })); };
  const typePw = (v: string) => { setPw(v); setErr((x) => ({ ...x, pw: undefined })); };

  const emailBox = (hint?: string) => <EmailField value={email} onChange={typeEmail} kept={kept} onKeep={setKept} error={err.email} hint={hint} />;
  const newPw = (label?: string) => <PasswordField isNew label={label} value={pw} onChange={typePw} error={err.pw} hint="10자 이상, 영문과 숫자를 함께 써요." ok={isGoodPassword(pw) ? "쓸 수 있는 비밀번호예요." : undefined} />;
  const back = (label: string, to: Step) => <button type="button" onClick={() => go(to)} className="mb-2 -ml-1 inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-ui font-semibold text-secondary hover:text-primary"><Icon name="next" className="rotate-180 text-base" />{label}</button>;
  const mark = (name: IconName) => <span className="mx-auto mb-5 grid size-16 place-items-center rounded-[20px] bg-selected text-[2rem] text-selected"><Icon name={name} /></span>;
  const ask = (text: string, link: string, to: Step) => <p className="mt-2 text-center text-ui text-tertiary">{text} <button type="button" onClick={() => go(to)} className={LINK}>{link}</button></p>;
  const address = <span className="mt-3.5 block text-xl font-bold tracking-tight text-primary [overflow-wrap:anywhere]">{email || "적어 주신 주소"}</span>;
  const help = (rows: [string, string, Step][]) => (
    <section className="mt-7 border-t border-default pt-5">
      <h2 className="text-body-lg font-bold">메일이 안 오나요?</h2>
      <ul className="mt-1 divide-y divide-subtle text-ui text-secondary">
        {rows.map(([t, l, to]) => <li key={t} className="flex min-h-12 flex-wrap items-center justify-between gap-x-3">{t}<button type="button" onClick={() => go(to)} className={LINK}>{l}</button></li>)}
        <li className="flex min-h-12 items-center">스팸함에 들어갔을 수도 있어요</li>
      </ul>
    </section>
  );
  const again = (
    <>
      <button type="button" className={`${BTN_SUB_LG} mt-6 w-full`} onClick={() => setNote("메일을 다시 보냈어요.")}>메일 다시 보내기</button>
      <p role="status" className="mt-2 min-h-5 text-center text-caption text-success">{note}</p>
    </>
  );
  const pct = total ? Math.round((moved / total) * 100) : 0;

  const view: Record<Step, () => ReactNode> = {
    start: () => (
      <>
        <H sub="폰에서 담고 PC에서 이어 써요.">회원가입</H>
        {total > 0 && (
          <div className="mt-5 flex items-center gap-3 rounded-xl bg-info p-3 text-ui">
            {!!mine?.pics.length && (
              <span className="flex shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {mine.pics.map((u, i) => <img key={u} src={u} alt="" className={`size-10 rounded-lg border-2 border-blue-50 object-cover ${i ? "-ml-3.5" : ""}`} />)}
              </span>
            )}
            <span>지금 담아 둔 <b className="whitespace-nowrap">자료 {total}개</b>도 계정으로 옮겨요.</span>
          </div>
        )}
        <div className="mt-6"><WayButtons verb="계속하기" onPick={(w) => (w === "email" ? go("signup") : go("agree", `&by=${w}`))} /></div>
        <div className="mt-2">{ask("이미 가입했나요?", "로그인", "login")}</div>
        <p className="text-center text-ui"><Link href="/" className="inline-flex min-h-11 items-center px-3 text-tertiary hover:text-primary hover:underline">나중에 하기</Link></p>
      </>
    ),
    signup: () => (
      <form noValidate method="post" onSubmit={submit(["email", "pw", "agree"], () => go("verify"), true)}>
        {back("다른 방법으로", "start")}
        <H>이메일로 가입하기</H>
        <div className="mt-6 grid gap-5">
          {emailBox("로그인할 때 써요.")}
          {newPw()}
          <AgreeList value={agree} onChange={(a) => { setAgree(a); setErr((x) => ({ ...x, agree: undefined })); }} error={err.agree} />
        </div>
        <button className={`${BTN_MAIN_LG} mt-5 w-full`}>가입하기</button>
      </form>
    ),
    agree: () => (
      <form noValidate method="post" onSubmit={submit(["agree"], () => enter(by))}>
        {back("다른 방법으로", "start")}
        <H sub="처음 한 번만 물어봐요.">동의하면 가입돼요</H>
        <p className="my-5 rounded-xl border border-subtle bg-surface p-3.5 text-body">{WAY_NAME[by]} 계정으로 가입해요.</p>
        <AgreeList value={agree} onChange={(a) => { setAgree(a); setErr({}); }} error={err.agree} />
        <button className={`${BTN_MAIN_LG} mt-5 w-full`}>동의하고 가입하기</button>
      </form>
    ),
    verify: () => (
      <>
        {mark("mail")}
        <H sub={<>{address}<span className="mt-1 block">메일 속 버튼을 누르면 가입이 끝나요.</span></>}>메일을 확인해 주세요</H>
        {again}
        {help([["주소를 잘못 적었다면", "이메일 주소 고치기", "signup"], ["이미 가입했다면", "로그인", "login"]])}
      </>
    ),
    move: () => (
      <>
        {mark(pct === 100 ? "ok" : "inbox")}
        <H sub={pct === 100 ? "이제 다른 기기에서도 볼 수 있어요." : "끝날 때까지 이 창을 열어 두세요."}>{pct === 100 ? "자료를 모두 옮겼어요" : "자료를 옮기고 있어요"}</H>
        <div role="progressbar" aria-label="자료 옮기기" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="mt-5 h-2 overflow-hidden rounded-full bg-press"><div className="h-full rounded-full bg-selected-strong transition-[width] motion-reduce:transition-none" style={{ width: `${pct}%` }} /></div>
        <p className="mt-2.5 flex justify-between text-ui tabular-nums text-secondary"><span>{total}개 중 {moved}개</span><b>{pct}%</b></p>
        <dl className="mt-5 divide-y divide-subtle rounded-xl border border-subtle bg-surface px-3.5 text-body">
          {([["프로젝트", mine?.projects], ["사진 · 링크", mine?.items], ["문서", mine?.docs]] as const).map(([k, n]) => <div key={k} className="flex justify-between py-3"><dt>{k}</dt><dd className="text-tertiary">{n ?? 0}개</dd></div>)}
        </dl>
        {pct === 100 ? <button type="button" onClick={() => go("end")} className={`${BTN_MAIN_LG} mt-5 w-full`}>내 자료 보기</button> : <p className="mt-4 text-center text-caption text-tertiary">멈춰도 이 기기의 자료는 그대로 있어요.</p>}
      </>
    ),
    login: () => (
      <>
        <H sub="가입할 때 쓴 방법을 골라 주세요.">로그인</H>
        <div className="mt-8"><WayButtons verb="로그인" last={last} onPick={(w) => { if (w === "email") return go("signin"); remember(w); go("end"); }} /></div>
        <div className="mt-2">{ask("처음인가요?", "가입하기", "start")}</div>
      </>
    ),
    signin: () => (
      <form noValidate method="post" onSubmit={submit(["email", "pw"], () => { remember("email"); go("end"); })}>
        {back("다른 방법으로", "login")}
        <H>이메일로 로그인</H>
        <div className="mt-6 grid gap-5">{emailBox()}<PasswordField value={pw} onChange={typePw} error={err.pw} /></div>
        <p className="mt-1 text-right text-ui"><button type="button" onClick={() => go("forgot")} className={LINK}>비밀번호를 잊었어요</button></p>
        <button className={`${BTN_MAIN_LG} mt-2 w-full`}>로그인</button>
        {ask("처음인가요?", "가입하기", "start")}
      </form>
    ),
    forgot: () => (
      <form noValidate method="post" onSubmit={submit(["email"], () => go("sent"))}>
        {back("로그인으로", "signin")}
        <H sub="가입한 이메일로 링크를 보내 드려요.">새 비밀번호 정하기</H>
        <div className="mt-6">{emailBox()}</div>
        <button className={`${BTN_MAIN_LG} mt-6 w-full`}>메일 받기</button>
        <p className="mt-5 rounded-xl bg-info px-3.5 pt-3 text-ui text-secondary">Google이나 카카오로 가입했다면 비밀번호가 없어요.<br /><button type="button" onClick={() => go("login")} className={LINK}>로그인 방법 고르기</button></p>
      </form>
    ),
    sent: () => (
      <>
        {mark("mail")}
        <H sub={<>{address}<span className="mt-1 block">이 주소로 가입했다면 곧 메일이 도착해요.</span></>}>메일을 확인해 주세요</H>
        {again}
        {help([["주소를 잘못 적었다면", "이메일 주소 고치기", "forgot"], ["Google · 카카오로 가입했다면", "로그인 방법 고르기", "login"], ["아직 가입하지 않았다면", "가입하기", "start"]])}
      </>
    ),
    reset: () => (
      <form noValidate method="post" onSubmit={submit(["pw"], () => go("done"), true)}>
        <H sub={email || undefined}>새 비밀번호 정하기</H>
        <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
        <div className="mt-6">{newPw("새 비밀번호")}</div>
        <button className={`${BTN_MAIN_LG} mt-6 w-full`}>비밀번호 바꾸기</button>
      </form>
    ),
    done: () => <>{mark("ok")}<H sub="담아 둔 자료는 그대로 있어요.">비밀번호를 바꿨어요</H><button type="button" onClick={() => go("end")} className={`${BTN_MAIN_LG} mt-7 w-full`}>내 자료 보기</button></>,
    expired: () => (
      <>
        {mark("mail")}
        <H sub={<>시간이 지났거나 이미 쓴 링크예요.<br />새로 받으면 바로 바꿀 수 있어요.</>}>링크를 쓸 수 없어요</H>
        <button type="button" onClick={() => go("forgot")} className={`${BTN_MAIN_LG} mt-7 w-full`}>메일 새로 받기</button>
        <p className="mt-2 text-center text-ui"><button type="button" onClick={() => go("login")} className={LINK}>로그인으로</button></p>
      </>
    ),
    end: () => <>{mark("ok")}<H sub="서버를 연결하면 여기서 내 자료 화면으로 가요.">미리 보기는 여기까지예요</H><button type="button" onClick={() => go("start")} className={`${BTN_SUB_LG} mt-7 w-full`}>처음부터 보기</button><p className="mt-2 text-center text-ui"><Link href="/profile" className={LINK}>내 프로필 보기</Link></p></>,
  };

  return (
    <div className="flex flex-1 flex-col">
      {/* 서버를 연결하면 이 줄을 없애요 */}
      {!real && <div data-preview className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-yellow-500 bg-warning px-4 py-1.5 text-caption text-primary">
        <span>미리 보기예요. 가입되거나 저장되지 않아요.</span>
        <label className="flex items-center gap-2">장면
          <select value={step === "signin" && err.pw === WRONG ? "wrong" : step} onChange={(e) => { const s = e.target.value; go(s === "wrong" ? "signin" : (s as Step)); if (s === "wrong") setTimeout(() => setErr({ pw: WRONG }), 50); }} className="h-8 rounded-lg border border-control bg-surface px-2 pointer-coarse:h-11">
            {Object.entries(STEPS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            <option value="wrong">비밀번호가 틀렸을 때</option>
          </select>
        </label>
        <button type="button" onClick={() => window.history.pushState(null, "", `/login?step=${step}&real`)} className={BTN_TEXT_SM}>실제처럼 보기</button>
      </div>}
      {/* PC: 카드 하나에 왼쪽 실제 화면 + 오른쪽 가입 칸. 폰: 카드 없이 그대로 */}
      <div className="flex flex-1 flex-col lg:items-center lg:justify-center lg:bg-muted lg:px-6 lg:pt-8">
      <div className="flex flex-1 flex-col lg:mb-3 lg:grid lg:min-h-[min(720px,calc(100dvh-150px))] lg:w-full lg:max-w-[1200px] lg:flex-none lg:grid-cols-[11fr_9fr] lg:overflow-hidden lg:rounded-3xl lg:bg-surface lg:shadow-lg">
        <aside className="hidden flex-col bg-blue-100 p-10 lg:flex"><LoginShow /></aside>
        <div className="flex flex-1 flex-col">
        <div className="flex h-14 items-center border-b border-subtle bg-surface px-5 lg:hidden"><Link href="/" aria-label="리픽 홈" className="flex min-h-11 items-center rounded-lg"><img src="/brand/repick-horizontal.svg" alt="" className="h-6" /></Link></div>
        {/* 고르기만 하는 두 화면은 폰에서도 한가운데 (위쪽 여백은 아래 약관 줄 높이만큼 더). 적는 화면은 키보드가 올라와서 위에서 시작해요 */}
        <main className={`flex flex-1 justify-center px-5 py-8 lg:items-center lg:px-10 lg:py-10 ${step === "start" || step === "login" ? "items-center pt-[112px]! sm:pt-[92px]! lg:pt-10!" : ""}`}>
          <div className="w-full max-w-[400px]">
            <Link href="/" aria-label="리픽 홈" className="mx-auto mb-8 hidden w-fit rounded-lg lg:block"><img src="/brand/repick-horizontal.svg" alt="" className="h-8" /></Link>
            <div ref={body} key={step} className="soft-in">{view[step]()}</div>
          </div>
        </main>
        </div>
      </div>
        <AuthFooter />
      </div>
    </div>
  );
}
