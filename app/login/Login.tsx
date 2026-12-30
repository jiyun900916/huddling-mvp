"use client";

// 🔑 가입 · 로그인 · 비밀번호 찾기 (D350). 단계는 주소의 ?step= 에 있어서 뒤로 가기가 그대로 돼요
// 실제로 로그인돼요 (D375, 서버 창구 /api/auth). 주소에 ?look을 붙이면 개발 중에만 화면을 구경하는 미리 보기: 아무것도 보내지 않아요
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { AgreeList, agreedAll, EmailField, LINK, NO_AGREE, PasswordField, WAY_NAME, WayButtons, type Way } from "@/components/AuthParts";
import Icon, { type IconName } from "@/components/Icon";
import AuthFooter from "@/components/AuthFooter";
import LoginShow from "@/components/LoginShow";
import { BTN_MAIN_LG, BTN_SUB_LG, BTN_SUB } from "@/components/ui";
import { fixEmail, isGoodPassword } from "@/lib/email";
import { auth, authInfo, dropBack, takeBack, type AuthFail } from "@/lib/login";
import { listDrawers, listPicks, liveBlob } from "@/lib/store";
import { isEmail } from "@/lib/types";

const noEar = () => () => {};

const STEPS = {
  start: "처음 화면", signup: "이메일로 가입", agree: "Google · 카카오 동의", verify: "가입 메일 확인", move: "자료 옮기기",
  login: "로그인", signin: "이메일로 로그인", forgot: "비밀번호 찾기", sent: "비밀번호 메일 확인", reset: "새 비밀번호", done: "바꾼 뒤", expired: "오래된 링크", joined: "가입 끝", end: "미리 보기 끝",
} as const;
type Step = keyof typeof STEPS;
const LAST = "repick-last-login"; // 이 기기에서 지난번에 쓴 방법 (방법 이름만, 주소는 적지 않아요)
const MAIL_TO = "repick-mail-to"; // 메일을 신청한 주소 (D389): 메일에서 돌아왔을 때 다시 적지 않게 하루만 두고, 끝나면 지워요
const mailTo = {
  keep: (e: string) => { try { localStorage.setItem(MAIL_TO, JSON.stringify({ e, t: Date.now() })); } catch {} },
  drop: () => { try { localStorage.removeItem(MAIL_TO); } catch {} },
  read: () => {
    try {
      const v = JSON.parse(localStorage.getItem(MAIL_TO) ?? "null") as { e?: unknown; t?: unknown } | null;
      if (v && typeof v.e === "string" && typeof v.t === "number" && Date.now() - v.t < 864e5 && isEmail(v.e)) return v.e;
    } catch {}
    mailTo.drop();
    return "";
  },
};
const WRONG = "이메일이나 비밀번호가 맞지 않아요. 다시 적거나 새 비밀번호를 정해 주세요.";

const WHY: Record<AuthFail, string> = {
  wrong: WRONG,
  many: "너무 여러 번 했어요. 잠시 뒤에 다시 해 주세요.",
  confirm: "가입 메일의 버튼을 먼저 눌러 주세요.",
  weak: "더 어려운 비밀번호로 정해 주세요. 10자 이상, 영문과 숫자를 함께 써요.",
  same: "지금 쓰는 비밀번호와 같아요. 새 비밀번호를 적어 주세요.",
  mail: "이 주소로는 메일을 보낼 수 없어요. 주소를 확인하거나 다른 방법으로 가입해 주세요.",
  out: "로그인이 풀렸어요. 다시 로그인해 주세요.",
  fail: "연결하지 못했어요. 잠시 뒤에 다시 해 주세요.",
};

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

export default function Login({ open = null }: { open?: Way[] | null }) {
  const q = useSearchParams();
  const raw = q.get("step") ?? "start";
  const step: Step = raw in STEPS ? (raw as Step) : "start";
  const look = process.env.NODE_ENV === "development" && q.has("look"); // 미리 보기
  const by: Way = q.get("by") === "kakao" ? "kakao" : "google";
  const router = useRouter();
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
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const [ways, setWays] = useState<Way[] | "off" | null>(look ? ["google", "kakao", "email"] : open); // null = 물어보는 중
  const social = Array.isArray(ways) && ways.some((w) => w !== "email"); // Google · 카카오를 켰을 때만 그 안내를 보여요
  // 방법이 이메일 하나뿐이면 고르는 화면을 건너뛰어요 (D393). Google · 카카오를 켜면 저절로 다시 나와요
  const solo = Array.isArray(ways) && ways.length === 1 && ways[0] === "email";
  const shown: Step = solo && step === "login" ? "signin" : solo && step === "start" ? "signup" : step;
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let v: string | null = null;
    try { v = localStorage.getItem(LAST); } catch {}
    void Promise.resolve().then(() => setLast(v && v in WAY_NAME ? (v as Way) : null));
  }, [step]);

  useEffect(() => {
    if (look) return;
    if (step === "done" || step === "joined" || step === "end") return mailTo.drop();
    const v = mailTo.read();
    if (v) void Promise.resolve().then(() => setEmail((now) => now || v)); // 벌써 적기 시작했으면 그대로
  }, [look, step]);

  // 단계가 바뀌면 오류와 비밀번호를 바로 비워요 (그린 뒤에 비우면 새로 적은 글이 지워질 수 있어요)
  const [seen, setSeen] = useState(step);
  if (seen !== step) { setSeen(step); setErr({}); setNote(""); setPw(""); setFail(""); }

  // 단계가 바뀌면 제목으로 초점을 옮겨요 (화면을 읽어 주는 기기가 새 화면을 알게)
  // 그리는 것과 동시에(useLayoutEffect): 그린 뒤에 옮기면 바로 적기 시작한 글이 사라져요
  const before = useRef(step);
  useLayoutEffect(() => {
    if (before.current === step) return;
    before.current = step;
    window.scrollTo(0, 0);
    body.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [step]);

  const go = (s: Step, more = "") => window.history.pushState(null, "", `/login?step=${s}${more}${look ? "&look" : ""}`);
  const remember = (w: Way) => { try { localStorage.setItem(LAST, w); } catch {} };
  const enter = (w: Way) => { remember(w); go(total ? "move" : "end"); };
  const backTo = useSyncExternalStore(noEar, takeBack, () => "/profile"); // 버튼 이름이 실제로 가는 곳과 같게 (D397)
  const home = () => (look ? go("end") : router.push(takeBack()));
  // 가입을 마치면 하던 곳으로, 없으면 홈으로. 뒤로 가기로 다시 보이지 않게 바꿔 넣어요
  const begin = () => { if (look) return go("end"); const to = takeBack(); router.replace(to === "/profile" ? "/" : to); };

  // 켜 둔 방법과 지금 누구인지 물어봐요. 이미 로그인했으면 고르는 화면 대신 내 프로필로
  const ask0 = useCallback(() => authInfo().then(({ me, ways: w }) => { setWays(w); return me; }, () => { setWays((now) => now ?? "off"); return null; }), []);
  useEffect(() => {
    if (look) return;
    let alive = true;
    void ask0().then((me) => { if (alive && me?.agreed && ["start", "login", "signin", "signup", "end"].includes(new URLSearchParams(window.location.search).get("step") ?? "start")) router.replace(takeBack());
      else if (alive && !me && ["joined", "end"].includes(new URLSearchParams(window.location.search).get("step") ?? "")) router.replace("/login?step=login"); });
    return () => { alive = false; };
  }, [look, ask0, router]);

  /** 서버에 부탁해요. 되면 다음으로, 안 되면 까닭을 보여 줘요 */
  const send = async (act: Parameters<typeof auth>[0], then: () => void) => {
    if (look) return then();
    if (busy) return;
    setBusy(true); setFail("");
    if (act === "forgot" || act === "signup" || act === "resend") mailTo.keep(email.trim());
    const why = await auth(act, { email, password: pw, news: agree.news });
    setBusy(false);
    if (!why) return then();
    if (why === "wrong" || why === "weak" || why === "same") {
      setErr({ pw: WHY[why] });
      return void requestAnimationFrame(() => document.querySelector<HTMLElement>('main input[name="password"]')?.focus());
    }
    setFail(WHY[why]);
  };
  const pickWay = (w: Way, step2: Step) => {
    if (w === "email") return go(step2);
    if (look) return step2 === "signup" ? go("agree", `&by=${w}`) : enter2(w);
    remember(w);
    window.location.assign(`/api/auth/go?way=${w}`);
  };
  const enter2 = (w: Way) => { remember(w); go("end"); };

  // 자료 옮기기: 지금은 움직임만 보여 줘요 (실제로 보내지 않아요)
  useEffect(() => {
    if (!look || step !== "move" || !total) return;
    let n = 0;
    const t = setInterval(() => { n = Math.min(total, n + Math.max(1, Math.ceil(total / 24))); setMoved(n); if (n >= total) clearInterval(t); }, 140);
    return () => { clearInterval(t); setMoved(0); };
  }, [look, step, total]);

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
      <p className="mt-3 rounded-xl bg-info px-3.5 py-3 text-ui text-secondary"><b className="font-semibold text-primary">스팸함을 먼저 확인해 주세요.</b> 거기 있다면 [스팸 아님]을 눌러 주세요.</p>
      <ul className="mt-1 divide-y divide-subtle text-ui text-secondary">
        {rows.map(([t, l, to]) => <li key={t} className="flex min-h-12 flex-wrap items-center justify-between gap-x-3">{t}<button type="button" onClick={() => go(to)} className={LINK}>{l}</button></li>)}
      </ul>
    </section>
  );
  const main = (label: string, wait: string, mt = "mt-6") => (
    <>
      <button disabled={busy} aria-busy={busy} className={`${BTN_MAIN_LG} ${mt} w-full`}>{busy ? wait : label}</button>
      <p role="alert" className="mt-2 text-center text-caption text-error empty:hidden">{fail}</p>
    </>
  );
  const wayList = (verb: string, step2: Step, seen0?: Way | null) =>
    ways === "off" ? (
      <div role="alert" className="rounded-xl bg-info p-5 text-center text-body text-secondary">
        <p>로그인 방법을 불러오지 못했어요.</p>
        <button type="button" onClick={() => { setWays(null); void ask0(); }} className={`${BTN_SUB} mt-3`}>다시 해 보기</button>
      </div>
    ) : <WayButtons verb={verb} ways={ways} last={seen0} onPick={(w) => pickWay(w, step2)} />;
  const oops = q.get("oops");
  const oopsBox = oops && <p role="alert" className="mt-5 rounded-xl bg-warning px-3.5 py-3 text-body text-primary">{oops === "used" ? "이미 확인했거나 오래된 링크예요. 로그인해 보세요." : oops === "other" ? "메일을 부탁한 브라우저가 아니에요. 가입 확인은 끝났으니 여기서 로그인해 주세요. 비밀번호를 바꾸던 중이면 메일을 새로 받아 주세요." : "로그인하지 못했어요. 다시 해 주세요."}</p>;
  const again = (act: "resend" | "forgot") => (
    <>
      <button type="button" disabled={busy || (!look && !email)} aria-busy={busy} className={`${BTN_SUB_LG} mt-6 w-full`} onClick={() => { setNote(""); void send(act, () => setNote("메일을 다시 보냈어요.")); }}>{busy ? "보내는 중" : "메일 다시 보내기"}</button>
      <p role="alert" className="mt-2 text-center text-caption text-error empty:hidden">{fail}</p>
      <p role="status" className="mt-2 min-h-5 text-center text-caption text-success">{note}</p>
    </>
  );
  const later = <p className="text-center text-ui"><Link href="/" onClick={dropBack} className="inline-flex min-h-11 items-center px-3 text-tertiary hover:text-primary hover:underline">나중에 하기</Link></p>;
  const pct = total ? Math.round((moved / total) * 100) : 0;

  const view: Record<Step, () => ReactNode> = {
    start: () => (
      <>
        <H sub={look ? "폰에서 담고 PC에서 이어 써요." : "가입할 방법을 골라 주세요."}>회원가입</H>
        {look && total > 0 && (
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
        <div className="mt-6">{wayList("계속하기", "signup")}</div>
        <div className="mt-2">{ask("이미 가입했나요?", "로그인", "login")}</div>
        {later}
      </>
    ),
    signup: () => (
      <form noValidate method="post" onSubmit={submit(["email", "pw", "agree"], () => void send("signup", () => { remember("email"); go("verify"); }), true)}>
        {!solo && back("다른 방법으로", "start")}
        <H>{solo ? "회원가입" : "이메일로 가입하기"}</H>
        <div className="mt-6 grid gap-5">
          {emailBox("로그인할 때 써요.")}
          {newPw()}
          <AgreeList value={agree} onChange={(a) => { setAgree(a); setErr((x) => ({ ...x, agree: undefined })); }} error={err.agree} />
        </div>
        {main("가입하기", "보내는 중", "mt-5")}
        {solo && <>{ask("이미 가입했나요?", "로그인", "login")}{later}</>}
      </form>
    ),
    agree: () => (
      <form noValidate method="post" onSubmit={submit(["agree"], () => (look && total ? enter(by) : void send("agree", () => { if (look) remember(by); go("joined"); })))}>
        {look && back("다른 방법으로", "start")}
        <H sub="처음 한 번만 물어봐요.">동의하면 가입돼요</H>
        {look ? <p className="my-5 rounded-xl border border-subtle bg-surface p-3.5 text-body">{WAY_NAME[by]} 계정으로 가입해요.</p> : <div className="mt-6" />}
        <AgreeList value={agree} onChange={(a) => { setAgree(a); setErr({}); }} error={err.agree} />
        {main("동의하고 가입하기", "저장하는 중", "mt-5")}
        {!look && <p className="mt-2 text-center text-ui"><button type="button" onClick={() => void send("logout", () => go("start"))} className={LINK}>그만두기</button></p>}
      </form>
    ),
    verify: () => (
      <>
        {mark("mail")}
        <H sub={<>{address}<span className="mt-1 block">메일 속 버튼을 누르면 가입이 끝나요.</span></>}>메일을 확인해 주세요</H>
        {again("resend")}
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
        {oopsBox}
        <div className="mt-8">{wayList("로그인", "signin", last)}</div>
        <div className="mt-2">{ask("처음인가요?", "가입하기", "start")}</div>
      </>
    ),
    signin: () => (
      <form noValidate method="post" onSubmit={submit(["email", "pw"], () => void send("signin", () => { remember("email"); home(); }))}>
        {!solo && back("다른 방법으로", "login")}
        <H>{solo ? "로그인" : "이메일로 로그인"}</H>
        {step === "login" && oopsBox}
        <div className="mt-6 grid gap-5">{emailBox()}<PasswordField value={pw} onChange={typePw} error={err.pw} /></div>
        <p className="mt-1 text-right text-ui"><button type="button" onClick={() => go("forgot")} className={LINK}>비밀번호를 잊었어요</button></p>
        {main("로그인", "로그인하는 중", "mt-2")}
        {ask("처음인가요?", "가입하기", "start")}
      </form>
    ),
    forgot: () => (
      <form noValidate method="post" onSubmit={submit(["email"], () => void send("forgot", () => go("sent")))}>
        {back("로그인으로", "signin")}
        <H sub={<><span className="inline-block">비밀번호를 새로 정할 수 있는</span> <span className="inline-block">링크를 이메일로 보내 드려요.</span></>}>비밀번호 찾기</H>
        <div className="mt-6">{emailBox()}</div>
        {main("메일 받기", "보내는 중")}
        {social && <p className="mt-5 rounded-xl bg-info px-3.5 pt-3 text-ui text-secondary">Google이나 카카오로 가입했다면 비밀번호가 없어요.<br /><button type="button" onClick={() => go("login")} className={LINK}>로그인 방법 고르기</button></p>}
      </form>
    ),
    sent: () => (
      <>
        {mark("mail")}
        <H sub={<>{address}<span className="mt-1 block">이 주소로 가입했다면 곧 메일이 도착해요.</span></>}>메일을 확인해 주세요</H>
        {again("forgot")}
        {help([["주소를 잘못 적었다면", "이메일 주소 고치기", "forgot"], ...(social ? ([["Google · 카카오로 가입했다면", "로그인 방법 고르기", "login"]] as [string, string, Step][]) : []), ["아직 가입하지 않았다면", "가입하기", "start"]])}
      </>
    ),
    reset: () => (
      <form noValidate method="post" onSubmit={submit(["pw"], () => void send("reset", () => go("done")), true)}>
        <H sub={email || undefined}>새 비밀번호 정하기</H>
        <input type="hidden" name="username" autoComplete="username" value={email} readOnly />
        <div className="mt-6">{newPw("새 비밀번호")}</div>
        {main("비밀번호 바꾸기", "바꾸는 중")}
      </form>
    ),
    done: () => <>{mark("ok")}<H sub="담아 둔 자료는 그대로 있어요.">비밀번호를 바꿨어요</H><button type="button" onClick={home} className={`${BTN_MAIN_LG} mt-7 w-full`}>{look ? "내 자료 보기" : backTo === "/profile" ? "내 프로필 보기" : backTo === "/" ? "홈으로" : "하던 곳으로"}</button></>,
    expired: () => (
      <>
        {mark("mail")}
        <H sub={<>시간이 지났거나 이미 쓴 링크예요.{email && address}</>}>링크를 쓸 수 없어요</H>
        {/* 주소를 알면 다시 적지 않고 바로 보내요 */}
        <form noValidate method="post" onSubmit={(e) => { e.preventDefault(); if (email) void send("forgot", () => go("sent")); else go("forgot"); }}>{main("메일 새로 받기", "보내는 중", "mt-7")}</form>
        <p className="mt-2 flex flex-wrap justify-center gap-x-5 text-ui">{email && <button type="button" onClick={() => go("forgot")} className={LINK}>다른 주소로 받기</button>}<button type="button" onClick={() => go("login")} className={LINK}>로그인으로</button></p>
      </>
    ),
    // 가입을 마친 바로 뒤 한 번 (D394): 무엇이 열렸는지 + 자료는 계정이 아니라 이 브라우저에 있다는 것
    // 층을 세 덩이로만 (사용자: "탑 같아"): PC는 로고가 바로 위라 체크 그림을 빼고, 안내는 상자 없이 설명에 이어요
    joined: () => <><div className="lg:hidden">{mark("ok")}</div><H sub={<>이제 모든 기능을 쓸 수 있어요.<span className="mt-1 block">자료는 <b className="font-semibold text-primary">이 브라우저에만</b> 있으니 <b className="bg-[linear-gradient(transparent_62%,var(--color-yellow-500)_62%)] px-0.5 font-semibold text-primary">백업</b>해 주세요.</span></>}>가입이 끝났어요</H><button type="button" onClick={begin} className={`${BTN_MAIN_LG} mt-7 w-full`}>시작하기</button></>,
    end: () => !look ? <><H sub="잠깐만 기다려 주세요.">여는 중</H></> : <>{mark("ok")}<H sub="실제로는 여기서 내 프로필로 가요.">미리 보기는 여기까지예요</H><button type="button" onClick={() => go("start")} className={`${BTN_SUB_LG} mt-7 w-full`}>처음부터 보기</button><p className="mt-2 text-center text-ui"><Link href="/profile" className={LINK}>내 프로필 보기</Link></p></>,
  };

  return (
    <div className="flex flex-1 flex-col">
      {look && <div data-preview className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-yellow-500 bg-warning px-4 py-1.5 text-caption text-primary">
        <span>미리 보기예요. 가입되거나 저장되지 않아요.</span>
        <label className="flex items-center gap-2">장면
          <select value={step === "signin" && err.pw === WRONG ? "wrong" : step} onChange={(e) => { const s = e.target.value; go(s === "wrong" ? "signin" : (s as Step)); if (s === "wrong") setTimeout(() => setErr({ pw: WRONG }), 50); }} className="h-8 rounded-lg border border-control bg-surface px-2 pointer-coarse:h-11">
            {Object.entries(STEPS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            <option value="wrong">비밀번호가 틀렸을 때</option>
          </select>
        </label>
        <a href={`/login?step=${step}`} className={LINK}>실제로 쓰기</a>
      </div>}
      {/* PC: 카드 하나에 왼쪽 실제 화면 + 오른쪽 가입 칸. 폰: 카드 없이 그대로 */}
      <div className="flex flex-1 flex-col lg:items-center lg:justify-center lg:bg-muted lg:px-6 lg:pt-8">
      <div className="flex flex-1 flex-col lg:mb-3 lg:grid lg:min-h-[min(720px,calc(100dvh-150px))] lg:w-full lg:max-w-[1200px] lg:flex-none lg:grid-cols-[11fr_9fr] lg:overflow-hidden lg:rounded-3xl lg:bg-surface lg:shadow-lg">
        <aside className="hidden flex-col bg-blue-100 p-10 lg:flex"><LoginShow /></aside>
        <div className="flex flex-1 flex-col">
        <div className="flex h-14 items-center border-b border-subtle bg-surface px-5 lg:hidden"><Link href="/" aria-label="리픽 홈" className="flex min-h-11 items-center rounded-lg"><img src="/brand/repick-horizontal.svg" alt="" className="h-6" /></Link></div>
        {/* 끝난 화면(가입 · 비밀번호)은 폰에서 가운데보다 조금 위. 고르기만 하는 두 화면은 폰에서도 한가운데 (위쪽 여백은 아래 약관 줄 높이만큼 더). 적는 화면은 키보드가 올라와서 위에서 시작해요 */}
        <main className={`flex flex-1 justify-center px-5 py-8 lg:items-center lg:px-10 lg:py-10 ${step === "start" || step === "login" ? "items-center pt-[112px]! sm:pt-[92px]! lg:pt-10!" : step === "joined" || step === "done" ? "items-center pb-20! lg:pb-10!" : ""}`}>
          <div className="w-full max-w-[400px]">
            <Link href="/" aria-label="리픽 홈" className="mx-auto mb-8 hidden w-fit rounded-lg lg:block"><img src="/brand/repick-horizontal.svg" alt="" className="h-8" /></Link>
            <div ref={body} key={step} className="soft-in">{view[shown]()}</div>
          </div>
        </main>
        </div>
      </div>
        <AuthFooter />
      </div>
    </div>
  );
}
