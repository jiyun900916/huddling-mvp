// 🎁 예시 드로어 만들기 (decisions D55 · slices S26d)
// "예시 · 카페 브랜딩": 협업 정보 · 📅 일정 3개 · 📌 레퍼런스 3주제 · ✅ 컨펌 자료(바뀐 점) · 🏁 최종본 버전
// 그림은 브라우저에서 바로 그린 가짜 이미지예요. 크기·비율을 일부러 여러 가지로 (정사각 · 세로 · 가로 · 아주 긴 가로)

import { prepareImage } from "@/lib/image";
import {
  createDrawer,
  markSampleDrawer,
  saveSchedule,
  savePick,
  setApproved,
  setDrawerInfo,
  updatePickChanges,
  updatePickInfo,
} from "@/lib/store";
import type { PickStage, PlanTask } from "@/lib/types";

export const SAMPLE_NAME = "예시 · 카페 브랜딩";

type Art = { w: number; h: number; bg: [string, string]; ink: string; big: string; small: string; shape: "circle" | "cup" | "grid" | "stripes" | "wave" };

/** 가짜 디자인 그림 한 장 */
async function draw(a: Art): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = a.w;
  c.height = a.h;
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, a.w, a.h);
  g.addColorStop(0, a.bg[0]);
  g.addColorStop(1, a.bg[1]);
  x.fillStyle = g;
  x.fillRect(0, 0, a.w, a.h);
  const m = Math.min(a.w, a.h);
  x.fillStyle = a.ink;
  x.strokeStyle = a.ink;
  x.globalAlpha = 0.9;
  if (a.shape === "circle") {
    x.beginPath();
    x.arc(a.w / 2, a.h * 0.42, m * 0.22, 0, Math.PI * 2);
    x.fill();
  } else if (a.shape === "cup") {
    x.lineWidth = m * 0.035;
    const cx = a.w / 2;
    const cy = a.h * 0.42;
    const r = m * 0.2;
    x.beginPath();
    x.moveTo(cx - r, cy - r * 0.6);
    x.lineTo(cx - r * 0.75, cy + r * 0.8);
    x.lineTo(cx + r * 0.75, cy + r * 0.8);
    x.lineTo(cx + r, cy - r * 0.6);
    x.closePath();
    x.stroke();
    x.beginPath();
    x.arc(cx + r * 1.05, cy, r * 0.35, -Math.PI / 2, Math.PI / 2);
    x.stroke();
  } else if (a.shape === "grid") {
    const n = 4;
    const s = m / (n + 2);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        x.globalAlpha = 0.25 + ((i + j) % 3) * 0.25;
        x.fillRect(a.w / 2 - (n * s) / 2 + i * s + 4, a.h * 0.12 + j * s + 4, s - 8, s - 8);
      }
  } else if (a.shape === "stripes") {
    const cols = ["#f4a68f", "#f7d58b", "#a8d8c5", "#c9b8ef", "#a9cdee"];
    cols.forEach((col, i) => {
      x.globalAlpha = 1;
      x.fillStyle = col;
      x.fillRect((a.w / cols.length) * i, 0, a.w / cols.length + 1, a.h * 0.72);
    });
    x.fillStyle = a.ink;
  } else {
    x.lineWidth = m * 0.03;
    for (let k = 0; k < 3; k++) {
      x.beginPath();
      for (let px = 0; px <= a.w; px += 8) x.lineTo(px, a.h * (0.3 + k * 0.12) + Math.sin(px / (a.w / 6) + k) * m * 0.06);
      x.stroke();
    }
  }
  x.globalAlpha = 1;
  x.textAlign = "center";
  x.font = `bold ${Math.round(m * 0.13)}px sans-serif`;
  x.fillText(a.big, a.w / 2, a.h * 0.82);
  x.font = `${Math.round(m * 0.055)}px sans-serif`;
  x.globalAlpha = 0.7;
  x.fillText(a.small, a.w / 2, a.h * 0.92);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("그림 실패"))), "image/png"));
}

const day = (d: string, t = "14:00:00") => new Date(`${d}T${t}`).toISOString();

/** 예시 드로어를 만들고 id를 돌려줘요 */
export async function createSampleDrawer(): Promise<string> {
  const d = await createDrawer(SAMPLE_NAME);
  await markSampleDrawer(d.id);
  await setDrawerInfo(d.id, {
    periodStart: "2026-12-01",
    periodEnd: "2026-12-20",
    ownerKind: "협업",
    owner: "달빛로스터리",
    status: "doing",
    note: "동네 카페 리브랜딩 — 로고 · 포스터 · 메뉴판. (🎁 예시 드로어예요. 마음껏 눌러 보고 지워도 돼요)",
    people: [
      { role: "대표", name: "박대표", confirm: true },
      { role: "디자인", name: "나" },
      { role: "회계", name: "이경리" },
    ],
  });

  const task = (name: string, color: string, plan: [string, string], actual: [string, string] | null): PlanTask => ({
    id: crypto.randomUUID(),
    name,
    color,
    plan: { start: plan[0], end: plan[1] },
    actual: actual ? { start: actual[0], end: actual[1] } : null,
  });
  const logo = task("로고", "#c9b8ef", ["2026-12-01", "2026-12-05"], ["2026-12-01", "2026-12-07"]);
  const poster = task("포스터", "#f4a68f", ["2026-12-06", "2026-12-12"], ["2026-12-08", "2026-12-12"]);
  const menu = task("메뉴판", "#a8d8c5", ["2026-12-13", "2026-12-20"], null);
  await saveSchedule(d.id, {
    tasks: [logo, poster, menu],
    days: { "2026-12-12": [{ id: crypto.randomUUID(), text: "포스터 최종 파일 보내기", done: true }, { id: crypto.randomUUID(), text: "메뉴판 가격표 받기", done: false }] },
  });

  type Item = { art: Art; stage: PickStage; memo?: string; topic?: string; taskId?: string; at: string; changes?: string[]; approve?: boolean };
  const items: Item[] = [
    // 📌 레퍼런스 — 3주제 · 여러 크기
    { stage: "ref", topic: "로고 무드", at: day("2026-11-28", "10:12:05"), memo: "둥근 심볼 · 따뜻한 느낌", art: { w: 1200, h: 1200, bg: ["#fff4e8", "#f7d58b"], ink: "#5a3e2b", big: "MOON", small: "round mark", shape: "circle" } },
    { stage: "ref", topic: "로고 무드", at: day("2026-11-28", "10:15:41"), memo: "선으로만 그린 컵", art: { w: 900, h: 1200, bg: ["#f3efe9", "#e2d6c8"], ink: "#3b3b3b", big: "CUP", small: "line icon", shape: "cup" } },
    { stage: "ref", topic: "로고 무드", at: day("2026-11-29", "21:03:10"), art: { w: 1600, h: 900, bg: ["#2f2a44", "#4a3f6b"], ink: "#f3e9d2", big: "NIGHT", small: "dark version", shape: "circle" } },
    { stage: "ref", topic: "포스터 레이아웃", at: day("2026-11-30", "13:20:00"), memo: "숫자 크게 · 아래 정보", art: { w: 800, h: 1400, bg: ["#ffe1d6", "#f4a68f"], ink: "#2b2b2b", big: "12", small: "grand open", shape: "grid" } },
    { stage: "ref", topic: "포스터 레이아웃", at: day("2026-11-30", "13:22:30"), art: { w: 1000, h: 1300, bg: ["#e9f4ff", "#a9cdee"], ink: "#1f3a5a", big: "SALE", small: "grid poster", shape: "grid" } },
    { stage: "ref", topic: "포스터 레이아웃", at: day("2026-11-30", "13:25:12"), memo: "가로 배너형", art: { w: 2400, h: 800, bg: ["#fff8e6", "#f7d58b"], ink: "#4a3a10", big: "OPEN", small: "wide banner", shape: "wave" } },
    { stage: "ref", topic: "컬러 팔레트", at: day("2026-12-01", "09:00:45"), memo: "파스텔 5색", art: { w: 1800, h: 600, bg: ["#ffffff", "#f5f5f5"], ink: "#333333", big: "PALETTE", small: "pastel 5", shape: "stripes" } },
    { stage: "ref", topic: "컬러 팔레트", at: day("2026-12-01", "09:04:02"), art: { w: 1000, h: 1000, bg: ["#e8f6ef", "#a8d8c5"], ink: "#1f4a3a", big: "MINT", small: "sub color", shape: "wave" } },
    // ✅ 컨펌 자료 — 바뀐 점 포함
    { stage: "confirm", taskId: logo.id, at: day("2026-12-03", "16:42:07"), memo: "대표님: 컵이 더 잘 보였으면", changes: ["둥근 심볼 3안 중 2안으로 좁힘", "글자를 영문 MOON으로 바꿈"], art: { w: 1200, h: 1200, bg: ["#fff4e8", "#f7d58b"], ink: "#5a3e2b", big: "MOON", small: "logo 1st", shape: "circle" } },
    { stage: "confirm", taskId: logo.id, at: day("2026-12-05", "11:08:53"), memo: "대표님 OK, 색만 한 번 더", changes: ["원 → 컵 모양 심볼로", "선 굵기 4px → 6px", "글꼴 굵기 한 단계 낮춤"], art: { w: 1200, h: 1200, bg: ["#f3efe9", "#e2d6c8"], ink: "#5a3e2b", big: "MOON", small: "logo 2nd", shape: "cup" } },
    { stage: "confirm", taskId: poster.id, at: day("2026-12-09", "18:30:21"), changes: ["날짜 숫자 크게(화면 1/3)", "지도 QR 오른쪽 아래로"], art: { w: 900, h: 1300, bg: ["#ffe1d6", "#f4a68f"], ink: "#2b2b2b", big: "12.20", small: "poster 1st", shape: "grid" } },
    { stage: "confirm", taskId: menu.id, at: day("2026-12-12", "15:02:44"), memo: "가격 확정 전", art: { w: 1400, h: 1000, bg: ["#e8f6ef", "#a8d8c5"], ink: "#1f4a3a", big: "MENU", small: "draft", shape: "wave" } },
    // 🏁 최종본 — 로고 v1~v3 (⭐ v2) · 포스터 v1~v2
    { stage: "final", taskId: logo.id, at: day("2026-12-06", "10:00:00"), changes: ["컨펌 2차안 그대로 정리", "흑백 · 컬러 두 벌"], art: { w: 1200, h: 1200, bg: ["#ffffff", "#f3efe9"], ink: "#5a3e2b", big: "MOON", small: "final v1", shape: "cup" } },
    { stage: "final", taskId: logo.id, at: day("2026-12-07", "14:21:09"), approve: true, memo: "인쇄소 전달본", changes: ["갈색 #5a3e2b → #4a3020 (조금 더 진하게)", "컵 손잡이 간격 넓힘", "작은 크기용 단순 버전 추가"], art: { w: 1200, h: 1200, bg: ["#fff4e8", "#f3e2c8"], ink: "#4a3020", big: "MOON", small: "final v2", shape: "cup" } },
    { stage: "final", taskId: logo.id, at: day("2026-12-10", "09:45:30"), memo: "대표님이 써 보자 한 야간 버전", changes: ["밤 배경용 반전 색"], art: { w: 1200, h: 1200, bg: ["#2f2a44", "#4a3f6b"], ink: "#f3e9d2", big: "MOON", small: "final v3", shape: "cup" } },
    { stage: "final", taskId: poster.id, at: day("2026-12-11", "17:12:00"), changes: ["1차 컨펌 반영"], art: { w: 900, h: 1300, bg: ["#ffe1d6", "#f4a68f"], ink: "#2b2b2b", big: "12.20", small: "poster v1", shape: "grid" } },
    { stage: "final", taskId: poster.id, at: day("2026-12-12", "13:58:16"), changes: ["오픈 시간 10시 → 9시", "아래 여백 넓힘"], art: { w: 900, h: 1300, bg: ["#ffe9df", "#f4a68f"], ink: "#2b2b2b", big: "12.20", small: "poster v2", shape: "grid" } },
  ];

  const approve = new Map<string, { ids: string[]; on: string | null }>();
  for (const it of items) {
    const prepared = await prepareImage(await draw(it.art));
    const p = await savePick({ kind: "image", ...prepared, memo: it.memo, drawerId: d.id, stage: it.stage, topic: it.topic, taskId: it.taskId });
    await updatePickInfo(p.id, { stage: it.stage, topic: it.topic ?? "", taskId: it.taskId ?? null, stampAt: it.at });
    if (it.changes) await updatePickChanges(p.id, it.changes);
    if (it.stage === "final" && it.taskId) {
      const g = approve.get(it.taskId) ?? { ids: [], on: null };
      g.ids.push(p.id);
      if (it.approve) g.on = p.id;
      approve.set(it.taskId, g);
    }
  }
  for (const g of approve.values()) if (g.on) await setApproved(g.ids, g.on);
  return d.id;
}
