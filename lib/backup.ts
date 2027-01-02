// 📥 백업 파일 읽기 · 합치기 (slices S20 · decisions D14 · D22 · D94)
// 여기는 셈만 해요. 저장은 lib/store.ts의 restoreBackup이 한 번에 해요 (D21).

import { joinMore } from "./boards";
import type { Asset, Board, BoardItem, Drawer, Kit, MyStamp, Pick, RoleStyles, Schedule, StampStyle } from "./types";
import { isSampleOrigin } from "./types";
import { toPickableUrl } from "./url";

export interface Kept {
  picks: Pick[];
  drawers: Drawer[];
  boards: Board[];
  assets: Asset[]; // 내 스티커 · 글꼴 (D100)
  settings: Record<string, unknown>;
}
export interface BackupFile extends Kept {
  at: string; // 백업을 만든 때
  partial?: boolean; // 고른 프로젝트만 담은 파일 (D142)
  checked?: boolean; // 검사값이 있는 파일이라 원본과 맞는지 다 봤어요 (D380)
  broken?: string[]; // 옮기다 깨진 자료 이름. 그 원본은 넣지 않아요 (D380)
}
export interface RestoreCount {
  added: number; // 새로 들어온 자료
  revived: number; // 지웠다가 되살아난 자료
  known: number; // 이미 있던 자료
  opened?: string[]; // 들어온 프로젝트 id (D142)
}

/** 사용자에게 그대로 보여 줄 말이 담긴 오류 */
export class BackupError extends Error {}

type Loose = Record<string, unknown>;
const isObj = (v: unknown): v is Loose => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const texts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

// ---------- 📦 백업 파일 모양 (D366) ----------
// 전에는 사진까지 모두 글자 하나로 이어 붙였어요. 크롬은 글자 하나가 약 5억 자를 넘지 못해서 사진이 많으면 백업이 안 됐어요.
// 이제는 [표시 줄][목록 길이 12자리][목록(JSON)][사진 · 파일 원본 …] 순서로 담아요. 옛 파일(글자 하나)도 그대로 열려요.
const MARK = "REPICK-FILES-2\n";
const LEN = 12;
type Slot = { $file: number };

// ---------- 🛡️ 깨짐 검사 (D380) ----------
// 원본을 읽을 때 검사값(CRC-32)을 적어 두고, 다 묶은 파일에서 같은 자리를 다시 읽어 맞춰 봐요. 한 글자만 달라도 값이 달라져요.
// 검사값은 파일에도 담아서, 옮기다 깨진 것도 불러올 때 알 수 있어요. 옛 리픽은 이 값을 그냥 지나쳐요.
const TAIL = "\nREPICK-SUM-";
const TAIL_LEN = TAIL.length + 8;
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n >>> 0;
});
export function sumOf(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const hex = (n: number) => n.toString(16).padStart(8, "0");
const sums = new WeakMap<Blob, number>(); // 원본을 읽은 때의 검사값

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** 끝까지 읽어요. 덜 읽힌 것도 실패로 봐요 */
export async function bytesOf(b: Blob): Promise<Uint8Array<ArrayBuffer>> {
  const a = new Uint8Array(await b.arrayBuffer());
  if (a.length !== b.size) throw new Error("덜 읽혔어요");
  return a;
}
/**
 * 끝까지 읽어 본 복사본 + 검사값. 못 읽으면 again()으로 저장소에서 새로 꺼내 다시 해 봐요.
 * 사파리는 자료가 막 고쳐진 순간에 꺼내 둔 원본을 못 읽을 때가 있는데, 새로 꺼내면 읽혀요 (D380에서 확인)
 */
export async function safeCopy(b: Blob, again?: () => Promise<Blob | null | undefined>): Promise<Blob> {
  let from: Blob | null | undefined = b;
  for (let t = 0; ; t++) {
    try {
      if (!from) throw new Error("없어졌어요");
      const a = await bytesOf(from);
      const copy = new Blob([a], { type: from.type });
      sums.set(copy, sumOf(a));
      return copy;
    } catch (e) {
      if (t >= 7) throw e; // 다 합쳐 약 4초
      await wait(Math.min(800, 100 * 2 ** t));
      if (again) from = await again().catch(() => null);
    }
  }
}
type Row = [number, string, number?]; // 크기 · 종류 · 검사값
/** 묶은 파일의 목록과 원본을 다시 읽어 검사값과 맞춰요. 틀린 번호를 돌려줘요 (목록이 틀리면 list: false) */
async function compare(file: Blob, from: number, size: number, rows: Row[], onStep?: (done: number, total: number) => void): Promise<{ list: boolean; bad: Set<number> }> {
  const same = async (b: Blob, sum: number) => {
    for (let t = 0; t < 3; t++) {
      const a = await bytesOf(b).catch(() => null);
      if (a) return sumOf(a) === sum;
      await wait(200);
    }
    return false;
  };
  const tail = await file.slice(-TAIL_LEN).text();
  const list = tail.startsWith(TAIL) && (await same(file.slice(from, from + size), parseInt(tail.slice(TAIL.length), 16)));
  const bad = new Set<number>();
  const total = rows.reduce((n, r) => n + r[0], 0);
  let at = from + size, done = 0;
  for (const [i, [n, , sum]] of rows.entries()) {
    if (sum !== undefined && !(await same(file.slice(at, at + n), sum))) bad.add(i);
    at += n;
    done += n;
    onStep?.(done, total);
  }
  return { list, bad };
}

/** 묶고 나서 바로 다시 읽어 봐요. 깨진 원본(Blob)들을 돌려줘요 — 비어 있고 list가 true면 원본과 모두 같아요 */
export async function packChecked(data: Record<string, unknown>, onStep?: (done: number, total: number) => void): Promise<{ blob: Blob; list: boolean; bad: Blob[] }> {
  const files: Blob[] = [];
  const blob = packBackup(data, files);
  const from = MARK.length + LEN;
  const size = Number(await blob.slice(MARK.length, from).text());
  const { list, bad } = await compare(blob, from, size, files.map((f): Row => [f.size, f.type, sums.get(f)]), onStep);
  return { blob, list, bad: [...bad].map((i) => files[i]) };
}

/** data 속 그림 · 파일(Blob)은 번호로 바꾸고, 원본은 목록 뒤에 차례로 붙여요 */
function packBackup(data: Record<string, unknown>, files: Blob[]): Blob {
  const text = JSON.stringify({ ...data, files: undefined }, (_k, v: unknown) => (v instanceof Blob ? ({ $file: files.push(v) - 1 } satisfies Slot) : v));
  const list = new TextEncoder().encode(`${text.slice(0, -1)},"check":true,"files":${JSON.stringify(files.map((f) => [f.size, f.type, sums.get(f)]))}}`);
  return new Blob([MARK, String(list.length).padStart(LEN, "0"), list, ...files, TAIL + hex(sumOf(list))], { type: "application/octet-stream" }); // json이라고 하면 사파리가 이름 뒤에 .json을 붙일 수 있어요 [가정]
}
const isPacked = async (file: Blob) => (await file.slice(0, MARK.length).text()) === MARK;

/** 새 모양 백업의 목록을 읽고, 번호 자리에 그림 · 파일을 되돌려 놔요 */
async function unpack(file: Blob): Promise<unknown> {
  const from = MARK.length + LEN;
  const size = Number(await file.slice(MARK.length, from).text());
  const cut = new BackupError("백업 파일이 끝까지 받아지지 않았어요. 파일을 다시 옮기거나 다시 받아 주세요.");
  if (!Number.isInteger(size) || size <= 0) throw new BackupError(NOT_OURS);
  if (from + size > file.size) throw cut;
  const spoilt = new BackupError("백업 파일이 깨져 있어서 열 수 없어요. 바뀐 건 없어요. 처음 받은 파일을 다시 옮기거나 새로 백업해 주세요.");
  const tailed = (await file.slice(-TAIL_LEN).text()).startsWith(TAIL);
  if (tailed && !(await compare(file, from, size, [])).list) throw spoilt;
  const data = JSON.parse(await file.slice(from, from + size).text()) as Loose;
  let at = from + size;
  const files = (Array.isArray(data.files) ? data.files : []).map((f: unknown) => {
    const [n, type] = Array.isArray(f) ? f : [];
    if (typeof n !== "number" || n < 0) throw new BackupError(NOT_OURS);
    const b = file.slice(at, at + n, str(type));
    at += n;
    return b;
  });
  if (at + (data.check ? TAIL_LEN : 0) > file.size) throw cut;
  if (data.check && !tailed) throw spoilt;
  const rows = (Array.isArray(data.files) ? data.files : []) as Row[];
  const { bad } = data.check ? await compare(file, from, size, rows) : { bad: new Set<number>() };
  const broken = new Set<string>();
  const fill = (rows: unknown, fields: string[]) => {
    for (const row of Array.isArray(rows) ? rows : [])
      if (isObj(row))
        for (const f of fields)
          if (isObj(row[f])) {
            const i = (row[f] as Slot).$file;
            row[f] = bad.has(i) ? null : (files[i] ?? null);
            if (!bad.has(i)) continue;
            broken.add(labelOf(row));
            row.updatedAt = row.createdAt; // 합칠 때 지금 있는 멀쩡한 자료를 깨진 것으로 덮지 않게
          }
  };
  fill(data.drawers, ["labelPhoto", "cardPhoto"]);
  fill(data.picks, ["thumb", "image", "file"]);
  fill(data.assets, ["blob"]);
  data.broken = [...broken];
  return data;
}
/** 안내에 쓸 자료 이름 */
export const labelOf = (row: object): string => {
  const r = row as Loose;
  return str(r.fileName) || str(r.title) || str(r.memo) || str(r.name) || (r.kind === "file" ? "파일" : "사진");
};
const NOT_OURS = "리픽 파일이 아니에요. 리픽에서 내려받은 .repick 파일을 골라 주세요.";

/** 백업에 담긴 그림 · 파일을 되돌려요 (옛 파일은 글자로 담겨 있어요) */
async function toBlob(v: unknown): Promise<Blob | null> {
  if (v instanceof Blob) return v;
  if (typeof v !== "string" || !v.startsWith("data:")) return null;
  try {
    return await (await fetch(v)).blob();
  } catch {
    return null;
  }
}

/** 백업 파일을 읽어요. 리픽 파일이 아니면 BackupError */
export async function readBackup(file: Blob, newest: number): Promise<BackupFile> {
  let data: unknown;
  try {
    data = (await isPacked(file)) ? await unpack(file) : JSON.parse(await file.text());
  } catch (e) {
    throw e instanceof BackupError ? e : new BackupError(NOT_OURS);
  }
  if (isObj(data) && data.app === "repick" && data.scope === "board") throw new BackupError("보드 파일이에요. 프로젝트를 열고 보드 탭의 [가져오기]에서 골라 주세요.");
  if (!isObj(data) || data.app !== "repick" || !Array.isArray(data.picks) || !Array.isArray(data.drawers)) {
    throw new BackupError(NOT_OURS);
  }
  if (typeof data.version !== "number" || data.version > newest) {
    throw new BackupError("더 새로운 리픽에서 만든 백업이에요. 화면을 새로고침한 뒤 다시 해 주세요.");
  }
  const at = str(data.exportedAt) || new Date().toISOString();

  const drawers: Drawer[] = [];
  for (const d of data.drawers) {
    if (!isObj(d) || !str(d.id) || !str(d.name)) continue;
    drawers.push({
      ...(d as unknown as Drawer),
      order: typeof d.order === "number" ? d.order : drawers.length,
      createdAt: str(d.createdAt) || at,
      updatedAt: str(d.updatedAt) || at,
      deletedAt: null,
      labelPhoto: await toBlob(d.labelPhoto),
      cardPhoto: await toBlob(d.cardPhoto),
    });
  }
  const picks: Pick[] = [];
  for (const p of data.picks) {
    if (!isObj(p) || !str(p.id)) continue;
    const url = str(p.url);
    if (p.kind !== "image" && p.kind !== "file" && !(p.kind === "link" && /^https?:\/\//i.test(url))) continue; // 이상한 주소는 안 담아요
    picks.push({
      ...(p as unknown as Pick),
      url: p.kind === "link" ? url : "",
      urlKey: str(p.urlKey),
      siteName: str(p.siteName),
      memo: str(p.memo),
      sourceUrl: toPickableUrl(str(p.sourceUrl)) ?? undefined, // 남이 준 파일일 수 있어서 http · https만 (D405)
      drawerIds: texts(p.drawerIds),
      chips: texts(p.chips),
      createdAt: str(p.createdAt) || at,
      updatedAt: str(p.updatedAt) || at,
      deletedAt: null,
      thumb: await toBlob(p.thumb),
      image: await toBlob(p.image),
      file: await toBlob(p.file),
      origin: isSampleOrigin(p.origin) ? { sample: p.origin.sample, name: p.origin.name, ...(typeof p.origin.file === "string" ? { file: p.origin.file } : {}), v: Number(p.origin.v) || 1 } : undefined, // 🎁 D174 · 옛 백업엔 없어요
    });
  }
  const boards = (Array.isArray(data.boards) ? data.boards : []).filter((b): b is Board => isObj(b) && !!str(b.drawerId) && Array.isArray(b.items)) as Board[];
  const assets: Asset[] = [];
  for (const a of Array.isArray(data.assets) ? data.assets : []) {
    if (!isObj(a) || !str(a.id) || (a.kind !== "sticker" && a.kind !== "font")) continue;
    const blob = await toBlob(a.blob);
    if (!blob || (a.kind === "sticker" && !blob.type.startsWith("image/"))) continue;
    assets.push({ ...(a as unknown as Asset), name: str(a.name) || "내 것", createdAt: str(a.createdAt) || at, blob });
  }
  return { at, ...(data.check === true ? { checked: true, broken: texts(data.broken) } : {}), ...(data.scope === "project" ? { partial: true } : {}), drawers, picks, boards, assets, settings: isObj(data.settings) ? data.settings : {} };
}

// ---------- 🗂 보드 하나짜리 파일 (2026-12-27): 다시 올리면 그림이 아니라 움직이고 고칠 수 있는 보드 그대로 ----------
export type BoardFile = { name: string; board: Board; picks: Pick[]; assets: Asset[]; roles: Partial<RoleStyles> | null };
/** 남이 준 파일일 수 있어서, 누르면 코드가 도는 주소는 빼요 */
const safeLinks = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(safeLinks) : isObj(v) ? Object.fromEntries(Object.entries(v).filter(([k, x]) => !(/^(href|url)$/i.test(k) && typeof x === "string" && /^\s*(javascript|vbscript|data):/i.test(x))).map(([k, x]) => [k, safeLinks(x)])) : v;
export async function readBoardFile(file: Blob, newest: number): Promise<BoardFile> {
  const wrong = "리픽 보드 파일이 아니에요. 보드 메뉴의 [보드 파일로 저장]으로 만든 .repick 파일을 골라 주세요.";
  let data: unknown;
  try {
    data = (await isPacked(file)) ? { app: "repick" } : JSON.parse(await file.text()); // 새 모양은 프로젝트 백업뿐이에요
  } catch {
    throw new BackupError(wrong);
  }
  if (isObj(data) && data.app === "repick" && data.scope !== "board") throw new BackupError("프로젝트 백업 파일이에요. 처음 화면의 [불러오기]에서 열어 주세요.");
  if (!isObj(data) || data.app !== "repick" || !isObj(data.board) || !Array.isArray(data.board.items) || !Array.isArray(data.picks)) throw new BackupError(wrong);
  const b = await readBackup(new Blob([JSON.stringify({ ...data, scope: "project", drawers: [], boards: [] })]), newest);
  const board = safeLinks(data.board) as Loose;
  const items = (board.items as unknown[]).filter((it) => isObj(it) && !!str(it.id) && !!str(it.type) && [it.x, it.y, it.w, it.h].every((n) => typeof n === "number" && Number.isFinite(n)));
  return { name: str(data.name) || "가져온 보드", board: { ...(board as unknown as Board), drawerId: "", items: items as BoardItem[] }, picks: b.picks, assets: b.assets, roles: isObj(data.roles) ? (data.roles as Partial<RoleStyles>) : null };
}
/** 이 자료가 리픽에 이미 있나요? (같은 id · 같은 링크 · 같은 사진 · 같은 파일) */
export const findSame = (p: Pick, live: Pick[]) => live.find((x) => x.id === p.id) ?? live.find((x) => sameThing(p, x));

const blank = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);
/** first를 바탕으로 빈 칸만 second로 채워요 */
function fill<T extends object>(first: T, second: T): T {
  const out = { ...second } as Loose;
  for (const [k, v] of Object.entries(first)) if (!blank(v) || !(k in out)) out[k] = v;
  return out as T;
}
const key = (s: string) => s.trim().toLowerCase();
const uniq = (a: string[]) => [...new Set(a)];

/** 같은 링크 · 같은 캡처 · 같은 파일인가요? (id가 달라도) */
const sameThing = (a: Pick, b: Pick) =>
  a.kind === b.kind &&
  (a.kind === "link" ? !!a.urlKey && a.urlKey === b.urlKey : a.kind === "image" ? !!a.imageHash && a.imageHash === b.imageHash : !!a.fileName && a.fileName === b.fileName && a.fileSize === b.fileSize);

/** 글 속의 옛 id를 새 id로 (보드 · 설정 안 어디에 있든) */
export function swapIds<T>(v: T, to: Map<string, string>): T {
  const turns = [...to].filter(([a, b]) => a !== b && a.length >= 8);
  if (!turns.length) return v;
  let s = JSON.stringify(v);
  for (const [a, b] of turns) s = s.replaceAll(a, b);
  return JSON.parse(s) as T;
}

const decorated = (b: Board) => b.items.some((it) => it.type !== "pick") || !!b.comments?.length;

/** 이름만 같은 두 보드: 백업 보드를 지금 보드 아래에 이어 붙여요 */
function stitch(mine: Board, theirs: Board): Board {
  const have = new Set(mine.items.map((it) => it.id));
  const boxes = theirs.items.filter((it) => it.type !== "link");
  const down = Math.max(0, ...mine.items.map((it) => it.y + it.h)) + 80 - Math.min(0, ...boxes.map((it) => it.y)); // 위쪽(음수)에 놓은 것도 안 겹치게 (D143)
  const top = Math.max(0, ...mine.items.map((it) => it.z));
  const more = theirs.items.filter((it) => !have.has(it.id)).map((it) => (it.type === "link" ? it : { ...it, y: it.y + down, z: it.z + top })) as BoardItem[];
  const talks = (theirs.comments ?? []).map((t) => (t.on ? t : { ...t, y: t.y + down }));
  return { ...mine, items: [...mine.items, ...more], comments: [...(mine.comments ?? []), ...talks], updatedAt: new Date().toISOString() };
}

/** ⧉ 여러 프로젝트를 합쳐 복제할 때 (D129): 보드를 위에서 아래로 쌓고, 사이에 원래 프로젝트 이름을 큰 글로.
 * rest = 보드에 아직 안 놓인 자료. 자기 프로젝트 제목 아래에 줄지어 놓아요. mine = 이미 꾸민 보드(그 아래에 이어 붙여요) */
export function stackBoards(parts: { name: string; board: Board; rest: Pick[] }[], drawerId: string, mine?: Board): Board {
  const items: BoardItem[] = [...(mine?.items ?? [])];
  const comments: NonNullable<Board["comments"]> = [...(mine?.comments ?? [])];
  let down = items.length ? Math.max(...items.map((it) => it.y + it.h)) + 80 : 0;
  let z = Math.max(0, ...items.map((it) => it.z));
  for (const { name, board, rest } of parts) {
    if (name) {
      items.push({ id: crypto.randomUUID(), type: "text", text: name, bg: null, x: 40, y: down + 20, w: 900, h: 70, rotate: 0, z: ++z, font: "pretendard", weight: 700, size: 40, color: "#171717", align: "left" });
      down += 120;
    }
    const base = z;
    down -= Math.min(0, ...board.items.filter((it) => it.type !== "link").map((it) => it.y)); // 위쪽(음수)에 놓은 것도 제목과 안 겹치게 (D143)
    for (const it of board.items) {
      items.push(it.type === "link" ? it : { ...it, y: it.y + down, z: it.z + base });
      z = Math.max(z, it.z + base);
    }
    comments.push(...(board.comments ?? []).map((t) => (t.on ? t : { ...t, y: t.y + down })));
    down = Math.max(down, ...board.items.map((it) => it.y + it.h + down));
    let x = 40;
    let row = 0;
    if (rest.length && board.items.length) down += 40;
    for (const p of rest) {
      const h = Math.round(Math.min(Math.max(200 / (p.width && p.height ? p.width / p.height : 4 / 3), 110), 320));
      if (x + 200 > 1160) {
        x = 40;
        down += row + 24;
        row = 0;
      }
      items.push({ id: p.id, type: "pick", pickId: p.id, x, y: down, w: 200, h, rotate: 0, z: 0 });
      x += 224;
      row = Math.max(row, h);
    }
    down += row + 80;
  }
  const { paper, noDots } = mine ?? parts[0].board;
  // 🗂 더한 보드는 합치지 않고 따로 이어서. 여러 프로젝트면 이름 앞에 원래 프로젝트 이름을
  const more = [...(mine?.more ?? []), ...parts.flatMap(({ name, board }) => (board.more ?? []).map((m) => ({ ...m, id: crypto.randomUUID(), name: name ? `${name} · ${m.name}` : m.name })))];
  const first = mine ? mine.name : parts.length === 1 ? parts[0].board.name : undefined;
  return { drawerId, ...(first ? { name: first } : {}), ...(more.length ? { more } : {}), items, comments, updatedAt: new Date().toISOString(), ...(paper ? { paper } : {}), ...(noDots ? { noDots } : {}) };
}

const schedOf = (v: unknown): Schedule => ({ tasks: isObj(v) && Array.isArray(v.tasks) ? (v.tasks as Schedule["tasks"]) : [], days: isObj(v) && isObj(v.days) ? (v.days as Schedule["days"]) : {}, ...(isObj(v) && Array.isArray(v.skip) ? { skip: v.skip as string[] } : {}), ...(isObj(v) && v.noAuto === true ? { noAuto: true } : {}), ...(isObj(v) && Array.isArray(v.works) ? { works: v.works.filter((x) => typeof x === "string") } : {}) });

function mergeSchedule(mine: Schedule, theirs: Schedule): Schedule {
  const ids = new Set(mine.tasks.map((t) => t.id));
  const days = { ...mine.days };
  for (const [d, list] of Object.entries(theirs.days)) {
    const now = days[d] ?? [];
    days[d] = [...now, ...list.filter((c) => !now.some((x) => x.id === c.id || (x.text === c.text && x.taskId === c.taskId)))];
  }
  return { tasks: [...mine.tasks, ...theirs.tasks.filter((t) => !ids.has(t.id))], days, ...(mine.skip || theirs.skip ? { skip: [...new Set([...(mine.skip ?? []), ...(theirs.skip ?? [])])] } : {}), ...(mine.noAuto ? { noAuto: true } : {}), ...(mine.works || theirs.works ? { works: [...new Set([...(mine.works ?? []), ...(theirs.works ?? [])])] } : {}) };
}

const NOT_BROUGHT = new Set(["schemaVersion", "persistAsked"]);
const BY_DRAWER = new Set(["shelfSorts", "shelfStages", "docViews", "docVeils"]);

/** 합치기 (D94): 저장할 것만 골라 돌려줘요. 지금 것을 지우지 않아요 */
export function mergeBackup(mine: Kept, b: BackupFile): { put: Kept; count: RestoreCount } {
  const put: Kept = { picks: [], drawers: [], boards: [], assets: [], settings: {} };
  const count: RestoreCount = { added: 0, revived: 0, known: 0 };
  const to = new Map<string, string>(); // 백업 id → 지금 id

  // ---------- 프로젝트 ----------
  const coming = new Set(b.drawers.map((d) => d.id));
  const twins = new Set<string>(); // 이름으로 합친 지금 프로젝트
  let order = Math.max(-1, ...mine.drawers.map((d) => d.order)) + 1;
  for (const d of b.drawers) {
    const same = mine.drawers.find((x) => x.id === d.id && !x.deletedAt);
    if (same) {
      to.set(d.id, d.id);
      if (d.updatedAt > same.updatedAt) put.drawers.push({ ...d, order: same.order });
      continue;
    }
    const twin = mine.drawers.find((x) => !x.deletedAt && !coming.has(x.id) && !twins.has(x.id) && key(x.name) === key(d.name));
    if (twin) {
      twins.add(twin.id);
      to.set(d.id, twin.id);
      const sample = !!d.sample && !!twin.sample;
      const merged = sample || d.updatedAt > twin.updatedAt ? fill(d, twin) : fill(twin, d);
      put.drawers.push({ ...merged, id: twin.id, order: twin.order, sample: sample || undefined });
      continue;
    }
    to.set(d.id, d.id);
    put.drawers.push({ ...d, order: order++ });
  }

  // ---------- 일정의 일 (자료가 가리켜서 먼저) ----------
  for (const d of b.drawers) {
    const id = to.get(d.id)!;
    if (id === d.id) continue;
    const now = schedOf(mine.settings[`schedule:${id}`]).tasks;
    for (const t of schedOf(b.settings[`schedule:${d.id}`]).tasks) {
      const twin = now.find((x) => key(x.name) === key(t.name));
      if (twin) to.set(t.id, twin.id);
    }
  }

  // ---------- 자료 ----------
  const arrived = new Set(b.drawers.map((d) => to.get(d.id)!)); // 파일에 든 프로젝트
  const fresh = new Set([...arrived].filter((id) => !mine.drawers.some((d) => d.id === id && !d.deletedAt))); // 그중 지금 없던 것
  const byId = new Map(mine.picks.map((p) => [p.id, p]));
  const ids = new Set(b.picks.map((p) => p.id));
  const spare = mine.picks.filter((p) => !p.deletedAt && !ids.has(p.id));
  const used = new Set<string>();
  for (const raw of b.picks) {
    const drawerIds = uniq(raw.drawerIds.flatMap((d) => to.get(d) ?? []));
    const p: Pick = { ...raw, drawerIds, ...(raw.taskId ? { taskId: to.get(raw.taskId) ?? raw.taskId } : {}) };
    const same = byId.get(p.id);
    if (same && !same.deletedAt) {
      count.known++;
      // 파일에 없는 다른 프로젝트에도 들어 있던 자료는 거기서 빠지지 않게 해요 (D142)
      if (p.updatedAt > same.updatedAt) put.picks.push({ ...p, drawerIds: uniq([...drawerIds, ...same.drawerIds.filter((d) => !arrived.has(d))]) });
      else {
        const add = drawerIds.filter((d) => !same.drawerIds.includes(d) && (fresh.has(d) || !same.drawerIds.length));
        if (add.length) put.picks.push({ ...same, drawerIds: [...same.drawerIds, ...add] });
      }
      continue;
    }
    const twin = spare.find((x) => !used.has(x.id) && sameThing(x, p) && x.drawerIds.some((d) => drawerIds.includes(d)));
    if (twin) {
      used.add(twin.id);
      to.set(p.id, twin.id);
      count.known++;
      const inSample = twin.drawerIds.some((d) => put.drawers.some((x) => x.id === d && x.sample));
      const merged = inSample || p.updatedAt > twin.updatedAt ? fill(p, twin) : fill(twin, p);
      put.picks.push({ ...merged, id: twin.id, drawerIds: uniq([...twin.drawerIds, ...drawerIds]) });
      continue;
    }
    if (same) count.revived++;
    else count.added++;
    put.picks.push(p);
  }
  // 표지 · 대표 사진이 가리키는 자료도 새 id로
  put.drawers = put.drawers.map((d) => ({
    ...d,
    ...(d.coverPickId ? { coverPickId: to.get(d.coverPickId) ?? d.coverPickId } : {}),
    ...(d.labelPickId ? { labelPickId: to.get(d.labelPickId) ?? d.labelPickId } : {}),
  }));

  // ---------- 보드 ----------
  for (const raw of b.boards) {
    const id = to.get(raw.drawerId);
    if (!id) continue;
    const board: Board = { ...swapIds(raw, to), drawerId: id };
    const now = mine.boards.find((x) => x.drawerId === id);
    const more = joinMore(now?.more, board.more); // 🗂 더한 보드는 어느 쪽 것도 안 잃어요
    if (more) board.more = more;
    if (!now || (!now.items.length && !now.comments?.length)) put.boards.push(board);
    else if (!twins.has(id)) {
      if (board.updatedAt > now.updatedAt) put.boards.push(board);
    } else if (!decorated(now) || put.drawers.some((d) => d.id === id && d.sample)) put.boards.push(board);
    else if (decorated(board)) put.boards.push({ ...stitch(now, board), ...(more ? { more } : {}) });
    else if (more && more.length !== now.more?.length) put.boards.push({ ...now, more });
  }

  // ---------- 내 스티커 · 글꼴: 없는 것만 (뺐던 것은 백업 목록에 있으면 다시) ----------
  for (const a of b.assets) {
    const now = mine.assets.find((x) => x.id === a.id);
    if (!now || (now.deletedAt && !a.deletedAt)) put.assets.push(a);
  }

  // ---------- 설정 ----------
  for (const [k, v] of Object.entries(swapIds(b.settings, to))) {
    if (NOT_BROUGHT.has(k)) continue;
    const now = mine.settings[k];
    if (now === undefined) put.settings[k] = v;
    else if (k.startsWith("schedule:")) put.settings[k] = mergeSchedule(schedOf(now), schedOf(v));
    else if (k === "kits" && Array.isArray(now) && Array.isArray(v)) {
      const have = new Set((now as Kit[]).map((x) => x.id));
      put.settings[k] = [...now, ...(v as Kit[]).filter((x) => !have.has(x.id))];
    } else if (BY_DRAWER.has(k) && isObj(now) && isObj(v)) put.settings[k] = { ...v, ...now };
    else if (k === "palettes" && isObj(now) && isObj(v) && Array.isArray(now.sets) && Array.isArray(v.sets)) {
      const colors = (s: unknown) => JSON.stringify(Array.isArray(s) ? s : isObj(s) ? s.colors : s);
      const have = new Set(now.sets.map(colors));
      put.settings[k] = { ...now, sets: [...now.sets, ...v.sets.filter((s) => !have.has(colors(s)))].slice(0, Math.max(5, now.sets.length)) };
    } else if (k === "stampStyle" && isObj(now) && isObj(v)) {
      const stamps = (s: StampStyle): MyStamp[] => s.mine ?? (str(s.text).trim() ? [{ text: s.text, color: s.colors?.["st-own"], frame: s.frames?.["st-own"] }] : []);
      const a = stamps(now as unknown as StampStyle);
      const more = stamps(v as unknown as StampStyle).filter((m) => !a.some((x) => x.text === m.text && x.color === m.color && x.frame === m.frame));
      if (more.length) put.settings[k] = { ...now, mine: [...a, ...more].slice(0, Math.max(12, a.length)) };
    }
  }
  return { put, count: { ...count, opened: [...arrived] } };
}

/** "카페" → "카페 복사본-1", 또 하면 "카페 복사본-2" (D142). taken = 이미 쓰는 이름(소문자), 40자까지 */
export function copyName(name: string, taken: Set<string>): string {
  if (!taken.has(key(name))) return name;
  const base = name.replace(/ 복사본-\d+$/, "");
  for (let i = 1; ; i++) {
    const tail = ` 복사본-${i}`;
    const next = base.slice(0, 40 - tail.length).trimEnd() + tail;
    if (!taken.has(key(next))) return next;
  }
}

/** 복사본으로 열기 (D142): 프로젝트 · 자료 · 일정의 id를 모두 새로 만들고, 이름이 겹치면 뒤에 "복사본-1"을 붙여요. 보드와 일정도 그대로 따라와요 */
export function copyBackup(mine: Kept, b: BackupFile): BackupFile {
  const to = new Map<string, string>();
  const tasks = b.drawers.flatMap((d) => schedOf(b.settings[`schedule:${d.id}`]).tasks);
  for (const { id } of [...b.drawers, ...b.picks, ...tasks]) to.set(id, crypto.randomUUID());
  const swap = (id?: string | null) => (id && to.get(id)) || null;
  const names = new Set(mine.drawers.filter((d) => !d.deletedAt).map((d) => key(d.name)));
  const drawers = b.drawers.map((d) => {
    const name = copyName(d.name, names);
    names.add(key(name));
    return { ...d, id: to.get(d.id)!, name, sample: undefined, pinnedAt: null, coverPickId: swap(d.coverPickId), labelPickId: swap(d.labelPickId) };
  });
  const picks = b.picks.map((p) => ({ ...p, id: to.get(p.id)!, drawerIds: p.drawerIds.flatMap((d) => to.get(d) ?? []), taskId: swap(p.taskId) }));
  return { ...b, drawers, picks, boards: swapIds(b.boards, to), settings: swapIds(b.settings, to) };
}

/** 따로 넣기 (D94): 새 프로젝트 하나에 자료만 새로 넣어요 */
export function asideBackup(mine: Kept, b: BackupFile, color: string): { put: Kept; count: RestoreCount } {
  const t = new Date().toISOString();
  const d = new Date(b.at);
  const base = `백업 ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const names = new Set(mine.drawers.filter((x) => !x.deletedAt).map((x) => key(x.name)));
  let name = base;
  for (let i = 2; names.has(key(name)); i++) name = `${base} (${i})`;
  const id = crypto.randomUUID();
  const drawer: Drawer = { id, name, color, order: Math.max(-1, ...mine.drawers.map((x) => x.order)) + 1, createdAt: t, updatedAt: t, deletedAt: null };
  const picks = b.picks.map((p): Pick => ({ ...p, id: crypto.randomUUID(), drawerIds: [id], taskId: null, updatedAt: t }));
  return { put: { picks, drawers: [drawer], boards: [], assets: [], settings: {} }, count: { added: picks.length, revived: 0, known: 0 } };
}
