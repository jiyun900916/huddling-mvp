"use client";
import { AUTO_GRID, PAGE } from "./ui";

// 🎁 홈의 예시 프로젝트 (decisions D169)
// 기본 6개는 처음부터 카드로, 나머지 2개는 [예시 더 보기] (D171). 지운 예시는 카드가 다시 생겨서 또 만들 수 있어요.
// [예시 모두 지우기]는 예시 표시가 있는 프로젝트만 지워요. 내가 만든 프로젝트 · 자료는 그대로예요.
// 카드 그림은 작은 대표 이미지 하나만 늦게 불러와요 (첫 화면이 느려지지 않게)

import { useState } from "react";
import { askUser } from "./DoneAsk";
import { StateIcon, stateName, stateTextColor } from "./WorkState";
import { ToolArrow } from "./ToolSelect";
import Icon from "./Icon";
import { useHiddenSamples } from "./useHiddenSamples";
import { SAMPLES, removeAllSamples, type SampleKey } from "./sampleDrawer";
import type { Drawer } from "@/lib/types";
import { UsageLink } from "./UsageGuide";

/** band: 첫 방문 홈에서 아래를 회색 띠로 꽉 채워요 (피그마 시안 A 참고) */
/** 🗑️ 예시 프로젝트 모두 삭제: 확인 창 → 지우기 → 실패하면 남은 것 알림 (D212 · D240: 홈 알림의 [지우기]도 같은 창) */
export async function askRemoveAllSamples(after: string): Promise<boolean> {
  if (!(await askUser({ title: "예시 프로젝트를 모두 삭제할까요?", more: `예시만 삭제해요. 내가 만든 프로젝트와 자료는 그대로예요. ${after}`, no: "취소", yes: "예시 프로젝트 모두 삭제", danger: true }))) return false;
  await removeSamplesTrying();
  return true;
}

/** 예시 모두 지우기 (확인 없이). 실패해도 나머지는 지우고, 남은 것은 [다시 시도]로 */
export async function removeSamplesTrying(): Promise<void> {
  // D212: 실패해도 나머지는 지우고, 남은 프로젝트를 이름까지 알려요
  for (let left = await removeAllSamples().catch(() => ["?"]); left.length; left = await removeAllSamples().catch(() => left)) {
    const again = await askUser({
      title: "일부 예시를 삭제하지 못했어요",
      more: `삭제하지 못한 프로젝트 ${left.length}개가 남아 있어요${left[0] !== "?" ? `: ${left.join(", ")}` : ""}. 내가 만든 프로젝트와 자료는 그대로예요.`,
      no: "남은 프로젝트 보기",
      yes: "다시 시도",
    });
    if (!again) break; // 남은 예시는 홈 목록에 그대로 보여요
  }
}

export default function SampleShelf({ drawers, making, onMake, band }: { drawers: Drawer[]; making: SampleKey | null; onMake: (key: SampleKey) => void; band?: boolean }) {
  const [more, setMore] = useState(false);
  const [hidden] = useHiddenSamples();
  const [open, setOpen] = useState(false); // 프로젝트가 있는 홈에서 예시 펼치기
  const has = (name: string) => drawers.some((d) => d.sample && d.name === name);
  const missing = SAMPLES.filter((s) => !has(s.spec.name));
  const basic = missing.filter((s) => s.spec.basic);
  const extra = missing.filter((s) => !s.spec.basic);
  const anyMade = drawers.some((d) => d.sample);
  if (!missing.length && !anyMade) return null;
  if (anyMade && hidden.band) return null; // 🎁 숨기기에서 고른 칸 (D235) · 예시가 하나도 없으면 다시 보여요
  const shown = more ? [...basic, ...extra] : basic;

  const body = (
      <div className={`flex ${PAGE} flex-col gap-4`}>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0">
          {band && <h2 className="text-lg font-bold text-neutral-900">예시 프로젝트</h2>}
          <p className="mt-1 text-sm text-neutral-500">{missing.length ? "눌러서 만들고, 자료를 마음껏 정리해 보세요." : "예시를 모두 만들었어요."}</p>
        </div>
        <span className="ml-auto flex gap-2">
          {extra.length > 0 && (
            <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex h-8 items-center gap-1 rounded-lg px-2.5 text-sm font-medium leading-none text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900">
              {more ? "예시 접기" : `예시 더 보기 ${extra.length}개`}
              {more ? <ToolArrow up /> : <Icon name="next" />}
            </button>
          )}
          {anyMade && (
            <button
              type="button"
              onClick={() => void askRemoveAllSamples("삭제한 예시는 여기서 다시 만들 수 있어요.")}
              className="flex h-8 items-center gap-1 rounded-lg px-2.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
            >
              <Icon name="trash" /> 예시 프로젝트 모두 삭제
            </button>
          )}
        </span>
      </div>
      {shown.length > 0 && (
        <ul className={`grid ${AUTO_GRID} gap-3 sm:gap-4`}>
          {shown.map(({ key, spec }) => {
            const cover = spec.items.find((it) => it.cover) ?? spec.items[0];
            return (
              <li key={key}>
                <button
                  type="button"
                  disabled={making !== null}
                  onClick={() => onMake(key)}
                  className="group flex w-full flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white text-left transition hover:-translate-y-0.5 hover:border-neutral-400 disabled:opacity-60"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/samples/${key}/${spec.card ?? cover.f}`} alt="" loading="lazy" decoding="async" style={spec.card ? { objectPosition: "50% 50%" } : cover.pos ? { objectPosition: cover.pos } : undefined} className="aspect-[4/3] w-full bg-neutral-100 object-cover object-top" />
                  <span className="flex flex-col gap-1 px-3.5 py-3">
                    <span className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-neutral-900">{making === key ? "만드는 중… (몇 초)" : spec.label}</span>
                      <span aria-hidden className="flex items-center text-neutral-500 transition group-hover:translate-x-0.5 group-hover:text-neutral-900"><Icon name="next" /></span>
                    </span>
                    <span className="flex items-center gap-1 text-xs text-neutral-500">
                      <StateIcon state={spec.status} size={12} />
                      <span className="font-medium" style={{ color: stateTextColor(spec.status) }}>{stateName(spec.status)}</span> · {spec.field}
                    </span>
                    <span className="text-xs text-neutral-500">
                      사진 {spec.items.length} · 문서 {spec.docs.length}
                    </span>
                    <span className="sr-only"> · 이 예시 사용하기</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {/* 🎁 이용 안내 (D174): 팝업 없이 화면 안에서만 */}
      <p className="px-0.5 text-xs leading-relaxed text-neutral-600">
        예시는 리픽을 체험하도록 만든 가상 프로젝트예요. 마음껏 고치고 연습해 보세요. 예시 자료를 밖으로 퍼뜨리거나 상업적으로 쓰는 건 안 돼요.{" "}
        <UsageLink />
      </p>
      </div>
  );

  // 첫 방문: 회색 띠에 펼쳐서 · 프로젝트가 있으면: 한 줄로 접어 두고 [펼치기] (피그마 시안 B 참고)
  if (band)
    return (
      <section id="samples" aria-label="예시 프로젝트" className="-mx-4 -mb-10 mt-6 flex w-[calc(100%+2rem)] scroll-mt-4 justify-center bg-neutral-50 px-4 pb-16 pt-12 sm:-mb-16 sm:pt-14">
        {body}
      </section>
    );
  return (
    <section id="samples" aria-label="예시 프로젝트" className={`mt-4 flex ${PAGE} scroll-mt-4 flex-col gap-4`}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 rounded-xl bg-neutral-50 px-5 py-4 text-left hover:bg-neutral-100"
      >
        <span className="shrink-0 text-sm font-bold text-neutral-900">예시 프로젝트</span>
        <span className="min-w-0 truncate text-sm text-neutral-500 max-sm:hidden">다른 프로젝트는 어떻게 정리했는지 살펴보세요.</span>
        <span className="ml-auto flex shrink-0 items-center gap-1 text-sm font-medium leading-none text-neutral-600">
          {open ? "접기" : "펼치기"}
          <ToolArrow up={open} />
        </span>
      </button>
      {open && body}
    </section>
  );
}
