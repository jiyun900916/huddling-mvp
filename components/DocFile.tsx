"use client";

// 📄 서류 (decisions D60 · slices S27)
// 어떤 파일이든: 미리보기(사진 · PDF 첫 쪽 · 글 앞부분 · 그 밖은 형식 카드) · 누르면 열기(새 탭) 또는 원래 이름으로 내려받기

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Icon, { type IconName } from "./Icon";
import { PickMenuButton, menuHandlers, usePickMenu } from "./PickMenu";
import { useSelecting } from "./Selecting";
import { NoneBox } from "./NoneYet";
import { stampOf, stampText } from "./PickInfo";
import { useObjectUrl } from "./useObjectUrl";
import { getDocVeils, getDocViews, liveBlob, markOpened, sameHome, setDocVeil, setDocView, setPickThumb, type DocView } from "@/lib/store";
import { ChangeList } from "./StageViews";
import { canLookInside, officeLook, type OfficeLook } from "@/lib/office";
import { closePdf, drawPage, openPdf, pagePicture, pdfFirstLook, type PdfDoc } from "@/lib/pdf";
import type { Pick } from "@/lib/types";
import { askSampleOnce } from "./UsageGuide";
import More from "./More";
import Lead from "./Lead";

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
  if (e === "pdf") return ["#e1292f", "PDF"];
  // 구글 드라이브 PC 앱이 만드는 바로가기 파일 (D60)
  if (e === "gdoc") return ["#1b6cf2", "Google 문서"];
  if (e === "gsheet") return ["#0d864b", "Google 시트"];
  if (e === "gslides") return ["#966e00", "Google 슬라이드"];
  if (e === "gform") return ["#7248b9", "Google 설문"];
  if (["hwp", "hwpx", "hwt"].includes(e)) return ["#1777c5", "한글"];
  if (["cell", "nxl"].includes(e)) return ["#1a8648", "한셀"];
  if (["show", "nxt"].includes(e)) return ["#c55017", "한쇼"];
  if (["doc", "docx", "docm", "dotx", "rtf", "odt"].includes(e)) return ["#2f6fdb", "워드"];
  if (e === "pages") return ["#a06707", "Pages"];
  if (e === "numbers") return ["#12863d", "Numbers"];
  if (e === "key") return ["#2563eb", "Keynote"];
  if (["xls", "xlsx", "xlsm", "csv", "ods"].includes(e)) return ["#1a8648", "엑셀"];
  if (["ppt", "pptx", "pps", "ppsx", "odp"].includes(e)) return ["#c55017", "PPT"];
  if (["zip", "rar", "7z", "tar", "gz"].includes(e)) return ["#6b7280", "압축"];
  if (["ai", "psd", "fig", "sketch", "indd", "xd"].includes(e)) return ["#8452f5", "디자인"];
  if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(e)) return ["#0b8281", "사진"];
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

/** Google 문서 · 드라이브 링크 → Google이 주는 첫 화면 그림 주소 (D66). 공개 문서 · 이 브라우저가 볼 수 있는 문서만 떠요 */
function googleThumb(url: string): string | null {
  try {
    const u = new URL(url);
    if (!/^(docs|drive)\.google\.com$/.test(u.hostname)) return null;
    const id = /\/d\/([\w-]{20,})/.exec(u.pathname)?.[1] ?? u.searchParams.get("id");
    return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w800` : null;
  } catch {
    return null;
  }
}
const linkPics = new Map<string, "ok" | "fail">();
/** 링크 미리보기 그림을 받을 수 있는지 (한 번만 시험해요) */
export function useLinkPicture(pick: Pick): [string | null, "ok" | "fail" | "wait"] {
  const src = pick.kind === "link" ? googleThumb(pick.url) : null;
  const [, redraw] = useState(0);
  useEffect(() => {
    if (!src || linkPics.has(src)) return;
    const img = new Image();
    img.onload = () => {
      // 아주 작은 그림은 '볼 수 없음' 표시라서 실패로 봐요 [가정]
      linkPics.set(src, img.naturalWidth > 60 ? "ok" : "fail");
      redraw((n) => n + 1);
    };
    img.onerror = () => {
      linkPics.set(src, "fail");
      redraw((n) => n + 1);
    };
    img.referrerPolicy = "no-referrer";
    img.src = src;
  }, [src]);
  if (!src) return [null, "fail"];
  return [src, linkPics.get(src) ?? "wait"];
}

/** 🔗 문서 링크 카드 */
function DocLinkCard({ pick, small, plain }: { pick: Pick; small?: boolean; plain?: boolean }) {
  const [name, color, short] = docLinkKind(pick.url) ?? ["링크", "#737373", "LINK"];
  const [pic, state] = useLinkPicture(plain ? { ...pick, url: "" } : pick);
  if (pic && state === "ok") {
    // eslint-disable-next-line @next/next/no-img-element -- Google이 주는 문서 첫 화면 그림
    return <img src={pic} alt="" referrerPolicy="no-referrer" className="h-full w-full bg-white object-contain object-top" />;
  }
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
    typedCache.set(f, sameHome(f, b));
  }
  return b;
};

/** 원래 파일 이름으로 내려받기 */
export function downloadFile(p: Pick) {
  if (p.file) void askSampleOnce(p.origin ? 1 : 0).then(async (ok) => { if (ok) saveAs(await liveBlob(typed(p)), p.fileName || "file"); }); // 🎁 예시 문서는 한 번 알려요 (D174)
}
function saveAs(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const isPdf = (p: Pick) => p.kind === "file" && kindOfFile(p) === "pdf";

/** 📑 리픽 안 보기 창으로 서류 열기 (앱 어디서든 — DocViewerHost가 받아요) (D61) */
export function openDocs(picks: Pick[]) {
  if (!picks.length) return;
  for (const p of picks) void markOpened(p.id);
  window.dispatchEvent(new CustomEvent<Pick[]>("repick:docs", { detail: picks }));
}

/** 누르면: PDF와 브라우저가 못 여는 문서(한글 · 워드 · 엑셀 · PPT)는 리픽 보기 창에서 크게, 그 밖은 새 탭 */
export function openFile(p: Pick) {
  if (!p.file) return;
  if (isPdf(p) || kindOfFile(p) === "other") return openDocs([p]); // 못 여는 형식도 바로 내려받지 않고 미리보기를 크게 보여 줘요
  openFileTab(p);
}

/** 새 탭에서 열기 (브라우저가 못 여는 형식은 내려받기) */
export function openFileTab(p: Pick) {
  if (!p.file) return;
  void markOpened(p.id);
  if (kindOfFile(p) === "other") return downloadFile(p);
  const w = window.open("", "_blank"); // 누른 순간에 열어야 안 막혀요. 파일은 그다음에 넣어요
  if (!w) return downloadFile(p); // 새 탭이 막히면 내려받기
  w.opener = null;
  void liveBlob(typed(p)).then((b) => {
    const url = URL.createObjectURL(b);
    w.location.replace(url);
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
  });
}

/** 서류를 새 탭으로: 파일은 새 탭/내려받기, 문서 링크는 새 탭 */
export function openDocTab(p: Pick) {
  if (p.kind === "file") return openFileTab(p);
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
    // 칸이 작으면(홈 줄 · 폰) 그림을 줄이고 [⋮] 아래로 내려요 — 확장자가 잘리지 않게 (D60)
    <span className="@container flex h-full w-full flex-col items-center justify-center gap-1.5 bg-neutral-50 p-2 text-center @max-[140px]:gap-0.5 @max-[140px]:p-1 @max-[140px]:pt-6">
      <span
        className={`relative flex shrink-0 items-end justify-center rounded-md pb-1.5 font-bold text-white shadow-sm @max-[140px]:h-10 @max-[140px]:pb-1 ${(e || "file").length > 4 ? "@max-[140px]:w-auto @max-[140px]:max-w-full @max-[140px]:min-w-9 @max-[140px]:px-1" : "@max-[140px]:w-9"} ${small ? "h-12 w-10 text-[10px]" : "h-20 w-16 text-xs"}`}
        style={{ background: color }}
      >
        <span aria-hidden className="absolute top-0 right-0 h-3 w-3 rounded-bl-md bg-white/40 @max-[140px]:h-2 @max-[140px]:w-2" />
        <span className={`max-w-full px-0.5 leading-none whitespace-nowrap ${(e || "file").length > 6 ? "text-[8px] @max-[140px]:text-[7px]" : (e || "file").length > 4 ? "text-[9px] @max-[140px]:text-[8px]" : "@max-[140px]:text-[9px]"}`}>{(e || "file").toUpperCase()}</span>
      </span>
      <span className={`line-clamp-2 max-w-full break-all text-neutral-600 @max-[140px]:line-clamp-1 @max-[140px]:text-[9px] ${small ? "text-[10px]" : "text-xs"}`}>{pick.fileName}</span>
      {!small && <span className="text-[10px] text-neutral-500 @max-[140px]:hidden">{name}</span>}
    </span>
  );
}

function TextPeek({ blob }: { blob: Blob }) {
  const [text, setText] = useState("");
  useEffect(() => {
    let alive = true;
    liveBlob(blob)
      .then((b) => b.slice(0, 1200).text())
      .then((t) => alive && setText(t))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [blob]);
  return <pre className="h-full w-full overflow-hidden bg-white p-3 pt-7 text-left font-mono text-[10px] leading-snug whitespace-pre-wrap text-neutral-700">{text}</pre>;
}

/** 서류 미리보기 칸 */
// 🙈 미리보기 가리기 (D67) — 가린 드로어 목록을 화면 어디서나 같이 봐요
let veils: Record<string, true> | null = null;
const veilSubs = new Set<() => void>();
const NO_VEILS: Record<string, true> = {};
const tellVeils = () => veilSubs.forEach((f) => f());
function subscribeVeils(f: () => void) {
  veilSubs.add(f);
  if (!veils) {
    veils = {};
    void getDocVeils().then((m) => {
      veils = m;
      tellVeils();
    });
  }
  return () => {
    veilSubs.delete(f);
  };
}
export const useDocVeils = () => useSyncExternalStore(subscribeVeils, () => veils ?? NO_VEILS, () => NO_VEILS);
export function toggleDocVeil(drawerId: string, on: boolean) {
  const next = { ...(veils ?? {}) };
  if (on) next[drawerId] = true;
  else delete next[drawerId];
  veils = next;
  tellVeils();
  void setDocVeil(drawerId, on);
}
/** "file" = 이 서류 가림(늘 아이콘) · "drawer" = 드로어 가림(올리기 · 꾹 누르기로 보기) */
export function useVeil(pick: Pick): "file" | "drawer" | null {
  const m = useDocVeils();
  if (pick.hideLook) return "file";
  return pick.drawerIds.some((d) => m[d]) ? "drawer" : null;
}

/** 서류 미리보기. open = "drawer"면 드로어 가림만 풀고(마우스 오버 창), "all"이면 다 풀어요([👁 내용 보기]) */
export function DocPreview({ pick, fit, open }: { pick: Pick; fit?: "contain"; open?: "drawer" | "all" }) {
  const veil = useVeil(pick);
  const [peek, setPeek] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const shown = !veil || open === "all" || (veil === "drawer" && (open === "drawer" || peek));
  const body = shown ? (
    pick.kind === "link" ? <DocLinkCard pick={pick} /> : <FilePreview pick={pick} fit={fit} />
  ) : pick.kind === "link" ? (
    <DocLinkCard pick={pick} plain />
  ) : (
    <DocBadgeCard pick={pick} />
  );
  if (veil !== "drawer" || open) return body;
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setPeek(false);
  };
  return (
    // PC: 마우스를 올린 동안 · 폰: 꾹 누르고 있는 동안만 보여요 (D67)
    <span
      data-no-hold
      className="block h-full w-full select-none [-webkit-touch-callout:none]"
      onPointerEnter={(e) => e.pointerType === "mouse" && setPeek(true)}
      onPointerLeave={stop}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse") return;
        held.current = false;
        timer.current = setTimeout(() => {
          held.current = true;
          setPeek(true);
        }, 350);
      }}
      onPointerUp={(e) => e.pointerType !== "mouse" && stop()}
      onPointerCancel={stop}
      onContextMenu={(e) => {
        if (peek || timer.current || held.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onClickCapture={(e) => {
        if (!held.current) return;
        held.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      {body}
    </span>
  );
}

// 예전에 올린 PDF(미리보기 그림 없음)는 처음 보일 때 한 번만 만들어 저장해요 (D61)
const making = new Set<string>();

/** 엑셀 · 워드 · PPT · 한글 속 미리보기 (D66). 그림을 찾으면 미리보기 그림으로 저장해 다음엔 바로 떠요 */
function OfficePeek({ pick, small, big }: { pick: Pick; small?: boolean; big?: boolean }) {
  const [got, setGot] = useState<{ id: string; look: OfficeLook | null } | null>(null);
  useEffect(() => {
    if (!pick.file) return;
    let alive = true;
    void officeLook(pick.id, pick.file, extOf(pick)).then((look) => {
      if (!alive) return;
      setGot({ id: pick.id, look });
      if (look?.image && !making.has(pick.id)) {
        making.add(pick.id);
        void setPickThumb(pick.id, look.image, 1);
      }
    });
    return () => {
      alive = false;
    };
  }, [pick]);
  const look = got?.id === pick.id ? got.look : null;
  if (look?.table) {
    return (
      <span className="block h-full w-full overflow-hidden bg-white p-1.5 pt-7 text-left">
        <table className={`w-full table-fixed border-collapse leading-tight text-neutral-700 ${big ? "text-xs" : "text-[9px]"}`}>
          <tbody>
            {look.table.map((r, i) => (
              <tr key={i} className={i === 0 ? "bg-emerald-50 font-medium" : ""}>
                {r.map((c, j) => (
                  <td key={j} className="truncate border border-neutral-200 px-1 py-0.5">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </span>
    );
  }
  if (look?.text) {
    return <span className={`block h-full w-full overflow-hidden bg-white p-3 pt-7 text-left leading-snug whitespace-pre-wrap text-neutral-700 ${big ? "text-sm" : "text-[10px]"}`}>{look.text}</span>;
  }
  return <DocBadgeCard pick={pick} small={small} />;
}

function FilePreview({ pick, fit }: { pick: Pick; fit?: "contain" }) {
  const k = kindOfFile(pick);
  const url = useObjectUrl(k === "image" && pick.file ? typed(pick) : null);
  const thumb = useObjectUrl(k === "pdf" || k === "other" ? pick.thumb : null);
  useEffect(() => {
    if (k !== "pdf" || pick.thumb || !pick.file || making.has(pick.id)) return;
    making.add(pick.id);
    void pdfFirstLook(pick.file).then((r) => {
      if (r?.thumb) void setPickThumb(pick.id, r.thumb, 1, r.pageCount);
    });
  }, [k, pick.id, pick.thumb, pick.file]);
  if (!pick.file) return <DocBadgeCard pick={pick} />;
  if (k === "image" && url) {
    // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob
    return <img src={url} alt="" className="h-full w-full bg-white object-contain" />;
  }
  if (k === "pdf" && thumb) {
    // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob (PDF 미리보기 장 그림)
    return <img src={thumb} alt="" className={`h-full w-full bg-white ${fit === "contain" ? "object-contain" : "object-cover object-top"}`} />;
  }
  if (k === "text") return <TextPeek blob={pick.file} />;
  if (k === "other" && thumb) {
    // eslint-disable-next-line @next/next/no-img-element -- 파일 안에 들어 있던 미리보기 그림 (D66)
    return <img src={thumb} alt="" className="h-full w-full bg-white object-contain" />;
  }
  if (k === "other" && canLookInside(extOf(pick))) return <OfficePeek pick={pick} big={fit === "contain"} />;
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
        onClick={() => (picking ? onPick?.() : pick.kind === "file" ? openFile(pick) : openDocTab(pick))}
        aria-label={picking ? `${title} ${picked ? "선택 해제" : "선택"}` : undefined}
        aria-pressed={picking ? !!picked : undefined}
        title={
          isPdf(pick)
            ? "누르면 리픽 안에서 쪽을 넘기며 봐요"
            : pick.kind === "file" && kindOfFile(pick) === "other"
              ? "누르면 내려받아 컴퓨터 프로그램(한글 · 워드 · 엑셀 등)으로 열어요"
              : "누르면 새 탭에서 열어요"
        }
        className="relative block aspect-[4/5] w-full overflow-hidden border-b border-neutral-100 bg-neutral-50"
      >
        <span aria-hidden className="contents">
          <DocPreview pick={pick} />
        </span>
        {!picking && <span className="sr-only">{title} 열기</span>}
        <span aria-hidden className="absolute top-1.5 left-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm" style={{ background: color }}>
          {tag}
        </span>
        {picking && (
          <span
            aria-hidden
            className={`absolute right-1.5 bottom-1.5 flex h-6 w-6 items-center justify-center rounded-md border-2 text-sm font-bold shadow ${picked ? "border-ink bg-ink text-white" : "border-white bg-white/80 text-transparent"}`}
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
          {link ? name : e ? `${name} · .${e}` : "확장자 없음"} · {link ? <><Icon name="link" />{" 링크"}</> : `${pick.pageCount ? `${pick.pageCount}쪽 · ` : ""}${fileSize(pick.fileSize)}`}
          {(pick.thumbPage ?? 1) > 1 && <span className="ml-1 text-neutral-500">· <Icon name="image" /> {pick.thumbPage}쪽</span>}
          {pick.hideLook && (
            <span className="ml-1" title="가린 문서 — [⋮]에서 풀어요">
              · <Icon name="eyeOff" />
            </span>
          )}
        </p>
        <time dateTime={stampOf(pick)} className="text-[11px] whitespace-nowrap text-neutral-500 tabular-nums">
          <Icon name="clock" /> {stampText(stampOf(pick))}
        </time>
        {pick.memo && !link && <More className="hang text-xs text-neutral-700"><Lead icon="memo" />{pick.memo}</More>}
        {!link && (
          <button
            type="button"
            onClick={() => downloadFile(pick)}
            className="mt-0.5 w-fit rounded-lg border border-neutral-200 px-2 py-0.5 text-xs text-neutral-600 hover:border-neutral-600"
          >
            <Icon name="down" /> 내려받기
          </button>
        )}
      </div>
      <PickMenuButton pick={pick} className="hover-dots absolute top-1.5 right-1.5 h-7 w-7 text-sm" />
    </article>
  );
}

/** 📄 PDF 쪽 넘기며 보기 + 🖼️ 미리보기 장 고르기 (D61) */
function PdfPages({ pick }: { pick: Pick }) {
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const [thumbPage, setThumbPage] = useState(pick.thumbPage ?? 1);
  const [skipped, setSkipped] = useState<number | null>(null); // "그대로 두기"를 누른 쪽
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let alive = true;
    let opened: PdfDoc | null = null;
    openPdf(pick.file!)
      .then((d) => {
        opened = d;
        if (alive) setDoc(d);
        else closePdf(d);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      if (opened) closePdf(opened);
    };
  }, [pick.file]);

  // 지금 쪽 그리기 (상자 폭에 맞춰 · 선명하게)
  useEffect(() => {
    if (!doc) return;
    let alive = true;
    const paint = () => {
      const box = boxRef.current;
      const out = canvasRef.current;
      if (!box || !out) return;
      const css = Math.min(box.clientWidth - 24, 900);
      void drawPage(doc, page, Math.round(css * Math.min(2, window.devicePixelRatio || 1))).then((c) => {
        if (!alive) return;
        out.width = c.width;
        out.height = c.height;
        out.style.width = `${css}px`;
        out.getContext("2d")?.drawImage(c, 0, 0);
      });
    };
    paint();
    const ro = new ResizeObserver(paint);
    if (boxRef.current) ro.observe(boxRef.current);
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, [doc, page]);

  const total = doc?.numPages ?? pick.pageCount ?? 1;
  const go = useCallback((n: number) => setPage(Math.min(Math.max(1, n), total)), [total]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "PageDown") go(page + 1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(page - 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go, page]);
  useEffect(() => {
    boxRef.current?.scrollTo({ top: 0 });
  }, [page]);

  const choose = async (n: number) => {
    if (!doc || n === thumbPage) return setSkipped(page);
    setSaving(true);
    try {
      const b = await pagePicture(doc, n);
      if (b) {
        await setPickThumb(pick.id, b, n, doc.numPages);
        setThumbPage(n);
        setSaved(n);
        setTimeout(() => setSaved(null), 2500);
      }
    } finally {
      setSaving(false);
    }
  };

  if (failed) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-sm text-neutral-600">
        이 PDF는 리픽 안에서 못 그렸어요 (암호가 걸렸거나 손상된 파일일 수 있어요).
        <button type="button" onClick={() => openFileTab(pick)} className="rounded-lg bg-ink px-4 py-2 text-white">
          ↗ 새 탭에서 열기
        </button>
      </div>
    );
  }
  const ask = doc && page !== thumbPage && skipped !== page;
  return (
    <div className="absolute inset-0 flex flex-col">
      <div ref={boxRef} className="min-h-0 flex-1 overflow-auto p-3">
        {!doc && <p className="py-20 text-center text-sm text-neutral-500">PDF 여는 중…</p>}
        <canvas ref={canvasRef} aria-label={`${pick.fileName} ${page}쪽`} className={`mx-auto block bg-white shadow-md ${doc ? "" : "hidden"}`} />
      </div>
      {ask && (
        <div role="group" aria-label="미리보기 장 선택" className="flex flex-wrap items-center justify-center gap-1.5 border-t border-amber-200 bg-amber-50 px-3 py-2 text-sm">
          <span className="w-full text-center text-amber-900 sm:w-auto"><Icon name="image" /> 미리보기를 어떤 장으로 할까요?</span>
          <button type="button" disabled={saving} onClick={() => void choose(1)} className="rounded-lg border border-amber-300 bg-white px-3 py-1 hover:border-amber-600 disabled:opacity-50">
            {thumbPage === 1 ? "첫 장 그대로" : "첫 장 (1쪽)으로"}
          </button>
          {page !== 1 && (
            <button type="button" disabled={saving} onClick={() => void choose(page)} className="rounded-lg bg-ink px-3 py-1 font-medium text-white disabled:opacity-50">
              보던 장 ({page}쪽)으로
            </button>
          )}
          {thumbPage !== 1 && (
            <button type="button" disabled={saving} onClick={() => setSkipped(page)} className="rounded-lg px-3 py-1 text-neutral-600 hover:bg-amber-100">
              지금대로 ({thumbPage}쪽)
            </button>
          )}
        </div>
      )}
      <div className="flex items-center justify-center gap-2 border-t border-neutral-200 bg-white px-3 py-2 text-sm">
        <button type="button" disabled={page <= 1} onClick={() => go(page - 1)} className="rounded-lg px-3 py-1 hover:bg-neutral-100 disabled:opacity-30">
          ‹ 이전 페이지
        </button>
        <span className="tabular-nums text-neutral-600" aria-live="polite">
          {page} / {total}쪽
        </span>
        <button type="button" disabled={page >= total} onClick={() => go(page + 1)} className="rounded-lg px-3 py-1 hover:bg-neutral-100 disabled:opacity-30">
          다음 페이지 ›
        </button>
        <span className="ml-1 hidden text-xs text-neutral-500 sm:inline"><Icon name="image" /> 미리보기 {thumbPage}쪽</span>
      </div>
      {saved && (
        <p role="status" className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-neutral-900 px-4 py-1.5 text-sm text-white shadow-lg">
          <Icon name="ok" /> 미리보기를 {saved}쪽으로 바꿨어요
        </p>
      )}
    </div>
  );
}

/** 📑 서류 보기 창이 앱 어디서든 뜨게 (layout에 한 번) (D61) */
export function DocViewerHost() {
  const [picks, setPicks] = useState<Pick[] | null>(null);
  useEffect(() => {
    const on = (e: Event) => setPicks((e as CustomEvent<Pick[]>).detail);
    window.addEventListener("repick:docs", on);
    return () => window.removeEventListener("repick:docs", on);
  }, []);
  const close = useCallback(() => setPicks(null), []);
  return picks ? <DocViewer key={picks.map((p) => p.id).join()} picks={picks} onClose={close} /> : null;
}

/** 📑 서류 보기 창: 여러 개면 왼쪽(폰은 위) 목록 · 오른쪽 크게 보기 (D60 · D61) */
function DocViewer({ picks, onClose }: { picks: Pick[]; onClose: () => void }) {
  const [i, setI] = useState(0);
  const cur = picks[Math.min(i, picks.length - 1)];
  const isLink = cur.kind === "link";
  const k = isLink ? "other" : kindOfFile(cur);
  const url = useObjectUrl(!isLink && cur.file && k !== "other" && k !== "pdf" ? typed(cur) : null);
  const pic = useObjectUrl(!isLink && k === "other" ? cur.thumb : null); // 한글 · 워드 · 엑셀 · PPT는 미리보기를 크게 (그림이 없으면 문서 안 글을 그려요)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (k === "pdf") return; // PDF에선 ← → 가 쪽 넘기기
      if (e.key === "ArrowRight") setI((n) => Math.min(picks.length - 1, n + 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose, picks.length, k]);
  return (
    <div data-over-viewer className="fixed inset-0 z-[70] flex flex-col bg-neutral-900/80 p-2 sm:p-4" role="dialog" aria-modal aria-label="문서 보기">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-white sm:flex-row">
        <ol hidden={picks.length < 2} className="flex shrink-0 gap-1 overflow-x-auto border-b border-neutral-200 p-2 sm:w-60 sm:flex-col sm:overflow-y-auto sm:border-r sm:border-b-0" aria-label="고른 문서">
          {picks.map((p, n) => (
            <li key={p.id} className="shrink-0">
              <button
                type="button"
                aria-current={n === i ? "true" : undefined}
                onClick={() => setI(n)}
                className={`flex w-40 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs sm:w-full ${n === i ? "bg-ink text-white" : "hover:bg-neutral-100"}`}
              >
                <span className="shrink-0 rounded px-1 text-[9px] font-bold text-white" style={{ background: p.kind === "link" ? (docLinkKind(p.url)?.[1] ?? "#737373") : look(extOf(p))[0] }}>
                  {p.kind === "link" ? (docLinkKind(p.url)?.[2] ?? "LINK") : (extOf(p) || "file").toUpperCase()}
                </span>
                <span className="line-clamp-2 break-all">{docName(p)}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2 border-b border-neutral-200 px-3 py-2">
            <p className="min-w-0 flex-1 truncate text-sm font-medium" title={docName(cur)}>
              {docName(cur)} <span className="font-normal text-neutral-500">· {isLink ? docLinkKind(cur.url)?.[0] : fileSize(cur.fileSize)}</span>
            </p>
            {picks.length > 1 && (
              <span className="text-xs text-neutral-500 tabular-nums">
                {i + 1} / {picks.length}
              </span>
            )}
            <button type="button" onClick={() => openDocTab(cur)} className="rounded-lg border border-neutral-200 px-2.5 py-1 text-xs hover:border-neutral-700">
              ↗ 새 탭
            </button>
            {!isLink && k !== "other" && ( // 못 여는 형식은 아래 [원본 열기] 하나만
              <button type="button" onClick={() => downloadFile(cur)} className="rounded-lg border border-neutral-200 px-2.5 py-1 text-xs hover:border-neutral-700">
                <Icon name="down" /> 내려받기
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
            ) : k === "pdf" && cur.file ? (
              <PdfPages key={cur.id} pick={cur} />
            ) : (k === "text" || k === "media") && url ? (
              <iframe key={cur.id} src={url} title={cur.fileName} style={{ colorScheme: "light" }} className="absolute inset-0 h-full w-full border-0 bg-white" />
            ) : k === "other" && (pic || canLookInside(extOf(cur))) ? (
              <>
                {pic ? (
                  // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 미리보기 Blob
                  <img src={pic} alt={`${docName(cur)} 미리보기`} className="absolute inset-0 h-full w-full object-contain p-3 pb-16" />
                ) : (
                  <div role="img" aria-label={`${docName(cur)} 미리보기`} className="absolute inset-3 bottom-16 overflow-hidden rounded-lg bg-white shadow-sm">
                    <DocPreview key={cur.id} pick={cur} fit="contain" open="all" />
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-3 flex flex-wrap items-center justify-center gap-2 px-3 text-center">
                  <p className="rounded-full bg-white/90 px-3 py-1.5 text-xs text-neutral-600 shadow">미리보기예요 · 원본은 내 컴퓨터 프로그램(한글 · PPT 등)으로 열려요</p>
                  <button type="button" onClick={() => downloadFile(cur)} className="rounded-lg bg-ink px-4 py-1.5 text-sm text-white shadow">
                    원본 열기
                  </button>
                </div>
              </>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <div className="h-48 w-40">
                  <DocBadgeCard pick={cur} />
                </div>
                <p className="text-sm text-neutral-600">브라우저에선 못 여는 형식이에요 · 원본은 내 컴퓨터 프로그램으로 열려요</p>
                <button type="button" onClick={() => downloadFile(cur)} className="rounded-lg bg-ink px-4 py-2 text-sm text-white">
                  원본 열기 · {cur.fileName}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 형식 딱지 색 · 글자 · 종류 이름 (파일은 확장자, 링크는 DOCS · SHEETS …) */
function tagOf(p: Pick): [string, string, string] {
  if (p.kind === "link") {
    const k = docLinkKind(p.url);
    return [k?.[1] ?? "#737373", k?.[2] ?? "LINK", k?.[0] ?? "링크"];
  }
  const e = extOf(p);
  const [color, name] = look(e);
  return [color, (e || "file").toUpperCase(), name];
}

/** 작은 형식 아이콘 (📖 아이콘 줄 · ☰ 목록) */
export function TypeIcon({ pick, big }: { pick: Pick; big?: boolean }) {
  const [color, tag] = tagOf(pick);
  return (
    <span
      aria-hidden
      className={`relative flex shrink-0 items-end justify-center rounded-md font-bold whitespace-nowrap text-white shadow-sm ${
        big ? "h-14 min-w-11 px-1 pb-1.5" : "h-7 min-w-6 px-0.5 pb-0.5"
      } ${tag.length > 4 ? (big ? "text-[8px]" : "text-[6px]") : big ? "text-[10px]" : "text-[7px]"}`}
      style={{ background: color }}
    >
      <span className={`absolute top-0 right-0 rounded-bl-md bg-white/40 ${big ? "h-2.5 w-2.5" : "h-1.5 w-1.5"}`} />
      {tag}
    </span>
  );
}

const dayText = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
};

/** 📖 · ☰ 위 고정 칸: 왼쪽 큰 미리보기 그림 · 오른쪽 설명 (D65) */
function DocStage({ pick }: { pick: Pick }) {
  const openMenu = usePickMenu();
  const [color, tag, name] = tagOf(pick);
  const isLink = pick.kind === "link";
  const open = () => (isLink ? openDocTab(pick) : openFile(pick));
  const openLabel = isPdf(pick) ? <><Icon name="read" /> 넘겨 보기</> : "↗ 열기";
  const veil = useVeil(pick);
  // 다른 서류로 넘기면 다시 가려져요 (DocStage는 서류마다 새로 그려요)
  const [reveal, setReveal] = useState(false);
  return (
    <section
      aria-label={`고른 문서: ${docName(pick)}`}
      className="z-[5] grid overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm sm:sticky sm:top-2 sm:h-[clamp(260px,44vh,440px)] sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
      {...menuHandlers(openMenu, pick)}
    >
      <button
        type="button"
        onClick={open}
        title={isPdf(pick) ? "누르면 리픽 안에서 쪽을 넘기며 봐요" : "누르면 열어요"}
        className="group/stage relative aspect-[4/3] w-full overflow-hidden border-b border-neutral-100 bg-neutral-100 sm:aspect-auto sm:h-full sm:border-r sm:border-b-0"
      >
        <span className="sr-only">{docName(pick)} 열기</span>
        <span aria-hidden className="absolute inset-3 block overflow-hidden rounded-md bg-white shadow-md">
          <DocPreview key={pick.id} pick={pick} fit="contain" open={reveal ? "all" : undefined} />
        </span>
        <span aria-hidden className="absolute top-1.5 left-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm" style={{ background: color }}>
          {tag}
        </span>
        <span className="absolute right-2 bottom-2 rounded-full bg-neutral-900/80 px-2.5 py-1 text-xs text-white">{openLabel}</span>
      </button>
      <div className="flex min-h-0 min-w-0 flex-col gap-1.5 p-4 sm:overflow-y-auto">
        <div className="flex items-start gap-2">
          <h3 className="min-w-0 flex-1 text-base leading-snug font-semibold break-all" title={docName(pick)}>
            {docName(pick)}
          </h3>
          <PickMenuButton pick={pick} className="h-7 w-7 shrink-0 text-sm" />
        </div>
        <p className="text-xs text-neutral-500">
          {name}
          {!isLink && extOf(pick) ? ` · .${extOf(pick)}` : ""}
          {isLink ? <>{" · "}<Icon name="link" />{" 링크"}</> : ` · ${fileSize(pick.fileSize)}`}
          {pick.pageCount ? ` · ${pick.pageCount}쪽` : ""}
          {(pick.thumbPage ?? 1) > 1 ? <>{" · "}<Icon name="image" />{" "}{pick.thumbPage}{"쪽 그림"}</> : ""}
          {pick.hideLook ? <>{" · "}<Icon name="eyeOff" />{" 가린 문서"}</> : ""}
        </p>
        <time dateTime={stampOf(pick)} className="text-xs text-neutral-500 tabular-nums">
          <Icon name="clock" /> {stampText(stampOf(pick))}
        </time>
        {veil && !reveal ? (
          // 🙈 가렸을 때: 글은 숨기고 몇 줄인지 · 길이 모양만 (무엇인지 짐작할 수 있게) (D67)
          <div className="mt-1" aria-label="가린 설명">
            <p className="text-xs text-neutral-500">
              {pick.changes?.length ? <><Icon name="write" />{" 설명 "}{pick.changes.length}{"줄"}</> : <><Icon name="write" />{" 설명 없음"}</>}{pick.memo && !isLink ? <>{" · "}<Icon name="memo" />{" 메모 있음"}</> : ""} · <Icon name="eyeOff" /> 가려 뒀어요
            </p>
            <div aria-hidden className="mt-2 flex flex-col gap-2">
              {[...(pick.memo && !isLink ? [pick.memo] : []), ...(pick.changes ?? [])].slice(0, 8).map((l, i) => (
                <span key={i} className="h-2.5 rounded-full bg-neutral-200" style={{ width: `${Math.min(100, Math.max(18, l.length * 3.2))}%` }} />
              ))}
            </div>
          </div>
        ) : (
          <>
            {pick.memo && !isLink && <p className="hang text-sm text-neutral-700"><Lead icon="memo" />{pick.memo}</p>}
            <div className="mt-1">
              <ChangeList key={pick.id} pick={pick} title="설명" hint="예: 12/15까지 회신 필요 · 2쪽 금액 확인 (Enter)" />
            </div>
          </>
        )}
        <QuietNote pick={pick} />
        <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
          <button type="button" onClick={open} className="rounded-lg bg-ink px-3 py-1 text-sm text-white">
            {openLabel}
          </button>
          {veil && (
            <button
              type="button"
              aria-pressed={reveal}
              onClick={() => setReveal(!reveal)}
              className="rounded-lg border border-neutral-200 px-3 py-1 text-sm hover:border-neutral-700"
            >
              {reveal ? <><Icon name="eyeOff" />{" 다시 가리기"}</> : <><Icon name="eye" />{" 내용 보기"}</>}
            </button>
          )}
          {!isLink && (
            <button type="button" onClick={() => downloadFile(pick)} className="rounded-lg border border-neutral-200 px-3 py-1 text-sm hover:border-neutral-700">
              <Icon name="down" /> 내려받기
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

/** 그림을 못 받은 링크에만 작은 회색 한 줄 (D66) — 버튼 · 팝업 없이 */
function QuietNote({ pick }: { pick: Pick }) {
  const [, state] = useLinkPicture(pick);
  if (pick.kind !== "link" || state !== "fail") return null;
  const kind = docLinkKind(pick.url)?.[0] ?? "";
  const who = kind.startsWith("Google") ? "Google" : kind === "노션" ? "노션" : kind === "MS 오피스" ? "Microsoft" : null;
  if (!who) return null;
  return <p className="mt-1 text-[11px] text-neutral-500">{who} 계정을 연결하면 여기서도 미리보기가 보여요 · 준비 중</p>;
}

/** 📖 아이콘에 마우스를 올리면 뜨는 작은 미리보기 창 (D66) */
function HoverPeek({ pick, at }: { pick: Pick; at: DOMRect }) {
  const W = 220;
  const H = 250;
  const left = Math.min(Math.max(8, at.left + at.width / 2 - W / 2), window.innerWidth - W - 8);
  const top = at.top - H - 8 > 8 ? at.top - H - 8 : at.bottom + 8;
  return (
    <div role="tooltip" className="pointer-events-none fixed z-50 flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xl" style={{ left, top, width: W, height: H }}>
      <span className="relative block min-h-0 flex-1 overflow-hidden bg-neutral-100 p-2">
        <span className="block h-full w-full overflow-hidden rounded bg-white shadow-sm">
          <DocPreview pick={pick} fit="contain" open="drawer" />
        </span>
      </span>
      <span className="truncate border-t border-neutral-100 px-2.5 py-1.5 text-xs text-neutral-700">{docName(pick)}</span>
    </div>
  );
}

const VIEWS: [DocView, IconName, string][] = [
  ["grid", "grid", "전체 미리보기"],
  ["icons", "read", "아이콘"],
  ["list", "list", "목록"],
];

const checkBox = (picked: boolean) =>
  `flex h-5 w-5 items-center justify-center rounded border-2 text-xs ${picked ? "border-ink bg-ink text-white" : "border-neutral-300 bg-white text-transparent"}`;

/** 📄 서류 모아 보기 (최근 것부터) · ▦ 전체 미리보기 / 📖 아이콘 / ☰ 목록 (D65) · ☑ 여러 개 골라 함께 열기 · 모두 내려받기 */
export function DocCards({ picks, highlight, max, drawerId }: { picks: Pick[]; highlight?: string | null; max?: number; drawerId?: string }) {
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const selecting = useSelecting(); // ☑ 정리하려고 고르는 중엔 늘 ▦ (D98)
  // 보기 방식: 드로어마다 기억 (전체 보기 안 5개 칸은 늘 ▦)
  const [view, setView] = useState<DocView>("grid");
  const [curId, setCurId] = useState<string | null>(highlight ?? null);
  const [hover, setHover] = useState<{ id: string; at: DOMRect } | null>(null);
  const veils = useDocVeils();
  const veiled = !!drawerId && !!veils[drawerId];
  // ☑ 화면 전체 선택을 켜면 문서 칸 골라 열기는 꺼요 — 두 가지가 함께 켜지면 무엇이 지워질지 헷갈려요 (4-1)
  useEffect(() => {
    if (!selecting.on) return;
    void Promise.resolve().then(() => {
      setPicking(false);
      setChosen([]);
    });
  }, [selecting.on]);
  useEffect(() => {
    if (!hover) return;
    const off = () => setHover(null);
    window.addEventListener("scroll", off, true);
    return () => window.removeEventListener("scroll", off, true);
  }, [hover]);
  useEffect(() => {
    if (!drawerId || max) return;
    let alive = true;
    void getDocViews().then((m) => {
      if (alive && m[drawerId]) setView(m[drawerId]);
    });
    return () => {
      alive = false;
    };
  }, [drawerId, max]);
  if (!picks.length) return <NoneBox stage="doc" drawerId={drawerId} />;
  const pickView = (v: DocView) => {
    setView(v);
    if (drawerId) void setDocView(drawerId, v);
  };
  const sorted = [...picks].sort((a, b) => stampOf(b).localeCompare(stampOf(a))).slice(0, max ?? picks.length);
  const sel = sorted.filter((p) => chosen.includes(p.id));
  const cur = sorted.find((p) => p.id === curId) ?? sorted[0];
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const press = (p: Pick) => (picking ? toggle(p.id) : setCurId(p.id));
  const step = (d: number) => {
    const i = sorted.findIndex((p) => p.id === cur.id);
    const next = sorted[Math.min(Math.max(0, i + d), sorted.length - 1)];
    setCurId(next.id);
    document.getElementById(`doc-nav-${next.id}`)?.focus();
  };
  const navKeys = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      step(1);
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      step(-1);
    }
  };
  const stop = () => {
    setPicking(false);
    setChosen([]);
  };
  const dark = (on: boolean) => (on && !picking ? "text-white/80" : "text-neutral-600");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
        {!max && (
          <div className="mr-auto flex flex-wrap items-center gap-2">
          <div role="group" aria-label="문서 보기 방식" className="flex rounded-full bg-neutral-100 p-0.5">
            {VIEWS.map(([k, icon, name]) => (
              <button
                key={k}
                type="button"
                aria-pressed={view === k}
                onClick={() => pickView(k)}
                className={`rounded-full px-3 py-1 text-sm whitespace-nowrap ${view === k ? "bg-white font-medium text-neutral-900 shadow-sm" : "text-neutral-600 hover:text-neutral-900"}`}
              >
                <Icon name={icon} /> {name}
              </button>
            ))}
          </div>
          {drawerId && (
            <button
              type="button"
              aria-pressed={veiled}
              onClick={() => toggleDocVeil(drawerId, !veiled)}
              title={veiled ? "미리보기를 다시 보여요" : "이 프로젝트 문서 미리보기를 아이콘으로 가려요 (마우스를 올리거나 꾹 누르면 잠깐 보여요)"}
              className={`rounded-full px-3 py-1 text-sm whitespace-nowrap ${veiled ? "bg-ink text-white" : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"}`}
            >
              <Icon name="eyeOff" /> {veiled ? "가리는 중" : "가리기"}
            </button>
          )}
          </div>
        )}
        {picking ? (
          <>
            <span className={`text-neutral-600 ${max ? "mr-auto" : ""}`}>{sel.length ? `${sel.length}개 골랐어요` : "열어 볼 문서를 눌러 골라요"}</span>
            <button type="button" onClick={() => setChosen(sel.length === sorted.length ? [] : sorted.map((p) => p.id))} className="rounded-lg px-3 py-1 text-neutral-600 hover:bg-neutral-100">
              {sel.length === sorted.length ? "모두 풀기" : "모두 선택"}
            </button>
            <button
              type="button"
              disabled={!sel.length}
              onClick={() => sel.filter((p) => p.kind === "file").forEach((p, n) => setTimeout(() => downloadFile(p), n * 300))}
              className="rounded-lg border border-neutral-200 px-3 py-1 hover:border-neutral-700 disabled:opacity-40"
            >
              <Icon name="down" /> 내려받기
            </button>
            <button type="button" disabled={!sel.length} onClick={() => openDocs(sel)} className="rounded-lg bg-ink px-3 py-1 font-medium text-white disabled:opacity-40">
              <Icon name="copy" /> 함께 열기
            </button>
            <button type="button" onClick={stop} className="rounded-lg px-3 py-1 text-neutral-500 hover:bg-neutral-100">
              취소
            </button>
          </>
        ) : (
          sorted.length > 1 && (
            <button
              type="button"
              onClick={() => {
                if (selecting.on) selecting.stop(); // 반대로 골라 열기를 켜면 전체 선택은 꺼요 (4-1)
                setPicking(true);
              }}
              className="rounded-lg px-3 py-1 text-neutral-600 hover:bg-neutral-100"
            >
              <Icon name="select" /> 여러 개 골라 열기
            </button>
          )
        )}
      </div>
      {view === "grid" || max || selecting.on ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {sorted.map((p) => (
            <DocCard key={p.id} pick={p} highlight={p.id === highlight} picking={picking} picked={chosen.includes(p.id)} onPick={() => toggle(p.id)} />
          ))}
        </div>
      ) : (
        <>
          {/* 위 고정: 미리보기 그림 + 설명 (📖 · ☰ 같은 자리 · 같은 크기) */}
          <DocStage key={cur.id} pick={cur} />
          {view === "icons" ? (
            <div role="listbox" aria-label="문서 아이콘" aria-orientation="horizontal" onKeyDown={navKeys} className="flex gap-2 overflow-x-auto px-0.5 pt-1 pb-2">
              {sorted.map((p) => {
                const on = p.id === cur.id;
                const picked = chosen.includes(p.id);
                return (
                  <button
                    key={p.id}
                    id={`doc-nav-${p.id}`}
                    type="button"
                    role="option"
                    aria-selected={picking ? picked : on}
                    tabIndex={on ? 0 : -1}
                    onClick={() => press(p)}
                    onPointerEnter={(e) => e.pointerType === "mouse" && setHover({ id: p.id, at: e.currentTarget.getBoundingClientRect() })}
                    onPointerLeave={() => setHover(null)}
                    aria-label={docName(p)}
                    className={`relative flex w-24 shrink-0 flex-col items-center gap-1.5 rounded-xl border px-1.5 pt-3 pb-2 text-center ${
                      on && !picking ? "border-neutral-900 bg-neutral-50 ring-1 ring-neutral-900" : "border-neutral-200 bg-white hover:border-neutral-400"
                    } ${picked ? "ring-2 ring-neutral-900" : ""}`}
                  >
                    <TypeIcon pick={p} big />
                    <span className="line-clamp-2 w-full text-[11px] leading-tight break-all text-neutral-700">{docName(p)}</span>
                    {picking && (
                      <span aria-hidden className={`absolute top-1 right-1 ${checkBox(picked)}`}>
                        ✓
                      </span>
                    )}
                  </button>
                );
              })}
              {hover && sorted.some((p) => p.id === hover.id) && <HoverPeek pick={sorted.find((p) => p.id === hover.id)!} at={hover.at} />}
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-neutral-200">
              <div aria-hidden className="hidden grid-cols-[2rem_minmax(0,1fr)_6rem_5rem_6.5rem] gap-3 border-b border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs text-neutral-500 sm:grid">
                <span />
                <span>이름</span>
                <span>종류</span>
                <span className="text-right">크기</span>
                <span className="text-right">올린 날</span>
              </div>
              <div role="listbox" aria-label="문서 목록" onKeyDown={navKeys}>
                {sorted.map((p) => {
                  const on = p.id === cur.id;
                  const picked = chosen.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      id={`doc-nav-${p.id}`}
                      type="button"
                      role="option"
                      aria-selected={picking ? picked : on}
                      tabIndex={on ? 0 : -1}
                      onClick={() => press(p)}
                      className={`grid w-full grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-neutral-100 px-3 py-2 text-left text-sm last:border-b-0 sm:grid-cols-[2rem_minmax(0,1fr)_6rem_5rem_6.5rem] ${
                        on && !picking ? "bg-ink text-white" : picked ? "bg-neutral-100" : "hover:bg-neutral-50"
                      }`}
                    >
                      <span className="flex justify-center">
                        {picking ? (
                          <span aria-hidden className={checkBox(picked)}>
                            ✓
                          </span>
                        ) : (
                          <TypeIcon pick={p} />
                        )}
                      </span>
                      <span className="truncate" title={docName(p)}>
                        {docName(p)}
                      </span>
                      <span className={`hidden truncate text-xs sm:block ${dark(on)}`}>{tagOf(p)[2]}</span>
                      <span className={`hidden text-right text-xs tabular-nums sm:block ${dark(on)}`}>{p.kind === "link" ? "링크" : fileSize(p.fileSize)}</span>
                      <span className={`text-right text-xs tabular-nums ${dark(on)}`}>{dayText(stampOf(p))}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
