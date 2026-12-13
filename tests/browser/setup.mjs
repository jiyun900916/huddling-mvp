// 검사용 브라우저 받기 (새 컴퓨터에서 한 번만): cd tests/browser → npm install → npm run setup
// 크롬 · 엣지는 컴퓨터에 깔린 것을 써요. 사파리 엔진 · 파이어폭스만 내 사용자 폴더의 repick-check에 받아요.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { BROWSERS } from "./where.mjs";
const here = import.meta.dirname;
const r = spawnSync(process.execPath, [path.join(here, "node_modules/playwright/cli.js"), "install", "webkit", "firefox"], {
  stdio: "inherit",
  env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: BROWSERS },
});
process.exit(r.status ?? 1);
