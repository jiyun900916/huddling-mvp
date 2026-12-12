/**
 * 📄 서류 속 미리보기 꺼내기 (D66) — 이 브라우저 안에서만 읽어요 (밖으로 안 보냄).
 * 오피스 · 한글 새 형식 · ODF · 애플 문서는 압축 파일(zip) → jszip,
 * 옛 한글(hwp)은 cfb(OLE) 형식 → cfb. 두 도구는 필요할 때만 불러와요.
 */

export type OfficeLook = { image?: Blob; table?: string[][]; text?: string };

const ZIP_EXT = ["docx", "xlsx", "pptx", "hwpx", "odt", "ods", "odp", "pages", "numbers", "key"];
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
  if (ss) for (const si of ss.split("</si>")) shared.push(paragraphs(si, "zz-none", "t").replace(/\n/g, ""));
  const sheetName =
    (zip.file("xl/worksheets/sheet1.xml") && "xl/worksheets/sheet1.xml") ||
    Object.keys(zip.files)
      .filter((n) => /^xl\/worksheets\/[^/]+\.xml$/.test(n))
      .sort()[0];
  const xml = sheetName && (await zip.file(sheetName)?.async("string"));
  if (!xml) return;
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

async function zipLook(file: Blob, ext: string): Promise<OfficeLook | null> {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(file);
  for (const name of PICTURES) {
    const f = zip.file(name);
    if (!f) continue;
    const bytes = await f.async("uint8array");
    const type = imageType(bytes);
    if (type && bytes.length > 200) return { image: new Blob([bytes as BlobPart], { type }) };
  }
  const read = (n: string) => zip.file(n)?.async("string");
  if (ext === "xlsx") {
    const table = await xlsxTable(zip);
    return table ? { table } : null;
  }
  let text = "";
  if (ext === "docx") text = paragraphs((await read("word/document.xml")) ?? "", "w:p", "w:t");
  if (ext === "pptx") text = paragraphs((await read("ppt/slides/slide1.xml")) ?? "", "a:p", "a:t");
  if (ext === "hwpx") text = ((await read("Preview/PrvText.txt")) ?? "") || paragraphs((await read("Contents/section0.xml")) ?? "", "hp:p", "hp:t");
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
    p = (ext === "hwp" ? hwpLook(file) : zipLook(file, ext)).catch(() => null);
    cache.set(id, p);
  }
  return p;
}
