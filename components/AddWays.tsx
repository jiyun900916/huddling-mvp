"use client";

// 자료 넣는 방법 (D128 · D233): 링크 · 캡처 붙여 넣기 / 사진(폰 · 태블릿은 누르면 사진 찍기 · 사진 올리기) / 문서 올리기
// - 자료가 하나도 없는 홈: 크게 (big) · 새 프로젝트 창: 작게
// 붙여 넣기(Ctrl+V)와 끌어다 놓기는 홈 어디서나 되고, 그건 HomeScreen이 받아요

import { useRef, useState, type ReactNode } from "react";
import Icon from "./Icon";
import { MOUSE_ONLY, TOUCH_ONLY, takePhoto, useTouch } from "./camera";
import PasteItem, { type PasteActions } from "./PasteItem";
import { isImageFile } from "@/lib/image";

export default function AddWays({ onUrl, onImage, onDocs, big }: PasteActions & { onDocs: (files: File[]) => void; big?: boolean }) {
  const [fail, setFail] = useState("");
  const [photoWay, setPhotoWay] = useState(false); // 📱 폰 [사진] → 사진 찍기 · 사진 올리기 (D233 · 영상은 미뤄요)
  const touch = useTouch();
  const photoRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const card = `flex items-center rounded-2xl bg-neutral-100 outline-none hover:bg-neutral-200 focus-visible:ring-2 focus-visible:ring-neutral-900 ${
    big ? "gap-3 px-4 py-4 text-left sm:flex-col sm:py-7 sm:text-center" : "flex-col gap-1.5 px-1 py-3 text-center"
  }`;
  const face = (icon: "clip" | "image" | "camera" | "doc", name: ReactNode, sub: ReactNode, pc = "") => (
    <>
      <span className={`leading-none text-neutral-500 ${big ? "text-3xl" : "text-xl"}`}>
        <Icon name={icon} />
      </span>
      <span className={`font-medium text-neutral-800 ${big ? "text-sm" : "text-xs"}`}>
        {name}
        {big && (
          <span className="mt-0.5 block text-xs font-normal text-neutral-600">
            {sub}
            <span className="max-sm:hidden">{pc}</span>
          </span>
        )}
      </span>
    </>
  );

  return (
    <div data-addways className={`grid w-full gap-2 ${big ? "max-w-2xl sm:grid-cols-3 sm:gap-3" : "grid-cols-3"}`}>
      <PasteItem onUrl={onUrl} onImage={onImage} className={`${card} pointer-coarse:order-last`} helpClass={big ? "order-last sm:col-span-full" : "order-last col-span-full"}>
        {face("clip", big ? "링크 · 캡처 붙여 넣기" : "링크 · 캡처", "복사한 것 그대로", " · Ctrl+V")}
      </PasteItem>
      <button type="button" aria-expanded={touch ? photoWay : undefined} onClick={() => (touch ? setPhotoWay(!photoWay) : photoRef.current?.click())} className={`${card} ${photoWay ? "ring-2 ring-neutral-900" : ""}`}>
        {face(
          "image",
          <>
            <span className={MOUSE_ONLY}>{big ? "이미지 올리기" : "이미지"}</span>
            <span className={TOUCH_ONLY}>이미지</span>
          </>,
          <>
            <span className={MOUSE_ONLY}>내 기기에서</span>
            <span className={TOUCH_ONLY}>사진첩에서</span>
          </>,
        )}
      </button>
      <button type="button" onClick={() => docRef.current?.click()} className={card}>
        {face(
          "doc",
          <>
            <span className={MOUSE_ONLY}>{big ? "문서 올리기" : "문서"}</span>
            <span className={TOUCH_ONLY}>문서</span>
          </>,
          "PDF · 한글 · 엑셀",
        )}
      </button>
      {touch && photoWay && (
        <div role="group" aria-label="이미지 넣는 방법" className="order-last col-span-full grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setFail("");
              setPhotoWay(false);
              takePhoto(onImage);
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white text-sm font-medium text-neutral-800 active:bg-neutral-100"
          >
            <Icon name="camera" /> 사진 찍기
          </button>
          <button
            type="button"
            onClick={() => {
              setPhotoWay(false);
              photoRef.current?.click();
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white text-sm font-medium text-neutral-800 active:bg-neutral-100"
          >
            <Icon name="image" /> 이미지 올리기
          </button>
        </div>
      )}
      {fail && (
        <p role="status" className="order-last col-span-full text-xs text-neutral-600">
          {fail}
        </p>
      )}
      <input
        ref={photoRef}
        type="file"
        accept="image/*"
        multiple={!big}
        aria-label="사진 파일 고르기"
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
        aria-label="문서 파일 고르기"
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
