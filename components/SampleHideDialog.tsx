"use client";

// 🎁 예시 숨기기 · 보이기 (D235): 골라서 하거나 한 번에 모두. 예시는 지워지지 않아요 ([예시 모두 지우기]와 달라요)

import { useEffect, useState } from "react";
import CloseX from "./CloseX";
import Icon from "./Icon";
import type { HiddenSamples } from "@/lib/store";
import type { Drawer } from "@/lib/types";

const BAND = "__band";

export default function SampleHideDialog({
  mode,
  samples,
  hidden,
  onChange,
  onClose,
}: {
  mode: "hide" | "show";
  samples: Drawer[]; // 열어 본 예시 프로젝트
  hidden: HiddenSamples;
  onChange: (h: HiddenSamples) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const hide = mode === "hide";
  // 숨길 땐 지금 보이는 것, 보일 땐 숨긴 것만 목록에
  const rows: [string, string][] = [
    ...samples.filter((d) => hidden.ids.includes(d.id) !== hide).map((d): [string, string] => [d.id, d.name.replace(/^예시 · /, "")]),
    ...(hidden.band !== hide ? [[BAND, "아래 예시 고르는 칸"] as [string, string]] : []),
  ];
  const apply = (keys: string[]) => {
    const ids = keys.filter((k) => k !== BAND);
    const band = keys.includes(BAND);
    onChange(
      hide
        ? { ids: [...new Set([...hidden.ids, ...ids])], band: hidden.band || band }
        : { ids: hidden.ids.filter((id) => !ids.includes(id)), band: hidden.band && !band },
    );
    onClose();
  };
  const all = rows.map(([k]) => k);
  const word = hide ? "숨기기" : "보이기";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={hide ? "숨길 예시 고르기" : "다시 볼 예시 고르기"} className="flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-2xl bg-white text-sm shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
          <h2 className="text-lg font-semibold">{hide ? "숨길 예시를 골라 주세요" : "다시 볼 예시를 골라 주세요"}</h2>
          <CloseX onClose={onClose} className="-mr-2" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-5">
          <p className="text-neutral-500">{hide ? "예시는 지워지지 않아요. 언제든 다시 보이게 할 수 있어요." : "고른 예시가 홈에 다시 보여요."}</p>
          <ul className="flex flex-col gap-1">
            {rows.map(([k, name]) => (
              <li key={k}>
                <label className="flex h-11 cursor-pointer items-center gap-3 rounded-xl px-3 hover:bg-neutral-50">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[var(--color-ink)]"
                    checked={picked.includes(k)}
                    onChange={(e) => setPicked(e.target.checked ? [...picked, k] : picked.filter((x) => x !== k))}
                  />
                  <span className={k === BAND ? "text-neutral-600" : "font-medium text-neutral-900"}>{name}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-neutral-100 px-5 py-3">
          <button type="button" onClick={onClose} className="mr-auto h-11 rounded-xl px-4 text-neutral-600 hover:bg-neutral-100">
            취소
          </button>
          <button type="button" disabled={!picked.length} onClick={() => apply(picked)} className="flex h-11 items-center gap-1.5 rounded-xl border border-neutral-300 px-4 font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-40">
            <Icon name={hide ? "eyeOff" : "eye"} /> 고른 것 {word}
          </button>
          <button type="button" onClick={() => apply(all)} className="flex h-11 items-center gap-1.5 rounded-xl bg-ink px-5 font-medium text-white hover:bg-ink-soft">
            <Icon name={hide ? "eyeOff" : "eye"} /> 모두 {word}
          </button>
        </div>
      </div>
    </div>
  );
}
