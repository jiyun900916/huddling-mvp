"use client";

// 자료 넣는 방법 (D128): 링크 · 캡처 붙여 넣기 / 사진 찍기(폰 · 태블릿만) / 사진 올리기 / 문서 올리기
// - 자료가 하나도 없는 홈: 크게 (big) · 새 프로젝트 창: 작게
// 붙여 넣기(Ctrl+V)와 끌어다 놓기는 홈 어디서나 되고, 그건 HomeScreen이 받아요

import { useRef, useState, type ReactNode } from "react";
import Icon from "./Icon";
import { MOUSE_ONLY, TOUCH_ONLY, takePhoto } from "./camera";
import PasteItem, { type PasteActions } from "./PasteItem";
import { isImageFile } from "@/lib/image";

export default function AddWays({ onUrl, onImage, onDocs, big }: PasteActions & { onDocs: (files: File[]) => void; big?: boolean }) {
  const [fail, setFail] = useState("");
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
    <div data-addways className={`grid w-full gap-2 ${big ? "max-w-2xl sm:grid-cols-3 sm:gap-3 pointer-coarse:sm:grid-cols-4" : "grid-cols-3 pointer-coarse:grid-cols-4"}`}>
      <PasteItem onUrl={onUrl} onImage={onImage} className={`${card} pointer-coarse:order-last`} helpClass={big ? "order-last sm:col-span-full" : "order-last col-span-full"}>
        {face("clip", big ? "링크 · 캡처 붙여 넣기" : "링크 · 캡처", "복사한 것 그대로", " · Ctrl+V")}
      </PasteItem>
      <button
        type="button"
        onClick={() => {
          setFail("");
          takePhoto(onImage);
        }}
        className={`${card} not-pointer-coarse:hidden`}
      >
        {face("camera", "카메라", "찍어서 바로")}
      </button>
      <button type="button" onClick={() => photoRef.current?.click()} className={card}>
        {face(
          "image",
          <>
            <span className={MOUSE_ONLY}>{big ? "사진 올리기" : "사진"}</span>
            <span className={TOUCH_ONLY}>사진</span>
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
            <span className={TOUCH_ONLY}>파일</span>
          </>,
          "PDF · 한글 · 엑셀",
        )}
      </button>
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
          setFail(files.length && !images.length ? "사진 파일만 올릴 수 있어요. 다른 파일은 [문서]로 넣어 주세요." : "");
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
