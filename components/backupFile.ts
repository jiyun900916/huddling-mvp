// 📦 리픽 파일(.repick) 내려받기 · 열기 (S10 · D31-5 · D142)
// 내려받기는 맨 위 [백업 내려받기]와 보드 첫 꾸밈 권유가 같이 써요

import { countSamplePicks, exportBackup } from "@/lib/store";
import { askSampleDownload } from "./UsageGuide";

/** ids를 주면 그 프로젝트만, 안 주면 전체. 예시 자료가 들어 있으면 먼저 한 번 알려요 (D174) — 취소하면 null.
 * check: false = 불러오기 직전 안전 백업처럼 사용자를 지키는 내려받기 (묻지 않아요) */
export async function downloadBackup(ids?: string[], check = true): Promise<{ picks: number; drawers: number; fileName: string } | null> {
  if (check) {
    const n = await countSamplePicks(ids).catch(() => 0);
    if (n && !(await askSampleDownload(n))) return null;
  }
  const { blob, fileName, picks, drawers } = await exportBackup(ids);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return { picks, drawers, fileName };
}

// 홈에 끌어다 놓은 리픽 파일은 자료로 담지 않고 [불러오기] 창으로 열어요
const OPEN = "repick-open-file";
export const isRepickFile = (f: File) => /\.repick$/i.test(f.name) || /^repick-backup-.*\.json$/i.test(f.name);
export const openRepickFile = (f: File) => window.dispatchEvent(new CustomEvent<File>(OPEN, { detail: f }));
export function onRepickFile(open: (f: File) => void): () => void {
  const listen = (e: Event) => open((e as CustomEvent<File>).detail);
  window.addEventListener(OPEN, listen);
  return () => window.removeEventListener(OPEN, listen);
}
