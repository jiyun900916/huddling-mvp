// 🧾 이용약관 · 개인정보 처리방침 화면 (D391). 글은 lib/policy.ts
import PageStyle from "./PageStyle";
import Link from "next/link";
import type { ReactNode } from "react";
import PolicyFolds from "./PolicyFolds";
import { NOTICE } from "./ui";
import { CONTACT_FORM_URL, PRIVACY_MAIL } from "@/lib/links";
import { POLICY_DATE, type Block, type Policy } from "@/lib/policy";

const INLINE = "rounded-sm font-semibold text-link underline underline-offset-4";
const rich = (t: string): ReactNode[] =>
  t.split(/(\*\*.+?\*\*|\{문의\}|\{메일\})/).map((s, i) =>
    s === "{문의}" ? <a key={i} href={CONTACT_FORM_URL} target="_blank" rel="noopener noreferrer" className={INLINE}>문의하기<span className="sr-only"> (새 창)</span></a>
    : s === "{메일}" ? <a key={i} href={`mailto:${PRIVACY_MAIL}`} className={INLINE}>{PRIVACY_MAIL}</a>
    : s.startsWith("**") ? <b key={i} className="font-semibold text-primary">{s.slice(2, -2)}</b>
    : s);

function Part({ b }: { b: Block }) {
  if (typeof b === "string") return <p>{rich(b)}</p>;
  if ("list" in b) return <ul className="grid list-disc gap-1.5 pl-5">{b.list.map((t) => <li key={t}>{rich(t)}</li>)}</ul>;
  // 폰에서는 한 줄씩 칸으로 쌓아요. 모양을 바꿔도 표로 읽히게 role을 적어 둬요
  return (
    <table role="table" className="w-full border-collapse text-left text-ui max-md:block">
      <thead role="rowgroup" className="max-md:sr-only"><tr role="row" className="border-b border-default text-primary">{b.head.map((h) => <th key={h} role="columnheader" scope="col" className="py-2.5 pr-4 align-top font-semibold">{h}</th>)}</tr></thead>
      <tbody role="rowgroup" className="max-md:grid max-md:gap-3">
        {b.rows.map((r) => (
          <tr key={r[0]} role="row" className="border-b border-subtle max-md:grid max-md:gap-1 max-md:rounded-xl max-md:border max-md:bg-surface max-md:p-4">
            {r.map((c, i) => i === 0
              ? <th key={i} role="rowheader" scope="row" className="py-3 pr-4 align-top font-semibold text-primary max-md:p-0 max-md:pb-1 md:w-[26%]">{c.split(" (").map((t, n) => n === 0 ? t : /@/.test(t) ? <span key={n} className="block text-caption font-normal text-secondary">{t.replace(")", "")}</span> : ` (${t}`)}</th>
              : <td key={i} role="cell" className="py-3 pr-4 align-top max-md:flex max-md:gap-3 max-md:p-0"><span aria-hidden className="w-20 shrink-0 text-tertiary md:hidden">{b.head[i]}</span><span className="min-w-0">{rich(c)}</span></td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function PolicyPage({ policy }: { policy: Policy }) {
  const shown = policy.parts.filter((p) => p.show), folded = policy.parts.filter((p) => !p.show);
  return (
    <>
      <PageStyle css="[data-guestbar],[data-remote]{display:none!important}" />
      <div className="flex flex-1 flex-col">
        <div className="flex h-14 shrink-0 items-center border-b border-subtle bg-surface px-5"><Link href="/" aria-label="리픽 홈" className="flex min-h-11 items-center rounded-lg"><img src="/brand/repick-horizontal.svg" alt="" className="h-6" /></Link></div>
        <main className="mx-auto w-full max-w-[840px] break-keep px-5 pb-20 pt-10 text-body leading-[1.7] text-secondary md:text-body-lg md:leading-[1.7] [overflow-wrap:anywhere]">
          <h1 className="text-h2 text-primary">{policy.title}</h1>
          <p className="mt-3">{policy.intro}</p>
          <p className="mt-3 text-ui text-tertiary">{POLICY_DATE ? `시행일: ${POLICY_DATE}` : "시행 예정"}</p>
          <section aria-labelledby="policy-lead" className={`${NOTICE.info} mt-6 p-5!`}>
            <h2 id="policy-lead" className="text-title">주요 내용 요약</h2>
            <ul className="mt-2 grid list-disc gap-1.5 pl-5">{policy.lead.map((t) => <li key={t}>{t}</li>)}</ul>
          </section>
          {shown.map((p, i) => <section key={p.h} className="mt-9 md:mt-12"><h2 className="text-h3 text-primary">{i + 1}. {p.h}</h2><div className="mt-3 grid gap-4">{p.body.map((b, n) => <Part key={n} b={b} />)}</div></section>)}
          <PolicyFolds title={policy.more}>
            {folded.map((p, i) => (
              <details key={p.h} className="group border-b border-default">
                <summary className="-mx-1 flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-1 py-3 outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-details-marker]:hidden">
                  <h3 className="text-title text-primary">{shown.length + i + 1}. {p.h}</h3>
                  <svg aria-hidden viewBox="0 0 20 20" className="h-5 w-5 shrink-0 text-tertiary transition-transform group-open:rotate-180 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="m5 7.5 5 5 5-5" /></svg>
                </summary>
                <div className="grid gap-4 pb-6 pt-1">{p.body.map((b, n) => <Part key={n} b={b} />)}</div>
              </details>
            ))}
          </PolicyFolds>
        </main>
      </div>
    </>
  );
}
