"use client";
import NoteDecorDialog from "./NoteDecorDialog";
import { BTN_MAIN, BTN_TEXT } from "./ui";

// 픽 [⋮] 메뉴 (slices S31 · decisions D7 · D26 · D30)
// 카드·썸네일의 [⋮]나 우클릭 → [📝 메모 고치기] · [📔 표지로 정하기] (S34) · [🗑️ 삭제]
// - 메모 고치기: 픽하기 창과 같은 한 줄 칸 → Enter 저장 / Esc 취소 (비우면 메모 없음)
// - 삭제 (D145): "이 자료를 삭제할까요?" [삭제] [취소] → 아래에 "삭제했어요 [되돌리기]" 5초
// 화면마다 따로 만들지 않고, 맨 바깥(layout)에 하나 두고 usePickMenu()로 불러요.

import { failNote } from "./failNote";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { deletePicks, listDrawers, restorePicks, setApproved, setDrawerCover, setPickHideLook, updatePickMemo } from "@/lib/store";
import Icon from "./Icon";
import CloseX from "./CloseX";
import SourceLink from "./SourceLink";
import { tellUser } from "./DoneAsk";
import { isDoc } from "./DocFile";
import type { Drawer, Pick } from "@/lib/types";
import { MEMO_MAX } from "@/lib/types";
import PickInfoDialog, { stageOf } from "./PickInfo";
import { SelectCover, useSelecting } from "./Selecting";
import { showUndo } from "./Undo";
import { sharePick, shareText } from "@/lib/share";
import { holdHandlers } from "./hold";
import { addMyThing, hideMyThing } from "@/lib/myThings";
import { useRouter } from "next/navigation";
import { OPEN_MINE, goHomeCard } from "./goThere";

/** 메뉴 오른쪽 회색 글: 누르면 어디에 생기는지 (D181) */
const WHERE = "ml-auto shrink-0 pl-3 text-xs text-tertiary";

type OpenMenu = (pick: Pick, at: { x: number; y: number }) => void;
const Ctx = createContext<OpenMenu>(() => {});
const EditCtx = createContext<(pick: Pick) => void>(() => {});
const InfoCtx = createContext<(pick: Pick) => void>(() => {});
const SourceCtx = createContext<(pick: Pick) => void>(() => {});

/** 🏷️ 자료 정보 창 열기 (D53) — 올린 뒤 바로 작업 고르기 */
/** ✏️ 쓰다 만 메모 (D213): 저장하지 않고 창을 닫아도 이 탭에서는 남아요 */
const DRAFT_KEY = "repick:memoDrafts";
function drafts(): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "{}");
  } catch {
    return {};
  }
}
function draftOf(id: string): string | null {
  return drafts()[id] ?? null;
}
function keepDraft(id: string, text: string | null) {
  try {
    const all = drafts();
    if (text === null) delete all[id];
    else all[id] = text;
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(all));
  } catch {
    // 저장 못 해도 메모 쓰기는 돼요
  }
}

export function usePickInfo() {
  return useContext(InfoCtx);
}

/** 지금 보고 있는 드로어 (주소 /drawer/아이디), 아니면 픽의 첫 드로어 (지운 프로젝트는 건너뛰어요, D97) */
const drawerFor = async (pick: Pick) => {
  const m = window.location.pathname.match(/^\/drawer\/([^/?#]+)/);
  if (m && pick.drawerIds.includes(m[1])) return m[1];
  const live = new Set((await listDrawers()).map((d) => d.id));
  return pick.drawerIds.find((id) => live.has(id)) ?? pick.drawerIds[0] ?? "";
};

/** 메뉴 없이 바로 메모 고치기 창 열기 (크게 보기의 [📝 고치기]) */
export function useEditMemo() {
  return useContext(EditCtx);
}

/** 🔗 사진의 원본 링크 창 열기 (크게 보기의 [원본 링크 달기], D405) */
export function useEditSource() {
  return useContext(SourceCtx);
}

/** 카드에서 메뉴 열기: [⋮] 버튼 자리나 우클릭한 자리 */
export function usePickMenu() {
  return useContext(Ctx);
}

/** 우클릭 · 폰에서 꾹 누르기로 같은 메뉴 열기 */
export function menuHandlers(open: OpenMenu, pick: Pick) {
  return {
    ...holdHandlers((at) => open(pick, at)),
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      open(pick, { x: e.clientX, y: e.clientY });
    },
  };
}

/** 그림 위에 얹을 때는 className에 hover-dots — 마우스를 올렸을 때만 보여요 (D120, globals.css) */
export function PickMenuButton({ pick, className = "" }: { pick: Pick; className?: string }) {
  const open = usePickMenu();
  if (useSelecting().on) return <SelectCover pick={pick} />; // ☑ 고르는 중 (D98)
  return (
    <button
      type="button"
      aria-label="자료 메뉴"
      aria-haspopup="menu"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const r = e.currentTarget.getBoundingClientRect();
        open(pick, { x: r.right, y: r.bottom + 4 });
      }}
      className={`flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-base leading-none text-secondary shadow-sm hover:bg-white ${className}`}
    >
      ⋮
    </button>
  );
}

export default function PickMenuProvider({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState<{ pick: Pick; x: number; y: number } | null>(null);
  const [editing, setEditing] = useState<Pick | null>(null);
  const [info, setInfo] = useState<{ pick: Pick; drawerId: string } | null>(null); // 🏷️ D53
  const [decor, setDecor] = useState<Pick | null>(null); // 🎀 노트 꾸미기 (D294)
  const openInfo = useCallback((pick: Pick) => {
    setMenu(null);
    void drawerFor(pick).then((drawerId) => setInfo({ pick, drawerId }));
  }, []);
  const { start: startSelecting } = useSelecting();
  const [source, setSource] = useState<Pick | null>(null); // 🔗 D405
  const [memo, setMemo] = useState("");
  const [confirming, setConfirming] = useState<Pick | null>(null);
  const [error, setError] = useState("");
  const [drawers, setDrawers] = useState<Drawer[]>([]);
  const menuRef = useRef<HTMLDivElement>(null);
  const backTo = useRef<HTMLElement | null>(null); // 닫으면 원래 자리로 포커스

  const open = useCallback<OpenMenu>((pick, at) => {
    backTo.current = document.activeElement as HTMLElement | null;
    setMenu({ pick, x: at.x, y: at.y });
    listDrawers()
      .then(setDrawers)
      .catch(() => setDrawers([]));
  }, []);

  const [fromDraft, setFromDraft] = useState(false); // 쓰다 만 메모를 불러왔어요 (D213)
  const startMemo = useCallback((pick: Pick) => {
    const draft = draftOf(pick.id);
    setFromDraft(draft !== null && draft !== (pick.memo ?? ""));
    setMemo(draft ?? pick.memo ?? "");
  }, []);

  const editMemo = useCallback((pick: Pick) => {
    backTo.current = document.activeElement as HTMLElement | null;
    setMenu(null);
    setEditing(pick);
    startMemo(pick);
  }, [startMemo]);

  const closeAll = useCallback(() => {
    setMenu(null);
    setEditing(null);
    setConfirming(null);
    setError("");
    setTimeout(() => backTo.current?.focus?.(), 0);
  }, []);
  const closeSource = useCallback(() => {
    setSource(null);
    // [⋮] 메뉴에서 열었으면 그 메뉴는 이미 사라져서, 메뉴를 연 자리로 초점을 돌려줘요
    setTimeout(() => {
      if (document.activeElement === document.body && backTo.current?.isConnected) backTo.current.focus();
    }, 0);
  }, []);

  // 메뉴가 아래로 넘치면 넘친 만큼 위로 (2026-12-29: 노트북에서 맨 아래 [삭제]가 화면 밖에 있었어요). 화면보다 길면 메뉴 안에서 스크롤
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!menu || !el) return;
    const fit = () => {
      el.style.top = `${Math.max(8, Math.min(menu.y, window.innerHeight - el.offsetHeight - 8))}px`;
    };
    fit();
    const size = new ResizeObserver(fit); // 프로젝트 목록이 늦게 와서 길어져도
    size.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      size.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [menu]);

  // 메뉴: 첫 항목에 포커스, 바깥을 누르거나 Esc면 닫기
  useEffect(() => {
    if (!menu) return;
    menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        closeAll();
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
        const i = items.indexOf(document.activeElement as HTMLButtonElement);
        items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length]?.focus();
      }
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [menu, closeAll]);

  // 확인 창·메모 창도 Esc로 닫혀요
  useEffect(() => {
    if (!editing && !confirming) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        closeAll();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [editing, confirming, closeAll]);

  async function saveMemo() {
    if (!editing) return;
    try {
      await updatePickMemo(editing.id, memo);
      keepDraft(editing.id, null);
      closeAll();
    } catch {
      setError(failNote("pick-save", "저장하지 못했어요. 다시 눌러 주세요."));
    }
  }

  async function remove() {
    if (!confirming) return;
    const ids = [confirming.id];
    try {
      await deletePicks(ids);
      closeAll();
      showUndo("삭제했어요", () => restorePicks(ids));
    } catch {
      setError(failNote("pick-del", "삭제하지 못했어요. 다시 눌러 주세요."));
    }
  }

  // 메뉴가 화면 밖으로 나가지 않게
  const menuStyle = menu
    ? {
        left: Math.max(8, Math.min(menu.x - 240, (typeof window !== "undefined" ? window.innerWidth : 400) - 248)),
        top: menu.y, // 실제 키를 재서 아래 useLayoutEffect가 올려요
      }
    : undefined;

  const router = useRouter();
  const itemCls = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-hover focus:bg-muted outline-none";

  return (
    <Ctx.Provider value={open}>
      <EditCtx.Provider value={editMemo}>
      <InfoCtx.Provider value={openInfo}>
      <SourceCtx.Provider value={setSource}>
      {children}
      {source && <SourceLink pick={source} onClose={closeSource} />}
      {decor && <NoteDecorDialog key={decor.id} pick={decor} onClose={() => setDecor(null)} />}
      {info && <PickInfoDialog key={info.pick.id} pick={info.pick} drawerId={info.drawerId} onClose={() => setInfo(null)} />}

      {menu && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="자료 메뉴"
          style={menuStyle}
          aria-describedby={menu.pick.memo ? "pick-menu-memo" : undefined}
          className="fixed z-[70] max-h-[calc(100dvh-16px)] w-60 overflow-y-auto overscroll-contain rounded-menu border border-default bg-surface p-1 shadow-md"
        >
          {/* 📝 메모 전문 (D32): 폰에서 꾹 누르거나 [⋮]로 메모를 읽어요 */}
          {menu.pick.memo && (
            <p
              id="pick-menu-memo"
              className="mb-1 max-h-32 overflow-y-auto border-b border-subtle px-3 pb-2 pt-1.5 text-sm leading-snug break-words whitespace-pre-wrap text-secondary"
            >
              <Icon name="memo" /> {menu.pick.memo}
            </p>
          )}
          {/* 🔍 검토 (D184): 시안 · 최종본은 노트(버전 · 바뀐 점 · 확정)로 바로 가요 */}
          {(stageOf(menu.pick) === "confirm" || stageOf(menu.pick) === "final") && (() => {
            const pick = menu.pick;
            const final = stageOf(pick) === "final";
            const go = (write: boolean) => {
              setMenu(null);
              void drawerFor(pick).then((d) => router.push(`/drawer/${d}?note=${pick.id}${write ? "&write=1" : ""}`, { scroll: false }));
            };
            return (
              <div role="group" aria-label="검토" className="mb-1 border-b border-subtle pb-1">
                <p className="px-3 pb-0.5 pt-1 text-xs font-medium text-tertiary">검토</p>
                <button type="button" role="menuitem" className={itemCls} onClick={() => go(false)}>
                  <Icon name="read" /> 버전 노트로 보기 <span className={WHERE}>{final ? "최종본" : "시안"} 노트</span>
                </button>
                <button type="button" role="menuitem" className={itemCls} onClick={() => go(true)}>
                  <Icon name="write" /> 변경 사항 적기 <span className={WHERE}>노트 목록</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={itemCls}
                  onClick={() => {
                    setMenu(null);
                    setDecor(pick);
                  }}
                >
                  <Icon name="tape" /> 노트 꾸미기 <span className={WHERE}>테이프 · 스티커 · 리본</span>
                </button>
                {final && (
                  <button
                    type="button"
                    role="menuitem"
                    className={itemCls}
                    onClick={() => {
                      setMenu(null);
                      // 이 자료만 켜고 꺼요 — 한 작업에 확정본이 여러 개여도 돼요 (D197)
                      void (async () => {
                        await setApproved([pick.id], !pick.approved);
                        showUndo(pick.approved ? "확정을 취소했어요" : "확정본으로 정했어요", () => setApproved([pick.id], !!pick.approved));
                      })();
                    }}
                  >
                    <Icon name="star" /> {pick.approved ? "확정 취소" : "확정본으로 정하기"} <span className={WHERE}>{pick.approved ? "★ 지금 확정본" : "노란 ★"}</span>
                  </button>
                )}
              </div>
            );
          })()}
          <button
            type="button"
            role="menuitem"
            className={itemCls}
            onClick={() => {
              setEditing(menu.pick);
              startMemo(menu.pick);
              setMenu(null);
            }}
          >
            <Icon name="memo" /> 메모 수정 <span className={WHERE}>카드 아래 글</span>
          </button>
          {/* 🔗 목록에서 바로 원본 링크 달기 (D405): 크게 열지 않아도 돼요 */}
          {menu.pick.kind === "image" && (
            <button
              type="button"
              role="menuitem"
              className={itemCls}
              onClick={() => {
                setSource(menu.pick);
                setMenu(null);
              }}
            >
              <Icon name="link" /> {menu.pick.sourceUrl ? "원본 링크 수정" : "원본 링크 달기"} <span className={WHERE}>어디서 본 사진</span>
            </button>
          )}
          <button type="button" role="menuitem" className={itemCls} onClick={() => openInfo(menu.pick)}>
            <Icon name="infoItalic" /> 자료 정보 <span className={WHERE}>종류·작업·시간</span>
          </button>
          {/* 💬 공유 (2026-12-25 요청 "리픽에 있는 파일을 바로 카톡으로"): 폰 공유 창 · PC 사진 복사 · PC 문서 내려받기 */}
          <button
            type="button"
            role="menuitem"
            className={itemCls}
            onClick={() => {
              const p = menu.pick;
              setMenu(null);
              void sharePick(p).then((r) => {
                const t = shareText(r);
                if (t) showUndo(t, () => {}, "");
              });
            }}
          >
            <Icon name="share" /> 공유 <span className={WHERE}>카톡 · 메신저</span>
          </button>
          {/* ＋ 내 스티커 (D100) */}
          {menu.pick.kind === "image" && (menu.pick.image || menu.pick.thumb) && (
            <button
              type="button"
              role="menuitem"
              className={itemCls}
              onClick={() => {
                const p = menu.pick;
                setMenu(null);
                addMyThing((p.image ?? p.thumb)!, p.memo || "내 스티커")
                  .then((t) =>
                    showUndo("보드 스티커 [내 것]에 넣었어요", () => hideMyThing(t.id, true), "되돌리기", {
                      label: "보러 가기",
                      run: () => {
                        // 보드 편집 + 스티커 상자 [내 것]을 열어 둔 채로 가요 (ToolDock · Board가 읽어요)
                        sessionStorage.setItem(OPEN_MINE, "1");
                        const here = /^\/drawer\/([^/?#]+)/.exec(window.location.pathname)?.[1]; // 지금 보는 프로젝트 (누를 때 읽어요)
                        router.push(`/drawer/${here ?? p.drawerIds[0]}?view=board`);
                      },
                    }),
                  )
                  .catch(() => tellUser("스티커로 만들지 못했어요. 브라우저 저장 공간을 확인해 주세요."));
              }}
            >
              ＋ 스티커로 만들기 <span className={WHERE}>보드 스티커</span>
            </button>
          )}
          {/* 🙈 서류 하나 미리보기 가리기 (D67) */}
          {isDoc(menu.pick) && (
            <button
              type="button"
              role="menuitem"
              className={itemCls}
              onClick={() => {
                void setPickHideLook(menu.pick.id, !menu.pick.hideLook);
                setMenu(null);
              }}
            >
              {menu.pick.hideLook ? <><Icon name="eye" />{" 가리기 풀기"}</> : <><Icon name="eyeOff" />{" 이 문서 가리기"}</>} <span className="text-xs text-tertiary">미리보기</span>
            </button>
          )}
          {/* 📔 표지 (S34): 픽이 들어 있는 드로어마다 */}
          {(() => {
            const mine = drawers.filter((d) => menu.pick.drawerIds.includes(d.id));
            return mine.map((d) => {
              const isCover = d.coverPickId === menu.pick.id;
              const where = mine.length > 1 ? ` (${d.name})` : "";
              return (
                <button
                  key={d.id}
                  type="button"
                  role="menuitem"
                  className={itemCls}
                  onClick={() => {
                    void setDrawerCover(d.id, isCover ? null : menu.pick.id).then(() =>
                      showUndo(isCover ? "자동 표지로 돌렸어요" : `‘${d.name}’ 홈 카드 표지로 정했어요`, () => setDrawerCover(d.id, isCover ? menu.pick.id : d.coverPickId ?? null), "되돌리기", {
                        label: "홈에서 보기",
                        run: () => goHomeCard(router, d.id),
                      }),
                    );
                    setMenu(null);
                  }}
                >
                  <span className="truncate">{isCover ? `↺ 자동 표지로${where}` : <><Icon name="book" />{" 표지로 정하기"}{where}</>}</span>
                  {!where && <span className={WHERE}>홈 카드</span>}
                </button>
              );
            });
          })()}
          <button
            type="button"
            role="menuitem"
            className={itemCls}
            onClick={() => {
              startSelecting(menu.pick.id);
              setMenu(null);
            }}
          >
            <Icon name="select" /> 여러 개 선택 <span className={WHERE}>이동·복사·삭제</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className={`${itemCls}`}
            onClick={() => {
              setConfirming(menu.pick);
              setMenu(null);
            }}
          >
            <Icon name="trash" /> 삭제
          </button>
        </div>
      )}

      {(editing || confirming) && (
        <div
          data-over-viewer // 크게 보기 위에 뜬 창: Esc는 이 창만 닫아요
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeAll();
          }}
        >
          <div
            role={confirming ? "alertdialog" : "dialog"}
            aria-modal="true"
            aria-labelledby="pick-menu-title"
            className="relative w-full max-w-sm rounded-t-sheet bg-white p-5 shadow-xl sm:rounded-2xl"
          >
            <CloseX onClose={closeAll} className="absolute right-3 top-3" />
            {editing ? (
              <>
                <h2 id="pick-menu-title" className="font-semibold">
                  <Icon name="memo" /> 메모 수정
                </h2>
                <input
                  autoFocus
                  value={memo}
                  maxLength={MEMO_MAX}
                  onChange={(e) => {
                    setMemo(e.target.value);
                    // 저장 전에 창이 닫혀도 쓰던 글은 남겨요 (D213)
                    keepDraft(editing.id, e.target.value === (editing.memo ?? "") ? null : e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      void saveMemo();
                    }
                  }}
                  aria-label="한 줄 메모"
                  placeholder={editing.stage === "ref" ? "왜 좋았는지 한 줄 (비우면 메모 없음)" : "작업 중 기억할 내용을 자유롭게 (비우면 메모 없음)"}
                  className="mt-3 w-full rounded-lg border border-control bg-surface px-3 py-2 text-sm outline-none"
                />
                {fromDraft && (
                  <p className="mt-2 flex items-center gap-2 text-xs text-tertiary">
                    저장하지 않은 메모를 불러왔어요
                    <button
                      type="button"
                      onClick={() => {
                        setMemo(editing.memo ?? "");
                        keepDraft(editing.id, null);
                        setFromDraft(false);
                      }}
                      className="rounded px-1.5 py-0.5 font-medium text-secondary underline-offset-2 hover:underline"
                    >
                      원래대로
                    </button>
                  </p>
                )}
              </>
            ) : (
              <>
                <h2 id="pick-menu-title" className="font-semibold">
                  이 자료를 삭제할까요?
                </h2>
                <p className="mt-1 text-sm text-tertiary">모든 프로젝트와 [전체]에서 삭제돼요. 삭제한 뒤 5초 안에는 되돌릴 수 있어요.</p>
              </>
            )}
            <p className="mt-2 min-h-5 text-sm text-error" role="alert">
              {error}
            </p>
            <div className="mt-1 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeAll}
                className={BTN_TEXT}
              >
                취소
              </button>
              {editing ? (
                <button
                  type="button"
                  onClick={() => void saveMemo()}
                  className={BTN_MAIN}
                >
                  저장
                </button>
              ) : (
                <button
                  type="button"
                  autoFocus
                  onClick={() => void remove()}
                  className={BTN_MAIN}
                >
                  삭제
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      </SourceCtx.Provider>
      </InfoCtx.Provider>
      </EditCtx.Provider>
    </Ctx.Provider>
  );
}
