// [그림 + 글자 + ▾] 도구 버튼 (D118): 홈 줄과 📂 가져오기 목록이 같은 모양을 써요

import type { ReactNode } from "react";

const ICONS = {
  정렬: (
    <>
      <path d="M5 13V3M2.5 5.5 5 3l2.5 2.5" />
      <path d="M11 3v10M8.5 10.5 11 13l2.5-2.5" className="text-sky-500" stroke="currentColor" />
    </>
  ),
  보기: <path d="M2.5 3h3v3h-3zM2.5 10h3v3h-3zM8.5 4.5h5M8.5 11.5h5" />,
  필터: <path d="M2 3h12L9.5 8.5V13l-3-1.5v-3z" />,
  메모: <path d="M13 8.5V13H3V3h5M7 9.2l.4-2L12 2.6l1.5 1.5-4.6 4.6z" />,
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

/** 그림만 있는 버튼의 설명: 마우스를 올리면(또는 Tab으로 가면) 바로 떠요. 폰은 올릴 수 없어서 ToolText로 글자를 보여 줘요 */
export const Tip = ({ text, children }: { text: string; children: ReactNode }) => (
  <span className="group/tip relative flex shrink-0">
    {children}
    <span aria-hidden className="pointer-events-none absolute bottom-full right-0 z-30 mb-1.5 hidden whitespace-nowrap rounded-md bg-neutral-900 px-2 py-1 text-xs text-white shadow group-hover/tip:block group-has-[:focus-visible]/tip:block [@media(hover:none)]:!hidden">
      {text}
    </span>
  </span>
);
export const ToolText = ({ children }: { children: ReactNode }) => <span className="hidden [@media(hover:none)]:inline">{children}</span>;

/**
 * 누르면 고르기 창이 펼쳐져요. 기본이면 이름(정렬 · 보기 · 필터), 바꿔 두면(changed) 고른 것을 보여 줘요.
 * iconOnly면 그림만 (바꿔 두면 고른 것도 보여요). 목록은 기기에 원래 있는 고르기 창이라 폰에서도 편하고 잘리지 않아요.
 */
export default function ToolSelect<T extends string>({ name, label = name, value, options, changed, disabled, iconOnly, onPick, className }: { name: "정렬" | "보기" | "필터"; label?: string; value: T; options: [T, string][]; changed?: boolean; disabled?: boolean; iconOnly?: boolean; onPick: (v: T) => void; className: string }) {
  const now = (options.find(([k]) => k === value)?.[1] ?? "").replace(/^[^가-힣]+/, ""); // 그림 글자는 빼고
  return (
    <label title={iconOnly ? undefined : `${name}: ${now}`} className={`relative flex items-center gap-1.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-neutral-900 ${className}`}>
      <ToolIcon name={name} />
      {iconOnly && !changed ? <ToolText>{name}</ToolText> : <span aria-hidden>{changed ? now : name}</span>}
      {!iconOnly && <ToolArrow />}
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => onPick(e.target.value as T)}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-base text-neutral-900 opacity-0 disabled:cursor-default"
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
