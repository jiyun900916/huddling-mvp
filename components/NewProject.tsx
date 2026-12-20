"use client";

// [＋ 새 프로젝트] → 새 프로젝트 만들기 (D128 · D232): 이름을 적고, 원하면 자료도 같이 넣어요 ("자료 추가 (선택)" · 사용자). 만들면 그 프로젝트로 가요

import { failNote } from "./failNote";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import CloseX from "./CloseX";
import AddWays from "./AddWays";
import Icon, { type IconName } from "./Icon";
import { addFiles } from "./addFiles";
import { createDrawer, listDrawers, savePick } from "@/lib/store";
import LenHint from "./LenHint";

type First = { icon: IconName; name: string } & ({ url: string } | { image: File } | { doc: File });

export default function NewProject() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="h-9 whitespace-nowrap rounded-lg bg-ink px-4 text-sm font-semibold text-white hover:bg-ink-soft max-sm:px-3">
        ＋ 새 프로젝트<span className="sr-only"> 만들기</span>
      </button>
      {open && <NewProjectDialog onClose={() => setOpen(false)} />}
    </>
  );
}

export function NewProjectDialog({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [items, setItems] = useState<First[]>([]);
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const add = (...more: First[]) => setItems((was) => [...was, ...more]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function make() {
    const want = name.trim();
    if (!want || busy) return;
    setBusy(true);
    setFail("");
    try {
      if ((await listDrawers()).some((d) => d.name.toLowerCase() === want.toLowerCase())) {
        setFail("같은 이름의 프로젝트가 있어요. 다른 이름을 적어 주세요.");
        setBusy(false);
        return;
      }
      const { id } = await createDrawer(want);
      for (const it of items) if ("url" in it) await savePick({ kind: "link", url: it.url, drawerId: id });
      const images = items.flatMap((it) => ("image" in it ? [it.image] : []));
      const docs = items.flatMap((it) => ("doc" in it ? [it.doc] : []));
      if (images.length) await addFiles(images, { drawerId: id, stage: "ref" });
      if (docs.length) await addFiles(docs, { drawerId: id, stage: "doc" });
      router.push(`/drawer/${id}`);
      onClose(); // 리모컨에서 열면 화면이 바뀌어도 창이 남아서 직접 닫아요 (D139)
    } catch {
      setFail(failNote("new-project", "만들지 못했어요. 다시 눌러 주세요."));
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label="새 프로젝트 만들기"
        onSubmit={(e) => {
          e.preventDefault();
          void make();
        }}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">새 프로젝트 만들기</h2>
          <CloseX onClose={onClose} className="-mr-2 -mt-1" />
        </div>
        <label className="mt-4 block text-sm font-medium" htmlFor="new-project-name">
          프로젝트 이름
        </label>
        <input
          id="new-project-name"
          autoFocus
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          placeholder="예: 브랜드 리뉴얼"
          className="mt-2 w-full rounded-lg border border-neutral-300 px-3 py-2 text-base outline-none focus:border-neutral-900"
        />
        <LenHint value={name} kind="title" />
        <p className="mb-2 mt-5 text-sm font-medium">
          자료 추가 <span className="font-normal text-neutral-500">(선택)</span>
        </p>
        <AddWays
          onUrl={(url) => add({ icon: "link", name: url, url })}
          onImage={(file) => {
            const image = file instanceof File ? file : new File([file], "캡처.png", { type: file.type });
            add({ icon: "image", name: image.name, image });
          }}
          onDocs={(files) => add(...files.map((doc) => ({ icon: "doc" as const, name: doc.name, doc })))}
        />
        {items.length > 0 && (
          <ul aria-label="넣을 자료" className="mt-3 flex max-h-40 flex-col gap-1 overflow-y-auto text-sm text-neutral-700">
            {items.map((it, i) => (
              <li key={i} className="flex items-center gap-2 rounded-lg bg-neutral-50 py-1 pl-3 pr-1">
                <Icon name={it.icon} />
                <span className="min-w-0 flex-1 truncate">{it.name}</span>
                <button type="button" aria-label={`${it.name} 빼기`} onClick={() => setItems(items.filter((_, k) => k !== i))} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900">
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        <p role="alert" className="mt-2 min-h-5 text-sm text-red-600">
          {fail}
        </p>
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-neutral-600 hover:bg-neutral-100">
            취소
          </button>
          <button type="submit" disabled={!name.trim() || busy} className="rounded-lg bg-ink px-5 py-2 text-sm font-medium text-white hover:bg-ink-soft disabled:opacity-40">
            {busy ? "만드는 중…" : "만들기"}
          </button>
        </div>
      </form>
    </div>
  );
}
