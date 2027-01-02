"use client";
import { BTN_MAIN, BTN_TEXT, INPUT, PAGE } from "./ui";
import { showUndo } from "./Undo";

// [＋ 새 프로젝트] → 새 프로젝트 만들기 (D128 · D232): 이름을 적고, 원하면 자료도 같이 넣어요 ("자료 추가 (선택)" · 사용자). 만들면 그 프로젝트로 가요
// D241 (사용자): 내 프로젝트가 없을 때(첫 방문 · 예시만 · 모두 삭제)는 창 없이 홈에서 바로 만들어요 — NewProjectInline.
//   자료를 추가하면 버튼 자리가 미리보기로 바뀌어요. 내 프로젝트가 하나라도 생기면 이 칸은 사라지고 [＋ 새 프로젝트] 창을 써요

import { failNote } from "./failNote";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import CloseX from "./CloseX";
import { useDialog } from "./useDialog";
import AddWays from "./AddWays";
import DocMark from "./DocMark";
import Icon, { type IconName } from "./Icon";
import { addFiles } from "./addFiles";
import { createDrawer, listDrawers, savePick } from "@/lib/store";
import LenHint from "./LenHint";
import { useTakeIn } from "./useTakeIn";
import { isImageFile } from "@/lib/image";
import { useObjectUrl } from "./useObjectUrl";

type First = { icon: IconName; name: string } & ({ url: string } | { image: File; from?: string /* 🔗 웹에서 끌어온 사진의 주소 (D405) */ } | { doc: File });

export default function NewProject() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${BTN_MAIN} max-sm:px-4`}>
        ＋ 새 프로젝트<span className="sr-only"> 만들기</span>
      </button>
      {open && <NewProjectDialog onClose={() => setOpen(false)} />}
    </>
  );
}

/** 창과 홈 칸이 함께 쓰는 만들기 손잡이 */
function useMaker(onMade?: () => void) {
  const [name, setName] = useState("");
  const [items, setItems] = useState<First[]>([]);
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const add = (...more: First[]) => setItems((was) => [...was, ...more]);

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
      const sources = new Map(items.flatMap((it) => ("image" in it && it.from ? [[it.image, it.from] as const] : [])));
      if (images.length) await addFiles(images, { drawerId: id, stage: "ref", sources });
      if (docs.length) await addFiles(docs, { drawerId: id, stage: "doc" });
      router.push(`/drawer/${id}`);
      showUndo(`‘${want}’ 프로젝트를 만들었어요`, () => {}, ""); // ④ 완료 알림 (D243 · 사용자 검토표)
      onMade?.(); // 리모컨에서 열면 화면이 바뀌어도 창이 남아서 직접 닫아요 (D139)
    } catch {
      setFail(failNote("new-project", "만들지 못했어요. 다시 눌러 주세요."));
      setBusy(false);
    }
  }

  const putUrl = (url: string) => add({ icon: "link", name: url, url });
  /** 끌어다 놓은 것 · Ctrl+V: 이미지와 문서를 알아서 나눠요 */
  const putFiles = (files: File[], from?: string) => add(...files.map((f): First => {
    const image: boolean = isImageFile(f);
    return image ? { icon: "image", name: f.name, image: f, from } : { icon: "doc", name: f.name, doc: f };
  }));
  const ways = (list?: boolean) => (
    <AddWays
      list={list}
      hint={!list}
      onUrl={putUrl}
      onImage={(file) => putFiles([file instanceof File ? file : new File([file], "캡처.png", { type: file.type })])}
      onDocs={(files) => add(...files.map((doc) => ({ icon: "doc" as const, name: doc.name, doc })))}
    />
  );
  const drop = (i: number) => setItems((was) => was.filter((_, k) => k !== i));
  return { name, setName, items, drop, fail, busy, make, ways, putUrl, putFiles };
}

export function NewProjectDialog({ onClose }: { onClose: () => void }) {
  const box = useDialog<HTMLDivElement>();
  const { name, setName, items, drop, fail, busy, make, ways, putUrl, putFiles } = useMaker(onClose);
  const { over, drop: dropIn } = useTakeIn({ onFiles: putFiles, onUrl: putUrl, off: busy });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* 안의 [링크·캡처 붙여넣기]가 자기 form을 가져서 바깥은 form이 아니에요 — 이름 칸 Enter로 만들어요 */}
      <div
        ref={box} role="dialog"
        aria-modal="true"
        aria-label="새 프로젝트 만들기"
        {...dropIn}
        className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-sheet bg-white p-5 shadow-xl sm:rounded-2xl ${over ? "ring-2 ring-focus" : ""}`}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-title">새 프로젝트 만들기</h2>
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
          onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && void make()}
          placeholder="예: 브랜드 리뉴얼"
          aria-invalid={!!fail || undefined}
          aria-describedby="new-project-fail"
          className={`${INPUT} mt-2`}
        />
        <LenHint value={name} kind="title" />
        <p className="mb-2 mt-5 text-sm font-medium">
          자료 추가 <span className="font-normal text-tertiary">(선택)</span>
        </p>
        {ways()}
        {items.length > 0 && (
          <ul aria-label="넣을 자료" className="mt-3 flex max-h-40 flex-col gap-1 overflow-y-auto text-sm text-secondary">
            {items.map((it, i) => (
              <li key={i} className="flex items-center gap-2 rounded-lg border border-default bg-white py-1 pl-3 pr-1">
                {it.icon === "doc" ? <DocMark name={it.name} /> : <Icon name={it.icon} />}
                <span className="min-w-0 flex-1 truncate">{it.name}</span>
                <button type="button" aria-label={`${it.name} 빼기`} onClick={() => drop(i)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-tertiary hover:bg-press hover:text-primary">
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
        <p id="new-project-fail" role="alert" className="mt-2 min-h-5 text-sm text-error">
          {fail}
        </p>
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={BTN_TEXT}>
            취소
          </button>
          <button type="button" onClick={() => void make()} disabled={!name.trim() || busy} title={!name.trim() ? "프로젝트 이름을 적으면 만들 수 있어요" : undefined} aria-busy={busy} className={`${BTN_MAIN} max-sm:flex-1`}>
            {busy ? "만드는 중…" : "만들기"}
          </button>
        </div>
      </div>
    </div>
  );
}

const KIND: Partial<Record<IconName, string>> = { image: "이미지", link: "링크", doc: "문서" };

/** 미리보기 한 칸 — 이미지는 그림, 문서 · 링크는 아이콘과 이름 */
function Preview({ it, onDrop }: { it: First; onDrop: () => void }) {
  const url = useObjectUrl("image" in it ? it.image : null);
  return (
    <li title={it.name} className="relative aspect-square overflow-hidden rounded-lg border border-default bg-white">
      <span className="sr-only">{it.name}</span>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-1.5 px-2 pb-7 pt-3 text-secondary">
          {it.icon === "doc" ? <DocMark name={it.name} className="text-3xl" /> : <Icon name={it.icon} className="text-xl" />}
          <span className="line-clamp-2 break-all text-center text-xs leading-tight">{it.name.replace(/^https?:\/\/(www\.)?/, "")}</span>
        </div>
      )}
      <span className="absolute bottom-1.5 left-1.5 rounded bg-white/95 px-1.5 py-px text-xs font-medium leading-4 text-secondary ring-1 ring-subtle">{KIND[it.icon] ?? "자료"}</span>
      <button type="button" aria-label={`${it.name} 빼기`} onClick={onDrop} className="absolute right-0 top-0 grid h-9 w-9 place-items-center text-secondary">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-white/95 text-xs shadow ring-1 ring-subtle">✕</span>
      </button>
    </li>
  );
}

/** D241 · 내 프로젝트가 없을 때 홈에서 바로 만드는 칸 */
export function NewProjectInline({ title, sub, aside }: { title: ReactNode; sub?: ReactNode; aside?: ReactNode }) {
  const { name, setName, items, drop, fail, busy, make, ways } = useMaker();
  const [more, setMore] = useState(false);
  const [had, setHad] = useState(0);
  // 자료를 새로 넣으면 버튼 칸을 접고 미리보기만 보여요 ([＋ 더 추가]로 다시 펼쳐요)
  if (items.length !== had) {
    setHad(items.length);
    if (items.length > had) setMore(false);
  }
  const count = (k: IconName) => items.filter((it) => it.icon === k).length;
  return (
    <div className={`grid w-full gap-10 pt-2 sm:gap-0 ${aside ? `${PAGE} sm:grid-cols-[minmax(0,1fr)_minmax(20rem,1fr)]` : "max-w-2xl"}`}>
    <section
      aria-label="새 프로젝트 만들기"
      className={`flex min-w-0 flex-col gap-5 text-left ${aside ? "sm:pr-10" : ""}`}
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold text-primary">{title}</h2>
        {sub && <p className="text-caption text-tertiary">{sub}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium" htmlFor="home-project-name">
          프로젝트 이름
        </label>
        <input
          id="home-project-name"
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && void make()}
          placeholder="예: 브랜드 리뉴얼"
          className={INPUT}
        />
        <LenHint value={name} kind="title" />
      </div>
      <div className="@container flex flex-col gap-2">
        <p className="text-sm font-medium">
          자료 추가 <span className="font-normal text-tertiary">(선택)</span>
        </p>
        {items.length > 0 && (
          <p className="text-caption text-tertiary">
            넣은 자료: 이미지 {count("image")} · 링크 {count("link")} · 문서 {count("doc")}
          </p>
        )}
        {items.length > 0 && (
          <ul aria-label="넣을 자료" className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {items.map((it, i) => (
              <Preview key={i} it={it} onDrop={() => drop(i)} />
            ))}
            {!more && (
              <li className="aspect-square">
                <button
                  type="button"
                  onClick={() => setMore(true)}
                  className="flex h-full w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-default text-caption text-secondary hover:text-primary"
                >
                  <span className="text-lg leading-none">＋</span>더 추가
                </button>
              </li>
            )}
          </ul>
        )}
        {(items.length === 0 || more) && ways(true)}
      </div>
      {fail && (
        <p role="alert" className="text-sm text-error">
          {fail}
        </p>
      )}
      {/* 만들기는 칸 맨 아래 (옆 둘러보기 칸과 높이가 달라도 빈 곳이 버튼 아래에 남지 않게) */}
      <div className="flex justify-end">
        <button type="button" onClick={() => void make()} disabled={!name.trim() || busy} title={!name.trim() ? "프로젝트 이름을 적으면 만들 수 있어요" : undefined} aria-busy={busy} className={`${BTN_MAIN} max-sm:w-full`}>
          {busy ? "만드는 중…" : "만들기"}
        </button>
      </div>
    </section>
    {aside}
    </div>
  );
}
