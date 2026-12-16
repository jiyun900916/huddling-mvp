// 리픽 심벌: R(차콜 네이비) + 고르는 커서(앰버 옐로우). 브랜드 가이드 v8의 24 × 24 좌표 그대로예요
export const BRAND = { navy: "#19212D", amber: "#F5B91F" } as const;

export default function RepickMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="-12 -12 24 24" aria-hidden="true" className={className}>
      <path
        fill={BRAND.navy}
        d="M-9.9 10.3V-9.6Q-9.9-11-8.5-11H1.45C11.4-11 12.3-1.3 6.35 1.4L1.65-.45C6.8-1.34 6.1-6.52 1.36-6.52H-4.97V10.3Q-4.97 11-5.67 11H-9.2Q-9.9 11-9.9 10.3Z"
      />
      <path
        fill={BRAND.amber}
        d="M-2.85 .05Q-3.16-.72-2.39-.41L8.58 3.93Q9.16 4.18 8.58 4.41L5.25 5.65L9.54 9.94Q9.86 10.26 9.54 10.58L8.13 11.99L3.38 7.24L2.03 10.62Q1.8 11.19 1.56 10.62Z"
      />
    </svg>
  );
}
