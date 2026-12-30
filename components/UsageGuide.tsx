// 🎁 예시 자료 저작권 및 이용 안내 (decisions D174)
// 도움말 [이용 안내] 탭에 전문을 보여요. 어느 화면에서든 openUsageGuide()로 열어요.
// 안내 문구는 법률 검토를 받은 글이 아니에요 [가정] — 고치면 SAMPLE_POLICY_V를 올려요.

import type { ReactNode } from "react";
import type { BackupSummary } from "@/lib/store";
import { SAMPLE_POLICY_V, type SampleOrigin } from "@/lib/types";
import { askUser } from "./DoneAsk";

const OPEN = "repick-open-usage";

/** 도움말 창을 [이용 안내] 탭으로 열어요 (Remote가 들어요) */
export const openUsageGuide = () => window.dispatchEvent(new Event(OPEN));
export function onUsageGuide(open: () => void): () => void {
  window.addEventListener(OPEN, open);
  return () => window.removeEventListener(OPEN, open);
}

/** 화면 곳곳의 [저작권 및 이용 안내] 글자 단추 */
export function UsageLink({ children = "저작권 및 이용 안내", className = "" }: { children?: React.ReactNode; className?: string }) {
  return (
    <button type="button" onClick={openUsageGuide} className={`underline underline-offset-2 hover:text-primary ${className}`}>
      {children}
    </button>
  );
}

const PARTS: { title: string; lines?: string[]; list?: string[] }[] = [
  {
    title: "1. 예시 프로젝트는 무엇인가요",
    lines: [
      "리픽의 예시 프로젝트는 기능과 쓰는 방법을 체험하도록 만든 가상의 프로젝트예요.",
      "일부 이미지와 자료는 생성형 AI로 만들었어요. 실제 업체 · 브랜드 · 인물과는 관계가 없어요.",
    ],
  },
  {
    title: "2. 이렇게 쓰는 건 괜찮아요",
    list: ["리픽 안에서 기능 체험하기", "개인적인 학습과 연습", "예시 자료 수정 · 이동 · 복사", "개인 보관을 위한 내려받기와 백업"],
  },
  {
    title: "3. 이렇게 쓰는 건 안 돼요",
    lines: ["따로 허락을 받았거나 법과 라이선스가 허용하는 경우가 아니라면, 아래처럼 쓰면 안 돼요."],
    list: [
      "예시 자료를 허락 없이 밖으로 배포하거나 공유하기",
      "원본이나 고친 것을 판매하거나 상업적으로 쓰기",
      "실제 가게 · 회사의 홍보물이나 납품 작업에 쓰기",
      "내가 만든 작업처럼 보이게 포트폴리오에 올리기",
      "내 창작물로 공모전 · 과제에 내기",
      "다른 사람의 저작권 · 상표권 등 권리를 침해하기",
    ],
  },
  {
    title: "4. 권리는 누구에게 있나요",
    lines: [
      "예시 콘텐츠의 권리는 관련 법에 따라 리픽 또는 각 권리자에게 있어요.",
      "예시 자료를 내려받거나 고쳤다고 해서 권리가 옮겨 오지는 않아요.",
      "글꼴처럼 바깥 라이선스가 있는 자료는 각각의 이용 조건을 따라요.",
    ],
  },
  {
    title: "5. 내가 넣은 자료는 내 것이에요",
    lines: [
      "직접 넣거나 만든 자료의 권리는 그 사람(또는 정당한 권리자)에게 있어요.",
      "예시 프로젝트 안에 직접 넣은 자료도 똑같이 내 자료예요. 위 제한은 예시 자료에만 해당해요.",
      "색상 코드나 글꼴 이름처럼 누구나 쓰는 정보만 뽑은 것은 제한하지 않아요.",
    ],
  },
  {
    title: "6. 이용자의 책임",
    lines: [
      "허용된 범위를 넘어 예시 콘텐츠를 써서 생긴 권리 침해나 다툼은 관련 법에 따라 이용자가 책임질 수 있어요.",
      "관련 법에 따른 리픽의 책임까지 없어지는 건 아니에요.",
    ],
  },
  {
    title: "7. 권리 침해 신고",
    lines: [
      "리픽이 제공한 콘텐츠가 권리를 침해한다고 생각되면 도움말의 [의견 보내기]로 알려 주세요.",
      "살펴본 뒤 필요하면 그 자료를 고치거나, 바꾸거나, 더 이상 제공하지 않을게요.",
    ],
  },
];

/** 도움말 [이용 안내] 탭 */
export default function UsageGuide({ onContact }: { onContact: () => void }) {
  return (
    <div className="flex flex-col gap-4 text-sm leading-relaxed text-secondary">
      <div className="rounded-xl border border-default bg-white px-3 py-2.5 text-secondary">
        <p className="font-medium text-primary">예시 자료는 체험 · 학습용이에요</p>
        <p className="mt-0.5">마음껏 고치고 연습해 보세요. 다만 밖으로 퍼뜨리거나 상업적으로 쓰는 건 안 돼요. 예시 자료에는 자료 정보에 <span className="font-medium">출처 · 예시 자료</span>가 적혀 있어요.</p>
      </div>
      {PARTS.map((p) => (
        <section key={p.title} aria-label={p.title}>
          <h3 className="font-semibold text-primary">{p.title}</h3>
          {p.lines?.map((l) => (
            <p key={l} className="mt-1">
              {l}
            </p>
          ))}
          {p.list && (
            <ul className="mt-1 list-disc pl-5">
              {p.list.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <button type="button" onClick={onContact} className="tap self-start rounded-lg border border-default px-3 h-8 pointer-coarse:h-9 text-primary">
        의견 보내기로 신고하기
      </button>
      <p className="text-xs text-tertiary">이용 안내 {SAMPLE_POLICY_V}판 · 2026년 12월</p>
    </div>
  );
}

/** 🎁 예시 프로젝트 이름에서 앞의 "예시 · "를 뺀 것 (카드에 배지가 따로 있어서). 실제 이름은 그대로예요 */
export const shownName = (d: { name: string; sample?: boolean }) => (d.sample ? d.name.replace(/^예시\s*·\s*/, "") || d.name : d.name);

/** 🎁 홈 카드 이름 옆 작은 [예시] 배지 — 누르면 이용 안내 (D174). 진행 상태 배지와 다르게 테두리만 */
export function SampleBadge() {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        openUsageGuide();
      }}
      aria-label="예시 프로젝트 · 이용 안내 보기"
      title="예시 프로젝트 · 이용 안내 보기"
      // 누르는 칸은 24px(WCAG 2.5.8), 보이는 배지는 그대로 18px
      className="group/ex inline-flex h-6 shrink-0 items-center"
    >
      <span className="rounded-full border border-default bg-white px-1.5 text-xs font-normal leading-[18px] text-secondary group-hover/ex:border-control group-hover/ex:text-primary">예시</span>
    </button>
  );
}

/** 🎁 자료 정보의 출처 한 줄 — 예시 자료에만 (D174) */
export function OriginLine({ origin, dark = false }: { origin?: SampleOrigin; dark?: boolean }) {
  if (!origin) return null;
  return (
    <p className={`text-xs leading-relaxed ${dark ? "text-white/75" : "text-secondary"}`}>
      출처 · 예시 자료 ({origin.name}) · 체험 · 학습용 · <UsageLink className={dark ? "hover:text-white" : ""}>이용 안내</UsageLink>
    </p>
  );
}

/** 🎁 담은 뒤 알림에 붙이는 한 줄 (D174). 예시 자료가 없으면 빈 글 */
export function sampleTail(picks: { id: string; origin?: SampleOrigin }[], ids: Iterable<string>): string {
  const want = new Set(ids);
  const n = picks.filter((p) => want.has(p.id) && p.origin).length;
  return n ? `\n그중 예시 자료 ${n}개는 체험 · 학습용으로만 쓸 수 있어요` : "";
}

/** 🎁 예시 자료가 든 파일을 내려받기 전에 한 번 (D174) — 확인하면 true */
export function askSampleDownload(n: number, share = false): Promise<boolean> {
  return askUser({
    title: "예시 자료가 들어 있어요",
    more: (
      <>
        {share ? "보낼" : "내려받을"} 자료 중 <b className="font-semibold text-primary">{n}개</b>는 리픽이 체험용으로 넣은 예시 자료예요. 개인 학습 · 보관은 괜찮지만, 다시 배포 · 판매 · 상업적 이용은 안 돼요. 직접 넣은 자료에는 해당하지 않아요.{" "}
        <UsageLink />
      </>
    ),
    no: "취소",
    yes: share ? "확인 후 공유" : "확인 후 내려받기",
  });
}

/** 💾 백업 내려받기 전 확인 (D206): 무엇이 몇 개 들어가는지 · 보드 · 일정 · 대략 크기 · 마지막 백업. 예시 자료가 있으면 이용 범위도 같이 */
export function askBackup(b: BackupSummary, project?: boolean): Promise<boolean> {
  const mb = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)}GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1e3))}KB`);
  const when = (iso: string) => {
    const d = new Date(iso);
    return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };
  const row = (k: string, v: ReactNode) => (
    <span className="flex justify-between gap-3 py-0.5">
      <span className="text-tertiary">{k}</span>
      <span className="font-medium text-primary">{v}</span>
    </span>
  );
  return askUser({
    title: project ? "고른 프로젝트를 백업할까요?" : "백업할 자료를 확인하세요",
    more: (
      <>
        <span className="mt-1 block rounded-xl border border-default bg-white px-3 py-2">
          {row("프로젝트", `${b.drawers}개`)}
          {row("이미지", `${b.images}개`)}
          {row("문서", `${b.docs}개`)}
          {b.links > 0 && row("링크", `${b.links}개`)}
          {row("보드 · 일정", `보드 ${b.boards}개 · 일정 ${b.schedules}개 포함`)}
          {row("예상 파일 크기", `약 ${mb(b.bytes)}`)}
          {b.only ? (
            <>
              {row(b.only.n > 1 ? "고른 프로젝트 백업" : "이 프로젝트 백업", !b.only.at ? "아직 없어요" : `${when(b.only.at)}${b.only.done < b.only.n ? ` · ${b.only.n}개 중 ${b.only.done}개만` : ""}`)}
              {row("전체 백업", !b.lastAt ? "아직 없어요" : `${when(b.lastAt)}${b.only.inAll ? (b.only.inAll < b.only.n ? ` · ${b.only.n}개 중 ${b.only.inAll}개 포함` : "") : b.only.n > 1 ? " · 고른 것은 없음" : " · 이 프로젝트는 없음"}`)}
              {(b.only.at || b.only.inAll > 0) && row("그 뒤 바뀐 자료", `${b.changed}개`)}
            </>
          ) : row("전체 백업", b.lastAt ? `${when(b.lastAt)} · 그 뒤 바뀐 자료 ${b.changed}개` : "아직 없어요")}
        </span>
        {b.samples > 0 && (
          <span className="mt-2 block">
            그중 <b className="font-semibold text-primary">{b.samples}개</b>는 리픽이 체험용으로 넣은 예시 자료예요. 개인 학습 · 보관은 괜찮지만, 다시 배포 · 판매 · 상업적 이용은 안 돼요. <UsageLink />
          </span>
        )}
      </>
    ),
    no: "취소",
    yes: "프로젝트 백업",
  });
}

let seen = false;
/** 🎁 예시 문서 하나 · 보드 그림처럼 자주 하는 내려받기는 한 번만 물어요 (이 창을 연 동안) */
export async function askSampleOnce(n: number, share = false): Promise<boolean> {
  if (!n || seen) return true;
  const ok = await askSampleDownload(n, share);
  if (ok) seen = true;
  return ok;
}
