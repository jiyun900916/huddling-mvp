// 📦 백업 파일 내려받기 (S10 · D31-5) — 맨 위 [📦 백업 내려받기]와 보드 첫 꾸밈 권유가 같이 써요

import { exportBackup } from "@/lib/store";

export async function downloadBackup(): Promise<{ picks: number; drawers: number }> {
  const { blob, fileName, picks, drawers } = await exportBackup();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return { picks, drawers };
}
