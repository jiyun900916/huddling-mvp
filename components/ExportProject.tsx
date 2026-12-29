"use client";
// 📦 프로젝트 내보내기 (2026-12-27 사용자): 고른 프로젝트의 자료 원본 + 보드를 ZIP 하나로
// - 보드는 이미지(통으로 찍은 사진) · 보드 파일(다시 불러와 이어서 쓰기) 중에 골라요. 둘 다도 돼요
// - 다시 리픽에 통째로 되살리는 것은 [백업]이에요. 여기는 밖에서 열어 볼 파일을 만들어요
// - 화면에 안 열린 보드는 안 보이게 잠깐 펼쳐서 찍어요 (Board의 onSnap)
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { BoardTab } from "@/lib/boards";
import { packZip, saveFile } from "@/lib/save";
import { exportBoard, getDrawerTextRoles, getTextRoles, listBoards, listDrawers, listPicks } from "@/lib/store";
import { fillRoles } from "@/lib/fonts";
import type { BoardItem, Drawer, Pick } from "@/lib/types";
import CloseX from "./CloseX";
import Icon from "./Icon";
import { filesOf } from "./SendOut";
import { askUser } from "./DoneAsk";
import { useDialog } from "./useDialog";
import { askSampleOnce } from "./UsageGuide";
import { showUndo } from "./Undo";
import { BTN_MAIN, BTN_TEXT } from "./ui";

const Board = dynamic(() => import("./Board"), { ssr: false });
type Row = { drawer: Drawer; picks: Pick[]; boards: BoardTab[] };
type Snap = { row: Row; tab: BoardTab; done: (items: BoardItem[], b: Blob | null) => void };
const SNAP_MS = 45_000; // 보드 한 장에 이만큼 넘게 걸리면 건너뛰어요 [가정]
const safe = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").trim().replace(/\.+$/, "") || "이름 없음";
const nothing = () => {};

export default function ExportProject({ onClose }: { onClose: () => void }) {
  const box = useDialog<HTMLDivElement>();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [on, setOn] = useState<string[]>([]);
  const [image, setImage] = useState(true);
  const [file, setFile] = useState(true);
  const [step, setStep] = useState(""); // 만드는 중 안내
  const [fail, setFail] = useState("");
  const [snap, setSnap] = useState<Snap | null>(null);
  const gone = useRef(false);

  useEffect(() => {
    let alive = true;
    Promise.all([listDrawers(), listPicks()])
      .then(async ([drawers, picks]) => {
        const all = await Promise.all(drawers.map(async (drawer) => ({ drawer, picks: picks.filter((p) => p.drawerIds.includes(drawer.id)), boards: await listBoards(drawer.id) }))).then((l) =>
          // 첫 보드는 저장된 것이 없어도 자료가 저절로 놓여요
          l.map((r) => ({ ...r, boards: r.boards.filter((b) => b.items.length || (b.key === r.drawer.id && r.picks.length)) })),
        );
        if (!alive) return;
        setRows(all);
        const here = location.pathname.split("/").pop(); // 프로젝트 화면에서 열었으면 그 프로젝트부터
        setOn(all.filter((r) => r.drawer.id === here).map((r) => r.drawer.id));
      })
      .catch(() => alive && setFail("프로젝트를 읽지 못했어요. 새로고침한 뒤 다시 해 주세요."));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);
  const close = useCallback(() => {
    gone.current = true;
    onClose();
  }, [onClose]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      e.stopPropagation(); // 뒤의 보드 단축키가 안 먹게
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [close]);

  /** 보드에 실제로 놓인 것 + (고르면) 사진. 손대지 않은 보드는 저절로 놓인 자료가 저장돼 있지 않아서, 펼쳐 봐야 다 알 수 있어요 */
  const readBoard = (row: Row, tab: BoardTab) =>
    new Promise<{ items: BoardItem[]; png: Blob | null } | null>((res) => {
      const late = setTimeout(() => res(null), SNAP_MS);
      setSnap({ row, tab, done: (items, png) => { clearTimeout(late); res({ items, png }); } });
    }).finally(() => setSnap(null));

  const chosen = rows?.filter((r) => on.includes(r.drawer.id)) ?? [];
  const boards = chosen.reduce((n, r) => n + r.boards.length, 0);
  const go = async () => {
    if (!(await askSampleOnce(chosen.reduce((n, r) => n + r.picks.filter((p) => p.origin).length, 0)))) return;
    setFail("");
    setStep("자료 모으는 중");
    const missed: string[] = [];
    let lost = 0;
    try {
      const zip = new (await import("jszip")).default();
      const used = new Set<string>();
      const only = (want: string) => {
        let name = want;
        for (let i = 2; used.has(name.toLowerCase()); i++) name = `${want} (${i})`;
        used.add(name.toLowerCase());
        return name;
      };
      let nth = 0;
      for (const row of chosen) {
        const top = only(safe(row.drawer.name));
        const got = await filesOf(row.picks);
        lost += got.lost;
        for (const f of got.files) zip.file(`${top}/자료/${safe(f.name)}`, f);
        if (!image && !file) continue;
        const roles = fillRoles((await getDrawerTextRoles(row.drawer.id)) ?? (await getTextRoles()));
        for (const tab of row.boards) {
          if (gone.current) return;
          setStep(`보드 ${++nth}/${boards}`);
          const path = only(`${top}/보드/${safe(tab.name)}`);
          const seen = await readBoard(row, tab);
          if (!seen) {
            missed.push(tab.name);
            continue;
          }
          if (file) {
            const out = await exportBoard(tab.key, tab.name, seen.items, roles);
            zip.file(`${path}.repick`, out.blob);
            lost += out.failed.length;
          }
          if (image) {
            if (seen.png) zip.file(`${path}.png`, seen.png);
            else missed.push(tab.name);
          }
        }
      }
      if (gone.current) return;
      setStep("ZIP으로 묶는 중");
      const blob = await packZip(zip);
      if (gone.current) return;
      const d = new Date();
      const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      // 빠진 것이 있으면 받기 전에 먼저 물어요 (백업과 같게 · D381)
      const out = [missed.length && `못 담은 보드: ${missed.join(", ")}`, lost && `원본이 없거나 읽지 못한 파일 ${lost}개`].filter(Boolean);
      if (out.length && !(await askUser({ title: "빠진 것이 있어요", more: `${out.join(" · ")}. 새로고침한 뒤 다시 하면 담길 수 있어요.`, no: "그만두기", yes: "빼고 받기" }))) return setStep("");
      await saveFile(blob, `${chosen.length === 1 ? safe(chosen[0].drawer.name) : `리픽 프로젝트 ${chosen.length}개`} ${ymd}.zip`);
      showUndo(out.length ? "빠진 것을 빼고 ZIP으로 내려받았어요" : "프로젝트를 ZIP으로 내려받았어요", nothing, "");
      close();
    } catch {
      setStep("");
      setFail("내보내지 못했어요. 새로고침한 뒤 다시 해 주세요.");
    }
  };

  const check = "h-4 w-4 shrink-0 accent-selected outline-none";
  const busy = !!step;
  return createPortal(
    <>
      {/* 📸 찍을 보드: 안 보이고 안 눌리게 펼쳐요 */}
      {snap && (
        <div aria-hidden inert data-snap className="pointer-events-none fixed left-0 top-0 h-[800px] w-[1200px] opacity-0">
          <Board key={snap.tab.key} drawerId={snap.row.drawer.id} boardKey={snap.tab.key} tabs={[]} name={snap.row.drawer.name} picks={snap.row.picks} people={[]} onView={nothing} onOpen={nothing} onExport={nothing} snapImage={image} onSnap={snap.done} />
        </div>
      )}
      <div className="fixed inset-0 z-[96] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onPointerDown={(e) => e.target === e.currentTarget && !busy && close()}>
        <div ref={box} role="dialog" aria-modal="true" aria-label="프로젝트 내보내기" className="flex max-h-[90dvh] w-full max-w-sm flex-col overflow-y-auto rounded-t-2xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-primary shadow-lg sm:rounded-2xl sm:pb-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">프로젝트 내보내기</h2>
            <CloseX onClose={close} />
          </div>
          <fieldset disabled={busy} className="mt-4">
            <legend className="mb-1 text-sm font-medium text-secondary">프로젝트</legend>
            <ul className="max-h-52 overflow-y-auto rounded-xl border border-default p-1">
              {rows?.map(({ drawer, picks }) => (
                <li key={drawer.id}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-body hover:bg-hover has-focus-visible:ring-2 has-focus-visible:ring-focus">
                    <input type="checkbox" checked={on.includes(drawer.id)} onChange={(e) => setOn(e.target.checked ? [...on, drawer.id] : on.filter((x) => x !== drawer.id))} className={check} />
                    <span className="min-w-0 flex-1 truncate">{drawer.name}</span>
                    <span className="text-xs text-secondary">자료 {picks.length}</span>
                  </label>
                </li>
              ))}
              {rows && !rows.length && <li className="p-3 text-sm text-secondary">아직 프로젝트가 없어요.</li>}
              {!rows && !fail && <li className="p-3 text-sm text-secondary">불러오는 중</li>}
            </ul>
          </fieldset>
          <fieldset disabled={busy} className="mt-4">
            <legend className="mb-1 text-sm font-medium text-secondary">보드{boards ? ` ${boards}개` : ""}</legend>
            <div className="flex flex-col gap-2">
              {(
                [
                  ["이미지", "사진 한 장으로 보기", image, setImage],
                  ["보드 파일", "리픽에서 다시 불러와 이어 쓰기", file, setFile],
                ] as const
              ).map(([label, sub, v, set]) => (
                <label key={label} className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-3.5 has-focus-visible:ring-2 has-focus-visible:ring-focus ${v ? "border-transparent bg-selected" : "border-default hover:bg-hover"}`}>
                  <input type="checkbox" checked={v} onChange={(e) => set(e.target.checked)} className={check} />
                  <span className="flex-1">
                    <span className={`block text-body ${v ? "font-semibold text-selected" : ""}`}>{label}</span>
                    <span className="block text-xs text-secondary">{sub}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="mt-3 text-sm text-secondary">자료 원본과 함께 ZIP 하나로 받아요.</p>
          {fail && <p role="alert" className="mt-3 text-sm text-error">{fail}</p>}
          <p role="status" className="sr-only">{step}</p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={close} className={BTN_TEXT}>취소</button>
            <button type="button" disabled={busy || !chosen.length} title={chosen.length ? undefined : "프로젝트를 골라 주세요"} aria-busy={busy} onClick={() => void go()} className={BTN_MAIN}>
              <Icon name="download" /> {step || "내보내기"}
            </button>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
