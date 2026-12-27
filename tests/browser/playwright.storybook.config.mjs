// 📚 스토리북의 부품을 하나씩 열어 접근성(axe)과 오류를 검사해요. 스토리북을 만들어(build) 6106번에서 켜요
import path from "node:path";
import { defineConfig } from "@playwright/test";
import { base } from "./playwright.config.mjs";

const url = process.env.STORYBOOK ?? "http://localhost:6106";
export default defineConfig({
  ...base,
  testDir: "./e2e",
  testMatch: /storybook/,
  reporter: "list",
  use: { baseURL: url, channel: "chrome", locale: "ko-KR", reducedMotion: "reduce", viewport: { width: 1280, height: 800 } },
  projects: [{ name: "스토리북" }],
  webServer: process.env.STORYBOOK ? undefined : { command: "npx storybook dev -p 6106 --ci", cwd: path.resolve(import.meta.dirname, "../.."), url: `${url}/index.json`, timeout: 120_000, reuseExistingServer: true },
});
