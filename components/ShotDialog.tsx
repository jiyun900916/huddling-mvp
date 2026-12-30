"use client";

// 🖼️ 보드를 이미지로 저장하는 창 (slices S32 · decisions D95)
// 미리보기 → 보드 전체 · 지금 화면 → 내려받기 · 복사 · (폰) 공유

import { saveFile } from "@/lib/save";
import Icon from "./Icon";
import { useEffect, useEffectEvent, useState } from "react";
import { askSampleOnce } from "./UsageGuide";

export type ShotPart = "all" | "view";
type Shot = { url: string; blob: Blob; w: number; h: number };

export default function ShotDialog({ name, shoot, onClose, samples = 0 }: { name: string; shoot: (part: ShotPart, mark: boolean) => Promise<Blob>; onClose: () => void; samples?: number /* 🎁 보드의 예시 자료 수 (D174) */ }) {
  const [part, setPart] = useState<ShotPart>("all");
  const [mark, setMark] = useState(true);
  const [shot, setShot] = useState<Shot | null>(null);
  const [busy, setBusy] = useState(true);
  const [note, setNote] = useState("");
  const [take, setTake] = useState(0); // 다시 찍기

  // 편집을 끄면 옆 패널이 닫혀 보드 크기가 달라져요. 찍는 순간의 크기로 찍어야 끝이 안 잘려요 (2026-12-27)
  const shootNow = useEffectEvent(shoot);
  useEffect(() => {
    let alive = true;
    let url = "";
    // 편집 손잡이가 화면에서 빠진 다음에 찍어요
    const t = setTimeout(() => {
      shootNow(part, mark)
        .then(async (blob) => {
          const bmp = await createImageBitmap(blob);
          const size = { w: bmp.width, h: bmp.height };
          bmp.close();
          if (!alive) return;
          url = URL.createObjectURL(blob);
          setShot({ url, blob, ...size });
          setBusy(false);
        })
        .catch(() => {
          if (!alive) return;
          setShot(null);
          setBusy(false);
          setNote("이미지를 만들지 못했어요");
        });
    }, 120);
    return () => {
      alive = false;
      clearTimeout(t);
      if (url) URL.revokeObjectURL(url);
    };
  }, [part, mark, take]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation(); // 뒤에 있는 보드 단축키가 안 먹게
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const again = (f: () => void) => {
    setNote("");
    setBusy(true);
    f();
  };
  const d = new Date();
  const fileName = `repick-${name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40)}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.png`;
  const fileOf = (s: Shot) => new File([s.blob], fileName, { type: "image/png" });
  const canShare = !!shot && typeof navigator.canShare === "function" && navigator.maxTouchPoints > 0 && navigator.canShare({ files: [fileOf(shot)] });

  const download = async () => {
    if (!shot || !(await askSampleOnce(samples))) return;
    try {
      await saveFile(shot.blob, fileName); // 창을 바로 닫아도 받던 것이 끊기지 않아요 (D381)
      setNote("내려받았어요");
    } catch {
      setNote("내려받지 못했어요 · 창을 닫고 다시 해 주세요");
    }
  };
  const copy = async () => {
    if (!shot) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": shot.blob })]);
      setNote("복사했어요 · 붙여 넣으면 돼요");
    } catch {
      setNote("복사가 막혀 있어요 · [이미지로 내보내기]를 눌러 주세요");
    }
  };
  const share = async () => {
    if (!(await askSampleOnce(samples))) return;
    if (!shot) return;
    try {
      await navigator.share({ files: [fileOf(shot)] });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setNote("공유하지 못했어요 · [이미지로 내보내기]를 눌러 주세요");
    }
  };

  const side = "flex-1 rounded-xl bg-surface ring-1 ring-inset ring-default py-2.5 text-primary hover:bg-hover";
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="보드를 이미지로"
        onMouseDown={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-t-sheet bg-white p-5 text-sm shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-title"><Icon name="image" /> 이미지로 내보내기</h2>
          <button type="button" aria-label="닫기" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full text-tertiary hover:bg-hover">
            ✕
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex rounded-lg bg-muted p-0.5" role="group" aria-label="찍을 곳">
            {(
              [
                ["all", "보드 전체"],
                ["view", "지금 화면"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={part === k}
                onClick={() => part !== k && again(() => setPart(k))}
                className={`h-8 rounded-md px-3 ${part === k ? "bg-white font-medium shadow-sm" : "text-secondary hover:text-primary"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 text-secondary">
            <input type="checkbox" checked={mark} onChange={(e) => again(() => setMark(e.target.checked))} className="h-4 w-4 accent-selected" />
            repick 표시
          </label>
        </div>
        <div className="relative flex min-h-40 items-center justify-center overflow-hidden rounded-xl bg-muted p-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- 방금 만든 그림(Blob) */}
          {shot && <img src={shot.url} alt="보드 미리보기" className={`max-h-[50dvh] max-w-full rounded shadow-sm ${busy ? "opacity-40" : ""}`} />}
          {busy && <span className="absolute rounded-full bg-white/90 px-3 py-1.5 text-secondary shadow-sm">그리는 중…</span>}
          {!busy && !shot && (
            <button type="button" onClick={() => again(() => setTake(take + 1))} className="rounded-lg bg-white px-3 py-1.5">
              다시 해 보기
            </button>
          )}
        </div>
        <p role="status" className="min-h-4 text-center text-xs text-tertiary">
          {note || (shot && !busy ? `${shot.w} × ${shot.h} · 말풍선 의견은 안 나와요` : "")}
        </p>
        <div className="flex gap-2">
          {canShare && (
            <button type="button" disabled={busy} aria-busy={busy} onClick={() => void share()} className={side}>
              공유
            </button>
          )}
          <button type="button" disabled={busy || !shot} title={!shot ? "이미지를 만드는 중이에요" : undefined} aria-busy={busy} onClick={() => void copy()} className={side}>
            복사
          </button>
          <button type="button" disabled={busy || !shot} title={!shot ? "이미지를 만드는 중이에요" : undefined} aria-busy={busy} onClick={download} className="tap flex-1 rounded-lg bg-action h-10 font-medium text-on-action hover:bg-action-hover">
            이미지 저장
          </button>
        </div>
      </div>
    </div>
  );
}
