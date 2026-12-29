// 📦 리픽 파일(.repick) 내려받기 · 열기 (S10 · D31-5 · D142)
// 내려받기는 맨 위 [백업 내려받기]와 보드 첫 꾸밈 권유가 같이 써요

import { BackupBroken, BackupStopped, backupSummary, exportBackup, markBackedUp } from "@/lib/store";
import { startBackup } from "./BackupProgress";
import { askBackup } from "./UsageGuide";
import { askUser } from "./DoneAsk";

const listText = (names: string[]) => names.slice(0, 5).join(", ") + (names.length > 5 ? ` 외 ${names.length - 5}개` : "");

/** ids를 주면 그 프로젝트만, 안 주면 전체. 예시 자료가 들어 있으면 먼저 한 번 알려요 (D174) — 취소하면 null (만드는 중에 [취소]를 눌러도).
 * check: false = 불러오기 직전 안전 백업처럼 사용자를 지키는 내려받기 (묻지 않아요) */
export async function downloadBackup(ids?: string[], check = true): Promise<{ picks: number; drawers: number; fileName: string } | null> {
  // 무엇이 몇 개 들어가는지 먼저 보여 줘요 (D206). 예시 자료 안내도 같은 창에 (D174)
  if (check) {
    const b = await backupSummary(ids).catch(() => null);
    if (b && !(await askBackup(b, !!ids))) return null;
  }
  // ⏳ 얼마나 담았는지 보여 줘요 (D379). 안전 백업은 [되살리기] 창이 이미 말하고, 취소하면 안 되어서 띄우지 않아요
  const bar = check ? startBackup() : null;
  const made = await exportBackup(ids, bar?.at).catch((e) => {
    bar?.end();
    if (e instanceof BackupStopped) return null;
    if (!(e instanceof BackupBroken) || !check) throw e;
    // 🛡️ 다시 만들어도 원본과 다르면 완성된 척하지 않아요 (D380)
    void askUser({ title: "백업 파일을 만들지 못했어요", more: `여러 번 다시 만들었지만 깨진 부분이 있어서 내려받지 않았어요.${e.names.length ? ` 문제가 된 자료: ${listText(e.names)}.` : ""} 저장된 자료는 그대로예요. 화면을 새로고침한 뒤 다시 해 주세요.`, yes: "확인" });
    return null;
  });
  if (!made) return null;
  const { blob, picks, drawers, failed, redone } = made;
  // ⚠️ 끝내 못 읽은 원본 (D215 · D380): 빠진 채로 몰래 내려받지 않고 먼저 물어요
  if (failed.length) {
    if (!check) throw new BackupBroken(failed.map((f) => f.name)); // 지우기 전 안전 백업은 하나도 빠지면 안 돼요
    bar?.end();
    const go = await askUser({
      title: `자료 ${failed.length}개의 원본을 읽지 못했어요`,
      more: `${listText(failed.map((f) => f.name))}. 여러 번 다시 읽어 봤어요. 빼고 받으면 이 자료는 이름 · 메모만 들어가고, 백업한 날짜로 적지 않아요.`,
      no: "그만두기",
      yes: "빼고 받기",
    });
    if (!go) return null;
  }
  const fileName = failed.length ? made.fileName.replace(/\.repick$/, ` (${failed.length}개 빠짐).repick`) : made.fileName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 600_000); // 큰 파일이나 저장할 곳을 고르는 동안 끊기지 않게 10분
  bar?.finish(fileName, blob.size, failed.length ? `${failed.length}개를 빼고 만들었어요` : redone ? "다시 만들어서 깨진 곳이 없어요" : "깨진 곳 없이 만들었어요");
  if (!failed.length) void markBackedUp(ids); // 전체와 프로젝트를 따로 적어요 (D378)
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
