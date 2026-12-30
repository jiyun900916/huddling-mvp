// 🎁 예시 프로젝트 만들기 (decisions D55 · D169)
// 예시 여덟 개: 기본 6개(모루 커피 · 오브제 · 바다빛 축제 · 소금빵 가게 · 원룸 인테리어 · 스몰웨딩) + 더 보기 2개(온결 · 여백 매거진). 내용은 sampleProjects.ts (D169 · D171)
// 그림 · 문서는 예시를 만들 때만 public/samples에서 받아요 → 첫 화면은 느려지지 않아요
// 날짜는 처음 들어온 날을 기준으로 놓아요 (D169)

import { startJob } from "./progress";
import { ensureFont, fontOf } from "@/lib/fonts";
import { SAMPLE_SEEN } from "./sampleSeen";
import { addFiles } from "./addFiles";
import { prepareImage, type PreparedImage } from "@/lib/image";
import { pdfFirstLook } from "@/lib/pdf";
import { docTextOf } from "@/lib/office";
import {
  createDrawer,
  getFirstVisitDay,
  listDrawers,
  listPicks,
  setPickOrigins,
  markSampleDocsAdded,
  markSampleDrawer,
  removeSampleDrawer,
  finishSampleRemovals,
  removeSampleDrawers,
  peekDrawer,
  purgeBuildingSample,
  saveBoard,
  saveSchedule,
  savePick,
  setApproved,
  setDrawerCover,
  setDrawerCardPhoto,
  setPickVerName,
  setDrawerInfo,
  setDrawerStatus,
  updatePickChanges,
  updatePickInfo,
  setPickImage,
  fewerChanges,
  getSampleRest,
  setSampleRest,
  canKeepFiles,
  FilesBlockedError,
  StorageFullError,
  setPickSeen,
} from "@/lib/store";
import { sampleWork } from "@/lib/sampleWork";
import { MEMO_MAX, SAMPLE_POLICY_V, type BoardItem, type FontId, type PlanTask, type SampleOrigin } from "@/lib/types";
import { SAMPLE_SPECS, type SampleSpec, type SampleSystem } from "./sampleProjects";

export type SampleKey = keyof typeof SAMPLE_SPECS;
export const SAMPLES = (Object.keys(SAMPLE_SPECS) as SampleKey[]).map((key) => ({ key, spec: SAMPLE_SPECS[key] as SampleSpec }));

const pad = (n: number) => String(n).padStart(2, "0");
/** 기준 날에서 n일 앞뒤 → "2026-12-16" */
function shift(base: string, n: number): string {
  const [y, m, d] = base.split("-").map(Number);
  const t = new Date(y, m - 1, d + n);
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  hwpx: "application/hwp+zip",
};
async function getFile(url: string, name: string, type: string, low = false): Promise<File | null> {
  try {
    const r = await fetch(url, low ? { priority: "low" } : undefined);
    return r.ok ? new File([await r.arrayBuffer()], name, { type }) : null;
  } catch {
    return null; // 인터넷이 끊겼으면 그 자료만 빼고 만들어요
  }
}

/** ⚡ 미리 만들어 둔 예시 짐 (pack.json · 처음 로딩 줄이기): 썸네일 · 생김새 지문 · 문서 미리보기 · 문서 글.
 *  브라우저가 사진을 풀고 다시 그리는 일을 건너뛰어요. 파일 크기가 다르면(예시 파일을 바꿨으면) 그 자료만 예전처럼 직접 만들어요 */
interface PackImage { size: number; w: number; h: number; hash: string; look: string; thumb: string }
interface PackDoc { size: number; thumb: string | null; pages?: number; text?: string }
interface SamplePack { img: Record<string, PackImage>; doc: Record<string, PackDoc> }
async function getPack(dir: string): Promise<SamplePack | null> {
  try {
    const r = await fetch(dir + "pack.json");
    return r.ok ? ((await r.json()) as SamplePack) : null;
  } catch {
    return null;
  }
}
async function blobOf(data: string): Promise<Blob> {
  return (await fetch(data)).blob(); // data: 주소 → 그림
}
const dataOf = (b: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.onerror = () => no(r.error);
    r.readAsDataURL(b);
  });
/** 화면이 굳지 않게 자료 하나마다 숨 돌리기 (느린 컴퓨터 · 처음 로딩) */
const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

/** 🧰 pack.json 만들기 (개발용 /drafts/sample-pack · 기록/도구/sample-pack.mjs). 앱과 똑같은 함수로 만들어요 */
export async function makeSamplePack(key: SampleKey): Promise<SamplePack> {
  const spec: SampleSpec = SAMPLE_SPECS[key];
  const dir = `/samples/${key}/`;
  const out: SamplePack = { img: {}, doc: {} };
  for (const it of spec.items) {
    const f = await getFile(dir + it.f, it.f, "image/webp");
    if (!f) throw new Error(`못 받음 ${it.f}`);
    const p = await prepareImage(f);
    out.img[it.f] = { size: f.size, w: p.width, h: p.height, hash: p.imageHash, look: p.lookHash, thumb: await dataOf(p.thumb) };
  }
  for (const x of spec.docs) {
    const f = await getFile(dir + x.f, x.name, MIME[x.name.split(".").pop() ?? ""] ?? "application/octet-stream");
    if (!f) throw new Error(`못 받음 ${x.f}`);
    const look = /\.pdf$/i.test(x.name) ? await pdfFirstLook(f).catch(() => null) : null;
    out.doc[x.f] = { size: f.size, thumb: look?.thumb ? await dataOf(look.thumb) : null, pages: look?.pageCount, text: await docTextOf(f, x.name).catch(() => undefined) };
  }
  return out;
}

/** 예시 파일을 다 못 받았어요 (인터넷) — 반쪽짜리 예시를 만들지 않아요 (D205) */
export class SampleDownloadError extends Error {
  constructor(missing: number) {
    super(`예시 자료 ${missing}개를 받지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.`);
    this.name = "SampleDownloadError";
  }
}
/** 만드는 중에 예시를 지웠어요 — 조용히 멈춰요 (알림 없이) */
export class SampleGone extends Error {}

/** 예시 드로어를 만들고 id를 돌려줘요.
 *  중간에 실패하면 (저장 공간 · 파일 막힘 …) 만들던 것을 모두 지우고 오류를 그대로 알려요 → 반쪽 예시가 남지 않아요 (D205) */
/** 예시를 만드는 동안 잠깐 '일반 프로젝트'로 보이는 것 (D243). 내 프로젝트로 세지 않아요 */
const makingIds = new Set<string>();
/** 사용자가 직접 만든 내 프로젝트인지 (예시 · 예시를 만드는 중인 것은 빼요) */
export const isMine = (d: { id: string; sample?: unknown }) => !d.sample && !makingIds.has(d.id);

export async function createSampleDrawer(key: SampleKey = "moru", label = "예시 만드는 중"): Promise<string> {
  const spec: SampleSpec = SAMPLE_SPECS[key];
  // ⏳ 만들 단계 수를 처음부터 정해요: 받기 1 + 자료 + 문서 + 마무리 1 (D281)
  const job = startJob(1 + spec.items.length + spec.docs.length + 1, label);
  building++;
  try {
    return await fewerChanges(() => buildSample(key, spec, job.tick)); // 저장할 때마다 화면을 다시 그리지 않게
  } finally {
    building--;
    job.end();
  }
}

async function buildSample(key: SampleKey, spec: SampleSpec, tick: () => void): Promise<string> {
  const base = await getFirstVisitDay();
  const dir = `/samples/${key}/`;
  const fonts = fontsReady([spec.system.title[0], spec.system.body[0], "pretendard"]); // 글꼴은 받는 동안 같이 불러요 (처음 로딩)
  // ⚡ 썸네일 먼저 (처음 로딩): 미리 만든 짐(pack.json)만 받아 작은 그림으로 먼저 채워요.
  //    원본 사진 · 문서는 예시가 보인 뒤에 뒤에서 하나씩 받아 바꿔요 (fillRest). 짐이 없으면 예전처럼 다 받고 만들어요
  const pack = await getPack(dir);
  const light = !!pack && spec.items.every((it) => pack.img[it.f]);
  const docsLater = light && spec.status !== "done"; // 완료 프로젝트에는 나중에 자료를 넣을 수 없어서 문서는 지금
  const [imgs, docs] = await Promise.all([
    Promise.all(spec.items.map((it) => (light ? null : getFile(dir + it.f, it.f, "image/webp")))),
    Promise.all(spec.docs.map((x) => (docsLater ? null : getDoc(dir, x)))),
  ]);

  const missing = (light ? 0 : imgs.filter((f) => !f).length) + (docsLater ? 0 : docs.filter((f) => !f).length);
  if (missing) throw new SampleDownloadError(missing); // 아직 아무것도 저장 안 했어요
  tick(); // 받기 끝

  const d = await createDrawer(spec.name, true);
  makingIds.add(d.id);
  try {
    await markSampleDrawer(d.id, true); // 다 만들 때까지 '만드는 중'
    const later = await fillSample(d.id, key, spec, base, imgs, docs, tick, pack, fonts, light, docsLater);
    if ((await peekDrawer(d.id))?.deletedAt) throw new SampleGone(); // 만드는 사이 지웠으면 남은 것까지 치워요
    if (later.length || docsLater) await setSampleRest(d.id, { key, imgs: later, docs: docsLater }); // 남은 일을 적어 두고
    await markSampleDrawer(d.id); // 다 만들었어요 → 이제 보여요
    if (later.length || docsLater) queueRest(d.id); // 원본은 뒤에서
    tick(); // 마무리 끝
    return d.id;
  } catch (e) {
    // 만든 데까지 정말로 지워요 (예시만 · 저장 공간이 꽉 차도 되게). 안 되면 지움 표시라도
    await purgeBuildingSample(d.id).catch(() => removeSampleDrawer(d.id).catch(() => {}));
    const full = e instanceof DOMException && (e.name === "QuotaExceededError" || e.code === 22);
    throw full ? new StorageFullError() : e;
  } finally {
    makingIds.delete(d.id);
  }
}

const getDoc = (dir: string, x: { f: string; name: string }) => getFile(dir + x.f, x.name, MIME[x.name.split(".").pop() ?? ""] ?? "application/octet-stream");

/** 문서 넣기 (예시를 만들 때 · 나중에 채울 때 같이 써요) */
async function putSampleDocs(drawerId: string, key: SampleKey, spec: SampleSpec, base: string, docs: (File | null)[], pack: SamplePack | null, made: { id: string; origin: SampleOrigin }[], tick: () => void = () => {}) {
  const at = (n: number, t = "14:00:00") => new Date(`${shift(base, n)}T${t}`).toISOString();
  const from = (file: string): SampleOrigin => ({ sample: key, name: spec.label, file, v: SAMPLE_POLICY_V });
  for (let i = 0; i < spec.docs.length; i++) {
    const f = docs[i];
    const when = at(spec.docs[i].d, "09:30:00");
    const file = spec.docs[i].f;
    const ready = f && pack?.doc[file]?.size === f.size ? pack.doc[file] : null;
    if (f && ready) {
      // ⚡ 미리 만든 미리보기 · 글로 바로 저장 (addFiles와 같은 값)
      const p = await savePick({ kind: "file", file: f, fileName: f.name, memo: spec.docs[i].memo, drawerId, thumb: ready.thumb ? await blobOf(ready.thumb) : null, pageCount: ready.pages, docText: ready.text });
      made.push({ id: p.id, origin: from(file) });
      await updatePickInfo(p.id, { stage: "ref", topic: "", taskId: null, stampAt: when });
    } else if (f) await addFiles([f], { drawerId, stage: "doc", memo: spec.docs[i].memo, strict: true, onPick: (p) => { made.push({ id: p.id, origin: from(file) }); void updatePickInfo(p.id, { stage: "ref", topic: "", taskId: null, stampAt: when }); } });
    tick(); // 문서 하나
    await breathe();
  }
  if (docs.some(Boolean)) await markSampleDocsAdded(drawerId);
}

async function fillSample(drawerId: string, key: SampleKey, spec: SampleSpec, base: string, imgs: (File | null)[], docs: (File | null)[], tick: () => void, pack: SamplePack | null = null, fonts?: Promise<unknown>, light = false, docsLater = false): Promise<[string, string][]> {
  const d = { id: drawerId };
  const at = (n: number, t = "14:00:00") => new Date(`${shift(base, n)}T${t}`).toISOString();
  const dir = `/samples/${key}/`;
  const alive = async () => {
    if ((await peekDrawer(drawerId))?.deletedAt) throw new SampleGone();
  };
  // 진행 상태는 다 넣은 뒤에 (완료 프로젝트면 넣을 때마다 물어보니까요)
  await setDrawerInfo(d.id, { ...spec.info, periodStart: shift(base, spec.period[0]), periodEnd: shift(base, spec.period[1]) });
  const ids = new Map<string, string>();
  const tasks: PlanTask[] = spec.tasks.map((t) => {
    const id = crypto.randomUUID();
    ids.set(t.key, id);
    const work = sampleWork(t.name); // 이미 한 조사 · 촬영에는 기본 할 일을 안 넣어요 (안 한 일로 보이지 않게)
    return { id, name: t.name, color: t.color, ...(work ? { steps: work } : {}), ...(work !== "design" && t.actual ? { noSteps: true } : {}), plan: { start: shift(base, t.plan[0]), end: shift(base, t.plan[1]) }, actual: t.actual ? { start: shift(base, t.actual[0]), end: shift(base, t.actual[1]) } : null };
  });
  await saveSchedule(d.id, {
    tasks,
    days: Object.fromEntries(
      Object.entries(spec.days).map(([k, list]) => [
        shift(base, Number(k)),
        list.map(([text, done, more]) => ({ id: crypto.randomUUID(), text, done, state: done ? ("done" as const) : more?.state, rank: more?.rank, taskId: more?.task && ids.get(more.task) })),
      ]),
    ),
  });

  // 오래된 것부터 넣어요 (나중에 넣은 것이 앞에 보여요). 문서는 레퍼런스 다음에
  const order = spec.items.map((it, i) => ({ it, i })).sort((a, b) => at(a.it.d, a.it.t).localeCompare(at(b.it.d, b.it.t)));
  const approve = new Map<string, { on: string[] }>();
  let docsIn = false;
  let cover: { id: string; ratio: number } | null = null;
  const made: { id: string; origin: SampleOrigin }[] = []; // 🎁 출처 (D174)
  const from = (file: string): SampleOrigin => ({ sample: key, name: spec.label, file, v: SAMPLE_POLICY_V });
  const later: [string, string][] = []; // 원본을 나중에 받을 사진 [자료 id, 파일]
  const putDocs = async () => {
    docsIn = true;
    if (docsLater) spec.docs.forEach(() => tick()); // 문서는 예시가 보인 뒤에 (fillRest)
    else await putSampleDocs(d.id, key, spec, base, docs, pack, made, tick);
  };
  for (const { it, i } of order) {
    if (!docsIn && it.stage !== "ref") await putDocs();
    const f = imgs[i];
    const lite = light ? pack!.img[it.f] : null; // ⚡ 썸네일 먼저
    if (!f && !lite) {
      tick(); // 받지 못한 자료도 한 단계로 넘겨요
      continue;
    }
    await alive();
    const taskId = ids.get(it.task);
    const topic = spec.tasks.find((t) => t.key === it.task)?.name ?? "";
    const ready = lite ?? (f && pack?.img[it.f]?.size === f.size ? pack.img[it.f] : null);
    const small = ready ? await blobOf(ready.thumb) : null;
    const prepared: PreparedImage = ready
      ? { image: f ?? small!, thumb: small!, imageHash: ready.hash, lookHash: ready.look, width: ready.w, height: ready.h } // ⚡ 미리 만든 것 (원본이 아직 없으면 그림도 썸네일로 잠깐)
      : await prepareImage(f!);
    const p = await savePick({ kind: "image", ...prepared, memo: it.memo, drawerId: d.id, stage: it.stage, topic, taskId });
    made.push({ id: p.id, origin: from(it.f) });
    if (!f) later.push([p.id, it.f]);
    await updatePickInfo(p.id, { stage: it.stage, topic, taskId: taskId ?? null, stampAt: at(it.d, it.t) });
    if (it.changes) await updatePickChanges(p.id, it.changes);
    if (it.ver) await setPickVerName(p.id, it.ver);
    // 👁 사진 속 낱말은 미리 만들어 둔 것으로 (AI 파일을 안 받아도 되게, D202)
    if (SAMPLE_SEEN[`${key}/${it.f}`]) await setPickSeen(p.id, SAMPLE_SEEN[`${key}/${it.f}`]);
    if (it.cover) cover = { id: p.id, ratio: prepared.width / prepared.height };
    if (it.stage === "final" && taskId) {
      const g = approve.get(taskId) ?? { on: [] };
      if (it.approve) g.on.push(p.id);
      approve.set(taskId, g);
    }
    tick(); // 자료 하나 저장 끝
    await breathe();
  }
  if (!docsIn) await putDocs();
  for (const g of approve.values()) if (g.on.length) await setApproved(g.on, true);
  await setPickOrigins(made);
  if (cover) await setDrawerCover(d.id, cover.id);
  // 🖼 홈 카드 썸네일: 예시에 따로 만든 그림이 있으면 그걸로 (D196). 프로젝트 자료에는 안 들어가요
  if (spec.card) {
    const c = await getFile(dir + spec.card, spec.card, "image/webp");
    if (c) await setDrawerCardPhoto(d.id, c);
  }
  await (fonts ?? fontsReady([spec.system.title[0], spec.system.body[0], "pretendard"])); // 글 길이를 재기 전에 글꼴부터 (D285)
  await saveBoard(d.id, systemBoard(spec.label, spec.system, cover)); // 보드 맨 위에 디자인 시스템 (D169)
  await setDrawerStatus(d.id, spec.status);
  return later;
}

/** ⚡ 예시 남은 일 채우기: 원본 사진으로 바꾸고, 문서를 넣어요. 하나씩 · 낮은 순서로 받아서 화면을 막지 않아요.
 *  한 장 끝날 때마다 남은 목록을 저장해요 → 창을 닫았다 와도 이어서 (resumeSampleRest) */
const rests = new Map<string, Promise<void>>();
let restLine: Promise<void> = Promise.resolve();
let building = 0; // 지금 만드는 예시 수 — 그동안은 남은 일을 미뤄요 (보이는 게 먼저)
/** 이 예시의 남은 일이 다 끝날 때까지 (따라 하기가 문서 · 원본을 쓸 때). 줄을 서 있으면 바로 시작해요 */
export function sampleFull(drawerId: string): Promise<void> {
  let job = rests.get(drawerId);
  if (!job) {
    job = fewerChanges(() => fillRest(drawerId)).catch(() => {}).finally(() => rests.delete(drawerId));
    rests.set(drawerId, job);
  }
  return job;
}
function queueRest(drawerId: string) {
  restLine = restLine.then(async () => {
    while (building > 0) await new Promise((r) => setTimeout(r, 500));
    await sampleFull(drawerId);
  });
}
/** 앱을 열 때: 전에 다 못 채운 예시를 이어서 */
export async function resumeSampleRest(): Promise<void> {
  for (const d of await listDrawers()) if (d.sample && !d.building && (await getSampleRest(d.id))) queueRest(d.id);
}
async function fillRest(drawerId: string): Promise<void> {
  const rest = await getSampleRest(drawerId);
  if (!rest) return;
  const gone = async () => {
    const d = await peekDrawer(drawerId);
    if (d && !d.deletedAt) return false;
    await setSampleRest(drawerId, null);
    return true;
  };
  const key = rest.key as SampleKey;
  const spec: SampleSpec | undefined = SAMPLE_SPECS[key];
  if (!spec || (await gone())) return void (await setSampleRest(drawerId, null));
  const dir = `/samples/${key}/`;
  // 문서 먼저 (사진은 썸네일이 이미 보여요 · 문서는 아직 없어요), 그다음 원본 사진
  if (rest.docs) {
    const docs = await Promise.all(spec.docs.map((x) => getDoc(dir, x)));
    if (docs.some((f) => !f)) return; // 다 받았을 때만 넣어요 (반쪽 문서 X) — 다음에 이어서
    if (await gone()) return;
    const made: { id: string; origin: SampleOrigin }[] = [];
    await putSampleDocs(drawerId, key, spec, await getFirstVisitDay(), docs, await getPack(dir), made);
    await setPickOrigins(made);
    rest.docs = false;
    await setSampleRest(drawerId, rest);
  }
  while (rest.imgs.length) {
    const [id, file] = rest.imgs[0];
    const f = await getFile(dir + file, file, "image/webp", true);
    if (!f) return; // 인터넷이 끊겼어요 — 다음에 이어서
    if (await gone()) return;
    await setPickImage(id, f);
    rest.imgs.shift();
    await setSampleRest(drawerId, rest);
    await breathe();
  }
  await setSampleRest(drawerId, null);
}

/** 🎨 보드 맨 위 "디자인 시스템" 구역 (D169). 자료는 그 아래로 저절로 놓여요 */
/** 글꼴을 불러 두고 기다려요 (최대 3초). 못 불러오면 기본 글꼴 길이로 재요 [가정: 차이는 몇 px] */
async function fontsReady(ids: FontId[]) {
  if (typeof document === "undefined") return;
  ids.forEach(ensureFont);
  const all = ids.map((id) => document.fonts.load(`400 16px ${fontOf(id).family}`).catch(() => null));
  await Promise.race([Promise.all(all), new Promise((r) => setTimeout(r, 3000))]);
}
let pen: CanvasRenderingContext2D | null = null;
/** 보드 글이 실제로 차지하는 가로 길이 (가장 긴 줄) */
function textWidth(t: string, size: number, font: FontId = "pretendard", weight = 500) {
  if (typeof document === "undefined") return 300;
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return 300;
  pen.font = `${weight} ${size}px ${fontOf(font).family}`;
  return Math.max(...t.split("\n").map((l) => pen!.measureText(l).width));
}

function systemBoard(label: string, s: SampleSystem, cover: { id: string; ratio: number } | null): BoardItem[] {
  const out: BoardItem[] = [];
  let z = 1;
  const base = { rotate: 0 };
  const text = (x: number, y: number, w: number, h: number, t: string, size: number, more: { font?: FontId; weight?: number; color?: string } = {}) =>
    out.push({ ...base, id: crypto.randomUUID(), type: "text", x, y, w, h, z: z++, text: t, bg: null, font: more.font ?? "pretendard", weight: more.weight ?? 500, size, color: more.color ?? "#262626", align: "left" });
  // 📐 세 칸(컬러 · 글꼴 · 로고) 가로 배치 (사용자 2026-12-21, D285): 양옆 여백 M 같게,
  //    보이는 칸 사이 간격 G 같게 — 글꼴 칸은 글자 자리(300)가 아니라 실제 글 길이로 재요
  const FX = 40, FW = 1200, M = 48;
  const rules = s.rules.map((r) => `· ${r}`).join("\n");
  const typeW = Math.min(300, Math.ceil(Math.max(textWidth(s.title[1], 36, s.title[0], s.title[2]), textWidth(s.body[1], 15, s.body[0]), textWidth(rules, 14))) + 4);
  const coverW = cover ? (cover.ratio >= 1 ? 220 : Math.round(300 * cover.ratio)) : 0;
  const A = FX + M, RIGHT = FX + FW - M;
  const G = Math.round((RIGHT - A - 494 - typeW - coverW) / 2);
  const B = A + 494 + G;
  out.push({ ...base, id: crypto.randomUUID(), type: "frame", name: "디자인 시스템", x: FX, y: 40, w: FW, h: 440, z: 0 });
  text(A, 60, 640, 40, `${label} · 디자인 시스템`, 26, { weight: 800 });
  text(A, 116, 200, 22, "컬러", 14, { color: "#737373", weight: 600 });
  s.colors.forEach(([hex, name], i) => {
    const x = A + i * 128;
    out.push({ ...base, id: crypto.randomUUID(), type: "shape", kind: "rect", x, y: 144, w: 110, h: 110, z: z++, color: "#e5e5e5", size: 2, fillColor: hex, radius: 12 });
    text(x, 262, 120, 22, hex, 14, { weight: 700 });
    text(x, 284, 124, 36, name, 12, { color: "#525252" });
  });
  text(A, 336, 200, 22, "톤", 14, { color: "#737373", weight: 600 });
  text(A, 362, 494, 60, s.tone, 20, { weight: 700, color: s.colors[0][0] });
  text(B, 116, 200, 22, "글꼴", 14, { color: "#737373", weight: 600 });
  text(B, 140, 300, 64, s.title[1], 36, { font: s.title[0], weight: s.title[2], color: s.colors[0][0] });
  text(B, 210, 300, 26, s.body[1], 15, { font: s.body[0] });
  text(B, 256, 200, 22, "규칙", 14, { color: "#737373", weight: 600 });
  text(B, 280, 300, 180, rules, 14, { color: "#404040" });
  if (cover) {
    const w = coverW;
    out.push({ ...base, id: cover.id, type: "pick", pickId: cover.id, x: RIGHT - w, y: 116, w, h: Math.round(w / cover.ratio), z: z++ });
  }
  return out;
}

/** 따라 하기 연습용 예시 (D168): 있으면 그것, 없으면 새로 만들어요. 내 프로젝트는 건드리지 않아요 */
const making = new Map<SampleKey, Promise<string>>();
export function sampleForTour(key: SampleKey = "moru", label?: string): Promise<string> {
  // 동시에 두 번 불려도 (따라 하기 + 소개 링크, 개발 모드의 두 번 실행) 예시는 하나만 만들어요
  const busy = making.get(key);
  if (busy) return busy;
  const job = findOrMakeSample(key, label).finally(() => making.delete(key));
  making.set(key, job);
  return job;
}
async function findOrMakeSample(key: SampleKey, label?: string): Promise<string> {
  const name = SAMPLE_SPECS[key].name;
  const d = (await listDrawers()).find((x) => x.sample && x.name === name);
  if (d && !d.building) return d.id;
  if (d) await purgeBuildingSample(d.id); // 만들다 멈춘 예시는 지우고 새로 (D205)
  if (!(await canKeepFiles())) throw new FilesBlockedError();
  return createSampleDrawer(key, label);
}

/** 예시만 모두 지워요 (D169). 내가 만든 프로젝트 · 자료는 그대로 — 예시 사진을 내 프로젝트에도 담았으면 그 사진도 남아요 */
/** 하나가 안 지워져도 나머지는 끝까지 지우고, 지운 뒤 정말 없어졌는지 다시 봐요 (D212). 남은 예시 이름을 돌려줘요 */
export async function removeAllSamples(): Promise<string[]> {
  await removeSampleDrawers((await listDrawers()).filter((d) => d.sample).map((d) => d.id)).catch(() => {}); // 한꺼번에 (D239)
  return (await listDrawers()).filter((d) => d.sample).map((d) => d.name);
}

let cleaning = false;
/** 예전 예시(카페 브랜딩 · 그린핏 앱 런칭)를 한 번 지워요 (D169). 예시 표시가 있는 것만 */
export async function removeOldSamples(): Promise<void> {
  // 🎁 만들다 멈춘 예시 (창을 닫았거나 오류): 3분이 지나도 '만드는 중'이면 지워요 (D205). 다 만든 예시는 그대로
  for (const d of await listDrawers()) if (d.sample && d.building && Date.now() - Date.parse(d.updatedAt) > 180_000) await purgeBuildingSample(d.id).catch(() => {});
  if (cleaning) return;
  cleaning = true;
  try {
    await finishSampleRemovals().catch(() => {}); // 지우다 끊긴 예시 마저 (D239)
    for (const d of await listDrawers()) if (d.sample && /^예시 · (카페 브랜딩|그린핏 앱 런칭)/.test(d.name)) await removeSampleDrawer(d.id);
  } finally {
    cleaning = false;
  }
}

let filling = false;
/** 🎁 전에 만든 예시 자료에 출처 채우기 (D174). 예시 프로젝트 안에서 메모 · 파일 이름이 예시 목록과 똑같은 것만 —
 * 사용자가 예시에 넣은 자료나 출처를 모르는 자료는 그대로 내 자료예요. 지우거나 바꾸는 건 없어요 */
export async function fillSampleOrigins(): Promise<number> {
  if (filling) return 0;
  filling = true;
  try {
    const drawers = (await listDrawers()).filter((d) => d.sample);
    if (!drawers.length) return 0;
    const picks = await listPicks();
    const list: { id: string; origin: SampleOrigin }[] = [];
    for (const d of drawers) {
      const found = SAMPLES.find((s) => s.spec.name === d.name);
      if (!found) continue;
      const { key, spec } = found;
      const memo = new Map(spec.items.map((it) => [(it.memo ?? "").trim().slice(0, MEMO_MAX), it.f]));
      const docs = new Map(spec.docs.map((x) => [x.name, x.f]));
      for (const p of picks) {
        if (p.origin || p.deletedAt || !p.drawerIds.includes(d.id)) continue;
        const file = p.kind === "image" ? memo.get(p.memo) : p.kind === "file" ? docs.get(p.fileName ?? "") : undefined;
        if (file) list.push({ id: p.id, origin: { sample: key, name: spec.label, file, v: SAMPLE_POLICY_V } });
      }
    }
    return await setPickOrigins(list);
  } finally {
    filling = false;
  }
}

/** 예시 사진 수 (홈 카드에 써요) */
export const sampleCount = (s: SampleSpec) => ({ img: s.items.length, doc: s.docs.length });
