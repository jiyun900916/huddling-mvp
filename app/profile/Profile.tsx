"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LeaveDialog, PasswordDialog } from "@/components/AccountDialogs";
import { LINK, WAY_NAME } from "@/components/AuthParts";
import { downloadBackup } from "@/components/backupFile";
import Icon from "@/components/Icon";
import PicDialog from "@/components/PicDialog";
import ProfilePic from "@/components/ProfilePic";
import Switch from "@/components/Switch";
import { BTN_SUB, INPUT, NOTICE } from "@/components/ui";
import { auth, authInfo, dropBack, type Me as Login } from "@/lib/login";
import { getProfile, saveProfile } from "@/lib/store";
import type { Profile as Me, ProfilePicture } from "@/lib/types";

const FAIL = "저장하지 못했어요. 브라우저의 저장 공간을 확인하고 다시 해 주세요.";

export default function Profile() {
  const [me, setMe] = useState<Me | null>(null);
  const [name, setName] = useState("");
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const saving = useRef(false);
  const [who, setWho] = useState<Login | "none" | "off" | null>(null); // null = 물어보는 중
  const [leaving, setLeaving] = useState(false);
  const [outFail, setOutFail] = useState("");
  const [ask, setAsk] = useState<"pw" | "leave" | null>(null);
  const [told, setTold] = useState(""); // 비밀번호를 바꿨어요 · 탈퇴했어요
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveFail, setSaveFail] = useState("");
  const backup = async () => {
    if (saveBusy) return;
    setSaveBusy(true); setSaveFail("");
    try { await downloadBackup(); } catch { setSaveFail("백업 파일을 만들지 못했어요. 홈의 [설정 · 백업]에서 나눠 받아 주세요."); }
    setSaveBusy(false);
  };
  useEffect(() => {
    let alive = true;
    dropBack();
    void authInfo().then((a) => { if (alive) setWho(a.me ?? "none"); }, () => { if (alive) setWho("off"); });
    return () => { alive = false; };
  }, []);
  const [newsNote, setNewsNote] = useState<{ ok: boolean; text: string } | null>(null);
  const flipping = useRef(false);
  const flipNews = async (now: Login) => {
    if (flipping.current) return;
    flipping.current = true; setNewsNote(null);
    setWho({ ...now, news: !now.news }); // 누르면 바로 바뀌고, 저장이 안 되면 되돌려요
    const why = await auth("news", { news: !now.news });
    flipping.current = false;
    if (why) setWho(now);
    setNewsNote(why ? { ok: false, text: why === "out" ? "로그인이 풀렸어요. 다시 로그인해 주세요." : "바꾸지 못했어요. 다시 해 주세요." } : { ok: true, text: now.news ? "소식을 보내지 않을게요." : "새 소식이 있으면 이메일로 보낼게요." });
  };
  const leave = async () => {
    setLeaving(true); setOutFail("");
    const why = await auth("logout");
    setLeaving(false);
    if (why) return setOutFail("로그아웃하지 못했어요. 다시 해 주세요.");
    setWho("none");
  };
  useEffect(() => {
    let alive = true;
    void getProfile().catch(() => ({}) as Me).then((p) => { if (alive) { setMe(p); setName(p.name ?? ""); } });
    return () => { alive = false; };
  }, []);

  const saveName = async () => {
    const next = name.trim();
    if (saving.current || !me) return;
    if (next === (me.name ?? "")) { setName(next); return; }
    if (!next) return setNote({ ok: false, text: "이름을 한 글자 이상 적어 주세요." });
    saving.current = true;
    try { setMe(await saveProfile({ name: next })); setName(next); setNote({ ok: true, text: "이름을 저장했어요." }); } catch { setNote({ ok: false, text: FAIL }); }
    saving.current = false;
  };
  const savePic = async (pic: ProfilePicture) => { setMe(await saveProfile({ pic })); setOpen(false); setNote({ ok: true, text: "프로필 그림을 바꿨어요." }); };

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex h-14 shrink-0 items-center border-b border-subtle bg-surface px-5"><Link href="/" aria-label="리픽 홈" className="flex min-h-11 items-center rounded-lg"><img src="/brand/repick-horizontal.svg" alt="" className="h-6" /></Link></div>
      <main className="mx-auto w-full max-w-[440px] px-5 py-8">
        <h1 className="text-[1.625rem] font-bold leading-[1.35] tracking-[-0.03em]">내 프로필</h1>
        <div className="mt-7 flex min-h-[170px] flex-col items-center gap-3.5">
          {me ? <ProfilePic pic={me.pic} size={112} /> : <span className="size-28 rounded-full bg-muted" />}
          <button type="button" disabled={!me} onClick={() => { setNote(null); setOpen(true); }} className={BTN_SUB}>그림 바꾸기</button>
        </div>
        <form className="mt-4" onSubmit={(e) => { e.preventDefault(); void saveName(); }}>
          <label htmlFor="me-name" className="mb-1.5 block text-body font-semibold">이름</label>
          <input id="me-name" value={name} maxLength={20} disabled={!me} autoComplete="nickname" placeholder="예: 민지" onChange={(e) => { setName(e.target.value); setNote(null); }} onBlur={() => void saveName()} aria-invalid={(note && !note.ok) || undefined} aria-describedby="me-hint me-note" className={INPUT} />
          <p id="me-hint" className="mt-1.5 text-caption text-tertiary">다른 사람에게 보이는 이름이에요. 적으면 자동으로 저장돼요.</p>
          <p id="me-note" role="status" className={`mt-1 min-h-5 text-caption ${note?.ok ? "text-success" : "text-error"}`}>{note?.text}</p>
        </form>
        <section className="mt-3">
          <h2 className="mb-1.5 text-body font-semibold">계정 정보</h2>
          {who === null ? (
            <p role="status" className="flex min-h-12 items-center rounded-lg border border-readonly bg-readonly px-3 text-body text-tertiary">확인하는 중</p>
          ) : who === "off" ? (
            <p className="flex min-h-12 items-center rounded-lg border border-readonly bg-readonly px-3 text-body">로그인 상태를 확인하지 못했어요.</p>
          ) : who === "none" ? (
            <>
              <p className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-readonly bg-readonly px-3 text-body">로그인하지 않았어요<Link href="/login?step=login" className={`${LINK} text-ui`}>로그인</Link></p>
              <p id="me-told" tabIndex={-1} role="status" className="mt-1.5 text-caption text-success outline-none empty:hidden">{told}</p>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-x-3 rounded-lg border border-readonly bg-readonly px-3 py-2.5 text-body [overflow-wrap:anywhere]"><p className="min-w-0">{who.email}<span className="block text-caption text-tertiary">{who.ways.map((w) => WAY_NAME[w]).join(" · ")}로 로그인</span></p>{who.ways.includes("email") && <button type="button" onClick={() => { setTold(""); setAsk("pw"); }} className={`${LINK} text-ui`}>비밀번호 바꾸기</button>}</div>
              <p role="status" className="mt-1 text-caption text-success empty:hidden">{told}</p>
              <div className={`${NOTICE.info} mt-3 flex gap-2`}>
                <Icon name="info" className="mt-0.5 shrink-0" />
                <div>
                  <p>프로젝트와 자료는 이 브라우저에만 저장돼요. 다른 기기에서 이어 쓰기는 준비 중이에요.</p>
                  <button type="button" disabled={saveBusy} aria-busy={saveBusy} onClick={() => void backup()} className={LINK}>{saveBusy ? "백업하는 중" : "백업하기"}</button>
                  <p role="alert" className="text-caption text-error empty:hidden">{saveFail}</p>
                </div>
              </div>
              <div className="mt-3 border-t border-subtle pt-2">
                <Switch on={who.news} onFlip={() => void flipNews(who)} className="-ml-2">새 기능 소식 이메일로 받기</Switch>
                <p role="status" className={`min-h-5 text-caption ${newsNote?.ok ? "text-success" : "text-error"}`}>{newsNote?.text}</p>
              </div>
              <div className="mt-3 flex items-center gap-5">
                <button type="button" disabled={leaving} onClick={() => void leave()} className={BTN_SUB}>{leaving ? "로그아웃하는 중" : "로그아웃"}</button>
                <button type="button" onClick={() => { setTold(""); setAsk("leave"); }} className="inline-flex min-h-11 items-center rounded-sm text-ui text-secondary underline underline-offset-4 hover:text-primary">회원 탈퇴</button>
              </div>
              <p role="alert" className="mt-1.5 text-caption text-error empty:hidden">{outFail}</p>
            </>
          )}
        </section>
      </main>
      {ask && who && typeof who === "object" && (ask === "pw"
        ? <PasswordDialog email={who.email} onClose={() => setAsk(null)} onDone={() => { setAsk(null); setTold("비밀번호를 바꿨어요."); }} />
        : <LeaveDialog who={who} onClose={() => setAsk(null)} onDone={() => { setAsk(null); setWho("none"); setTold("탈퇴했어요. 이 브라우저의 자료는 그대로 있어요."); setTimeout(() => document.getElementById("me-told")?.focus(), 60); }} />)}
      {open && me && <PicDialog now={me.pic} onSave={savePic} onClose={() => setOpen(false)} />}
    </div>
  );
}
