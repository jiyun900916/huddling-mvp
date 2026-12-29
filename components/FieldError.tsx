/** 칸 아래 오류 문구 (D189): 13px · #C93636 · 칸과 6px · 14px 동그라미 느낌표 · 4px */
export default function FieldError({ id, text }: { id: string; text: string }) {
  if (!text) return null;
  return (
    <p
      id={id}
      role="alert"
      className="mt-1.5 flex items-start gap-1 text-caption leading-snug text-error"
    >
      <svg
        aria-hidden
        viewBox="0 0 14 14"
        className="mt-[2px] h-3.5 w-3.5 shrink-0"
      >
        <circle cx="7" cy="7" r="7" fill="currentColor" />
        <path
          d="M7 3.6v4.2"
          stroke="#fff"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="7" cy="10.2" r="0.85" fill="#fff" />
      </svg>
      {text}
    </p>
  );
}
