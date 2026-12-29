// ⬇️ 모든 내려받기가 지나가는 한 곳 (D381). 화면에서 <a download>를 직접 만들지 않아요
// - 내려받기 전에 끝까지 읽어 봐요. 못 읽으면 오류를 내서, 깨진 파일을 주는 대신 화면이 알려요
// - 받는 주소는 10분 남겨 둬요. 큰 파일이나 저장할 곳을 고르는 동안 지우면 받다가 끊길 수 있어요
// - ZIP은 묶은 뒤 안의 파일을 하나씩 검사값(CRC-32)과 맞춰 보고, 다르면 다시 묶어요
import type JSZip from "jszip";
import { bytesOf, sumOf } from "./backup";

const KEEP_MS = 600_000;
const PART = 16 * 1048576; // 큰 파일도 메모리를 한꺼번에 쓰지 않게 나눠 읽어요

/** 끝까지 읽히는지. 덜 읽히거나 못 읽으면 오류 */
export async function readable(blob: Blob): Promise<void> {
  if (!blob.size) return; // 빈 파일은 빈 채로가 맞아요
  for (let at = 0; at < blob.size; at += PART) await bytesOf(blob.slice(at, at + PART));
}

export async function saveFile(blob: Blob, name: string): Promise<void> {
  await readable(blob);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), KEEP_MS);
}

/** 묶은 ZIP을 처음부터 다시 읽어 파일마다 크기 · 검사값을 맞춰요 (압축 없이 묶은 것만) */
export async function zipOk(blob: Blob, count: number): Promise<boolean> {
  try {
    let at = 0;
    for (let i = 0; i < count; i++) {
      const head = new DataView((await bytesOf(blob.slice(at, at + 30))).buffer);
      if (head.getUint32(0, true) !== 0x04034b50 || head.getUint16(8, true) !== 0) return false;
      const size = head.getUint32(18, true);
      at += 30 + head.getUint16(26, true) + head.getUint16(28, true);
      if (at + size > blob.size || sumOf(await bytesOf(blob.slice(at, at + size))) !== head.getUint32(14, true)) return false;
      at += size;
    }
    const end = new DataView((await bytesOf(blob.slice(-22))).buffer); // 맨 끝의 목록 자리
    return end.getUint32(0, true) === 0x06054b50 && end.getUint16(10, true) === count % 65536 && end.getUint32(16, true) === at;
  } catch {
    return false;
  }
}

/** 묶고 → 확인하고 → 다르면 다시 (세 번까지). 끝내 안 되면 오류 */
export async function packZip(zip: JSZip): Promise<Blob> {
  for (let t = 0; t < 3; t++) {
    const blob = await zip.generateAsync({ type: "blob" }); // 사진 · 문서는 이미 압축돼 있어서 묶기만 해요
    if (await zipOk(blob, Object.keys(zip.files).length)) return blob;
  }
  throw new Error("ZIP이 원본과 달라요");
}
