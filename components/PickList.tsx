"use client";
import { AUTO_GRID, PAGE } from "./ui";

// 픽을 이미지 카드로 보여 줘요 (slices S1·S2·S7). 드로어별 보기는 S5에서.
// - 한 번 누르면 열기 (S3 · D26): 링크 픽은 새 탭, 캡처 픽은 크게 보기 (S7 · D25). 연 횟수를 기록해요.
// - 썸네일이 없으면(사이트가 막았거나 아직 불러오는 중) 사이트 이름 카드로 보여요.

import Icon from "./Icon";
import { DocPreview, isDoc, openPick } from "./DocFile";
import { useState } from "react";
import ImageViewer from "./ImageViewer";
import { PickMenuButton, menuHandlers, usePickMenu } from "./PickMenu";
import { markOpened } from "@/lib/store";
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
    <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-neutral-100 p-3 text-center">
      <span className="text-3xl font-semibold text-neutral-300" aria-hidden>
        {pick.siteName.slice(0, 1).toUpperCase()}
      </span>
      <span className="line-clamp-1 text-xs text-neutral-500">
        {loading ? "이미지 불러오는 중…" : pick.siteName}
      </span>
    </div>
  );
}

function dateLabel(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

function CardBody({ pick, drawerById }: { pick: Pick; drawerById: Map<string, Drawer> }) {
  return (
    <>
      <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-100">
        <Thumb pick={pick} />
      </div>
      <div className="px-3 py-2">
        <p className="line-clamp-2 text-sm font-medium leading-snug">
          {pick.kind === "image" ? `캡처 · ${dateLabel(pick.createdAt)}` : pick.kind === "file" ? <><Icon name="doc" />{" "}{pick.fileName}</> : pick.title || pick.siteName}
        </p>
        <div className="mt-1 flex min-w-0 items-center justify-between gap-2">
          <span className="min-w-0 truncate text-xs text-neutral-500">{pick.siteName}</span>
          <span className="flex shrink-0 gap-1">
            {pick.drawerIds.map((id) => {
              const d = drawerById.get(id);
              return d ? (
                <span
                  key={id}
                  className="flex max-w-24 items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] text-neutral-600"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10" style={{ background: d.color }} aria-hidden />
                  <span className="truncate">{d.name}</span>
                </span>
              ) : null;
            })}
          </span>
        </div>
        {pick.memo && <p className="hang mt-1 line-clamp-2 text-xs text-neutral-700"><Lead icon="memo" />{pick.memo}</p>}
      </div>
    </>
  );
}

export default function PickList({
  picks,
  drawers,
  onOpen,
  highlightId,
  found,
  why,
}: {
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

  const cardClass =
    "block w-full text-left outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 rounded-xl";

  return (
    <>
      <ul className={`grid ${PAGE} ${AUTO_GRID} gap-3`} aria-label="내 자료">
        {picks.map((p) => (
          <li
            key={p.id}
            data-pick-id={p.id}
            {...menuHandlers(openMenu, p)}
            className={`group relative min-w-0 overflow-hidden rounded-xl border bg-white transition hover:border-neutral-400 hover:shadow-sm ${
              p.id === highlightId ? "border-neutral-900 ring-4 ring-amber-300" : "border-neutral-200"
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
              >
                <CardBody pick={p} drawerById={byId} />
              </button>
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
              >
                <CardBody pick={p} drawerById={byId} />
              </a>
            )}

            {found?.get(p.id) && (
              <p className="border-t border-neutral-100 px-2.5 py-1.5 text-xs leading-snug text-neutral-500">
                {p.hideLook ? (
                  <><Icon name="eyeOff" />{" 문서 안에서 찾았어요"}</>
                ) : (
                  <>
                    <Icon name="search" /> {found.get(p.id)!.pre}
                    <mark className="rounded-sm bg-amber-100 px-0.5 text-neutral-900">{found.get(p.id)!.hit}</mark>
                    {found.get(p.id)!.post}
                  </>
                )}
              </p>
            )}
            {!found?.get(p.id) && why?.get(p.id) && (
              <p className="flex items-center gap-1 border-t border-neutral-100 px-2.5 py-1.5 text-xs leading-snug text-neutral-500">
                <Icon name="search" />
                <span className="truncate">{why.get(p.id)}</span>
              </p>
            )}
            {/* [⋮] 메뉴 (S31): 메모 고치기 · 지우기. 눌러도 카드가 열리지 않아요. 우클릭도 같은 메뉴 */}
            <PickMenuButton pick={p} className="hover-dots absolute right-2 top-2" />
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
