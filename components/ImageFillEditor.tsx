"use client";

// 🖼 이미지 채우기 칸 (2026-12-25 사용자 · 보드 채우기 3단계)
// - 사진: 이 보드에 있는 자료에서 골라요 (새로 올리지 않아도 돼요)
// - 위: 미리보기 칸 (도형 칸 모양 · 뒤는 투명 무늬) · [컴퓨터에서 업로드] (자료로 저장, 보드에선 숨김)
// - 채우는 법 (고르기 목록): 채우기(꽉 · 넘치면 잘라요) · 맞추기(다 보이게) · 자르기(미리보기를 끌어 위치 · 확대) · 타일(반복)
// - 보정 7가지: 노출 · 대비 · 채도 · 온도 · 색조 · 하이라이트 · 그림자 (-100 ~ 100)
//   막대를 끄는 동안은 보드에만 보이고(onLive) 놓을 때 한 번 저장 = 되돌리기 한 번
import { useRef, useState } from "react";
import { ADJUSTS, FITS, cropBox, isPlain, type Adjust, type Crop, type FitMode, type ImageFill } from "@/lib/adjust";
import type { Pick } from "@/lib/types";
import { useObjectUrl } from "./useObjectUrl";
import { Num } from "./Num";

function Thumb({ p, on, n, tabIndex, onPick }: { p: Pick; on: boolean; n: number; tabIndex?: number; onPick: () => void }) {
  const url = useObjectUrl(p.thumb ?? p.image ?? null, false);
  const name = p.title || p.memo || `사진 ${n}`;
  return (
    <button
      type="button"
      tabIndex={tabIndex}
      aria-pressed={on}
      aria-label={name}
      title={name}
      onClick={onPick}
      className={`h-11 w-11 shrink-0 overflow-hidden rounded-md bg-neutral-100 ${on ? "ring-2 ring-ink ring-offset-1" : "ring-1 ring-black/10"}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="" className="h-full w-full object-cover" draggable={false} />}
    </button>
  );
}

const CHECKER = "repeating-conic-gradient(#e5e5e5 0 25%, #fff 0 50%) 0 0/12px 12px";

/** 미리보기 칸: 도형에 채워질 모습 (보정은 보드에서 바로 보여요) · 자르기면 끌어서 위치 */
function Preview({ value, pick, boxRatio, onCrop, onCropDone }: { value: ImageFill; pick?: Pick; boxRatio: number; onCrop: (c: Crop) => void; onCropDone: () => void }) {
  const url = useObjectUrl(pick ? (pick.image ?? pick.thumb ?? null) : null, false);
  const [ratio, setRatio] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; c: Crop } | null>(null);
  const R = Math.min(2.4, Math.max(0.6, boxRatio)); // 너무 길쭉하면 보기 좋게
  const crop = value.fit === "crop";
  const c = cropBox(value.crop, ratio, R, 1); // 칸 = R × 1
  const move = (ddx: number, ddy: number, base: Crop) => {
    const n = cropBox({ ...base, dx: base.dx + ddx, dy: base.dy + ddy }, ratio, R, 1);
    onCrop({ ...base, dx: n.dx, dy: n.dy });
  };
  return (
    <div
      ref={box}
      role={crop ? "slider" : "img"}
      tabIndex={crop ? 0 : undefined}
      aria-label={crop ? "자를 자리 (끌거나 화살표로 옮기기)" : "채우기 미리보기"}
      aria-valuetext={crop ? `가로 ${Math.round(c.dx * 100)} · 세로 ${Math.round(c.dy * 100)}` : undefined}
      className={`relative w-full overflow-hidden rounded-lg ring-1 ring-black/10 outline-none focus-visible:ring-2 focus-visible:ring-ink ${crop ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
      style={{ aspectRatio: `${R}`, maxHeight: 168, background: CHECKER }}
      onPointerDown={(e) => {
        if (!crop) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, c: value.crop ?? { dx: 0, dy: 0, k: 1 } };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const r = box.current!.getBoundingClientRect();
        move((e.clientX - d.x) / r.width, (e.clientY - d.y) / r.height, d.c);
      }}
      onPointerUp={() => {
        if (drag.current) onCropDone();
        drag.current = null;
      }}
      onKeyDown={(e) => {
        if (!crop) return;
        const k = e.shiftKey ? 0.1 : 0.02;
        const d = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[e.key];
        if (!d) return;
        e.preventDefault();
        move(d[0], d[1], value.crop ?? { dx: 0, dy: 0, k: 1 });
      }}
      onKeyUp={() => crop && onCropDone()}
    >
      {url && value.fit === "tile" && <div className="absolute inset-0" style={{ backgroundImage: `url(${url})`, backgroundSize: `${value.tile ?? 25}% auto` }} />}
      {url && value.fit !== "tile" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          draggable={false}
          onLoad={(e) => setRatio(e.currentTarget.naturalWidth / Math.max(1, e.currentTarget.naturalHeight))}
          className={`absolute select-none ${crop ? "" : `inset-0 h-full w-full ${value.fit === "fit" ? "object-contain" : "object-cover"}`}`}
          style={crop ? { left: `${(c.x / R) * 100}%`, top: `${c.y * 100}%`, width: `${(c.w / R) * 100}%`, height: `${c.h * 100}%`, maxWidth: "none" } : undefined}
        />
      )}
      {!url && <span className="absolute inset-0 grid place-items-center text-xs text-neutral-500">사진을 골라 주세요</span>}
    </div>
  );
}

export default function ImageFillEditor({ value, photos, tabIndex, onChange, onLive, boxRatio = 1, onUpload }: { value: ImageFill; photos: Pick[]; tabIndex?: number; onChange: (f: ImageFill) => void; onLive: (f: ImageFill) => void; boxRatio?: number; onUpload?: (f: File) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [cropDraft, setCropDraft] = useState<Crop | null>(null);
  const shown = cropDraft ? { ...value, crop: cropDraft } : value;
  const [draft, setDraft] = useState<Adjust | null>(null); // 끄는 동안만
  const adj = draft ?? value.adjust ?? {};
  const live = (a: Adjust) => {
    setDraft(a);
    onLive({ ...value, adjust: a });
  };
  const done = () => {
    if (!draft) return;
    onChange({ ...value, adjust: isPlain(draft) ? undefined : draft });
    setDraft(null);
  };
  return (
    // 🖥 PC(sm 이상): 왼쪽 = 고르기 · 미리보기 · 업로드 · 사진 줄, 오른쪽 = 보정 (사용자 2026-12-25) · 폰은 위아래로
    <div className="grid w-full max-w-sm gap-x-4 gap-y-2 sm:max-w-2xl sm:grid-cols-2" role="group" aria-label="이미지 채우기">
      <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-1">
        <select
          aria-label="채우는 법"
          tabIndex={tabIndex}
          value={value.fit}
          onChange={(e) => onChange({ ...value, fit: e.target.value as FitMode })}
          className="h-8 flex-1 rounded-md bg-neutral-100 px-2 text-xs text-neutral-800 outline-none focus-visible:ring-2 focus-visible:ring-ink pointer-coarse:h-11"
        >
          {FITS.map(([k, n]) => (
            <option key={k} value={k}>{n}</option>
          ))}
        </select>
        {value.fit === "tile" && <Num label="타일 크기" face="▦" unit="%" value={value.tile ?? 25} tabIndex={tabIndex} onSet={(n) => onChange({ ...value, tile: Math.min(100, Math.max(5, n)) })} />}
        {value.fit === "crop" && <Num label="확대" face="⌕" unit="%" value={Math.round((value.crop?.k ?? 1) * 100)} tabIndex={tabIndex} onSet={(n) => onChange({ ...value, crop: { ...(value.crop ?? { dx: 0, dy: 0 }), k: Math.min(8, Math.max(1, n / 100)) } })} />}
      </div>
      <Preview
        value={shown}
        pick={photos.find((p) => p.id === value.pickId)}
        boxRatio={boxRatio}
        onCrop={(c) => {
          setCropDraft(c);
          onLive({ ...value, crop: c });
        }}
        onCropDone={() => {
          if (cropDraft) onChange({ ...value, crop: cropDraft });
          setCropDraft(null);
        }}
      />
      {onUpload && (
        <>
          <input
            ref={file}
            type="file"
            accept="image/*,.svg"
            className="hidden"
            tabIndex={-1}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) onUpload(f);
            }}
          />
          <button type="button" tabIndex={tabIndex} onClick={() => file.current?.click()} className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-neutral-100 text-xs font-semibold text-neutral-800 hover:bg-neutral-200 pointer-coarse:h-11">
            컴퓨터에서 업로드
          </button>
        </>
      )}
      <div className="flex gap-1.5 overflow-x-auto p-1" role="group" aria-label="사진 고르기">
        {photos.slice(0, 40).map((p, i) => (
          <Thumb key={p.id} p={p} n={i + 1} on={p.id === value.pickId} tabIndex={tabIndex} onPick={() => onChange({ ...value, pickId: p.id })} />
        ))}
      </div>
      </div>
      <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-center justify-between  max-sm:pt-1">
        <span className="text-[11px] font-semibold text-neutral-500">보정</span>
        <button
          type="button"
          tabIndex={tabIndex}
          disabled={isPlain(value.adjust)}
          onClick={() => onChange({ ...value, adjust: undefined })}
          className="h-8 rounded-md px-2 text-[11px] text-neutral-600 hover:bg-neutral-100 disabled:opacity-30"
        >
          초기화
        </button>
      </div>
      <ul className="flex flex-col gap-0.5">
        {ADJUSTS.map(([k, n]) => {
          const v = adj[k] ?? 0;
          return (
            <li key={k} className="flex items-center gap-2">
              <label htmlFor={`adj-${k}`} className="w-16 shrink-0 text-xs text-neutral-700">{n}</label>
              <input
                id={`adj-${k}`}
                type="range"
                tabIndex={tabIndex}
                min={-100}
                max={100}
                step={1}
                value={v}
                onChange={(e) => live({ ...adj, [k]: Number(e.target.value) })}
                onPointerUp={done}
                onKeyUp={done}
                onBlur={done}
                onDoubleClick={() => onChange({ ...value, adjust: { ...(value.adjust ?? {}), [k]: 0 } })}
                title="두 번 누르면 0"
                className="h-8 flex-1 accent-neutral-800 pointer-coarse:h-11"
              />
              <span aria-hidden className={`w-8 text-right text-xs tabular-nums ${v ? "font-semibold text-neutral-900" : "text-neutral-400"}`}>{v > 0 ? `+${v}` : v}</span>
            </li>
          );
        })}
      </ul>
      </div>
    </div>
  );
}
