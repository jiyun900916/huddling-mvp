// 🎁 예시 드로어 만들기 (decisions D55 · slices S26d)
// 예시 1 "카페 브랜딩"(D55) · 예시 2 가상 회사 "그린핏 앱 런칭"(D57): 협업 정보 · 📅 일정 · 📌 레퍼런스 · ✅ 컨펌 자료(바뀐 점) · 🏁 최종본 버전
// 그림은 브라우저에서 바로 그린 가짜 이미지예요. 크기·비율을 일부러 여러 가지로 (정사각 · 세로 · 가로 · 아주 긴 가로)

import { addFiles } from "./addFiles";
import { prepareImage } from "@/lib/image";
import {
  createDrawer,
  getLastDrawerId,
  listDrawers,
  listPicks,
  markSampleDocsAdded,
  markSampleDrawer,
  saveSchedule,
  savePick,
  setApproved,
  setDrawerInfo,
  updatePickChanges,
  updatePickInfo,
  wereSampleDocsAdded,
  canKeepFiles,
  FilesBlockedError,
} from "@/lib/store";
import { isDone, type DayCheck, type PickStage, type PlanTask } from "@/lib/types";
import type { DrawerInfo } from "@/lib/store";


type Shape = { w: number; h: number; bg: [string, string]; ink: string; big: string; small: string; shape: "circle" | "cup" | "grid" | "stripes" | "wave" };
/** 시안처럼 그린 그림 (D57) */
type Mock = { mock: "poster" | "app" | "card" | "subway"; w: number; h: number; bg: string; accent: string; ink: string; head: string[]; sub?: string; tag?: string; brand?: string; flip?: boolean };
type Art = Shape | Mock;

const FONT = '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const font = (px: number, w = 700) => `${w} ${Math.round(px)}px ${FONT}`;

function drawMock(x: CanvasRenderingContext2D, a: Mock) {
  const { w, h } = a;
  x.fillStyle = a.bg;
  x.fillRect(0, 0, w, h);
  const pill = (px: number, py: number, text: string, size: number, fill: string, ink: string) => {
    x.font = font(size, 600);
    const tw = x.measureText(text).width;
    x.fillStyle = fill;
    x.beginPath();
    x.roundRect(px, py, tw + size * 1.6, size * 1.9, size);
    x.fill();
    x.fillStyle = ink;
    x.textBaseline = "middle";
    x.fillText(text, px + size * 0.8, py + size * 0.95);
    x.textBaseline = "alphabetic";
  };
  const lines = (arr: string[], px: number, py: number, size: number, color: string, align: CanvasTextAlign = "left") => {
    x.fillStyle = color;
    x.textAlign = align;
    x.font = font(size, 800);
    arr.forEach((l, i) => x.fillText(l, px, py + i * size * 1.18));
    x.textAlign = "left";
  };
  if (a.mock === "poster") {
    x.fillStyle = a.accent;
    x.beginPath();
    x.arc(a.flip ? w * 0.3 : w * 0.7, h * 0.32, w * 0.36, 0, Math.PI * 2);
    x.fill();
    x.globalAlpha = 0.35;
    x.beginPath();
    x.arc(a.flip ? w * 0.75 : w * 0.22, h * 0.18, w * 0.1, 0, Math.PI * 2);
    x.fill();
    x.globalAlpha = 1;
    if (a.tag) pill(w * 0.07, h * 0.05, a.tag, w * 0.028, a.ink, a.bg);
    lines(a.head, w * 0.07, h * 0.66, w * 0.092, a.ink);
    if (a.sub) {
      x.font = font(w * 0.034, 500);
      x.fillStyle = a.ink;
      x.globalAlpha = 0.75;
      x.fillText(a.sub, w * 0.07, h * 0.66 + a.head.length * w * 0.109 + w * 0.02);
      x.globalAlpha = 1;
    }
    x.font = font(w * 0.04, 900);
    x.fillStyle = a.ink;
    x.fillText(a.brand ?? "GREENFIT", w * 0.07, h * 0.94);
    pill(w * 0.6, h * 0.9, "앱 다운로드 →", w * 0.03, a.accent, a.ink);
  } else if (a.mock === "app") {
    lines(a.head, w / 2, h * 0.07, w * 0.065, a.ink, "center");
    const fx = w * 0.12;
    const fy = h * 0.17;
    const fw = w * 0.76;
    const fh = h * 0.86;
    x.fillStyle = "#111";
    x.beginPath();
    x.roundRect(fx - 14, fy - 14, fw + 28, fh + 28, 70);
    x.fill();
    x.fillStyle = "#fff";
    x.beginPath();
    x.roundRect(fx, fy, fw, fh, 58);
    x.fill();
    x.fillStyle = "#222";
    x.font = font(fw * 0.06, 800);
    x.fillText(a.sub ?? "오늘의 운동", fx + fw * 0.08, fy + fh * 0.09);
    const cx = fx + fw / 2;
    const cy = fy + fh * 0.25;
    const r = fw * 0.22;
    x.lineWidth = fw * 0.05;
    x.strokeStyle = "#eee";
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.stroke();
    x.strokeStyle = a.accent;
    x.lineCap = "round";
    x.beginPath();
    x.arc(cx, cy, r, -Math.PI / 2, a.flip ? Math.PI * 1.1 : Math.PI * 0.6);
    x.stroke();
    x.fillStyle = "#222";
    x.textAlign = "center";
    x.font = font(fw * 0.09, 800);
    x.fillText(a.flip ? "82%" : "64%", cx, cy + fw * 0.03);
    x.textAlign = "left";
    for (let i = 0; i < 4; i++) {
      x.fillStyle = i === 0 ? a.accent : "#f2f2f2";
      x.globalAlpha = i === 0 ? 0.25 : 1;
      x.beginPath();
      x.roundRect(fx + fw * 0.08, fy + fh * (0.42 + i * 0.11), fw * 0.84, fh * 0.09, 24);
      x.fill();
      x.globalAlpha = 1;
      x.fillStyle = "#cfcfcf";
      x.beginPath();
      x.roundRect(fx + fw * 0.14, fy + fh * (0.455 + i * 0.11), fw * 0.4, fh * 0.018, 8);
      x.fill();
    }
    x.fillStyle = "#f6f6f6";
    x.fillRect(fx, fy + fh * 0.9, fw, fh * 0.1 - 40);
    for (let i = 0; i < 4; i++) {
      x.fillStyle = i === 0 ? a.accent : "#c8c8c8";
      x.beginPath();
      x.arc(fx + fw * (0.15 + i * 0.233), fy + fh * 0.94, fw * 0.025, 0, Math.PI * 2);
      x.fill();
    }
  } else if (a.mock === "card") {
    x.fillStyle = a.accent;
    x.fillRect(0, h * (a.flip ? 0.72 : 0.78), w, h);
    x.font = font(w * 0.05, 900);
    x.fillStyle = a.accent;
    x.fillText(a.tag ?? "01", w * 0.08, h * 0.13);
    lines(a.head, w * 0.08, h * 0.36, w * 0.085, a.ink);
    if (a.sub) {
      x.font = font(w * 0.035, 500);
      x.fillStyle = a.ink;
      x.globalAlpha = 0.7;
      x.fillText(a.sub, w * 0.08, h * 0.36 + a.head.length * w * 0.1 + w * 0.03);
      x.globalAlpha = 1;
    }
    for (let i = 0; i < 5; i++) {
      x.fillStyle = i === 0 ? a.ink : "rgba(0,0,0,0.25)";
      x.beginPath();
      x.arc(w * 0.08 + i * w * 0.035, h * 0.9, w * 0.009, 0, Math.PI * 2);
      x.fill();
    }
    x.font = font(w * 0.035, 900);
    x.fillStyle = a.ink;
    x.textAlign = "right";
    x.fillText(a.brand ?? "GREENFIT", w * 0.92, h * 0.91);
    x.textAlign = "left";
  } else {
    x.fillStyle = a.accent;
    x.beginPath();
    x.arc(w * 0.78, h * 0.5, h * 0.62, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = "#111";
    x.beginPath();
    x.roundRect(w * 0.72, h * 0.12, h * 0.42, h * 0.8, 36);
    x.fill();
    x.fillStyle = "#fff";
    x.beginPath();
    x.roundRect(w * 0.72 + 12, h * 0.12 + 12, h * 0.42 - 24, h * 0.8 - 24, 28);
    x.fill();
    x.fillStyle = a.accent;
    x.globalAlpha = 0.5;
    x.beginPath();
    x.arc(w * 0.72 + h * 0.21, h * 0.4, h * 0.12, 0, Math.PI * 2);
    x.fill();
    x.globalAlpha = 1;
    if (a.tag) pill(w * 0.05, h * 0.12, a.tag, h * 0.05, a.ink, a.bg);
    lines(a.head, w * 0.05, h * 0.42, h * 0.15, a.ink);
    if (a.sub) {
      x.font = font(h * 0.055, 500);
      x.fillStyle = a.ink;
      x.globalAlpha = 0.75;
      x.fillText(a.sub, w * 0.05, h * 0.42 + a.head.length * h * 0.177 + h * 0.02);
      x.globalAlpha = 1;
    }
    const q = h * (a.flip ? 0.3 : 0.2); // flip = QR 1.5배 (2차)
    const qx = w - q - h * 0.08;
    const qy = h - q - h * 0.08;
    x.fillStyle = "#fff";
    x.fillRect(qx - 8, qy - 8, q + 16, q + 16);
    x.fillStyle = "#111";
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) if ((i * 3 + j * 5 + i * j) % 3 !== 0 || i % 6 === 0 || j % 6 === 0) x.fillRect(qx + (i * q) / 7, qy + (j * q) / 7, q / 7, q / 7);
    x.font = font(h * 0.06, 900);
    x.fillStyle = a.ink;
    x.fillText(a.brand ?? "GREENFIT", w * 0.05, h * 0.9);
  }
}

/** 가짜 디자인 그림 한 장 */
async function draw(a: Art): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = a.w;
  c.height = a.h;
  const x = c.getContext("2d")!;
  if ("mock" in a) {
    drawMock(x, a);
    return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("그림 실패"))), "image/png"));
  }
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

type Item = { art: Art; stage: PickStage; memo?: string; topic?: string; task?: string; at: string; changes?: string[]; approve?: boolean };
type Spec = {
  name: string;
  info: DrawerInfo;
  tasks: { key: string; name: string; color: string; plan: [string, string]; actual: [string, string] | null }[];
  days: Record<string, [string, boolean, (Pick<DayCheck, "state" | "rank"> & { task?: string })?][]>;
  items: Item[];
};

// ---------- 예시 1: 카페 브랜딩 (D55) ----------
const CAFE: Spec = {
  name: "예시 · 카페 브랜딩",
  info: {
    periodStart: "2026-12-01",
    periodEnd: "2026-12-20",
    ownerKind: "협업",
    owner: "달빛로스터리",
    status: "doing",
    note: "동네 카페 리브랜딩 — 로고 · 포스터 · 메뉴판. (예시 프로젝트예요. 마음껏 눌러 보고 지워도 돼요)",
    people: [
      { role: "대표", name: "박대표", confirm: true },
      { role: "디자인", name: "나" },
      { role: "회계", name: "이경리" },
    ],
  },
  tasks: [
    { key: "logo", name: "로고", color: "#c9b8ef", plan: ["2026-12-01", "2026-12-05"], actual: ["2026-12-01", "2026-12-07"] },
    { key: "poster", name: "포스터", color: "#f4a68f", plan: ["2026-12-06", "2026-12-12"], actual: ["2026-12-08", "2026-12-12"] },
    { key: "menu", name: "메뉴판", color: "#a8d8c5", plan: ["2026-12-13", "2026-12-20"], actual: null },
  ],
  days: {
    "2026-12-07": [["로고 PNG · SVG 파일 대표님께 보내기", true, { task: "logo" }]],
    "2026-12-12": [["포스터 A2 인쇄용 PDF 인쇄소에 보내기", true, { task: "poster", rank: "high" }], ["음료 12가지 가격표 대표님께 받기", false, { task: "menu", state: "hold", rank: "high" }]],
    "2026-12-15": [["대표 메뉴 3개 사진 고르기", false, { task: "menu", state: "doing" }], ["로고 최소 크기와 여백 규칙 적기", false, { task: "logo", rank: "low" }]],
    "2026-12-17": [["1m 떨어져서 가격이 읽히는지 보기", false, { task: "menu" }]],
    "2026-12-18": [["코팅지 · 일반지 견적 비교하기", false, { task: "menu", rank: "low" }]],
  },
  items: [
    { stage: "ref", topic: "로고 무드", at: day("2026-11-28", "10:12:05"), memo: "둥근 심볼 · 따뜻한 느낌", art: { w: 1200, h: 1200, bg: ["#fff4e8", "#f7d58b"], ink: "#5a3e2b", big: "MOON", small: "round mark", shape: "circle" } },
    { stage: "ref", topic: "로고 무드", at: day("2026-11-28", "10:15:41"), memo: "선으로만 그린 컵", art: { w: 900, h: 1200, bg: ["#f3efe9", "#e2d6c8"], ink: "#3b3b3b", big: "CUP", small: "line icon", shape: "cup" } },
    { stage: "ref", topic: "로고 무드", at: day("2026-11-29", "21:03:10"), art: { w: 1600, h: 900, bg: ["#2f2a44", "#4a3f6b"], ink: "#f3e9d2", big: "NIGHT", small: "dark version", shape: "circle" } },
    { stage: "ref", topic: "포스터 레이아웃", at: day("2026-11-30", "13:20:00"), memo: "숫자 크게 · 아래 정보", art: { w: 800, h: 1400, bg: ["#ffe1d6", "#f4a68f"], ink: "#2b2b2b", big: "12", small: "grand open", shape: "grid" } },
    { stage: "ref", topic: "포스터 레이아웃", at: day("2026-11-30", "13:22:30"), art: { w: 1000, h: 1300, bg: ["#e9f4ff", "#a9cdee"], ink: "#1f3a5a", big: "SALE", small: "grid poster", shape: "grid" } },
    { stage: "ref", topic: "포스터 레이아웃", at: day("2026-11-30", "13:25:12"), memo: "가로 배너형", art: { w: 2400, h: 800, bg: ["#fff8e6", "#f7d58b"], ink: "#4a3a10", big: "OPEN", small: "wide banner", shape: "wave" } },
    { stage: "ref", topic: "컬러 팔레트", at: day("2026-12-01", "09:00:45"), memo: "파스텔 5색", art: { w: 1800, h: 600, bg: ["#ffffff", "#f5f5f5"], ink: "#333333", big: "PALETTE", small: "pastel 5", shape: "stripes" } },
    { stage: "ref", topic: "컬러 팔레트", at: day("2026-12-01", "09:04:02"), art: { w: 1000, h: 1000, bg: ["#e8f6ef", "#a8d8c5"], ink: "#1f4a3a", big: "MINT", small: "sub color", shape: "wave" } },
    { stage: "confirm", task: "logo", at: day("2026-12-03", "16:42:07"), memo: "대표님: 컵이 더 잘 보였으면", changes: ["둥근 심볼 3안 중 2안으로 좁힘", "글자를 영문 MOON으로 바꿈"], art: { w: 1200, h: 1200, bg: ["#fff4e8", "#f7d58b"], ink: "#5a3e2b", big: "MOON", small: "logo 1st", shape: "circle" } },
    { stage: "confirm", task: "logo", at: day("2026-12-05", "11:08:53"), memo: "대표님 OK, 색만 한 번 더", changes: ["원 → 컵 모양 심볼로", "선 굵기 4px → 6px", "글꼴 굵기 한 단계 낮춤"], art: { w: 1200, h: 1200, bg: ["#f3efe9", "#e2d6c8"], ink: "#5a3e2b", big: "MOON", small: "logo 2nd", shape: "cup" } },
    { stage: "confirm", task: "poster", at: day("2026-12-09", "18:30:21"), changes: ["날짜 숫자 크게(화면 1/3)", "지도 QR 오른쪽 아래로"], art: { w: 900, h: 1300, bg: ["#ffe1d6", "#f4a68f"], ink: "#2b2b2b", big: "12.20", small: "poster 1st", shape: "grid" } },
    { stage: "confirm", task: "menu", at: day("2026-12-12", "15:02:44"), memo: "가격 확정 전", art: { w: 1400, h: 1000, bg: ["#e8f6ef", "#a8d8c5"], ink: "#1f4a3a", big: "MENU", small: "draft", shape: "wave" } },
    { stage: "final", task: "logo", at: day("2026-12-06", "10:00:00"), changes: ["컨펌 2차안 그대로 정리", "흑백 · 컬러 두 벌"], art: { w: 1200, h: 1200, bg: ["#ffffff", "#f3efe9"], ink: "#5a3e2b", big: "MOON", small: "final v1", shape: "cup" } },
    { stage: "final", task: "logo", at: day("2026-12-07", "14:21:09"), approve: true, memo: "인쇄소 전달본", changes: ["갈색 #5a3e2b → #4a3020 (조금 더 진하게)", "컵 손잡이 간격 넓힘", "작은 크기용 단순 버전 추가"], art: { w: 1200, h: 1200, bg: ["#fff4e8", "#f3e2c8"], ink: "#4a3020", big: "MOON", small: "final v2", shape: "cup" } },
    { stage: "final", task: "logo", at: day("2026-12-10", "09:45:30"), memo: "대표님이 써 보자 한 야간 버전", changes: ["밤 배경용 반전 색"], art: { w: 1200, h: 1200, bg: ["#2f2a44", "#4a3f6b"], ink: "#f3e9d2", big: "MOON", small: "final v3", shape: "cup" } },
    { stage: "final", task: "poster", at: day("2026-12-11", "17:12:00"), changes: ["1차 컨펌 반영"], art: { w: 900, h: 1300, bg: ["#ffe1d6", "#f4a68f"], ink: "#2b2b2b", big: "12.20", small: "poster v1", shape: "grid" } },
    { stage: "final", task: "poster", at: day("2026-12-12", "13:58:16"), changes: ["오픈 시간 10시 → 9시", "아래 여백 넓힘"], art: { w: 900, h: 1300, bg: ["#ffe9df", "#f4a68f"], ink: "#2b2b2b", big: "12.20", small: "poster v2", shape: "grid" } },
  ],
};

// ---------- 예시 2: 가상 회사 그린핏 앱 런칭 캠페인 (D57) — 실제 회사가 아니에요 ----------
const KV = { w: 1080, h: 1350 };
const APP = { w: 1242, h: 2688 };
const SQ = { w: 1080, h: 1080 };
const SUB = { w: 3000, h: 1000 };
const GREENFIT: Spec = {
  name: "예시 · 그린핏 앱 런칭",
  info: {
    periodStart: "2026-11-24",
    periodEnd: "2026-12-19",
    ownerKind: "협업",
    owner: "그린핏 (가상 회사)",
    status: "doing",
    note: "홈트레이닝 앱 '그린핏' 겨울 런칭 캠페인 — 키비주얼 · 앱 스토어 화면 · SNS 카드뉴스 · 지하철 광고. (가상 회사 예시예요)",
    people: [
      { role: "마케팅 팀장", name: "최다은", confirm: true },
      { role: "브랜드", name: "정우진" },
      { role: "앱 PM", name: "한서연" },
      { role: "디자인", name: "나" },
    ],
  },
  tasks: [
    { key: "kv", name: "키비주얼", color: "#a8d8c5", plan: ["2026-11-24", "2026-11-28"], actual: ["2026-11-24", "2026-12-01"] },
    { key: "store", name: "앱 스토어 화면", color: "#a9cdee", plan: ["2026-11-30", "2026-12-05"], actual: ["2026-12-01", "2026-12-06"] },
    { key: "sns", name: "SNS 카드뉴스", color: "#f7d58b", plan: ["2026-12-04", "2026-12-10"], actual: ["2026-12-05", "2026-12-10"] },
    { key: "subway", name: "지하철 광고", color: "#f4a68f", plan: ["2026-12-08", "2026-12-19"], actual: ["2026-12-09", "2026-12-12"] },
  ],
  days: {
    "2026-12-10": [["카드뉴스 5장 저녁 7시에 올리기", true, { task: "sns", rank: "high" }], ["지하철 광고 크기 매체사에 물어보기", true, { task: "subway" }]],
    "2026-12-12": [["지하철 광고 2차 시안 팀장님께 보내기", true, { task: "subway", rank: "high" }], ["팀장님 의견 받아 문구 고치기", false, { task: "subway", state: "doing", rank: "high" }]],
    "2026-12-16": [["인쇄용 색(CMYK)으로 바꾸기", false, { task: "subway" }], ["앱 스토어 화면 영어 문구 받기", false, { task: "store", state: "hold", rank: "low" }]],
  },
  items: [
    // 📌 레퍼런스
    { stage: "ref", topic: "키비주얼 무드", at: day("2026-11-24", "10:02:11"), memo: "밝은 민트 + 큰 원", art: { mock: "poster", ...KV, bg: "#eefaf4", accent: "#7cc8ad", ink: "#1d3b30", head: ["MOVE", "AT HOME"], sub: "reference", brand: "REF A" } },
    { stage: "ref", topic: "키비주얼 무드", at: day("2026-11-24", "10:05:37"), memo: "어두운 배경에 형광 포인트", art: { mock: "poster", ...KV, bg: "#1b1f24", accent: "#c6f36b", ink: "#ffffff", head: ["NIGHT", "RUN"], sub: "reference", brand: "REF B", flip: true } },
    { stage: "ref", topic: "앱 화면 레이아웃", at: day("2026-11-29", "15:40:02"), memo: "캡션 위 · 폰 아래", art: { mock: "app", ...APP, bg: "#f3f0ff", accent: "#9b87f5", ink: "#2a2346", head: ["하루 10분", "기록이 쌓여요"], sub: "Today" } },
    { stage: "ref", topic: "앱 화면 레이아웃", at: day("2026-11-29", "15:44:58"), art: { mock: "app", ...APP, bg: "#fff4e5", accent: "#f2a65a", ink: "#3d2a14", head: ["친구와 같이"], sub: "Friends", flip: true } },
    { stage: "ref", topic: "카드뉴스 톤", at: day("2026-12-03", "11:11:11"), memo: "숫자로 시작하는 카드", art: { mock: "card", ...SQ, bg: "#fffaf0", accent: "#f7d58b", ink: "#2b2b2b", head: ["운동, 왜 매번", "작심삼일일까?"], tag: "01", brand: "REF" } },
    { stage: "ref", topic: "카드뉴스 톤", at: day("2026-12-03", "11:13:40"), art: { mock: "card", ...SQ, bg: "#eef5ff", accent: "#a9cdee", ink: "#1f3a5a", head: ["3가지만", "기억하세요"], tag: "02", brand: "REF", flip: true } },
    // ✅ 컨펌 자료
    { stage: "confirm", task: "kv", at: day("2026-11-26", "17:20:45"), memo: "팀장님: 너무 차분해요. 겨울인데 더 힘 있게", changes: ["무드 A안(민트) 기준으로 첫 시안", "카피 '집에서 움직여요'"], art: { mock: "poster", ...KV, bg: "#eefaf4", accent: "#a8d8c5", ink: "#1d3b30", head: ["집에서", "움직여요"], sub: "그린핏 겨울 런칭", tag: "1차 시안" } },
    { stage: "confirm", task: "kv", at: day("2026-11-28", "10:31:09"), memo: "팀장님: 좋아요! 로고만 조금 더 크게", changes: ["배경 민트 → 진한 초록으로 힘 있게", "카피 '추워도, 10분' 으로 교체", "원을 왼쪽으로 옮겨 시선 흐름 바꿈"], art: { mock: "poster", ...KV, bg: "#16352b", accent: "#5fd3a1", ink: "#ffffff", head: ["추워도,", "10분"], sub: "그린핏 겨울 런칭", tag: "2차 시안", flip: true } },
    { stage: "confirm", task: "kv", at: day("2026-12-01", "09:15:27"), memo: "팀장님 최종 OK ✅", changes: ["로고 크기 120%", "CTA '앱 다운로드' 버튼 추가", "아래 여백 40px 늘림"], art: { mock: "poster", ...KV, bg: "#16352b", accent: "#5fd3a1", ink: "#ffffff", head: ["추워도,", "10분"], sub: "그린핏 겨울 런칭 · 12.01", tag: "3차 시안", flip: true } },
    { stage: "confirm", task: "store", at: day("2026-12-03", "14:02:18"), memo: "PM: 실제 앱 화면이랑 수치가 달라요", changes: ["스토어 화면 5장 중 1번 장", "캡션 2줄로"], art: { mock: "app", ...APP, bg: "#eefaf4", accent: "#5fd3a1", ink: "#16352b", head: ["하루 10분이면", "충분해요"], sub: "오늘의 운동" } },
    { stage: "confirm", task: "store", at: day("2026-12-05", "16:47:33"), memo: "PM OK, 팀장님 OK", changes: ["달성률 64% → 82% (실제 데모 값)", "캡션 '충분해요' → '달라져요'", "하단 탭 아이콘 실제 앱과 맞춤"], art: { mock: "app", ...APP, bg: "#eefaf4", accent: "#2fb67c", ink: "#16352b", head: ["하루 10분이면", "달라져요"], sub: "오늘의 운동", flip: true } },
    { stage: "confirm", task: "sns", at: day("2026-12-07", "13:25:50"), memo: "브랜드: 첫 장 문장이 길어요", changes: ["5장 구성(문제 → 해결 → 앱 소개)", "첫 장 질문형 카피"], art: { mock: "card", ...SQ, bg: "#fffaf0", accent: "#f7d58b", ink: "#2b2b2b", head: ["운동을 미루는", "진짜 이유,", "알고 계셨나요?"], tag: "01" } },
    { stage: "confirm", task: "sns", at: day("2026-12-09", "11:40:12"), memo: "브랜드 OK", changes: ["첫 장 카피 3줄 → 2줄", "아래 색 띠 넓혀 브랜드 색 강조"], art: { mock: "card", ...SQ, bg: "#fffaf0", accent: "#5fd3a1", ink: "#2b2b2b", head: ["운동, 왜", "미루게 될까?"], tag: "01", flip: true } },
    { stage: "confirm", task: "sns", at: day("2026-12-09", "11:52:30"), memo: "B안 — 노란 띠 그대로 둔 버전도 같이 보냄", changes: ["A안과 같은 카피", "아래 띠 노랑 유지 (기존 톤)"], art: { mock: "card", ...SQ, bg: "#fffaf0", accent: "#f7d58b", ink: "#2b2b2b", head: ["운동, 왜", "미루게 될까?"], tag: "01", flip: true } },
    { stage: "confirm", task: "subway", at: day("2026-12-10", "18:05:06"), memo: "팀장님: QR이 너무 작아요. 역 이름 넣을 자리도", changes: ["키비주얼을 가로로 늘림", "QR 오른쪽 아래"], art: { mock: "subway", ...SUB, bg: "#16352b", accent: "#5fd3a1", ink: "#ffffff", head: ["추워도, 10분"], sub: "지금 그린핏에서 무료로 시작", tag: "1차 시안" } },
    { stage: "confirm", task: "subway", at: day("2026-12-12", "15:38:59"), memo: "A안 — 세 안 함께 보냄, 팀장님 컨펌 대기 중", changes: ["QR 1.5배 키움", "역 이름 자리 왼쪽 위에 추가", "카피 한 줄 더: '첫 달 무료'"], art: { mock: "subway", ...SUB, bg: "#16352b", accent: "#5fd3a1", ink: "#ffffff", head: ["추워도, 10분", "첫 달 무료"], sub: "지금 그린핏에서 시작하세요", tag: "강남역 · 2차", flip: true } },
    { stage: "confirm", task: "subway", at: day("2026-12-12", "15:41:20"), memo: "B안 — 밤 시간대 눈에 띄게", changes: ["A안 기준 배경 검정 + 형광 연두 포인트", "카피 색 흰색 유지"], art: { mock: "subway", ...SUB, bg: "#15181c", accent: "#c6f36b", ink: "#ffffff", head: ["추워도, 10분", "첫 달 무료"], sub: "지금 그린핏에서 시작하세요", tag: "강남역 · 2차 B", flip: true } },
    { stage: "confirm", task: "subway", at: day("2026-12-12", "15:45:02"), memo: "C안 — 밝은 버전 (낮 역사 조명용)", changes: ["배경 밝은 민트", "글자 진한 초록으로", "QR 테두리 추가"], art: { mock: "subway", ...SUB, bg: "#eefaf4", accent: "#a8d8c5", ink: "#16352b", head: ["추워도, 10분", "첫 달 무료"], sub: "지금 그린핏에서 시작하세요", tag: "강남역 · 2차 C", flip: true } },
    // 🏁 최종본
    { stage: "final", task: "kv", at: day("2026-12-01", "13:00:00"), changes: ["3차 컨펌안 그대로 · RGB"], art: { mock: "poster", ...KV, bg: "#16352b", accent: "#5fd3a1", ink: "#ffffff", head: ["추워도,", "10분"], sub: "그린핏 겨울 런칭", tag: "FINAL", flip: true } },
    { stage: "final", task: "kv", at: day("2026-12-02", "10:20:41"), approve: true, memo: "인쇄용 CMYK · 웹용 RGB 두 벌", changes: ["인쇄용 CMYK 변환", "초록 #16352b → #14402f (인쇄 보정)", "재단 여백 3mm 추가"], art: { mock: "poster", ...KV, bg: "#14402f", accent: "#5fd3a1", ink: "#ffffff", head: ["추워도,", "10분"], sub: "그린핏 겨울 런칭", tag: "FINAL · 인쇄", flip: true } },
    { stage: "final", task: "store", at: day("2026-12-06", "09:30:15"), changes: ["2차 컨펌안 · 5장 묶음"], art: { mock: "app", ...APP, bg: "#eefaf4", accent: "#2fb67c", ink: "#16352b", head: ["하루 10분이면", "달라져요"], sub: "오늘의 운동", flip: true } },
    { stage: "final", task: "store", at: day("2026-12-06", "17:55:02"), memo: "애플 심사 반려 → 문구 수정", changes: ["'무료' 단어 빼기 (스토어 규정)", "상태 표시줄 시간 9:41로"], art: { mock: "app", ...APP, bg: "#eefaf4", accent: "#2fb67c", ink: "#16352b", head: ["하루 10분,", "기록이 달라져요"], sub: "오늘의 운동", flip: true } },
    { stage: "final", task: "store", at: day("2026-12-08", "11:12:47"), approve: true, memo: "심사 통과 ✅", changes: ["캡션 글자 크기 키움 (작은 폰 대비)", "배경 민트 한 단계 진하게"], art: { mock: "app", ...APP, bg: "#dff5ea", accent: "#2fb67c", ink: "#16352b", head: ["하루 10분,", "기록이 달라져요"], sub: "오늘의 운동", flip: true } },
    { stage: "final", task: "sns", at: day("2026-12-10", "09:00:00"), approve: true, memo: "인스타 업로드 완료", changes: ["5장 모두 1080×1080", "마지막 장에 앱 다운로드 링크"], art: { mock: "card", ...SQ, bg: "#fffaf0", accent: "#5fd3a1", ink: "#2b2b2b", head: ["운동, 왜", "미루게 될까?"], tag: "01", flip: true } },
    { stage: "final", task: "subway", at: day("2026-12-11", "16:20:33"), changes: ["1차 컨펌 반영 · 매체사 규격 3000×1000"], art: { mock: "subway", ...SUB, bg: "#16352b", accent: "#5fd3a1", ink: "#ffffff", head: ["추워도, 10분"], sub: "지금 그린핏에서 무료로 시작", tag: "강남역" } },
    { stage: "final", task: "subway", at: day("2026-12-12", "17:44:08"), memo: "2차 컨펌 대기 — 확정 전", changes: ["카피 한 줄 추가 '첫 달 무료'", "QR 1.5배", "역 이름 자리"], art: { mock: "subway", ...SUB, bg: "#16352b", accent: "#5fd3a1", ink: "#ffffff", head: ["추워도, 10분", "첫 달 무료"], sub: "지금 그린핏에서 시작하세요", tag: "강남역 · v2", flip: true } },
  ],
};

export const SAMPLES = [
  { key: "cafe", label: "카페 브랜딩", spec: CAFE },
  { key: "greenfit", label: "그린핏 앱 런칭 (가상 회사)", spec: GREENFIT },
] as const;
export type SampleKey = (typeof SAMPLES)[number]["key"];

/** 📄 예시 문서 (D138): public/samples의 진짜 파일과, Google이 누구나 보게 열어 둔 예시 링크 */
const DOCS: { file: string; name: string; type: string; memo: string }[] = [
  { file: "proposal.hwp", name: "브랜드 제안서.hwp", type: "application/x-hwp", memo: "한글 문서 예시" },
  { file: "contract.docx", name: "로고 사용 계약서.docx", type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", memo: "워드 문서 예시" },
  { file: "budget.xlsx", name: "카페 예산표.xlsx", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", memo: "엑셀 표 예시" },
  { file: "prices.cell", name: "재료 단가표.cell", type: "application/octet-stream", memo: "한셀 표 예시" },
  { file: "pitch.pptx", name: "리브랜딩 발표.pptx", type: "application/vnd.openxmlformats-officedocument.presentationml.presentation", memo: "PPT 발표 자료 예시" },
  { file: "print.pdf", name: "메뉴판 인쇄 확인서.pdf", type: "application/pdf", memo: "PDF 예시" },
];
const DOC_LINKS: [string, string][] = [
  ["Google 시트 (구글이 공개한 예시)", "https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit"],
];
/** 예시 문서를 넣고, 넣은 파일 수를 알려 줘요 */
async function addSampleDocs(drawerId: string): Promise<number> {
  const files = await Promise.all(
    DOCS.map(async (d) => {
      try {
        const r = await fetch(`/samples/${d.file}`);
        return r.ok ? new File([await r.arrayBuffer()], d.name, { type: d.type }) : null;
      } catch {
        return null; // 인터넷이 끊겼으면 그 문서만 빼고 만들어요
      }
    }),
  );
  if (!files.some(Boolean)) return 0; // 하나도 못 받으면 다음에 다시 해 봐요
  // 나중에 넣은 것이 앞에 보여서 거꾸로 넣어요
  for (const [memo, url] of [...DOC_LINKS].reverse()) await savePick({ kind: "link", url, memo, drawerId });
  for (let i = DOCS.length - 1; i >= 0; i--) {
    const f = files[i];
    if (f) await addFiles([f], { drawerId, stage: "doc", memo: DOCS[i].memo });
  }
  return files.filter(Boolean).length;
}

let filling = false;
/** 문서가 생기기 전에 만든 카페 예시에 문서를 한 번만 채워요 (D138). 채운 뒤 지운 문서는 다시 넣지 않아요 */
export async function fillOldSampleDocs(): Promise<void> {
  if (filling) return;
  filling = true;
  try {
    for (const d of await listDrawers()) {
      if (!d.sample || d.name !== CAFE.name || isDone(d) || (await wereSampleDocsAdded(d.id))) continue;
      const has = (await listPicks()).some((p) => p.drawerIds.includes(d.id) && DOCS.some((x) => x.name === p.fileName));
      const last = await getLastDrawerId();
      if (has || (await addSampleDocs(d.id))) await markSampleDocsAdded(d.id, last);
    }
  } finally {
    filling = false;
  }
}

/** 예시 드로어를 만들고 id를 돌려줘요 */
export async function createSampleDrawer(key: SampleKey = "cafe"): Promise<string> {
  const spec = SAMPLES.find((s) => s.key === key)!.spec;
  const d = await createDrawer(spec.name);
  await markSampleDrawer(d.id);
  await setDrawerInfo(d.id, spec.info);
  const ids = new Map<string, string>();
  const tasks: PlanTask[] = spec.tasks.map((t) => {
    const id = crypto.randomUUID();
    ids.set(t.key, id);
    return { id, name: t.name, color: t.color, plan: { start: t.plan[0], end: t.plan[1] }, actual: t.actual ? { start: t.actual[0], end: t.actual[1] } : null };
  });
  await saveSchedule(d.id, {
    tasks,
    days: Object.fromEntries(Object.entries(spec.days).map(([k, list]) => [k, list.map(([text, done, more]) => ({ id: crypto.randomUUID(), text, done, state: done ? ("done" as const) : more?.state, rank: more?.rank, taskId: more?.task && ids.get(more.task) }))])),
  });

  const approve = new Map<string, { ids: string[]; on: string | null }>();
  let docsIn = key !== "cafe";
  for (const it of spec.items) {
    // 문서는 레퍼런스 다음에 → 홈 첫 줄에 최종본 · 시안 · 문서 · 레퍼런스가 다 보여요 (D138)
    if (!docsIn && it.stage !== "ref") {
      docsIn = true;
      if (await addSampleDocs(d.id)) await markSampleDocsAdded(d.id);
    }
    const taskId = it.task ? ids.get(it.task) : undefined;
    const prepared = await prepareImage(await draw(it.art));
    const p = await savePick({ kind: "image", ...prepared, memo: it.memo, drawerId: d.id, stage: it.stage, topic: it.topic, taskId });
    await updatePickInfo(p.id, { stage: it.stage, topic: it.topic ?? "", taskId: taskId ?? null, stampAt: it.at });
    if (it.changes) await updatePickChanges(p.id, it.changes);
    if (it.stage === "final" && taskId) {
      const g = approve.get(taskId) ?? { ids: [], on: null };
      g.ids.push(p.id);
      if (it.approve) g.on = p.id;
      approve.set(taskId, g);
    }
  }
  for (const g of approve.values()) if (g.on) await setApproved(g.ids, g.on);
  return d.id;
}

/** 따라 하기 연습용 예시 (D168): 있으면 그것, 없으면 새로 만들어요. 내 프로젝트는 건드리지 않아요 */
export async function sampleForTour(key: SampleKey = "cafe"): Promise<string> {
  const name = SAMPLES.find((s) => s.key === key)!.spec.name;
  const d = (await listDrawers()).find((x) => x.sample && x.name === name);
  if (d) return d.id;
  if (!(await canKeepFiles())) throw new FilesBlockedError();
  return createSampleDrawer(key);
}

/** 이미 만든 예시인지 (이름으로) */
export const sampleOf = (name: string) => SAMPLES.find((s) => s.spec.name === name);
