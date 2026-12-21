"use client";

// 🔑 로그인 · 내 계정 · 저장 상태 (D218 · docs/11_login-sync.md)
// - 화면은 /api/auth/* · /api/cloud/* 에만 부탁해요 (Supabase를 직접 부르지 않아요)
// - 서버에 키가 없으면(준비 전) 아무것도 안 보여요 → 지금처럼 체험으로만
// - 처음 로그인: 체험 프로젝트 중 가져올 것을 골라요 (예시는 꺼진 채) · 체험 자료는 그대로 남아요
// - 맨 위 줄: 저장 중 3/20 · 저장됨 · 연결 끊김(이 기기에 보관 중) · 저장 실패 [다시 시도]

import { useCallback, useEffect, useRef, useState } from "react";
import { countPicks, currentWho, dropAccountDb, exportBackup, getCloudModes, listDrawers, listPicks, openBackup, readEverything, restoreBackup, setCloudModes, switchAccountDb, writeSynced } from "@/lib/store";
import type { Drawer } from "@/lib/types";
import type { Me } from "@/lib/cloud/shape";
import { clearNote, countWaiting, modeOf, onSync, startSync, syncNow, type SyncState } from "@/lib/cloud/sync";
import CloseX from "./CloseX";
import Icon from "./Icon";
import { TOP_PILL } from "./BackupMenu";

const SEEN = ["firstVisitDay", "tutorialShown", "toursDone", "persistAsked"];
const WS_KEY = "repick:ws"; // 끊긴 채로 열어도 이 기기에 보관하며 쓸 수 있게
const EMAIL_KEY = "repick:email";
const BTN = "inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] px-4 text-sm font-semibold";
const NOTES: Record<string, string> = {
  fail: "로그인하지 못했어요. 다시 해 주세요.",
  "other-browser": "로그인 링크는 메일을 보낸 그 브라우저에서 열어야 해요. 여기서 다시 받아 주세요.",
  expired: "로그인이 풀렸어요. 다시 로그인하면 내 자료가 보여요. 지금은 체험 화면이에요.",
  off: "로그인은 준비 중이에요.",
  "google-off": "구글 로그인은 준비 중이에요. 지금은 이메일로 로그인해 주세요.",
};

let saidOnce: string | null = null; // 주소의 ?login= 안내 (한 번만 보여요)

type Row = { d: Drawer; n: number; on: boolean };

export default function Account({ onSigned }: { onSigned: (on: boolean) => void }) {
  const [me, setMe] = useState<Me | null>(null);
  const [sync, setSync] = useState<SyncState | null>(null);
  const [open, setOpen] = useState<"" | "login" | "bring" | "menu" | "logout">("");
  const [note, setNote] = useState("");
  const [bring, setBring] = useState<Row[]>([]);
  const [busy, setBusy] = useState("");
  const signed = me?.configured && me.user ? me : null;
  const here = !!signed && currentWho() === signed.user.id; // 계정 저장소를 열었어요 (고르는 중이면 아직)

  /** 체험 프로젝트 중 가져올 것 고르기 (처음 로그인 · 나중에 메뉴에서도) */
  const askBring = useCallback(async (uid: string, first: boolean) => {
    const who = currentWho();
    if (who) await switchAccountDb(null); // 잠깐 체험 저장소를 봐요
    try {
      const [drawers, picks] = await Promise.all([listDrawers(), listPicks()]);
      const rows = drawers.map((d) => ({ d, n: picks.filter((p) => p.drawerIds.includes(d.id)).length, on: !d.sample }));
      if (!rows.length && first) {
        const a = await readEverything();
        await switchAccountDb(uid);
        await writeSynced({ settings: Object.fromEntries(SEEN.filter((k) => k in a.settings).map((k) => [k, a.settings[k]])) }, true);
        location.replace("/");
        return;
      }
      setBring(rows);
      setOpen("bring");
    } finally {
      if (who) await switchAccountDb(who);
    }
  }, []);

  // 1) 누가 로그인했는지 서버에 묻고, 맞는 저장소를 열어요
  useEffect(() => {
    let alive = true;
    const url = new URL(location.href);
    const fromUrl = url.searchParams.get("login");
    if (fromUrl) {
      saidOnce = fromUrl; // 개발 모드에서 두 번 실행돼도 안내를 잃지 않게 담아 둬요
      url.searchParams.delete("login");
      history.replaceState(history.state, "", url.toString());
    }
    const said = saidOnce;
    const who = currentWho();
    fetch("/api/cloud/me", { credentials: "same-origin", cache: "no-store" })
      .then((r) => r.json() as Promise<Me>)
      .then(async (m) => {
        if (!alive) return;
        if (!m.configured || !m.user) {
          if (who) {
            // 로그인이 풀렸어요: 남의 눈에 내 자료가 보이지 않게 체험 저장소로 (내 자료는 그대로, 다시 로그인하면 보여요)
            await switchAccountDb(null);
            location.replace(`/?login=${m.configured ? "expired" : "off"}`);
            return;
          }
          setMe(m);
          if (said && said !== "ok") setNote(NOTES[said] ?? NOTES.fail);
          saidOnce = null;
          return;
        }
        localStorage.setItem(WS_KEY, m.workspaceId);
        localStorage.setItem(EMAIL_KEY, m.user.email);
        if (who === m.user.id) {
          setMe(m);
          return;
        }
        if (who) {
          // 다른 계정으로 바꿨어요: 그 계정의 저장소로 새로 열어요
          await switchAccountDb(m.user.id);
          location.replace("/");
          return;
        }
        setMe(m);
        await askBring(m.user.id, true);
      })
      .catch(() => {
        // 인터넷이 끊겼어요: 로그인해 쓰던 기기면 이 기기에 보관하며 계속 써요
        const ws = localStorage.getItem(WS_KEY);
        const email = localStorage.getItem(EMAIL_KEY) ?? "";
        if (alive && who && ws) setMe({ configured: true, user: { id: who, email }, workspaceId: ws });
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => onSigned(!!signed && currentWho() === signed.user.id), [signed, onSigned]);

  // 2) 계정 저장소가 열려 있으면 동기화를 켜요
  useEffect(() => {
    if (!signed || currentWho() !== signed.user.id) return;
    const stop = startSync(signed.workspaceId);
    const off = onSync(setSync);
    return () => {
      off();
      stop();
    };
  }, [signed]);

  const doBring = async (ids: string[]) => {
    if (!signed) return;
    setBusy("bring");
    try {
      const was = currentWho();
      let file: Blob | null = null;
      await switchAccountDb(null);
      const seen = await readEverything().then((a) => Object.fromEntries(SEEN.filter((k) => k in a.settings).map((k) => [k, a.settings[k]])));
      if (ids.length) file = (await exportBackup(ids)).blob; // 체험 저장소에서 복사 (체험 자료는 그대로)
      await switchAccountDb(signed.user.id);
      await writeSynced({ settings: seen }, true); // 처음 안내 · 따라 하기를 이미 봤으면 다시 안 띄워요
      if (file) {
        await restoreBackup(await openBackup(file), "merge");
        await setCloudModes(Object.fromEntries(ids.map((id) => [id, "cloud" as const])));
      }
      if (was === signed.user.id) {
        setOpen("");
        setNote(ids.length ? `프로젝트 ${ids.length}개를 가져왔어요` : "");
        void syncNow();
      } else location.replace("/");
    } catch {
      setNote("가져오지 못했어요. 다시 해 주세요.");
      if (currentWho() !== signed.user.id) await switchAccountDb(signed.user.id);
    } finally {
      setBusy("");
    }
  };

  if (!me?.configured) return note ? <Note text={note} onClose={() => setNote("")} /> : null;

  return (
    <>
      {here ? (
        <button type="button" onClick={() => setOpen("menu")} aria-label={`내 계정 · ${label(sync)}`} className={`shrink-0 ${TOP_PILL} ${sync?.phase === "error" ? "border-red-200 text-red-700" : ""}`}>
          <Icon name={sync?.phase === "offline" ? "cloudOff" : sync?.phase === "error" ? "retry" : "cloud"} />
          <span aria-live="polite" className="max-sm:sr-only">{label(sync)}</span>
        </button>
      ) : signed ? null : (
        <button type="button" onClick={() => setOpen("login")} aria-label="로그인" title="로그인" className="group inline-flex h-8 shrink-0 items-center rounded-full px-2 font-medium text-neutral-700 hover:bg-neutral-100 active:bg-neutral-200 focus-visible:bg-neutral-100">
          <Icon name="person" className="h-[1.3em] w-[1.3em]" />
          {/* 평소엔 접혀 있다가 마우스를 올리거나 Tab으로 오면 '로그인'이 펼쳐져요 */}
          <span aria-hidden className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-200 group-hover:ml-1 group-hover:max-w-[4em] group-hover:opacity-100 group-focus-visible:ml-1 group-focus-visible:max-w-[4em] group-focus-visible:opacity-100">로그인</span>
        </button>
      )}
      {note && <Note text={note} onClose={() => setNote("")} />}
      {sync?.note && <Note text={sync.note} onClose={clearNote} />}
      {open === "login" && <LoginDialog onClose={() => setOpen("")} />}
      {open === "bring" && signed && <BringDialog rows={bring} busy={busy === "bring"} first={currentWho() !== signed.user.id} onPick={(ids) => void doBring(ids)} onClose={() => (currentWho() === signed.user.id ? setOpen("") : void doBring([]))} />}
      {open === "menu" && signed && <AccountMenu email={signed.user.email} sync={sync} onClose={() => setOpen("")} onBring={() => void askBring(signed.user.id, false)} onLogout={() => setOpen("logout")} />}
      {open === "logout" && signed && <LogoutDialog uid={signed.user.id} onClose={() => setOpen("")} />}
    </>
  );
}

function label(s: SyncState | null): string {
  if (!s || s.phase === "off" || s.phase === "idle") return "저장됨";
  if (s.phase === "saving") return s.total > 1 ? `저장 중 ${s.done}/${s.total}` : "저장 중…";
  if (s.phase === "offline") return s.waiting ? `연결 끊김 · ${s.waiting}개 보관 중` : "연결 끊김";
  if (s.phase === "relogin") return "다시 로그인해 주세요";
  return "저장 실패 · 다시 시도";
}

function Note({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <p role="status" className="fixed inset-x-0 top-16 z-50 mx-auto flex w-[calc(100%-2rem)] max-w-md items-center gap-2 rounded-xl bg-neutral-900 px-4 py-3 text-sm text-white shadow-lg">
      <span className="min-w-0 flex-1">{text}</span>
      <button type="button" onClick={onClose} aria-label="안내 닫기" className="shrink-0 rounded px-1 text-neutral-300 hover:text-white">
        <Icon name="close" />
      </button>
    </p>
  );
}

function Sheet({ label: name, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/30 sm:items-center" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={name} className="relative flex max-h-[90dvh] w-full max-w-md flex-col overflow-y-auto rounded-t-2xl bg-white p-6 text-sm text-neutral-900 shadow-xl sm:rounded-2xl">
        <CloseX onClose={onClose} className="absolute top-3 right-3" />
        {children}
      </div>
    </div>
  );
}

function LoginDialog({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/auth/email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) setErr(j.error ?? "보내지 못했어요");
      else setSent(true);
    } catch {
      setErr("인터넷 연결을 확인해 주세요");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet label="로그인" onClose={onClose}>
      <h2 className="text-lg font-bold">로그인</h2>
      <p className="mt-1 text-neutral-600">로그인하면 다른 기기에서도 같은 자료를 볼 수 있어요. 로그인하지 않아도 지금처럼 쓸 수 있어요.</p>
      {sent ? (
        <div className="mt-5 rounded-xl bg-[#F2F5F9] p-4">
          <p className="flex items-center gap-1.5 font-semibold text-ink">
            <Icon name="mail" /> 메일을 보냈어요
          </p>
          <p className="mt-1 text-neutral-600">
            <b className="font-medium text-neutral-900">{email}</b> 메일함에서 로그인 링크를 눌러 주세요. <b className="font-medium text-neutral-900">이 브라우저</b>에서 열어야 해요.
          </p>
        </div>
      ) : (
        <>
          <a href="/api/auth/google" className={`${BTN} mt-5 w-full border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50`}>
            <GoogleMark /> 구글로 계속
          </a>
          <div className="my-4 flex items-center gap-3 text-xs text-neutral-400">
            <span className="h-px flex-1 bg-neutral-200" />또는<span className="h-px flex-1 bg-neutral-200" />
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy) void send();
            }}
            className="flex flex-col gap-2"
          >
            <label className="text-xs font-medium text-neutral-600" htmlFor="login-email">
              이메일
            </label>
            <input id="login-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="h-10 rounded-[10px] border border-neutral-300 px-3 text-base outline-none focus:border-ink sm:text-sm" />
            {err && <p role="alert" className="text-xs text-red-600">{err}</p>}
            <button type="submit" disabled={busy || !email} className={`${BTN} bg-ink text-white hover:bg-ink-soft disabled:opacity-50`}>
              <Icon name="mail" /> {busy ? "보내는 중…" : "로그인 링크 받기"}
            </button>
            <p className="text-xs text-neutral-500">비밀번호 없이, 메일로 받은 링크를 누르면 로그인돼요.</p>
          </form>
        </>
      )}
    </Sheet>
  );
}

function BringDialog({ rows: start, busy, first, onPick, onClose }: { rows: Row[]; busy: boolean; first: boolean; onPick: (ids: string[]) => void; onClose: () => void }) {
  const [rows, setRows] = useState(start);
  const chosen = rows.filter((r) => r.on);
  return (
    <Sheet label="체험 프로젝트 가져오기" onClose={onClose}>
      <h2 className="text-lg font-bold">{first ? "체험 중인 프로젝트를 내 계정으로 가져올까요?" : "체험 프로젝트 가져오기"}</h2>
      <p className="mt-1 text-neutral-600">고른 것만 내 계정에 복사해요. 체험 자료는 이 브라우저에 그대로 남아요 (로그아웃하면 다시 보여요).</p>
      {rows.length ? (
        <ul className="mt-4 flex flex-col divide-y divide-[#E1E6ED] rounded-xl bg-[#F2F5F9] px-1">
          {rows.map((r, i) => (
            <li key={r.d.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5">
                <input type="checkbox" checked={r.on} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, on: e.target.checked } : x)))} className="h-4 w-4 accent-[#1E2B45]" />
                <span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: r.d.color }} />
                <span className="min-w-0 flex-1 truncate font-medium">{r.d.name}</span>
                {r.d.sample && <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] text-neutral-500">예시</span>}
                <span className="shrink-0 text-xs text-neutral-500 tabular-nums">자료 {r.n}개</span>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-xl bg-[#F2F5F9] p-4 text-neutral-600">체험 저장소에 프로젝트가 없어요.</p>
      )}
      <p className="mt-2 text-xs text-neutral-500">예시 프로젝트는 처음엔 꺼져 있어요. 가져온 프로젝트는 클라우드에 저장돼요 (나중에 &apos;이 기기에만&apos;으로 바꿀 수 있어요).</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" disabled={busy} onClick={() => onPick([])} className={`${BTN} text-neutral-600 hover:bg-neutral-100`}>
          {first ? "가져오지 않기" : "닫기"}
        </button>
        <button type="button" disabled={busy || !chosen.length} onClick={() => onPick(chosen.map((r) => r.d.id))} className={`${BTN} bg-ink text-white hover:bg-ink-soft disabled:opacity-50`}>
          {busy ? "가져오는 중…" : `선택한 ${chosen.length}개 가져오기`}
        </button>
      </div>
    </Sheet>
  );
}

function AccountMenu({ email, sync, onClose, onBring, onLogout }: { email: string; sync: SyncState | null; onClose: () => void; onBring: () => void; onLogout: () => void }) {
  const [list, setList] = useState<{ d: Drawer; mode: "cloud" | "local" }[]>([]);
  const [all, setAll] = useState(0);
  const load = useCallback(async () => {
    const [ds, modes, n] = await Promise.all([listDrawers(), getCloudModes(), countPicks()]);
    setList(ds.map((d) => ({ d, mode: modeOf(d, modes) })));
    setAll(n);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 열 때 한 번 목록을 읽어요
    void load();
  }, [load]);
  const cloud = list.filter((x) => x.mode === "cloud").length;
  return (
    <Sheet label="내 계정" onClose={onClose}>
      <h2 className="flex items-center gap-1.5 text-lg font-bold">
        <Icon name="person" /> 내 계정
      </h2>
      <p className="mt-0.5 truncate text-neutral-600">{email}</p>
      <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#F2F5F9] px-4 py-3">
        <Icon name={sync?.phase === "offline" ? "cloudOff" : "cloud"} className="text-ink" />
        <span className="min-w-0 flex-1">
          <b className="font-semibold">{label(sync)}</b>
          <span className="block text-xs text-neutral-500">
            {sync?.phase === "offline" ? "이 기기에 보관했다가 연결되면 올려요" : sync?.lastAt ? `마지막 저장 ${new Date(sync.lastAt).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })}` : "바뀐 것만 뒤에서 올려요"} · 자료 {all}개
          </span>
        </span>
        <button type="button" onClick={() => void syncNow()} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-ink hover:bg-[#E8EDF4]">
          <Icon name="retry" /> 지금 저장
        </button>
      </div>
      <h3 className="mt-5 text-xs font-semibold text-neutral-500">
        프로젝트 저장 위치 · 클라우드 {cloud}개 · 이 기기에만 {list.length - cloud}개
      </h3>
      <ul className="mt-2 flex flex-col divide-y divide-neutral-100">
        {list.map(({ d, mode }) => (
          <li key={d.id} className="flex items-center gap-2 py-2">
            <span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: d.color }} />
            <span className="min-w-0 flex-1 truncate">{d.name}</span>
            {d.sample && <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] text-neutral-500">예시</span>}
            <div role="radiogroup" aria-label={`${d.name} 저장 위치`} className="flex shrink-0 rounded-full bg-neutral-100 p-0.5 text-xs">
              {(["cloud", "local"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => void setCloudModes({ [d.id]: m }).then(load)}
                  className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 ${mode === m ? "bg-white font-semibold text-ink shadow-sm" : "text-neutral-500 hover:text-neutral-800"}`}
                >
                  <Icon name={m === "cloud" ? "cloud" : "device"} /> {m === "cloud" ? "클라우드" : "이 기기에만"}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap justify-between gap-2 border-t border-neutral-100 pt-4">
        <button type="button" onClick={onBring} className={`${BTN} h-9 bg-[#F2F5F9] text-ink hover:bg-[#E8EDF4]`}>
          <Icon name="inbox" /> 체험 프로젝트 가져오기
        </button>
        <button type="button" onClick={onLogout} className={`${BTN} h-9 text-neutral-600 hover:bg-neutral-100`}>
          로그아웃
        </button>
      </div>
    </Sheet>
  );
}

function LogoutDialog({ uid, onClose }: { uid: string; onClose: () => void }) {
  const [waiting, setWaiting] = useState<number | null>(null);
  const [wipe, setWipe] = useState(false);
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    void countWaiting()
      .then((n) => mounted.current && setWaiting(n))
      .catch(() => {});
    return () => {
      mounted.current = false;
    };
  }, []);
  const go = async () => {
    setBusy(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    await switchAccountDb(null);
    if (wipe) await dropAccountDb(uid).catch(() => {});
    localStorage.removeItem(WS_KEY);
    localStorage.removeItem(EMAIL_KEY);
    location.replace("/");
  };
  return (
    <Sheet label="로그아웃" onClose={onClose}>
      <h2 className="text-lg font-bold">로그아웃할까요?</h2>
      <p className="mt-1 text-neutral-600">로그아웃하면 체험 화면으로 돌아가요. 내 계정 자료는 다시 로그인하면 보여요.</p>
      {!!waiting && (
        <p role="alert" className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-amber-900">
          아직 올리지 못한 것이 {waiting}개 있어요. 이 기기에 남겨 두면 다음에 로그인할 때 올라가요.
        </p>
      )}
      <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl bg-[#F2F5F9] px-4 py-3">
        <input type="checkbox" checked={wipe} onChange={(e) => setWipe(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#1E2B45]" />
        <span>
          <b className="font-medium">이 기기에서 내 계정 자료 삭제</b>
          <span className="block text-xs text-neutral-500">다른 사람과 함께 쓰는 컴퓨터라면 선택해 주세요. 서버에 올린 자료는 그대로예요{waiting ? " (올리지 못한 것은 사라져요)" : ""}.</span>
        </span>
      </label>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onClose} className={`${BTN} text-neutral-600 hover:bg-neutral-100`}>
          취소
        </button>
        <button type="button" disabled={busy} onClick={() => void go()} className={`${BTN} bg-ink text-white hover:bg-ink-soft disabled:opacity-50`}>
          {busy ? "로그아웃하는 중…" : "로그아웃"}
        </button>
      </div>
    </Sheet>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-[1.15em] w-[1.15em] shrink-0">
      <path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1-3.8 1-2.9 0-5.4-2-6.3-4.6H2.1v2.8A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.7 14a6.6 6.6 0 0 1 0-4.2V7H2.1a11 11 0 0 0 0 9.8z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.1-3.1A11 11 0 0 0 2.1 7l3.6 2.8C6.6 7.3 9.1 5.4 12 5.4z" />
    </svg>
  );
}
