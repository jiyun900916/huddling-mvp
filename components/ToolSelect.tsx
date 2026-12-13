"use client";

// [그림 + 글자 + ▾] 도구 버튼 (D118): 홈 줄과 📂 가져오기 목록이 같은 모양을 써요

import { useEffect, useRef, useState, type ReactNode } from "react";

const MEMO = "M13 8.5V13H3V3h5M7 9.2l.4-2L12 2.6l1.5 1.5-4.6 4.6z";
const ICONS = {
  정렬: (
    <>
      <path d="M5 13V3M2.5 5.5 5 3l2.5 2.5" />
      <path d="M11 3v10M8.5 10.5 11 13l2.5-2.5" className="text-sky-500" stroke="currentColor" />
    </>
  ),
  보기: <path d="M2.5 3h3v3h-3zM2.5 10h3v3h-3zM8.5 4.5h5M8.5 11.5h5" />,
  필터: <path d="M2 3h12L9.5 8.5V13l-3-1.5v-3z" />,
  메모: <path d={MEMO} />,
  "메모 숨기기": (
    // 빗금: 굵은 바탕색 줄로 그림을 끊고 그 위에 그어요
    <>
      <path d={MEMO} />
      <path d="M2 2 14 14" strokeWidth={4} className="text-neutral-100" />
      <path d="M2 2 14 14" />
    </>
  ),
  펼치기: <path d="M3 2.5h10M4.5 6 8 9.5 11.5 6M4.5 10 8 13.5l3.5-3.5" />,
  접기: <path d="M3 13.5h10M4.5 10 8 6.5l3.5 3.5M4.5 6 8 2.5 11.5 6" />,
  "전체 보기": <path d="M2.5 8h11M9 3.5 13.5 8 9 12.5" />,
} satisfies Record<string, ReactNode>;
const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.3, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const ToolIcon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg aria-hidden viewBox="0 0 16 16" {...line} className="h-4 w-4 shrink-0">
    {ICONS[name]}
  </svg>
);
export const ToolArrow = ({ up }: { up?: boolean }) => (
  <svg aria-hidden viewBox="0 0 10 10" {...line} className={`h-2.5 w-2.5 shrink-0 opacity-60 ${up ? "rotate-180" : ""}`}>
    <path d="M2 3.5 5 6.5 8 3.5" />
  </svg>
);

/**
 * 그림 버튼(.tool)에 마우스를 올리면 옆으로 늘어나며 나오는 글자 (D125). 평소엔 그림만 보여요.
 * held면 늘 보여요 (고른 필터: 자료가 숨겨진 상태라 이유가 보여야 해요). 폰은 올릴 수 없어서 on(켜짐)일 때도 보여요. 모양과 움직임은 globals.css의 .tool-word
 */
export const ToolWord = ({ on, held, children }: { on?: boolean; held?: boolean; children: ReactNode }) => (
  <span aria-hidden data-on={on || undefined} data-held={held || undefined} className="tool-word">
    <span>{children}</span>
  </span>
);

/**
 * 누르면 고르기 창이 펼쳐져요. 기본이면 이름(정렬 · 보기 · 필터), 바꿔 두면(changed) 고른 것을 보여 줘요.
 * iconOnly면 평소엔 그림만, 올리면 이름이 보여요. 바꿔 두면 고른 것의 그림 + 이름이 늘 보여요 (ToolWord). 목록은 여백을 넉넉히 (globals.css의 .roomy-select, D126).
 */
export default function ToolSelect<T extends string>({ name, label = name, value, options, changed, disabled, iconOnly, onPick, className }: { name: "정렬" | "보기" | "필터"; label?: string; value: T; options: [T, string][]; changed?: boolean; disabled?: boolean; iconOnly?: boolean; onPick: (v: T) => void; className: string }) {
  const picked = options.find(([k]) => k === value)?.[1] ?? "";
  const now = picked.replace(/^[^가-힣]+/, ""); // "📌 레퍼런스"에서 이름만
  const mark = picked.slice(0, picked.length - now.length).trim(); // 그림만
  // 목록이 떠 있는 동안 이름을 펼쳐 둬요. 고르거나 다른 곳을 누르면 접혀요
  const [held, setHeld] = useState(false);
  const ref = useRef<HTMLLabelElement>(null);
  useEffect(() => {
    if (!held) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setHeld(false);
    };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [held]);
  return (
    // overflow-hidden: 사파리에서 select 속 글자가 삐져나와 옆 버튼까지 누르는 영역이 되는 것을 막아요
    <label ref={ref} onPointerDown={() => iconOnly && !disabled && setHeld(true)} onBlur={() => setHeld(false)} title={iconOnly ? undefined : `${name}: ${now}`} className={`relative flex items-center overflow-hidden ${iconOnly ? "" : "gap-1.5"} has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-neutral-900 ${className}`}>
      {iconOnly && changed && mark ? (
        <span aria-hidden data-mark className="flex h-4 w-4 shrink-0 items-center justify-center text-sm leading-none">
          {mark}
        </span>
      ) : (
        <ToolIcon name={name} />
      )}
      {iconOnly ? <ToolWord held={held || changed}>{changed ? now : name}</ToolWord> : <span aria-hidden>{changed ? now : name}</span>}
      {!iconOnly && <ToolArrow />}
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          setHeld(false);
          onPick(e.target.value as T);
        }}
        className="roomy-select absolute inset-0 h-full w-full cursor-pointer appearance-none text-base text-neutral-900 opacity-0 disabled:cursor-default"
      >
        {options.map(([k, text]) => (
          <option key={k} value={k}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
