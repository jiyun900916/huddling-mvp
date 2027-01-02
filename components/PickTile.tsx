"use client";

// 썸네일 한 칸 (slices S5 · S6) — 홈 드로어별 보기와 드로어 화면이 같이 써요.
// 한 번 누르면 열기 (S3 · D26): 링크는 새 탭, 캡처는 크게 보기.
// 📝 메모 보이기 (D32): 마우스를 올리거나 Tab으로 고르면 아래에 메모 2줄(링크는 제목 + 메모) ·
//   메모 있는 사진엔 작은 📝 · showMemo면 늘 깔아 둬요 (홈 [📝 메모] 켜기)
// - mode "row": 줄 높이만 정해 두고 가로는 원래 비율대로 (S5 두 줄 보기)
// - mode "box": 줄 맞춤 계산이 정한 자리·크기에 꽉 채워요 (S6)
// - 구석 [⋮]와 우클릭은 같은 메뉴예요 (S31 · D26). 마우스를 올리면 보이고, 폰은 사진을 꾹 눌러요 (D120)

import Icon, { IconText, plainText } from "./Icon";
import { DocPreview, isDoc, openPick } from "./DocFile";
import { useEffect, useState, type CSSProperties } from "react";
import { bottomLight } from "@/lib/image";
import { useObjectUrl } from "./useObjectUrl";
import { PickMenuButton, menuHandlers, usePickMenu } from "./PickMenu";
import { markOpened } from "@/lib/store";
import type { Pick } from "@/lib/types";

export const pickLabel = (p: Pick) =>
  p.kind === "image" ? p.memo || "캡처" : p.title || p.siteName;

export default function PickTile({
  pick,
  highlight,
  onView,
  mode,
  style,
  showMemo,
  label,
}: {
  label?: string | null; // 🏷️ 왼쪽 위 배지 글 (D59). 안 주면 종류(✅ 컨펌 · 🏁 최종), null이면 없음
  showMemo?: boolean; // 메모를 늘 보여 주기 (홈 [📝 메모] 켜기)
  pick: Pick;
  highlight?: boolean;
  onView: (p: Pick) => void;
  mode: "row" | "box";
  style?: CSSProperties;
}) {
  // 🔍 칸이 커서 작은 미리보기(긴 쪽 400px)로는 흐릿하면 원본(긴 쪽 3000px까지)으로 바꿔 보여 줘요 — 넓은 칸 · 고해상도 화면에서 화질 깨짐 막기
  const [big, setBig] = useState(false);
  const small = useObjectUrl(pick.thumb);
  const full = useObjectUrl(big ? pick.image : null, false); // 화질 올리기는 로딩 %에 안 세요 (D280)
  const src = full ?? small;
  const openMenu = usePickMenu();
  // 메모 띠 (사용자): 그림 아래가 밝으면(흰색 · 크림) 밝은 유리 + 진한 글씨
  const [light, setLight] = useState(false);
  useEffect(() => {
    let on = true;
    if (pick.thumb && !isDoc(pick)) void bottomLight(pick.thumb).then((v) => on && setLight(v));
    return () => {
      on = false;
    };
  }, [pick]);
  const inner = isDoc(pick) ? (
    <span
      className={`block h-full ${mode === "row" ? "w-[78px] sm:w-[125px]" : "w-full"}`}
    >
      <DocPreview pick={pick} />
    </span>
  ) : src ? (
    // eslint-disable-next-line @next/next/no-img-element -- 내 저장소의 Blob이라 next/image를 쓸 수 없어요
    <img
      src={src}
      alt=""
      className={`photo-in block h-full ${mode === "row" ? "w-auto max-w-none" : "w-full object-cover"}`}
      onLoad={(e) => {
        const im = e.currentTarget,
          r = window.devicePixelRatio || 1;
        // object-cover라 넓이 · 높이 중 더 모자란 쪽을 봐요
        const need = Math.max(
          (im.clientWidth * r) / im.naturalWidth,
          (im.clientHeight * r) / im.naturalHeight,
        );
        if (!big && pick.image && need > 1.15) setBig(true);
      }}
    />
  ) : pick.thumb ? (
    // ⏳ 저장된 사진을 꺼내는 중 (D119)
    <span
      aria-hidden
      className={`loading block h-full ${mode === "row" ? "w-[133px] sm:w-[213px]" : "w-full"}`}
    />
  ) : (
    <span
      className={`flex h-full flex-col items-center justify-center gap-1 ${pick.previewAt ? "bg-muted" : "loading"} p-2 text-center ${
        mode === "row" ? "w-[133px] sm:w-[213px]" : "w-full"
      }`}
    >
      <span className="text-2xl font-semibold text-faint">
        {pick.siteName.slice(0, 1).toUpperCase()}
      </span>
      <span className="line-clamp-2 text-xs text-secondary">
        {pick.previewAt ? pickLabel(pick) : "불러오는 중…"}
      </span>
    </span>
  );
  const wrapCls = `group/tile rounded-lg ${
    mode === "row" ? "relative h-[100px] shrink-0 sm:h-[160px]" : "absolute"
  } ${highlight ? "ring-4 ring-yellow-500" : ""}`;
  const cls = `relative block h-full ${mode === "box" ? "w-full" : ""} overflow-hidden rounded-lg bg-muted outline-none focus-visible:ring-2 focus-visible:ring-focus`;
  // 아래 글: 링크는 제목(+📝 메모), 캡처는 📝 메모 (없으면 "캡처")
  const title = pick.kind === "link" ? pick.title || pick.siteName : "";
  const hasMemo = !!pick.memo;
  const showAlways = showMemo && (hasMemo || pick.kind === "link");
  const caption = (
    <span
      className={`cap ${light ? "cap-light" : ""} pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-0.5 px-2 pb-1.5 pt-7 text-left transition-opacity duration-150 ${
        showAlways
          ? "opacity-100"
          : "opacity-0 group-hover/tile:opacity-100 group-focus-within/tile:opacity-100"
      }`}
      aria-hidden
    >
      {title && (
        <span className="truncate text-xs opacity-90">{title}</span>
      )}
      {hasMemo ? (
        <span className="line-clamp-2 text-xs leading-snug font-medium sm:text-caption">
          <Icon name="memo" /> {pick.memo}
        </span>
      ) : (
        !title && <span className="text-xs opacity-90">캡처</span>
      )}
    </span>
  );
  // 메모 · 원본 링크(D405)가 있다는 작은 표시 (메모 글이 보일 땐 숨겨요)
  const marks = showAlways ? [] : [hasMemo && ("memo" as const), pick.sourceUrl && ("link" as const)].filter((m) => !!m);
  const badge = marks.length > 0 && (
    <span
      className="pointer-events-none absolute bottom-1 left-1 flex gap-1 transition-opacity group-hover/tile:opacity-0 group-focus-within/tile:opacity-0"
      aria-hidden
    >
      {marks.map((m) => (
        <span key={m} className="rounded-full bg-white/90 px-1 text-[10px] leading-4 shadow-sm">
          <Icon name={m} />
        </span>
      ))}
    </span>
  );

  const opener =
    pick.kind !== "link" ? (
      <button
        type="button"
        onClick={() => openPick(pick, onView)}
        aria-label={pick.kind === "file" ? undefined : `캡처 크게 보기${pick.memo ? `: ${pick.memo}` : ""}`}
        className={cls}
      >
        {pick.kind === "file" ? (
          <>
            <span className="sr-only">{pick.fileName} 열기</span>
            <span aria-hidden className="contents">{inner}</span>
          </>
        ) : (
          inner
        )}
        {badge}
        {caption}
      </button>
    ) : (
      <a
        href={pick.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => void markOpened(pick.id)}
        title={pick.url}
        aria-label={`${pickLabel(pick)} — 새 탭으로 열기`}
        className={cls}
      >
        {inner}
        {badge}
        {caption}
      </a>
    );

  return (
    <div
      data-pick-id={pick.id}
      className={wrapCls}
      style={style}
      {...menuHandlers(openMenu, pick)}
    >
      {opener}
      {/* 🏷️ 컨펌 자료 · 최종본 표시 (D53 · D59: 작업 + 버전) */}
      {(pick.stage === "confirm" || pick.stage === "final") &&
        label !== null && (
          <span
            className={`pointer-events-none absolute top-1 left-1 line-clamp-2 max-w-[calc(100%-0.5rem)] rounded-md px-1.5 py-0.5 text-xs leading-tight font-medium break-keep shadow-sm ${pick.approved ? "bg-yellow-100/95 text-warning" : "bg-white/90 text-primary"}`} // ★ 확정본은 연노랑 · 나머지는 흰 반투명 (D180)
            aria-label={
              (label && plainText(label)) ??
              (pick.stage === "final" ? "최종본" : "시안")
            }
          >
            {label ? (
              <IconText>{label}</IconText>
            ) : pick.stage === "final" ? (
              <>
                <Icon name="final" />
                {" 최종"}
              </>
            ) : (
              <>
                <Icon name="draft" />
                {" 시안"}
              </>
            )}
          </span>
        )}
      <PickMenuButton
        pick={pick}
        className="hover-dots absolute right-1 top-1 h-7 w-7 text-sm"
      />
    </div>
  );
}
