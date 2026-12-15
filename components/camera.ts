// 폰 · 태블릿에서 바로 사진 찍기. 버튼은 손가락으로 쓰는 기기에서만 보여요 (TOUCH_ONLY)
// 버튼이 사라져도 찍은 사진을 받을 수 있게 파일 칸을 화면 맨 바깥에 하나만 둬요
import { useSyncExternalStore } from "react";
import { showUndo } from "./Undo";

/** 손가락으로 쓰는 기기에서만 / 마우스로 쓰는 기기에서만 보이기 */
export const TOUCH_ONLY = "hidden pointer-coarse:inline";
export const MOUSE_ONLY = "pointer-coarse:hidden";

const COARSE = "(pointer: coarse)";
const watch = (tell: () => void) => {
  const m = matchMedia(COARSE);
  m.addEventListener("change", tell);
  return () => m.removeEventListener("change", tell);
};
/** 손가락으로 쓰는 기기인가요? 목록의 순서까지 다를 때 써요 */
export const useTouch = () => useSyncExternalStore(watch, () => matchMedia(COARSE).matches, () => false);

let slot: HTMLInputElement | null = null;

/** 카메라를 열고, 찍으면 사진을 건네요. 꼭 버튼을 누른 바로 그때 불러요 (안 그러면 브라우저가 막아요) */
export function takePhoto(onShot: (photo: File) => void) {
  slot?.remove();
  const input = document.createElement("input");
  slot = input;
  input.type = "file";
  input.accept = "image/*";
  input.setAttribute("capture", "environment"); // 뒤쪽 카메라
  input.setAttribute("aria-label", "사진 찍기");
  input.hidden = true;
  input.onchange = () => {
    const photo = input.files?.[0];
    input.remove();
    if (photo) onShot(photo);
  };
  document.body.append(input);
  input.click();
}

/** 찍어서 담고, 담기면 [한 장 더 찍기]를 보여 줘요. save는 담겼을 때만 참을 돌려줘요 */
export function shootInto(save: (photo: File) => Promise<unknown>) {
  takePhoto(async (photo) => {
    if (await save(photo)) showUndo("찍은 사진을 담았어요", () => shootInto(save), "한 장 더 찍기");
  });
}
