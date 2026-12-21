"use client";

// D242 (사용자): 내 프로젝트가 없을 때 예시를 한 곳에서 — 위 "둘러볼 예시" ↔ 아래 "보고 있는 예시"
// - 위 카드를 누르면 아래로 내려가요 (아직 안 만든 예시는 그 자리에서 만들어서 · 화면은 그대로)
// - 아래 카드의 ✕ [보기 취소]를 누르면 위로 올라가요 (지우지 않고 홈에서만 숨겨요 — D235 '숨긴 예시'와 같은 값)
// - 여러 개 골라도, 여러 개 취소해도 그대로 위 · 아래로 나뉘어요
// - 보고 있는 예시는 화면 아래 실제 홈 목록(DrawerShelves)에 그대로 보여요 (사용자: "하단에 실제 창처럼") — 여기는 이름 줄과 ✕만
// - 카드는 묶음 보기를 줄인 모양 (사용자: 겹겹이 쌓지 않고 둥근 사각형 한 장): 대표 그림 한 장 · 이름 · 상태 · 자료 수
// - 자리: PC는 만들기 칸 오른쪽(점선) · 폰은 만들기 칸 아래 (D241 배치 그대로)

import Icon from "./Icon";
import { BTN_TEXT } from "./ui";
import { showUndo } from "./Undo";
import { StateIcon, stateName, stateTextColor } from "./WorkState";
import { useHiddenSamples } from "./useHiddenSamples";
import { SAMPLES, type SampleKey } from "./sampleDrawer";
import type { Drawer } from "@/lib/types";

type Spec = (typeof SAMPLES)[number];

function Face({ s, busy }: { s: Spec; busy?: boolean }) {
  const cover = s.spec.items.find((it) => it.cover) ?? s.spec.items[0];
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/samples/${s.key}/${s.spec.card ?? cover.f}`}
        alt=""
        loading="lazy"
        decoding="async"
        style={s.spec.card ? { objectPosition: "50% 50%" } : cover.pos ? { objectPosition: cover.pos } : undefined}
        className="aspect-[4/3] w-full rounded-md bg-neutral-100 object-cover"
      />
      <span className="mt-2 block truncate text-[13px] font-medium text-neutral-900">{busy ? "불러오는 중…" : s.spec.label}</span>
      <span className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-neutral-500">
        <StateIcon state={s.spec.status} size={11} />
        <span className="shrink-0" style={{ color: stateTextColor(s.spec.status) }}>{stateName(s.spec.status)}</span>
        <span className="truncate">· 자료 {s.spec.items.length + s.spec.docs.length}개</span>
      </span>
    </>
  );
}

function Mini({ s }: { s: Spec }) {
  const cover = s.spec.items.find((it) => it.cover) ?? s.spec.items[0];
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/samples/${s.key}/${s.spec.card ?? cover.f}`} alt="" loading="lazy" className="h-8 w-8 shrink-0 rounded bg-neutral-100 object-cover" />;
}

/** folded: 프로젝트를 만들어 본 사람은 접힌 한 줄로 (⑦ D243). 접혀 있으면 오른쪽 칸을 차지하지 않고 만들기 칸 아래 한 줄 (사용자) · onOpen으로 펼쳐요 */
export default function SampleTray({ drawers, making, onMake, folded, onOpen }: { drawers: Drawer[]; making: SampleKey | null; onMake: (key: SampleKey) => void; folded?: boolean; onOpen?: () => void }) {
  const open = !folded || !onOpen;
  const [hidden, change] = useHiddenSamples();
  const made = (s: Spec) => drawers.find((d) => d.sample && d.name === s.spec.name);
  const isOn = (s: Spec) => {
    const d = made(s);
    return !!d && !hidden.ids.includes(d.id);
  };
  const on = SAMPLES.filter(isOn);
  const off = SAMPLES.filter((s) => !isOn(s));
  const setIds = (ids: string[]) => void change({ ...hidden, ids });
  const show = (s: Spec) => {
    const d = made(s);
    if (d) setIds(hidden.ids.filter((id) => id !== d.id));
    else if (making === null) onMake(s.key); // 처음 보는 예시는 여기서 만들어요 (몇 초)
  };
  const hide = (s: Spec) => {
    const d = made(s);
    if (d && !hidden.ids.includes(d.id)) setIds([...hidden.ids, d.id]);
  };
  // 🙈 예시 칸 통째로 숨기기 (D254 · 사용자: "튜토리얼 더이상 없어도 된다 하면 숨기기"): 이 칸 + 아래 예시 칸 + 체험 중인 예시
  const madeIds = drawers.filter((d) => d.sample).map((d) => d.id);
  const hideAll = () => {
    const before = hidden;
    void change({ ...hidden, ids: [...new Set([...hidden.ids, ...madeIds])], band: true, asked: true });
    showUndo("예시 칸을 숨겼어요. [예시 표시 설정]에서 다시 켤 수 있어요.", () => change(before));
  };
  const hideBtn = madeIds.length > 0 && (
    <button type="button" onClick={hideAll} aria-label="예시 칸 숨기기" className={`${BTN_TEXT} -my-2 -mr-3 shrink-0 gap-1 px-3 text-[13px] text-neutral-500`}>
      <Icon name="eyeOff" /> 숨기기
    </button>
  );
  const row = "-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2 pt-2 [scrollbar-width:thin]";
  const card = "w-32 shrink-0 snap-start";

  if (!open)
    return (
      <section aria-label="먼저 둘러보기" className="flex w-full max-w-2xl flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-dashed border-neutral-300 bg-white py-2 pl-4 pr-2 text-left">
        <h2 className="text-sm font-semibold text-neutral-900">예시 둘러보기</h2>
        <span className="text-[13px] text-neutral-500">예시 {SAMPLES.length}개 · 보고 있는 예시 {on.length}개</span>
        <span className="ml-auto flex items-center gap-2">
        {hideBtn}
        <button type="button" onClick={onOpen} aria-expanded={false} className={BTN_TEXT}>
          펼치기 <Icon name="down" />
        </button>
        </span>
      </section>
    );
  return (
    <section aria-label="먼저 둘러보기" className="flex min-w-0 flex-col gap-4 rounded-xl border border-dashed border-neutral-300 bg-white p-4 text-left sm:p-5">
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-neutral-900">{folded ? "예시 둘러보기" : "먼저 둘러보기"}</h2>
          {hideBtn}
        </div>
        <p className="text-[13px] text-neutral-500">만들지 않아도 돼요. 예시를 누르면 &lsquo;보고 있는 예시&rsquo;로 내려가고, 화면 아래 목록에 실제 모습 그대로 보여요.</p>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-medium text-neutral-700">
            둘러볼 예시 <span className="font-normal text-neutral-500">{off.length}</span>
          </h3>
          {off.length > 1 && off.every((s) => made(s)) && (
            <button type="button" onClick={() => setIds([])} className="ml-auto h-8 rounded px-1 text-[13px] text-neutral-500 hover:text-neutral-900">
              모두 보기
            </button>
          )}
        </div>
        {off.length ? (
          <ul aria-label="둘러볼 예시" className={row}>
            {off.map((s) => (
              <li key={s.key} className={card}>
                <button
                  type="button"
                  disabled={making !== null}
                  onClick={() => show(s)}
                  className="group relative block w-full rounded-lg border border-neutral-200 bg-white p-2 text-left hover:border-neutral-400 disabled:opacity-60"
                >
                  <Face s={s} busy={making === s.key} />
                  {/* 이름은 보이는 글 그대로 + 뒤에 '예시 보기' (보이는 글이 이름 안에 들어가야 해요 · WCAG 2.5.3) */}
                  <span className="sr-only"> 예시 보기</span>
                  <span aria-hidden className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-white/95 text-sm text-neutral-700 shadow ring-1 ring-neutral-200 group-hover:bg-ink group-hover:text-white">
                    ＋
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg border border-dashed border-neutral-300 px-3 py-4 text-center text-[13px] text-neutral-500">예시를 모두 보고 있어요</p>
        )}
      </div>

      <div className="flex items-center gap-2 text-neutral-400" aria-hidden>
        <span className="h-px flex-1 bg-neutral-200" />
        <Icon name="down" />
        <span className="h-px flex-1 bg-neutral-200" />
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-medium text-neutral-700">
            보고 있는 예시 <span className="font-normal text-neutral-500">{on.length}</span>
          </h3>
          {on.length > 1 && (
            <button type="button" onClick={() => setIds([...new Set([...hidden.ids, ...on.map((s) => made(s)!.id)])])} className="ml-auto h-8 rounded px-1 text-[13px] text-neutral-500 hover:text-neutral-900">
              모두 취소
            </button>
          )}
        </div>
        {on.length ? (
          <>
            {/* 그림은 아래 실제 목록에 크게 보여서, 여기는 이름 줄만 (같은 그림 두 번 X) */}
            {/* 많이 내려도 칸이 너무 길어지지 않게: PC는 5줄쯤에서 칸 안 스크롤 · 폰은 그대로 펼쳐요 (손가락 스크롤 겹침 방지) */}
            <ul aria-label="보고 있는 예시" className="-mx-1 flex flex-col gap-1.5 px-1 py-0.5 sm:max-h-[16.5rem] sm:overflow-y-auto [scrollbar-width:thin]">
              {on.map((s) => (
                <li key={s.key} className="flex shrink-0 items-center gap-2 rounded-lg border border-neutral-300 bg-white pl-1 pr-0.5">
                  <button
                    type="button"
                    onClick={() => (document.getElementById(`shelf-${made(s)!.id}`) ?? document.querySelector(`[data-drawer-id="${made(s)!.id}"]`))?.scrollIntoView({ behavior: "smooth", block: "start" })} // 줄 보기 · 묶음 보기 둘 다
                    aria-label={`${s.spec.label} 아래에서 보기`}
                    className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-md pr-1 text-left hover:bg-neutral-50"
                  >
                    <Mini s={s} />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-neutral-900">{s.spec.label}</span>
                    <span aria-hidden className="shrink-0 text-xs text-neutral-500">↓</span>
                  </button>
                  <button type="button" onClick={() => hide(s)} aria-label={`${s.spec.label} 보기 취소`} className="grid h-11 w-10 shrink-0 place-items-center rounded-md text-xs text-neutral-600 hover:bg-neutral-100">
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="rounded-lg border border-dashed border-neutral-300 px-3 py-4 text-center text-[13px] text-neutral-500">위에서 예시를 눌러 보세요</p>
        )}
      </div>
    </section>
  );
}
