"use client";

// 🎁 예시 표시 설정 (D235 → D238): 창 하나에서 예시마다 보이기 · 숨기기. 예시는 지워지지 않아요 ([예시 프로젝트 모두 삭제]와 달라요)

import { useEffect, useState } from "react";
import CloseX from "./CloseX";
import Icon from "./Icon";
import { BTN_TEXT } from "./ui";
import { useHiddenSamples } from "./useHiddenSamples";
import type { HiddenSamples } from "@/lib/store";
import type { Drawer } from "@/lib/types";

const BAND = "__band";

export default function SampleHideDialog({
  samples,
  hidden,
  onChange,
  onClose,
}: {
  samples: Drawer[]; // 체험 중인 예시 프로젝트
  hidden: HiddenSamples;
  onChange: (h: HiddenSamples) => void;
  onClose: () => void;
}) {
  const rows: [string, string][] = [
    ...samples.map((d): [string, string] => [d.id, d.name.replace(/^예시 · /, "")]),
    [BAND, "예시 고르는 칸 (둘러보기 · 홈 맨 아래)"], // D245: 예시가 아니라 화면 칸이라 개수에서 빼고 아래 따로
  ];
  const all = rows.map(([k]) => k);
  // ✓ = 홈에 보여요
  const [shown, setShown] = useState<string[]>(all.filter((k) => (k === BAND ? !hidden.band : !hidden.ids.includes(k))));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const allOn = shown.length === all.length;
  const save = (keys: string[]) => {
    const off = all.filter((k) => !keys.includes(k));
    // 이번 목록에 없는 예시(지운 것 등)의 숨김은 그대로 둬요
    const keep = hidden.ids.filter((id) => !all.includes(id));
    onChange({ ids: [...keep, ...off.filter((k) => k !== BAND)], band: off.includes(BAND) });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="예시 표시 설정" className="flex max-h-[92dvh] w-full max-w-md flex-col rounded-t-2xl bg-white text-sm shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-neutral-100 px-5 py-3">
          <h2 className="text-lg font-semibold">예시 표시 설정</h2>
          <CloseX onClose={onClose} className="-mr-2" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-5">
          <p className="text-neutral-500">체크한 예시만 홈에 보여요. 숨겨도 지워지지 않아요.</p>
          <div className="flex items-center justify-between">
            <span className="text-xs text-neutral-500">
              {/* D245 (사용자 점검): 예시만 세요 */}
              {shown.filter((k) => k !== BAND).length}개 보임 · {samples.length - shown.filter((k) => k !== BAND).length}개 숨김
            </span>
            <button type="button" onClick={() => setShown(allOn ? [] : all)} className="group relative -mr-1 inline-flex items-center gap-1 px-1 text-[13px] font-medium text-neutral-700 hover:text-neutral-900 after:absolute after:-inset-x-1 after:-inset-y-3.5 sm:after:-inset-y-1">
              <Icon name={allOn ? "eyeOff" : "eye"} /> <span className="underline decoration-neutral-400 underline-offset-4 group-hover:decoration-neutral-900">{allOn ? "모두 숨기기" : "모두 보이기"}</span>
            </button>
          </div>
          <ul className="flex flex-col gap-1">
            {rows.map(([k, name]) => {
              const on = shown.includes(k);
              return (
                <li key={k} className={k === BAND ? "mt-2 border-t border-neutral-100 pt-2" : undefined}>
                  <label className="flex h-11 cursor-pointer items-center gap-3 rounded-xl px-3 hover:bg-neutral-50">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[var(--color-ink)]"
                      checked={on}
                      onChange={(e) => setShown(e.target.checked ? [...shown, k] : shown.filter((x) => x !== k))}
                    />
                    <span className={`flex-1 ${k === BAND ? "text-neutral-600" : "font-medium text-neutral-900"}`}>{name}</span>
                    <span className={`flex items-center gap-1 text-xs ${on ? "text-neutral-500" : "text-neutral-400"}`}>
                      <Icon name={on ? "eye" : "eyeOff"} /> {on ? "보임" : "숨김"}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-neutral-100 px-5 py-3">
          <button type="button" onClick={onClose} className="h-11 rounded-lg px-4 text-neutral-600 hover:bg-neutral-100 sm:h-10">
            취소
          </button>
          <button type="button" onClick={() => save(shown)} className="h-11 rounded-lg bg-ink px-5 font-medium text-white hover:bg-ink-soft sm:h-10">
            저장
          </button>
        </div>
      </div>
    </div>
  );
}

/** 예시 칸을 숨겨서 [예시 표시 설정]이 안 보일 때 (내 프로젝트가 아직 없을 때) 다시 켜는 버튼 (D254) */
export function SampleShowButton({ drawers }: { drawers: Drawer[] }) {
  const [hidden, change] = useHiddenSamples();
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="-mt-2 flex w-full max-w-2xl justify-end">
        <button type="button" onClick={() => setOpen(true)} className={`${BTN_TEXT} gap-1 px-3 text-[13px] text-neutral-500`}>
          <Icon name="eyeOff" /> 예시 표시 설정
        </button>
      </div>
      {open && <SampleHideDialog samples={drawers.filter((d) => d.sample)} hidden={hidden} onChange={(h) => void change(h)} onClose={() => setOpen(false)} />}
    </>
  );
}
