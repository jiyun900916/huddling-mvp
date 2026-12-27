// 🧪 Playwright 설정: 접근성(axe) · 화면 크기 · 사용자 흐름 · 화면 사진 비교
// - 주소를 안 주면 배포용으로 만들어(build) 3300번에서 켜고, 끝나면 꺼요. npm run dev(3000)와 겹치지 않아요
//   이미 켜 둔 곳을 검사: SITE=http://localhost:3000 npm run test:a11y  (PowerShell: $env:SITE="http://localhost:3000"; npm run test:a11y)
// - 검사마다 새 창 · 새 저장소라 내 자료는 건드리지 않아요
// - 결과와 기준 사진은 프로젝트 밖(repick-check)에 둬요. 안에 두면 켜져 있는 앱이 그 파일까지 읽어요 (D115)
import path from "node:path";
import { defineConfig } from "@playwright/test";
import { HOME, RESULT } from "./where.mjs";

const site = process.env.SITE ?? "http://localhost:3300";
export const SIZES = {
  폰: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  태블릿: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true },
  노트북: { viewport: { width: 1280, height: 800 } },
  PC: { viewport: { width: 1920, height: 1080 } },
};
export const base = {
  outputDir: path.join(RESULT, "playwright"),
  snapshotPathTemplate: path.join(HOME, "shots", "{platform}", "{projectName}", "{arg}{ext}"),
  timeout: 90_000,
  expect: { timeout: 15_000, toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: "disabled", caret: "hide" } },
  workers: process.env.UPDATE_A11Y ? 1 : 2, // 목록을 다시 적을 때는 한 줄로 (같은 파일에 써요)
  forbidOnly: !!process.env.CI,
};
export default defineConfig({
  ...base,
  testDir: "./e2e",
  testIgnore: /storybook/,
  reporter: [["list"], ["html", { outputFolder: path.join(RESULT, "playwright-report"), open: "never" }]],
  use: { baseURL: site, channel: "chrome", locale: "ko-KR", timezoneId: "Asia/Seoul", reducedMotion: "reduce", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: Object.entries(SIZES).map(([name, use]) => ({ name, use })),
  webServer: process.env.SITE
    ? undefined
    : { command: "npm run build && npx next start -p 3300", cwd: path.resolve(import.meta.dirname, "../.."), url: site, timeout: 300_000, reuseExistingServer: true },
});
