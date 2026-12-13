// 검사용 브라우저(약 540MB) · 화면 사진 · 임시 기록을 두는 곳: 내 사용자 폴더의 repick-check
// 프로젝트 안에 두면 켜져 있는 앱(next dev)이 그 파일까지 읽다가 멈춰요 (D115)
import os from "node:os";
import path from "node:path";
export const HOME = path.join(os.homedir(), "repick-check");
export const BROWSERS = path.join(HOME, "browsers");
export const RESULT = path.join(HOME, "result");
