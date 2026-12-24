import { boxes, cap, glide } from "./vlib.mjs";
const W = (p, ms) => p.waitForTimeout(ms);
const CY = 344; // 자막 자리 (보드 맨 위)
export const BOARD_CROP = { x: 40, y: 280, w: 1186, h: 520 };
const prep = async (p) => { await p.mouse.move(640, 550); await p.mouse.wheel(0, 330); await W(p, 800); };
let BID = "";
const center = (b) => [b.x + b.w / 2, b.y + b.h / 2];
const pickAt = async (p, x, y) => (await boxes(p)).find((b) => b.t === "pick" && Math.abs(b.x - x) < 6 && Math.abs(b.y - y) < 6);
const drag = async (p, [x1, y1], [x2, y2]) => { await glide(p, x1, y1); await W(p, 250); await p.mouse.down(); await W(p, 120); await p.mouse.move(x2, y2, { steps: 30 }); await W(p, 150); await p.mouse.up(); };

export const SCENES = {
  compare: {
    title: "시안 나란히 비교하기", crop: BOARD_CROP, prep,
    async run(p) {
      await cap(p, "비교할 시안을 끌어서 옮겨요", CY); await W(p, 1200);
      const a = await pickAt(p, 586, 560); BID = (await pickAt(p, 723, 560)).id;
      await drag(p, center(a), [1088, 420]); await W(p, 400); await p.keyboard.press("Escape"); await W(p, 500);
      const b = (await boxes(p)).find((x) => x.id === BID);
      await drag(p, center(b), [1088, 560]); await W(p, 400); await p.keyboard.press("Escape"); await W(p, 300);
      await glide(p, 1000, 700); await cap(p, "나란히 놓고 한눈에 비교해요", CY); await W(p, 2200);
    },
  },
  frame: {
    title: "구역으로 묶어 정리하기", crop: BOARD_CROP, prep,
    async run(p) {
      await cap(p, "구역 도구(F)로 네모를 그려요", CY); await W(p, 900);
      await p.keyboard.press("f"); await W(p, 600);
      await drag(p, [985, 392], [1195, 676]); await W(p, 600);
      await cap(p, "바로 이름을 붙여요", CY);
      await p.keyboard.type("최종 후보", { delay: 110 }); await W(p, 300); await p.keyboard.press("Enter"); await W(p, 500);
      await p.keyboard.press("Escape"); await W(p, 600);
      await cap(p, "자료를 넣어 한곳에 모아요", CY);
      const a = await pickAt(p, 586, 560); BID = (await pickAt(p, 723, 560)).id;
      await drag(p, center(a), [1090, 468]); await W(p, 300); await p.keyboard.press("Escape"); await W(p, 400);
      const b = (await boxes(p)).find((x) => x.id === BID);
      await drag(p, center(b), [1090, 604]); await W(p, 300); await p.keyboard.press("Escape"); await W(p, 300);
      await glide(p, 200, 620); await W(p, 2200);
    },
  },
  comment: {
    title: "말풍선으로 의견 남기기", crop: BOARD_CROP, prep,
    async run(p) {
      await cap(p, "말풍선 도구(C)를 골라요", CY); await W(p, 900);
      await p.keyboard.press("c"); await W(p, 600);
      await cap(p, "의견을 남길 자리를 눌러요", CY);
      await glide(p, 560, 500); await W(p, 300); await p.mouse.down(); await p.mouse.up(); await W(p, 700);
      await p.keyboard.type("가격 글자 조금 더 크게", { delay: 90 }); await W(p, 300); await p.keyboard.press("Enter"); await W(p, 600);
      await p.keyboard.press("Escape"); await W(p, 400);
      await cap(p, "자료 위에 의견이 남아요 · 누르면 다시 봐요", CY);
      const pin = await p.locator("[data-talk]").first().boundingBox();
      if (pin) { await glide(p, pin.x + pin.width / 2, pin.y + pin.height / 2); await W(p, 300); await p.mouse.down(); await p.mouse.up(); }
      await W(p, 2200);
    },
  },
  export: {
    title: "보드를 이미지로 내보내기", crop: { x: 0, y: 0, w: 1280, h: 800 }, prep,
    async run(p) {
      await cap(p, "[이미지로 내보내기]를 눌러요", 250); await W(p, 1000);
      const btn = p.getByRole("button", { name: /^이미지로 내보내기$/ }).first(); const bb = await btn.boundingBox();
      await glide(p, bb.x + bb.width / 2, bb.y + bb.height / 2); await W(p, 300); await p.mouse.down(); await p.mouse.up();
      await p.getByAltText("보드 미리보기").waitFor({ timeout: 60000 }); await cap(p, ""); await W(p, 800);
      const save = p.getByRole("dialog").getByRole("button", { name: "이미지 저장" }); const sb = await save.boundingBox();
      await glide(p, sb.x + sb.width / 2, sb.y + sb.height / 2, 24); await W(p, 400);
      await cap(p, "한 장으로 저장해 공유해요", 24); await W(p, 2200);
    },
  },
};
