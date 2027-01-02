"use client";
import { BTN_MAIN, BTN_TEXT, chip } from "./ui";

// 픽하기 창 (slices S1 · S7, decisions D24 · D25)
// 주소 또는 캡처 미리보기 · 드로어 칩(마지막 ✓, 최근 순 8개 + [더보기], [＋] 걸러 보기·새 드로어) · 📝 한 줄 메모(선택) · [저장] [닫기]
// 이미 있는 픽이면 (S8 · D3 · D4 · D5): "이미 리픽에 있어요 (N곳)" + 📍 위치 [바로 가기 →] + [그래도 새로 담기] [닫기]

import { failNote } from "./failNote";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import CloseX from "./CloseX";
import { useDialog } from "./useDialog";
import DocMark from "./DocMark";
import Icon from "./Icon";
import ImageViewer from "./ImageViewer";
import { askIfDone } from "./DoneAsk";
import { addFiles } from "./addFiles";
import { pickLabel } from "./PickTile";
import { useObjectUrl } from "./useObjectUrl";
import { backFor, useClearTone } from "./useClearTone";
import { LOOK_LEN, lookAlike, lookHashOf, prepareImage, type PreparedImage } from "@/lib/image";
import { createDrawer, findDuplicates, getLastDrawerId, listDrawers, listPicks, liveBlob, savePick, setPickLookHash, FilesBlockedError, StorageFullError } from "@/lib/store";
import { hasChosung, isChosungOnly } from "@/lib/search";
import type { Drawer, Pick } from "@/lib/types";
import { siteNameOf } from "@/lib/url";
import { MEMO_MAX, isDone } from "@/lib/types";
import LenHint from "./LenHint";

const CHIPS_SHOWN = 8; // 최근에 쓴 순서로 8개만 (D31-2)

const usedAt = (d: Drawer) => d.lastUsedAt ?? d.createdAt;

/** "공모" → "OO 공모전", "ㄱㅁ" → "OO 공모전" */
function nameMatches(name: string, q: string) {
  const n = name.toLowerCase();
  const t = q.toLowerCase();
  return n.includes(t) || (isChosungOnly(t) && hasChosung(n, t));
}

/** 큰 창으로 들어온 것: 링크 · 사진(캡처) · 문서 파일들 */
export type Incoming = { kind: "link"; url: string; memo?: string /* 공유문에서 링크 말고 남은 글 (D240) */ } | { kind: "image"; file: Blob; from?: string /* 🔗 웹에서 끌어온 사진의 주소 (D405) */ } | { kind: "docs"; files: File[] };

export default function PickDialog({
  incoming,
  into,
  onClose,
  onSaved,
}: {
  incoming: Incoming;
  into?: string; // 먼저 골라 둘 프로젝트 (프로젝트 화면에서 열 때)
  onClose: () => void;
  onSaved: (pick: Pick, drawer: Drawer) => void;
}) {
  const box = useDialog<HTMLDivElement>();
  const [drawers, setDrawers] = useState<Drawer[] | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [memo, setMemo] = useState(incoming.kind === "link" ? (incoming.memo ?? "").slice(0, 200) : "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const saveRef = useRef<HTMLButtonElement>(null);
  const [prepared, setPrepared] = useState<PreparedImage | null>(null);
  const previewBack = backFor(useClearTone(prepared?.image));
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [viewing, setViewing] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const router = useRouter();
  // 이미 있는 픽 (S8). null = 아직 찾는 중, [] = 없음
  const [dupes, setDupes] = useState<Pick[] | null>(null);
  const [saveAnyway, setSaveAnyway] = useState(false);
  const goRef = useRef<HTMLButtonElement>(null);
  const dupTarget = useMemo(
    () =>
      incoming.kind === "link"
        ? ({ kind: "link", url: incoming.url } as const)
        : prepared
          ? ({ kind: "image", imageHash: prepared.imageHash } as const)
          : null,
    [incoming, prepared],
  );
  const showDupes = !saveAnyway && !!dupes && dupes.length > 0;
  // 🪞 비슷한 캡처 (D71) — 막지 않고 한 줄로 알려 줘요
  const [similar, setSimilar] = useState<Pick[]>([]);
  useEffect(() => {
    if (!prepared?.lookHash) return;
    let alive = true;
    void (async () => {
      const near: [Pick, number][] = [];
      for (const p of await listPicks()) {
        if (p.kind !== "image" || !p.thumb || p.imageHash === prepared.imageHash) continue;
        let h = p.lookHash;
        if (h?.length !== LOOK_LEN) {
          try {
            h = await lookHashOf(await liveBlob(p.thumb));
            void setPickLookHash(p.id, h); // 예전 캡처는 처음 비교할 때 한 번만 만들어 둬요
          } catch {
            continue;
          }
        }
        const like = lookAlike(h, prepared.lookHash);
        if (like !== null) near.push([p, like]);
      }
      if (alive) setSimilar(near.sort((a, b) => b[1] - a[1]).map(([p]) => p));
    })();
    return () => {
      alive = false;
    };
  }, [prepared]);

  // 알림이 화면에 나오면 첫 [바로 가기 →]에 손을 올려 둬요 (Enter = 바로 가기)
  useEffect(() => {
    if (showDupes) goRef.current?.focus();
  }, [showDupes, drawers]);

  // 창이 뜨자마자 이미 있는지 찾아봐요 (캡처는 지문이 만들어진 뒤)
  useEffect(() => {
    if (!dupTarget) return;
    let alive = true;
    findDuplicates(dupTarget)
      .then((found) => {
        if (!alive) return;
        setDupes(found);
      })
      .catch(() => alive && setDupes([]));
    return () => {
      alive = false;
    };
  }, [dupTarget]);

  // 캡처는 창이 뜨자마자 줄이고(3000px)·썸네일(400px)·지문을 만들어 둬요 (D11 · D4)
  useEffect(() => {
    if (incoming.kind !== "image") return;
    let alive = true;
    let url: string | null = null;
    prepareImage(incoming.file)
      .then((p) => {
        if (!alive) return;
        url = URL.createObjectURL(p.image);
        setPrepared(p);
        setPreviewSrc(url);
      })
      .catch(() => alive && setError("이 이미지는 열 수 없어요. 다른 캡처로 해 주세요."));
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [incoming]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [list, lastId] = await Promise.all([listDrawers(), getLastDrawerId()]);
      if (!alive) return;
      // 최근에 쓴 드로어부터 (창이 열려 있는 동안은 순서를 바꾸지 않아요)
      setDrawers([...list].sort((a, b) => usedAt(b).localeCompare(usedAt(a))));
      const last = list.find((d) => d.id === into) ?? list.find((d) => d.id === lastId && !isDone(d)) ?? list.find((d) => !isDone(d)) ?? list[0]; // 완료한 것은 저절로 고르지 않아요 (D132)
      setSelectedId(last?.id ?? null);
      // 고를 드로어가 있으면 바로 [저장]을 누를 수 있게 (Enter = 저장)
      if (last) setTimeout(() => goRef.current?.focus() ?? saveRef.current?.focus(), 0);
    })().catch(() => setError("저장소를 열지 못했어요. 새로고침해 주세요."));
    return () => {
      alive = false;
    };
  }, [into]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(); // 크게 보기가 열려 있으면 그쪽이 먼저 받아서 막아요
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const noDrawers = drawers !== null && drawers.length === 0;
  const showNameInput = noDrawers || adding;
  const filterText = adding ? newName.trim() : "";
  const exact = drawers?.find((d) => d.name.toLowerCase() === filterText.toLowerCase());

  // 보이는 칩: ＋칸에 글자가 있으면 맞는 드로어만, 아니면 최근 8개 (고른 드로어는 늘 보이게)
  const visible = useMemo(() => {
    if (!drawers) return [];
    if (filterText) return drawers.filter((d) => nameMatches(d.name, filterText));
    if (showAll || drawers.length <= CHIPS_SHOWN) return drawers;
    const top = drawers.slice(0, CHIPS_SHOWN);
    const sel = drawers.find((d) => d.id === selectedId);
    return sel && !top.includes(sel) ? [...top.slice(0, CHIPS_SHOWN - 1), sel] : top;
  }, [drawers, filterText, showAll, selectedId]);
  const hiddenCount = drawers && !filterText ? drawers.length - visible.length : 0;

  // 📍 위치: 픽이 들어 있는 드로어마다 한 줄
  function places(list: Pick[]) {
    return list.flatMap((pick) => {
      const ds = pick.drawerIds.map((id) => drawers?.find((d) => d.id === id)).filter((d): d is Drawer => !!d);
      return ds.length ? ds.map((drawer) => ({ pick, drawer })) : [{ pick, drawer: null as Drawer | null }];
    });
  }

  function pickExisting(d: Drawer) {
    setSelectedId(d.id);
    setAdding(false);
    setNewName("");
    setError("");
    setTimeout(() => saveRef.current?.focus(), 0);
  }

  async function addDrawer(): Promise<Drawer | null> {
    if (!newName.trim()) {
      setError("프로젝트 이름을 적어 주세요.");
      return null;
    }
    const d = await createDrawer(newName);
    setDrawers((prev) => (prev && !prev.some((x) => x.id === d.id) ? [d, ...prev] : prev));
    setSelectedId(d.id);
    setAdding(false);
    setNewName("");
    setError("");
    return d;
  }

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      let drawerId = selectedId;
      let drawer = drawers?.find((d) => d.id === drawerId) ?? null;
      // 이름 칸에 적어 둔 채 [저장]을 누르면 드로어를 만들고 바로 저장해요
      if (showNameInput && newName.trim()) {
        drawer = await addDrawer();
        drawerId = drawer?.id ?? null;
      }
      if (!drawerId || !drawer) {
        setError(noDrawers ? "첫 프로젝트 이름을 지어 주세요." : "프로젝트를 선택해 주세요.");
        return;
      }
      if (!saveAnyway && dupTarget) {
        const found = dupes ?? (await findDuplicates(dupTarget));
        if (found.length > 0) {
          setDupes(found);
          return;
        }
      }
      if ((incoming.kind !== "image" || prepared) && (await askIfDone(drawerId)) === "no") return;
      let pick: Pick;
      if (incoming.kind === "link") {
        pick = await savePick({ kind: "link", url: incoming.url, memo, drawerId });
      } else if (incoming.kind === "docs") {
        const added: Pick[] = [];
        await addFiles(incoming.files, { drawerId, stage: "doc", memo, onPick: (p) => added.push(p) }); // 못 담은 까닭은 addFiles가 알려 줘요
        if (!added.length) return;
        pick = added[0];
      } else {
        if (!prepared) {
          setError("이미지를 준비하는 중이에요. 잠시 뒤 다시 눌러 주세요.");
          return;
        }
        pick = await savePick({ kind: "image", ...prepared, memo, drawerId, sourceUrl: incoming.from });
      }
      onSaved(pick, drawer);
    } catch (e) {
      setError(
        e instanceof FilesBlockedError
          ? e.message
          : e instanceof StorageFullError
          ? "저장 공간이 부족해요. 맨 위 [백업 내려받기]로 파일을 받아 두고, 안 쓰는 자료를 지워 주세요."
          : failNote("pick-add", "저장하지 못했어요. 다시 눌러 주세요."),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={box} role="dialog"
        aria-modal="true"
        aria-labelledby="pick-title"
        className="w-full max-w-md rounded-t-sheet bg-white p-5 shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="pick-title" className="text-title">
            담기
          </h2>
          <CloseX onClose={onClose} className="-mr-2 -mt-1" />
        </div>
        {incoming.kind === "link" ? (
          <p className="mt-1 break-all text-sm text-tertiary">{incoming.url}</p>
        ) : incoming.kind === "docs" ? (
          <ul className="mt-3 flex max-h-40 flex-col gap-1.5 overflow-y-auto rounded-xl border border-default bg-white p-3 text-sm text-secondary">
            {incoming.files.map((f, i) => (
              <li key={i} className="flex items-center gap-2">
                <DocMark name={f.name} /> <span className="min-w-0 truncate">{f.name}</span>
              </li>
            ))}
          </ul>
        ) : previewSrc && prepared ? (
          <button
            type="button"
            onClick={() => setViewing(true)}
            aria-label="캡처 크게 보기"
            className="group relative mt-3 block max-h-56 w-full overflow-hidden rounded-xl border border-default bg-page"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- 브라우저 안 Blob 미리보기 */}
            <img src={previewSrc} alt="붙여 넣은 캡처" style={{ background: previewBack }} className="mx-auto block w-full object-contain object-top" />
            <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white">
              <Icon name="search" /> 크게 보기
            </span>
          </button>
        ) : (
          <div className="mt-3 flex h-32 items-center justify-center rounded-xl bg-muted text-sm text-tertiary">
            {error ? "이미지를 열지 못했어요" : "캡처 준비 중…"}
          </div>
        )}

        {showDupes && dupes ? (
          <div className="mt-5">
            <p className="font-medium">
              이미 리픽에 있어요 <span className="text-tertiary">({places(dupes).length}곳)</span>
            </p>
            <ul className="mt-3 flex flex-col gap-2">
              {places(dupes).map(({ pick, drawer }, i) => (
                <li
                  key={`${pick.id}-${drawer?.id ?? "none"}`}
                  className="flex items-center gap-2 rounded-xl border border-default px-3 py-2"
                >
                  <span className="min-w-0 flex-1 truncate text-sm text-secondary">
                    <Icon name="pin" /> 리픽 ›{" "}
                    {drawer && (
                      <>
                        <span
                          className="mr-1 inline-block h-2 w-2 rounded-full align-middle"
                          style={{ background: drawer.color }}
                          aria-hidden
                        />
                        <b className="font-medium text-primary">{drawer.name}</b> ›{" "}
                      </>
                    )}
                    {pickLabel(pick)}
                  </span>
                  {drawer && (
                    <button
                      ref={i === 0 ? goRef : undefined}
                      type="button"
                      onClick={() => {
                        router.push(`/drawer/${drawer.id}?pick=${pick.id}`);
                        onClose();
                      }}
                      className="tap shrink-0 rounded-lg bg-action px-3 h-8 pointer-coarse:h-9 text-sm font-medium text-on-action hover:bg-action-hover"
                    >
                      바로 가기 <Icon name="next" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className={BTN_TEXT}
              >
                닫기
              </button>
              <button
                type="button"
                onClick={() => {
                  setSaveAnyway(true);
                  setTimeout(() => saveRef.current?.focus(), 0);
                }}
                className="tap rounded-lg border border-default px-4 h-10 text-sm"
              >
                그래도 새로 담기
              </button>
            </div>
          </div>
        ) : (
          <>
        {similar.length > 0 && (
          <div className="mt-4 rounded-xl border border-default bg-white px-3 py-2.5" role="status">
            <p className="text-sm text-secondary">
              <Icon name="copy" /> 비슷한 자료가 있어요 <span className="text-tertiary">{similar.length}개</span>
            </p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {places(similar.slice(0, 3)).slice(0, 3).map(({ pick, drawer }) => (
                <li key={`${pick.id}-${drawer?.id ?? "none"}`} className="flex items-center gap-2">
                  <SimilarThumb pick={pick} />
                  <span className="min-w-0 flex-1 truncate text-xs text-secondary">
                    {drawer ? <b className="font-medium text-primary">{drawer.name}</b> : "프로젝트 없음"} · {pickLabel(pick)}
                  </span>
                  {drawer && (
                    <button
                      type="button"
                      onClick={() => {
                        router.push(`/drawer/${drawer.id}?pick=${pick.id}`);
                        onClose();
                      }}
                      className="shrink-0 rounded-full border border-default px-2.5 py-0.5 text-xs"
                    >
                      보기 <Icon name="next" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-5 text-sm font-medium">어느 프로젝트에 담을까요?</p>

        {drawers === null ? (
          <p className="mt-2 text-sm text-tertiary">불러오는 중…</p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            {visible.map((d) => {
              const on = d.id === selectedId;
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => (filterText ? pickExisting(d) : (setSelectedId(d.id), setError("")))}
                  className={`${chip(on)} max-w-full`}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: d.color }} aria-hidden />
                  <span className="truncate">
                    {on && "✓ "}
                    {d.name}
                  </span>
                  {isDone(d) && <span className={`shrink-0 text-xs ${on ? "text-white/80" : "text-secondary"}`}>완료</span>}
                </button>
              );
            })}
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="rounded-lg px-3 py-1.5 text-sm text-secondary underline-offset-2 hover:underline"
              >
                더보기 {hiddenCount}
              </button>
            )}
            {!noDrawers && !adding && (
              <button
                type="button"
                onClick={() => setAdding(true)}
                aria-label="새 프로젝트 만들기"
                className="tap rounded-lg border border-dashed border-control px-3 h-8 pointer-coarse:h-9 text-sm text-secondary hover:bg-hover"
              >
                ＋
              </button>
            )}
            {filterText && visible.length === 0 && (
              <span className="py-1.5 text-sm text-tertiary">같은 이름의 프로젝트가 없어요</span>
            )}
          </div>
        )}

        {showNameInput && (
          <div className="mt-2 flex flex-col gap-2">
            <input
              autoFocus
              value={newName}
              maxLength={40}
              onChange={(e) => {
                setNewName(e.target.value);
                setError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  // 이름이 똑같은 드로어가 있으면 그걸 고르고, 없으면 새로 만들어요
                  if (exact) pickExisting(exact);
                  else void addDrawer();
                }
                if (e.key === "Escape" && adding) {
                  e.stopPropagation();
                  setAdding(false);
                  setNewName("");
                }
              }}
              placeholder={noDrawers ? "첫 프로젝트 이름을 지어 주세요" : "프로젝트 찾기 또는 새 이름"}
              aria-label="새 프로젝트 이름"
              className="min-w-0 flex-1 rounded-lg border border-control bg-surface px-3 py-2 text-sm outline-none"
            />
            <LenHint value={newName} kind="title" />
            {!noDrawers && filterText && !exact && (
              <button
                type="button"
                onClick={() => void addDrawer()}
                className="tap self-start rounded-lg border border-dashed border-control px-3 h-8 pointer-coarse:h-9 text-sm text-primary hover:bg-hover"
              >
                ＋ 새 프로젝트 ‘{filterText}’ 만들기
              </button>
            )}
          </div>
        )}

        <label className="mt-5 block text-sm font-medium" htmlFor="pick-memo">
          <Icon name="memo" /> 한 줄 메모 <span className="font-normal text-tertiary">(선택)</span>
        </label>
        <input
          id="pick-memo"
          value={memo}
          maxLength={MEMO_MAX}
          onChange={(e) => setMemo(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void save();
            }
          }}
          placeholder="왜 좋았는지 한 줄 (안 적어도 돼요)"
          className="mt-2 w-full rounded-lg border border-control bg-surface px-3 py-2 text-sm outline-none"
        />

        {incoming.kind === "image" && incoming.from && (
          <p className="mt-2 flex min-w-0 items-center gap-1 text-sm text-secondary">
            <Icon name="link" /> <span className="truncate">원본 링크 {siteNameOf(incoming.from)}도 함께 담아요</span>
          </p>
        )}

        <p className="mt-2 min-h-5 text-sm text-error" role="alert">
          {error}
        </p>

        <div className="mt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className={BTN_TEXT}
          >
            닫기
          </button>
          <button
            ref={saveRef}
            type="button"
            onClick={() => void save()}
            disabled={saving} aria-busy={saving}
            className={BTN_MAIN}
          >
            {saving ? "담는 중…" : "저장"}
          </button>
        </div>
          </>
        )}
      </div>
      {viewing && prepared && (
        <ImageViewer blob={prepared.image} alt="붙여 넣은 캡처" onClose={() => setViewing(false)} />
      )}
    </div>
  );
}

/** 🪞 비슷한 자료 작은 그림 (D71) */
function SimilarThumb({ pick }: { pick: Pick }) {
  const src = useObjectUrl(pick.thumb);
  return (
    <span className="h-9 w-9 shrink-0 overflow-hidden rounded-md border border-default bg-white">
      {/* eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob */}
      {src && <img src={src} alt="" className="h-full w-full object-cover object-top" />}
    </span>
  );
}
