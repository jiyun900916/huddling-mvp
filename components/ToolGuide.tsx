"use client";

// 🧰 보드 도구 안내 판 (2026-12-24 사용자: "보드는 기능이 많으니 아이콘별 의미를 알려 주는 가이드")
// - 도구 막대의 ? 를 누르면 옆(폰은 아래)에 열려요. 판이 떠 있어도 보드는 그대로 쓸 수 있어요 (읽으며 따라 해 보게)
// - 이름 · 한 줄 뜻은 도구 막대 이름표(ToolDock LABEL)에서 가져와요 → 도구가 바뀌면 안내도 저절로 같이 바뀌어요
// - [편집하기]를 처음 누를 때 한 번 저절로 열려요. 부가 기능 안내라 ✕ · Esc로 바로 닫혀요
// - 맨 아래 [활용 영상 보기] → R → 따라 해보기의 보드 활용 영상

import { useEffect, useLayoutEffect, useRef } from "react";
import { LABEL, ToolGlyph, type Slot } from "./ToolDock";
import Icon from "./Icon";
import { VIDEO_EVENT } from "./BoardVideos";

export const TOOL_GUIDE_KEY = "repick:tool-guide"; // "seen" = 한 번 열어 봤어요

type Tool = Exclude<Slot, "|" | "hide" | "insert" | "draw" | "write">;
const ROWS: [string, Tool[]][] = [
  ["고르기", ["select", "hand", "lasso"]],
  ["그리기", ["pen", "marker", "eraser", "laser"]],
  ["글자", ["text", "note", "path"]],
  ["꾸미기", ["image", "camera", "sticker", "stamp"]],
  ["정리", ["shape", "frame", "link", "comment"]],
];
const MORE: Record<string, string> = { pen: "선 그리기 · 또 누르면 다음 펜" }; // 이름표에 뜻이 없는 것만

/** 이름표 "올가미 (Q) · 둘러서 여러 개 선택" → 이름 · 단축키 · 뜻 */
function parse(t: Tool) {
  const [name, full] = LABEL[t];
  const key = full.match(/\(([^)]*)\)/)?.[1].split(" · ")[0] ?? "";
  const rest = full.replace(/\s*\([^)]*\)/, "").split(" · ").slice(1).join(" · ");
  return { name, key: /^[A-Z]$/.test(key) ? key : "", desc: MORE[t] ?? rest };
}

export default function ToolGuide({ edit, onClose }: { edit: boolean; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const closeFn = useRef(onClose);
  useLayoutEffect(() => {
    closeFn.current = onClose;
  });
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeFn.current();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      back?.focus?.();
    };
  }, []);
  return (
    <section
      role="dialog"
      aria-labelledby="tool-guide-title"
      data-tool-guide
      className="fixed right-4 top-20 bottom-24 z-40 flex w-80 flex-col rounded-2xl bg-white shadow-xl ring-1 ring-neutral-200 max-sm:inset-x-2 max-sm:top-auto max-sm:bottom-2 max-sm:max-h-[62vh] max-sm:w-auto"
    >
      <header className="flex items-center gap-2 px-4 pt-3">
        <h2 id="tool-guide-title" className="text-base font-semibold">
          도구 안내
        </h2>
        {!edit && <span className="text-xs text-neutral-500">편집하기를 누르면 다 나와요</span>}
        <button ref={closeRef} type="button" onClick={onClose} aria-label="도구 안내 닫기" className="-mr-2 ml-auto grid h-11 w-11 place-items-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-ink">
          <Icon name="close" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-2">
        {ROWS.map(([group, tools]) => (
          <div key={group} className="mt-3 first:mt-1">
            <h3 className="text-xs font-semibold text-neutral-500">{group}</h3>
            <ul className="mt-1">
              {tools.map((t) => {
                const { name, key, desc } = parse(t);
                return (
                  <li key={t} className="flex items-start gap-3 py-1.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-neutral-100 text-neutral-700">
                      <ToolGlyph name={t} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm font-medium text-ink">
                        {name}
                        {key && (
                          <kbd aria-label={`단축키 ${key}`} className="rounded bg-neutral-100 px-1.5 text-[11px] font-normal text-neutral-500 [@media(hover:none)]:hidden">
                            {key}
                          </kbd>
                        )}
                      </span>
                      {desc && <span className="block text-xs leading-snug text-neutral-600">{desc}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        <div className="mt-3">
          <h3 className="text-xs font-semibold text-neutral-500">늘 있는 단추</h3>
          <ul className="mt-1">
            {(
              [
                ["undo", "되돌리기", "Ctrl+Z"],
                ["redo", "다시 하기", "Ctrl+Shift+Z"],
                ["regions", "전체 보기 · 구역 이동", "Shift+1"],
              ] as const
            ).map(([g, name, key]) => (
              <li key={g} className="flex items-center gap-3 py-1.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-neutral-100 text-neutral-700">
                  <ToolGlyph name={g} />
                </span>
                <span className="text-sm font-medium text-ink">{name}</span>
                <kbd className="rounded bg-neutral-100 px-1.5 text-[11px] text-neutral-500 [@media(hover:none)]:hidden">{key}</kbd>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <footer className="border-t border-neutral-100 px-2 py-1">
        <button
          type="button"
          onClick={() => {
            onClose();
            window.dispatchEvent(new Event(VIDEO_EVENT));
          }}
          className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-sm text-neutral-700 hover:bg-neutral-100"
        >
          <Icon name="film" /> 활용 영상 보기
          <span aria-hidden className="ml-auto text-neutral-400">
            ›
          </span>
        </button>
      </footer>
    </section>
  );
}
