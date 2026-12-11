"use client";

// 저장된 픽을 아주 단순한 카드로 보여 줘요 (slices S1). 원본 열기는 S3, 드로어별 보기는 S5에서.

import type { Drawer, Pick } from "@/lib/types";

export default function PickList({ picks, drawers }: { picks: Pick[]; drawers: Drawer[] }) {
  const byId = new Map(drawers.map((d) => [d.id, d]));

  return (
    <ul className="grid w-full max-w-2xl grid-cols-[minmax(0,1fr)] gap-2" aria-label="내 픽">
      {picks.map((p) => (
        <li key={p.id} className="min-w-0 rounded-xl border border-neutral-200 bg-white px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate font-medium">{p.siteName}</span>
            <span className="flex shrink-0 flex-wrap justify-end gap-1">
              {p.drawerIds.map((id) => {
                const d = byId.get(id);
                return d ? (
                  <span
                    key={id}
                    className="flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600"
                  >
                    <span className="h-2 w-2 rounded-full" style={{ background: d.color }} aria-hidden />
                    {d.name}
                  </span>
                ) : null;
              })}
            </span>
          </div>
          <p className="mt-1 truncate text-sm text-neutral-500">{p.url}</p>
          {p.memo && <p className="mt-1 text-sm">📝 {p.memo}</p>}
        </li>
      ))}
    </ul>
  );
}
