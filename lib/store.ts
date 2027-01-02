// 리픽 저장 창구 (decisions D21)
// 브라우저 저장소(IndexedDB)는 이 파일에서만 열어요. 화면(app/, components/)은 여기 함수만 불러요.
// 3주차에는 이 파일 안쪽에만 서버(Supabase) 연동을 더해요.

import { cleanWords } from "./projectWords";
import { fillRoles } from "./fonts";
import { BOARD_MAX, FIRST_NAME, boardKey, countBoards, freeName, splitKey, tabsOf, type BoardTab } from "./boards";
import type { Asset, CheckLine, Board, MoreBoard, ConfirmState, BoardItem, DecorPreset, Drawer, Kit, PenStyle, Pick, Profile, RoleStyles, SampleOrigin, Schedule, StampStyle, Talk, TextStyle, TidyBy, TidyMark } from "./types";
import { CHANGES_MAX, CHANGE_LEN, CHECK_BY_LEN, MEMO_MAX, NOTE_MAX, PEOPLE_MAX, TOPIC_MAX, isDone, isEmail } from "./types";
import { asideBackup, copyBackup, copyName, findSame, labelOf, mergeBackup, packChecked, readBackup, safeCopy, readBoardFile, type BoardFile, stackBoards, swapIds, type BackupFile, type Kept, type RestoreCount } from "./backup";
import type { Period } from "./period";
import { siteNameOf, toPickableUrl, urlKey } from "./url";
import { cleanContacts, cleanShares } from "./contacts";

const DB_NAME = "repick";
const DB_VERSION = 3; // 2: 🗺️ boards 칸 (D38) · 3: 내 스티커 · 글꼴 assets 칸 (D100)
export const SCHEMA_VERSION = 3; // 형식 번호 (slices S1 · 2 = 보드 포함, D38 · 3 = 내 스티커 · 글꼴 포함, D100)

const DRAWER_COLORS = [
  "#4F7CFF",
  "#FF7A59",
  "#22B07D",
  "#F5B800",
  "#A86BFF",
  "#FF5FA2",
  "#2BB5C9",
  "#8C8C8C",
];

/** 🎨 기본 제공 팔레트 (D134 · 처음 용도와 색 [가정]). 새 프로젝트 색도 여기서 차례로 골라요 (D178) */
export const DEFAULT_USE_PALETTES: Palette[] = [
  { name: "브랜딩", colors: ["#D8E4F8", "#A9C4EE", "#5B86CC", "#314E80"] },
  { name: "포스터", colors: ["#FBE0CF", "#F4BC98", "#E0874F", "#8E3B3B"] },
  { name: "편집 · 책", colors: ["#F1E9DC", "#DCCBB2", "#B39B78", "#6E5C45"] },
  { name: "웹 · 앱", colors: ["#E4DCF6", "#C3B2E8", "#8B72C4", "#503F80"] },
  { name: "패키지", colors: ["#F9DCE8", "#F0B0CB", "#D3709A", "#8A3F62"] },
  { name: "공모전", colors: ["#D6EADB", "#A5D0B0", "#5C9E73", "#34604A"] },
];

/**
 * 🎨 새 프로젝트 색 (D178): 기본 제공 팔레트(고쳤으면 고친 것) 각 줄의 세 번째 색(중간 진하기)을 후보로,
 * 지금 프로젝트들이 가장 적게 쓰는 색부터 · 같으면 팔레트 위 줄부터 골라요. 그래서 지워도 겹치지 않고 골고루 돌아요.
 */
export function nextDrawerColor(uses: Palette[], drawers: Drawer[]): string {
  const picks = [...new Set(uses.map((u) => u.colors[Math.min(2, u.colors.length - 1)]).filter((c): c is string => !!c))];
  if (!picks.length) return DRAWER_COLORS[drawers.length % DRAWER_COLORS.length];
  const used = (c: string) => drawers.filter((d) => d.color.toLowerCase() === c.toLowerCase()).length;
  return picks.reduce((best, c) => (used(c) < used(best) ? c : best), picks[0]);
}

type SettingRow = { key: string; value: unknown };

// ---------- 저장소 열기 ----------

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("이 브라우저는 저장소(IndexedDB)를 쓸 수 없어요."));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("picks")) {
          const picks = db.createObjectStore("picks", { keyPath: "id" });
          picks.createIndex("urlKey", "urlKey", { unique: false });
        }
        if (!db.objectStoreNames.contains("drawers")) {
          db.createObjectStore("drawers", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains("boards")) {
          db.createObjectStore("boards", { keyPath: "drawerId" });
        }
        if (!db.objectStoreNames.contains("assets")) {
          db.createObjectStore("assets", { keyPath: "id" });
        }
        req.transaction
          ?.objectStore("settings")
          .put({ key: "schemaVersion", value: SCHEMA_VERSION } satisfies SettingRow);
      };
      req.onsuccess = () => {
        const db = req.result;
        // 다른 탭이 새 버전으로 열려고 하면 비켜 줘요 (다음 부를 때 다시 열어요)
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        reject(req.error);
      };
    });
  }
  return dbPromise;
}

function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function finished(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// ---------- 바뀌면 알려 주기 ----------

let bus: EventTarget | null = null;
function getBus() {
  if (!bus) bus = new EventTarget();
  return bus;
}

/** 픽·드로어가 바뀌면 cb를 불러요. 돌려받은 함수를 부르면 그만 들어요. */
export function onStoreChange(cb: () => void): () => void {
  const b = getBus();
  b.addEventListener("change", cb);
  return () => b.removeEventListener("change", cb);
}

let hush = 0; // ⚡ 큰 일(예시 만들기) 중에는 알림을 1초에 한 번으로 모아요 — 저장할 때마다 화면 전체를 다시 읽지 않게 (처음 로딩)
let held: ReturnType<typeof setTimeout> | undefined;
function emitChange() {
  if (hush > 0) {
    held ??= setTimeout(() => {
      held = undefined;
      getBus().dispatchEvent(new Event("change"));
    }, 1000);
    return;
  }
  getBus().dispatchEvent(new Event("change"));
}
/** fn이 도는 동안 바뀜 알림을 모아서 (1초에 한 번) 보내요. 끝나면 바로 한 번 더 */
export async function fewerChanges<T>(fn: () => Promise<T>): Promise<T> {
  hush++;
  try {
    return await fn();
  } finally {
    hush--;
    if (!hush) {
      clearTimeout(held);
      held = undefined;
      getBus().dispatchEvent(new Event("change"));
    }
  }
}

const now = () => new Date().toISOString();

// ---------- 설정 ----------

async function getSetting<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  const row = await done(
    db.transaction("settings").objectStore("settings").get(key) as IDBRequest<SettingRow | undefined>,
  );
  return row?.value as T | undefined;
}

/** 📖 내 사전 (D210): 같은 말 묶음 [["브로셔", "리플렛"], …] */
export async function getMyWords(): Promise<string[][]> {
  return (await getSetting<string[][]>("myWords")) ?? [];
}
export async function saveMyWords(groups: string[][]) {
  await setSetting("myWords", groups.filter((g) => g.length > 1));
}

/** 🙂 내 프로필: 이름 · 그림 (D351). 서버를 연결하면 계정으로 옮겨요 */
export async function getProfile(): Promise<Profile> {
  return (await getSetting<Profile>("profile")) ?? {};
}
export async function saveProfile(part: Profile): Promise<Profile> {
  const next = { ...(await getProfile()), ...part };
  await setSetting("profile", next);
  return next;
}

async function setSetting(key: string, value: unknown) {
  const db = await openDb();
  const tx = db.transaction("settings", "readwrite");
  tx.objectStore("settings").put({ key, value } satisfies SettingRow);
  await finished(tx);
}

/** 마지막으로 쓴 드로어 (다음 픽 때 ✓) */
export function getLastDrawerId() {
  return getSetting<string>("lastDrawerId");
}

/** 첫 저장 때 한 번만 지속 저장소를 요청해요. 거절돼도 그냥 써요 (D10). */
async function requestPersistOnce() {
  try {
    if (await getSetting<boolean>("persistAsked")) return;
    await setSetting("persistAsked", true);
    await navigator.storage?.persist?.();
  } catch {
    // 조용히 넘어가요
  }
}

// ---------- 사파리에서 그림이 사라지지 않게 (D112) ----------
// 사파리는 자료를 다시 저장하면 전에 꺼내 준 그림 · 파일을 지워 버려요 (열어 본 횟수만 적어도).
// 그래서 쓰기 바로 전에 메모리로 옮겨 담고, 벌써 지워졌으면 저장소에서 새로 꺼내요.

type Home = { store: "picks" | "drawers" | "assets"; id: string; field: string };
const homes = new WeakMap<Blob, Home>();
const isSafari = () => typeof navigator !== "undefined" && /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg\/|Android/.test(navigator.userAgent);

const keys = new WeakMap<Blob, string>(); // 어느 브라우저든: 이 그림이 어느 자료의 어느 칸인지 (로딩 %에서 같은 그림을 두 번 세지 않게, D280)

function noteHomes<T extends { id: string }>(store: Home["store"], rows: T[], fields: (keyof T & string)[]): T[] {
  const safari = isSafari();
  for (const row of rows)
    for (const field of fields) {
      const b = row[field];
      if (!(b instanceof Blob)) continue;
      keys.set(b, `${store} ${row.id} ${field}`);
      if (safari) homes.set(b, { store, id: row.id, field });
    }
  return rows;
}
/** 형식만 바꿔 감싼 파일도 원래 자리를 기억하게 */
export function sameHome(from: Blob, to: Blob): Blob {
  const home = homes.get(from);
  if (home) homes.set(to, home);
  return to;
}
/** 저장소에서 꺼낸 그림 · 파일을 안전하게 쓰기. 사파리가 아니면 그대로 돌려줘요 */
/** 저장된 그림이 어느 자료의 어느 칸인지 (다시 읽어서 새 Blob이 와도 같은 이름) — 로딩 %에서 같은 그림을 두 번 세지 않게 (D280) */
export function blobKey(blob: Blob): string | undefined {
  return keys.get(blob);
}

export async function liveBlob(blob: Blob): Promise<Blob> {
  const home = homes.get(blob);
  if (!home) return blob;
  let from = blob;
  for (let i = 0; i < 12; i++) {
    if (i > 1) await new Promise((r) => setTimeout(r, 60 * i)); // 저장이 몰릴 때는 조금씩 더 기다려요 (다 합쳐 약 4초)
    try {
      return new Blob([await from.arrayBuffer()], { type: blob.type });
    } catch {
      const db = await openDb();
      const row = (await done(db.transaction(home.store).objectStore(home.store).get(home.id))) as Record<string, unknown> | undefined;
      const next = row?.[home.field];
      if (!(next instanceof Blob)) break;
      from = next;
    }
  }
  return blob;
}

/**
 * 자료를 고쳐 다시 저장하기 전에 (D130). 사파리는 화면이 그림을 읽는 중에 같은 자료를 다시 저장하면
 * 저장이 취소되면서 원래 그림까지 사라질 수 있어요. 그래서 먼저 메모리로 옮겨 두고, 저장할 때 그것을 넣어요.
 * 사파리가 아니면 아무것도 하지 않아요. ids를 안 주면 모두.
 */
async function holdFiles(store: Home["store"], ids?: string[]): Promise<<T extends { id: string }>(row: T) => T> {
  if (!isSafari()) return (row) => row;
  const db = await openDb();
  const from = db.transaction(store).objectStore(store);
  type Row = { id: string } & Record<string, unknown>;
  const rows = ids ? ((await Promise.all(ids.map((id) => done(from.get(id))))) as (Row | undefined)[]) : ((await done(from.getAll())) as Row[]);
  const held = new Map<string, Blob>();
  for (const row of rows)
    for (const field of ["thumb", "image", "file", "labelPhoto", "cardPhoto", "blob"]) {
      const b = row?.[field];
      if (!row || !(b instanceof Blob)) continue;
      homes.set(b, { store, id: row.id, field });
      held.set(`${row.id} ${field}`, await liveBlob(b));
    }
  return (row) => {
    const next: Record<string, unknown> = { ...row };
    for (const field of Object.keys(next)) {
      const mine = held.get(`${row.id} ${field}`);
      const b = next[field];
      if (mine && b instanceof Blob && b.size === mine.size && b.type === mine.type) next[field] = mine; // 그사이 바뀐 그림이면 새것 그대로
    }
    return next as typeof row;
  };
}

// ---------- 드로어 ----------

export async function listDrawers(): Promise<Drawer[]> {
  const db = await openDb();
  const all = await done(db.transaction("drawers").objectStore("drawers").getAll() as IDBRequest<Drawer[]>);
  return noteHomes("drawers", all.filter((d) => !d.deletedAt), ["labelPhoto", "cardPhoto"]).sort((a, b) => a.order - b.order);
}

/** 새 드로어를 만들어요. 같은 이름이 이미 있으면 그걸 돌려줘요. */
/** forSample = 예시를 만들 때: 이름이 같은 내 프로젝트(백업에서 불러온 예시 등)에 섞지 않고 새로 만들어요 (D397) */
export async function createDrawer(rawName: string, forSample = false): Promise<Drawer> {
  const name = rawName.trim().slice(0, 40);
  if (!name) throw new Error("프로젝트 이름을 적어 주세요.");
  const drawers = await listDrawers();
  const same = drawers.find((d) => d.name.toLowerCase() === name.toLowerCase() && (!forSample || !!d.sample));
  if (same) return same;

  const t = now();
  const drawer: Drawer = {
    id: crypto.randomUUID(),
    name,
    color: nextDrawerColor((await getUsePalettes()) ?? DEFAULT_USE_PALETTES, drawers),
    order: drawers.length,
    createdAt: t,
    updatedAt: t,
    deletedAt: null,
  };
  const db = await openDb();
  const tx = db.transaction("drawers", "readwrite");
  tx.objectStore("drawers").add(drawer);
  await finished(tx);
  emitChange();
  return drawer;
}

/** ✏️ 프로젝트 이름 바꾸기 (S13 · D97). 같은 이름이 이미 있으면 false */
export async function renameDrawer(id: string, rawName: string): Promise<boolean> {
  const name = rawName.trim().slice(0, 40);
  if (!name) return false;
  if ((await listDrawers()).some((d) => d.id !== id && d.name.toLowerCase() === name.toLowerCase())) return false;
  await patchDrawer(id, { name });
  return true;
}

/** 🗑️ 프로젝트만 지우기 (S13 · D97). 안의 자료 · 보드 · 일정은 건드리지 않아서 그대로 되돌릴 수 있어요 */
export const deleteDrawer = (id: string) => patchDrawer(id, { deletedAt: now() });
export const restoreDrawer = (id: string) => patchDrawer(id, { deletedAt: null });

async function patchDrawer(id: string, patch: Partial<Drawer>): Promise<void> {
  const safe = await holdFiles("drawers", [id]);
  const db = await openDb();
  const tx = db.transaction("drawers", "readwrite");
  const store = tx.objectStore("drawers");
  const d = (await done(store.get(id))) as Drawer | undefined;
  if (d) store.put(safe({ ...d, ...patch, updatedAt: now() } satisfies Drawer));
  await finished(tx);
  emitChange();
}

/**
 * ☑ 여러 자료를 프로젝트에 넣기(add) · 빼기(drop) · 들어 있던 곳을 모두 비우기(only, D145) (S29 · D98). 복사하지 않고 "어디에 있나"만 바꿔요.
 * 돌려받은 것(바꾸기 전 모습)을 putBackDrawers에 주면 되돌려요.
 */
export async function movePicks(ids: string[], to: { add?: string; drop?: string; only?: boolean }): Promise<Map<string, string[]>> {
  const safe = await holdFiles("picks", ids);
  const safeDrawer = await holdFiles("drawers", to.add ? [to.add] : []);
  const db = await openDb();
  const tx = db.transaction(["picks", "drawers"], "readwrite");
  const drawers = tx.objectStore("drawers");
  const live = new Set(((await done(drawers.getAll())) as Drawer[]).filter((d) => !d.deletedAt).map((d) => d.id));
  const store = tx.objectStore("picks");
  const was = new Map<string, string[]>();
  const t = now();
  for (const id of ids) {
    const p = (await done(store.get(id))) as Pick | undefined;
    if (!p || p.deletedAt) continue;
    was.set(id, p.drawerIds);
    const next = p.drawerIds.filter((d) => !to.only && live.has(d) && d !== to.drop && d !== to.add); // 지운 프로젝트 자리는 정리해요
    store.put(safe({ ...p, drawerIds: to.add ? [...next, to.add] : next, updatedAt: t } satisfies Pick));
  }
  if (to.add) {
    const d = (await done(drawers.get(to.add))) as Drawer | undefined;
    if (d) drawers.put(safeDrawer({ ...d, lastUsedAt: t } satisfies Drawer));
  }
  await finished(tx);
  emitChange();
  return was;
}

/** 📂 담을 자료와 그것을 고른 프로젝트. from = null이면 어느 프로젝트에도 없던 자료(미지정) */
export type Bring = { id: string; from: string | null };
/** 새 프로젝트(papersOf = 보드 · 일정 · 정보까지 가져올, 통째로 고른 프로젝트들) 또는 있는 프로젝트 */
export type BringTo = { name: string; papersOf?: string[] } | { id: string };
export type Brought = { drawer: Drawer; isNew: boolean; made: string[]; moved: Map<string, string[]> };

/**
 * 📂 필요한 자료 담기 (D131). 자료를 새로 만들어서, 복사본을 고쳐도 원본은 그대로예요.
 * - 여러 프로젝트에서 왔거나 있는 프로젝트에 넣으면, 자료마다 원래 프로젝트 이름(fromName)을 적어 둬요 → 제목으로 나와요
 * - 미지정 자료는 복사하지 않고 그대로 넣어요 (복사하면 미지정에 똑같은 것이 남아서)
 * 한 묶음으로 저장해서 중간에 멈추면 하나도 안 바뀌어요. 돌려받은 것을 undoBring에 주면 되돌려요.
 */
export async function bringPicks(items: Bring[], dest: BringTo): Promise<Brought> {
  const papersOf = "name" in dest ? (dest.papersOf ?? []) : [];
  const sources = [...new Set([...items.flatMap((x) => x.from ?? []), ...papersOf])];
  const safe = await holdFiles("picks", items.map((x) => x.id));
  const safeDrawer = await holdFiles("drawers", "id" in dest ? [dest.id, ...sources] : sources);
  const db = await openDb();
  const tx = db.transaction(["picks", "drawers", "boards", "settings"], "readwrite");
  const end = finished(tx);
  const store = tx.objectStore("picks");
  const setting = async (key: string) => ((await done(tx.objectStore("settings").get(key))) as SettingRow | undefined)?.value;
  try {
    const all = (await done(tx.objectStore("drawers").getAll())) as Drawer[];
    const live = all.filter((d) => !d.deletedAt);
    const had = "id" in dest ? live.find((d) => d.id === dest.id) : undefined;
    if ("id" in dest && !had) throw new Error("넣을 프로젝트가 없어요.");
    if (isDone(had)) throw new Error("완료한 프로젝트예요."); // 화면에서 먼저 물어요 (askIfDone, D132)
    const from = sources.flatMap((id) => live.find((d) => d.id === id) ?? []);
    const titled = !!had || from.length > 1; // 원래 이름을 제목으로 달까요?
    const id = had?.id ?? crypto.randomUUID();
    const t = now();
    const to = new Map(from.map((d) => [d.id, id])); // 원본 id → 복사본 id

    // 일정: 일마다 새 id. 여러 프로젝트를 합칠 때는 일 이름 앞에 원래 프로젝트 이름을 붙여요
    const plan: Schedule = { tasks: [], days: {} };
    const newAuto = (key: string) => key.replace(/^[^:]+/, (t) => to.get(t) ?? t); // 자동 할 일은 일 번호를 따라가요 (D156)
    for (const d of from.filter((x) => papersOf.includes(x.id))) {
      const s = (await setting(`schedule:${d.id}`)) as Schedule | undefined;
      for (const task of s?.tasks ?? []) {
        to.set(task.id, crypto.randomUUID());
        plan.tasks.push({ ...task, id: to.get(task.id)!, name: titled ? `${d.name} · ${task.name}` : task.name });
      }
      for (const [day, list] of Object.entries(s?.days ?? {})) plan.days[day] = [...(plan.days[day] ?? []), ...list.map((c) => ({ ...c, id: crypto.randomUUID(), ...(c.taskId ? { taskId: to.get(c.taskId) } : {}), ...(c.auto ? { auto: newAuto(c.auto) } : {}) }))];
      if (s?.skip) plan.skip = [...(plan.skip ?? []), ...s.skip.map(newAuto)];
      if (s?.noAuto) plan.noAuto = true;
      if (s?.works?.length) plan.works = [...new Set([...(plan.works ?? []), ...s.works])]; // 직접 만든 업무 (D385)
    }

    const copies: Pick[] = [];
    const moved = new Map<string, string[]>();
    for (const item of items) {
      const p = (await done(store.get(item.id))) as Pick | undefined;
      if (!p || p.deletedAt) continue;
      const source = from.find((d) => d.id === item.from);
      if (!source) {
        moved.set(p.id, p.drawerIds);
        store.put(safe({ ...p, drawerIds: [...p.drawerIds.filter((d) => live.some((x) => x.id === d)), id], updatedAt: t } satisfies Pick));
        continue;
      }
      to.set(p.id, crypto.randomUUID());
      copies.push({ ...safe(p), id: to.get(p.id)!, drawerIds: [id], taskId: (p.taskId && to.get(p.taskId)) || null, openCount: 0, lastOpenedAt: null, updatedAt: t, fromPick: p.id, ...(titled ? { fromName: source.name } : {}) });
    }
    for (const copy of copies) store.put(copy);

    let drawer: Drawer;
    if ("id" in dest) drawer = safeDrawer({ ...had!, lastUsedAt: t });
    else {
      const names = new Set(live.map((d) => d.name.toLowerCase()));
      const want = dest.name.trim().slice(0, 40) || "새 프로젝트";
      let name = from.some((d) => d.name.toLowerCase() === want.toLowerCase()) ? copyName(want, names) : want; // 같은 프로젝트를 복사하면 "복사본-1" (D142)
      for (let i = 2; names.has(name.toLowerCase()); i++) name = `${want.slice(0, 40 - ` ${i}`.length)} ${i}`;
      const uses = ((await setting("usePalettes")) as Palette[] | undefined) ?? DEFAULT_USE_PALETTES; // 같은 묶음(tx) 안에서 읽어요
      const base = { id, name, color: nextDrawerColor(uses, live), order: Math.max(-1, ...all.map((d) => d.order)) + 1, createdAt: t, updatedAt: t, deletedAt: null, lastUsedAt: t };
      const only = from.length === 1 && papersOf.length ? from[0] : null; // 하나를 통째로 가져올 때만 기간 · 담당자도
      const swap = (x?: string | null) => (x && to.get(x)) || null;
      drawer = only ? { ...safeDrawer(only), ...base, pinnedAt: null, sample: undefined, coverPickId: swap(only.coverPickId), labelPickId: swap(only.labelPickId) } : base;
    }
    tx.objectStore("drawers").put(drawer);

    // 보드: 원래 이름을 큰 글로 달고 그 아래에. 아직 안 꾸민 보드라면 보드가 알아서 놓아요
    const parts: Parameters<typeof stackBoards>[0] = [];
    const mine = had ? ((await done(tx.objectStore("boards").get(id))) as Board | undefined) : undefined;
    let roles: unknown;
    if (!had || mine?.items.length || mine?.more?.length)
      for (const d of from) {
        const saved = papersOf.includes(d.id) ? ((await done(tx.objectStore("boards").get(d.id))) as Board | undefined) : undefined;
        const board = swapIds({ ...(saved ?? { drawerId: d.id, items: [], updatedAt: t }), items: (saved?.items ?? []).filter((it) => it.type !== "pick" || to.has(it.pickId)) }, to);
        const placed = new Set(board.items.map((it) => (it.type === "pick" ? it.pickId : "")));
        const rest = titled ? copies.filter((p) => p.fromName === d.name && !placed.has(p.id)) : [];
        if (board.items.length || board.comments?.length || board.more?.length || rest.length) parts.push({ name: titled ? d.name : "", board, rest });
        if (saved) roles ??= await setting(`textRoles:${d.id}`);
      }
    if (parts.length) tx.objectStore("boards").put(stackBoards(parts, id, mine));
    if (plan.tasks.length || Object.keys(plan.days).length || plan.works) tx.objectStore("settings").put({ key: `schedule:${id}`, value: plan } satisfies SettingRow);
    if (roles) tx.objectStore("settings").put({ key: `textRoles:${id}`, value: roles } satisfies SettingRow);
    await end;
    emitChange();
    return { drawer, isNew: !had, made: copies.map((p) => p.id), moved };
  } catch (e) {
    end.catch(() => {});
    try {
      tx.abort();
    } catch {
      // 이미 멈췄어요
    }
    throw await whyFailed(e, tx);
  }
}

/** ↺ 담기 되돌리기: 복사본은 지우고, 미지정이던 자료는 미지정으로. 원본은 처음부터 안 바뀌었어요 */
export async function undoBring(b: Brought): Promise<void> {
  if (b.isNew) await deleteDrawer(b.drawer.id);
  if (b.moved.size) await putBackDrawers(b.moved);
  if (b.made.length) await deletePicks(b.made);
}

export async function putBackDrawers(was: Map<string, string[]>): Promise<void> {
  const safe = await holdFiles("picks", [...was.keys()]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const t = now();
  for (const [id, drawerIds] of was) {
    const p = (await done(store.get(id))) as Pick | undefined;
    if (p) store.put(safe({ ...p, drawerIds, updatedAt: t } satisfies Pick));
  }
  await finished(tx);
  emitChange();
}

// ---------- 픽 ----------

/** 지우지 않은 픽, 최근 것부터 */
export async function listPicks(): Promise<Pick[]> {
  const db = await openDb();
  const all = await done(db.transaction("picks").objectStore("picks").getAll() as IDBRequest<Pick[]>);
  return noteHomes("picks", all.filter((p) => !p.deletedAt), ["thumb", "image", "file"]).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * 이미 있는 픽 찾기 (slices S8 · decisions D3 · D4)
 * 링크는 맞춘 주소(urlKey), 캡처는 이미지 지문(imageHash)이 같으면 같은 픽이에요.
 */
export async function findDuplicates(
  target: { kind: "link"; url: string } | { kind: "image"; imageHash: string },
): Promise<Pick[]> {
  const db = await openDb();
  const store = db.transaction("picks").objectStore("picks");
  const found =
    target.kind === "link"
      ? await done(store.index("urlKey").getAll(urlKey(target.url)) as IDBRequest<Pick[]>)
      : (await done(store.getAll() as IDBRequest<Pick[]>)).filter((p) => p.imageHash === target.imageHash);
  return found
    .filter((p) => !p.deletedAt && p.kind === target.kind)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** 저장 공간이 꽉 찼을 때 (S7). 화면에서 백업 안내를 보여 줘요. */
export class StorageFullError extends Error {
  constructor() {
    super("저장 공간이 부족해요.");
    this.name = "StorageFullError";
  }
}

/** 🕶️ 사파리 시크릿 창처럼 글은 저장되는데 사진 · 파일은 막힌 곳 (D104) */
export class FilesBlockedError extends Error {
  constructor() {
    super("시크릿(개인정보 보호) 창에서는 사진 · 파일을 저장할 수 없어요. 보통 창에서 열어 주세요.");
    this.name = "FilesBlockedError";
  }
}

let filesOk: Promise<boolean> | null = null;
/**
 * 사진 · 파일을 저장할 수 있나요? (사파리 시크릿 창은 안 돼요) 한 번만 물어보고 기억해요.
 * ⚠️ 꼭 따로 떨어진 저장소에서 해요: 사파리는 같은 저장소에서 파일을 넣었다 바로 빼면
 *    다음에 저장하는 그림과 자리를 헷갈려서 그림이 망가져요 (2026-12-13 확인)
 */
export function canKeepFiles(): Promise<boolean> {
  if (!isSafari()) return Promise.resolve(true);
  filesOk ??= new Promise<boolean>((resolve) => {
    const NAME = "repick-check";
    const ask = indexedDB.open(NAME, 1);
    ask.onupgradeneeded = () => ask.result.createObjectStore("s");
    ask.onerror = () => resolve(true); // 저장소를 못 연 건 다른 문제예요
    ask.onsuccess = () => {
      const db = ask.result;
      const end = (ok: boolean) => {
        db.close();
        indexedDB.deleteDatabase(NAME);
        resolve(ok);
      };
      try {
        const tx = db.transaction("s", "readwrite");
        tx.oncomplete = () => end(true);
        tx.onabort = () => end(false);
        tx.objectStore("s").put(new Blob(["1"]), "a");
      } catch {
        end(false);
      }
    };
  });
  return filesOk;
}

/** 저장 실패를 쉬운 까닭으로 바꿔요 */
async function whyFailed(e: unknown, tx?: IDBTransaction): Promise<unknown> {
  if (isQuotaError(e) || isQuotaError(tx?.error)) return new StorageFullError();
  return (await canKeepFiles()) ? e : new FilesBlockedError();
}

function isQuotaError(e: unknown) {
  return e instanceof DOMException && (e.name === "QuotaExceededError" || e.code === 22);
}

type PickExtra = { stage?: Pick["stage"]; topic?: string; taskId?: string | null }; // 🏷️ D53
export type PickInput = PickExtra &
  (
  | { kind: "link"; url: string; memo?: string; drawerId: string }
  | {
      kind: "image";
      image: Blob;
      thumb: Blob;
      imageHash: string;
      lookHash?: string;
      width: number;
      height: number;
      memo?: string;
      sourceUrl?: string; // 🔗 웹에서 끌어온 사진의 주소 (D405)
      drawerId: string;
    }
  | { kind: "file"; file: Blob; fileName: string; memo?: string; drawerId: string; thumb?: Blob | null; pageCount?: number; docText?: string } // 📄 서류 (D60 · D61 PDF 첫 쪽 그림)
  );

export async function savePick(input: PickInput): Promise<Pick> {
  const t = now();
  const base = {
    id: crypto.randomUUID(),
    memo: (input.memo ?? "").trim().slice(0, MEMO_MAX),
    drawerIds: [input.drawerId],
    chips: [],
    ...(input.stage && input.stage !== "ref" ? { stage: input.stage } : {}),
    ...(input.topic ? { topic: input.topic.trim().slice(0, TOPIC_MAX) } : {}),
    ...(input.taskId ? { taskId: input.taskId } : {}),
    createdAt: t,
    updatedAt: t,
    deletedAt: null,
  };
  const ext = (n: string) => (n.includes(".") ? n.split(".").pop()!.toUpperCase().slice(0, 6) : "파일");
  const pick: Pick =
    input.kind === "file"
      ? {
          ...base,
          kind: "file",
          url: "",
          urlKey: "",
          siteName: ext(input.fileName),
          title: input.fileName.slice(0, 200),
          thumb: input.thumb ?? null,
          ...(input.thumb ? { thumbPage: 1 } : {}),
          ...(input.pageCount ? { pageCount: input.pageCount } : {}),
          previewAt: t,
          file: input.file,
          fileName: input.fileName.slice(0, 200),
          fileType: input.file.type || "",
          fileSize: input.file.size,
          ...(input.docText !== undefined ? { docText: input.docText.slice(0, 50000) } : {}),
        }
      : input.kind === "link"
      ? {
          ...base,
          kind: "link",
          url: input.url,
          urlKey: urlKey(input.url),
          siteName: siteNameOf(input.url),
          title: "",
          thumb: null,
          previewAt: null,
        }
      : {
          ...base,
          kind: "image",
          url: "",
          urlKey: "",
          siteName: "캡처",
          title: "",
          thumb: input.thumb,
          previewAt: t, // 이미지 픽은 미리보기를 따로 안 가져와요
          image: input.image,
          imageHash: input.imageHash,
          ...(toPickableUrl(input.sourceUrl ?? "") ? { sourceUrl: toPickableUrl(input.sourceUrl!)! } : {}),
          ...(input.lookHash ? { lookHash: input.lookHash } : {}),
          width: input.width,
          height: input.height,
        };
  try {
    const db = await openDb();
    const safeDrawer = await holdFiles("drawers", [input.drawerId]);
    if (isDone((await listDrawers()).find((d) => d.id === input.drawerId))) throw new Error("완료한 프로젝트예요."); // 화면에서 먼저 물어요 (askIfDone, D132)
    const tx = db.transaction(["picks", "settings", "drawers"], "readwrite");
    tx.objectStore("picks").add(pick);
    tx.objectStore("settings").put({ key: "lastDrawerId", value: input.drawerId } satisfies SettingRow);
    // 드로어 칩을 최근에 쓴 순서로 보여 주려고 기록해요 (S1b)
    const drawers = tx.objectStore("drawers");
    const drawer = (await done(drawers.get(input.drawerId))) as Drawer | undefined;
    if (drawer) drawers.put(safeDrawer({ ...drawer, lastUsedAt: t } satisfies Drawer));
    await finished(tx);
  } catch (e) {
    throw input.kind === "link" ? (isQuotaError(e) ? new StorageFullError() : e) : await whyFailed(e); // 조용히 실패하지 않아요
  }
  emitChange();
  void requestPersistOnce();
  return pick;
}

/** 링크 미리보기 결과(제목·썸네일)를 픽에 붙여요 (slices S2). */
export async function setPickPreview(
  id: string,
  preview: { title: string; description?: string; siteName: string; thumb: Blob | null },
): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const pick = (await done(store.get(id))) as Pick | undefined;
  if (!pick) return;
  store.put(safe({
    ...pick,
    title: preview.title || pick.title || "",
    description: preview.description || pick.description || "",
    siteName: preview.siteName || pick.siteName,
    thumb: preview.thumb ?? pick.thumb ?? null,
    previewAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  } satisfies Pick));
  await finished(tx);
  emitChange();
}

/** 📄 PDF 미리보기 그림을 n쪽으로 바꿔요 (D61). 화면이 바뀌었다고 알리지만 순서는 그대로예요 */
export async function setPickThumb(id: string, thumb: Blob, page: number, pageCount?: number): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const pick = (await done(store.get(id))) as Pick | undefined;
  if (!pick) return;
  store.put(safe({ ...pick, thumb, thumbPage: page, ...(pageCount ? { pageCount } : {}) } satisfies Pick));
  await finished(tx);
  emitChange();
}

/** 🔎 문서 속 글자 저장 (D70) — 찾기용 */
export async function setPickDocText(id: string, text: string): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const pick = (await done(store.get(id))) as Pick | undefined;
  if (!pick) return;
  store.put(safe({ ...pick, docText: text.slice(0, 50000) } satisfies Pick));
  await finished(tx);
  emitChange();
}

/** 🪞 캡처 생김새 지문 저장 (D71) — 화면은 안 바뀌어서 알림 없이 */
export async function setPickLookHash(id: string, lookHash: string): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const pick = (await done(store.get(id))) as Pick | undefined;
  if (!pick) return;
  store.put(safe({ ...pick, lookHash } satisfies Pick));
  await finished(tx);
}

/** ⚡ 예시 사진 원본으로 바꾸기 (처음 로딩 · 썸네일 먼저): 처음엔 작은 썸네일로 저장하고, 원본이 오면 그림만 바꿔요.
 *  지운 자료 · 사진이 아닌 자료는 그대로. 순서 · 메모 · 수정 시각은 안 바뀌어요 */
export async function setPickImage(id: string, image: Blob): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const pick = (await done(store.get(id))) as Pick | undefined;
  if (!pick || pick.kind !== "image" || pick.deletedAt) return;
  store.put(safe({ ...pick, image } satisfies Pick));
  await finished(tx);
  emitChange();
}

/** ⚡ 예시에서 아직 못 채운 것 (원본 사진 · 문서). 창을 닫아도 다음에 이어서 채워요 */
export interface SampleRest { key: string; imgs: [pickId: string, file: string][]; docs: boolean }
export async function getSampleRest(drawerId: string): Promise<SampleRest | undefined> {
  return getSetting<SampleRest>(`sampleRest:${drawerId}`);
}
export async function setSampleRest(drawerId: string, rest: SampleRest | null): Promise<void> {
  if (rest) return setSetting(`sampleRest:${drawerId}`, rest);
  const db = await openDb();
  const tx = db.transaction("settings", "readwrite");
  tx.objectStore("settings").delete(`sampleRest:${drawerId}`);
  await finished(tx);
}

/** 🙈 서류 하나 미리보기 가리기 (D67) */
export async function setPickHideLook(id: string, on: boolean): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const pick = (await done(store.get(id))) as Pick | undefined;
  if (!pick) return;
  const { hideLook: _h, ...rest } = pick; // eslint-disable-line @typescript-eslint/no-unused-vars
  store.put(safe({ ...rest, ...(on ? { hideLook: true } : {}), updatedAt: now() } satisfies Pick));
  await finished(tx);
  emitChange();
}

/** 픽을 한 번 눌러 열었을 때 횟수·시간을 기록해요 (slices S3). 목록 순서는 바뀌지 않아요. */
export async function markOpened(id: string): Promise<void> {
  try {
    const safe = await holdFiles("picks", [id]);
    const db = await openDb();
    const tx = db.transaction("picks", "readwrite");
    const store = tx.objectStore("picks");
    const pick = (await done(store.get(id))) as Pick | undefined;
    if (!pick) return;
    store.put(safe({ ...pick, openCount: (pick.openCount ?? 0) + 1, lastOpenedAt: now() } satisfies Pick));
    await finished(tx);
  } catch {
    // 기록 실패는 여는 데 상관없어요
  }
}

// ---------- 메모 고치기 · 지우기 (slices S31 · decisions D7 · D30) ----------

/** 메모 고치기. 비우면 메모 없음으로 저장해요 */
export async function updatePickMemo(id: string, rawMemo: string): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const pick = (await done(store.get(id))) as Pick | undefined;
  if (!pick) return;
  store.put(safe({ ...pick, memo: rawMemo.trim().slice(0, MEMO_MAX), updatedAt: now() } satisfies Pick));
  await finished(tx);
  emitChange();
}

/** 🔗 사진의 원본 링크 달기 · 바꾸기 · 빼기(빈 값) (D405). http · https 주소만 */
export async function updatePickSource(id: string, raw: string): Promise<void> {
  const url = raw.trim() ? toPickableUrl(raw) : null;
  if (raw.trim() && !url) throw new Error("주소가 아니에요.");
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const pick = (await done(store.get(id))) as Pick | undefined;
  if (!pick) return;
  store.put(safe({ ...pick, sourceUrl: url ?? undefined, updatedAt: now() } satisfies Pick));
  await finished(tx);
  emitChange();
}

/** 🏷️ 자료 정보 고치기: 종류 · 주제 · 작업 · 시간 (D53) */
export async function updatePickInfo(
  id: string,
  info: { stage: NonNullable<Pick["stage"]>; topic: string; taskId: string | null; stampAt: string | null },
): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const pick = (await done(store.get(id))) as Pick | undefined;
  if (!pick) return;
  const { stage: _s, topic: _t, taskId: _k, stampAt: _a, ...rest } = pick; // eslint-disable-line @typescript-eslint/no-unused-vars
  const topic = info.topic.trim().slice(0, TOPIC_MAX);
  store.put(safe({
    ...rest,
    ...(info.stage !== "ref" ? { stage: info.stage } : {}),
    ...(topic ? { topic } : {}),
    ...(info.taskId ? { taskId: info.taskId } : {}),
    ...(info.stampAt && info.stampAt !== pick.createdAt ? { stampAt: info.stampAt } : {}),
    updatedAt: now(),
  } satisfies Pick));
  await finished(tx);
  emitChange();
}

/** 📮 받은 수정 요청 저장 (D186). 글이 빈 줄은 빼요 */
export async function updatePickAsks(id: string, lines: CheckLine[]): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const pick = (await done(store.get(id))) as Pick | undefined;
  if (!pick) return;
  const { asks: _a, ...rest } = pick; // eslint-disable-line @typescript-eslint/no-unused-vars
  const cut = (s: string, n: number) => s.trim().slice(0, n);
  const asks = lines
    .map((l) => ({
      id: l.id,
      text: cut(l.text, CHANGE_LEN),
      by: cut(l.by, CHECK_BY_LEN), // 빈 값 = 공란 (D186)
      at: l.at,
      ...(l.due && /^\d{4}-\d{2}-\d{2}$/.test(l.due) ? { due: l.due } : {}),
      ...(l.done ? { done: { by: cut(l.done.by, CHECK_BY_LEN) || "나", at: l.done.at, how: cut(l.done.how, CHANGE_LEN) } } : {}),
    }))
    .filter((l) => l.text)
    .slice(0, CHANGES_MAX);
  store.put(safe({ ...rest, ...(asks.length ? { asks } : {}), updatedAt: now() } satisfies Pick));
  await finished(tx);
  emitChange();
}

/** ✓ 처리 기록에서 직접 쓴 이름들 (다음에 목록에서 고르게, D186) */
export const getCheckNames = () => getSetting<string[]>("checkNames");
export const setCheckNames = (v: string[]) => setSetting("checkNames", v.slice(0, 30));

/** ✓ 처리 기록 꼬리표(누가 · 언제) 숨기기 — 목록 종류마다 따로 (D186) */
export const getHideCheckTags = () => getSetting<Record<string, boolean>>("hideCheckTags");
export const setHideCheckTags = (v: Record<string, boolean>) => setSetting("hideCheckTags", v);

/** ✍️ 바뀐 점 목록 저장 (D55). 빈 줄은 빼요 */
export async function updatePickChanges(id: string, lines: string[]): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const pick = (await done(store.get(id))) as Pick | undefined;
  if (!pick) return;
  const { changes: _c, ...rest } = pick; // eslint-disable-line @typescript-eslint/no-unused-vars
  const changes = lines.map((l) => l.trim().slice(0, CHANGE_LEN)).filter(Boolean).slice(0, CHANGES_MAX);
  store.put(safe({ ...rest, ...(changes.length ? { changes } : {}), updatedAt: now() } satisfies Pick));
  await finished(tx);
  emitChange();
}

/** 🎁 예시 드로어 표시 (D55) */
export async function markSampleDrawer(drawerId: string, building = false): Promise<void> {
  const safe = await holdFiles("drawers", [drawerId]);
  const db = await openDb();
  const tx = db.transaction("drawers", "readwrite");
  const store = tx.objectStore("drawers");
  const d = (await done(store.get(drawerId))) as Drawer | undefined;
  if (d) {
    const { building: _b, ...rest } = d; // eslint-disable-line @typescript-eslint/no-unused-vars
    store.put(safe({ ...rest, sample: true, ...(building ? { building: true } : {}), updatedAt: now() } satisfies Drawer));
  }
  await finished(tx);
  emitChange();
}

/** 🎁 만들다 실패한 예시를 흔적 없이 (D205): 저장 공간이 꽉 찼을 때도 되게 '지움 표시' 대신 정말로 지워요.
 *  '만드는 중'인 예시 드로어와, 그 드로어에만 들어 있는 자료만 지워요. 다른 프로젝트에도 담긴 자료 · 내 프로젝트는 건드리지 않아요 */
export async function purgeBuildingSample(drawerId: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(["drawers", "picks", "boards", "settings"], "readwrite");
  const drawers = tx.objectStore("drawers");
  const d = (await done(drawers.get(drawerId))) as Drawer | undefined;
  if (!d?.sample || !d.building) return;
  const picks = tx.objectStore("picks");
  for (const p of (await done(picks.getAll())) as Pick[]) if (p.drawerIds.length === 1 && p.drawerIds[0] === drawerId) picks.delete(p.id);
  drawers.delete(drawerId);
  tx.objectStore("boards").delete(drawerId);
  tx.objectStore("settings").delete(`schedule:${drawerId}`);
  await finished(tx);
  emitChange();
}

/** 지운 것까지 포함해서 드로어 하나 (예시를 만드는 중에 지웠는지 볼 때) */
export async function peekDrawer(drawerId: string): Promise<Drawer | undefined> {
  const db = await openDb();
  return (await done(db.transaction("drawers").objectStore("drawers").get(drawerId))) as Drawer | undefined;
}

/** 💾 저장 공간 (D205): 쓰는 양 · 쓸 수 있는 양 (브라우저가 모르면 null) */
export async function storageUse(): Promise<{ used: number; quota: number } | null> {
  try {
    const e = await navigator.storage?.estimate?.();
    return e && e.quota ? { used: e.usage ?? 0, quota: e.quota } : null;
  } catch {
    return null;
  }
}

/** 🎁 예시 자료 출처 적기 (D174). 이미 출처가 있는 자료는 건드리지 않아요 */
export async function setPickOrigins(list: { id: string; origin: SampleOrigin }[]): Promise<number> {
  if (!list.length) return 0;
  const safe = await holdFiles("picks", list.map((x) => x.id));
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  let n = 0;
  for (const { id, origin } of list) {
    const p = (await done(store.get(id))) as Pick | undefined;
    if (!p || p.origin) continue;
    store.put(safe({ ...p, origin } satisfies Pick)); // 내가 고친 때(updatedAt)는 그대로
    n++;
  }
  await finished(tx);
  if (n) emitChange();
  return n;
}

/** 🎁 예시 드로어 지우기: 드로어 + 그 드로어에만 있는 사진 + 일정 (D55) */
export async function removeSampleDrawer(drawerId: string): Promise<void> {
  await removeSampleDrawers([drawerId]);
}

/** 🎁 예시 프로젝트 여럿을 한 번에 지워요 (D239). 프로젝트부터 한꺼번에 바로 지우고, 그 안의 자료 정리는 뒤에서.
 * 사파리는 사진 정리가 몇 초 걸려서, 그사이 새로 고침하면 다 취소되거나 뒤의 것이 남았어요 */
export async function removeSampleDrawers(drawerIds: string[]): Promise<void> {
  if (!drawerIds.length) return;
  const safeDrawer = await holdFiles("drawers", drawerIds);
  const db = await openDb();
  const tx = db.transaction(["drawers", "settings"], "readwrite");
  const drawers = tx.objectStore("drawers");
  const t = now();
  const gone: string[] = [];
  for (const id of drawerIds) {
    const d = (await done(drawers.get(id))) as Drawer | undefined;
    if (!d?.sample) continue; // 예시 드로어만 지워요
    drawers.put(safeDrawer({ ...d, deletedAt: t, updatedAt: t } satisfies Drawer));
    tx.objectStore("settings").delete(`schedule:${id}`);
    gone.push(id);
  }
  await finished(tx);
  if (!gone.length) return;
  emitChange();
  // 끊겨도 다음에 열 때 마저 해요 (finishSampleRemovals)
  await clearSamplePicks(gone, t);
}

/** 지운 예시 프로젝트에 남은 자료를 빼요. 다른 프로젝트에도 있으면 그 자료는 남아요 */
async function clearSamplePicks(drawerIds: string[], t = now()): Promise<void> {
  const gone = new Set(drawerIds);
  const left = (await listPicks()).filter((p) => p.drawerIds.some((id) => gone.has(id))).map((p) => p.id);
  if (!left.length) return;
  const safe = await holdFiles("picks", left);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const picks = tx.objectStore("picks");
  for (const id of left) {
    const p = (await done(picks.get(id))) as Pick | undefined;
    if (!p) continue;
    const rest = p.drawerIds.filter((x) => !gone.has(x));
    picks.put(safe({ ...p, drawerIds: rest, ...(rest.length ? {} : { deletedAt: t }), updatedAt: t } satisfies Pick));
  }
  await finished(tx);
  emitChange();
}

/** 🎁 지우다 끊긴 예시 마저 정리 (D239): 지운 예시 프로젝트에 아직 들어 있는 자료를 빼요 */
export async function finishSampleRemovals(): Promise<void> {
  const db = await openDb();
  const all = (await done(db.transaction("drawers").objectStore("drawers").getAll())) as Drawer[];
  const ids = all.filter((d) => d.sample && d.deletedAt).map((d) => d.id);
  if (ids.length) await clearSamplePicks(ids);
}

/** ⭐ 최종본 확정: 같은 묶음(ids) 중 하나만. approvedId = null이면 모두 풀기 (D54) */
/** 🏷️ 최종본 버전 이름 (D197). 빈 값이면 다시 "작업 vN" */
/** 🎀 노트 꾸미기 (D294): 테이프 모양 · 색. 모양 "none"은 떼기 */
/** 🎀 노트 꾸미기 (D294 · D295 · D296): 꾸밈 종류 · 모양 · 색 · 위치를 한 번에 바꿔요 (값이 없으면 기본값) */
export async function setPickDecor(
  id: string,
  fields: { noTape?: boolean; tapeShape?: Pick["tapeShape"]; tapePattern?: Pick["tapePattern"]; tapeColor?: string; decorPlace?: Pick["decorPlace"]; decorSide?: Pick["decorSide"]; decorCorners?: Pick["decorCorners"]; decorAt?: Pick["decorAt"]; decorScale?: number; decorTurn?: number; decorFlipX?: boolean; decorFlipY?: boolean },
): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const p = (await done(store.get(id))) as Pick | undefined;
  if (p) {
    const { noTape: _t, tapeShape: _s, tapeColor: _c, tapePattern: _p, decorPlace: _a, decorSide: _b, decorCorners: _d, decorAt: _e, decorScale: _f, decorTurn: _g, decorFlipX: _h, decorFlipY: _i, ...rest } = p; // eslint-disable-line @typescript-eslint/no-unused-vars
    const keep = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
    store.put(safe({ ...rest, ...keep, updatedAt: now() } satisfies Pick));
  }
  await finished(tx);
  emitChange();
}

/** 🩹 시안 노트 테이프 붙이기 · 떼기 (D289) */
export async function setPickTape(id: string, on: boolean): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const p = (await done(store.get(id))) as Pick | undefined;
  if (p) {
    const { noTape: _t, ...rest } = p; // eslint-disable-line @typescript-eslint/no-unused-vars
    store.put(safe({ ...rest, ...(on ? {} : { noTape: true }), updatedAt: now() } satisfies Pick));
  }
  await finished(tx);
  emitChange();
}

export async function setPickVerName(id: string, name: string): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const p = (await done(store.get(id))) as Pick | undefined;
  if (p) {
    const { verName: _v, ...rest } = p; // eslint-disable-line @typescript-eslint/no-unused-vars
    const v = name.trim().slice(0, 30);
    store.put(safe({ ...rest, ...(v ? { verName: v } : {}), updatedAt: now() } satisfies Pick));
  }
  await finished(tx);
  emitChange();
}

/** 👁 사진 속 낱말 저장 (D202). 사진 자체는 그대로 */
export async function setPickSeen(id: string, words: string[]): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const p = (await done(store.get(id))) as Pick | undefined;
  if (p) store.put(safe({ ...p, seen: words.slice(0, 12) } satisfies Pick));
  await finished(tx);
  emitChange();
}

/** 🏁 결과물 이름 고치기 (D201). 빈 글이면 지워서 다시 자동으로 */
export async function setPickProduct(id: string, name: string): Promise<void> {
  const safe = await holdFiles("picks", [id]);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const p = (await done(store.get(id))) as Pick | undefined;
  if (p) {
    const { product: _v, ...rest } = p; // eslint-disable-line @typescript-eslint/no-unused-vars
    const v = name.trim().slice(0, 30);
    store.put(safe({ ...rest, ...(v ? { product: v } : {}), updatedAt: now() } satisfies Pick));
  }
  await finished(tx);
  emitChange();
}

/** ⭐ 확정본 켜기 · 끄기 (D54 → D197: 한 작업에 확정본이 여러 개여도 돼요 — 리플렛 앞면 · 뒷면처럼) */
export async function setApproved(ids: string[], on: boolean): Promise<void> {
  const groupIds = ids;
  const safe = await holdFiles("picks", groupIds);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  for (const id of groupIds) {
    const p = (await done(store.get(id))) as Pick | undefined;
    if (!p) continue;
    if (!!p.approved === on) continue;
    const { approved: _a, ...rest } = p; // eslint-disable-line @typescript-eslint/no-unused-vars
    store.put(safe({ ...rest, ...(on ? { approved: true } : {}), updatedAt: now() } satisfies Pick));
  }
  await finished(tx);
  emitChange();
}

/** 📌 레퍼런스 묶음 이름 한 번에 바꾸기 — 이 드로어에서 그 주제인 픽 모두 (D53). 바꾼 픽 id를 돌려줘요.
 *  only = 이 픽들만 (되돌릴 때: 원래 그 주제였던 자료는 안 건드려요, D148) */
export async function renameTopic(drawerId: string, from: string, rawTo: string, only?: string[]): Promise<string[]> {
  const to = rawTo.trim().slice(0, TOPIC_MAX);
  const safe = await holdFiles("picks", (await listPicks()).filter((p) => p.drawerIds.includes(drawerId) && (p.topic ?? "") === from).map((p) => p.id));
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const all = (await done(store.getAll())) as Pick[];
  const t = now();
  const changed: string[] = [];
  for (const p of all) {
    if (p.deletedAt || !p.drawerIds.includes(drawerId) || (p.topic ?? "") !== from || (only && !only.includes(p.id))) continue;
    changed.push(p.id);
    const { topic: _old, ...rest } = p; // eslint-disable-line @typescript-eslint/no-unused-vars
    store.put(safe({ ...rest, ...(to ? { topic: to } : {}), updatedAt: t } satisfies Pick));
  }
  await finished(tx);
  emitChange();
  return changed;
}

async function setDeletedAt(ids: string[], value: string | null) {
  const safe = await holdFiles("picks", ids);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const store = tx.objectStore("picks");
  const t = now();
  for (const id of ids) {
    const pick = (await done(store.get(id))) as Pick | undefined;
    if (pick) store.put(safe({ ...pick, deletedAt: value, updatedAt: t } satisfies Pick));
  }
  await finished(tx);
  emitChange();
}

const UNDO_KEEP = 60_000; // 지운 지 1분이 지나면 비워요. [되돌리기]는 5초라 넉넉해요 (다른 탭에서 지운 것도 이 시간만큼 기다려요)
/** 지운 자료의 껍데기: 언제 지웠는지만 남기고 사진 · 파일 · 글은 모두 비워요 */
const shell = (p: Pick): Pick => ({ id: p.id, kind: p.kind, url: "", urlKey: "", siteName: "", memo: "", drawerIds: [], chips: [], createdAt: p.createdAt, updatedAt: p.updatedAt, deletedAt: p.deletedAt ?? now(), emptied: true });

/** 🧹 지운 지 1분 넘은 자료를 정말로 비워요 (D367): 그래야 저장 공간이 늘어나요. 비운 뒤에는 되돌릴 수 없어요 */
export async function emptyDeleted(): Promise<number> {
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const end = finished(tx);
  const store = tx.objectStore("picks");
  const before = new Date(Date.now() - UNDO_KEEP).toISOString();
  let n = 0;
  for (const p of await done(store.getAll() as IDBRequest<Pick[]>)) {
    if (!p.deletedAt || p.emptied || p.deletedAt > before) continue;
    store.put(shell(p));
    n++;
  }
  await end;
  return n;
}
let emptyLater: ReturnType<typeof setTimeout> | undefined;
const held1min = new Map<string, Pick>(); // 공간이 꽉 차서 바로 비운 자료: [되돌리기]를 위해 이 화면이 잠깐 들고 있어요

/** 픽 지우기: 바로 없애지 않고 지운 시간(deletedAt)을 적어요. 목록·디그·백업에서 빠져요 (D7). 1분 뒤 정말로 비워요 (D367) */
export async function deletePicks(ids: string[]): Promise<void> {
  try {
    await setDeletedAt(ids, now());
  } catch (e) {
    if (!isQuotaError(e)) throw e;
    await deleteWhenFull(ids);
  }
  clearTimeout(emptyLater);
  emptyLater = setTimeout(() => {
    held1min.clear();
    void emptyDeleted().catch(() => {}); // 못 비우면 다음에 열 때 다시 해요
  }, UNDO_KEEP + 1000);
}

/** 꽉 차서 '지움' 표시도 못 적을 때 (D367): 자료를 바로 빼요. 새로 적는 것이 없어서 꽉 찬 때도 돼요 */
async function deleteWhenFull(ids: string[]) {
  const safe = await holdFiles("picks", ids);
  const db = await openDb();
  const tx = db.transaction("picks", "readwrite");
  const end = finished(tx);
  const store = tx.objectStore("picks");
  const rows: Pick[] = [];
  for (const id of ids) {
    const p = (await done(store.get(id))) as Pick | undefined;
    if (!p) continue;
    rows.push(safe(p));
    store.delete(id);
  }
  await end;
  for (const p of rows) held1min.set(p.id, p);
  emitChange();
}

/** [되돌리기] (D30) */
export async function restorePicks(ids: string[]): Promise<void> {
  const mine = ids.flatMap((id) => held1min.get(id) ?? []);
  if (mine.length) {
    const db = await openDb();
    const tx = db.transaction("picks", "readwrite");
    for (const p of mine) tx.objectStore("picks").put({ ...p, deletedAt: null } satisfies Pick);
    await finished(tx);
    for (const p of mine) held1min.delete(p.id);
  }
  await setDeletedAt(ids, null);
}

// ---------- 최근 디그 (S4 · D31-3) ----------

const RECENT_DIGS_MAX = 5;

export async function getRecentDigs(): Promise<string[]> {
  try {
    return (await getSetting<string[]>("recentDigs")) ?? [];
  } catch {
    return [];
  }
}

/** 찾은 말을 최근 디그 맨 앞에 넣어요 (같은 말은 하나만, 5개까지). */
export async function addRecentDig(raw: string): Promise<void> {
  const q = raw.trim().slice(0, 40);
  if (!q) return;
  try {
    const prev = await getRecentDigs();
    const next = [q, ...prev.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, RECENT_DIGS_MAX);
    await setSetting("recentDigs", next);
  } catch {
    // 기록 실패는 찾기에 상관없어요
  }
}

/** 최근 검색어 지우기: 하나 또는 (말을 안 주면) 모두 */
export async function dropRecentDigs(q?: string): Promise<void> {
  try {
    await setSetting("recentDigs", q === undefined ? [] : (await getRecentDigs()).filter((x) => x !== q));
  } catch {
    // 기록 실패는 찾기에 상관없어요
  }
}

// ---------- 드로어별 보기 펼침 (S5) ----------

/** 드로어별 보기에서 [더보기]로 펼친 드로어 id 목록 ("all" = 📚 전체) */
export async function getOpenShelves(): Promise<string[]> {
  try {
    return (await getSetting<string[]>("openShelves")) ?? [];
  } catch {
    return [];
  }
}

export async function setShelfOpen(id: string, open: boolean): Promise<void> {
  try {
    const prev = await getOpenShelves();
    const next = open ? [...new Set([...prev, id])] : prev.filter((x) => x !== id);
    await setSetting("openShelves", next);
  } catch {
    // 기억 못 해도 보기는 돼요
  }
}

// ---------- 백업 (slices S10 · decisions D14) ----------

/** 끝까지 읽어 본 복사본 (못 읽는 파일은 여기서 오류가 나서 백업에서 빼요) */
const copyOf = async (b: Blob) => new Blob([await b.arrayBuffer()], { type: b.type });
const blobToDataUrl = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });

/** 내가 담은 자료 수 (예시 프로젝트에만 든 것은 빼요) — 백업 권유에 써요 (D138) */
/** 🎁 내려받을 자료 중 예시 자료 수 (D174). ids를 주면 그 프로젝트만 — exportBackup과 같은 기준 */
export async function countSamplePicks(only?: string[]): Promise<number> {
  const picks = await listPicks();
  return picks.filter((p) => p.origin && (!only || p.drawerIds.some((d) => only.includes(d)))).length;
}

/** 💾 백업 전에 보여 줄 것 (D206): 무엇이 몇 개 들어가는지 · 대략 크기 · 마지막 백업 */
export type BackupSummary = { drawers: number; images: number; docs: number; links: number; boards: number; schedules: number; samples: number; bytes: number; lastAt: string | null; changed: number; only: { n: number; done: number; at: string | null; inAll: number } | null };
export async function backupSummary(only?: string[]): Promise<BackupSummary> {
  const [picks, drawers, boards, lastAt] = await Promise.all([listPicks(), listDrawers(), openDb().then((db) => done(db.transaction("boards").objectStore("boards").getAll() as IDBRequest<Board[]>)), getSetting<string>("lastBackupAt").catch(() => undefined)]);
  const mine = (id: string) => !only || only.includes(id);
  const ds = drawers.filter((d) => mine(d.id));
  const ps = picks.filter((p) => !only || p.drawerIds.some(mine));
  const scheds = await Promise.all(ds.map((d) => getSetting<{ tasks?: unknown[]; days?: Record<string, unknown[]> }>(`schedule:${d.id}`).catch(() => null)));
  // 📌 고른 프로젝트만의 백업 (D378): 전체 백업 뒤에 만든 프로젝트는 그 백업에 들어 있지 않아요
  const own = only ? ((await getSetting<Record<string, string>>(OWN_BACKUP).catch(() => undefined)) ?? {}) : {};
  const inAll = (d?: Drawer) => (lastAt && d && d.createdAt <= lastAt ? lastAt : "");
  const doneAt = (id: string) => [own[id] ?? "", inAll(ds.find((d) => d.id === id))].sort()[1]; // 둘 중 나중
  const covered = (p: Pick) => (only ? p.drawerIds.filter(mine).map(doneAt).sort()[0] : lastAt) ?? "";
  const ownAt = ds.flatMap((d) => own[d.id] ?? []).sort();
  const size = (b?: Blob | null) => b?.size ?? 0;
  const bytes = ps.reduce((n, p) => n + size(p.image) + size(p.thumb) + size(p.file) + (p.docText?.length ?? 0) + 600, 0) + ds.reduce((n, d) => n + size(d.labelPhoto) + size(d.cardPhoto), 0);
  return {
    drawers: ds.length,
    images: ps.filter((p) => p.kind === "image").length,
    docs: ps.filter((p) => p.kind === "file").length,
    links: ps.filter((p) => p.kind === "link").length,
    boards: countBoards(boards.filter((b) => ds.some((d) => d.id === b.drawerId))),
    schedules: scheds.filter((x) => x && ((x.tasks?.length ?? 0) > 0 || Object.keys(x.days ?? {}).length > 0)).length,
    samples: ps.filter((p) => p.origin).length,
    bytes, // 원본 그대로 담아서 거의 같아요 (D366)
    lastAt: lastAt ?? null,
    changed: ps.filter((p) => !p.origin && (p.updatedAt ?? p.createdAt) > covered(p)).length, // 예시 자료는 빼고 (D240)
    only: only ? { n: ds.length, done: ownAt.length, at: ownAt[0] ?? null, inAll: ds.filter(inAll).length } : null, // 여럿이면 가장 오래된 것
  };
}
const OWN_BACKUP = "projectBackupAt"; // { 프로젝트 id: 때 }
/** ids를 주면 그 프로젝트만, 안 주면 전체 백업으로 적어요 (D378) */
export async function markBackedUp(ids?: string[]): Promise<void> {
  const now = new Date().toISOString();
  try {
    if (!ids) return await setSetting("lastBackupAt", now);
    const own = (await getSetting<Record<string, string>>(OWN_BACKUP)) ?? {};
    await setSetting(OWN_BACKUP, { ...own, ...Object.fromEntries(ids.map((id) => [id, now])) });
  } catch {}
}

export async function countOwnPicks(): Promise<number> {
  const [picks, drawers] = await Promise.all([listPicks(), listDrawers()]);
  const samples = new Set(drawers.filter((d) => d.sample).map((d) => d.id));
  return picks.filter((p) => !p.drawerIds.length || p.drawerIds.some((id) => !samples.has(id))).length;
}

/** 지우지 않은 픽 수 (게스트 표시 · 백업 권유) */
export async function countPicks(): Promise<number> {
  const db = await openDb();
  const all = await done(db.transaction("picks").objectStore("picks").getAll() as IDBRequest<Pick[]>);
  return all.filter((p) => !p.deletedAt).length;
}

/**
 * 📦 리픽 파일(.repick) 하나 만들기: 픽·드로어·설정·이미지를 JSON 하나로 (D14, version 1)
 * only = 고른 프로젝트만 (D142). 그때는 내 팔레트 · 도장 같은 전체 설정은 빼고 그 프로젝트 것만 담아요.
 * 이미지(원본·썸네일)는 원본 그대로 뒤에 붙여요 (D366 · packBackup). 불러오기는 아래 restoreBackup (D94).
 */
/** 백업을 만들다가 [취소]를 눌렀어요 (D379) */
export class BackupStopped extends Error {}
/** 세 번 만들어도 원본과 달라요 (D380). names = 깨진 자료. 이 파일은 내려받지 않아요 */
export class BackupBroken extends Error {
  constructor(readonly names: string[]) {
    super("백업 파일이 원본과 달라요");
  }
}
/** make 만드는 중 · check 원본과 맞는지 보는 중 · again 깨져서 다시 만드는 중. false를 돌려주면 멈춰요 (D379 · D380) */
export type BackupStep = (done: number, total: number, phase: "make" | "check" | "again") => boolean;
const TRIES = 3;

/** 만들고 → 원본과 맞춰 보고 → 다르면 처음부터 다시 (D380). 맞는 파일만 돌려줘요 */
export async function exportBackup(only?: string[], onStep?: BackupStep) {
  for (let t = 1; ; t++) {
    const { data, names, ...made } = await gatherBackup(only, onStep && ((d, n) => onStep(d, n, t > 1 ? "again" : "make")));
    const { blob, list, bad } = await packChecked(data, (d, n) => {
      if (onStep && !onStep(d, n, "check")) throw new BackupStopped();
    });
    if (list && !bad.length) return { ...made, blob, redone: t > 1 };
    if (t === TRIES) throw new BackupBroken([...new Set(bad.map((b) => names.get(b) ?? "파일"))]);
  }
}
async function gatherBackup(only?: string[], onStep?: (done: number, total: number) => boolean): Promise<{ data: Record<string, unknown>; names: Map<Blob, string>; fileName: string; picks: number; drawers: number; failed: { name: string; why: string }[] }> {
  const db = await openDb();
  const tx = db.transaction(["picks", "drawers", "settings", "boards", "assets"]);
  const [picks, drawers, settings, boards, assets] = await Promise.all([
    done(tx.objectStore("picks").getAll() as IDBRequest<Pick[]>),
    done(tx.objectStore("drawers").getAll() as IDBRequest<Drawer[]>),
    done(tx.objectStore("settings").getAll() as IDBRequest<SettingRow[]>),
    done(tx.objectStore("boards").getAll() as IDBRequest<Board[]>),
    done(tx.objectStore("assets").getAll() as IDBRequest<Asset[]>),
  ]);
  const mine = (id: string) => !only || only.includes(id);
  const livePicks = picks
    .filter((p) => !p.deletedAt && (!only || p.drawerIds.some(mine)))
    .map((p) => (only ? { ...p, drawerIds: p.drawerIds.filter(mine) } : p))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const names = new Map<Blob, string>(); // 깨졌을 때 어느 자료인지 말하려고
  /** 못 읽으면 저장소에서 새로 꺼내 다시 읽어요 (D380) */
  const copy = async (b: Blob, from: "picks" | "drawers" | "assets", row: { id: string }, field: string) => {
    const c = await safeCopy(b, async () => ((await done(db.transaction(from).objectStore(from).get(row.id))) as Record<string, Blob> | undefined)?.[field]);
    names.set(c, labelOf(row));
    return c;
  };
  const liveDrawers = await Promise.all(
    drawers
      .filter((d) => !d.deletedAt && mine(d.id))
      .sort((a, b) => a.order - b.order)
      .map(async (d) => ({ ...d, labelPhoto: d.labelPhoto ? await copy(d.labelPhoto, "drawers", d, "labelPhoto") : null, cardPhoto: d.cardPhoto ? await copy(d.cardPhoto, "drawers", d, "cardPhoto") : null })),
  );
  // ⚠️ 못 읽은 파일 (D215): 하나 때문에 백업 전체가 멈추지 않게, 그 파일만 빼고 이름을 모아 알려요
  const failed: { name: string; why: string }[] = [];
  const total = livePicks.reduce((n, p) => n + (p.thumb?.size ?? 0) + (p.image?.size ?? 0) + (p.file?.size ?? 0), 0);
  let kept = 0;
  const step = () => { if (onStep && !onStep(kept, total)) throw new BackupStopped(); };
  step();
  const read = async (b: Blob | null | undefined, p: Pick, what: string, field: "thumb" | "image" | "file") => {
    if (!b) return null;
    kept += b.size; // 못 읽은 것도 지나간 것으로 세요
    try {
      return await copy(b, "picks", p, field);
    } catch {
      failed.push({ name: labelOf(p), why: `${what}을 읽지 못함` });
      return null;
    }
  };
  const outPicks: Pick[] = [];
  for (const p of livePicks) { // 하나씩: 사진이 수백 장이어도 메모리를 한꺼번에 쓰지 않게 (D366)
    outPicks.push({
      ...p,
      thumb: await read(p.thumb, p, "미리보기", "thumb"),
      image: await read(p.image, p, "원본 사진", "image"),
      file: await read(p.file, p, "파일", "file"), // 📄 서류 (D60)
    });
    step();
  }
  const d = new Date();
  const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const liveBoards = boards.filter((b) => liveDrawers.some((d) => d.id === b.drawerId)); // 🗺️ (D38)
  const ofOnly = ({ key, value }: SettingRow): [string, unknown][] => {
    if (only!.some((id) => key.endsWith(`:${id}`))) return [[key, value]]; // schedule:id · textRoles:id · sampleDocs:id
    if (!["shelfSorts", "shelfStages", "docViews", "docVeils"].includes(key)) return [];
    return [[key, Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([id]) => mine(id)))]];
  };
  const settingsOut = Object.fromEntries(only ? settings.flatMap(ofOnly) : settings.map((s) => [s.key, s.value]));
  // 내 스티커 · 글꼴 (D100): 목록에 있는 것 + 뺐지만 보드나 묶음이 아직 쓰는 것
  const inUse = JSON.stringify([liveBoards, settingsOut]);
  const liveAssets = await Promise.all(assets.filter((a) => (!only && !a.deletedAt) || inUse.includes(a.id)).map(async (a) => ({ ...a, blob: await copy(a.blob, "assets", a, "blob") })));
  const data = {
    app: "repick",
    version: SCHEMA_VERSION,
    ...(only ? { scope: "project" } : {}),
    exportedAt: d.toISOString(),
    counts: { picks: outPicks.length, drawers: liveDrawers.length },
    drawers: liveDrawers,
    picks: outPicks,
    boards: liveBoards,
    assets: liveAssets,
    settings: settingsOut,
  };
  const [first] = liveDrawers;
  const name = only && first ? first.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/^\.+|[. ]+$/g, "") || "프로젝트" : `리픽 전체 ${ymd}`;
  return {
    data,
    names,
    fileName: `${name}${only && liveDrawers.length > 1 ? ` 외 ${liveDrawers.length - 1}개` : ""}.repick`,
    picks: outPicks.length,
    drawers: liveDrawers.length,
    failed: [...new Map(failed.map((f) => [f.name, f])).values()],
  };
}

/** 📥 불러오기 미리보기 (D215): 아무것도 안 바꾸고, 합치면 몇 개가 새로 들어오고 몇 개가 겹치는지 셈만 해요 */
export async function previewRestore(b: BackupFile): Promise<RestoreCount & { sameDrawers: string[] }> {
  const db = await openDb();
  const tx = db.transaction(["picks", "drawers", "settings", "boards", "assets"]);
  const [picks, drawers, rows, boards, assets] = await Promise.all([
    done(tx.objectStore("picks").getAll() as IDBRequest<Pick[]>),
    done(tx.objectStore("drawers").getAll() as IDBRequest<Drawer[]>),
    done(tx.objectStore("settings").getAll() as IDBRequest<SettingRow[]>),
    done(tx.objectStore("boards").getAll() as IDBRequest<Board[]>),
    done(tx.objectStore("assets").getAll() as IDBRequest<Asset[]>),
  ]);
  const mine: Kept = { picks, drawers, boards, assets, settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) };
  const { count } = mergeBackup(mine, b);
  const live = drawers.filter((d) => !d.deletedAt);
  const same = b.drawers.filter((d) => live.some((x) => x.id === d.id || x.name.trim().toLowerCase() === d.name.trim().toLowerCase())).map((d) => d.name);
  return { ...count, sameDrawers: same };
}

/** 📥 백업 파일 열어 보기 (D94). 아직 아무것도 안 바꿔요. 틀린 파일이면 BackupError */
export async function openBackup(file: Blob): Promise<BackupFile> {
  const b = await readBackup(file, SCHEMA_VERSION);
  if (!isSafari()) return b;
  // 사파리는 고른 파일의 조각을 그대로 저장하면 그림이 비는 일이 있을 수 있어요 [가정] → 먼저 읽어 둬요
  for (const p of b.picks) for (const f of ["thumb", "image", "file"] as const) if (p[f]) p[f] = await copyOf(p[f]);
  for (const d of b.drawers) for (const f of ["labelPhoto", "cardPhoto"] as const) if (d[f]) d[f] = await copyOf(d[f]);
  for (const a of b.assets) a.blob = await copyOf(a.blob);
  return b;
}

/**
 * 📥 백업 되살리기 (D22 · D94): merge = 합치기 · replace = 전부 바꾸기 · aside = 새 프로젝트에 따로 · copy = 복사본으로 (D142)
 * 한 묶음(transaction)으로 저장해서, 중간에 멈추면 하나도 안 바뀌어요.
 */
export async function restoreBackup(b: BackupFile, how: "merge" | "replace" | "aside" | "copy"): Promise<RestoreCount> {
  const [safe, safeDrawer] = how === "merge" || how === "copy" ? await Promise.all([holdFiles("picks"), holdFiles("drawers")]) : [<T,>(x: T) => x, <T,>(x: T) => x];
  const db = await openDb();
  const STORES = ["picks", "drawers", "settings", "boards", "assets"] as const;
  const tx = db.transaction(STORES, "readwrite");
  const end = finished(tx);
  const store = (name: (typeof STORES)[number]) => tx.objectStore(name);
  try {
    let put: Kept = b;
    let count: RestoreCount = { added: b.picks.length, revived: 0, known: 0 };
    if (how === "replace") {
      for (const name of STORES) store(name).clear();
    } else {
      const [picks, drawers, rows, boards, assets] = await Promise.all([
        done(store("picks").getAll() as IDBRequest<Pick[]>),
        done(store("drawers").getAll() as IDBRequest<Drawer[]>),
        done(store("settings").getAll() as IDBRequest<SettingRow[]>),
        done(store("boards").getAll() as IDBRequest<Board[]>),
        done(store("assets").getAll() as IDBRequest<Asset[]>),
      ]);
      const mine: Kept = { picks, drawers, boards, assets, settings: Object.fromEntries(rows.map((r) => [r.key, r.value])) };
      const live = drawers.filter((d) => !d.deletedAt).length;
      ({ put, count } = how === "copy" ? mergeBackup(mine, copyBackup(mine, b)) : how === "merge" ? mergeBackup(mine, b) : asideBackup(mine, b, DRAWER_COLORS[live % DRAWER_COLORS.length]));
    }
    for (const d of put.drawers) store("drawers").put(safeDrawer(d));
    for (const p of put.picks) store("picks").put(safe(p));
    for (const x of put.boards) store("boards").put(x);
    for (const a of put.assets) store("assets").put(a);
    for (const [key, value] of Object.entries(put.settings)) if (key !== "persistAsked") store("settings").put({ key, value } satisfies SettingRow);
    store("settings").put({ key: "schemaVersion", value: SCHEMA_VERSION } satisfies SettingRow);
    await end;
    emitChange();
    return count;
  } catch (e) {
    end.catch(() => {});
    try {
      tx.abort();
    } catch {
      // 이미 멈췄어요
    }
    throw await whyFailed(e, tx);
  }
}

// ---------- 🗺️ 보드 (D28 · D38, S25a) ----------

/** 보드 하나. key = 프로젝트 id(첫 보드) 또는 프로젝트 id#보드 id(더한 보드). 아직 한 번도 안 옮겼으면 빈 보드예요 */
export async function getBoard(key: string): Promise<Board> {
  const [drawerId, sub] = splitKey(key);
  const db = await openDb();
  const row = await done(db.transaction("boards").objectStore("boards").get(drawerId) as IDBRequest<Board | undefined>);
  if (!sub) return row ?? { drawerId, items: [], updatedAt: "" };
  const m = row?.more?.find((x) => x.id === sub);
  return m ? { ...m, drawerId } : { drawerId, items: [], updatedAt: "" };
}

/** 보드 기록 한 줄을 읽고 고쳐서 넣어요 (한 묶음이라 동시에 저장해도 서로 안 덮어요). change가 null이면 그대로 */
async function changeRow<T>(drawerId: string, change: (row: Board) => { row: Board | null; out: T }): Promise<T> {
  const db = await openDb();
  const tx = db.transaction("boards", "readwrite");
  const store = tx.objectStore("boards");
  const was = await done(store.get(drawerId) as IDBRequest<Board | undefined>);
  const { row, out } = change(was ?? { drawerId, items: [], updatedAt: "" });
  if (row) store.put(row);
  await finished(tx);
  return out;
}
type BoardLook = { items?: BoardItem[]; paper?: string; noDots?: boolean; comments?: Talk[]; name?: string };
/** 그 보드의 준 칸만 바꾼 기록. 그사이 지운 보드면 null (늦게 온 저장이 되살리지 않게) */
function patched(row: Board, sub: string | undefined, look: BoardLook): Board | null {
  if (!sub) return { ...row, ...look, updatedAt: now() };
  if (!row.more?.some((m) => m.id === sub)) return null;
  return { ...row, more: row.more.map((m) => (m.id === sub ? { ...m, ...look, name: look.name ?? m.name, updatedAt: now() } : m)) };
}
const putLook = (key: string, look: BoardLook) => {
  const [drawerId, sub] = splitKey(key);
  return changeRow(drawerId, (row) => ({ row: patched(row, sub, look), out: undefined }));
};

/** 보드 자동 저장. 화면이 이미 그려 둔 상태라 바뀜 알림은 보내지 않아요 (배경색은 그대로, D84) */
export const saveBoard = (key: string, items: BoardItem[]): Promise<void> => putLook(key, { items });
/** 🎨 보드 배경색 (D84, undefined = 처음 색) · 배경 도트 (D87). 준 것만 바꿔요 */
export const setBoardPaper = (key: string, look: { paper?: string; noDots?: boolean }): Promise<void> => putLook(key, look);
/** 💬 말풍선 (D86). 보드 되돌리기와 따로 저장해요 */
export const saveTalks = (key: string, comments: Talk[]): Promise<void> => putLook(key, { comments });

// ---------- 🗂 보드 여러 개 (2026-12-27) ----------
/** 이 프로젝트의 보드들 (첫 보드부터) */
export const listBoards = async (drawerId: string): Promise<BoardTab[]> => tabsOf(await getBoard(drawerId));
/** 안 열린 보드의 칸을 고쳐요. 앞뒤 모습을 돌려줘요. 보드가 없으면 null */
export function editBoard(key: string, fn: (items: BoardItem[]) => BoardItem[]): Promise<{ before: BoardItem[]; after: BoardItem[] } | null> {
  const [drawerId, sub] = splitKey(key);
  return changeRow(drawerId, (row) => {
    const before = sub ? row.more?.find((m) => m.id === sub)?.items : row.items;
    if (!before) return { row: null, out: null };
    const after = fn(before);
    return { row: patched(row, sub, { items: after }), out: { before, after } };
  });
}
/** 새 보드. 5개가 찼으면 null */
export function addBoard(drawerId: string, want: string, items: BoardItem[] = [], look: { paper?: string; noDots?: boolean } = {}): Promise<string | null> {
  return changeRow(drawerId, (row) => {
    if (1 + (row.more?.length ?? 0) >= BOARD_MAX) return { row: null, out: null };
    const id = crypto.randomUUID();
    const name = freeName(want, tabsOf(row).map((t) => t.name));
    return { row: { ...row, more: [...(row.more ?? []), { ...look, id, name, items, updatedAt: now() }] }, out: boardKey(drawerId, id) };
  });
}
export const renameBoard = (key: string, name: string): Promise<void> => putLook(key, { name: name.trim().slice(0, 20) || undefined });
/** 더한 보드를 지워요 (자료는 프로젝트에 그대로). 되돌리기용으로 지운 것을 돌려줘요 */
export function removeBoard(key: string): Promise<{ board: MoreBoard; at: number } | null> {
  const [drawerId, sub] = splitKey(key);
  return changeRow(drawerId, (row) => {
    const at = row.more?.findIndex((m) => m.id === sub) ?? -1;
    if (at < 0) return { row: null, out: null };
    return { row: { ...row, more: row.more!.filter((m) => m.id !== sub) }, out: { board: row.more![at], at } };
  });
}
/** 지운 보드를 제자리에. 그사이 5개가 찼으면 false */
export function putBackBoard(drawerId: string, gone: { board: MoreBoard; at: number }): Promise<boolean> {
  return changeRow(drawerId, (row) => {
    const more = [...(row.more ?? [])];
    if (more.some((m) => m.id === gone.board.id) || 1 + more.length >= BOARD_MAX) return { row: null, out: false };
    more.splice(gone.at, 0, gone.board);
    return { row: { ...row, more }, out: true };
  });
}
/** 더한 보드끼리 순서 바꾸기 (첫 보드는 늘 맨 앞) */
export function moveBoard(key: string, by: -1 | 1): Promise<void> {
  const [drawerId, sub] = splitKey(key);
  return changeRow(drawerId, (row) => {
    const more = [...(row.more ?? [])];
    const at = more.findIndex((m) => m.id === sub);
    if (at < 0 || !more[at + by]) return { row: null, out: undefined };
    [more[at], more[at + by]] = [more[at + by], more[at]];
    return { row: { ...row, more }, out: undefined };
  });
}

/** 📤 보드 하나를 파일로. items = 지금 화면의 칸 (아직 저장 전 자리까지). 쓰인 자료 원본도 함께 담아요 */
export async function exportBoard(key: string, name: string, items: BoardItem[], roles: RoleStyles): Promise<{ blob: Blob; failed: string[] }> {
  const b = await getBoard(key);
  const text = JSON.stringify(items);
  const [picks, assets] = await Promise.all([listPicks(), openDb().then((db) => done(db.transaction("assets").objectStore("assets").getAll() as IDBRequest<Asset[]>))]);
  const failed: string[] = [];
  const read = async (x: Blob | null | undefined, p: Pick) => {
    if (!x) return null;
    try {
      return await blobToDataUrl(await liveBlob(x)); // 막 고쳐진 원본은 새로 꺼내 읽어요 (D380)
    } catch {
      failed.push(p.fileName || p.title || p.memo || "사진");
      return null;
    }
  };
  const used = picks.filter((p) => text.includes(p.id));
  const data = {
    app: "repick",
    version: SCHEMA_VERSION,
    scope: "board",
    exportedAt: now(),
    name,
    board: { items, comments: b.comments, paper: b.paper, noDots: b.noDots },
    roles,
    picks: await Promise.all(used.map(async (p) => ({ ...p, drawerIds: [], taskId: null, thumb: await read(p.thumb, p), image: await read(p.image, p), file: await read(p.file, p) }))),
    assets: await Promise.all(assets.filter((a) => text.includes(a.id)).map(async (a) => ({ ...a, blob: await blobToDataUrl(await liveBlob(a.blob)) }))),
  };
  return { blob: new Blob([JSON.stringify(data)], { type: "application/octet-stream" }), failed: [...new Set(failed)] };
}
export const openBoardFile = (file: Blob): Promise<BoardFile> => readBoardFile(file, SCHEMA_VERSION);

/** 📥 보드 파일을 새 보드로. 5개가 찼으면 drop(사용자가 고른 보드)을 빼고 넣어요. 한 묶음이라 중간에 멈추면 하나도 안 바뀌어요 */
export async function importBoard(drawerId: string, f: BoardFile, drop?: string): Promise<{ key: string; gone: { board: MoreBoard; at: number } | null } | null> {
  const mineRoles = fillRoles((await getDrawerTextRoles(drawerId)) ?? (await getTextRoles()));
  const theirs = fillRoles(f.roles);
  const sameRoles = JSON.stringify(mineRoles) === JSON.stringify(theirs);
  const live = await listPicks();
  const known = f.picks.flatMap((p) => findSame(p, live)?.id ?? []);
  const safe = await holdFiles("picks", known);
  const db = await openDb();
  const tx = db.transaction(["picks", "boards", "assets"], "readwrite");
  const end = finished(tx);
  try {
    const picks = tx.objectStore("picks");
    const all = (await done(picks.getAll() as IDBRequest<Pick[]>)).filter((p) => !p.deletedAt);
    const row = ((await done(tx.objectStore("boards").get(drawerId))) as Board | undefined) ?? { drawerId, items: [], updatedAt: "" };
    const more = [...(row.more ?? [])];
    let gone: { board: MoreBoard; at: number } | null = null;
    if (drop) {
      const at = more.findIndex((m) => boardKey(drawerId, m.id) === drop);
      if (at >= 0) gone = { board: more.splice(at, 1)[0], at };
    }
    if (1 + more.length >= BOARD_MAX) {
      await end;
      return null;
    }
    const to = new Map<string, string>();
    for (const p of f.picks) {
      const had = findSame(p, all);
      to.set(p.id, had?.id ?? crypto.randomUUID());
      if (!had) picks.put({ ...p, id: to.get(p.id)!, drawerIds: [drawerId], taskId: null, openCount: 0, lastOpenedAt: null, updatedAt: now() } satisfies Pick);
      else if (!had.drawerIds.includes(drawerId)) picks.put(safe({ ...had, drawerIds: [...had.drawerIds, drawerId], updatedAt: now() } satisfies Pick));
    }
    for (const it of f.board.items) if (!to.has(it.id)) to.set(it.id, crypto.randomUUID());
    for (const t of f.board.comments ?? []) if (!to.has(t.id)) to.set(t.id, crypto.randomUUID());
    const board = swapIds(f.board, to);
    // 글 역할(제목 · 본문…)의 모양이 이 프로젝트와 다르면, 보낸 모양 그대로 굳혀서 넣어요
    const items = board.items.map((it): BoardItem => (it.type === "text" && it.role && !sameRoles ? { ...it, ...theirs[it.role], role: undefined } : it));
    const have = new Set((await done(tx.objectStore("assets").getAllKeys())) as string[]);
    for (const a of f.assets) if (!have.has(a.id)) tx.objectStore("assets").put(a);
    const id = crypto.randomUUID();
    const name = freeName(f.name, [row.name || FIRST_NAME, ...more.map((m) => m.name)]);
    more.push({ id, name, items, comments: board.comments, paper: board.paper, noDots: board.noDots, updatedAt: now() });
    tx.objectStore("boards").put({ ...row, more } satisfies Board);
    await end;
    emitChange();
    return { key: boardKey(drawerId, id), gone };
  } catch (e) {
    end.catch(() => {});
    try {
      tx.abort();
    } catch {
      // 이미 멈췄어요
    }
    throw await whyFailed(e, tx);
  }
}

/** ✍️ 마지막에 쓴 글 모양 (D39). 없으면 undefined */
export async function getTextStyle(): Promise<TextStyle | undefined> {
  return getSetting<TextStyle>("textStyle");
}

export async function setTextStyle(style: TextStyle): Promise<void> {
  await setSetting("textStyle", style);
}

/** 🔠 소 · 중 · 대 · 특대 · 최대의 내 크기 값 (D77). 바꾼 적 없으면 undefined */
export async function getTextSizes(): Promise<number[] | undefined> {
  return getSetting<number[]>("textSizes");
}

export async function setTextSizes(sizes: number[]): Promise<void> {
  await setSetting("textSizes", sizes);
}

/** 🎨 내 팔레트 (D73): 색 6개씩 5세트까지 · on = 지금 쓰는 세트. name이 없으면 색을 보고 지은 추천 이름을 보여요 */
export type Palette = { name?: string; colors: string[] };
export type Palettes = { sets: Palette[]; on: number };

/** 🎨 프로젝트 색의 기본 제공 팔레트를 고친 것 (D134). 안 고쳤으면 undefined */
export const getUsePalettes = () => getSetting<Palette[]>("usePalettes");
export const setUsePalettes = (list: Palette[]) => setSetting("usePalettes", list);

export async function getPalettes(): Promise<Palettes> {
  const p = await getSetting<{ sets: (Palette | string[])[]; on: number }>("palettes");
  // 이름이 생기기 전에 만든 팔레트는 색 목록만 있어요
  return p ? { on: p.on, sets: p.sets.map((s) => (Array.isArray(s) ? { colors: s } : s)) } : { sets: [], on: 0 };
}

export async function setPalettes(p: Palettes): Promise<void> {
  await setSetting("palettes", p);
}

/** 🕘 [＋ 꾸미기] → [최근]: 최근에 붙인 스티커·테이프 (D39 ②, 12개까지) */
export async function getRecentDecor(): Promise<DecorPreset[]> {
  try {
    return (await getSetting<DecorPreset[]>("recentDecor")) ?? [];
  } catch {
    return [];
  }
}

export async function addRecentDecor(p: DecorPreset): Promise<DecorPreset[]> {
  const key = JSON.stringify(p);
  const next = [p, ...(await getRecentDecor()).filter((x) => JSON.stringify(x) !== key)].slice(0, 12);
  await setSetting("recentDecor", next);
  return next;
}

/** ⭐ 내 묶음 (D99) */
export async function getKits(): Promise<Kit[]> {
  return (await getSetting<Kit[]>("kits")) ?? [];
}
export async function setKits(kits: Kit[]): Promise<void> {
  await setSetting("kits", kits);
}

/** ＋ 내 스티커 · 내 글꼴 (D100). 목록에서 뺀 것도 함께 줘요 (보드에 붙어 있을 수 있어서) */
export async function listAssets(): Promise<Asset[]> {
  const db = await openDb();
  const all = await done(db.transaction("assets").objectStore("assets").getAll() as IDBRequest<Asset[]>);
  return noteHomes("assets", all, ["blob"]).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
export async function addAsset(a: Omit<Asset, "id" | "createdAt">): Promise<Asset> {
  const asset: Asset = { ...a, id: crypto.randomUUID(), createdAt: now() };
  const db = await openDb();
  const tx = db.transaction("assets", "readwrite");
  try {
    tx.objectStore("assets").add(asset);
    await finished(tx);
  } catch (e) {
    throw await whyFailed(e, tx);
  }
  return asset;
}
export async function setAssetGone(id: string, gone: boolean): Promise<void> {
  const safe = await holdFiles("assets", [id]);
  const db = await openDb();
  const tx = db.transaction("assets", "readwrite");
  const store = tx.objectStore("assets");
  const a = (await done(store.get(id))) as Asset | undefined;
  if (a) store.put(safe({ ...a, deletedAt: gone ? now() : null } satisfies Asset));
  await finished(tx);
}

/** 🧰 보드 도구 막대를 숨겼나요? (D41) */
export async function getToolbarHidden(): Promise<boolean> {
  return (await getSetting<boolean>("toolbarHidden")) === true;
}

export async function setToolbarHidden(hidden: boolean): Promise<void> {
  await setSetting("toolbarHidden", hidden);
}

/** 프로젝트 상세 정보를 펼쳐 둘까요? 탭마다 하나씩 기억해요 (D158). 처음에는 모두 접어요 — 자료가 먼저 (2026-12-27 시안 · 예전 값 infoOpen은 쓰지 않아요) */
export type InfoTab = "grid" | "board" | "plan";
export async function getInfoOpen(): Promise<Record<InfoTab, boolean>> {
  return { grid: false, board: false, plan: false, ...(await getSetting<Partial<Record<InfoTab, boolean>>>("infoOpen2").catch(() => undefined)) };
}
export const setInfoOpen = (open: Record<InfoTab, boolean>) => setSetting("infoOpen2", open);

/** 📅 드로어 일정 (D52) */
export async function getSchedule(drawerId: string): Promise<Schedule> {
  const s = await getSetting<Schedule>(`schedule:${drawerId}`);
  return { ...s, tasks: s?.tasks ?? [], days: s?.days ?? {} };
}

export async function saveSchedule(drawerId: string, schedule: Schedule): Promise<void> {
  await setSetting(`schedule:${drawerId}`, schedule);
  emitChange(); // 모아 보기의 작업 이름도 따라 바뀌게 (D53)
}

/** 🅰️ 글 역할 스타일 — 모든 드로어 공통 (D48) */
export async function getTextRoles(): Promise<Partial<RoleStyles> | undefined> {
  return getSetting<Partial<RoleStyles>>("textRoles");
}

export async function setTextRoles(roles: RoleStyles): Promise<void> {
  await setSetting("textRoles", roles);
}

/** 🅰️ 이 드로어만 따로 쓰는 글 역할 스타일. null = 공통을 따라요 (D48) */
export async function getDrawerTextRoles(drawerId: string): Promise<Partial<RoleStyles> | null> {
  return (await getSetting<Partial<RoleStyles> | null>(`textRoles:${drawerId}`)) ?? null;
}

export async function setDrawerTextRoles(drawerId: string, roles: RoleStyles | null): Promise<void> {
  await setSetting(`textRoles:${drawerId}`, roles);
}

/** ✏️ 마지막에 쓴 펜 · 굵기 · 색 (D40) */
export async function getPenStyle(): Promise<PenStyle | undefined> {
  return getSetting<PenStyle>("penStyle");
}

export async function setPenStyle(style: PenStyle): Promise<void> {
  await setSetting("penStyle", style);
}

/** 🔖 마지막에 쓴 도장 (D90) */
export async function getStampStyle(): Promise<StampStyle | undefined> {
  return getSetting<StampStyle>("stampStyle");
}

export async function setStampStyle(style: StampStyle): Promise<void> {
  await setSetting("stampStyle", style);
}

/** 보드를 처음 꾸밀 때 백업 권유를 띄운 적 있나요? 한 번만 (D31-5 · D39 ②) */
export async function wasBoardBackupShown(): Promise<boolean> {
  return (await getSetting<boolean>("boardBackupShown")) === true;
}

export async function markBoardBackupShown(): Promise<void> {
  await setSetting("boardBackupShown", true);
}

/** 백업 권유(픽 20개째)를 띄운 적 있나요? 한 번만 띄워요 (D31-5) */
/** 💾 백업 권유를 [나중에] · ✕로 미룬 때 (D240). 7일 동안은 다시 묻지 않아요 */
export async function backupLaterAt(): Promise<string | null> {
  return (await getSetting<string>("backupLaterAt").catch(() => undefined)) ?? null;
}
export async function markBackupLater(): Promise<void> {
  await setSetting("backupLaterAt", new Date().toISOString()).catch(() => {});
}

export async function wasBackupPromptShown(): Promise<boolean> {
  return (await getSetting<boolean>("backupPromptShown")) === true;
}

export async function markBackupPromptShown(): Promise<void> {
  await setSetting("backupPromptShown", true);
}

/** 이 예시에 문서를 이미 채웠나요 (D138) */
export async function wereSampleDocsAdded(drawerId: string): Promise<boolean> {
  return (await getSetting<boolean>(`sampleDocs:${drawerId}`)) === true;
}
/** 채웠다고 적어요. last = 저절로 채우기 전에 마지막으로 담던 프로젝트 (그대로 돌려놔요) */
export async function markSampleDocsAdded(drawerId: string, last?: string): Promise<void> {
  await setSetting(`sampleDocs:${drawerId}`, true);
  if (last) await setSetting("lastDrawerId", last);
}

/** 따라 하기 연습 (D168): 끝낸 연습 이름들 */
export async function getDoneTours(): Promise<string[]> {
  return (await getSetting<string[]>("toursDone")) ?? [];
}
export async function markTourDone(id: string): Promise<void> {
  const done = await getDoneTours();
  if (!done.includes(id)) await setSetting("toursDone", [...done, id]);
}

/** 🎁 처음 들어온 날 (D169): 예시 일정의 기준이에요. 한 번 정하면 바뀌지 않아요 */
export async function getFirstVisitDay(): Promise<string> {
  const had = await getSetting<string>("firstVisitDay");
  if (had) return had;
  const d = new Date();
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  await setSetting("firstVisitDay", day);
  return day;
}

// ---------- 🎁 홈에서 예시 프로젝트 껐다 켰다 (D235) ----------
/** 홈에서 안 보이게 한 예시: 열어 본 예시 프로젝트 id들 + 맨 아래 예시 고르는 칸(band). 예시는 지워지지 않아요 */
export type HiddenSamples = { ids: string[]; band: boolean; asked?: boolean }; // asked: 첫 내 프로젝트 뒤 숨길지 물어봤어요 (D240)
export async function getHiddenSamples(): Promise<HiddenSamples> {
  return (await getSetting<HiddenSamples>("hiddenSamples")) ?? { ids: [], band: false };
}
export async function setHiddenSamples(h: HiddenSamples): Promise<void> {
  await setSetting("hiddenSamples", h);
}

// ---------- 🧨 처음 상태로 초기화 (D237) ----------
/** 이 브라우저의 리픽 저장소를 모두 비워요: 프로젝트 · 자료 · 파일 · 보드 · 일정 · 예시 · 설정. 되돌릴 수 없어요 */
export async function resetEverything(): Promise<void> {
  const db = await openDb();
  const names = [...db.objectStoreNames];
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(names, "readwrite");
    for (const n of names) tx.objectStore(n).clear();
    tx.objectStore("settings").put({ key: "schemaVersion", value: SCHEMA_VERSION } satisfies SettingRow);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  try {
    sessionStorage.clear();
  } catch {}
}

// ---------- 🧹 자동 정리 설정 (D149) ----------

/** 마지막에 고른 트리 방향과 기울기. 다음에 정리할 때 그대로 써요 */
export type TidyPrefs = { by?: TidyBy; gaps?: Partial<Record<TidyMark["style"], number>>; tree?: "treeH" | "treeV"; gallery?: { tilt: number; way: "sym" | "left" | "right" }; herring?: { tilt: number; way: "sym" | "left" | "right" } };
export async function getTidyPrefs(): Promise<TidyPrefs> {
  return (await getSetting<TidyPrefs>("tidyPrefs")) ?? {};
}
export async function setTidyPrefs(prefs: TidyPrefs): Promise<void> {
  await setSetting("tidyPrefs", prefs);
}

// ---------- 🪟 떼어 놓은 패널 (D349) ----------

/** 창으로 떼어 놓은 패널의 자리. 붙어 있는 패널은 들어 있지 않아요 */
export type PanelSpots = Record<string, { x: number; y: number }>;
export async function getPanelSpots(): Promise<PanelSpots> {
  return (await getSetting<PanelSpots>("panelSpots")) ?? {};
}
export async function setPanelSpots(spots: PanelSpots): Promise<void> {
  await setSetting("panelSpots", spots);
}

// ---------- 🔭 보던 자리 (D372) ----------

/** 보드마다 마지막에 보던 곳: 화면 가운데의 보드 좌표와 확대. w · h = 그때 보드 창 크기 */
export type BoardSpot = { x: number; y: number; scale: number; w: number; h: number };
const SPOTS_MAX = 60; // 오래된 보드부터 잊어요 [가정]
export async function getBoardSpot(key: string): Promise<BoardSpot | undefined> {
  return (await getSetting<Record<string, BoardSpot>>("boardSpots"))?.[key];
}
/** null = 잊기 (다음엔 전체가 보이게) */
export async function setBoardSpot(key: string, spot: BoardSpot | null): Promise<void> {
  const { [key]: had, ...rest } = (await getSetting<Record<string, BoardSpot>>("boardSpots")) ?? {};
  if (!spot && !had) return;
  await setSetting("boardSpots", Object.fromEntries([...Object.entries(rest).slice(-SPOTS_MAX + 1), ...(spot ? [[key, spot]] : [])]));
}

// ---------- 📔 묶음 보기 · 표지 (slices S34) ----------

export type HomeView = "shelves" | "bundles";

/** 홈 보기: 🧱 줄 보기(기본) / 📔 묶음 보기 */
export async function getHomeView(): Promise<HomeView> {
  return (await getSetting<HomeView>("homeView")) === "bundles" ? "bundles" : "shelves";
}

export async function setHomeView(view: HomeView): Promise<void> {
  await setSetting("homeView", view);
}

/** 드로어 표지 정하기. null이면 자동(가장 최근 픽)으로 되돌려요 */
export async function setDrawerCover(drawerId: string, pickId: string | null): Promise<void> {
  const safe = await holdFiles("drawers", [drawerId]);
  const db = await openDb();
  const tx = db.transaction("drawers", "readwrite");
  const store = tx.objectStore("drawers");
  const drawer = (await done(store.get(drawerId))) as Drawer | undefined;
  if (!drawer) return;
  store.put(safe({ ...drawer, coverPickId: pickId, cardPhoto: null, coverPos: null, updatedAt: now() } satisfies Drawer));
  await finished(tx);
  emitChange();
}

/** 자동 표지 모양 고르기: 최근 1장 / 최근 4장 모음. 직접 고른 표지는 풀려요 */
export async function setDrawerCoverStyle(drawerId: string, style: "single" | "grid"): Promise<void> {
  const safe = await holdFiles("drawers", [drawerId]);
  const db = await openDb();
  const tx = db.transaction("drawers", "readwrite");
  const store = tx.objectStore("drawers");
  const drawer = (await done(store.get(drawerId))) as Drawer | undefined;
  if (!drawer) return;
  store.put(safe({ ...drawer, coverStyle: style, coverPickId: null, cardPhoto: null, coverPos: null, updatedAt: now() } satisfies Drawer));
  await finished(tx);
  emitChange();
}

/** 🖼 홈 카드에만 보이는 썸네일 (D173). null = 지우고 자동 표지로. 위치는 가운데부터 */
export async function setDrawerCardPhoto(drawerId: string, photo: Blob | null): Promise<void> {
  const live = photo && (await liveBlob(photo));
  const safe = await holdFiles("drawers", [drawerId]);
  const db = await openDb();
  const tx = db.transaction("drawers", "readwrite");
  const store = tx.objectStore("drawers");
  const drawer = (await done(store.get(drawerId))) as Drawer | undefined;
  if (!drawer) return;
  store.put(safe({ ...drawer, cardPhoto: live, coverPos: null, updatedAt: now() } satisfies Drawer));
  await finished(tx);
  emitChange();
}

/** 📔 표지 사진이 보이는 위치 (D172): 위 · 가운데 · 아래 또는 끌어서 맞춘 곳 (0~100%). null = 가운데 */
export async function setDrawerCoverPos(drawerId: string, pos: { x: number; y: number } | null): Promise<void> {
  const safe = await holdFiles("drawers", [drawerId]);
  const db = await openDb();
  const tx = db.transaction("drawers", "readwrite");
  const store = tx.objectStore("drawers");
  const drawer = (await done(store.get(drawerId))) as Drawer | undefined;
  if (!drawer) return;
  const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)));
  store.put(safe({ ...drawer, coverPos: pos && { x: clamp(pos.x), y: clamp(pos.y) }, updatedAt: now() } satisfies Drawer));
  await finished(tx);
  emitChange();
}

// ---------- 📔 묶음 미리보기 · 📄 내 설명 (slices S34 · decisions D33) ----------

/** 드로어 설명 쓰기·고치기 (200자까지). 처음 적으면 묶음 미리보기가 [📄 내 설명]으로 바뀌어요 */
export async function setDrawerNote(drawerId: string, raw: string): Promise<void> {
  const note = raw.trim().slice(0, NOTE_MAX);
  const safe = await holdFiles("drawers", [drawerId]);
  const db = await openDb();
  const tx = db.transaction("drawers", "readwrite");
  const store = tx.objectStore("drawers");
  const drawer = (await done(store.get(drawerId))) as Drawer | undefined;
  if (!drawer) return;
  const first = !drawer.note && !!note && !drawer.hoverShows;
  store.put(safe({ ...drawer, note, hoverShows: first ? "note" : drawer.hoverShows, updatedAt: now() } satisfies Drawer));
  await finished(tx);
  emitChange();
}

export type DrawerInfo = {
  periodStart?: Drawer["periodStart"];
  periodEnd?: Drawer["periodEnd"];
  periodText?: string;
  ownerKind?: Drawer["ownerKind"];
  owner?: string;
  people?: Drawer["people"];
  shares?: Drawer["shares"];
  status?: Drawer["status"];
  labelPhoto?: Drawer["labelPhoto"];
  labelPickId?: Drawer["labelPickId"];
  note?: string;
  canShows?: Drawer["canShows"];
  words?: string[];
  wordsOff?: string[];
  color?: string;
  colorOwn?: boolean;
};

/** 📌 진행 상태만 바꿔요 — 다른 정보는 그대로 (D49) */
export async function setDrawerStatus(drawerId: string, status: Drawer["status"]): Promise<void> {
  const safe = await holdFiles("drawers", [drawerId]);
  const db = await openDb();
  const tx = db.transaction("drawers", "readwrite");
  const store = tx.objectStore("drawers");
  const drawer = (await done(store.get(drawerId))) as Drawer | undefined;
  if (!drawer) return;
  store.put(safe({ ...drawer, status, updatedAt: now() } satisfies Drawer));
  await finished(tx);
  emitChange();
}

/** 🎞️ 프로젝트 정보 한꺼번에 저장 (D35). 설명을 처음 적으면 묶음 미리보기가 [📄 내 설명]으로 */
export async function setDrawerInfo(drawerId: string, given: DrawerInfo): Promise<void> {
  const info = given.labelPhoto ? { ...given, labelPhoto: await liveBlob(given.labelPhoto) } : given;
  const safe = await holdFiles("drawers", [drawerId]);
  const db = await openDb();
  const tx = db.transaction("drawers", "readwrite");
  const store = tx.objectStore("drawers");
  const drawer = (await done(store.get(drawerId))) as Drawer | undefined;
  if (!drawer) return;
  const note = (info.note ?? drawer.note ?? "").trim().slice(0, NOTE_MAX);
  const first = !drawer.note && !!note && !drawer.hoverShows;
  store.put(safe({
    ...drawer,
    ...info,
    note,
    owner: (info.owner ?? "").trim().slice(0, 40),
    withWhom: info.people ? "" : (drawer.withWhom ?? ""), // 사람 목록으로 옮겼어요 (D50)
    people: (info.people ?? drawer.people ?? [])
      .map((p) => {
        const email = (p.email ?? "").trim().slice(0, 80);
        const phone = (p.phone ?? "").trim().slice(0, 20);
        return {
          role: p.role.trim().slice(0, 12),
          name: p.name.trim().slice(0, 20),
          ...(p.confirm ? { confirm: true, ...(p.confirmState && p.confirmState !== "wait" ? { confirmState: p.confirmState } : {}) } : {}),
          ...(isEmail(email) ? { email } : {}), // 모양이 틀린 이메일은 빼요 (D51)
          ...(phone ? { phone } : {}),
          ...(cleanContacts(p.contacts).length ? { contacts: cleanContacts(p.contacts) } : {}), // 💬 (D224)
        };
      })
      .filter((p) => p.name)
      .slice(0, PEOPLE_MAX),
    shares: cleanShares(info.shares ?? drawer.shares), // 🔗 (D224)
    words: cleanWords(info.words ?? drawer.words), // 🗂️ (D251)
    wordsOff: cleanWords(info.wordsOff ?? drawer.wordsOff),
    periodText: (info.periodText ?? "").trim().slice(0, 30),
    hoverShows: first ? "note" : drawer.hoverShows,
    updatedAt: now(),
  } satisfies Drawer));
  await finished(tx);
  emitChange();
}

/** 👑 결정권자의 컨펌 상태만 바꿔요 (D226) — 프로젝트 화면에서 바로 */
export async function setConfirmState(drawerId: string, index: number, state: ConfirmState): Promise<void> {
  const safe = await holdFiles("drawers", [drawerId]);
  const db = await openDb();
  const tx = db.transaction("drawers", "readwrite");
  const store = tx.objectStore("drawers");
  const drawer = (await done(store.get(drawerId))) as Drawer | undefined;
  if (!drawer?.people?.[index]) return;
  const people = drawer.people.map((p, i) => {
    if (i !== index) return p;
    const { confirmState: _was, ...rest } = p;
    void _was;
    return state === "wait" ? rest : { ...rest, confirmState: state };
  });
  store.put(safe({ ...drawer, people, updatedAt: now() } satisfies Drawer));
  await finished(tx);
  emitChange();
}

/** 묶음에 마우스 올리면 무엇을 보일지: 사진 메모 · 내 설명 */
export async function setDrawerHoverShows(drawerId: string, shows: "memos" | "note"): Promise<void> {
  const safe = await holdFiles("drawers", [drawerId]);
  const db = await openDb();
  const tx = db.transaction("drawers", "readwrite");
  const store = tx.objectStore("drawers");
  const drawer = (await done(store.get(drawerId))) as Drawer | undefined;
  if (!drawer) return;
  store.put(safe({ ...drawer, hoverShows: shows, updatedAt: now() } satisfies Drawer));
  await finished(tx);
  emitChange();
}

// ---------- 🧱 홈 드로어 순서 · 📌 고정 (slices S5 · decisions D32) ----------

/** 홈 순서: 📌 고정한 드로어가 먼저(먼저 고정한 순), 나머지는 마지막으로 픽한 때(없으면 만든 때)가 최근인 순 */
export function homeDrawerOrder(drawers: Drawer[]): Drawer[] {
  const used = (d: Drawer) => d.lastUsedAt ?? d.createdAt;
  return [...drawers].sort((a, b) => {
    if (a.pinnedAt && b.pinnedAt) return a.pinnedAt.localeCompare(b.pinnedAt);
    if (a.pinnedAt) return -1;
    if (b.pinnedAt) return 1;
    return used(b).localeCompare(used(a));
  });
}

/** 드로어를 홈 맨 위에 고정하거나 풀어요 */
export async function setDrawerPinned(drawerId: string, pinned: boolean): Promise<void> {
  const safe = await holdFiles("drawers", [drawerId]);
  const db = await openDb();
  const tx = db.transaction("drawers", "readwrite");
  const store = tx.objectStore("drawers");
  const drawer = (await done(store.get(drawerId))) as Drawer | undefined;
  if (!drawer) return;
  store.put(safe({ ...drawer, pinnedAt: pinned ? now() : null, updatedAt: now() } satisfies Drawer));
  await finished(tx);
  emitChange();
}

// ---------- 드로어마다 정렬 · 📝 메모 켜기 (slices S5 · decisions D32) ----------
// 드로어 id마다 따로 기억해요 ("all" = 📚 전체)

export type PickSort = "recent" | "oldest" | "name";

/** 드로어별 정렬: 최근순(기본) · 오래된순 · 가나다순. 예전 "📚 전체만 정렬" 값도 이어받아요 */
export async function getShelfSorts(): Promise<Record<string, PickSort>> {
  try {
    const map = { ...((await getSetting<Record<string, PickSort>>("shelfSorts")) ?? {}) };
    const old = await getSetting<PickSort>("allSort");
    if (!map.all && (old === "oldest" || old === "name")) map.all = old;
    return map;
  } catch {
    return {};
  }
}

export async function setShelfSort(id: string, sort: PickSort): Promise<void> {
  try {
    const map = await getShelfSorts();
    await setSetting("shelfSorts", { ...map, [id]: sort });
  } catch {
    // 기억 못 해도 정렬은 돼요
  }
}

/** 🏷️ 드로어 줄마다 종류 고르기 (D56): 없으면 전체 */
/** 🗓️ 홈 [전체]를 어느 기간만 볼지 (D140). 없으면 전체 기간 */
export async function getWholePeriod(): Promise<Period | null> {
  try {
    return (await getSetting<Period | null>("wholePeriod")) ?? null;
  } catch {
    return null;
  }
}
/** 🎨 [전체] 필름통 색. 없으면 기본 회색 */
export async function getWholeColor(): Promise<string | null> {
  try {
    return (await getSetting<string | null>("wholeColor")) ?? null;
  } catch {
    return null;
  }
}
export async function saveWhole({ period, color }: { period: Period | null; color: string | null }): Promise<void> {
  try {
    await setSetting("wholePeriod", period);
    await setSetting("wholeColor", color);
  } catch {
    // 기억하지 못해도 화면은 그대로 써요
  }
}

export type ShelfStage = "all" | NonNullable<Pick["stage"]> | "ref" | "doc";
export async function getShelfStages(): Promise<Record<string, ShelfStage>> {
  try {
    return (await getSetting<Record<string, ShelfStage>>("shelfStages")) ?? {};
  } catch {
    return {};
  }
}
export async function setShelfStage(id: string, stage: ShelfStage): Promise<void> {
  try {
    const map = await getShelfStages();
    if (stage === "all") delete map[id];
    else map[id] = stage;
    await setSetting("shelfStages", map);
  } catch {
    // 기억 못 해도 골라 보기는 돼요
  }
}

/** 📄 서류 보기 방식 (D65): 드로어 id → grid(기본) · icons · list */
export type DocView = "grid" | "icons" | "list";
export async function getDocViews(): Promise<Record<string, DocView>> {
  try {
    return (await getSetting<Record<string, DocView>>("docViews")) ?? {};
  } catch {
    return {};
  }
}
export async function setDocView(id: string, view: DocView): Promise<void> {
  try {
    const map = await getDocViews();
    if (view === "grid") delete map[id];
    else map[id] = view;
    await setSetting("docViews", map);
  } catch {
    // 기억 못 해도 바꿔 보기는 돼요
  }
}

/** 🙈 서류 미리보기를 가린 드로어 (D67): 드로어 id → true */
export async function getDocVeils(): Promise<Record<string, true>> {
  try {
    return (await getSetting<Record<string, true>>("docVeils")) ?? {};
  } catch {
    return {};
  }
}
export async function setDocVeil(id: string, on: boolean): Promise<void> {
  try {
    const map = await getDocVeils();
    if (on) map[id] = true;
    else delete map[id];
    await setSetting("docVeils", map);
  } catch {
    // 기억 못 해도 지금 화면에선 가려져요
  }
}

/** 📝 메모를 켜 둔 드로어 id 목록. 예전 "홈 전체 메모 켜기"가 켜져 있었으면 📚 전체를 켜 둬요 */
export async function getMemoShelves(): Promise<string[]> {
  try {
    const list = await getSetting<string[]>("memoShelves");
    if (list) return list;
    return (await getSetting<boolean>("showMemos")) === true ? ["all"] : [];
  } catch {
    return [];
  }
}

export async function setMemoShelf(id: string, on: boolean): Promise<void> {
  try {
    const prev = await getMemoShelves();
    await setSetting("memoShelves", on ? [...new Set([...prev, id])] : prev.filter((x) => x !== id));
  } catch {
    // 기억 못 해도 켜고 끄기는 돼요
  }
}

// ---------- 🔍 크게 보기 메모 자리 (slices S5 · decisions D32) ----------

export type MemoSide = "auto" | "bottom" | "side";

/** 크게 보기에서 설명 자리 (D199): auto = 그림 비율로 (가로 2:1 이상 · 폰은 아래, 나머지는 오른쪽). 직접 고르면 그걸 기억해요.
 *  예전에 저장한 "bottom"은 기본값이던 시절 것이라 auto로 봐요 */
export async function getViewerMemoSide(): Promise<MemoSide> {
  try {
    const v = await getSetting<string>("viewerMemoSide");
    return v === "side" ? "side" : v === "bottom2" ? "bottom" : "auto";
  } catch {
    return "auto";
  }
}

export async function setViewerMemoSide(side: MemoSide): Promise<void> {
  try {
    await setSetting("viewerMemoSide", side === "bottom" ? "bottom2" : side); // bottom2 = 직접 고른 아래
  } catch {
    // 기억 못 해도 바꾸기는 돼요
  }
}
