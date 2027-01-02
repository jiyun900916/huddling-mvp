"use client";
import { AUTO_GRID, PAGE } from "./ui";

// 픽을 이미지 카드로 보여 줘요 (slices S1·S2·S7). 드로어별 보기는 S5에서.
// - 한 번 누르면 열기 (S3 · D26): 링크 픽은 새 탭, 캡처 픽은 크게 보기 (S7 · D25). 연 횟수를 기록해요.
// - 썸네일이 없으면(사이트가 막았거나 아직 불러오는 중) 사이트 이름 카드로 보여요.

import Link from "next/link";
import Lit from "./Lit";
import { selectHandlers } from "./hold";
import { useSelecting } from "./Selecting";
import DocMark from "./DocMark";
import Icon from "./Icon";
import { DocPreview, isDoc, openPick } from "./DocFile";
import { useState } from "react";
import ImageViewer from "./ImageViewer";
import { PickMenuButton, usePickMenu } from "./PickMenu";
import { markOpened } from "@/lib/store";
import { siteNameOf } from "@/lib/url";
import type { Drawer, Pick } from "@/lib/types";
import type { FoundLine } from "@/lib/search";
import { useObjectUrl } from "./useObjectUrl";
import Lead from "./Lead";

function Thumb({ pick }: { pick: Pick }) {
  if (isDoc(pick)) return <DocPreview pick={pick} />;
  return <ImageThumb pick={pick} />;
}

function ImageThumb({ pick }: { pick: Pick }) {
  const src = useObjectUrl(pick.thumb);

  if (pick.thumb && src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
      <img
        src={src}
        alt={pick.title || pick.memo || pick.siteName}
        className={`h-full w-full object-cover ${pick.kind === "image" ? "object-top" : ""}`}
      />
    );
  }

  const loading = !pick.previewAt;
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-muted p-3 text-center">
      <span className="text-3xl font-semibold text-faint" aria-hidden>
        {pick.siteName.slice(0, 1).toUpperCase()}
      </span>
      <span className="line-clamp-1 text-xs text-tertiary">
        {loading ? "이미지 불러오는 중…" : pick.siteName}
      </span>
    </div>
  );
}

function dateLabel(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

function CardBody({ pick, drawerById, query }: { query?: string; pick: Pick; drawerById: Map<string, Drawer> }) {
  return (
    <>
      <div className="aspect-[4/3] w-full overflow-hidden bg-muted">
        <Thumb pick={pick} />
      </div>
      <div className="px-3 py-2">
        <p className="line-clamp-2 text-sm font-medium leading-snug">
          {pick.kind === "image" ? `캡처 · ${dateLabel(pick.createdAt)}` : pick.kind === "file" ? <span className="flex items-center gap-1.5"><DocMark name={pick.fileName} className="text-base" /><span className="line-clamp-2 min-w-0 break-all"><Lit text={pick.fileName ?? ""} query={query} /></span></span> : <Lit text={pick.title || pick.siteName} query={query} />}
        </p>
        <div className="mt-1 flex min-w-0 items-center justify-between gap-2">
          <span className="min-w-0 truncate text-xs text-tertiary">{pick.sourceUrl ? siteNameOf(pick.sourceUrl) : pick.siteName}</span>
          <span className="flex shrink-0 gap-1">
            {pick.drawerIds.map((id) => {
              const d = drawerById.get(id);
              return d ? (
                // 📁 프로젝트 이름을 누르면 그 프로젝트의 이 자료 자리로 (2026-12-27 사용자). 손가락 자리는 이름표보다 넓게
                <Link
                  key={id}
                  href={`/drawer/${id}?pick=${pick.id}`}
                  aria-label={`${d.name} 프로젝트로 이동`}
                  title="프로젝트로 이동"
                  draggable={false}
                  className="relative z-[2] flex min-h-6 max-w-24 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-secondary outline-none before:absolute before:-inset-x-1 before:-inset-y-3 before:content-[''] hover:bg-selected hover:text-selected focus-visible:ring-2 focus-visible:ring-focus"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: d.color }} aria-hidden />
                  <span className="truncate">{d.name}</span>
                </Link>
              ) : null;
            })}
          </span>
        </div>
        {pick.memo && <p className="hang mt-1 line-clamp-2 text-xs text-secondary"><Lead icon="memo" /><Lit text={pick.memo} query={query} /></p>}
      </div>
    </>
  );
}

/** 짧은 메모에 형광펜으로 이미 보이면 "메모에 ‘…’ 포함"을 또 적지 않아요 (2026-12-27 사용자: "굳이 필요한가") */
const saidInMemo = (memo: string | undefined, why: string) => {
  const w = why.match(/^메모에 ‘(.+)’ 포함$/)?.[1];
  return !!w && !!memo && memo.length <= 40 && memo.toLowerCase().includes(w.toLowerCase());
};

export default function PickList({
  picks,
  drawers,
  onOpen,
  highlightId,
  found,
  why,
  query,
}: {
  query?: string; // 🔎 찾은 말: 제목 · 메모에 형광펜 (2026-12-27)
  found?: Map<string, FoundLine>; // 🔎 문서 속 글자에서 찾은 곳 (D70)
  why?: Map<string, string>; // 🔎 왜 걸렸는지 (D206): 사진 속 ‘파라솔’ · 메모 ‘리플렛’
  picks: Pick[];
  drawers: Drawer[];
  onOpen?: (pick: Pick) => void; // 디그 결과에서 열면 최근 디그에 남겨요 (S4)
  highlightId?: string | null; // 저장 알림 [보러 가기]로 온 카드를 잠깐 반짝여요 (S1b)
}) {
  const byId = new Map(drawers.map((d) => [d.id, d]));
  const [viewing, setViewing] = useState<Pick | null>(null);
  const openMenu = usePickMenu();
  const sel = useSelecting(); // ☑ 길게 누르면 선택 (2026-12-27)

  // 카드 전체를 덮는 '열기' 판. 프로젝트 이름표만 이 위에 있어서 따로 눌려요 (버튼 안에 링크를 넣을 수 없어요)
  const cardClass = "absolute inset-0 z-[1] rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus";

  return (
    <>
      <ul className={`grid ${PAGE} ${AUTO_GRID} gap-3`} aria-label="내 자료">
        {picks.map((p) => (
          <li data-found
            key={p.id}
            data-pick-id={p.id}
            {...(sel.on ? {} : selectHandlers(() => sel.start(p.id), (at) => openMenu(p, at)))}
            className={`group relative min-w-0 overflow-hidden rounded-xl border bg-white transition hover:border-hover hover:shadow-sm ${
              p.id === highlightId ? "border-strong ring-4 ring-yellow-500" : "border-default"
            }`}
          >
            {/* 한 번 누르면 열기 (D26): 링크는 새 탭, 캡처는 크게 보기. 키보드는 Tab → Enter */}
            {p.kind !== "link" ? (
              <button
                type="button"
                onClick={() => {
                  openPick(p, setViewing); // 📄 서류는 새 탭 · 내려받기 (D60)
                  onOpen?.(p);
                }}
                aria-label={p.kind === "file" ? `${p.fileName} 열기` : `캡처 크게 보기${p.memo ? `: ${p.memo}` : ""}`}
                className={cardClass}
              />
            ) : (
              <a
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  void markOpened(p.id);
                  onOpen?.(p);
                }}
                onAuxClick={(e) => {
                  if (e.button === 1) void markOpened(p.id); // 가운데 버튼으로 새 탭 열기
                }}
                title={p.url}
                aria-label={`${p.title || p.siteName} — 새 탭으로 열기`}
                className={cardClass}
              />
            )}
            <CardBody pick={p} drawerById={byId} query={query} />

            {found?.get(p.id) && (
              <p className="border-t border-subtle px-2.5 py-1.5 text-xs leading-snug text-tertiary">
                {p.hideLook ? (
                  <><Icon name="eyeOff" />{" 문서 안에서 찾았어요"}</>
                ) : (
                  <>
                    <Icon name="search" /> {found.get(p.id)!.pre}
                    <mark className="rounded-sm bg-yellow-100 px-0.5 text-primary">{found.get(p.id)!.hit}</mark>
                    {found.get(p.id)!.post}
                  </>
                )}
              </p>
            )}
            {!found?.get(p.id) && why?.get(p.id) && !saidInMemo(p.memo, why.get(p.id)!) && (
              <p className="flex items-center gap-1 border-t border-subtle px-2.5 py-1.5 text-xs leading-snug text-tertiary">
                <Icon name="search" />
                <span className="truncate">{why.get(p.id)}</span>
              </p>
            )}
            {/* [⋮] 메뉴 (S31): 메모 고치기 · 지우기. 눌러도 카드가 열리지 않아요. 우클릭도 같은 메뉴 */}
            <PickMenuButton pick={p} className="hover-dots absolute right-2 top-2 z-[2]" />
          </li>
        ))}
      </ul>
      {viewing?.image && (
        <ImageViewer
          blob={viewing.image}
          alt={viewing.memo || "캡처"}
          pick={picks.find((p) => p.id === viewing.id) ?? viewing}
          pool={picks}
          onClose={() => setViewing(null)}
        />
      )}
    </>
  );
}
