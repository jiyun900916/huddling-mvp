"use client";

// 🎁 홈의 예시 프로젝트 (decisions D169)
// 기본 6개는 처음부터 카드로, 나머지 2개는 [예시 더 보기] (D171). 지운 예시는 카드가 다시 생겨서 또 만들 수 있어요.
// [예시 모두 지우기]는 예시 표시가 있는 프로젝트만 지워요. 내가 만든 프로젝트 · 자료는 그대로예요.
// 카드 그림은 작은 대표 이미지 하나만 늦게 불러와요 (첫 화면이 느려지지 않게)

import { useState } from "react";
import Icon from "./Icon";
import { askUser } from "./DoneAsk";
import { StateIcon, stateName } from "./WorkState";
import { SAMPLES, removeAllSamples, type SampleKey } from "./sampleDrawer";
import type { Drawer } from "@/lib/types";
import { UsageLink } from "./UsageGuide";

export default function SampleShelf({ drawers, making, onMake }: { drawers: Drawer[]; making: SampleKey | null; onMake: (key: SampleKey) => void }) {
  const [more, setMore] = useState(false);
  const has = (name: string) => drawers.some((d) => d.sample && d.name === name);
  const missing = SAMPLES.filter((s) => !has(s.spec.name));
  const basic = missing.filter((s) => s.spec.basic);
  const extra = missing.filter((s) => !s.spec.basic);
  const anyMade = drawers.some((d) => d.sample);
  if (!missing.length && !anyMade) return null;
  const shown = more ? [...basic, ...extra] : basic;

  return (
    <section aria-label="예시 프로젝트" className="flex w-full max-w-5xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm text-neutral-500">
        <span>
          <Icon name="gift" /> 예시 프로젝트 {missing.length ? "· 눌러서 만들어 보세요" : ""}
        </span>
        <span className="ml-auto flex gap-2">
          {extra.length > 0 && (
            <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="rounded-full border border-neutral-300 px-3 py-1 text-xs text-neutral-700 hover:border-neutral-600">
              {more ? "예시 접기 ▴" : `예시 더 보기 ${extra.length}개 ▾`}
            </button>
          )}
          {anyMade && (
            <button
              type="button"
              onClick={async () => {
                if (!(await askUser({ title: "예시 프로젝트를 모두 지울까요?", more: "예시만 지워요. 내가 만든 프로젝트와 자료는 그대로예요. 지운 예시는 여기서 다시 만들 수 있어요.", no: "취소", yes: "예시 모두 지우기", danger: true }))) return;
                void removeAllSamples();
              }}
              className="rounded-full border border-neutral-300 px-3 py-1 text-xs text-neutral-700 hover:border-red-500 hover:text-red-600"
            >
              예시 모두 지우기
            </button>
          )}
        </span>
      </div>
      {shown.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {shown.map(({ key, spec }) => {
            const cover = spec.items.find((it) => it.cover) ?? spec.items[0];
            return (
              <li key={key}>
                <button
                  type="button"
                  disabled={making !== null}
                  onClick={() => onMake(key)}
                  aria-label={`${spec.label} 예시 만들기`}
                  className="group flex w-full flex-col overflow-hidden rounded-xl border border-dashed border-neutral-300 bg-white text-left hover:border-neutral-600 disabled:opacity-60"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/samples/${key}/${spec.card ?? cover.f}`} alt="" loading="lazy" decoding="async" style={spec.card ? { objectPosition: "50% 50%" } : cover.pos ? { objectPosition: cover.pos } : undefined} className="aspect-[4/3] w-full bg-neutral-100 object-cover object-top" />
                  <span className="flex flex-col gap-1 px-3 py-2">
                    <span className="truncate text-sm font-semibold text-neutral-900">{making === key ? "만드는 중… (몇 초)" : spec.label}</span>
                    <span className="flex items-center gap-1 text-xs text-neutral-500">
                      <StateIcon state={spec.status} size={12} />
                      {stateName(spec.status)} · {spec.field}
                    </span>
                    <span className="text-xs text-neutral-400">
                      사진 {spec.items.length} · 문서 {spec.docs.length}
                    </span>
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
    </section>
  );
}
