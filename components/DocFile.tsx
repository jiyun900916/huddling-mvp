"use client";

// 📄 서류 (decisions D60 · slices S27)
// 어떤 파일이든: 미리보기(사진 · PDF 첫 쪽 · 글 앞부분 · 그 밖은 형식 카드) · 누르면 열기(새 탭) 또는 원래 이름으로 내려받기

import { useEffect, useState } from "react";
import { PickMenuButton, menuHandlers, usePickMenu } from "./PickMenu";
import { stampOf, stampText } from "./PickInfo";
import { useObjectUrl } from "./PickTile";
import { markOpened } from "@/lib/store";
import type { Pick } from "@/lib/types";

export const extOf = (p: Pick) => {
  const n = p.fileName ?? "";
  return n.includes(".") ? n.split(".").pop()!.toLowerCase() : "";
};

const TEXT_EXT = ["txt", "md", "csv", "json", "log", "tsv"];
const kindOfFile = (p: Pick): "image" | "pdf" | "text" | "media" | "other" => {
  const t = p.fileType ?? "";
  const e = extOf(p);
  if (t.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(e)) return "image";
  if (t === "application/pdf" || e === "pdf") return "pdf";
  if (t.startsWith("text/") || TEXT_EXT.includes(e)) return "text";
  if (t.startsWith("video/") || t.startsWith("audio/")) return "media";
  return "other";
};

/** 형식마다 색 (카드 · 배지) */
function look(e: string): [string, string] {
  if (e === "pdf") return ["#e5484d", "PDF"];
  if (["hwp", "hwpx", "hwt"].includes(e)) return ["#3b9be8", "한글"];
  if (["cell", "nxl"].includes(e)) return ["#1f9d55", "한셀"];
  if (["show", "nxt"].includes(e)) return ["#e8743b", "한쇼"];
  if (["doc", "docx", "rtf", "odt", "pages"].includes(e)) return ["#2f6fdb", "워드"];
  if (["xls", "xlsx", "csv", "ods", "numbers"].includes(e)) return ["#1f9d55", "엑셀"];
  if (["ppt", "pptx", "key", "odp"].includes(e)) return ["#e8743b", "PPT"];
  if (["zip", "rar", "7z", "tar", "gz"].includes(e)) return ["#6b7280", "압축"];
  if (["ai", "psd", "fig", "sketch", "indd", "xd"].includes(e)) return ["#8b5cf6", "디자인"];
  if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(e)) return ["#0ea5a4", "사진"];
  if (["mp4", "mov", "mp3", "wav"].includes(e)) return ["#db2777", "영상·소리"];
  if (TEXT_EXT.includes(e)) return ["#525252", "글"];
  return ["#737373", "파일"];
}

/** 🔗 문서 링크 (Google 문서 · 시트 · 슬라이드 · 드라이브 · MS 오피스 · 노션) → [이름, 색, 짧은 글] (D60) */
export function docLinkKind(url: string): [string, string, string] | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const h = u.hostname.replace(/^www\./, "");
  const path = u.pathname;
  if (h === "docs.google.com") {
    if (path.startsWith("/document")) return ["Google 문서", "#4285f4", "DOCS"];
    if (path.startsWith("/spreadsheets")) return ["Google 시트", "#0f9d58", "SHEETS"];
    if (path.startsWith("/presentation")) return ["Google 슬라이드", "#f4b400", "SLIDES"];
    if (path.startsWith("/forms")) return ["Google 설문", "#7248b9", "FORMS"];
    return ["Google 문서", "#4285f4", "DOCS"];
  }
  if (h === "drive.google.com") return ["Google 드라이브", "#1a73e8", "DRIVE"];
  if (/(^|\.)(onedrive\.live\.com|1drv\.ms|sharepoint\.com|office\.com|officeapps\.live\.com)$/.test(h)) return ["MS 오피스", "#d83b01", "OFFICE"];
  if (/(^|\.)(notion\.so|notion\.site)$/.test(h)) return ["노션", "#111111", "NOTION"];
  return null;
}
/** 📄 서류인가요: 파일 · 문서 링크 */
export const isDoc = (p: Pick) => p.kind === "file" || (p.kind === "link" && !!docLinkKind(p.url));
/** 서류 이름: 파일 이름 · 링크는 메모 → 제목 → 종류 */
export const docName = (p: Pick) => (p.kind === "file" ? p.fileName || "파일" : p.memo || p.title || docLinkKind(p.url)?.[0] || p.siteName);
/** 앱 안에서 보여 줄 주소 (Google은 /preview) */
const embedUrl = (url: string) => (/docs\.google\.com|drive\.google\.com/.test(url) ? url.replace(/\/(edit|view|htmlview)([?#].*)?$/, "/preview") : url);

/** 🔗 문서 링크 카드 */
function DocLinkCard({ pick, small }: { pick: Pick; small?: boolean }) {
  const [name, color, short] = docLinkKind(pick.url) ?? ["링크", "#737373", "LINK"];
  return (
    <span className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-2 text-center" style={{ background: `${color}14` }}>
      <span className={`flex items-center justify-center rounded-lg font-bold text-white shadow-sm ${small ? "h-10 w-12 text-[9px]" : "h-16 w-20 text-xs"}`} style={{ background: color }}>
        {short}
      </span>
      <span className={`line-clamp-2 break-all text-neutral-700 ${small ? "text-[10px]" : "text-xs"}`}>{docName(pick)}</span>
      {!small && <span className="text-[10px] text-neutral-500">{name} · 링크</span>}
    </span>
  );
}

export function fileSize(n = 0) {
  if (n < 1024) return `${n}B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)}KB`;
  return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)}MB`;
}

// 같은 파일이면 같은 Blob (새로 만들면 미리보기 주소가 매번 바뀌어 끝없이 다시 그려져요)
const typedCache = new WeakMap<Blob, Blob>();
const typed = (p: Pick) => {
  const f = p.file!;
  let b = typedCache.get(f);
  if (!b) {
    b = new Blob([f], { type: p.fileType || (kindOfFile(p) === "pdf" ? "application/pdf" : "application/octet-stream") });
    typedCache.set(f, b);
  }
  return b;
};

/** 원래 파일 이름으로 내려받기 */
export function downloadFile(p: Pick) {
  if (!p.file) return;
  const url = URL.createObjectURL(typed(p));
  const a = document.createElement("a");
  a.href = url;
  a.download = p.fileName || "file";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** 누르면: 브라우저가 볼 수 있으면 새 탭, 아니면 내려받기 */
export function openFile(p: Pick) {
  if (!p.file) return;
  void markOpened(p.id);
  if (kindOfFile(p) === "other") return downloadFile(p);
  const url = URL.createObjectURL(typed(p));
  const w = window.open(url, "_blank", "noopener");
  if (!w) downloadFile(p); // 새 탭이 막히면 내려받기
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
}

/** 서류 열기: 파일은 새 탭/내려받기, 문서 링크는 새 탭 */
export function openDoc(p: Pick) {
  if (p.kind === "file") return openFile(p);
  void markOpened(p.id);
  window.open(p.url, "_blank", "noopener,noreferrer");
}

/** 사진 · 링크 · 서류 어디서든 한 번 누르면 열기 */
export function openPick(p: Pick, onView: (p: Pick) => void) {
  if (p.kind === "file") return openFile(p);
  void markOpened(p.id);
  if (p.kind === "image") onView(p);
  else window.open(p.url, "_blank", "noopener,noreferrer");
}

/** 형식 색 카드 (작은 칸 · 미리보기가 안 될 때) */
export function DocBadgeCard({ pick, small }: { pick: Pick; small?: boolean }) {
  const e = extOf(pick);
  const [color, name] = look(e);
  return (
    <span className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-neutral-50 p-2 text-center">
      <span
        className={`relative flex items-end justify-center rounded-md pb-1.5 font-bold text-white shadow-sm ${small ? "h-12 w-10 text-[10px]" : "h-20 w-16 text-xs"}`}
        style={{ background: color }}
      >
        <span aria-hidden className="absolute top-0 right-0 h-3 w-3 rounded-bl-md bg-white/40" />
        {(e || "file").toUpperCase().slice(0, 5)}
      </span>
      <span className={`line-clamp-2 break-all text-neutral-600 ${small ? "text-[10px]" : "text-xs"}`}>{pick.fileName}</span>
      {!small && <span className="text-[10px] text-neutral-400">{name}</span>}
    </span>
  );
}

function TextPeek({ blob }: { blob: Blob }) {
  const [text, setText] = useState("");
  useEffect(() => {
    let alive = true;
    blob
      .slice(0, 1200)
      .text()
      .then((t) => alive && setText(t))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [blob]);
  return <pre className="h-full w-full overflow-hidden bg-white p-3 text-left font-mono text-[10px] leading-snug whitespace-pre-wrap text-neutral-700">{text}</pre>;
}

/** 서류 미리보기 칸 */
export function DocPreview({ pick }: { pick: Pick }) {
  if (pick.kind === "link") return <DocLinkCard pick={pick} />;
  return <FilePreview pick={pick} />;
}

function FilePreview({ pick }: { pick: Pick }) {
  const k = kindOfFile(pick);
  const url = useObjectUrl(k === "image" || k === "pdf" ? (pick.file ? typed(pick) : null) : null);
  const [canPdf] = useState(() => typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
  if (!pick.file) return <DocBadgeCard pick={pick} />;
  if (k === "image" && url) {
    // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob
    return <img src={url} alt="" className="h-full w-full bg-white object-contain" />;
  }
  if (k === "pdf" && url && canPdf) {
    return (
      <span className="relative block h-full w-full overflow-hidden bg-white">
        <iframe
          src={`${url}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
          title={`${pick.fileName} 미리보기`}
          loading="lazy"
          tabIndex={-1}
          className="pointer-events-none absolute inset-0 h-[140%] w-full border-0"
        />
      </span>
    );
  }
  if (k === "text") return <TextPeek blob={pick.file} />;
  return <DocBadgeCard pick={pick} />;
}

function DocCard({ pick, highlight, picking, picked, onPick }: { pick: Pick; highlight?: boolean; picking?: boolean; picked?: boolean; onPick?: () => void }) {
  const openMenu = usePickMenu();
  const link = pick.kind === "link" ? docLinkKind(pick.url) : null;
  const e = extOf(pick);
  const [color, name] = link ? [link[1], link[0]] : look(e);
  const tag = link ? link[2] : (e || "file").toUpperCase();
  const title = docName(pick);
  return (
    <article
      data-pick-id={pick.id}
      className={`group/tile relative flex flex-col overflow-hidden rounded-xl border bg-white ${
        picked ? "border-neutral-900 ring-2 ring-neutral-900" : highlight ? "border-neutral-900 ring-4 ring-amber-300" : "border-neutral-200"
      }`}
      {...menuHandlers(openMenu, pick)}
    >
      <button
        type="button"
        onClick={() => (picking ? onPick?.() : openDoc(pick))}
        aria-label={picking ? `${title} ${picked ? "고르기 풀기" : "고르기"}` : `${title} 열기`}
        aria-pressed={picking ? !!picked : undefined}
        title={pick.kind === "file" && kindOfFile(pick) === "other" ? "누르면 내려받아 컴퓨터 프로그램(한글 · 워드 · 엑셀 등)으로 열어요" : "누르면 새 탭에서 열어요"}
        className="relative block aspect-[4/5] w-full overflow-hidden border-b border-neutral-100 bg-neutral-50"
      >
        <DocPreview pick={pick} />
        <span className="absolute top-1.5 left-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm" style={{ background: color }}>
          {tag}
        </span>
        {picking && (
          <span
            aria-hidden
            className={`absolute right-1.5 bottom-1.5 flex h-6 w-6 items-center justify-center rounded-md border-2 text-sm font-bold shadow ${picked ? "border-neutral-900 bg-neutral-900 text-white" : "border-white bg-white/80 text-transparent"}`}
          >
            ✓
          </span>
        )}
      </button>
      <div className="flex min-w-0 flex-col gap-1 p-2.5">
        <p className="line-clamp-2 text-sm leading-snug font-medium break-all" title={title}>
          {title}
        </p>
        <p className="text-[11px] text-neutral-500">
          {name} · {link ? "🔗 링크" : fileSize(pick.fileSize)}
        </p>
        <time dateTime={stampOf(pick)} className="text-[11px] whitespace-nowrap text-neutral-500 tabular-nums">
          🕒 {stampText(stampOf(pick))}
        </time>
        {pick.memo && !link && <p className="line-clamp-2 text-xs text-neutral-700">📝 {pick.memo}</p>}
        {!link && (
          <button
            type="button"
            onClick={() => downloadFile(pick)}
            className="mt-0.5 w-fit rounded-full border border-neutral-300 px-2 py-0.5 text-xs text-neutral-600 hover:border-neutral-600"
          >
            ⬇ 내려받기
          </button>
        )}
      </div>
      <PickMenuButton pick={pick} className="absolute top-1.5 right-1.5 h-7 w-7 text-sm sm:opacity-0 sm:group-hover/tile:opacity-100 sm:focus-visible:opacity-100" />
    </article>
  );
}

/** 📑 여러 서류 함께 열기: 왼쪽(폰은 위) 목록 · 오른쪽 크게 보기 (D60) */
function DocViewer({ picks, onClose }: { picks: Pick[]; onClose: () => void }) {
  const [i, setI] = useState(0);
  const cur = picks[Math.min(i, picks.length - 1)];
  const isLink = cur.kind === "link";
  const k = isLink ? "other" : kindOfFile(cur);
  const url = useObjectUrl(!isLink && cur.file && k !== "other" ? typed(cur) : null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((n) => Math.min(picks.length - 1, n + 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose, picks.length]);
  return (
    <div data-over-viewer className="fixed inset-0 z-[70] flex flex-col bg-neutral-900/80 p-2 sm:p-4" role="dialog" aria-modal aria-label="서류 함께 보기">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white sm:flex-row">
        <ol className="flex shrink-0 gap-1 overflow-x-auto border-b border-neutral-200 p-2 sm:w-60 sm:flex-col sm:overflow-y-auto sm:border-r sm:border-b-0" aria-label="고른 서류">
          {picks.map((p, n) => (
            <li key={p.id} className="shrink-0">
              <button
                type="button"
                aria-current={n === i ? "true" : undefined}
                onClick={() => setI(n)}
                className={`flex w-40 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs sm:w-full ${n === i ? "bg-neutral-900 text-white" : "hover:bg-neutral-100"}`}
              >
                <span className="shrink-0 rounded px-1 text-[9px] font-bold text-white" style={{ background: p.kind === "link" ? (docLinkKind(p.url)?.[1] ?? "#737373") : look(extOf(p))[0] }}>
                  {p.kind === "link" ? (docLinkKind(p.url)?.[2] ?? "LINK").slice(0, 6) : (extOf(p) || "file").toUpperCase().slice(0, 4)}
                </span>
                <span className="line-clamp-2 break-all">{docName(p)}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2 border-b border-neutral-200 px-3 py-2">
            <p className="min-w-0 flex-1 truncate text-sm font-medium" title={docName(cur)}>
              {docName(cur)} <span className="font-normal text-neutral-400">· {isLink ? docLinkKind(cur.url)?.[0] : fileSize(cur.fileSize)}</span>
            </p>
            <span className="text-xs text-neutral-400 tabular-nums">
              {i + 1} / {picks.length}
            </span>
            <button type="button" onClick={() => openDoc(cur)} className="rounded-full border border-neutral-300 px-2.5 py-1 text-xs hover:border-neutral-700">
              ↗ 새 탭
            </button>
            {!isLink && (
              <button type="button" onClick={() => downloadFile(cur)} className="rounded-full border border-neutral-300 px-2.5 py-1 text-xs hover:border-neutral-700">
                ⬇ 내려받기
              </button>
            )}
            <button type="button" onClick={onClose} aria-label="닫기" className="rounded-full px-2.5 py-1 text-sm hover:bg-neutral-100">
              ✕
            </button>
          </div>
          <div className="relative min-h-0 flex-1 bg-neutral-100">
            {isLink ? (
              <>
                <iframe key={cur.id} src={embedUrl(cur.url)} title={docName(cur)} className="absolute inset-0 h-full w-full border-0 bg-white" referrerPolicy="no-referrer" />
                <p className="pointer-events-none absolute right-2 bottom-2 rounded-full bg-white/90 px-3 py-1 text-xs text-neutral-500 shadow">안 보이면 ↗ 새 탭 (공유 설정 · 로그인 때문일 수 있어요)</p>
              </>
            ) : k === "image" && url ? (
              // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob
              <img src={url} alt={cur.fileName} className="absolute inset-0 h-full w-full object-contain p-3" />
            ) : (k === "pdf" || k === "text" || k === "media") && url ? (
              <iframe key={cur.id} src={url} title={cur.fileName} style={{ colorScheme: "light" }} className="absolute inset-0 h-full w-full border-0 bg-white" />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <div className="h-48 w-40">
                  <DocBadgeCard pick={cur} />
                </div>
                <p className="text-sm text-neutral-600">이 형식은 브라우저 안에서 못 열어요. 내려받으면 컴퓨터 프로그램(한글 · 워드 · 엑셀 등)으로 열려요.</p>
                <button type="button" onClick={() => downloadFile(cur)} className="rounded-full bg-neutral-900 px-4 py-2 text-sm text-white">
                  ⬇ {cur.fileName} 내려받기
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 📄 서류 모아 보기 (최근 것부터) · ☑ 여러 개 골라 함께 열기 · 모두 내려받기 */
export function DocCards({ picks, highlight, max }: { picks: Pick[]; highlight?: string | null; max?: number }) {
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [viewing, setViewing] = useState<Pick[] | null>(null);
  if (!picks.length) {
    return (
      <p className="rounded-2xl border border-dashed border-neutral-300 py-10 text-center text-sm text-neutral-500">
        아직 📄 서류가 없어요.
        <br />위 [＋ 서류 올리기]로 한글 · 한셀 · 엑셀 · 워드 · PPT · PDF 같은 파일을 올리거나 (50MB까지),
        <br />[🔗 문서 링크]에 Google 문서 · 시트 · 슬라이드 주소를 붙여 넣어요.
      </p>
    );
  }
  const sorted = [...picks].sort((a, b) => stampOf(b).localeCompare(stampOf(a))).slice(0, max ?? picks.length);
  const sel = sorted.filter((p) => chosen.includes(p.id));
  const stop = () => {
    setPicking(false);
    setChosen([]);
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
        {picking ? (
          <>
            <span className="mr-auto text-neutral-600">{sel.length ? `${sel.length}개 골랐어요` : "열어 볼 서류를 눌러 골라요"}</span>
            <button type="button" onClick={() => setChosen(sel.length === sorted.length ? [] : sorted.map((p) => p.id))} className="rounded-full px-3 py-1 text-neutral-600 hover:bg-neutral-100">
              {sel.length === sorted.length ? "모두 풀기" : "모두 고르기"}
            </button>
            <button
              type="button"
              disabled={!sel.length}
              onClick={() => sel.filter((p) => p.kind === "file").forEach((p, n) => setTimeout(() => downloadFile(p), n * 300))}
              className="rounded-full border border-neutral-300 px-3 py-1 hover:border-neutral-700 disabled:opacity-40"
            >
              ⬇ 내려받기
            </button>
            <button type="button" disabled={!sel.length} onClick={() => setViewing(sel)} className="rounded-full bg-neutral-900 px-3 py-1 font-medium text-white disabled:opacity-40">
              📑 함께 열기
            </button>
            <button type="button" onClick={stop} className="rounded-full px-3 py-1 text-neutral-500 hover:bg-neutral-100">
              취소
            </button>
          </>
        ) : (
          sorted.length > 1 && (
            <button type="button" onClick={() => setPicking(true)} className="rounded-full px-3 py-1 text-neutral-600 hover:bg-neutral-100">
              ☑ 여러 개 골라 열기
            </button>
          )
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {sorted.map((p) => (
          <DocCard
            key={p.id}
            pick={p}
            highlight={p.id === highlight}
            picking={picking}
            picked={chosen.includes(p.id)}
            onPick={() => setChosen((c) => (c.includes(p.id) ? c.filter((x) => x !== p.id) : [...c, p.id]))}
          />
        ))}
      </div>
      {viewing && <DocViewer picks={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
