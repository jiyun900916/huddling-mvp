import type { Preview } from "@storybook/nextjs-vite";
import "../app/globals.css";
import { PRETENDARD_CSS } from "../lib/pretendard";

// 앱(app/layout.tsx)과 같은 언어 · 글꼴
if (typeof document !== "undefined") {
  document.documentElement.lang = "ko";
  document.documentElement.classList.add("antialiased");
  const css = Object.assign(document.createElement("link"), { rel: "stylesheet", href: PRETENDARD_CSS });
  document.head.append(css);
}

const preview: Preview = {
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    nextjs: { appDirectory: true },
    options: { storySort: { order: ["기초", "부품"] } },
    viewport: {
      options: {
        phone: { name: "폰 390", styles: { width: "390px", height: "844px" } },
        tablet: { name: "태블릿 820", styles: { width: "820px", height: "1180px" } },
        laptop: { name: "노트북 1280", styles: { width: "1280px", height: "800px" } },
        pc: { name: "PC 1920", styles: { width: "1920px", height: "1080px" } },
      },
    },
    // 오른쪽 아래 [Accessibility] 판에서 바로 보여요. 명령으로 돌리는 검사는 npm run test:storybook
    a11y: { options: { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } } },
  },
};
export default preview;
