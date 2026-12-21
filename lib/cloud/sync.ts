// 🔄 기기 쪽 동기화 (D218 · docs/11_login-sync.md "동기화 규칙")
// - 늘 기기(IndexedDB)에 먼저 저장 → 뒤에서 /api/cloud/* 에만 부탁해요 (화면은 DB를 직접 부르지 않아요)
// - 장부(sync 칸)에 줄마다 '마지막으로 맞춘 서버 번호 · 그때 내용'을 적어 두고, 달라진 줄만 올려요
// - 서버 번호가 달라졌으면(다른 기기가 먼저 고침) 세 갈래로 합쳐서 아무것도 잃지 않아요
import { onStoreChange, readEverything, writeSynced, type Everything, type SyncMark } from "@/lib/store";
import type { Asset, Board, Drawer, Pick } from "@/lib/types";
import { keepEdited, merge3, stable, type Json } from "./merge";
import { PUSH_MAX_BYTES, PUSH_MAX_ROWS, TABLES, type FileRef, type Files, type PushResult, type PushRow, type ServerRow, type Table } from "./shape";

// ---------- 지금 상태 (⑤ 오래 걸리는 일은 진행 상황만 보여 줘요) ----------
export type SyncPhase = "off" | "idle" | "saving" | "offline" | "error" | "relogin";
export type SyncState = { phase: SyncPhase; waiting: number; done: number; total: number; lastAt: string | null; note: string };
let state: SyncState = { phase: "off", waiting: 0, done: 0, total: 0, lastAt: null, note: "" };
const subs = new Set<(s: SyncState) => void>();
export function onSync(cb: (s: SyncState) => void): () => void {
  subs.add(cb);
  cb(state);
  return () => void subs.delete(cb);
}
const put = (p: Partial<SyncState>) => {
  state = { ...state, ...p };
  for (const f of subs) f(state);
};

// ---------- 설정 열쇠 ----------
export const MODES = "cloudModes"; // { 프로젝트 id: "cloud" | "local" }
const SINCE = "cloudSince"; // { 표: 마지막으로 받은 시간 }
const LAST = "cloudLastAt";
/** 사람마다 따라다니는 설정 (기기마다 다른 것 · 동기화 장부는 빼요) */
const USER_KEYS = ["checkNames", "kits", "myWords", "palettes", "penStyle", "stampStyle", "textStyle", "textSizes", "textRoles", "usePalettes", "recentDecor", "tidyPrefs"];
const BLOBS: Partial<Record<Table, string[]>> = { items: ["thumb", "image", "file"], projects: ["labelPhoto", "cardPhoto"], assets: ["blob"] };

export type Modes = Record<string, "cloud" | "local">;
/** 프로젝트 저장 방식: 정하지 않았으면 예시는 이 기기에만, 나머지는 클라우드 */
export const modeOf = (d: { id: string; sample?: boolean }, modes: Modes) => modes[d.id] ?? (d.sample ? "local" : "cloud");

// ---------- 기기 자료 → 서버 줄 ----------
type Content = { data: Json; settings?: Json; links?: string[]; deleted: boolean };
type Local = { table: Table; id: string; content: Content; blobs: Record<string, Blob> };

const strip = (o: object, keys: string[] = []): Json => {
  const c: Record<string, unknown> = { ...o };
  for (const k of keys) delete c[k];
  return JSON.parse(JSON.stringify(c)) as Json; // Blob · undefined가 남지 않게
};
const blobsOf = (o: object, keys: string[] = []) => Object.fromEntries(keys.map((k) => [k, (o as Record<string, unknown>)[k]]).filter(([, v]) => v instanceof Blob)) as Record<string, Blob>;
const projectSettings = (all: Everything, id: string) => Object.fromEntries(Object.entries(all.settings).filter(([k]) => k.endsWith(`:${id}`))) as Json;

function localRows(all: Everything): Local[] {
  const modes = (all.settings[MODES] ?? {}) as Modes;
  const marked = new Set(all.marks.map((m) => m.key));
  const cloud = new Set(all.drawers.filter((d) => modeOf(d, modes) === "cloud").map((d) => d.id));
  const out: Local[] = [];
  for (const d of all.drawers) {
    const on = cloud.has(d.id);
    if (!on && !marked.has(`projects:${d.id}`)) continue;
    // 이 기기에만으로 바꾼 프로젝트: 서버엔 '꺼짐' 표시만 (다른 기기에서는 지우지 않고 그 기기에만 남겨요)
    const data = on ? strip(d, BLOBS.projects) : ({ ...(strip(d, BLOBS.projects) as object), cloudOff: true } as Json);
    out.push({ table: "projects", id: d.id, content: { data, settings: projectSettings(all, d.id), deleted: !on || !!d.deletedAt }, blobs: on ? blobsOf(d, BLOBS.projects) : {} });
    const b = all.boards.find((x) => x.drawerId === d.id);
    if (b && (on || marked.has(`boards:${d.id}`))) out.push({ table: "boards", id: d.id, content: { data: strip(b), deleted: !on || !!d.deletedAt }, blobs: {} });
  }
  for (const p of all.picks) {
    const links = p.drawerIds.filter((id) => cloud.has(id));
    const loose = p.drawerIds.length === 0 && !p.origin; // 프로젝트 밖 자료
    if (!links.length && !loose && !marked.has(`items:${p.id}`)) continue;
    const off = !links.length && !loose;
    out.push({ table: "items", id: p.id, content: { data: { ...(strip(p, BLOBS.items) as object), drawerIds: links } as Json, links, deleted: off || !!p.deletedAt }, blobs: off ? {} : blobsOf(p, BLOBS.items) });
  }
  if (cloud.size) for (const a of all.assets) out.push({ table: "assets", id: a.id, content: { data: strip(a, BLOBS.assets), deleted: !!a.deletedAt }, blobs: blobsOf(a, BLOBS.assets) });
  for (const k of USER_KEYS) if (k in all.settings) out.push({ table: "user_settings", id: k, content: { data: all.settings[k] as Json, deleted: false }, blobs: {} });
  return out;
}

type FileMark = { size: number; sum: string; path: string; type: string };
const fileMarks = (m?: SyncMark): Record<string, FileMark> => Object.fromEntries(Object.entries(m?.files ?? {}).map(([k, v]) => [k, JSON.parse(v) as FileMark]));
const sameFiles = (blobs: Record<string, Blob>, m?: SyncMark) => {
  const f = fileMarks(m);
  return Object.keys(blobs).length === Object.keys(f).length && Object.entries(blobs).every(([k, b]) => f[k]?.size === b.size);
};
const isDirty = (r: Local, m?: SyncMark) => !m || stable(r.content) !== m.base || !sameFiles(r.blobs, m);

async function sumOf(b: Blob): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", await b.arrayBuffer());
  return [...new Uint8Array(h)].slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
}

// ---------- 서버에 부탁하기 ----------
class NeedLogin extends Error {}
async function ask<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" });
  if (res.status === 401) throw new NeedLogin();
  if (!res.ok) throw new Error(`${url} ${res.status}`);
  return (await res.json()) as T;
}

// ---------- 한 바퀴 ----------
let ws = "";
let running: Promise<void> | null = null;
let again = false;

/** 로그인한 계정의 작업 공간으로 동기화를 켜요 (계정 저장소가 열린 뒤) */
export function startSync(workspaceId: string): () => void {
  ws = workspaceId;
  put({ phase: "idle" });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const soon = (ms = 3000) => {
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), ms);
  };
  const offChange = onStoreChange(() => soon());
  const online = () => soon(200);
  const offline = () => void countWaiting().then((n) => put({ phase: "offline", waiting: n }));
  const look = () => document.visibilityState === "visible" && soon(500);
  window.addEventListener("online", online);
  window.addEventListener("offline", offline);
  document.addEventListener("visibilitychange", look);
  const tick = setInterval(() => void syncNow(), 60_000);
  soon(300);
  return () => {
    ws = "";
    clearTimeout(timer);
    clearInterval(tick);
    offChange();
    window.removeEventListener("online", online);
    window.removeEventListener("offline", offline);
    document.removeEventListener("visibilitychange", look);
    put({ phase: "off" });
  };
}

export async function countWaiting(): Promise<number> {
  const all = await readEverything();
  const marks = new Map(all.marks.map((m) => [m.key, m]));
  return localRows(all).filter((r) => isDirty(r, marks.get(`${r.table}:${r.id}`))).length;
}

export function syncNow(): Promise<void> {
  if (!ws) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await oneRound();
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

async function oneRound() {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    put({ phase: "offline", waiting: await countWaiting() });
    return;
  }
  try {
    for (let i = 0; i < 4; i++) {
      const left = await pushAndPull();
      if (!left) break;
    }
    const lastAt = new Date().toISOString();
    await writeSynced({ settings: { [LAST]: lastAt } }, true);
    put({ phase: "idle", waiting: 0, done: 0, total: 0, lastAt, note: state.note });
  } catch (e) {
    if (e instanceof NeedLogin) put({ phase: "relogin" });
    else put({ phase: navigator.onLine ? "error" : "offline", waiting: await countWaiting().catch(() => state.waiting) });
  }
}

/** 올리고 받기 한 번. 아직 남은 게 있으면 true */
async function pushAndPull(): Promise<boolean> {
  const all = await readEverything();
  const marks = new Map(all.marks.map((m) => [m.key, m]));
  const dirty = localRows(all).filter((r) => isDirty(r, marks.get(`${r.table}:${r.id}`)));
  put({ phase: "saving", total: dirty.length, done: 0, waiting: dirty.length });

  // 1) 사진 · 파일: 내용 지문(sum)이 서버와 다른 것만 올려요
  const rows: { row: PushRow; local: Local; files: Record<string, FileMark> }[] = [];
  const uploads: { path: string; blob: Blob }[] = [];
  for (const r of dirty) {
    const m = marks.get(`${r.table}:${r.id}`);
    const had = fileMarks(m);
    const files: Record<string, FileMark> = {};
    for (const [k, b] of Object.entries(r.blobs)) {
      const sum = await sumOf(b);
      const path = `${ws}/${r.table}/${r.id}/${k}-${sum}`;
      files[k] = { size: b.size, sum, path, type: b.type };
      if (had[k]?.sum !== sum) uploads.push({ path, blob: b });
    }
    const refs: Files = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, { path: f.path, size: f.size, sum: f.sum, type: f.type } satisfies FileRef]));
    rows.push({ local: r, files, row: { table: r.table, id: r.id, base: m?.rev ?? null, data: r.content.data, settings: r.content.settings, links: r.content.links, deleted: r.content.deleted, files: refs } });
  }
  for (let i = 0; i < uploads.length; i += 20) {
    const part = uploads.slice(i, i + 20);
    const { uploads: urls } = await ask<{ uploads: { path: string; url: string | null }[] }>("/api/cloud/files", { put: part.map((u) => ({ path: u.path })) });
    await Promise.all(
      part.map(async (u) => {
        const url = urls.find((x) => x.path === u.path)?.url;
        if (!url) throw new Error("upload url");
        const res = await fetch(url, { method: "PUT", body: u.blob, headers: { "content-type": u.blob.type || "application/octet-stream", "x-upsert": "true" } });
        if (!res.ok) throw new Error(`upload ${res.status}`);
      }),
    );
  }

  // 2) 줄 올리기 + 바뀐 것 받기 (작게 나눠서)
  const since = { ...((all.settings[SINCE] ?? {}) as Partial<Record<Table, string>>) };
  const batches: (typeof rows)[] = [[]];
  let size = 0;
  for (const r of rows) {
    const n = JSON.stringify(r.row).length;
    const cur = batches[batches.length - 1];
    if (cur.length && (cur.length >= PUSH_MAX_ROWS || size + n > PUSH_MAX_BYTES)) {
      batches.push([]);
      size = 0;
    }
    batches[batches.length - 1].push(r);
    size += n;
  }
  let done = 0;
  let left = false;
  const incoming: ServerRow[] = [];
  const newMarks: SyncMark[] = [];
  for (const batch of batches) {
    const res = await ask<{ results: PushResult[]; rows: ServerRow[]; more: boolean }>("/api/cloud/sync", { push: batch.map((b) => b.row), since });
    for (const r of res.results) {
      const b = batch.find((x) => x.row.table === r.table && x.row.id === r.id);
      if (!b) continue;
      if (r.ok) newMarks.push({ key: `${r.table}:${r.id}`, rev: r.rev, base: stable(b.local.content), files: Object.fromEntries(Object.entries(b.files).map(([k, f]) => [k, JSON.stringify(f)])) });
      else if (r.clash) {
        incoming.push(r.clash); // 다른 기기가 먼저 고쳤어요 → 합쳐서 다시 올려요
        left = true;
      }
    }
    for (const row of res.rows) {
      incoming.push(row);
      if (!since[row.table] || row.updatedAt > since[row.table]!) since[row.table] = row.updatedAt;
    }
    if (res.more) left = true;
    done += batch.length;
    put({ done, waiting: Math.max(0, dirty.length - done) });
  }
  if (newMarks.length) await writeSynced({ marks: newMarks }, true);
  if (incoming.length) left = (await takeIn(incoming)) || left;
  await writeSynced({ settings: { [SINCE]: since } }, true);
  return left;
}

// ---------- 받은 것 넣기 (합치기) ----------
async function takeIn(rows: ServerRow[]): Promise<boolean> {
  const all = await readEverything();
  const marks = new Map(all.marks.map((m) => [m.key, m]));
  const modes = { ...((all.settings[MODES] ?? {}) as Modes) };
  const mineNow = new Map(localRows(all).map((r) => [`${r.table}:${r.id}`, r]));
  const out: { picks: Pick[]; drawers: Drawer[]; boards: Board[]; assets: Asset[]; settings: Record<string, unknown>; marks: SyncMark[] } = { picks: [], drawers: [], boards: [], assets: [], settings: {}, marks: [] };
  const need: { path: string; set: (b: Blob) => void }[] = [];
  let changedHere = false;
  const clashNotes: string[] = [];
  // 같은 줄이 여러 번 오면 번호가 큰 것만
  const latest = new Map<string, ServerRow>();
  for (const r of rows) {
    const k = `${r.table}:${r.id}`;
    if ((latest.get(k)?.rev ?? -1) < r.rev) latest.set(k, r);
  }
  for (const [key, row] of latest) {
    const m = marks.get(key);
    if (m && m.rev >= row.rev) continue; // 이미 가진 것
    const theirs: Content = { data: row.data, ...(row.table === "projects" ? { settings: row.settings ?? {} } : {}), ...(row.table === "items" ? { links: row.links ?? [] } : {}), deleted: row.deleted };
    const mine = mineNow.get(key);
    let content = theirs;
    if (mine && (!m || stable(mine.content) !== m.base) && stable(mine.content) !== stable(theirs)) {
      // 둘 다 바뀌었어요: 세 갈래로 (처음 맞추는 줄이면 기준본 없이)
      const base = m ? (JSON.parse(m.base) as Content) : undefined;
      const r = merge3(base as unknown as Json | undefined, mine.content as unknown as Json, theirs as unknown as Json);
      content = r.value as unknown as Content;
      if (content.data && typeof content.data === "object" && !Array.isArray(content.data) && typeof mine.content.data === "object" && typeof theirs.data === "object")
        content = { ...content, data: keepEdited(base?.data, mine.content.data as Record<string, Json>, theirs.data as Record<string, Json>, content.data as Record<string, Json>) };
      content.deleted = !!(content.data as { deletedAt?: unknown })?.deletedAt || (theirs.deleted && mine.content.deleted);
      if (r.clashes.length && row.table === "items") {
        // 같은 글을 둘 다 고쳤어요 → 서버 것을 두고, 내 것은 '충돌 사본' 자료로 남겨요
        const p = all.picks.find((x) => x.id === row.id);
        if (p) {
          const copy: Pick = { ...p, id: crypto.randomUUID(), memo: `${p.memo ?? ""}`.trim(), title: `${p.title || p.fileName || "자료"} (이 기기에서 고친 것)`, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
          out.picks.push(copy);
          clashNotes.push(copy.title ?? "자료");
        }
      } else if (r.clashes.length) clashNotes.push(row.table === "projects" ? "프로젝트 정보" : row.table === "boards" ? "보드" : "설정");
      changedHere = changedHere || stable(content) !== stable(theirs);
    } else if (!mine && m && !row.deleted && localHas(all, row)) {
      // 이 기기에서는 이 기기에만으로 돌린 것 → 서버 것은 받지 않아요
      continue;
    }
    out.marks.push({ key, rev: row.rev, base: stable(theirs), files: Object.fromEntries(Object.entries(row.files ?? {}).map(([k, f]) => [k, JSON.stringify({ size: f.size, sum: f.sum, path: f.path, type: f.type } satisfies FileMark)])) });
    const had = fileMarks(m);
    const wantFile = (k: string, cur: Blob | null | undefined, set: (b: Blob) => void) => {
      const f = row.files?.[k];
      if (!f) return;
      if (cur && had[k]?.sum === f.sum) return; // 이미 같은 파일
      need.push({ path: f.path, set: (b) => set(new Blob([b], { type: f.type || b.type })) });
    };
    const data = (content.data ?? {}) as Record<string, unknown>;
    if (row.table === "projects") {
      const local = all.drawers.find((d) => d.id === row.id);
      if (data.cloudOff) {
        modes[row.id] = "local"; // 다른 기기에서 '이 기기에만'으로 돌렸어요: 지우지 않고 여기서도 이 기기에만
        continue;
      }
      const d = { ...(local ?? {}), ...data, labelPhoto: local?.labelPhoto ?? null, cardPhoto: local?.cardPhoto ?? null } as Drawer;
      delete (d as unknown as Record<string, unknown>).cloudOff;
      if (content.deleted && !d.deletedAt) d.deletedAt = new Date().toISOString();
      if (local && modes[row.id] === undefined) modes[row.id] = "cloud";
      out.drawers.push(d);
      for (const [k, v] of Object.entries((content.settings ?? {}) as Record<string, unknown>)) out.settings[k] = v;
      wantFile("labelPhoto", local?.labelPhoto, (b) => (d.labelPhoto = b));
      wantFile("cardPhoto", local?.cardPhoto, (b) => (d.cardPhoto = b));
    } else if (row.table === "items") {
      const local = all.picks.find((p) => p.id === row.id);
      const cloudHere = new Set(all.drawers.filter((d) => modeOf(d, modes) === "cloud").map((d) => d.id));
      const stay = (local?.drawerIds ?? []).filter((id) => !cloudHere.has(id)); // 이 기기에만 있는 프로젝트 연결은 그대로
      const links = (content.links ?? []) as string[];
      const p = { ...(local ?? {}), ...data, drawerIds: [...new Set([...links, ...stay])], thumb: local?.thumb ?? null, image: local?.image ?? null, file: local?.file ?? null } as Pick;
      if (content.deleted && !p.deletedAt && !stay.length) p.deletedAt = new Date().toISOString();
      out.picks.push(p);
      wantFile("thumb", local?.thumb, (b) => (p.thumb = b));
      wantFile("image", local?.image, (b) => (p.image = b));
      wantFile("file", local?.file, (b) => (p.file = b));
    } else if (row.table === "boards") {
      out.boards.push({ ...(data as unknown as Board), drawerId: row.id });
    } else if (row.table === "assets") {
      const local = all.assets.find((a) => a.id === row.id);
      const a = { ...(local ?? {}), ...data, blob: local?.blob } as Asset;
      out.assets.push(a);
      wantFile("blob", local?.blob, (b) => (a.blob = b));
    } else out.settings[row.id] = content.data;
  }
  // 사진 · 파일 받기 (서버가 허락한 잠깐 주소로)
  for (let i = 0; i < need.length; i += 30) {
    const part = need.slice(i, i + 30);
    const { downloads } = await ask<{ downloads: { path: string; url: string | null }[] }>("/api/cloud/files", { get: part.map((n) => n.path) });
    await Promise.all(
      part.map(async (n) => {
        const url = downloads.find((d) => d.path === n.path)?.url;
        if (!url) return;
        const res = await fetch(url);
        if (res.ok) n.set(await res.blob());
      }),
    );
  }
  out.assets = out.assets.filter((a) => a.blob instanceof Blob); // 파일을 못 받은 스티커는 다음에
  out.settings[MODES] = modes;
  await writeSynced(out);
  if (clashNotes.length) put({ note: `두 기기에서 함께 고친 것이 있어서 둘 다 남겼어요: ${[...new Set(clashNotes)].slice(0, 3).join(", ")}` });
  return changedHere;
}

const localHas = (all: Everything, row: ServerRow) =>
  row.table === "projects" ? all.drawers.some((d) => d.id === row.id) : row.table === "items" ? all.picks.some((p) => p.id === row.id) : false;

export const clearNote = () => put({ note: "" });
export { TABLES };
