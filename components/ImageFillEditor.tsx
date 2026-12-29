"use client";

// 🖼 이미지 채우기 칸 (2026-12-25 사용자 · 보드 채우기 3단계)
// - 사진: 이 보드에 있는 자료에서 골라요 (새로 올리지 않아도 돼요)
// - 위: 미리보기 칸 (도형 칸 모양 · 뒤는 투명 무늬) · [컴퓨터에서 업로드] (자료로 저장, 보드에선 숨김)
// - 채우는 법 (고르기 목록): 채우기(꽉 · 넘치면 잘라요) · 맞추기(다 보이게) · 자르기(미리보기를 끌어 위치 · 확대) · 타일(반복)
// - 보정 7가지: 노출 · 대비 · 채도 · 온도 · 색조 · 하이라이트 · 그림자 (-100 ~ 100)
//   막대를 끄는 동안은 보드에만 보이고(onLive) 놓을 때 한 번 저장 = 되돌리기 한 번
import { useRef, useState } from "react";
import { ADJUSTS, FITS, cropFrac, fracCrop, isPlain, type Adjust, type AdjustKey, type Crop, type FitMode, type ImageFill } from "@/lib/adjust";

/** 보정 조절 모양: true = 이름 목록 + 세로 슬라이더, false = 이름 칩 + 가로 슬라이더 (시안 비교용) */
const ADJUST_VERTICAL = true;
import type { Pick } from "@/lib/types";
import { useObjectUrl } from "./useObjectUrl";
import { Num } from "./Num";
import { BTN_SUB_SM, BTN_TEXT_SM, CAPTION, FIELD, FIELD_NUM, GROUP_TITLE } from "./ui";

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
      className={`h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-muted ${on ? "ring-2 ring-selected ring-offset-2" : "ring-1 ring-black/10"}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="" className="h-full w-full object-cover" draggable={false} />}
    </button>
  );
}

const CHECKER = "repeating-conic-gradient(#e5e5e5 0 25%, #fff 0 50%) 0 0/12px 12px";

/** 미리보기 칸: 도형에 채워질 모습 (보정은 보드에서 바로 보여요)
 *  자르기면 원본 전체를 어둡게 보여 주고, 그 위 크롭 상자 안이 도형에 보이는 부분이에요 (2026-12-25 사용자: "원본은 있되 크랍 상자 안")
 *  - 상자 안 끌기 = 옮기기 · 모서리 끌기 = 크기 (비율은 도형 비율 그대로) · 화살표 옮기기 · +/- 크기 */
function Preview({ value, pick, boxRatio, onCrop, onCropDone }: { value: ImageFill; pick?: Pick; boxRatio: number; onCrop: (c: Crop) => void; onCropDone: () => void }) {
  const url = useObjectUrl(pick ? (pick.image ?? pick.thumb ?? null) : null, false);
  const [ratio, setRatio] = useState(1);
  const area = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; f: { x: number; y: number; w: number }; corner?: [number, number] } | null>(null);
  const R = Math.min(2.4, Math.max(0.4, boxRatio));
  const crop = value.fit === "crop";
  const f = cropFrac(value.crop, ratio, R); // 원본에서 보이는 범위
  const fhOf = (w: number) => (w * ratio) / R; // 상자 높이 (원본 높이 비율)
  const clampF = (g: { x: number; y: number; w: number }) => {
    const wMax = Math.min(1, R / ratio);
    const w = Math.min(wMax, Math.max(0.05, g.w));
    const h = fhOf(w);
    return { w, x: Math.min(1 - w, Math.max(0, g.x)), y: Math.min(1 - h, Math.max(0, g.y)) };
  };
  const put = (g: { x: number; y: number; w: number }) => onCrop(fracCrop(clampF(g), ratio, R));
  const onLoad = (e: React.SyntheticEvent<HTMLImageElement>) => setRatio(e.currentTarget.naturalWidth / Math.max(1, e.currentTarget.naturalHeight));
  if (crop && url)
    return (
      <div className="flex justify-center rounded-lg p-2" style={{ background: CHECKER }}>
        <div ref={area} className="relative max-w-full select-none" style={{ aspectRatio: `${ratio}`, height: ratio >= 1 ? undefined : 200, width: ratio >= 1 ? "100%" : undefined, maxHeight: 220 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" draggable={false} onLoad={onLoad} className="pointer-events-none absolute inset-0 h-full w-full" />
          <div
            role="slider"
            tabIndex={0}
            aria-label="크롭 상자: 끌어 옮기기, 모서리로 크기, 화살표로 옮기기, + − 로 크기"
            aria-valuenow={Math.round(f.w * 100)}
            aria-valuemin={5}
            aria-valuemax={100}
            aria-valuetext={`가로 ${Math.round(f.x * 100)}% · 세로 ${Math.round(f.y * 100)}% · 크기 ${Math.round(f.w * 100)}%`}
            className="absolute cursor-move touch-none outline-none ring-2 ring-white focus-visible:ring-focus"
            style={{ left: `${f.x * 100}%`, top: `${f.y * 100}%`, width: `${f.w * 100}%`, height: `${f.h * 100}%`, boxShadow: "0 0 0 9999px rgba(0,0,0,0.55)" }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const corner = (e.target as HTMLElement).dataset.corner?.split(",").map(Number) as [number, number] | undefined;
              drag.current = { x: e.clientX, y: e.clientY, f: { x: f.x, y: f.y, w: f.w }, corner };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d) return;
              const r = area.current!.getBoundingClientRect();
              const dx = (e.clientX - d.x) / r.width;
              const dy = (e.clientY - d.y) / r.height;
              if (!d.corner) return put({ ...d.f, x: d.f.x + dx, y: d.f.y + dy });
              // 모서리: 반대쪽 모서리는 제자리, 비율 그대로
              const [cx, cy] = d.corner;
              const grow = Math.max(cx * dx, (cy * dy * R) / ratio);
              const w = Math.min(Math.min(1, R / ratio), Math.max(0.05, d.f.w + grow));
              const h0 = fhOf(d.f.w), h = fhOf(w);
              put({ w, x: cx < 0 ? d.f.x + d.f.w - w : d.f.x, y: cy < 0 ? d.f.y + h0 - h : d.f.y });
            }}
            onPointerUp={() => {
              if (drag.current) onCropDone();
              drag.current = null;
            }}
            onKeyDown={(e) => {
              const k = e.shiftKey ? 0.1 : 0.02;
              const d = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[e.key];
              const z = e.key === "+" || e.key === "=" ? -k : e.key === "-" ? k : 0;
              if (!d && !z) return;
              e.preventDefault();
              if (d) return put({ ...f, x: f.x + d[0], y: f.y + d[1] });
              const w = f.w + z;
              put({ w, x: f.x - z / 2, y: f.y - (fhOf(w) - f.h) / 2 });
            }}
            onKeyUp={onCropDone}
          >
            {([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([cx, cy]) => (
              <span
                key={`${cx},${cy}`}
                data-corner={`${cx},${cy}`}
                aria-hidden
                className="absolute h-3.5 w-3.5 rounded-sm bg-white shadow ring-1 ring-black/30 after:absolute after:-inset-3"
                style={{ left: cx < 0 ? 0 : "100%", top: cy < 0 ? 0 : "100%", transform: "translate(-50%, -50%)", cursor: cx === cy ? "nwse-resize" : "nesw-resize" }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  return (
    <div
      role="img"
      aria-label="채우기 미리보기"
      className="relative w-full overflow-hidden rounded-lg ring-1 ring-black/10"
      style={{ aspectRatio: `${R}`, maxHeight: 168, background: CHECKER }}
    >
      {url && value.fit === "tile" && <div className="absolute inset-0" style={{ backgroundImage: `url(${url})`, backgroundSize: `${value.tile ?? 25}% auto` }} />}
      {url && value.fit !== "tile" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" draggable={false} onLoad={onLoad} className={`absolute inset-0 h-full w-full select-none ${value.fit === "fit" ? "object-contain" : "object-cover"}`} />
      )}
      {!url && <span className={`absolute inset-0 grid place-items-center ${CAPTION}`}>사진을 골라 주세요</span>}
    </div>
  );
}

/** 세로 슬라이더 (-100 ~ 100, 가운데 0): 위가 +. 브라우저 기본 슬라이더는 세로가 안 되는 곳이 있어 직접 그려요
 *  끌기 · 누르기 · 화살표 ↑↓ 1씩(Shift 10씩) · PageUp/Down 10씩 · Home/End 끝 · 두 번 누르면 0 */
function VSlider({ label, value, tabIndex, onLive, onDone, onReset }: { label: string; value: number; tabIndex?: number; onLive: (n: number) => void; onDone: () => void; onReset: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const at = (clientY: number) => {
    const r = track.current!.getBoundingClientRect();
    return Math.round(Math.max(-100, Math.min(100, 100 - ((clientY - r.top) / r.height) * 200)));
  };
  const pos = (100 - value) / 2; // 위에서 % (0 = +100)
  return (
    <div
      ref={track}
      role="slider"
      tabIndex={tabIndex ?? 0}
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={-100}
      aria-valuemax={100}
      aria-valuenow={value}
      title="두 번 누르면 0"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.focus();
        onLive(at(e.clientY));
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && onLive(at(e.clientY))}
      onPointerUp={onDone}
      onDoubleClick={onReset}
      onKeyDown={(e) => {
        const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key];
        const to = e.key === "Home" ? 100 : e.key === "End" ? -100 : step ? Math.max(-100, Math.min(100, value + step * (e.shiftKey && Math.abs(step) === 1 ? 10 : 1))) : null;
        if (to === null) return;
        e.preventDefault();
        onLive(to);
      }}
      onKeyUp={onDone}
      onBlur={onDone}
      className="group relative min-h-0 w-11 flex-1 cursor-pointer touch-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      {/* 길 · 0 표시 · 0에서 지금 값까지 채움 · 손잡이 */}
      <span aria-hidden className="absolute inset-y-2 left-1/2 w-1 -translate-x-1/2 rounded-full bg-gray-200" />
      <span aria-hidden className="absolute left-1/2 top-1/2 h-px w-3 -translate-x-1/2 bg-gray-400" />
      <span aria-hidden className="absolute left-1/2 w-1 -translate-x-1/2 rounded-full bg-selected-strong" style={{ top: `calc(0.5rem + (100% - 1rem) * ${Math.min(pos, 50) / 100})`, bottom: `calc(0.5rem + (100% - 1rem) * ${(100 - Math.max(pos, 50)) / 100})` }} />
      <span aria-hidden className="absolute left-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-selected-strong shadow ring-2 ring-white" style={{ top: `calc(0.5rem + (100% - 1rem) * ${pos / 100})` }} />
    </div>
  );
}

export default function ImageFillEditor({ value, photos, tabIndex, onChange, onLive, boxRatio = 1, onUpload }: { value: ImageFill; photos: Pick[]; tabIndex?: number; onChange: (f: ImageFill) => void; onLive: (f: ImageFill) => void | false; boxRatio?: number; onUpload?: (f: File) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [cropDraft, setCropDraft] = useState<Crop | null>(null);
  const shown = cropDraft ? { ...value, crop: cropDraft } : value;
  const [draft, setDraft] = useState<Adjust | null>(null); // 끄는 동안만
  const adj = draft ?? value.adjust ?? {};
  const live = (a: Adjust) => {
    if (onLive({ ...value, adjust: a }) === false) return; // 🔑 막혔으면 끄는 값도 만들지 않아요 (D376)
    setDraft(a);
  };
  const done = () => {
    if (!draft) return;
    onChange({ ...value, adjust: isPlain(draft) ? undefined : draft });
    setDraft(null);
  };
  // 🎚 지금 조절하는 보정 하나
  const [pick, setPick] = useState<AdjustKey>("exposure");
  const pickName = ADJUSTS.find(([k]) => k === pick)![1];
  const cur = adj[pick] ?? 0;
  const setTo = (n: number) => onChange({ ...value, adjust: { ...(value.adjust ?? {}), [pick]: Math.max(-100, Math.min(100, Math.round(n))) } });
  const slider = (cls: string) => (
    <input
      type="range"
      tabIndex={tabIndex}
      aria-label={pickName}
      min={-100}
      max={100}
      step={1}
      value={cur}
      onChange={(e) => live({ ...adj, [pick]: Number(e.target.value) })}
      onPointerUp={done}
      onKeyUp={done}
      onBlur={done}
      onDoubleClick={() => setTo(0)}
      title="두 번 누르면 0"
      className={`accent-selected ${cls}`}
    />
  );
  // 숫자 직접 입력 · 화살표 1씩, Shift는 10씩 (사용자 2026-12-25 "짧게 하되 촘촘히")
  const numField = (
    <input
      type="number"
      tabIndex={tabIndex}
      aria-label={`${pickName} 값`}
      min={-100}
      max={100}
      value={cur}
      onChange={(e) => setTo(Number(e.target.value) || 0)}
      onKeyDown={(e) => {
        const d = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
        if (!d || !e.shiftKey) return;
        e.preventDefault();
        setTo(cur + d * 10);
      }}
      className={`${FIELD_NUM} w-12 shrink-0 text-center ${cur ? "font-semibold" : "text-tertiary"}`}
    />
  );
  return (
    // 담긴 칸 폭 기준: 672px 이상 = 왼쪽 미리보기 · 사진, 오른쪽 보정 · 1024px 이상 = 세 칸 · 꾸미기 패널처럼 좁으면 위아래로 (2026-12-25)
    <div className="grid w-full gap-x-6 gap-y-3 @2xl:grid-cols-2 @5xl:max-w-5xl @5xl:grid-cols-3" role="group" aria-label="이미지 채우기">
      <div className="flex min-w-0 flex-col gap-2 @5xl:contents">
      <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-2">
        <select
          aria-label="채우는 법"
          tabIndex={tabIndex}
          value={value.fit}
          onChange={(e) => onChange({ ...value, fit: e.target.value as FitMode })}
          className={`${FIELD} flex-1`}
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
      </div>
      <div className="flex min-w-0 flex-col gap-2">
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
          <button type="button" tabIndex={tabIndex} onClick={() => file.current?.click()} className={`${BTN_SUB_SM} w-full`}>
            컴퓨터에서 업로드
          </button>
        </>
      )}
      <div className="-mx-1 flex max-h-48 flex-wrap gap-2 overflow-y-auto p-1" role="group" aria-label="사진 고르기">
        {photos.slice(0, 40).map((p, i) => (
          <Thumb key={p.id} p={p} n={i + 1} on={p.id === value.pickId} tabIndex={tabIndex} onPick={() => onChange({ ...value, pickId: p.id })} />
        ))}
      </div>
      </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
      <div className="-my-1 flex items-center justify-between">
        <span className={GROUP_TITLE}>보정</span>
        <button
          type="button"
          tabIndex={tabIndex}
          disabled={isPlain(value.adjust)} title={isPlain(value.adjust) ? "바꾼 값이 없어요" : undefined}
          onClick={() => onChange({ ...value, adjust: undefined })}
          className={BTN_TEXT_SM}
        >
          초기화
        </button>
      </div>
      {/* 🎚 고른 보정 하나만 조절 (사용자 2026-12-25 "선택한 것만 하나, 세로 조절도"): 왼쪽 이름 목록(값 함께) · 오른쪽 세로 슬라이더 + 숫자 */}
      {ADJUST_VERTICAL ? (
        <div className="flex gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5" role="radiogroup" aria-label="보정 고르기">
            {ADJUSTS.map(([k, n]) => {
              const v = adj[k] ?? 0;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={pick === k}
                  tabIndex={tabIndex}
                  onClick={() => setPick(k)}
                  className={`flex h-8 items-center justify-between rounded-lg px-3 text-xs pointer-coarse:h-11 ${pick === k ? "bg-selected text-selected" : "text-secondary hover:bg-hover"}`}
                >
                  <span>{n}</span>
                  <span className={`tabular-nums ${pick === k ? "" : v ? "font-semibold text-primary" : "text-tertiary"}`}>{v > 0 ? `+${v}` : v}</span>
                </button>
              );
            })}
          </div>
          <div className="flex w-12 shrink-0 flex-col items-center gap-2">
            {numField}
            <VSlider
              label={pickName}
              value={cur}
              tabIndex={tabIndex}
              onLive={(n) => live({ ...adj, [pick]: n })}
              onDone={done}
              onReset={() => setTo(0)}
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="보정 고르기">
            {ADJUSTS.map(([k, n]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={pick === k}
                tabIndex={tabIndex}
                onClick={() => setPick(k)}
                className={`h-8 rounded-full px-3 text-xs pointer-coarse:h-11 ${pick === k ? "bg-selected text-selected" : (adj[k] ?? 0) ? "bg-muted font-semibold text-primary" : "bg-muted text-secondary"}`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            {slider("h-8 min-w-0 flex-1 pointer-coarse:h-11")}
            {numField}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
