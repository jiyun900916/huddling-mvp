"use client";

// 🔓 대문 맨 아래: 로그인하면 더 되는 것 (D394)
// - 사진 한 장이 체크할 때마다 이어서 변해요: 밝아지고 → 배경이 사라지고 → 색 이름표가 붙고 → 봉투 색이 바뀌어요
// - 설명과 쓰는 자리는 지금 체크된 기능 아래에만 펼쳐요. 다 체크되면 멈추고, 누르면 그 단계로 가요
// - 로그인한 사람과, 로그인을 닫아 둔 사이트에는 안 보여요
import { useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { LOGIN_OPEN } from "@/lib/login";
import { useAccount } from "./Account";
import Icon, { type IconName } from "./Icon";
import { useAutoPlay } from "./LandingDemos";
import { BTN_SUB_LG } from "./ui";

// 오린 봉투(cut/03-smooth…)는 scripts/gain-cut.mjs로 만들어요
const IMG = (f: string) => `/samples/moru/${f}.webp`;
const CHECKER = "conic-gradient(var(--color-gray-200) 25%, var(--color-white) 0 50%, var(--color-gray-200) 0 75%, var(--color-white) 0)";
const FREE = ["자료 담기와 찾기", "보드와 자동 정리", "시안 기록과 일정", "사진 자르기와 백업"];
// 예시 브랜드 색 (화면 색이 아니라 자료 값)
const GREEN = "#19382C", SUNSET = "#E56926", CREAM = "#FAF1DD";

const GAINS: { name: string; icon: IconName; text: string; where: string[] }[] = [
  { name: "보정 · 효과", icon: "image", text: "밝기와 색, 효과를 조절해요.", where: ["사진 선택", "꾸미기"] },
  { name: "배경 지우기", icon: "lasso", text: "사진에서 필요한 부분만 남겨요.", where: ["사진 선택", "배경 지우기"] },
  { name: "디자인 시스템", icon: "palette", text: "색과 글꼴을 한 장으로 정리해요.", where: ["디자인 시스템"] },
  { name: "분위기 바꾸기", icon: "drop", text: "사진 속 색을 골라 바꿔 봐요.", where: ["디자인 시스템", "분위기 바꾸기"] },
];
const FIRST = 600; // 원래 사진을 먼저 보여 주는 시간
const BEAT = 1500; // 한 줄이 다 지나가고(1.1초) 잠깐 쉰 뒤 다음 줄. 모두 6초쯤, 누르면 바로 멈춰요

// 사진과 목록이 같은 결로 움직여요
const SOFT = "duration-[1100ms] ease-[cubic-bezier(0.45,0.05,0.25,1)] motion-reduce:transition-none";

const Photo = ({ f, css = "" }: { f: string; css?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- 정적 예시 사진
  <img src={IMG(f)} alt="" loading="lazy" draggable={false} className={`absolute inset-0 size-full object-cover ${css}`} />
);
/** 원본 비율(정사각형) 그대로 가운데에. 칸이 더 좁으면 양옆이 잘려요 → 이름표 자리가 늘 맞아요 */
const Frame = ({ children }: { children: ReactNode }) => <span className="absolute inset-y-0 left-1/2 block aspect-square -translate-x-1/2">{children}</span>;
/**
 * 왼쪽에서 오른쪽으로 샥 드러나는 한 겹. 바깥을 밀고 안쪽을 거꾸로 밀어서 사진은 제자리에 있어요
 * 흰 줄은 이 겹의 오른쪽 끝에 붙어 있어서 경계와 어긋나지 않고, 다 지나가면 칸 밖으로 나가요
 * still = 처음으로 되감을 때는 움직이지 않아요 (되감는 줄과 새 줄이 겹쳐 두 줄로 보였어요 · 사용자)
 */
const Layer = ({ on, still = false, style, children }: { on: boolean; still?: boolean; style?: CSSProperties; children: ReactNode }) => {
  const move = still ? "" : `transition-transform ${SOFT}`;
  return (
    <span data-layer className={`absolute -inset-x-1 -inset-y-px overflow-hidden ${move}`} style={{ transform: `translateX(${on ? 0 : -100}%)` }}>
      <span className={`absolute inset-0 ${move}`} style={{ transform: `translateX(${on ? 0 : 100}%)`, ...style }}><Frame>{children}</Frame></span>
      <span className="absolute inset-y-0 right-0 w-0.5 bg-white" />
    </span>
  );
};
const SHADOW = <span className="absolute left-[18%] top-[87%] h-[8%] w-[64%] rounded-[50%] bg-black/25 blur-md" />;
/** 봉투 위에 붙는 이름표: 하나씩 톡톡 (사진 · 목록은 부드럽게, 이름표만 살짝 튕기게 · 사용자) */
const Tag = ({ on, x, y, wait, children }: { on: boolean; x: number; y: number; wait: number; children: ReactNode }) => (
  <span className={`absolute flex -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-surface py-1 pl-1.5 pr-2.5 text-xs font-semibold text-primary shadow-lg transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none sm:text-ui ${on ? "scale-100 opacity-100" : "scale-50 opacity-0"}`} style={{ left: `${x}%`, top: `${y}%`, transitionDelay: on ? `${wait}ms` : "0ms" }}>{children}</span>
);
const Dot = ({ c }: { c: string }) => <span className="size-4 rounded-full ring-1 ring-inset ring-black/10 transition-colors duration-700 motion-reduce:transition-none sm:size-5" style={{ background: c }} />;

export default function LandingGain({ className = "" }: { className?: string }) {
  const { member, before } = useAccount();
  const [at, setAt] = useState(GAINS.length - 1); // -1 = 원래 사진. 움직임을 줄인 기기에서는 처음부터 끝 모습
  const [done, setDone] = useState(GAINS.length);
  const [mine, setMine] = useState(false); // 직접 눌렀으면 바뀐 설명을 읽어 줘요
  const playRef = useAutoPlay<HTMLDivElement>([
    [0, () => { setAt(-1); setDone(0); setMine(false); }],
    ...GAINS.map((_, i) => [i ? BEAT : FIRST, () => { setAt(i); setDone(i + 1); }] as [number, () => void]),
  ]);
  if (!LOGIN_OPEN || member) return null;
  const open = Math.max(at, 0);
  return (
    <section data-gain aria-labelledby="gain-title" className={`flex w-full flex-col items-center gap-6 sm:gap-8 ${className}`}>
      <div className="flex flex-col items-center gap-2 text-center break-keep">
        <h2 id="gain-title" className="text-[24px] font-bold tracking-tight text-primary sm:text-[30px]">로그인하면 더 할 수 있어요</h2>
        <p className="text-body text-secondary sm:text-body-lg">사진 한 장이 이렇게까지 바뀌어요.</p>
      </div>
      <div ref={playRef} data-panel className="grid w-full max-w-[940px] overflow-hidden max-md:max-w-[500px] rounded-3xl bg-surface ring-1 ring-subtle md:min-h-[500px] md:grid-cols-2">
        <div aria-hidden data-step={at} className="relative isolate overflow-hidden bg-muted max-md:aspect-square md:order-2">
          {/* 다 덮인 뒤에는 숨겨요: 둥근 모서리에 아래 사진 색이 비치지 않게 */}
          <span className="absolute inset-0 transition-opacity duration-0" style={{ opacity: at >= 1 ? 0 : 1, transitionDelay: at >= 1 ? "1200ms" : "0ms" }}>
            <Layer on><Photo f="03" /></Layer>
            <Layer still={at < 0} on={at >= 0}><Photo f="03" css="brightness-120 contrast-105 saturate-120" /></Layer>
          </span>
          <Layer still={at < 0} on={at >= 1} style={{ background: CHECKER, backgroundSize: "20px 20px" }}><Photo f="cut/03-smooth" css="brightness-110 saturate-110" /></Layer>
          <Layer still={at < 0} on={at >= 2} style={{ background: CREAM }}>{SHADOW}<Photo f="cut/03-smooth" css="brightness-110 saturate-110" /></Layer>
          <Layer still={at < 0} on={at >= 3}><Photo f="cut/03-smooth-sunset" css="brightness-110 saturate-110" /></Layer>
          <Frame>
            <Tag on={at >= 2} x={60} y={22} wait={350}><span className="px-1 font-serif text-sm sm:text-base">Aa</span>세리프</Tag>
            <Tag on={at >= 2} x={71} y={57} wait={600}><Dot c={at >= 3 ? CREAM : SUNSET} />{at >= 3 ? "크림" : "선셋"}</Tag>
            <Tag on={at >= 2} x={66} y={80} wait={850}><Dot c={at >= 3 ? SUNSET : GREEN} />{at >= 3 ? "선셋" : "딥그린"}</Tag>
          </Frame>
        </div>
        <div className="flex flex-col p-4 md:justify-between md:p-8">
          <ul aria-label="로그인하면 추가로" className="flex flex-col">
            {GAINS.map((x, i) => (
              <li key={x.name} className={`rounded-2xl transition-colors duration-500 motion-reduce:transition-none ${open === i ? "bg-selected/35" : "hover:bg-hover"}`}>
                <button type="button" aria-pressed={at === i} onClick={() => { setAt(i); setDone(GAINS.length); setMine(true); }} className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left text-body-lg outline-none transition-colors duration-500 motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus md:min-h-14 md:px-4 ${open === i ? "bg-selected font-semibold text-selected" : "text-primary"}`}>
                  <span aria-hidden className={`grid size-6 shrink-0 place-items-center rounded-full text-sm transition-[background-color,scale] duration-500 motion-reduce:transition-none ${i < done ? "scale-100 bg-selected-strong text-on-action" : "scale-90 bg-surface ring-1 ring-inset ring-default"}`}>{i < done && <Icon name="check" />}</span>
                  {x.name}
                  <span aria-hidden className={`ml-auto text-xl ${open === i ? "text-selected" : "text-tertiary"}`}><Icon name={x.icon} /></span>
                </button>
                <div className={`grid transition-[grid-template-rows,opacity,visibility] duration-700 ease-[cubic-bezier(0.45,0.05,0.25,1)] motion-reduce:transition-none ${open === i ? "grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0"}`}>
                  <div className="min-h-0 overflow-hidden">
                    <div className="pb-3 pl-12 pr-3 pt-2 break-keep md:pb-4 md:pl-13">
                      <p className="text-body text-primary">{x.text}</p>
                      {/* 쓰는 자리: 실제 버튼 이름 그대로 */}
                      <p className="mt-1 flex flex-wrap content-start gap-x-1 text-ui text-secondary max-[359px]:min-h-[3em]"><span className="sr-only">쓰는 곳: </span>{["보드 편집", ...x.where].map((w, k) => <span key={w} className="whitespace-nowrap">{k > 0 && <span aria-hidden className="mr-1">›</span>}{w}</span>)}</p>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <p aria-live="polite" className="sr-only">{mine && at >= 0 ? GAINS[at].text : ""}</p>
          <div className="mt-4 flex flex-col gap-2">
            <Link href="/login?step=start" onClick={before} className={`${BTN_SUB_LG} w-full`}>회원가입</Link>
            <p className="break-keep text-center text-ui text-secondary">자료는 이 브라우저에만 저장돼요.</p>
          </div>
        </div>
      </div>
      <div className="flex flex-col items-center gap-x-4 gap-y-1.5 text-ui md:flex-row">
        <h3 className="font-semibold text-primary">로그인 없이도</h3>
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-secondary max-md:max-w-[280px]">{FREE.map((t) => <li key={t} className="whitespace-nowrap">{t}</li>)}</ul>
      </div>
    </section>
  );
}
