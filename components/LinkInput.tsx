"use client";

// 🔗 링크 칸: 주소를 붙여 넣거나, 이름을 써서 내 프로젝트를 골라요 (프로젝트는 같은 탭으로 이동)
import { useEffect, useId, useState } from "react";
import { listDrawers } from "@/lib/store";
import { projectHref, projectOf, safeHref } from "@/lib/textLinks";
import type { Drawer } from "@/lib/types";

/** 내 프로젝트 목록 (지운 것 빼고) */
export function useProjects() {
  const [list, setList] = useState<Drawer[]>([]);
  useEffect(() => {
    let on = true;
    listDrawers()
      .then((d) => on && setList(d))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, []);
  return list;
}

/** 링크를 사람이 읽는 이름으로: 프로젝트면 이름, 주소면 https:// 뺀 주소 */
export function linkName(href: string, projects: Drawer[]) {
  const id = projectOf(href);
  if (!id) return href.replace(/^https?:\/\//, "");
  return projects.find((d) => d.id === id)?.name ?? "없는 프로젝트예요";
}

export default function LinkInput({ value, onApply, onCancel }: { value?: string; onApply: (href: string, name?: string) => void; onCancel: () => void }) {
  const projects = useProjects();
  const listId = useId();
  const [q, setQ] = useState(() => (value ? (projectOf(value) ? "" : value) : ""));
  const [at, setAt] = useState(-1);
  const [bad, setBad] = useState(false);
  const word = q.trim().toLowerCase();
  const looksUrl = /[./:]/.test(word);
  const matches = looksUrl ? [] : projects.filter((d) => d.name.toLowerCase().includes(word)).slice(0, 6);
  const pick = (d: Drawer) => onApply(projectHref(d.id), d.name);
  const enter = () => {
    if (at >= 0 && matches[at]) return pick(matches[at]);
    const href = safeHref(q);
    if (href) return onApply(href);
    if (matches.length) return pick(matches[0]);
    setBad(true);
  };
  return (
    <span className="relative flex flex-col">
      <input
        autoFocus
        role="combobox"
        aria-label="링크 주소 또는 프로젝트 이름"
        aria-expanded={matches.length > 0}
        aria-controls={listId}
        aria-activedescendant={at >= 0 ? `${listId}-${at}` : undefined}
        aria-invalid={bad}
        placeholder="주소 붙여 넣기 · 프로젝트 이름"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setAt(-1);
          setBad(false);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.nativeEvent.isComposing) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const n = matches.length;
            if (n) setAt((i) => (e.key === "ArrowDown" ? (i + 1) % n : (i - 1 + n) % n));
          }
          if (e.key === "Enter") {
            e.preventDefault();
            enter();
          }
          if (e.key === "Escape") onCancel();
        }}
        title={bad ? "열 수 있는 주소나 프로젝트가 아니에요" : "Enter 적용 · ↑↓ 프로젝트 고르기 · Esc 닫기"}
        className={`h-8 w-56 rounded-lg bg-surface ring-1 ring-inset ring-control px-2 text-sm text-primary outline-none focus:ring-1 pointer-coarse:h-11 ${bad ? "ring-1 ring-yellow-500" : "focus:ring-blue-600"}`}
      />
      {matches.length > 0 && (
        <span id={listId} role="listbox" aria-label="내 프로젝트" className="mt-1 flex max-h-56 flex-col overflow-auto">
          <span className="px-2 pb-0.5 pt-1 text-xs text-tertiary" aria-hidden>
            프로젝트로 이동
          </span>
          {matches.map((d, i) => (
            <span
              key={d.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === at}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pick(d)}
              onPointerEnter={() => setAt(i)}
              className={`flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2 text-sm text-primary pointer-coarse:h-11 ${i === at ? "bg-muted" : ""}`}
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: d.color }} aria-hidden />
              <span className="truncate">{d.name}</span>
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

/** 링크 이름표 (프로젝트면 색 점 + 이름) — 보일 때만 목록을 읽어요 */
export function LinkLabel({ href }: { href: string }) {
  const projects = useProjects();
  const d = projects.find((p) => p.id === projectOf(href));
  return (
    <span className={`flex min-w-0 items-center gap-1.5 ${projectOf(href) && !d ? "text-tertiary" : ""}`}>
      {d && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: d.color }} aria-hidden />}
      <span className="truncate">{linkName(href, projects)}</span>
    </span>
  );
}
