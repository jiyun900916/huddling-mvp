"use client";
import { BTN_DANGER, BADGE, BTN_MAIN, BTN_SUB, BTN_TEXT } from "./ui";

// 🎞️ 필름통 프로젝트 정보 (decisions D35)
// - 기간: 날짜(시작·마감) 또는 글자 · 주체: 종류 + 이름 · 설명(D33) · 대표 사진(드로어 사진 또는 새로 올리기, 선택)
// - ProjectInfoEditor: 적는 창 하나 (줄 보기 필름통 · 묶음 [⋮] · 드로어 화면에서 같이 써요)
// - ProjectInfoLines / ProjectInfoSheet: 보여 주기

import { failNote } from "./failNote";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CanLabel, canLook } from "./Film";
import Icon from "./Icon";
import CloseX from "./CloseX";
import { StateIcon, StateMenu, stateName, statePill, stateTextColor } from "./WorkState";
import ColorUses from "./ColorUses";
import { tellUser } from "./DoneAsk";
import { useObjectUrl } from "./useObjectUrl";
import { showUndo } from "./Undo";
import LenHint from "./LenHint";
import FieldError from "./FieldError";
import { isFlipped, isTyping } from "@/lib/dateRange";
import { prepareImage } from "@/lib/image";
import { deleteDrawer, removeSampleDrawer, renameDrawer, restoreDrawer, setConfirmState, setDrawerInfo, setDrawerStatus } from "@/lib/store";
import More from "./More";
import { CONTACT_LEN, CONTACTS_MAX, MESSENGERS, SHARE_NAME_LEN, SHARES_MAX, contactName, linkOf, messengerOf, placeOf, type Contact, type Share } from "@/lib/contacts";
import NoteText, { isList } from "./NoteText";
import { canListify, listify, restyle, styleOf } from "@/lib/listify";
import { ConfirmChip, ConfirmPick, DeciderIcon } from "./Confirm";
import { markScheduleDone } from "./Schedule";
import { HL, TIP } from "./look";
import {
  CAN_DEFAULT,
  CAN_ITEMS,
  type CanItem,
  WORK_STATES,
  NOTE_MAX,
  OWNER_KINDS,
  PEOPLE_MAX,
  ROLE_HINTS,
  isEmail,
  type Drawer,
  type OwnerKind,
  type Person,
  type Pick,
  type WorkState,
} from "@/lib/types";

/** 🤝 협업 담당자 — 최종 컨펌한 사람이 먼저. 예전 "누구랑" 한 줄도 한 사람으로 (D50) */
export function peopleOf(d: Drawer): Person[] {
  const list = d.people?.length ? d.people : d.withWhom ? [{ role: "", name: d.withWhom }] : [];
  return [...list.filter((p) => p.confirm), ...list.filter((p) => !p.confirm)];
}
/** ✉️ 이메일 주소 복사 (기본 메일 앱이 없는 PC용, D51) */
function CopyEmail({ email }: { email: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      title={done ? "복사했어요" : `${email} 복사`}
      aria-label={`${email} 주소 복사`}
      onClick={() => {
        void navigator.clipboard?.writeText(email).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        });
      }}
      className="text-xs text-tertiary underline underline-offset-2 hover:text-primary"
    >
      {done ? "복사했어요" : "주소 복사"}
    </button>
  );
}

/** 💬 다른 연락 수단 하나 (D224): 주소면 새 탭으로 열고, 아이디면 눌러서 복사 — 메일 · 전화와 같은 작은 글자 */
function ContactLink({ c, who }: { c: Contact; who: string }) {
  const [done, setDone] = useState(false);
  const name = contactName(c);
  const look = "text-xs text-tertiary underline underline-offset-2 hover:text-primary";
  const url = linkOf(c.value);
  if (url)
    return (
      <a href={url.href} target="_blank" rel="noopener noreferrer" title={`${name} 열기 — ${c.value}`} aria-label={`${name}: ${who}에게 연락 (새 탭)`} className={look}>
        {name}
      </a>
    );
  return (
    <button
      type="button"
      title={done ? "복사했어요" : `${name} 아이디 ${c.value} 복사`}
      aria-label={`${name} 아이디 ${c.value} 복사`}
      onClick={() => {
        void navigator.clipboard?.writeText(c.value).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        });
      }}
      className={look}
    >
      {done ? "복사했어요" : name}
    </button>
  );
}

const personText = (p: Person) => `${p.confirm ? "✓ " : ""}${p.role ? `${p.role} ` : ""}${p.name}`;

/** 📌 드로어 화면 이름 옆: 눌러서 바로 바꾸는 상태 칸 (D49 · D157) */
export function StatusSelect({ drawer }: { drawer: Drawer }) {
  const st = drawer.status ?? null;
  return (
    <StateMenu
      state={st}
      label={`진행 상태: ${st ? stateName(st) : "상태 없음"}`}
      onPick={(s) => {
        void setDrawerStatus(drawer.id, s);
        if (s === "done") {
          void markScheduleDone(drawer); // 🔗 할 일도 모두 완료 (D246)
          const who = drawer.people?.findIndex((p) => p.confirm) ?? -1;
          if (who >= 0 && drawer.people![who].confirmState !== "done") void setConfirmState(drawer.id, who, "done"); // 결정권자도 컨펌됨
        }
      }}
      onNone={() => void setDrawerStatus(drawer.id, null)}
      className={`${BADGE.md} shrink-0 cursor-pointer whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-focus ${statePill(st ?? "none")}`}
    >
      <span aria-hidden className="text-[10px]">▾</span>
    </StateMenu>
  );
}

/** 예전 주최·클라이언트·팀 → 협업 (D49) */
export function kindOf(d: Drawer): OwnerKind | null {
  if (!d.ownerKind) return null;
  return d.ownerKind === "개인" ? "개인" : "협업";
}

/** "12.01 – 12.20" · "12.01 – 진행 중" · "~ 12.20 마감" · 글자 */
export function periodLabel(d: Drawer): string {
  if (d.periodText) return d.periodText;
  const year = new Date().getFullYear();
  const f = (iso: string) => {
    const [y, m, day] = iso.split("-");
    return `${Number(y) === year ? "" : `${y.slice(2)}.`}${m}.${day}`;
  };
  if (d.periodStart && d.periodEnd) return `${f(d.periodStart)} – ${f(d.periodEnd)}`;
  if (d.periodStart) return `${f(d.periodStart)} – 진행 중`;
  if (d.periodEnd) return `~ ${f(d.periodEnd)} 마감`;
  return "";
}

/** "협업 · OO문화재단 · 🤝 민지, 준호" · "개인" (D49) */
export function ownerLabel(d: Drawer): string {
  const people = peopleOf(d);
  return [kindOf(d), d.owner, people.length ? people.map(personText).join(" · ") : ""].filter(Boolean).join(" · ");
}

/** 대표 사진: 올린 사진 → 고른 드로어 사진(지운 픽이면 없음) */
export function labelPhotoOf(d: Drawer, picks: Pick[]): Blob | null {
  if (d.labelPhoto) return d.labelPhoto;
  const p = d.labelPickId ? picks.find((x) => x.id === d.labelPickId) : undefined;
  return p?.thumb ?? null;
}

export function hasInfo(d: Drawer): boolean {
  return !!(d.status || periodLabel(d) || ownerLabel(d) || d.note || d.labelPhoto || d.labelPickId);
}

export function LabelPhoto({ blob, className = "" }: { blob: Blob | null; className?: string }) {
  const src = useObjectUrl(blob);
  // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
  return src ? <img src={src} alt="" className={`w-full object-cover ${className}`} /> : null;
}

/** 필름통에 이 항목을 보일까요? (D133) */
export const canShow = (d: Drawer, item: CanItem) => (d.canShows ?? CAN_DEFAULT).includes(item);

/** 🎞️ 필름통 · 묶음에 보일 줄들 (D133): 고른 것 가운데 적어 둔 것만. 하나도 없으면 undefined → 이름만 크게 */
export function canInfoOf(drawer: Drawer, count: number) {
  const on = (item: CanItem) => canShow(drawer, item);
  const period = on("period") && periodLabel(drawer);
  const who = on("who") && (peopleOf(drawer).map((p) => p.name).join(", ") || [kindOf(drawer), drawer.owner].filter(Boolean).join(" · "));
  const note = on("note") && drawer.note;
  const status = on("status") && drawer.status;
  if (!status && !period && !who && !note && !on("count")) return undefined;
  return (
    <InfoList>
      {status && <InfoRow name="상태"><StatusText status={status} /></InfoRow>}
      {period && <InfoRow name="기간"><span className="block truncate">{period}</span></InfoRow>}
      {who && <InfoRow name="담당"><span className="block truncate">{who}</span></InfoRow>}
      {on("count") && <InfoRow name="자료">{count}개</InfoRow>}
      {note && <InfoRow name="설명"><span className="line-clamp-2 whitespace-pre-line">{note}</span></InfoRow>}
    </InfoList>
  );
}

/** 홈 묶음 카드 아래 한 줄: ● 상태 · 담당 · 자료 N개 …… 기간 (이름표 없이, 고른 것만 · 설명은 마우스를 올리면) */
export function canLineOf(drawer: Drawer, count: number) {
  const on = (item: CanItem) => canShow(drawer, item);
  const period = on("period") && periodLabel(drawer);
  const who = on("who") && (peopleOf(drawer).map((p) => p.name).join(", ") || [kindOf(drawer), drawer.owner].filter(Boolean).join(" · "));
  const note = on("note") && drawer.note;
  const status = on("status") && drawer.status;
  const left = [
    status && (
      <span key="s" title="진행 상태" className="inline-flex shrink-0 items-center gap-1.5 text-secondary">{/* 덜어내기 (V4): 색은 점에만, 글자는 회색 */}
        <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: stateTextColor(status) }} />
        {stateName(status)}
      </span>
    ),
    who && <span key="w" title="담당" className="min-w-0 truncate">{who}</span>,
    on("count") && <span key="c" title="자료 수" className="shrink-0">자료 {count}개</span>,
  ].filter(Boolean);
  if (!left.length && !period) return undefined;
  return (
    <div title={note || undefined} className="flex min-w-0 items-center gap-1.5 text-xs text-tertiary">
      {left.map((el, i) => (
        <span key={i} className="flex min-w-0 items-center gap-1.5">
          {i > 0 && <span aria-hidden className="text-faint">·</span>}
          {el}
        </span>
      ))}
      {period && <span title="기간" className="ml-auto shrink-0 tabular-nums">{period}</span>}
    </div>
  );
}

/** 프로젝트 정보는 어디서나 그림 없이 "이름표  내용" 목록 (D135) */
export function InfoList({ dark, wide, children }: { dark?: boolean; wide?: boolean; children: ReactNode }) {
  return <dl className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)] ${wide ? "gap-x-4 gap-y-1" : "gap-x-2 gap-y-0.5"} ${dark ? "[&_dt]:text-white/75" : "[&_dt]:text-tertiary"}`}>{children}</dl>;
}
export function InfoRow({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="contents">
      <dt className="whitespace-nowrap">{name}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}
export function StatusText({ status, dark }: { status: WorkState; dark?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium ${dark ? "" : "text-primary"}`} style={dark ? { color: stateTextColor(status, dark) } : undefined}>
      <StateIcon state={status} dark={dark} bright={!dark} /> {stateName(status)}
    </span>
  );
}

/** 기간 · 주체 · 설명 줄들 */
export function ProjectInfoLines({
  drawer,
  noteLines = 3,
  dark,
  noStatus,
  chips,
  onPeriod,
}: {
  drawer: Drawer;
  noteLines?: 2 | 3 | 4;
  dark?: boolean;
  noStatus?: boolean; // 드로어 화면은 이름 옆에 따로 있어요
  chips?: boolean; // 담당자를 한 줄에 한 사람씩, 연락처도 (드로어 화면 · 폰 카드)
  onPeriod?: () => void; // 🗓️ 기간을 누르면 📅 일정으로 (D52)
}) {
  const people = peopleOf(drawer);
  const period = periodLabel(drawer);
  const who = [kindOf(drawer), drawer.owner].filter(Boolean).join(" · ");
  const clamp = { 2: "line-clamp-2", 3: "line-clamp-3", 4: "line-clamp-4" }[noteLines];
  return (
    <InfoList dark={dark} wide={chips}>
      {!noStatus && drawer.status && <InfoRow name="상태"><StatusText status={drawer.status} dark={dark} /></InfoRow>}
      {period && (
        <InfoRow name="기간">
          {onPeriod ? (
            <button type="button" onClick={onPeriod} title="일정 보기" className="max-w-full truncate text-left underline-offset-4 hover:underline">
              {period}
            </button>
          ) : (
            <span className="block truncate">{period}</span>
          )}
        </InfoRow>
      )}
      {who && <InfoRow name="구분"><span className="block truncate">{who}</span></InfoRow>}
      {people.length > 0 && (
        <InfoRow name="담당">
          {chips ? (
            <ul className="flex flex-col gap-1" aria-label="협업 담당자">
              {people.map((p, i) => (
                <li key={i} className="flex min-w-0 flex-wrap items-center gap-x-2">
                  <span className="min-w-0 truncate">{[p.role, p.name].filter(Boolean).join(" ")}</span>
                  {p.confirm && <ConfirmChip state={p.confirmState} who={p.name} onPick={drawer.people?.[i] ? (st) => void setConfirmState(drawer.id, i, st) : undefined} />}
                  {/* 누르면 내 메일 앱 · 전화 (D51) */}
                  {p.email && (
                    <>
                      <a href={`mailto:${p.email}?subject=${encodeURIComponent(`[${drawer.name}] `)}`} title={`${p.email} 로 메일 쓰기`} aria-label={`${p.name}에게 이메일 쓰기`} className="text-xs text-tertiary underline underline-offset-2 hover:text-primary">
                        메일
                      </a>
                      <CopyEmail email={p.email} />
                    </>
                  )}
                  {p.phone && (
                    <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} title={`${p.phone} 전화 걸기`} aria-label={`${p.name}에게 전화 걸기`} className="text-xs text-tertiary underline underline-offset-2 hover:text-primary">
                      전화
                    </a>
                  )}
                  {p.contacts?.map((c, k) => <ContactLink key={k} c={c} who={p.name} />)}
                </li>
              ))}
            </ul>
          ) : (
            <span className="block truncate">{people.map((p) => p.name).join(", ")}</span>
          )}
        </InfoRow>
      )}
      {chips && !!drawer.shares?.length && (
        <InfoRow name="공유">
          {/* 🔗 공유 공간 (D224): 이름만 보이고, 누르면 새 탭 · 서비스 이름은 옆에 작게 */}
          <ul className="flex min-w-0 flex-wrap gap-x-3 gap-y-0.5" aria-label="공유 공간">
            {drawer.shares.map((x, k) => (
              // 백업에서 들어온 이상한 주소(javascript: 등)는 열지 않아요
              <li key={k} className="min-w-0 max-w-full">
                <a href={linkOf(x.url)?.href ?? "#"} target="_blank" rel="noopener noreferrer" title={x.url} className="inline-flex max-w-full items-baseline gap-1 underline-offset-4 hover:underline">
                  <span className="truncate">{x.name || placeOf(x.url)}</span>
                  {x.name && <span className="shrink-0 text-xs text-tertiary">{placeOf(x.url)}</span>}
                  <span className="sr-only"> (새 탭)</span>
                </a>
              </li>
            ))}
          </ul>
        </InfoRow>
      )}
      {drawer.note && (
        <InfoRow name="설명">
          {/* 📋 "- " 줄은 목록으로 (D225) — 목록이면 높이로 자르고, 아니면 지금처럼 … */}
          {chips ? (
            <More lines={noteLines} box={/^\s*(?:[-•·]|\d{1,3}[.)])\s/m.test(drawer.note)}>
              <NoteText text={drawer.note} />
            </More>
          ) : /^\s*(?:[-•·]|\d{1,3}[.)])\s/m.test(drawer.note) ? (
            <div className="overflow-hidden" style={{ maxHeight: `${noteLines}lh` }}>
              <NoteText text={drawer.note} />
            </div>
          ) : (
            <span className={`${clamp} whitespace-pre-line`}>{drawer.note}</span>
          )}
        </InfoRow>
      )}
    </InfoList>
  );
}

/** 폰: 필름통을 누르면 아래에서 올라오는 정보 카드 */
export function ProjectInfoSheet({
  drawer,
  picks,
  onEdit,
  onClose,
}: {
  drawer: Drawer;
  picks: Pick[];
  onEdit: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  const photo = labelPhotoOf(drawer, picks);
  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-3 sm:items-center"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal aria-label={`${drawer.name} 프로젝트 정보`} className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl">
        <CloseX onClose={onClose} className="absolute right-3 top-3 z-[1] bg-white/90" />
        {photo && <LabelPhoto blob={photo} className="aspect-[16/9]" />}
        <div className="p-5">
          <p className={`mb-2 flex items-center gap-2 text-lg font-semibold ${photo ? "" : "pr-8"}`}>
            <span className="h-3 w-3 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: drawer.color }} aria-hidden />
            {drawer.name}
            <span className="text-sm font-normal text-tertiary">{picks.length}</span>
          </p>
          {hasInfo(drawer) ? (
            <div className="flex flex-col gap-0.5 text-sm text-primary">
              <ProjectInfoLines drawer={drawer} noteLines={4} chips />
            </div>
          ) : (
            <p className="text-sm text-tertiary">아직 프로젝트 정보가 없어요</p>
          )}
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={onEdit} className={BTN_SUB}>
              <Icon name="edit" /> {hasInfo(drawer) ? "수정" : "정보 적기"}
            </button>
            <Link href={`/drawer/${drawer.id}`} className="ml-auto rounded-lg bg-action px-4 py-2 text-sm font-medium text-on-action hover:bg-action-hover">
              프로젝트 열기 <Icon name="next" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PickThumb({ pick, on, onClick }: { pick: Pick; on: boolean; onClick: () => void }) {
  const src = useObjectUrl(pick.thumb);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      aria-label={pick.memo || pick.title || pick.siteName || "캡처"}
      className={`aspect-square overflow-hidden rounded-md bg-muted ring-offset-1 ${on ? "ring-2 ring-strong" : "hover:opacity-80"}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob */}
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <span className="text-xs text-tertiary">{pick.siteName.slice(0, 1)}</span>}
    </button>
  );
}

/** ✏️ 프로젝트 정보 적기 창 */
export function ProjectInfoEditor({ drawer, picks, onClose }: { drawer: Drawer; picks: Pick[]; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(drawer.name);
  const [nameFail, setNameFail] = useState("");
  const [asking, setAsking] = useState(false); // 🗑️ 지울지 한 번 더 묻기
  const [mode, setMode] = useState<"date" | "text">(drawer.periodText ? "text" : "date");
  const [start, setStart] = useState(drawer.periodStart ?? "");
  const [end, setEnd] = useState(drawer.periodEnd ?? "");
  const [tried, setTried] = useState(false); // 저장을 눌러 봤어요
  const endRef = useRef<HTMLInputElement>(null);
  const badEnd = isFlipped(start, end) && (tried || !isTyping(start, end)); // D384
  const [ptext, setPtext] = useState(drawer.periodText ?? "");
  const [kind, setKind] = useState<OwnerKind | null>(kindOf(drawer));
  const [owner, setOwner] = useState(drawer.owner ?? "");
  // open = 연락처 칸을 펼쳤나요 (창 안에서만 써요, 저장 안 함 · 사용자: 추가할 때만 보이게)
  const [people, setPeople] = useState<(Person & { open?: boolean })[]>(() => (drawer.people?.length ? drawer.people : drawer.withWhom ? [{ role: "", name: drawer.withWhom }] : []));
  const setPerson = (i: number, patch: Partial<Person & { open?: boolean }>) => setPeople((list) => list.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  // 💬 다른 연락 수단 (D224): 주소를 붙여 넣으면 종류를 알아서 골라요
  const setContact = (i: number, k: number, patch: Partial<Contact>) =>
    setPeople((list) => list.map((p, j) => (j === i ? { ...p, contacts: (p.contacts ?? []).map((c, m) => (m === k ? { ...c, ...patch } : c)) } : p)));
  const addContact = (i: number) => setPeople((list) => list.map((p, j) => (j === i ? { ...p, open: true, contacts: [...(p.contacts ?? []), { kind: "kakao", value: "" }] } : p)));
  const dropContact = (i: number, k: number) => setPeople((list) => list.map((p, j) => (j === i ? { ...p, contacts: (p.contacts ?? []).filter((_, m) => m !== k) } : p)));
  // 🔗 공유 공간 (D224)
  const [shares, setShares] = useState<Share[]>(drawer.shares ?? []);
  const setShare = (k: number, patch: Partial<Share>) => setShares((list) => list.map((x, m) => (m === k ? { ...x, ...patch } : x)));
  const [status, setStatus] = useState<WorkState | null>(drawer.status ?? null);
  const [note, setNote] = useState(drawer.note ?? "");
  const [noteWas, setNoteWas] = useState<string | null>(null); // 📋 목록으로 정리하기 전 글 (되돌리기용, D225)
  const [photo, setPhoto] = useState<Blob | null>(drawer.labelPhoto ?? null);
  const [pickId, setPickId] = useState<string | null>(drawer.labelPickId ?? null);
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const withThumb = picks.filter((p) => p.thumb);
  const shown = photo ?? (pickId ? (picks.find((p) => p.id === pickId)?.thumb ?? null) : null);
  // 🎞️ 필름통에 보일 것 (D133) — 꺼도 적어 둔 내용과 고른 사진은 그대로 있어요
  const [shows, setShows] = useState<CanItem[]>(drawer.canShows ?? CAN_DEFAULT);
  const [color, setColor] = useState<string | null>(drawer.colorOwn ? drawer.color : null); // 🎨 직접 고른 색 (D134)
  const flip = (item: CanItem) => {
    setShows((was) => (was.includes(item) ? was.filter((x) => x !== item) : [...was, item]));
    if (item === "photo") setChoosing(false);
  };

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const draft: Drawer = {
    ...drawer,
    status,
    note,
    owner,
    ownerKind: kind,
    people: people.filter((p) => p.name.trim()),
    shares,
    withWhom: "",
    periodStart: mode === "date" ? start || null : null,
    periodEnd: mode === "date" ? end || null : null,
    periodText: mode === "text" ? ptext : "",
    canShows: shows,
  };

  const upload = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try {
      const { thumb } = await prepareImage(f);
      setPhoto(thumb);
      setPickId(null);
      setChoosing(false);
    } catch {
      void tellUser("이 파일은 사진으로 못 읽었어요");
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const want = name.trim();
    if (!want) return setNameFail("이름을 적어 주세요");
    if (mode === "date" && isFlipped(start, end)) {
      setTried(true);
      return endRef.current?.focus();
    }
    if (want !== drawer.name && !(await renameDrawer(drawer.id, want))) return setNameFail("같은 이름의 프로젝트가 이미 있어요");
    void setDrawerInfo(drawer.id, {
      periodStart: mode === "date" ? start || null : null,
      periodEnd: mode === "date" ? end || null : null,
      periodText: mode === "text" ? ptext : "",
      ownerKind: kind,
      owner,
      people,
      shares,
      status,
      note,
      labelPhoto: photo,
      labelPickId: photo ? null : pickId,
      canShows: shows,
      ...(color ? { color, colorOwn: true } : {}),
    });
    onClose();
  };

  /** 🗑️ 프로젝트만 지워요. 자료는 남고, 5초 안에 되돌릴 수 있어요 (D97) */
  const remove = async () => {
    onClose();
    if (window.location.pathname === `/drawer/${drawer.id}`) router.push("/");
    if (drawer.sample) return removeSampleDrawer(drawer.id).catch(() => tellUser(failNote("sample-del", "예시를 지우지 못했어요. 새로고침한 뒤 다시 눌러 주세요."))); // D205
    await deleteDrawer(drawer.id);
    showUndo(`‘${drawer.name}’ 프로젝트를 삭제했어요`, () => restoreDrawer(drawer.id));
  };

  const field = "w-full rounded-lg border border-control px-3 py-2 text-base outline-none focus:border-strong sm:text-sm";
  const cell = field.replace("w-full", "").replace("px-3", "px-2"); // 담당자 줄 칸 (너비는 따로)
  const seg = (on: boolean) =>
    `rounded-full px-3 py-1 text-xs ${on ? "bg-muted font-medium text-primary" : "text-secondary hover:text-primary"}`;
  const label = "mb-1.5 flex items-center gap-2 text-xs font-medium text-tertiary";

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-3 sm:items-center"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal
        aria-label={`${drawer.name} 프로젝트 정보`}
        className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
      >
        {/* 제목 줄은 안 밀려요: 길게 내려도 ✕가 보이게 (D136) */}
        <div className="flex shrink-0 items-center gap-2 border-b border-subtle py-3 pl-5 pr-3">
          <p className="flex min-w-0 flex-1 items-center gap-2 font-semibold">
            <span className="h-3 w-3 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: color ?? drawer.color }} aria-hidden />
            프로젝트 정보
            <span className="truncate text-xs font-normal text-tertiary">이름 말고는 안 적어도 돼요</span>
          </p>
          <CloseX onClose={onClose} />
        </div>
        <div className="flex flex-col gap-5 overflow-y-auto p-5">

          {/* ✏️ 이름 (S13 · D97) */}
          <section>
            <p className={label}>이름</p>
            <input
              aria-label="프로젝트 이름"
              aria-invalid={!!nameFail}
              value={name}
              maxLength={40}
              onChange={(e) => {
                setName(e.target.value);
                setNameFail("");
              }}
              className={`${field} ${nameFail ? "border-error" : ""}`}
            />
            {nameFail && (
              <p role="alert" className="mt-1 text-xs text-error">
                {nameFail}
              </p>
            )}
            {!nameFail && <LenHint value={name} kind="title" />}
          </section>

          {/* 📌 진행 상태 (D49) */}
          <section>
            <p className={label}>진행 상태</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="진행 상태">
              {WORK_STATES.map(([k, name]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={status === k}
                  onClick={() => setStatus(status === k ? null : k)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${
                    status === k ? "border-transparent bg-selected font-semibold text-selected" : "border-default text-secondary hover:border-hover hover:text-selected"
                  }`}
                >
                  <StateIcon state={k} bright />
                  <span>{name}</span>
                </button>
              ))}
            </div>
          </section>

          {/* 🎞️ 필름통에 보일 것 (D133) */}
          <section>
            <p className={label}>
              필름통에 보일 것
              <span className="font-normal text-tertiary">모두 끄면 이름만 크게 보여요</span>
            </p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="필름통에 보일 것">
              {CAN_ITEMS.map(([k, name]) => {
                const on = shows.includes(k);
                return (
                  <button
                    key={k}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => flip(k)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${on ? "border-transparent bg-selected font-semibold text-selected" : "border-default text-secondary hover:border-hover hover:text-selected"}`}
                  >
                    {on && <span aria-hidden>✓</span>}
                    {name}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 🎨 용도별 색 (D134) */}
          <section>
            <p className={label}>색</p>
            <ColorUses value={color} onPick={setColor} />
            {/* 미리보기: 지금 적은 것 그대로 */}
            <div aria-label="필름통 미리보기" role="img" className="mx-auto mt-3 flex h-44 w-40 flex-col justify-center rounded-xl p-2.5" style={canLook(color ?? drawer.color, !!color)}>
              <CanLabel name={name.trim() || "이름"} photo={shows.includes("photo") && shown ? <LabelPhoto blob={shown} className="aspect-[4/3]" /> : undefined} info={canInfoOf(draft, picks.length)} />
            </div>
          </section>

          {/* 대표 사진: 필름통에 보이기로 했을 때만 */}
          {shows.includes("photo") && (
          <section>
            <p className={label}>대표 사진</p>
            <div className="flex items-start gap-3">
              <div className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-default bg-page px-2 text-center text-xs text-tertiary">
                {shown ? <LabelPhoto blob={shown} className="h-full" /> : "사진을 선택해 주세요"}
              </div>
              <div className="flex flex-col items-start gap-1">
                {withThumb.length > 0 && (
                  <button type="button" onClick={() => setChoosing((v) => !v)} className="text-sm text-secondary hover:underline">
                    <Icon name="image" /> 이 프로젝트 사진에서 선택
                  </button>
                )}
                <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} aria-busy={busy} className="text-sm text-secondary hover:underline">
                  <Icon name="folder" /> {busy ? "줄이는 중…" : "새 사진 추가"}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    void upload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>
            {choosing && (
              <div className="mt-2 grid max-h-40 grid-cols-6 gap-1.5 overflow-y-auto" role="group" aria-label="프로젝트 사진">
                {withThumb.map((p) => (
                  <PickThumb
                    key={p.id}
                    pick={p}
                    on={!photo && pickId === p.id}
                    onClick={() => {
                      setPhoto(null);
                      setPickId(p.id);
                      setChoosing(false);
                    }}
                  />
                ))}
              </div>
            )}
          </section>
          )}

          {/* 기간: 날짜 또는 글자 */}
          <section>
            <div className={label}>
              기간
              <span className="ml-auto flex gap-0.5">
                <button type="button" onClick={() => setMode("date")} aria-pressed={mode === "date"} className={seg(mode === "date")}>
                  <Icon name="cal" /> 캘린더 입력
                </button>
                <button type="button" onClick={() => setMode("text")} aria-pressed={mode === "text"} className={seg(mode === "text")}>
                  <Icon name="edit" /> 직접 입력
                </button>
              </span>
            </div>
            {mode === "date" ? (
              <div className="flex items-center gap-2">
                <input type="date" aria-label="시작일" value={start} onChange={(e) => setStart(e.target.value)} className={`${field} min-w-0 max-sm:px-2`} />
                <span className="text-tertiary">–</span>
                <input ref={endRef} type="date" aria-label="마감일" aria-invalid={badEnd} aria-describedby={badEnd ? "period-err" : undefined} value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} className={`${field} min-w-0 max-sm:px-2`} />
              </div>
            ) : (
              <input value={ptext} maxLength={30} onChange={(e) => setPtext(e.target.value)} placeholder="예: 11월 중, 상반기" className={field} />
            )}
            {mode === "date" && <FieldError id="period-err" text={badEnd ? "마감일은 시작일과 같거나 뒤여야 해요" : ""} />}
            {mode === "date" && !badEnd && <p className="mt-1 text-xs text-tertiary">마감일을 비우면 ‘진행 중’으로 보여요</p>}
          </section>

          {/* 주체: 종류 + 이름 */}
          <section>
            <p className={label}>개인 · 협업</p>
            <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="주체 종류">
              {OWNER_KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={kind === k}
                  onClick={() => setKind(kind === k ? null : k)}
                  className={`rounded-full border px-3 py-1 text-sm ${
                    kind === k ? "border-transparent bg-selected font-semibold text-selected" : "border-default text-secondary hover:border-hover hover:text-selected"
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <input aria-label="어디서" value={owner} maxLength={40} onChange={(e) => setOwner(e.target.value)} placeholder="어디서 (예: OO문화재단, 카페 A, 학교 동아리)" className={field} />
            </div>
          </section>

          {/* 🤝 협업 담당자: 역할 + 이름 + 최종 컨펌 (D50) */}
          <section>
            <p className={label}>
              <Icon name="people" /> 담당자
              <span className="font-normal text-tertiary">누가 무엇을 맡았나요</span>
            </p>
            <datalist id="role-hints">
              {ROLE_HINTS.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
            <ul className="flex flex-col gap-1.5">
              {people.map((p, i) => (
                <li key={i} className="flex flex-col gap-1 rounded-lg border border-default bg-white p-1.5">
                  <div className="flex items-center gap-1.5">
                  <input
                    aria-label={`${i + 1}번째 역할`}
                    list="role-hints"
                    value={p.role}
                    maxLength={12}
                    onChange={(e) => setPerson(i, { role: e.target.value })}
                    placeholder="역할"
                    className={`${cell} w-20 shrink-0`}
                  />
                  <input
                    aria-label={`${i + 1}번째 이름`}
                    value={p.name}
                    maxLength={20}
                    onChange={(e) => setPerson(i, { name: e.target.value })}
                    placeholder="이름"
                    className={`${cell} min-w-0 flex-1`}
                  />
                  {/* 👑 아이콘만 — 글씨 "결정권자"는 마우스를 올리거나 키보드로 갔을 때만 (사용자) */}
                  <button
                    type="button"
                    aria-pressed={!!p.confirm}
                    aria-label="결정권자 (최종 컨펌하는 사람)"
                    onClick={() => setPerson(i, { confirm: !p.confirm })}
                    className={`group/dc relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-base ${
                      p.confirm ? HL.on : `border-default text-tertiary ${HL.hover}`
                    }`}
                  >
                    <DeciderIcon />
                    <span aria-hidden className={`pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 hidden -translate-x-1/2 whitespace-nowrap ${TIP} group-hover/dc:block group-focus-visible/dc:block`}>
                      결정권자
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`${p.name || "이 사람"} 빼기`}
                    onClick={() => setPeople((list) => list.filter((_, j) => j !== i))}
                    className="shrink-0 rounded-full px-1.5 py-1 text-tertiary hover:bg-hover hover:text-primary"
                  >
                    ✕
                  </button>
                  </div>
                  {/* 컨펌 상태는 왕관을 켰을 때만 (사용자) */}
                  {p.confirm && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-xs text-secondary">
                      컨펌 상태
                      <ConfirmPick state={p.confirmState} who={p.name || `${i + 1}번째 사람`} onPick={(st) => setPerson(i, { confirmState: st })} />
                    </div>
                  )}
                  {/* ✉️ · 📞 (D51) — 적어 둔 게 있거나 [＋ 연락처]를 눌렀을 때만 */}
                  {!(p.open || p.email || p.phone || p.contacts?.length) ? (
                    <button type="button" onClick={() => setPerson(i, { open: true })} className="min-h-6 w-fit px-1 text-xs text-secondary hover:underline">
                      ＋ 연락처 (<Icon name="mail" /> 이메일 · <Icon name="phone" /> 전화 · <Icon name="chat" /> 메신저)
                    </button>
                  ) : (
                  <>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="email"
                      inputMode="email"
                      aria-label={`${i + 1}번째 이메일`}
                      value={p.email ?? ""}
                      maxLength={80}
                      onChange={(e) => setPerson(i, { email: e.target.value })}
                      placeholder="이메일"
                      aria-invalid={!!p.email && !isEmail(p.email.trim())}
                      className={`${cell} min-w-0 flex-[3] ${p.email && !isEmail(p.email.trim()) ? "border-error" : ""}`}
                    />
                    <input
                      type="tel"
                      inputMode="tel"
                      aria-label={`${i + 1}번째 전화`}
                      value={p.phone ?? ""}
                      maxLength={20}
                      onChange={(e) => setPerson(i, { phone: e.target.value })}
                      placeholder="전화"
                      className={`${cell} min-w-0 flex-[2]`}
                    />
                  </div>
                  {(p.contacts ?? []).map((c, k) => (
                    <div key={k} className="flex items-center gap-1.5">
                      <select
                        aria-label={`${i + 1}번째 사람의 연락 수단 ${k + 1} 종류`}
                        value={c.kind}
                        onChange={(e) => setContact(i, k, { kind: e.target.value })}
                        className={`${cell} w-[5.5rem] shrink-0 bg-white`}
                      >
                        {MESSENGERS.map((m) => (
                          <option key={m.key} value={m.key}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                      {c.kind === "etc" && (
                        <input aria-label={`${i + 1}번째 사람의 연락 수단 ${k + 1} 이름`} value={c.label ?? ""} maxLength={12} onChange={(e) => setContact(i, k, { label: e.target.value })} placeholder="이름" className={`${cell} w-20 shrink-0`} />
                      )}
                      <input
                        aria-label={`${i + 1}번째 사람의 연락 수단 ${k + 1}`}
                        value={c.value}
                        maxLength={CONTACT_LEN}
                        onChange={(e) => {
                          const kind = messengerOf(e.target.value);
                          setContact(i, k, { value: e.target.value, ...(kind && kind !== c.kind ? { kind } : {}) });
                        }}
                        placeholder="주소 또는 아이디"
                        className={`${cell} min-w-0 flex-1`}
                      />
                      <button type="button" aria-label={`연락 수단 ${k + 1} 빼기`} onClick={() => dropContact(i, k)} className="h-8 w-8 shrink-0 rounded-full text-tertiary hover:bg-hover hover:text-primary">
                        ✕
                      </button>
                    </div>
                  ))}
                  {(p.contacts?.length ?? 0) < CONTACTS_MAX && (
                    <button type="button" onClick={() => addContact(i)} className="min-h-6 w-fit px-1 text-xs text-secondary hover:underline">
                      ＋ 다른 연락 수단 <span className="text-tertiary">카톡 · 슬랙 · 디스코드 …</span>
                    </button>
                  )}
                  </>
                  )}
                </li>
              ))}
            </ul>
            {people.length < PEOPLE_MAX && (
              <button
                type="button"
                onClick={() => setPeople((list) => [...list, { role: "", name: "" }])}
                className="mt-1.5 text-sm text-secondary hover:underline"
              >
                ＋ 사람 더하기
              </button>
            )}
            {/* 결정권자가 아직 없을 때만 안내 한 줄 — 정하면 사라져요 */}
            {people.length > 0 && !people.some((p) => p.confirm) && (
              <p className="hang mt-1.5 text-xs text-tertiary">
                <span className="hang-i" aria-hidden><DeciderIcon /></span>왕관을 누르면 결정권자가 되고, 컨펌 상태를 정할 수 있어요
              </p>
            )}
            {people.length === 0 && <p className="mt-0.5 text-xs text-tertiary">예: 대표 김OO <DeciderIcon /> 결정권자 · 디자인 민지 · 회계 준호</p>}
            {people.some((p) => p.email || p.phone || p.contacts?.length) && (
              <p className="mt-1 text-xs text-tertiary">연락처는 이 브라우저에만 저장돼요. [백업 내려받기]로 받은 파일에는 들어가니 남에게 줄 땐 조심해요.</p>
            )}
          </section>

          {/* 🔗 공유 공간 (D224): 웹하드 · 피그마 · 노션 … 주소만, 비밀번호는 안 적어요 */}
          <section>
            <p className={label}>
              <Icon name="link" /> 공유 공간
              <span className="font-normal text-tertiary">웹하드 · 피그마 · 노션 등 주소</span>
            </p>
            {shares.length > 0 && (
              <ul className="flex flex-col gap-1.5">
                {shares.map((x, k) => (
                  <li key={k} className="flex items-center gap-1.5">
                    <input
                      aria-label={`공유 공간 ${k + 1} 주소`}
                      value={x.url}
                      maxLength={500}
                      inputMode="url"
                      onChange={(e) => setShare(k, { url: e.target.value })}
                      placeholder="주소 붙여 넣기"
                      aria-invalid={!!x.url.trim() && !linkOf(x.url)}
                      className={`${cell} min-w-0 flex-[3] ${x.url.trim() && !linkOf(x.url) ? "border-error" : ""}`}
                    />
                    <input
                      aria-label={`공유 공간 ${k + 1} 이름`}
                      value={x.name ?? ""}
                      maxLength={SHARE_NAME_LEN}
                      onChange={(e) => setShare(k, { name: e.target.value })}
                      placeholder={x.url.trim() ? placeOf(x.url) : "이름 (선택)"}
                      className={`${cell} min-w-0 flex-[2]`}
                    />
                    <button type="button" aria-label={`공유 공간 ${k + 1} 빼기`} onClick={() => setShares((list) => list.filter((_, m) => m !== k))} className="h-8 w-8 shrink-0 rounded-full text-tertiary hover:bg-hover hover:text-primary">
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {shares.length < SHARES_MAX && (
              <button type="button" onClick={() => setShares((list) => [...list, { url: "" }])} className={`${shares.length ? "mt-1.5" : ""} text-sm text-secondary hover:underline`}>
                ＋ 공유 주소 더하기
              </button>
            )}
            {shares.length > 0 && <p className="mt-1 text-xs text-tertiary">주소만 적어요. 비밀번호는 적지 마세요 — 백업 파일에 그대로 들어가요.</p>}
          </section>

          {/* 설명 (D33) */}
          <section>
            <p className={label}>
              설명
              <span className="ml-auto font-normal text-tertiary">
                {note.length}/{NOTE_MAX}
              </span>
            </p>
            <textarea
              value={note}
              maxLength={NOTE_MAX}
              rows={3}
              onChange={(e) => {
                setNote(e.target.value);
                setNoteWas(null);
              }}
              placeholder="예: 숫자를 크게 쓰는 포스터, 보라·주황 톤"
              className={`${field} resize-none`}
            />
            {/* 📋 길게 쓴 설명 → 목록 (D225): 누를 때만 바뀌고, 저장 전엔 되돌릴 수 있어요 · 모양은 - 또는 1. */}
            {(canListify(note) || isList(note)) && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-secondary">
                <span>
                  <Icon name="list" /> {isList(note) ? "목록 모양" : "목록으로 정리"}
                </span>
                <span role="group" aria-label="목록 모양" className="inline-flex rounded-full bg-muted p-0.5">
                  {(["-", "1."] as const).map((st) => {
                    const on = isList(note) && styleOf(note) === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          if (noteWas === null) setNoteWas(note);
                          setNote(isList(note) ? restyle(note, st) : listify(note, st));
                        }}
                        className={`min-h-6 rounded-full px-2.5 tabular-nums ${on ? "bg-white font-medium text-primary shadow-sm" : "text-secondary hover:text-primary"}`}
                      >
                        {st === "-" ? "- 점" : "1. 번호"}
                      </button>
                    );
                  })}
                </span>
                {noteWas !== null && (
                  <button type="button" onClick={() => { setNote(noteWas); setNoteWas(null); }} className="min-h-6 hover:underline">
                    <Icon name="retry" /> 원래 글로
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
        {asking ? (
          <div role="alertdialog" aria-label="프로젝트 삭제" className="flex flex-col gap-3 border-t border-subtle px-5 py-3">
            <p className="text-sm">
              <b className="font-semibold">‘{drawer.name}’ 프로젝트를 삭제할까요?</b>
              <span className="mt-0.5 block text-tertiary">
                {drawer.sample ? "예시 사진도 함께 지워져요." : picks.length ? <>{"보드와 일정도 사라져요. 자료 "}{picks.length}{"개는 안 지워져요 (다른 프로젝트에 없으면 홈의 "}<Icon name="folder" />{" 미지정에 남아요)."}</> : "보드와 일정도 사라져요."}
              </span>
            </p>
            <div className="flex justify-end gap-2">
              {/* 기본으로 고른 건 [취소] (D205): Enter를 눌러도 안 지워져요 */}
              <button type="button" autoFocus onClick={() => setAsking(false)} className="rounded-lg px-4 py-2 text-sm font-medium text-primary ring-1 ring-inset ring-default hover:bg-hover">
                취소
              </button>
              <button type="button" onClick={() => void remove()} className={BTN_DANGER}>
                삭제
              </button>
            </div>
          </div>
        ) : (
        <div className="flex gap-2 border-t border-subtle px-5 py-3">
          <button type="button" onClick={() => setAsking(true)} className="-ml-2 rounded-lg px-3 py-2 text-sm text-secondary hover:bg-hover">
            <Icon name="trash" /> 프로젝트 삭제
          </button>
          <button type="button" onClick={onClose} className={`ml-auto ${BTN_TEXT}`}>
            취소
          </button>
          <button type="button" onClick={() => void save()} disabled={busy} aria-busy={busy} className={BTN_MAIN}>
            저장
          </button>
        </div>
        )}
      </div>
    </div>
  );
}
