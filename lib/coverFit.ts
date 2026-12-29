import { useEffect, useState } from "react";
export type CoverPos = { x: number; y: number };

// 표지 사진이 4:3 칸에서 어느 쪽으로 잘리는지 (D386 · 사용자: "이거는 선택해도 변화가 없네").
// 세로로 긴 사진은 위아래만, 가로로 넓은 사진은 좌우만 움직일 수 있어요. 비율이 거의 같으면 움직일 곳이 없어요
export type Fit = "y" | "x" | null;
const FRAME = 4 / 3;
export const fitOf = (w: number, h: number): Fit => (Math.abs(w / h / FRAME - 1) < 0.05 ? null : w / h > FRAME ? "x" : "y");

export function useCoverFit(src: string | null | undefined): Fit {
  const [got, setGot] = useState<{ src: string; fit: Fit } | null>(null);
  useEffect(() => {
    if (!src) return;
    let live = true;
    const im = new Image();
    im.onload = () => live && setGot({ src, fit: fitOf(im.naturalWidth, im.naturalHeight) });
    im.src = src;
    return () => {
      live = false;
    };
  }, [src]);
  return got && got.src === src ? got.fit : "y";
}

export const FIT_NONE = "사진이 칸에 꼭 맞아요";
export const placesOf = (fit: Fit): [string, CoverPos][] =>
  fit === "x"
    ? [["왼쪽", { x: 0, y: 50 }], ["가운데", { x: 50, y: 50 }], ["오른쪽", { x: 100, y: 50 }]]
    : [["위", { x: 50, y: 0 }], ["가운데", { x: 50, y: 50 }], ["아래", { x: 50, y: 100 }]];
