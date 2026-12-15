/**
 * 📄 서류 속 미리보기 꺼내기 (D66) — 이 브라우저 안에서만 읽어요 (밖으로 안 보냄).
 * 오피스 · 한글 새 형식 · ODF · 애플 문서는 압축 파일(zip) → jszip,
 * 옛 한글(hwp)은 cfb(OLE) 형식 → cfb. 두 도구는 필요할 때만 불러와요.
 */

import { liveBlob } from "./store";
import type { Pick } from "./types";

export type OfficeLook = { image?: Blob; table?: string[][]; text?: string };

const ZIP_EXT = ["docx", "xlsx", "cell", "pptx", "hwpx", "odt", "ods", "odp", "pages", "numbers", "key"];
export const canLookInside = (ext: string) => ZIP_EXT.includes(ext) || ext === "hwp";

// 저장할 때 같이 넣어 두는 미리보기 그림 자리
const PICTURES = [
  "docProps/thumbnail.jpeg",
  "docProps/thumbnail.jpg",
  "docProps/thumbnail.png",
  "Preview/PrvImage.png",
  "Thumbnails/thumbnail.png",
  "preview.jpg",
  "QuickLook/Thumbnail.jpg",
  "QuickLook/Preview.jpg",
];

/** 한셀은 표 이름표 앞에 x:를 붙여요 (<x:row>) → 떼면 엑셀과 똑같이 읽혀요 (D138) */
const noPrefix = (xml: string) => xml.replace(/<(\/?)x:/g, "<$1");

const unxml = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");

/** 문단마다 글자 조각(<w:t> · <a:t> · <hp:t>)을 모아 줄로 */
function paragraphs(xml: string, para: string, run: string, max = 1500): string {
  const out: string[] = [];
  let len = 0;
  for (const p of xml.split(new RegExp(`</${para}>`))) {
    const line = [...p.matchAll(new RegExp(`<${run}(?:\\s[^>]*)?>([^<]*)</${run}>`, "g"))].map((m) => unxml(m[1])).join("");
    if (!line.trim()) continue;
    out.push(line);
    len += line.length;
    if (len > max) break;
  }
  return out.join("\n");
}

const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp" };

/** 그림 데이터 앞부분으로 종류 알아내기 */
function imageType(b: Uint8Array): string | null {
  if (b[0] === 0x89 && b[1] === 0x50) return MIME.png;
  if (b[0] === 0xff && b[1] === 0xd8) return MIME.jpg;
  if (b[0] === 0x47 && b[1] === 0x49) return MIME.gif;
  if (b[0] === 0x42 && b[1] === 0x4d) return MIME.bmp;
  return null;
}

/** 엑셀 첫 시트 → 표 (12줄 × 8칸까지) */
async function xlsxTable(zip: import("jszip")): Promise<string[][] | undefined> {
  const shared: string[] = [];
  const ss = await zip.file("xl/sharedStrings.xml")?.async("string");
  if (ss) for (const si of noPrefix(ss).split("</si>")) shared.push(paragraphs(si, "zz-none", "t").replace(/\n/g, ""));
  const sheetName =
    (zip.file("xl/worksheets/sheet1.xml") && "xl/worksheets/sheet1.xml") ||
    Object.keys(zip.files)
      .filter((n) => /^xl\/worksheets\/[^/]+\.xml$/.test(n))
      .sort()[0];
  const raw = sheetName && (await zip.file(sheetName)?.async("string"));
  if (!raw) return;
  const xml = noPrefix(raw);
  const col = (ref: string) => [...ref.replace(/\d+/g, "")].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  const rows: string[][] = [];
  for (const m of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    if (rows.length >= 12) break;
    const row: string[] = [];
    for (const c of (m[1] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /\br="([A-Z]+)\d+"/.exec(c[1])?.[1];
      const i = ref ? col(ref) : row.length;
      if (i >= 8) continue;
      const t = /\bt="(\w+)"/.exec(c[1])?.[1];
      const body = c[2] ?? "";
      const v = /<v>([^<]*)<\/v>/.exec(body)?.[1];
      let text = "";
      if (t === "s" && v != null) text = shared[Number(v)] ?? "";
      else if (t === "inlineStr") text = paragraphs(body, "zz-none", "t").replace(/\n/g, "");
      else if (v != null) text = unxml(v);
      while (row.length < i) row.push("");
      row[i] = text;
    }
    rows.push(row);
  }
  const width = Math.max(0, ...rows.map((r) => r.length));
  if (!width || rows.every((r) => r.every((x) => !x))) return;
  return rows.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? ""));
}

/** 미리보기 그림이 한 가지 밝은 색뿐인지 (프로그램이 빈 그림을 넣어 두기도 해요) */
async function isBlank(b: Blob): Promise<boolean> {
  try {
    const bmp = await createImageBitmap(b);
    const c = document.createElement("canvas");
    c.width = c.height = 24;
    const x = c.getContext("2d");
    if (!x) return false;
    x.drawImage(bmp, 0, 0, 24, 24);
    bmp.close();
    const d = x.getImageData(0, 0, 24, 24).data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 10 && (d[i] < 240 || d[i + 1] < 240 || d[i + 2] < 240)) return false;
    return true;
  } catch {
    return false;
  }
}

async function zipLook(file: Blob, ext: string): Promise<OfficeLook | null> {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(file);
  for (const name of PICTURES) {
    const f = zip.file(name);
    if (!f) continue;
    const bytes = await f.async("uint8array");
    const type = imageType(bytes);
    if (!type || bytes.length <= 200) continue;
    const image = new Blob([bytes as BlobPart], { type });
    if (!(await isBlank(image))) return { image }; // 하얗기만 한 미리보기 그림은 건너뛰어요 (D169)
  }
  const read = (n: string) => zip.file(n)?.async("string");
  if (ext === "xlsx" || ext === "cell") {
    // 한셀(cell)도 속은 엑셀과 같은 구조예요 (D138)
    const table = await xlsxTable(zip);
    return table ? { table } : null;
  }
  let text = "";
  if (ext === "docx") text = paragraphs((await read("word/document.xml")) ?? "", "w:p", "w:t");
  if (ext === "pptx") text = paragraphs((await read("ppt/slides/slide1.xml")) ?? "", "a:p", "a:t");
  if (ext === "hwpx") text = ((await read("Preview/PrvText.txt")) ?? "").trim() || paragraphs((await read("Contents/section0.xml")) ?? "", "hp:p", "hp:t");
  if (ext === "odt" || ext === "odp") text = paragraphs((await read("content.xml")) ?? "", "text:p", "text:span");
  text = text.trim();
  return text ? { text: text.slice(0, 1500) } : null;
}

/** 옛 한글(hwp): 안에 든 PrvImage(그림) · PrvText(글) */
async function hwpLook(file: Blob): Promise<OfficeLook | null> {
  const CFB = await import("cfb");
  const doc = CFB.read(new Uint8Array(await file.arrayBuffer()), { type: "array" });
  const img = CFB.find(doc, "PrvImage");
  if (img?.content?.length) {
    const bytes = Uint8Array.from(img.content as ArrayLike<number>);
    const type = imageType(bytes);
    if (type) return { image: new Blob([bytes as BlobPart], { type }) };
  }
  const txt = CFB.find(doc, "PrvText");
  if (txt?.content?.length) {
    const text = new TextDecoder("utf-16le").decode(Uint8Array.from(txt.content as ArrayLike<number>)).replace(/\0/g, "").trim();
    if (text) return { text: text.slice(0, 1500) };
  }
  return null;
}

const cache = new Map<string, Promise<OfficeLook | null>>();

/** 서류 속 미리보기 (같은 서류는 한 번만 읽어요). 못 읽으면 null → 형식 아이콘 */
export function officeLook(id: string, file: Blob, ext: string): Promise<OfficeLook | null> {
  let p = cache.get(id);
  if (!p) {
    p = liveBlob(file)
      .then((f) => (ext === "hwp" ? hwpLook(f) : zipLook(f, ext)))
      .catch(() => null);
    cache.set(id, p);
  }
  return p;
}

// ---------- 🔎 문서 안 글자 (D70) — 찾기용 ----------

export const DOC_TEXT_MAX = 50000;
const TEXT_EXTS = ["txt", "md", "csv", "json", "log", "tsv"];

const numbered = (names: string[], re: RegExp) =>
  names.filter((n) => re.test(n)).sort((a, b) => Number(re.exec(a)?.[1] ?? 0) - Number(re.exec(b)?.[1] ?? 0));

const stripTags = (xml: string) =>
  unxml(
    xml
      .replace(/<\/(text:p|text:h|table:table-row)>/g, "\n")
      .replace(/<text:tab\/>|<text:s\/>/g, " ")
      .replace(/<[^>]+>/g, ""),
  );

/** 한글(hwpx)은 글 칸 안에 탭 · 줄바꿈 · 형광펜 표시가 끼어 있어요 → 글자만 남겨요 */
const flatHwpx = (xml: string) =>
  xml.replace(/<hp:t(?:\s[^>/]*)?>([\s\S]*?)<\/hp:t>/g, (_, body: string) => `<hp:t>${body.replace(/<hp:(?:tab|lineBreak|nbSpace|fwSpace)\b[^>]*>/g, " ").replace(/<[^>]+>/g, "")}</hp:t>`);

async function zipText(file: Blob, ext: string): Promise<string> {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(file);
  const names = Object.keys(zip.files);
  const read = async (n: string) => (await zip.file(n)?.async("string")) ?? "";
  const parts: string[] = [];
  const add = (t: string) => {
    if (t.trim()) parts.push(t);
  };
  const full = () => parts.join("\n").length >= DOC_TEXT_MAX;
  if (ext === "docx") add(paragraphs((await read("word/document.xml")).replace(/<w:(?:tab|br)\b[^>]*\/>/g, "<w:t> </w:t>"), "w:p", "w:t", DOC_TEXT_MAX)); // 탭 · 줄바꿈 = 띄어쓰기
  if (ext === "pptx")
    for (const n of numbered(names, /^ppt\/slides\/slide(\d+)\.xml$/)) {
      add(paragraphs((await read(n)).replace(/<a:br\s*\/>/g, "<a:t> </a:t>"), "a:p", "a:t", DOC_TEXT_MAX));
      if (full()) break;
    }
  if (ext === "xlsx" || ext === "cell") {
    const ss = noPrefix(await read("xl/sharedStrings.xml"));
    add(ss.split("</si>").map((si) => paragraphs(si, "zz-none", "t").replace(/\n/g, "")).filter(Boolean).join("\n"));
    for (const n of numbered(names, /^xl\/worksheets\/sheet(\d+)\.xml$/)) {
      const xml = noPrefix(await read(n));
      const cells: string[] = [];
      for (const c of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const t = /\bt="(\w+)"/.exec(c[1])?.[1];
        if (t === "s") continue; // 글자 칸은 위에서 모았어요
        const body = c[2] ?? "";
        const v = t === "inlineStr" ? paragraphs(body, "zz-none", "t") : /<v>([^<]*)<\/v>/.exec(body)?.[1];
        if (v) cells.push(unxml(v));
      }
      add(cells.join(" "));
      if (full()) break;
    }
  }
  if (ext === "hwpx") {
    for (const n of numbered(names, /^Contents\/section(\d+)\.xml$/)) {
      add(paragraphs(flatHwpx(await read(n)), "hp:p", "hp:t", DOC_TEXT_MAX));
      if (full()) break;
    }
    if (!parts.length) add(await read("Preview/PrvText.txt")); // 본문을 못 읽으면 미리보기 글이라도
  }
  if (ext === "odt" || ext === "ods" || ext === "odp") add(stripTags(await read("content.xml")));
  return parts.join("\n").slice(0, DOC_TEXT_MAX);
}

async function hwpText(file: Blob): Promise<string> {
  const CFB = await import("cfb");
  const doc = CFB.read(new Uint8Array(await file.arrayBuffer()), { type: "array" });
  const txt = CFB.find(doc, "PrvText");
  if (!txt?.content?.length) return "";
  return new TextDecoder("utf-16le").decode(Uint8Array.from(txt.content as ArrayLike<number>)).replace(/\0/g, "");
}

/** 문서 속 글자를 꺼내요 (찾기용, 5만 자까지). 못 꺼내면 빈 글 */
export async function docTextOf(stored: Blob, fileName: string): Promise<string> {
  const file = await liveBlob(stored);
  const ext = fileName.includes(".") ? (fileName.split(".").pop() ?? "").toLowerCase() : "";
  try {
    if (TEXT_EXTS.includes(ext) || file.type.startsWith("text/")) return (await file.slice(0, DOC_TEXT_MAX * 4).text()).slice(0, DOC_TEXT_MAX);
    if (ext === "pdf" || file.type === "application/pdf") {
      const { pdfText } = await import("./pdf");
      return await pdfText(file);
    }
    if (ext === "hwp") return (await hwpText(file)).slice(0, DOC_TEXT_MAX);
    if (ZIP_EXT.includes(ext)) return await zipText(file, ext);
  } catch {
    // 깨진 파일 · 암호 걸린 파일은 이름 · 메모로만 찾아요
  }
  return "";
}

const filling = new Set<string>();
let fillQueue = Promise.resolve();
/** 예전에 올린 문서 속 글자를 뒤에서 한 번씩 꺼내 둬요 (D70) */
export function fillMissingDocText(picks: Pick[], save: (id: string, text: string) => Promise<void>): void {
  for (const p of picks) {
    if (p.kind !== "file" || !p.file || p.docText !== undefined || filling.has(p.id)) continue;
    filling.add(p.id);
    const file = p.file;
    fillQueue = fillQueue.then(async () => save(p.id, await docTextOf(file, p.fileName ?? ""))).catch(() => {});
  }
}
