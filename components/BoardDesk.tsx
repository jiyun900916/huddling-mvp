"use client";
// 🗂 보드 여러 개 (2026-12-27 사용자): 보드 위 탭 줄 + 관리 메뉴 + 보드 파일 저장 · 가져오기
// - 최대 5개. 첫 보드는 쓰던 보드 그대로 (자료가 저절로 놓여요) · 더한 보드에는 보낸 것만
// - 주소: ?view=board&b=보드id (첫 보드는 b 없음). 탭을 바꾸면 화면을 새로 읽지 않고 주소만 바꿔요
import { useCallback, useEffect, useRef, useState, type ComponentProps } from "react";
import Board from "./Board";
import { boardsChanged, desks, memory, onBoardsChange } from "./boardMove";
import { saveFile as saveBlob } from "@/lib/save";
import { askIfDone, askUser, tellUser } from "./DoneAsk";
import { NewsTag, newsUsed } from "./NewsPanel";
import Icon from "./Icon";
import { inkOn } from "./OfficeStickers";
import { TIP } from "./look";
import Pop, { POP_ITEM } from "./Pop";
import { showUndo } from "./Undo";
import { useDialog } from "./useDialog";
import { BTN_DANGER, BTN_TEXT, pickTile } from "./ui";
import { BOARD_MAX, FIRST_NAME, boardKey, nextName, packOf, putPack, splitKey, type BoardTab } from "@/lib/boards";
import { fillRoles } from "@/lib/fonts";
import { addBoard, exportBoard, getBoard, getDrawerTextRoles, getTextRoles, importBoard, listBoards, moveBoard, onStoreChange, openBoardFile, putBackBoard, removeBoard, renameBoard, StorageFullError } from "@/lib/store";
import type { BoardItem } from "@/lib/types";
import { BackupError, type BoardFile } from "@/lib/backup";

/** 자료 · 일정에 다녀와도 보던 보드로 */
const lastSub = new Map<string, string>();
export const boardHref = (drawerId: string) => `/drawer/${drawerId}?view=board${lastSub.has(drawerId) ? `&b=${lastSub.get(drawerId)}` : ""}`;

const STRIP_BTN = "mb-1 flex h-9 shrink-0 items-center justify-center rounded-lg text-sm text-secondary outline-none enabled:hover:bg-gray-300 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus pointer-coarse:mb-0 pointer-coarse:h-11";

const tabId = (key: string) => `board-tab-${key}`;

export default function BoardDesk({ sub, focus, ...rest }: Omit<ComponentProps<typeof Board>, "boardKey" | "tabs" | "onOpen" | "onExport" | "tabRow"> & { sub?: string }) {
  const { drawerId, name } = rest;
  const [tabs, setTabs] = useState<BoardTab[] | null>(null);
  const [by, setBy] = useState<HTMLElement | null>(null); // ⋮ 메뉴
  const [naming, setNaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [coming, setComing] = useState<BoardFile | null>(null); // 5개가 차서, 무엇을 지울지 고르는 중
  const fileRef = useRef<HTMLInputElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const load = () => void listBoards(drawerId).then((t) => alive && setTabs(t), () => alive && setTabs((t) => t ?? [{ key: drawerId, name: FIRST_NAME, items: [] }]));
    load();
    const offs = [onBoardsChange(load), onStoreChange(load)];
    return () => {
      alive = false;
      offs.forEach((f) => f());
      desks.delete(drawerId);
    };
  }, [drawerId]);

  const list = tabs ?? [{ key: drawerId, name: FIRST_NAME, items: [] }];
  const want = boardKey(drawerId, sub);
  const at = tabs && !tabs.some((t) => t.key === want) ? drawerId : want; // 지운 보드의 주소면 첫 보드로
  const now = list.find((t) => t.key === at);
  const full = list.length >= BOARD_MAX;
  useEffect(() => {
    const [, s] = splitKey(at);
    if (s) lastSub.set(drawerId, s);
    else lastSub.delete(drawerId);
  }, [at, drawerId]);
  // 지금 탭이 그려질 때마다 (보드를 바꾸면 탭 줄도 새로 그려져요): 줄 안에서 보이게 밀고, 화살표 키로 옮겨 왔으면 초점도
  const refocus = useRef(false);
  const onTab = useCallback((el: HTMLButtonElement | null) => {
    const row = el?.closest("[role=tablist]"); // 줄보다 탭이 먼저 붙어서 rowRef는 아직 비어 있어요
    if (!el || !row) return;
    const [a, b] = [el.parentElement!.getBoundingClientRect(), row.getBoundingClientRect()];
    if (a.left < b.left) row.scrollLeft -= b.left - a.left;
    else if (a.right > b.right) row.scrollLeft += a.right - b.right;
    if (refocus.current) el.focus({ preventScroll: true });
  }, []);

  const open = useCallback(
    (key: string) => {
      const [, s] = splitKey(key);
      window.history.replaceState(null, "", `/drawer/${drawerId}?view=board${s ? `&b=${s}` : ""}`);
    },
    [drawerId],
  );
  const failed = (e: unknown, what: string) => void tellUser(e instanceof StorageFullError ? "브라우저 저장 공간이 가득 찼어요" : e instanceof BackupError ? e.message : `${what} 다시 해 주세요.`);
  /** 한 번에 하나씩 (두 번 눌러도 두 개가 안 생기게) */
  // 🏷 탭에 마우스를 잠시 올려 두면 '보드탭' 이름표 (2026-12-27 사용자). 줄이 옆으로 밀려서 잘리지 않게 화면에 바로 띄워요
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  const tipWait = useRef(0);
  const tipOff = () => {
    window.clearTimeout(tipWait.current);
    setTip(null);
  };
  useEffect(() => () => window.clearTimeout(tipWait.current), []);
  const tipOn = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const b = e.currentTarget.getBoundingClientRect();
    window.clearTimeout(tipWait.current);
    tipWait.current = window.setTimeout(() => setTip({ x: b.left + b.width / 2, y: b.bottom + 6 }), 600);
  };
  const run = async (what: string, job: () => Promise<void>, keep = false) => {
    if (!keep) setBy(null); // 순서 바꾸기는 메뉴를 열어 둔 채 여러 칸 옮겨요
    if (busy) return;
    setBusy(true);
    try {
      await job();
    } catch (e) {
      failed(e, what);
    }
    setBusy(false);
    boardsChanged();
  };
  const make = (want: string, items: BoardItem[] = [], look = {}) =>
    run("보드를 만들지 못했어요.", async () => {
      const key = await addBoard(drawerId, want, items, look);
      if (!key) return void tellUser("보드는 5개까지예요");
      newsUsed("2026-12-boards");
      setTabs(await listBoards(drawerId));
      open(key);
    });
  const copy = async () => {
    const shown = (desks.get(drawerId)?.items ?? []).filter((it) => !it.hidden);
    const { paper, noDots } = await getBoard(at);
    await make(now?.name ?? "새 보드", putPack([], packOf(shown, shown.map((it) => it.id)), false).items, { paper, noDots });
  };
  const drop = () =>
    run("보드를 지우지 못했어요.", async () => {
      const i = list.findIndex((t) => t.key === at);
      open(list[i - 1]?.key ?? drawerId); // 먼저 옆 보드로 (쓰던 것이 저장되고 나서 지워요)
      await new Promise((r) => setTimeout(r, 50));
      const gone = await removeBoard(at);
      if (!gone) return;
      memory.delete(at);
      showUndo(`‘${gone.board.name}’ 보드를 지웠어요 · 자료는 그대로예요`, async () => {
        if (!(await putBackBoard(drawerId, gone))) return void tellUser("보드가 5개라 되돌리지 못했어요. 하나를 지운 뒤 다시 해 주세요.");
        setTabs(await listBoards(drawerId));
        open(at);
      });
    });
  const saveFile = () =>
    run("보드 파일을 만들지 못했어요.", async () => {
      const roles = fillRoles((await getDrawerTextRoles(drawerId)) ?? (await getTextRoles()));
      const { blob, failed } = await exportBoard(at, now?.name ?? FIRST_NAME, (desks.get(drawerId)?.items ?? []), roles);
      // 빠진 채로 몰래 주지 않고 먼저 물어요 (백업과 같게 · D381)
      if (failed.length && !(await askUser({ title: `자료 ${failed.length}개의 원본을 읽지 못했어요`, more: `${failed.slice(0, 5).join(", ")}${failed.length > 5 ? ` 외 ${failed.length - 5}개` : ""}. 새로고침한 뒤 다시 하면 읽힐 수 있어요.`, no: "그만두기", yes: "빼고 받기" }))) return;
      await saveBlob(blob, `${`${name} - ${now?.name ?? FIRST_NAME}`.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")}.repick`);
      showUndo(failed.length ? `자료 ${failed.length}개를 빼고 저장했어요` : "보드를 저장했어요 · [가져오기]로 다시 열 수 있어요", () => {}, "");
    });
  const bring = (f: BoardFile, gone?: string) =>
    run("보드를 가져오지 못했어요.", async () => {
      if (gone && gone === at) {
        open(drawerId);
        await new Promise((r) => setTimeout(r, 50));
      }
      const r = await importBoard(drawerId, f, gone);
      if (!r) return setComing(f); // 그사이 5개가 찼어요
      setComing(null);
      if (gone) memory.delete(gone);
      setTabs(await listBoards(drawerId));
      open(r.key);
      if (r.gone) {
        const old = r.gone;
        showUndo(`‘${old.board.name}’ 보드를 지우고 가져왔어요`, async () => {
          open(drawerId);
          await new Promise((x) => setTimeout(x, 50));
          await removeBoard(r.key);
          await putBackBoard(drawerId, old);
          boardsChanged();
        });
      }
    });
  const picked = async (file: File) => {
    try {
      const f = await openBoardFile(file);
      if ((await askIfDone(drawerId)) === "no") return;
      if ((await listBoards(drawerId)).length >= BOARD_MAX) setComing(f);
      else await bring(f);
    } catch (e) {
      failed(e, "보드를 가져오지 못했어요.");
    }
  };

  const i = list.findIndex((t) => t.key === at);
  // 🗂 브라우저 탭처럼 보드 창 바로 위에 붙어요 (2026-12-27 사용자): 있는 보드만큼만 탭 · 옆의 [+]로 하나씩 · 지금 탭은 보드 배경색으로 이어져요
  const tabRow = (paper: string) => (
    <div className="flex h-11 items-end gap-1 rounded-t-xl bg-gray-200 px-2 pointer-coarse:h-13" data-board-tabs>
      {/* 탭 사이에 [관리] 버튼 · 이름 칸이 끼어 있어서, 탭만 골라 목록으로 묶어 읽어 줘요 (탭 목록 안에는 탭만 들어갈 수 있어요) */}
      <span role="tablist" aria-label="보드 목록" className="sr-only" aria-owns={list.filter((t) => !(naming && t.key === at)).map((t) => tabId(t.key)).join(" ") || undefined} />
      <div ref={rowRef} className="flex min-w-0 items-end overflow-x-auto [scrollbar-width:none]">
        {list.map((t, n) => {
          const mine = t.key === at;
          if (mine && naming)
            return (
              <NameBox
                key={t.key}
                name={t.name}
                onDone={(v) => {
                  setNaming(false);
                  if (v && v !== t.name) void run("이름을 바꾸지 못했어요.", () => renameBoard(at, v));
                }}
              />
            );
          return (
            <div key={t.key} className={`flex h-9 shrink-0 items-center pointer-coarse:h-11 ${mine ? "rounded-t-xl" : ""}`} style={mine ? { backgroundColor: paper, color: inkOn(paper) } : undefined}>
              {/* 고르지 않은 탭끼리만 얇은 선으로 나눠요 */}
              {n > 0 && !mine && list[n - 1].key !== at && <span aria-hidden className="h-4 w-px bg-gray-400" />}
              <button
                ref={mine ? onTab : undefined}
                type="button"
                id={tabId(t.key)}
                role="tab"
                aria-selected={mine}
                tabIndex={mine ? 0 : -1}
                onPointerEnter={tipOn}
                onPointerLeave={tipOff}
                onPointerDown={tipOff}
                onClick={() => { refocus.current = false; if (!mine) open(t.key); }}
                onDoubleClick={() => mine && setNaming(true)}
                onKeyDown={(e) => {
                  const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                  if (!by || list.length < 2) return;
                  e.preventDefault();
                  e.stopPropagation();
                  refocus.current = true;
                  open(list[(i + by + list.length) % list.length].key);
                }}
                className={`h-full max-w-44 truncate text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus ${mine ? "rounded-tl-xl pl-4 pr-1 font-semibold" : "rounded-t-xl px-4 text-secondary hover:bg-gray-300"}`}
              >
                {t.name}
              </button>
              {mine && (
                <button type="button" aria-label={`${t.name} 관리`} aria-haspopup="menu" aria-expanded={!!by} onClick={(e) => setBy(by ? null : e.currentTarget)} className="mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full outline-none hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus pointer-coarse:h-11 pointer-coarse:w-11">
                  <Icon name="dots" />
                </button>
              )}
            </div>
          );
        })}
      </div>
      <button type="button" aria-label="새 보드" data-full={full || undefined} disabled={full || busy || !tabs} onClick={() => void make(nextName(list.map((t) => t.name)))} title={full ? "하나를 지우면 만들 수 있어요" : `새 보드 (${BOARD_MAX}개까지)`} className={`${STRIP_BTN} w-9 pointer-coarse:w-11`}>
        <Icon name="plus" />
      </button>
      <span className="mb-1 ml-1 flex h-9 shrink-0 items-center pointer-coarse:mb-0 pointer-coarse:h-11"><NewsTag id="2026-12-boards" more=" · 보드 생성 5개까지" /></span>
      <button type="button" aria-label="가져오기" disabled={busy || !tabs} onClick={() => fileRef.current?.click()} title="저장해 둔 보드 파일(.repick)을 새 보드로 열어요" className={`${STRIP_BTN} ml-auto gap-1.5 px-2.5 max-sm:w-[min(2.75rem,44px)] max-sm:px-0`}>
        <Icon name="folder" /> <span className="max-sm:hidden">가져오기</span>
      </button>
      <input
        ref={fileRef}
        type="file"
        hidden
        aria-label="보드 파일 고르기"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void picked(f);
        }}
      />
    </div>
  );
  return (
    <>
      {tip && <span role="tooltip" className={`pointer-events-none fixed z-50 -translate-x-1/2 whitespace-nowrap ${TIP}`} style={{ left: tip.x, top: tip.y }}>보드탭</span>}
      {by && (
        <Pop by={by} label="보드 관리" onClose={() => setBy(null)}>
          <button type="button" role="menuitem" onClick={() => { setBy(null); setNaming(true); }} className={POP_ITEM}><Icon name="edit" /> 이름 바꾸기</button>
          <button type="button" role="menuitem" disabled={full} title={full ? "보드는 5개까지예요" : undefined} onClick={() => void copy()} className={POP_ITEM}><Icon name="copy" /> 복제</button>
          {i > 0 && (
            <>
              {/* 탭 순서 바꾸기 한 줄 (2026-12-27 사용자): 첫 보드는 늘 맨 앞이라 그 뒤에서만 옮겨요 */}
              {list.length > 2 && (
                <div role="group" aria-label="탭 순서 바꾸기" className="flex min-h-9 items-center gap-2 pl-2.5 text-sm text-primary pointer-coarse:min-h-11">
                  <Icon name="move" /> <span className="flex-1 whitespace-nowrap">탭 순서 바꾸기</span>
                  {([["prev", "왼쪽으로", -1, i <= 1], ["next", "오른쪽으로", 1, i >= list.length - 1]] as const).map(([icon, label, by, end]) => (
                    <button key={icon} type="button" role="menuitem" aria-label={`탭 ${label}`} title={label} disabled={end} onClick={() => void run("순서를 바꾸지 못했어요.", () => moveBoard(at, by), true)} className="flex h-9 w-9 items-center justify-center rounded-lg outline-none enabled:hover:bg-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus pointer-coarse:h-11 pointer-coarse:w-11">
                      <Icon name={icon} />
                    </button>
                  ))}
                </div>
              )}
              <div className="my-1 border-t border-subtle" />
              <button type="button" role="menuitem" onClick={() => void drop()} className={`${POP_ITEM} text-error!`}><Icon name="trash" /> 보드 지우기</button>
            </>
          )}
        </Pop>
      )}
      {coming && <MakeRoom name={coming.name} first={list[0].name} tabs={list.slice(1)} busy={busy} onClose={() => setComing(null)} onPick={(key) => void bring(coming, key)} />}
      <Board key={at} {...rest} boardKey={at} tabs={list} onOpen={open} tabRow={tabRow} onExport={() => void saveFile()} focus={focus} />
    </>
  );
}

function NameBox({ name, onDone }: { name: string; onDone: (v: string | null) => void }) {
  const ended = useRef(false);
  const end = (v: string | null) => {
    if (ended.current) return;
    ended.current = true;
    onDone(v);
  };
  return (
    <input
      autoFocus
      defaultValue={name}
      maxLength={20}
      aria-label="보드 이름"
      onFocus={(e) => e.target.select()}
      onBlur={(e) => end(e.target.value.trim())}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return; // 한글을 쓰는 중
        if (e.key === "Enter") end(e.currentTarget.value.trim());
        else if (e.key === "Escape") end(null);
      }}
      className="h-9 w-36 rounded-lg border border-selected bg-surface px-3 text-body-lg text-primary outline-none focus-visible:ring-1 focus-visible:ring-focus pointer-coarse:h-11"
    />
  );
}

/** 5개가 찼을 때: 어떤 보드를 지우고 가져올지 */
function MakeRoom({ name, first, tabs, busy, onClose, onPick }: { name: string; first: string; tabs: BoardTab[]; busy: boolean; onClose: () => void; onPick: (key: string) => void }) {
  const box = useDialog<HTMLDivElement>();
  const [key, setKey] = useState<string | null>(null);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/40 p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label="지울 보드 고르기" className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-lg">
        <h2 className="text-lg font-semibold text-primary">보드가 5개예요</h2>
        <p className="mt-1 text-sm text-secondary">하나를 지우고 ‘{name}’ 보드를 가져올까요? 자료는 지워지지 않아요.</p>
        <fieldset className="mt-4 flex flex-col gap-1.5">
          <legend className="sr-only">지울 보드</legend>
          {/* 다섯 개를 다 보여 줘야 "5개"와 수가 맞아요 (2026-12-27 사용자) */}
          <p className="flex min-h-11 items-center gap-2.5 rounded-lg bg-muted px-3 text-sm text-secondary">
            <Icon name="lock" /> <span className="min-w-0 flex-1 truncate">{first}</span>
            <span className="text-xs">못 지워요</span>
          </p>
          {tabs.map((t) => (
            <label key={t.key} className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-3 text-sm has-focus-visible:ring-2 has-focus-visible:ring-focus ${pickTile(key === t.key)}`}>
              <input type="radio" name="drop-board" checked={key === t.key} onChange={() => setKey(t.key)} className="accent-current outline-none" />
              <span className="min-w-0 flex-1 truncate">{t.name}</span>
              <span className="text-xs font-normal text-secondary">{t.items.filter((it) => !it.hidden && it.type !== "link").length}개</span>
            </label>
          ))}
        </fieldset>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={BTN_TEXT}>취소</button>
          <button type="button" disabled={!key || busy} aria-busy={busy} title={key ? undefined : "지울 보드를 먼저 골라 주세요"} onClick={() => key && onPick(key)} className={BTN_DANGER}>지우고 가져오기</button>
        </div>
      </div>
    </div>
  );
}
