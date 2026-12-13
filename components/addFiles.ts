// ＋ 추가: 컴퓨터 · 폰에 있는 파일을 프로젝트에 담기 (D53 · D60). 프로젝트 화면과 홈 줄 보기가 같이 써요
import { askIfDone, tellUser } from "./DoneAsk";
import { isImageFile, prepareImage } from "@/lib/image";
import { docTextOf } from "@/lib/office";
import { pdfFirstLook } from "@/lib/pdf";
import { FilesBlockedError, StorageFullError, savePick } from "@/lib/store";
import { FILE_MAX, type Pick, type PickStage } from "@/lib/types";

const why = (e: unknown, full: string, other: string) => tellUser(e instanceof FilesBlockedError ? e.message : e instanceof StorageFullError ? `브라우저 저장 공간이 가득 찼어요. 백업 후 안 쓰는 ${full} 지워 주세요.` : other);

/** 문서는 어떤 파일이든 그대로, 나머지는 사진만. 처음 담은 사진을 돌려줘요 (못 담았으면 null) */
export async function addFiles(files: File[], to: { drawerId: string; stage: PickStage | "doc"; taskId?: string | null; memo?: string; onPick?: (p: Pick) => void }): Promise<Pick | null> {
  const { drawerId, stage, taskId = null, memo, onPick } = to;
  const fits = files.some((f) => (stage === "doc" ? f.size <= FILE_MAX : isImageFile(f)));
  if (fits && (await askIfDone(drawerId)) === "no") return null; // 🔒 완료한 프로젝트 (D132)
  if (stage === "doc") {
    const big = files.filter((f) => f.size > FILE_MAX);
    try {
      for (const f of files) {
        if (f.size > FILE_MAX) continue;
        // PDF는 첫 쪽을 그림으로 같이 저장 → 폰에서도 미리보기 (D61)
        const look = f.type === "application/pdf" || /\.pdf$/i.test(f.name) ? await pdfFirstLook(f) : null;
        const p = await savePick({ kind: "file", file: f, fileName: f.name, memo, drawerId, thumb: look?.thumb ?? null, pageCount: look?.pageCount, docText: await docTextOf(f, f.name) });
        onPick?.(p);
      }
    } catch (e) {
      await why(e, "파일을", "파일을 저장하지 못했어요");
    }
    if (big.length) await tellUser(`50MB보다 큰 파일은 추가할 수 없어요: ${big.map((f) => f.name).join(", ")}`);
    return null;
  }
  let first: Pick | null = null;
  try {
    for (const f of files) {
      if (!isImageFile(f)) continue;
      const p = await savePick({ kind: "image", ...(await prepareImage(f)), drawerId, stage, taskId });
      first ??= p;
    }
  } catch (e) {
    await why(e, "자료를", "이 파일은 사진으로 못 읽었어요"); // 안내는 한 번만
    return null;
  }
  if (!first) await tellUser("사진 파일만 추가할 수 있어요");
  return first;
}
