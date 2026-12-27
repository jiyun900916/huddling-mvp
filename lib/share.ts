// 💬 자료 공유 (2026-12-25 요청 "리픽에 있는 파일을 바로 카톡으로" · slices B11 앞부분 · 로그인 없이)
// 파일은 이미 이 기기에 있어요 → 서버를 거치지 않고 기기의 공유 기능으로 바로 넘겨요.
// - 폰(공유 창이 파일을 받을 때): 공유 창이 떠요 → [카카오톡]을 고르면 파일이 그대로 대화방으로
// - PC 사진: 클립보드에 복사 → 카톡 대화창에서 Ctrl+V
// - PC 문서: 내려받기 → 카톡 창에 끌어다 놓기 (브라우저는 파일을 클립보드에 못 넣어요)
// - 링크 자료: 폰은 공유 창, PC는 주소 복사
// 카톡 말풍선 카드(그림 + [열어 보기])는 받는 사람이 볼 서버 링크가 있어야 해서 로그인 뒤 (B11)

import type { Pick } from "./types";

export type ShareResult =
  | { how: "shared" } // 공유 창으로 보냄
  | { how: "cancel" } // 공유 창을 닫음
  | { how: "copied"; what: "image" | "link" }
  | { how: "downloaded" }
  | { how: "failed" };

const EXT: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };

/** 파일 이름: 원래 이름 → 메모 → "리픽 자료" (쓸 수 없는 글자는 빼요) */
export function nameOf(p: Pick, blob: Blob): string {
  if (p.kind === "file" && p.fileName) return p.fileName;
  const base = (p.memo || p.title || "리픽 자료").replace(/[\\/:*?"<>|\n\r]+/g, " ").trim().slice(0, 40) || "리픽 자료";
  return `${base}.${EXT[blob.type] ?? "png"}`;
}

/** 공유할 원본: 사진은 원본(없으면 썸네일), 문서는 원래 파일 */
export function shareBlob(p: Pick): Blob | null {
  if (p.kind === "file") return p.file ?? null;
  if (p.kind === "image") return p.image ?? p.thumb ?? null;
  return null;
}

/** 이 기기의 공유 창이 파일을 받는지 (폰 · 일부 PC) */
export function canShareFiles(): boolean {
  if (typeof navigator === "undefined" || !navigator.canShare) return false;
  try {
    return navigator.canShare({ files: [new File([new Blob(["x"], { type: "image/png" })], "x.png", { type: "image/png" })] });
  } catch {
    return false;
  }
}

/** 클립보드는 거의 PNG만 받아요 → 다른 형식은 PNG로 바꿔서 */
async function asPng(blob: Blob): Promise<Blob> {
  if (blob.type === "image/png") return blob;
  const bmp = await createImageBitmap(blob);
  const c = document.createElement("canvas");
  c.width = bmp.width;
  c.height = bmp.height;
  c.getContext("2d")!.drawImage(bmp, 0, 0);
  bmp.close();
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("png"))), "image/png"));
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

export async function sharePick(p: Pick): Promise<ShareResult> {
  const title = p.memo || p.title || "리픽 자료";
  // 🔗 링크 자료
  if (p.kind === "link") {
    try {
      if (navigator.share && canShareFiles()) {
        await navigator.share({ title, url: p.url });
        return { how: "shared" };
      }
      await navigator.clipboard.writeText(p.url);
      return { how: "copied", what: "link" };
    } catch (e) {
      return isAbort(e) ? { how: "cancel" } : { how: "failed" };
    }
  }
  // 원본 그대로 넘겨요 — 누른 뒤 변환하느라 기다리면 아이폰이 공유 창을 막을 수 있어요 [가정]
  const blob = shareBlob(p);
  if (!blob) return { how: "failed" };
  const name = nameOf(p, blob);
  // 📱 공유 창 (파일 그대로)
  const file = new File([blob], name, { type: blob.type || p.fileType || "application/octet-stream" });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title });
      return { how: "shared" };
    }
  } catch (e) {
    if (isAbort(e)) return { how: "cancel" };
    // 공유 창이 막히면 아래 방법으로
  }
  // 💻 PC 사진: 복사
  if (p.kind === "image" && typeof ClipboardItem !== "undefined") {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": asPng(blob) })]);
      return { how: "copied", what: "image" };
    } catch {
      // 복사가 막히면 내려받기로
    }
  }
  // 💻 PC 문서 (또는 복사가 막힘): 내려받기
  try {
    download(blob, name);
    return { how: "downloaded" };
  } catch {
    return { how: "failed" };
  }
}

/** 알림 글 (짧게) */
export function shareText(r: ShareResult): string | null {
  switch (r.how) {
    case "shared":
    case "cancel":
      return null;
    case "copied":
      return r.what === "image" ? "사진을 복사했어요 · 카톡 대화창에 Ctrl+V" : "주소를 복사했어요 · 카톡에 붙여 넣으세요";
    case "downloaded":
      return "내려받았어요 · 카톡 창에 끌어다 놓으세요";
    case "failed":
      return "공유하지 못했어요 · 다시 해 주세요";
  }
}
