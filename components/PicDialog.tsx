"use client";

// 🙂 프로필 그림 고르기 (D351): 캐릭터 · 아이콘 · 사진. 고르는 칸은 진짜 라디오라 화살표 키로도 골라요
import { useEffect, useRef, useState, type ReactNode } from "react";
import { bitmapOf, isSvg, svgToPng } from "@/lib/image";
import { listDrawers, listPicks, liveBlob } from "@/lib/store";
import type { Pick, ProfilePicture, ProfileTone } from "@/lib/types";
import CloseX from "./CloseX";
import ProfilePic, { DEFAULT_PIC, FACES, PIC_ICONS, TONES } from "./ProfilePic";
import { BTN_MAIN_LG, BTN_SUB, BTN_TEXT, SEG } from "./ui";
import { pickRingOf } from "@/lib/softColor";
import { useDialog } from "./useDialog";
import { useObjectUrl } from "./useObjectUrl";

type Kind = ProfilePicture["kind"];
const KINDS: [Kind, string][] = [["face", "캐릭터"], ["icon", "아이콘"], ["photo", "사진"]];
const RING = 180; // 자르는 동그라미 지름 (화면)
const SIDE = 320; // 저장하는 크기
const MAX_ZOOM = 3;

function Radio({ group, name, on, onPick, className, children }: { group: string; name: string; on: boolean; onPick: () => void; className: string; children: ReactNode }) {
  return (
    <label className={`relative cursor-pointer [html:not([data-pointer])_&]:has-focus-visible:ring-2 [html:not([data-pointer])_&]:has-focus-visible:ring-focus [html:not([data-pointer])_&]:has-focus-visible:ring-offset-2 ${className}`}>
      <input type="radio" name={group} aria-label={name} checked={on} onChange={onPick} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      {children}
    </label>
  );
}
function Mine({ pick, onPick }: { pick: Pick; onPick: () => void }) {
  const url = useObjectUrl(pick.thumb ?? pick.image, false);
  return (
    <button type="button" onClick={onPick} aria-label={`${pick.title || "이름 없는 사진"} 쓰기`} className="aspect-square overflow-hidden rounded-lg bg-muted">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="" className="size-full object-cover" />}
    </button>
  );
}

export default function PicDialog({ now = DEFAULT_PIC, onSave, onClose }: { now?: ProfilePicture; onSave: (p: ProfilePicture) => Promise<void>; onClose: () => void }) {
  const box = useDialog<HTMLDivElement>();
  const [kind, setKind] = useState<Kind>(now.kind);
  const [face, setFace] = useState(now.kind === "face" ? now : DEFAULT_PIC as Exclude<ProfilePicture, { kind: "photo" }>);
  const [icon, setIcon] = useState<Exclude<ProfilePicture, { kind: "photo" }>>(now.kind === "icon" ? now : { kind: "icon", id: "palette", tone: "violet" });
  const [photo, setPhoto] = useState<{ src: string; img: HTMLCanvasElement } | null>(null);
  const [at, setAt] = useState({ x: 0, y: 0, zoom: 1 }); // x · y: 가운데에서 옮긴 거리 (화면 px)
  const [mine, setMine] = useState<Pick[] | null>(null);
  const [listing, setListing] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<"" | "read" | "save">("");
  const file = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let alive = true;
    void Promise.all([listDrawers(), listPicks()]).then(([ds, ps]) => {
      const samples = new Set(ds.filter((d) => d.sample).map((d) => d.id));
      if (alive) setMine(ps.filter((p) => p.kind === "image" && (p.image ?? p.thumb) && (!p.drawerIds.length || p.drawerIds.some((id) => !samples.has(id)))).slice(0, 40));
    }).catch(() => alive && setMine([]));
    return () => { alive = false; };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.isComposing) onClose(); };
    window.addEventListener("keydown", key);
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = was; };
  }, [onClose]);

  /** 종류 이름(type)은 기기마다 비어 있기도 해서 보지 않고, 직접 열어 봐요 */
  const read = async (b: Blob) => {
    setErr(""); setBusy("read");
    try {
      const bmp = await bitmapOf(isSvg(b) ? await svgToPng(b) : b);
      const k = Math.min(1, 1200 / Math.min(bmp.width, bmp.height), 4000 / Math.max(bmp.width, bmp.height));
      const img = document.createElement("canvas");
      img.width = Math.max(1, Math.round(bmp.width * k)); img.height = Math.max(1, Math.round(bmp.height * k));
      const c = img.getContext("2d")!;
      c.imageSmoothingQuality = "high"; c.fillStyle = "#fff"; c.fillRect(0, 0, img.width, img.height); // 투명한 그림은 흰 바탕으로
      c.drawImage(bmp, 0, 0, img.width, img.height); bmp.close();
      setPhoto({ src: img.toDataURL("image/jpeg", 0.9), img }); setAt({ x: 0, y: 0, zoom: 1 }); setListing(false);
    } catch { setErr("이 파일은 사진으로 열 수 없어요. JPG나 PNG 사진을 골라 주세요."); }
    setBusy("");
  };
  // 동그라미 밖이 비지 않게 옮길 수 있는 만큼만
  const base = photo ? RING / Math.min(photo.img.width, photo.img.height) : 1;
  const keep = (v: typeof at) => {
    if (!photo) return v;
    const mx = (photo.img.width * base * v.zoom - RING) / 2, my = (photo.img.height * base * v.zoom - RING) / 2;
    return { zoom: v.zoom, x: Math.min(mx, Math.max(-mx, v.x)), y: Math.min(my, Math.max(-my, v.y)) };
  };
  const move = (dx: number, dy: number) => setAt((v) => keep({ ...v, x: v.x + dx, y: v.y + dy }));
  const cut = (): ProfilePicture => {
    const { img } = photo!, s = base * at.zoom, side = RING / s;
    const out = document.createElement("canvas"); out.width = out.height = SIDE;
    const c = out.getContext("2d")!; c.imageSmoothingQuality = "high";
    c.drawImage(img, img.width / 2 - at.x / s - side / 2, img.height / 2 - at.y / s - side / 2, side, side, 0, 0, SIDE, SIDE);
    return { kind: "photo", src: out.toDataURL("image/jpeg", 0.9) };
  };
  const ready = kind !== "photo" || !!photo || now.kind === "photo";
  const save = async () => {
    if (busy) return;
    setBusy("save"); setErr("");
    try { await onSave(kind === "face" ? face : kind === "icon" ? icon : photo ? cut() : now); } catch { setErr("저장하지 못했어요. 저장 공간을 확인하고 다시 눌러 주세요."); setBusy(""); }
  };
  const cur = kind === "icon" ? icon : face, setCur = kind === "icon" ? setIcon : setFace;
  const items = Object.entries(kind === "icon" ? PIC_ICONS : FACES);

  return (
    <div className="dim-in fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-5" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="pic-title" className="rise-in flex h-dvh w-full flex-col bg-surface sm:h-auto sm:max-h-[calc(100dvh-40px)] sm:max-w-[440px] sm:rounded-2xl sm:shadow-lg">
        <div className="flex shrink-0 items-center justify-between py-3 pr-3 pl-5"><h2 id="pic-title" className="text-title">프로필 그림</h2><CloseX onClose={onClose} className="pointer-coarse:size-11!" /></div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-1 pb-5">
          {kind !== "photo" ? (
            <div className="grid h-[140px] place-items-center"><ProfilePic pic={cur} size={120} /></div>
          ) : photo ? (
            <div role="group" tabIndex={0} aria-label="사진 자리. 화살표 키로 옮겨요" data-crop
              className="relative h-[220px] cursor-move touch-none overflow-hidden rounded-xl bg-inverse select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; }}
              onPointerMove={(e) => { const d = drag.current; if (!d) return; move(e.clientX - d.x, e.clientY - d.y); drag.current = { x: e.clientX, y: e.clientY }; }}
              onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
              onKeyDown={(e) => { const d = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key]; if (d) { e.preventDefault(); move(d[0], d[1]); } }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.src} alt="" draggable={false} className="pointer-events-none absolute top-1/2 left-1/2 max-w-none" style={{ width: photo.img.width * base * at.zoom, height: photo.img.height * base * at.zoom, transform: `translate(calc(-50% + ${at.x}px), calc(-50% + ${at.y}px))` }} />
              <span className="pointer-events-none absolute top-1/2 left-1/2 -translate-1/2 rounded-full border-2 border-white shadow-[0_0_0_999px_rgb(0_0_0/0.5)]" style={{ width: RING + 4, height: RING + 4 }} />
            </div>
          ) : (
            <div className="grid h-[140px] place-items-center">{now.kind === "photo" ? <ProfilePic pic={now} size={120} /> : <span className="grid size-[120px] place-items-center rounded-full bg-muted text-ui text-tertiary">사진 없음</span>}</div>
          )}
          <fieldset className="mt-4 min-w-0"><legend className="sr-only">그림 종류</legend>
            <div className={`${SEG} rounded-[10px]!`}>{KINDS.map(([k, n]) => <Radio key={k} group="pic-kind" name={n} on={kind === k} onPick={() => { setKind(k); setErr(""); }} className={`grid h-9 flex-1 place-items-center rounded-lg text-ui pointer-coarse:h-11 ${kind === k ? "bg-surface font-semibold text-selected shadow-sm" : "text-secondary"}`}>{n}</Radio>)}</div>
          </fieldset>
          {kind !== "photo" ? (
            <>
              <fieldset className="mt-4 min-w-0"><legend className="sr-only">{kind === "face" ? "캐릭터" : "아이콘"}</legend>
                <div className="grid grid-cols-4 gap-1">
                  {items.map(([id, it]) => {
                    const on = cur.id === id;
                    const tone = "tone" in it ? (on ? cur.tone : (it.tone as ProfileTone)) : cur.tone;
                    return <Radio key={id} group={`pic-${kind}`} name={it.name} on={on} onPick={() => setCur({ kind, id, tone } as typeof cur)} className={`grid h-20 place-items-center rounded-xl border-2 ${on ? "border-selected" : "border-transparent hover:bg-hover"}`}><ProfilePic pic={{ kind: kind as "face", id, tone }} size={56} /></Radio>;
                  })}
                </div>
              </fieldset>
              <fieldset className="mt-4 min-w-0"><legend className="mb-1 text-ui font-semibold">바탕색</legend>
                <div className="flex justify-between">
                  {(Object.keys(TONES) as ProfileTone[]).map((t) => <Radio key={t} group={`pic-tone-${kind}`} name={TONES[t].name} on={cur.tone === t} onPick={() => setCur({ ...cur, tone: t })} className="grid h-11 w-10 place-items-center rounded-full"><span className={`size-8 rounded-full border border-default ${TONES[t].cls} ${cur.tone === t ? "outline-[1.5px] outline-offset-2" : ""}`} style={cur.tone === t ? { outlineColor: t === "gray" ? "var(--color-gray-400)" : pickRingOf(`--color-avatar-${t}`, t === "lemon") } : undefined} /></Radio>)}
                </div>
              </fieldset>
            </>
          ) : (
            <div className="mt-4">
              {photo && (
                <>
                  <label className="flex items-center gap-3 text-ui font-semibold">크기<input type="range" min={1} max={MAX_ZOOM} step={0.01} value={at.zoom} onChange={(e) => { const z = Number(e.target.value); setAt((v) => keep({ zoom: z, x: (v.x * z) / v.zoom, y: (v.y * z) / v.zoom })); }} className="h-11 flex-1 accent-selected" /></label>
                  <p className="mb-3 text-caption text-tertiary">사진을 끌어서 자리를 맞춰요.</p>
                </>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={!!busy} aria-busy={busy === "read"} onClick={() => file.current?.click()} className={`${BTN_SUB} px-2!`}>{photo ? "다른 사진" : "사진 고르기"}</button>
                <button type="button" disabled={!mine?.length} aria-expanded={listing} onClick={() => setListing(!listing)} className={`${BTN_SUB} px-2!`}>내 자료에서</button>
              </div>
              <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void read(f); }} />
              {mine && !mine.length && <p className="mt-2 text-caption text-tertiary">프로젝트에 사진을 담으면 [내 자료에서]를 쓸 수 있어요.</p>}
              {listing && !!mine?.length && <div data-mine className="mt-3 grid grid-cols-4 gap-2">{mine.map((p) => <Mine key={p.id} pick={p} onPick={() => void liveBlob((p.image ?? p.thumb)!).then(read)} />)}</div>}
            </div>
          )}
          {err && <p role="alert" className="mt-3 text-ui text-error">{err}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2 border-t border-subtle px-5 py-3">
          <button type="button" onClick={onClose} className={`${BTN_TEXT} h-12!`}>취소</button>
          <button type="button" disabled={!ready || busy === "save"} aria-busy={busy === "save"} title={ready ? undefined : "사진을 먼저 골라 주세요"} onClick={() => void save()} className={`${BTN_MAIN_LG} flex-1`}>저장</button>
        </div>
      </div>
    </div>
  );
}
