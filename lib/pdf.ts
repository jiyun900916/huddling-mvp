// 📄 PDF 쪽 그리기 (decisions D61) — pdf.js는 필요할 때만 불러와요 (첫 화면이 느려지지 않게)
// 파일 내용은 내 브라우저 안에서만 그려요. 서버로 보내지 않아요.

import type { PDFDocumentProxy } from "pdfjs-dist";
import { liveBlob } from "./store";

type PdfJs = typeof import("pdfjs-dist");
let loading: Promise<PdfJs> | null = null;

function pdfjs(): Promise<PdfJs> {
  loading ??= import("pdfjs-dist/legacy/build/pdf.mjs").then((m) => {
    const lib = m as unknown as PdfJs;
    // 무거운 일은 따로 일꾼(worker)이 해요 → 화면이 멈추지 않아요
    lib.GlobalWorkerOptions.workerPort = new Worker(new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url), { type: "module" });
    return lib;
  });
  return loading;
}

export type PdfDoc = PDFDocumentProxy;

const tasks = new WeakMap<PdfDoc, { destroy: () => Promise<void> }>();

/** PDF 파일 열기 (다 쓰면 closePdf) */
export async function openPdf(file: Blob): Promise<PdfDoc> {
  const lib = await pdfjs();
  const task = lib.getDocument({ data: new Uint8Array(await (await liveBlob(file)).arrayBuffer()) });
  const doc = await task.promise;
  tasks.set(doc, task);
  return doc;
}

/** 다 본 PDF 닫기 (메모리 비우기) */
export function closePdf(doc: PdfDoc) {
  void tasks.get(doc)?.destroy();
}

/** n쪽(1부터)을 가로 width px 캔버스에 그려요 */
export async function drawPage(doc: PdfDoc, n: number, width: number, canvas = document.createElement("canvas")): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(Math.min(Math.max(1, n), doc.numPages));
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: width / base.width });
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvas, viewport, background: "#ffffff" }).promise;
  return canvas;
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob | null>((ok) => c.toBlob((b) => ok(b), "image/webp", 0.85));

/** 미리보기 그림 (가로 600px) */
export async function pagePicture(doc: PdfDoc, n: number): Promise<Blob | null> {
  return toBlob(await drawPage(doc, n, 600));
}

/** 올릴 때: 첫 쪽 그림 + 전체 쪽 수. 실패하면(암호 PDF 등) null — 파일은 그대로 올라가요 */
export async function pdfFirstLook(file: Blob): Promise<{ thumb: Blob | null; pageCount: number } | null> {
  try {
    const doc = await openPdf(file);
    try {
      return { thumb: await pagePicture(doc, 1), pageCount: doc.numPages };
    } finally {
      closePdf(doc);
    }
  } catch {
    return null;
  }
}

/** 🔎 PDF 속 글자 (D70) — 문서 안 글자로 찾기. 못 읽으면(그림만 있는 PDF · 암호) 빈 글 */
export async function pdfText(file: Blob, maxPages = 50, maxChars = 50000): Promise<string> {
  try {
    const doc = await openPdf(file);
    try {
      let out = "";
      for (let n = 1; n <= Math.min(doc.numPages, maxPages) && out.length < maxChars; n++) {
        const page = await doc.getPage(n);
        const content = await page.getTextContent();
        for (const it of content.items) {
          const item = it as { str?: string; hasEOL?: boolean };
          out += (item.str ?? "") + (item.hasEOL ? "\n" : "");
        }
        out += "\n";
      }
      return out.slice(0, maxChars);
    } finally {
      closePdf(doc);
    }
  } catch {
    return "";
  }
}
