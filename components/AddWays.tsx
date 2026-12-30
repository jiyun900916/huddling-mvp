"use client";

// 자료 넣는 방법 (D128 · D233): 링크 · 캡처 붙여 넣기 / 사진(폰 · 태블릿은 누르면 사진 찍기 · 사진 올리기) / 문서 올리기
// - 자료가 하나도 없는 홈: 크게 (big) · 새 프로젝트 창: 작게
// 붙여 넣기(Ctrl+V)와 끌어다 놓기는 홈 어디서나 되고, 그건 HomeScreen이 받아요

import { useRef, useState, type ReactNode } from "react";
import Icon from "./Icon";
import { MOUSE_ONLY, TOUCH_ONLY, takePhoto, useTouch } from "./camera";
import PasteItem, { type PasteActions } from "./PasteItem";
import { isImageFile } from "@/lib/image";

/** list: 홈 만들기 칸 — 한 줄씩 쌓은 목록 (아이콘 · 이름 · 설명 · ＋) (D241 · 사용자 "좀 더 다듬어") */
/** hint: 창에서 쓸 때 끌어다 놓기 안내 한 줄 (PC만 · 창이 useTakeIn으로 받아요) · onLink: 링크 칸을 창이 직접 보여 줄 때 (자료 추가) */
export default function AddWays({ onUrl, onImage, onDocs, big, list, hint, onLink, linkOpen }: PasteActions & { onDocs: (files: File[]) => void; big?: boolean; list?: boolean; hint?: boolean; onLink?: () => void; linkOpen?: boolean }) {
  const small = !big && !list; // 창 안의 작은 카드: 폰은 카메라까지 4칸 (2026-12-31)
  const [fail, setFail] = useState("");
  const [photoWay, setPhotoWay] = useState(false); // 📱 폰 [사진] → 사진 찍기 · 사진 올리기 (D233 · 영상은 미뤄요)
  const touch = useTouch();
  const photoRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  // D241: 회색 면 → 흰 바탕 + 선 (design.md 6-1 · 7번). 링크 · 이미지 · 문서는 아이콘과 한 줄 설명으로 나눠요
  const card = `flex items-center rounded-lg border border-default bg-white outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-focus ${
    list ? "group min-h-14 w-full gap-3 px-3 py-2 text-left" : big ? "gap-3 px-4 py-4 text-left sm:flex-col sm:py-7 sm:text-center" : "flex-col gap-1.5 px-1 py-3 text-center"
  }`;
  const face = (icon: "link" | "image" | "camera" | "doc", name: ReactNode, sub: ReactNode, pc = "") =>
    list ? (
      <>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-muted text-lg text-secondary">
          <Icon name={icon} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-primary">{name}</span>
          <span className="mt-0.5 block truncate text-caption leading-snug text-secondary">
            {sub}
            <span className="whitespace-nowrap max-sm:hidden">{pc}</span>
          </span>
        </span>
        <span aria-hidden className="shrink-0 pr-1 text-lg leading-none text-tertiary group-hover:text-primary min-[1100px]:@min-[38rem]:hidden">＋</span>
      </>
    ) : (
    <>
      <span className={`leading-none text-tertiary ${big ? "text-3xl" : "text-xl"}`}>
        <Icon name={icon} />
      </span>
      <span className={`font-medium text-primary ${big ? "text-sm" : "text-xs"}`}>
        {name}
        {big && (
          <span className="mt-0.5 block text-xs font-normal text-secondary">
            {sub}
            <span className="max-sm:hidden">{pc}</span>
          </span>
        )}
      </span>
    </>
  );

  // 목록 모양: 데스크톱 · 13인치 노트북(화면 1100px 이상)이고 담은 칸이 38rem 넘게 넓으면 가로 3칸. 태블릿 · 폰은 모두 세로 목록 (사용자 결정) — 칸마다 아이콘 위 · 제목 · 설명 가운데, ＋는 빼요. 남는 세로 공간까지 채워요(만들기 위 빈 곳 없게). 글씨: 제목 16px · 설명 13px neutral-600, 아이콘 48px 칸 (접근성 3-6). 1600px 이상: 제목 18 · 설명 14 · 아이콘 56px 칸 좁으면 세로 한 줄 목록 (D279)
  const last = small && touch; // 폰 창에서는 링크가 맨 뒤 — 키보드 · 화면읽기 순서도 보이는 순서와 같게
  const linkCard = onLink ? (
        <button type="button" aria-expanded={linkOpen} aria-label="링크·캡처 붙여넣기" onClick={onLink} className={`${card}`}>
          {face("link", "링크·캡처", "")}
        </button>
      ) : (
      <PasteItem label={small ? "링크·캡처 붙여넣기" : undefined} onUrl={onUrl} onImage={onImage} className={`${card} ${big ? "pointer-coarse:order-last" : ""}`} helpClass={list ? "col-span-full" : big ? "order-last sm:col-span-full" : "order-last col-span-full"}>
        {face("link", small ? "링크·캡처" : "링크·캡처 붙여넣기", list ? "주소나 캡처를 복사해서 그대로" : "주소를 복사해서 그대로", " · Ctrl+V")}
      </PasteItem>
      );
  return (
    <div data-addways className={`grid w-full gap-2 ${list ? "grid-cols-1 min-[1100px]:@min-[38rem]:grid-cols-3" : big ? "max-w-2xl sm:grid-cols-3 sm:gap-3" : "grid-cols-3 pointer-coarse:grid-cols-[repeat(auto-fit,minmax(max(4rem,22%),1fr))]"}`}>
      {!last && linkCard}
      {small && touch && (
        <button
          type="button"
          onClick={() => {
            setFail("");
            takePhoto(onImage);
          }}
          className={card}
        >
          {face("camera", "카메라", "")}
        </button>
      )}
      <button type="button" aria-expanded={touch && !small ? photoWay : undefined} onClick={() => (touch && !small ? setPhotoWay(!photoWay) : photoRef.current?.click())} className={`${card} ${photoWay ? "ring-2 ring-strong" : ""}`}>
        {face(
          "image",
          <>
            <span className={MOUSE_ONLY}>{big || list ? "이미지 올리기" : "이미지"}</span>
            <span className={TOUCH_ONLY}>{small ? "사진" : "이미지"}</span>
          </>,
          <>
            <span className={MOUSE_ONLY}>사진 · 캡처 파일</span>
            <span className={TOUCH_ONLY}>사진첩 · 사진 찍기</span>
          </>,
        )}
      </button>
      <button type="button" onClick={() => docRef.current?.click()} className={card}>
        {face(
          "doc",
          <>
            <span className={MOUSE_ONLY}>{big || list ? "문서 올리기" : "문서"}</span>
            <span className={TOUCH_ONLY}>문서</span>
          </>,
          "PDF · 한글 · 엑셀",
        )}
      </button>
      {last && linkCard}
      {touch && !small && photoWay && (
        <div role="group" aria-label="이미지 넣는 방법" className="order-last col-span-full grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setFail("");
              setPhotoWay(false);
              takePhoto(onImage);
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-default bg-white text-sm font-medium text-primary active:bg-muted"
          >
            <Icon name="camera" /> 사진 찍기
          </button>
          <button
            type="button"
            onClick={() => {
              setPhotoWay(false);
              photoRef.current?.click();
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-default bg-white text-sm font-medium text-primary active:bg-muted"
          >
            <Icon name="image" /> 이미지 올리기
          </button>
        </div>
      )}
      {hint && !touch && <p className="col-span-full text-xs text-tertiary">파일은 끌어다 놓고, 캡처는 Ctrl+V로 붙여 넣어요</p>}
      {fail && (
        <p role="status" className="order-last col-span-full text-xs text-secondary">
          {fail}
        </p>
      )}
      <input
        ref={photoRef}
        type="file"
        accept="image/*"
        multiple={!big}
        aria-label="사진 파일 선택"
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = ""; // 같은 파일을 다시 골라도 되게
          const images = files.filter(isImageFile);
          images.forEach(onImage);
          setFail(files.length && !images.length ? "이미지 파일만 올릴 수 있어요. 다른 파일은 [문서]로 넣어 주세요." : "");
        }}
      />
      <input
        ref={docRef}
        type="file"
        multiple
        aria-label="문서 파일 선택"
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          setFail("");
          if (files.length) onDocs(files);
        }}
      />
    </div>
  );
}
