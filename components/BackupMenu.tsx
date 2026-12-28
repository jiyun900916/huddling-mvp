"use client";

// 📦 [백업 내려받기] 메뉴 (decisions D142): 전체 프로젝트 · 고른 프로젝트만 .repick 파일로
// 파일은 [불러오기]로 다시 열어요 (RestoreDialog)

import { useEffect, useRef, useState } from "react";
import { listDrawers, listPicks, storageUse } from "@/lib/store";
import type { Drawer } from "@/lib/types";
import Icon from "./Icon";
import ExportProject from "./ExportProject";
import ResetDialog from "./ResetDialog";
import { ToolArrow } from "./ToolSelect";

/** 맨 위 [백업 내려받기] · [불러오기] 동그란 버튼 모양. 사용 방법 카드도 같은 모양을 써요 */
export const TOP_PILL = "inline-flex h-8 items-center gap-1 rounded-lg border border-default bg-white px-3 font-medium text-secondary";

type Row = { drawer: Drawer; count: number };

/** 12.3MB · 1.2GB */
const size = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)}GB` : b >= 1e6 ? `${(b / 1e6).toFixed(1)}MB` : `${Math.max(1, Math.round(b / 1e3))}KB`);

// 폰(640px 아래)에서는 맨 위 줄이 좁아서 [☰] 하나로 보이고, 메뉴 안에 [백업 불러오기]도 들어가요 (사용자 2026-12-19: 로고 · 로그인 · ☰)
export default function BackupMenu({ busy, onDownload, onRestore }: { busy: boolean; onDownload: (ids?: string[]) => void; onRestore?: () => void }) {
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);
  const [on, setOn] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false); // 📦 프로젝트 내보내기 (ZIP)
  const [moving, setMoving] = useState(false); // 📱 다른 기기로 옮기기 안내 (D357)
  const [resetting, setResetting] = useState(false); // 🧨 처음 상태로 초기화 (D237)
  const [space, setSpace] = useState<{ used: number; quota: number } | null>(null); // 💾 저장 공간 (D205)
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  // 🧭 왼쪽 메뉴 · 더 보기의 [설정 · 백업] (AppNav) → 이 메뉴를 열어요
  useEffect(() => {
    const go = () => {
      window.scrollTo({ top: 0 });
      if (!open) setTimeout(() => button.current?.click(), 50);
    };
    window.addEventListener("repick:backup", go);
    return () => window.removeEventListener("repick:backup", go);
  }, [open]);

  const toggle = () => {
    if (open) return setOpen(false);
    setChoosing(false);
    setMoving(false);
    setOn([]);
    setOpen(true);
    void Promise.all([listDrawers(), listPicks()])
      .then(([drawers, picks]) => {
        setTotal(picks.length);
        setRows(drawers.map((drawer) => ({ drawer, count: picks.filter((p) => p.drawerIds.includes(drawer.id)).length })));
      })
      .catch(() => setRows([]));
    void storageUse().then(setSpace);
  };
  const go = (ids?: string[]) => {
    setOpen(false);
    onDownload(ids);
  };

  const line = "flex w-full pointer-coarse:min-h-11 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left hover:bg-hover";
  return (
    <div ref={box} className="shrink-0 sm:relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        disabled={busy} aria-busy={busy}
        onClick={toggle}
        aria-label="프로젝트 백업"
        className={`flex h-8 items-center gap-1 pointer-coarse:h-11 max-sm:pointer-coarse:-mr-2 max-sm:pointer-coarse:w-11 rounded-lg border px-3 font-medium text-secondary sm:bg-white sm:hover:border-control max-sm:w-8 max-sm:justify-center max-sm:rounded-full max-sm:border-transparent max-sm:px-0 max-sm:hover:bg-hover max-sm:active:bg-press ${open ? "sm:border-control max-sm:bg-muted" : "sm:border-default"}`}
      >
        {busy ? (
          "만드는 중…"
        ) : (
          <>
            <span className="max-sm:hidden">
              <Icon name="box" /> 프로젝트 백업
            </span>
            <span className="max-sm:hidden"><ToolArrow up={open} /></span>
            <span className="sm:hidden"><Icon name="menu" className="h-[1.35em] w-[1.35em]" /></span>
          </>
        )}
      </button>
      {open && (
        <div role="group" aria-label="프로젝트 백업" className="absolute right-4 top-full z-50 mt-1.5 w-72 sm:right-0 rounded-2xl border border-default bg-white p-1.5 text-sm text-primary shadow-xl">
          <button type="button" disabled={!rows} title={!rows ? "프로젝트를 불러오는 중이에요" : undefined} onClick={() => go()} className={line}>
            <Icon name="all" />
            <span className="flex-1">전체 프로젝트 백업</span>
            <span className="text-xs text-tertiary">자료 {total}</span>
          </button>
          <button type="button" aria-expanded={choosing} disabled={!rows?.length} title={!rows?.length ? "백업할 프로젝트가 아직 없어요" : undefined} onClick={() => setChoosing(!choosing)} className={line}>
            <Icon name="folder" />
            <span className="flex-1">프로젝트 선택해서 백업</span>
            <ToolArrow up={choosing} />
          </button>
          {choosing && rows && (
            <div className="px-1.5 pb-1.5 pt-1">
              <ul aria-label="내려받을 프로젝트" className="max-h-60 overflow-y-auto rounded-xl border border-default bg-white p-1">
                {rows.map(({ drawer, count }) => (
                  <li key={drawer.id}>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 hover:bg-hover">
                      <input
                        type="checkbox"
                        checked={on.includes(drawer.id)}
                        onChange={(e) => setOn(e.target.checked ? [...on, drawer.id] : on.filter((x) => x !== drawer.id))}
                        className="h-4 w-4 shrink-0 accent-selected"
                      />
                      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: drawer.color }} />
                      <span className="min-w-0 flex-1 truncate">{drawer.name}</span>
                      <span className="text-xs text-tertiary">{count}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <button type="button" disabled={!on.length} title={!on.length ? "백업할 프로젝트를 골라 주세요" : undefined} onClick={() => go(on)} className="mt-2 w-full rounded-lg bg-action py-2.5 font-medium text-on-action hover:bg-action-hover">
                {on.length ? `${on.length}개 백업` : "프로젝트를 선택해 주세요"}
              </button>
            </div>
          )}
          <button type="button" disabled={!rows?.length} title={!rows?.length ? "내보낼 프로젝트가 아직 없어요" : undefined} onClick={() => { setOpen(false); setExporting(true); }} className={line}>
            <Icon name="download" />
            <span className="flex-1">프로젝트 내보내기</span>
            <span className="text-xs text-tertiary">ZIP</span>
          </button>
          {onRestore && (
            <button type="button" onClick={() => { setOpen(false); onRestore(); }} className={line}>
              <Icon name="inbox" />
              <span className="flex-1">백업 불러오기</span>
            </button>
          )}
          {/* 📱 저절로 이어지지 않으니 옮기는 순서를 여기서 바로 (D357) */}
          <button type="button" aria-expanded={moving} aria-controls="move-how" onClick={() => setMoving(!moving)} className={line}>
            <Icon name="move" />
            <span className="flex-1">다른 기기로 옮기기</span>
            <ToolArrow up={moving} />
          </button>
          {moving && (
            <div id="move-how" className="mx-1.5 mb-1.5 mt-1 rounded-xl bg-info px-3 py-3 text-secondary">
              <ol className="flex list-decimal flex-col gap-1.5 break-keep pl-4">
                <li>위에서 백업 파일 받기</li>
                <li>카톡 ‘나와의 채팅’이나 메일로 보내기</li>
                <li>옮길 기기에서 [백업 불러오기]</li>
              </ol>
              <p className="mt-2 break-keep text-xs">저절로 이어지지 않아요. 고치면 다시 옮겨요.</p>
            </div>
          )}
          {/* 🧨 맨 아래 빨간 글씨: 실수로 누르지 않게 메뉴 안에만 (D237) */}
          <button type="button" disabled={!rows} title={!rows ? "프로젝트를 불러오는 중이에요" : undefined} onClick={() => { setOpen(false); setResetting(true); }} className={`${line} mt-1 border-t border-subtle`}>
            <Icon name="trash" />
            <span className="flex-1">처음 상태로 초기화</span>
          </button>
          {space && (() => {
            const pct = Math.min(100, (space.used / space.quota) * 100);
            const tight = pct >= 80;
            return (
              <div aria-label="저장 공간" className="mt-1 border-t border-subtle px-3 pb-1.5 pt-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-tertiary">브라우저 저장 공간</span>
                  <span className={tight ? "font-medium text-error" : "text-tertiary"}>
                    {size(space.used)} 사용 · {size(Math.max(0, space.quota - space.used))} 남음
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className={`h-full rounded-full ${tight ? "bg-state-urgent" : "bg-gray-400"}`} style={{ width: `${Math.max(pct, 1)}%` }} />
                </div>
                {tight && <p className="mt-1.5 text-xs text-error">거의 찼어요. 백업 후 안 쓰는 자료를 지워 주세요.</p>}
              </div>
            );
          })()}
        </div>
      )}
      {exporting && <ExportProject onClose={() => setExporting(false)} />}
      {resetting && <ResetDialog projects={rows?.length ?? 0} picks={total} onBackup={() => { setResetting(false); onDownload(); }} onClose={() => setResetting(false)} />}
    </div>
  );
}
