// ＋ 추가: 컴퓨터 · 폰에 있는 파일을 프로젝트에 담기 (D53 · D60). 프로젝트 화면과 홈 줄 보기가 같이 써요
import { askIfDone, askUser, tellUser } from "./DoneAsk";
import { isImageFile, prepareImage } from "@/lib/image";
import { docTextOf } from "@/lib/office";
import { pdfFirstLook } from "@/lib/pdf";
import { FilesBlockedError, StorageFullError, savePick } from "@/lib/store";
import { FILE_MAX, type Pick, type PickStage } from "@/lib/types";

/** 못 담은 까닭 (한 줄) */
const reasonOf = (e: unknown, image: boolean) =>
  e instanceof FilesBlockedError ? e.message : e instanceof StorageFullError ? "브라우저 저장 공간이 가득 참" : image ? "사진으로 못 읽음" : "저장하지 못함";

/**
 * 여러 개를 담다가 몇 개가 안 되면 (D203): 나머지는 끝까지 담고, 몇 개 중 몇 개를 담았는지 · 못 담은 파일과 까닭을 알려 줘요.
 * [다시 시도]를 누르면 못 담은 것만 다시. 저장 공간이 가득 차면 거기서 멈춰요 (뒤의 것도 어차피 안 되니까요).
 */
async function report(total: number, failed: { f: File; why: string }[], retry: (files: File[]) => Promise<unknown>) {
  if (!failed.length) return;
  const okN = total - failed.length;
  const full = failed.some((x) => x.why.includes("가득"));
  const again = await askUser({
    title: okN ? `${total}개 중 ${okN}개만 담았어요` : `${total}개 모두 담지 못했어요`,
    more: `못 담은 파일: ${failed.slice(0, 5).map((x) => `${x.f.name} (${x.why})`).join(", ")}${failed.length > 5 ? ` 외 ${failed.length - 5}개` : ""}${okN ? " · 담은 것은 그대로 있어요" : ""}${full ? " · 백업 후 안 쓰는 자료를 지우고 다시 시도해 주세요" : ""}`,
    no: "닫기",
    yes: `못 담은 ${failed.length}개 다시 시도`,
  });
  if (again) await retry(failed.map((x) => x.f));
}

/** 문서는 어떤 파일이든 그대로, 나머지는 사진만. 처음 담은 사진을 돌려줘요 (못 담았으면 null) */
export async function addFiles(files: File[], to: { drawerId: string; stage: PickStage | "doc"; taskId?: string | null; memo?: string; onPick?: (p: Pick) => void; strict?: boolean /* 실패하면 알리지 않고 오류를 던져요 (예시 만들기) */ }): Promise<Pick | null> {
  const { drawerId, stage, taskId = null, memo, onPick, strict } = to;
  const fits = files.some((f) => (stage === "doc" ? f.size <= FILE_MAX : isImageFile(f)));
  if (fits && (await askIfDone(drawerId)) === "no") return null; // 🔒 완료한 프로젝트 (D132)
  if (stage === "doc") {
    const big = files.filter((f) => f.size > FILE_MAX);
    const todo = files.filter((f) => f.size <= FILE_MAX);
    const failed: { f: File; why: string }[] = [];
    for (const [i, f] of todo.entries()) {
      try {
        // PDF는 첫 쪽을 그림으로 같이 저장 → 폰에서도 미리보기 (D61)
        const look = f.type === "application/pdf" || /\.pdf$/i.test(f.name) ? await pdfFirstLook(f) : null;
        const p = await savePick({ kind: "file", file: f, fileName: f.name, memo, drawerId, thumb: look?.thumb ?? null, pageCount: look?.pageCount, docText: await docTextOf(f, f.name) });
        onPick?.(p);
      } catch (e) {
        if (strict) throw e;
        failed.push({ f, why: reasonOf(e, false) });
        if (e instanceof StorageFullError || e instanceof FilesBlockedError) {
          failed.push(...todo.slice(i + 1).map((g) => ({ f: g, why: reasonOf(e, false) })));
          break;
        }
      }
    }
    await report(todo.length, failed, (again) => addFiles(again, to));
    if (big.length) await tellUser(`50MB보다 큰 파일은 추가할 수 없어요: ${big.map((f) => f.name).join(", ")}`);
    return null;
  }
  let first: Pick | null = null;
  const pics = files.filter(isImageFile);
  const failed: { f: File; why: string }[] = [];
  for (const [i, f] of pics.entries()) {
    try {
      const p = await savePick({ kind: "image", ...(await prepareImage(f)), drawerId, stage, taskId });
      first ??= p;
      onPick?.(p);
    } catch (e) {
      if (strict) throw e;
      failed.push({ f, why: reasonOf(e, true) });
      if (e instanceof StorageFullError || e instanceof FilesBlockedError) {
        failed.push(...pics.slice(i + 1).map((g) => ({ f: g, why: reasonOf(e, true) })));
        break;
      }
    }
  }
  if (failed.length) {
    await report(pics.length, failed, (again) => addFiles(again, to));
    return first;
  }
  if (!first && !pics.length) await tellUser("사진 파일만 추가할 수 있어요");
  return first;
}
