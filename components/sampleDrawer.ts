// 🎁 예시 프로젝트 만들기 (decisions D55 · D169)
// 예시 여덟 개: 기본 6개(모루 커피 · 오브제 · 바다빛 축제 · 소금빵 가게 · 원룸 인테리어 · 스몰웨딩) + 더 보기 2개(온결 · 여백 매거진). 내용은 sampleProjects.ts (D169 · D171)
// 그림 · 문서는 예시를 만들 때만 public/samples에서 받아요 → 첫 화면은 느려지지 않아요
// 날짜는 처음 들어온 날을 기준으로 놓아요 (D169)

import { startJob } from "./progress";
import { ensureFont, fontOf } from "@/lib/fonts";
import { SAMPLE_SEEN } from "./sampleSeen";
import { addFiles } from "./addFiles";
import { prepareImage } from "@/lib/image";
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
  canKeepFiles,
  FilesBlockedError,
  StorageFullError,
  setPickSeen,
} from "@/lib/store";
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
async function getFile(url: string, name: string, type: string): Promise<File | null> {
  try {
    const r = await fetch(url);
    return r.ok ? new File([await r.arrayBuffer()], name, { type }) : null;
  } catch {
    return null; // 인터넷이 끊겼으면 그 자료만 빼고 만들어요
  }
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

export async function createSampleDrawer(key: SampleKey = "moru"): Promise<string> {
  const spec: SampleSpec = SAMPLE_SPECS[key];
  // ⏳ 만들 단계 수를 처음부터 정해요: 받기 1 + 자료 + 문서 + 마무리 1 (D281)
  const job = startJob(1 + spec.items.length + spec.docs.length + 1, "예시 만드는 중");
  try {
    return await buildSample(key, spec, job.tick);
  } finally {
    job.end();
  }
}

async function buildSample(key: SampleKey, spec: SampleSpec, tick: () => void): Promise<string> {
  const base = await getFirstVisitDay();
  const dir = `/samples/${key}/`;
  // 그림 · 문서를 한꺼번에 받아 둬요
  const [imgs, docs] = await Promise.all([
    Promise.all(spec.items.map((it) => getFile(dir + it.f, it.f, "image/webp"))),
    Promise.all(spec.docs.map((x) => getFile(dir + x.f, x.name, MIME[x.name.split(".").pop() ?? ""] ?? "application/octet-stream"))),
  ]);

  const missing = imgs.filter((f) => !f).length + docs.filter((f) => !f).length;
  if (missing) throw new SampleDownloadError(missing); // 아직 아무것도 저장 안 했어요
  tick(); // 받기 끝

  const d = await createDrawer(spec.name);
  makingIds.add(d.id);
  try {
    await markSampleDrawer(d.id, true); // 다 만들 때까지 '만드는 중'
    await fillSample(d.id, key, spec, base, imgs, docs, tick);
    if ((await peekDrawer(d.id))?.deletedAt) throw new SampleGone(); // 만드는 사이 지웠으면 남은 것까지 치워요
    await markSampleDrawer(d.id); // 다 만들었어요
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

async function fillSample(drawerId: string, key: SampleKey, spec: SampleSpec, base: string, imgs: (File | null)[], docs: (File | null)[], tick: () => void) {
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
    return { id, name: t.name, color: t.color, plan: { start: shift(base, t.plan[0]), end: shift(base, t.plan[1]) }, actual: t.actual ? { start: shift(base, t.actual[0]), end: shift(base, t.actual[1]) } : null };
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
  const putDocs = async () => {
    docsIn = true;
    for (let i = 0; i < spec.docs.length; i++) {
      const f = docs[i];
      const when = at(spec.docs[i].d, "09:30:00");
      const file = spec.docs[i].f;
      if (f) await addFiles([f], { drawerId: d.id, stage: "doc", memo: spec.docs[i].memo, strict: true, onPick: (p) => { made.push({ id: p.id, origin: from(file) }); void updatePickInfo(p.id, { stage: "ref", topic: "", taskId: null, stampAt: when }); } });
      tick(); // 문서 하나
    }
    if (docs.some(Boolean)) await markSampleDocsAdded(d.id);
  };
  for (const { it, i } of order) {
    if (!docsIn && it.stage !== "ref") await putDocs();
    const f = imgs[i];
    if (!f) {
      tick(); // 받지 못한 자료도 한 단계로 넘겨요
      continue;
    }
    await alive();
    const taskId = ids.get(it.task);
    const topic = spec.tasks.find((t) => t.key === it.task)?.name ?? "";
    const prepared = await prepareImage(f);
    const p = await savePick({ kind: "image", ...prepared, memo: it.memo, drawerId: d.id, stage: it.stage, topic, taskId });
    made.push({ id: p.id, origin: from(it.f) });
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
  await fontsReady([spec.system.title[0], spec.system.body[0], "pretendard"]); // 글 길이를 재기 전에 글꼴부터 (D285)
  await saveBoard(d.id, systemBoard(spec.label, spec.system, cover)); // 보드 맨 위에 디자인 시스템 (D169)
  await setDrawerStatus(d.id, spec.status);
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
export function sampleForTour(key: SampleKey = "moru"): Promise<string> {
  // 동시에 두 번 불려도 (따라 하기 + 소개 링크, 개발 모드의 두 번 실행) 예시는 하나만 만들어요
  const busy = making.get(key);
  if (busy) return busy;
  const job = findOrMakeSample(key).finally(() => making.delete(key));
  making.set(key, job);
  return job;
}
async function findOrMakeSample(key: SampleKey): Promise<string> {
  const name = SAMPLE_SPECS[key].name;
  const d = (await listDrawers()).find((x) => x.sample && x.name === name);
  if (d && !d.building) return d.id;
  if (d) await purgeBuildingSample(d.id); // 만들다 멈춘 예시는 지우고 새로 (D205)
  if (!(await canKeepFiles())) throw new FilesBlockedError();
  return createSampleDrawer(key);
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
