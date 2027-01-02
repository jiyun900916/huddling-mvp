"use client";
/**
 * 대문 전과 후의 "후" 카드: 흩어졌던 것이 프로젝트 하나에 모인 모습 (사용자 2026-12-26: "돋보인다는 느낌이 있어야")
 * 가만히 두면 최종본 → 시안 → 레퍼런스 → 문서가 차례로 펼쳐지고, 누르면 그 종류를 바로 봐요 (D406, 2027-01-02 사용자)
 * 하나씩 착착 나온 뒤 잠시 있다가 처음 화면으로 돌아와요. 누르면 저절로 넘어가기는 멈춰요
 * 개수 · 사진 · 문서 이름은 모루 커피 예시(sampleProjects.ts)에 실제로 든 것과 같아요
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import DocMark from "./DocMark";
import Icon, { type IconName } from "./Icon";
import { useAutoPlay, useDrawn } from "./LandingDemos";
import { BTN_TEXT_SM } from "./ui";

type Kind = "final" | "draft" | "ref" | "doc";
const NAME: Record<Kind, string> = { final: "최종본", draft: "시안", ref: "레퍼런스", doc: "문서" };
const PHOTOS: Record<Exclude<Kind, "doc">, { cols: number; list: [f: string, alt: string][] }> = {
  final: { cols: 3, list: [["10", "확정한 로고"], ["11", "해 심볼"], ["12", "브랜드 4색"]] },
  draft: {
    cols: 5,
    list: [["07", "로고 A안"], ["08", "로고 B안"], ["09", "로고 수정본"], ["13", "블렌드 라벨"], ["14", "디카페인 라벨"], ["21", "블렌드 파우치"], ["22", "디카페인 파우치"], ["20", "파우치와 컵"], ["15", "메뉴판"], ["16", "쿠폰 앞면"], ["17", "쿠폰 뒷면"], ["18", "재오픈 포스터"], ["19", "영업시간 안내"]],
  },
  ref: { cols: 3, list: [["01", "매장 외관"], ["06", "매장 내부"], ["02", "커피 추출"], ["03", "지금 원두 파우치"], ["04", "종이컵"], ["05", "소재와 색 조합"]] },
};
const WIDE = new Set(["13", "14", "16", "17"]); // 가로로 긴 시안은 글자가 안 잘리게 통째로
const DOCS: [name: string, memo: string, kind: string][] = [
  ["MORU_작업의뢰서.docx", "처음 받은 의뢰서", "워드"],
  ["MORU_일정과견적.xlsx", "일정이랑 견적", "엑셀"],
  ["MORU_디자인제안.pptx", "제안서 5장", "PPT"],
  ["MORU_시안회의록.hwpx", "B안 채택, 해 폭 줄이기", "한글"],
  ["MORU_수정본검수표.pdf", "라벨 실물 확인 남음", "PDF"],
];
const countOf = (k: Kind) => (k === "doc" ? DOCS.length : PHOTOS[k].list.length);
const ORDER = ["final", "draft", "ref", "doc"] as const;
const ALL = ORDER.reduce((n, k) => n + countOf(k), 0);
const STEP = 90; // 하나씩 나오는 사이 (.soft-in의 --i와 같아요)
const STAY = 4200; // 눌러서 봤을 때: 다 나온 뒤 보여 주는 시간 (폰). 마우스를 올려 둔 동안에는 닫히지 않아요
const STAY_DOC = 6500; // 문서는 이름과 설명을 읽어야 해서 더 길게
const STAY_LEFT = 1200; // 마우스가 카드에서 나간 뒤
const STAY_AUTO = 1900; // 저절로 넘어갈 때
const REST = 900; // 다음 종류로 가기 전 처음 화면이 보이는 시간
const spanOf = (k: Kind, auto: boolean) => countOf(k) * STEP + (auto ? STAY_AUTO : k === "doc" ? STAY_DOC : STAY);
const DRAW = "cubic-bezier(0.22, 1, 0.36, 1)";
const IMG = (f: string) => `/samples/moru/${f}.webp`;

function Head({ kind }: { kind: Kind }) {
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 text-sm font-semibold text-primary">
      <Icon name={kind as IconName} /> {NAME[kind]} <span className="font-normal text-tertiary">{countOf(kind)}</span>
      <Icon name="next" className="text-tertiary transition-transform group-hover/kind:translate-x-0.5 motion-reduce:transition-none" />
    </span>
  );
}

export default function AfterCard() {
  const [now, setNow] = useState<{ kind: Kind; auto: boolean; by?: "mouse" | "keys" } | null>(null); // by = 마우스 · 키보드로 펼침 (폰은 비워 둬요)
  const [over, setOver] = useState(false); // 마우스가 카드 위에 있어요
  const overNow = useRef(false); // 들어오자마자 눌러도 알 수 있게 바로 적어 둬요
  const hover = (v: boolean) => {
    overNow.current = v;
    setOver(v);
  };
  const held = !!now && !now.auto && (now.by === "keys" || (now.by === "mouse" && over));
  const byOf = (e: { detail: number }) => (e.detail === 0 ? "keys" : overNow.current ? "mouse" : undefined);
  const open = now?.kind ?? null;
  // ▶ 화면에 들어오면 차례로 펼쳐요 (닫기는 아래 타이머가). 누르거나 키를 치면 멈춰요
  const auto = (next: typeof now) => setNow((cur) => (cur && !cur.auto ? cur : next)); // 눌러서 보는 중이면 저절로 넘기지 않아요
  const playRef = useAutoPlay<HTMLDivElement>([
    [0, () => auto(null)],
    ...ORDER.map((kind, i): [number, () => void] => [i ? spanOf(ORDER[i - 1], true) + REST : 1600, () => auto({ kind, auto: true })]),
  ]);
  const [ref, on] = useDrawn<HTMLDivElement>(playRef);
  const tabRef = useRef<HTMLButtonElement>(null);
  const from = useRef<HTMLButtonElement | null>(null);

  const close = () => {
    const inside = ref.current?.contains(document.activeElement); // 초점이 사라지지 않게 누른 자리로
    setNow(null);
    if (inside) requestAnimationFrame(() => from.current?.focus({ preventScroll: true }));
  };
  const closeNow = useRef(close);
  useEffect(() => {
    closeNow.current = close;
  });
  useEffect(() => {
    if (now && !now.auto) tabRef.current?.focus({ preventScroll: true }); // 저절로 넘어갈 땐 초점을 건드리지 않아요
  }, [now]);
  // 다 펼쳐지고 잠시 뒤 저절로 돌아와요. 눌러서 보는 중(마우스를 올려 둠 · 키보드)에는 닫지 않아요. 움직임 줄이기를 켠 사람은 직접 돌아가요
  useEffect(() => {
    if (!now || held || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => closeNow.current(), now.by ? STAY_LEFT : spanOf(now.kind, now.auto));
    return () => clearTimeout(t);
  }, [now, held]);

  let n = 0;
  const tile = (f: string, cls = "aspect-square") => {
    const i = n++;
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진
      <img
        key={f}
        src={IMG(f)}
        alt=""
        loading="lazy"
        draggable={false}
        className={`w-full rounded-lg object-cover ${cls}`}
        style={{
          opacity: on ? 1 : 0,
          transform: on ? "none" : "translateY(16px) scale(0.96)",
          transition: on ? `opacity 320ms ease-out ${200 + i * 110}ms, transform 420ms ${DRAW} ${200 + i * 110}ms` : "none",
        }}
      />
    );
  };
  /** 종류 한 칸: 제목과 사진 어디를 눌러도 펼쳐져요 */
  const part = (kind: Kind, body: ReactNode, cls = "") => (
    <button
      type="button"
      onClick={(e) => {
        from.current = e.currentTarget;
        setNow({ kind, auto: false, by: byOf(e) });
      }}
      className={`group/kind flex cursor-pointer flex-col gap-2 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 ${cls}`}
    >
      <Head kind={kind} />
      <span className="sr-only">개 펼쳐 보기</span>
      {body}
    </button>
  );
  const shown = open && open !== "doc" ? PHOTOS[open] : null;
  const rows = shown ? Math.ceil(shown.list.length / shown.cols) : 1;
  return (
    <div
      ref={ref}
      role="group"
      aria-label="모루 커피 리뉴얼 프로젝트"
      onPointerEnter={(e) => e.pointerType === "mouse" && hover(true)}
      onPointerLeave={() => hover(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) close();
      }}
      className="rounded-2xl bg-surface p-4 shadow-lg sm:p-5">
      <div className="flex min-h-8 flex-wrap items-center gap-2 text-title text-primary">
        <span className="h-3.5 w-3.5 shrink-0 rounded-[4px] bg-blue-400" /> <span className="min-w-20 flex-1 truncate">모루 커피 리뉴얼</span>
        {open ? (
          <button type="button" onClick={close} className={`${BTN_TEXT_SM} tap -my-1 ml-auto shrink-0`}>
            <Icon name="prev" /> 돌아가기
          </button>
        ) : (
          <span className="ml-auto shrink-0 text-sm font-normal text-tertiary">자료 {ALL}개</span>
        )}
      </div>
      <div className="relative mt-3">
        {/* 처음 화면: 펼친 동안에도 자리를 지켜서 카드 높이가 안 바뀌어요 */}
        <div inert={!!open} className={`transition-opacity duration-300 motion-reduce:transition-none ${open ? "opacity-0" : ""}`}>
          <div className="grid grid-cols-2 gap-4">
            {part("final", tile("10", "min-h-0 flex-1"))}
            <div className="flex flex-col gap-4">
              {part("draft", <span className="grid grid-cols-2 gap-2">{["08", "21"].map((f) => tile(f))}</span>)}
              {part("ref", <span className="grid grid-cols-2 gap-2">{["01", "04"].map((f) => tile(f))}</span>)}
            </div>
          </div>
          {/* 문서도 보여야 더해서 27이 돼요 (2027-01-02 사용자: "어째서 자료 27개라고 써있는거야?") */}
          <div className="mt-4 border-t border-subtle pt-1">
            {part("doc", <span className="flex gap-1.5 text-lg"><span className="sr-only">워드 · 엑셀 · PPT · 한글 · PDF</span>{DOCS.map(([name]) => <DocMark key={name} name={name} />)}</span>, "min-h-11 w-full !flex-row flex-wrap items-center justify-between !gap-y-0")}
          </div>
        </div>
        {open && (
          <div role="group" aria-label={`${NAME[open]} ${countOf(open)}개`} className="absolute inset-0 flex flex-col gap-2">
            {/* 시간 막대: 지금 보는 종류가 차오르고, 눌러서 바로 옮겨 가요 */}
            <div role="group" aria-label="종류" className="grid shrink-0 grid-cols-[repeat(auto-fit,minmax(2.8rem,1fr))] gap-x-2">
              {ORDER.map((k, i) => {
                const me = k === open;
                return (
                  <button
                    key={k}
                    ref={me ? tabRef : undefined}
                    type="button"
                    aria-pressed={me}
                    onClick={(e) => setNow({ kind: k, auto: false, by: byOf(e) })}
                    className={`flex min-h-11 min-w-0 flex-col gap-1.5 pt-2 rounded-md text-left text-xs outline-none focus-visible:ring-2 focus-visible:ring-focus sm:text-sm ${me ? "font-semibold text-primary" : "text-tertiary hover:text-primary"}`}
                  >
                    <span aria-hidden className="block h-1 w-full overflow-hidden rounded-full bg-gray-200">
                      {me ? (
                        <span key={`${now!.auto}`} className={`${now!.by ? "" : "fill-x "}block size-full rounded-full bg-blue-800`} style={{ ["--for" as string]: `${spanOf(k, now!.auto)}ms` }} />
                      ) : (
                        now!.auto && i < ORDER.indexOf(open) && <span className="block size-full rounded-full bg-blue-800" />
                      )}
                    </span>
                    <span className="break-keep">{NAME[k]} <span className="font-normal">{countOf(k)}</span></span>
                  </button>
                );
              })}
            </div>
            {shown ? (
              <div className="grid min-h-0 flex-1 place-items-center [container-type:size]">
                <ul
                  key={open}
                  className="grid gap-2"
                  style={{ gridTemplateColumns: `repeat(${shown.cols}, minmax(0, 1fr))`, width: `min(100cqw, calc((100cqh - ${(rows - 1) * 8}px) * ${shown.cols / rows} + ${(shown.cols - 1) * 8}px))` }}
                >
                  {shown.list.map(([f, alt], i) => (
                    <li key={f} className="soft-in aspect-square overflow-hidden rounded-lg bg-muted" style={{ ["--i" as string]: i }}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진 */}
                      <img src={IMG(f)} alt={alt} draggable={false} className={`size-full ${WIDE.has(f) ? "object-contain" : "object-cover"}`} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <ul className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto sm:gap-1.5">
                {DOCS.map(([name, memo, kind], i) => (
                  <li key={name} className="soft-in flex min-h-7 flex-1 items-center gap-3 rounded-lg bg-page px-3" style={{ ["--i" as string]: i }}>
                    <DocMark name={name} className="text-lg sm:text-xl" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-primary">{name}</span>
                      <span className="hidden truncate text-sm text-tertiary sm:block">{memo}</span>
                    </span>
                    <span className="hidden shrink-0 text-sm text-secondary sm:block">{kind}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
