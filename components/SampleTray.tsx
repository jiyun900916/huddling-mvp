"use client";

// D242 (사용자): 내 프로젝트가 없을 때 예시를 한 곳에서 켜고 꺼요
// - 덜어내기 (V4 · 2026-12-24 사용자): 예전 "둘러볼 예시" ↔ "보고 있는 예시" 두 줄을 카드 한 판으로 합쳤어요
//   · 꺼진 카드를 누르면 켜져요 (아직 안 만든 예시는 그 자리에서 만들어서) → 화면 아래 실제 목록(DrawerShelves)에 보여요
//   · 누르면 아래 목록으로 내려가요 · [보는 중 ✓] 다시 누르기 = 보기 취소 (✕ 없앰 · 사용자 2026-12-24) (지우지 않고 홈에서만 숨겨요 — D235와 같은 값)
//   · 카드 자리는 켜고 꺼도 그대로 (위아래로 옮겨 다니지 않게)
// - 상자 없이 만들기 칸 옆 가는 세로줄 (폰은 위 가로줄) · 강조색은 켜진 것(노랑)만

import { useRouter } from "next/navigation";
import { needFilmIntro, startFilmIntro } from "./FilmIntro";
import { reduceMotion, rollIn } from "./rollIn";
import Icon from "./Icon";
import { BTN_TEXT } from "./ui";
import { showUndo } from "./Undo";
import { StateIcon, stateName } from "./WorkState";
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
        className={`aspect-[4/3] w-full rounded-md bg-neutral-100 object-cover`}
      />
      <span className="mt-2 block truncate pr-7 text-[13px] font-medium text-neutral-900">{/* 오른쪽은 눈 자리 */}{busy ? "불러오는 중…" : s.spec.label}</span>
      <span className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-neutral-500">
        <StateIcon state={s.spec.status} size={11} />
        <span className="shrink-0">{stateName(s.spec.status)}</span>
        <span className="truncate">· 자료 {s.spec.items.length + s.spec.docs.length}개</span>
      </span>
    </>
  );
}

/** folded: 프로젝트를 만들어 본 사람은 접힌 한 줄로 (⑦ D243). 접혀 있으면 오른쪽 칸을 차지하지 않고 만들기 칸 아래 한 줄 (사용자) · onOpen으로 펼쳐요 */
export default function SampleTray({ drawers, making, onMake, folded, onOpen }: { drawers: Drawer[]; making: SampleKey | null; onMake: (key: SampleKey, go?: boolean) => void; folded?: boolean; onOpen?: () => void }) {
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
  // 켜진 표시 D안 (2026-12-24 사용자 · 기록/대문-시안/선택-표시-비교): 예시는 보조라 남색 꽉 찬 단추 X · 면색 X
  //   켜짐 = [보는 중 ✓] 연한 회색 면 + 진한 글자 (선 X · 사용자: 선보다 면, 파랑보다 회색) / 꺼짐 = [보기] 회색 선 · 회색 글자
  //   사진 테두리 · 늘 떠 있는 ✕는 뺐어요 — 다 켜면 8장 모두 도드라져서 (사용자). ✕도 없애고 [보는 중 ✓]을 다시 누르면 꺼져요
  // 👆 누르면 그 예시 화면으로 바로 가요 (2026-12-24 사용자: "눌렀을 때 화면상 우리가 보여주고자 했던 게 보여야")
  //   처음 보는 예시는 만든 뒤 바로 열려요 (HomeScreen makeSample go) · 숨겨 둔 예시는 다시 켜고 열어요
  const router = useRouter();
  const show = (s: Spec) => {
    const d = made(s);
    if (d) setIds(hidden.ids.filter((id) => id !== d.id));
    else if (making === null) onMake(s.key); // 처음 보는 예시는 여기서 만들어요 (몇 초) — 다 되면 열려요
  };
  // 🎞️ 처음 한 번 (2026-12-24 사용자): 필름통에 담기는 움직임 → 홈의 그 예시 줄에서 처음 안내 3단계 (FilmIntro)
  //   두 번째부터는 지금처럼 바로 그 예시 화면으로
  const firstTime = async (s: Spec, el: HTMLElement) => {
    const d = made(s);
    if (d) {
      if (hidden.ids.includes(d.id)) setIds(hidden.ids.filter((id) => id !== d.id));
    } else if (making === null) onMake(s.key, false); // 만드는 동안 움직임을 보여 줘요 (원래 기다리던 2초)
    if (!reduceMotion()) {
      const imgs = s.spec.items.map((it) => `/samples/${s.key}/${it.f}`);
      await rollIn(el.getBoundingClientRect(), imgs, s.spec.label, s.spec.system?.colors?.[0]?.[0] ?? "#4F7BC0").catch(() => {});
    }
    startFilmIntro(s.spec.name); // 이름으로 보내요 — 예시가 생기며 이 칸이 다시 그려져도 홈의 안내가 받아요
  };
  const openSample = (s: Spec, el?: HTMLElement) => {
    if (el && needFilmIntro()) return void firstTime(s, el);
    const d = made(s);
    if (!d) return show(s);
    if (hidden.ids.includes(d.id)) setIds(hidden.ids.filter((id) => id !== d.id));
    router.push(`/drawer/${d.id}`);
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

  if (!open)
    return (
      <section aria-label="먼저 둘러보기" className="flex w-full max-w-2xl flex-wrap items-center gap-x-3 gap-y-1 border-y border-neutral-200 py-2 pl-1 pr-1 text-left">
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
    <section aria-label="먼저 둘러보기" className="flex min-w-0 flex-col gap-4 text-left max-sm:border-t max-sm:border-neutral-200 max-sm:pt-8 sm:border-l sm:border-neutral-200 sm:pl-10">
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-baseline gap-2 text-base font-semibold text-neutral-900">
            {folded ? "예시 둘러보기" : "먼저 둘러보기"}
            <span className="text-[13px] font-normal text-neutral-500">보는 중 {on.length}</span>
          </h2>
          {hideBtn}
        </div>
        <p className="text-[13px] text-neutral-500">누르면 열려요</p>
      </div>
      <ul aria-label="예시" className="grid grid-cols-3 gap-x-2 gap-y-3 lg:grid-cols-4">
        {SAMPLES.map((s) => {
          const shown = isOn(s);
          return (
            <li key={s.key} className="group/card relative min-w-0">
              <button
                type="button"
                disabled={!shown && making !== null}
                onClick={(e) => openSample(s, e.currentTarget)}
                className={`group block w-full rounded-lg p-1.5 text-left transition-colors disabled:opacity-60 hover:bg-neutral-100`}
              >
                <Face s={s} busy={making === s.key} />
                {/* 이름은 보이는 글 그대로 + 뒤에 할 일 (보이는 글이 이름 안에 들어가야 해요 · WCAG 2.5.3) */}
                <span className="sr-only"> 예시 보기</span>
              </button>
              {/* 👁 시안 (사용자 2026-12-24): 알약 단추 대신 제목 줄 오른쪽 끝 눈 (사진 오른쪽 끝에 맞춤 · 사용자) — 원 바탕 없음 · 켜짐 = 파랑 눈 (늘 보임) / 꺼짐 = 회색 빗금 눈 (PC는 올릴 때만 · 폰은 없음, 카드를 누르면 켜져요) · 다시 누르면 꺼져요 — 너무 도드라져서 (사용자) */}
              <button
                type="button"
                disabled={!shown && making !== null}
                onClick={() => (shown ? hide(s) : show(s))}
                aria-pressed={shown}
                aria-label={`${s.spec.label} 홈 목록에 보이기`}
                title={shown ? "홈 목록에 보이는 중 · 누르면 숨기기" : "홈 목록에 보이기"}
                className={`absolute -right-0.5 bottom-5 grid h-7 w-7 place-items-center rounded-full text-[11px] transition hover:bg-neutral-100 after:absolute after:-inset-2 disabled:opacity-60 ${shown ? "text-[#4F7BC0] hover:text-ink" : "text-neutral-500 hover:text-ink pointer-coarse:hidden pointer-fine:opacity-0 pointer-fine:group-hover/card:opacity-100 pointer-fine:focus-visible:opacity-100"}`}
              >
                <Icon name={shown ? "eye" : "eyeOff"} />
              </button>
            </li>
          );
        })}
      </ul>
      {off.length > 1 && off.every((s) => made(s)) && (
        <button type="button" onClick={() => setIds([])} className={`${BTN_TEXT} self-start text-[13px] text-neutral-500`}>
          모두 보기
        </button>
      )}
    </section>
  );
}
