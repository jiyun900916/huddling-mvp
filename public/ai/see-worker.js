// 👁 사진 읽기 일꾼 (D202): 브라우저 안 AI(CLIP)로 사진과 낱말을 견줘요. 사진은 밖으로 안 나가요.
// AI 파일은 처음 한 번만 받아요 (브라우저가 기억). 낱말 글 지문은 /ai/vocab.json 에 미리 만들어 둬요.
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1";

let ready = null;
async function load() {
  const v = await (await fetch("/ai/vocab.json")).json();
  const bin = atob(v.vecs);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const vecs = new Float32Array(u8.buffer);
  const proc = await AutoProcessor.from_pretrained(v.model);
  const vis = await CLIPVisionModelWithProjection.from_pretrained(v.model, { dtype: v.dtype });
  return { n: v.count, dim: v.dim, vecs, proc, vis };
}

self.onmessage = async (e) => {
  const { id, blob } = e.data;
  try {
    ready ??= load();
    const { n, dim, vecs, proc, vis } = await ready;
    const { image_embeds } = await vis(await proc(await RawImage.fromBlob(blob)));
    const a = image_embeds.data;
    let len = 0;
    for (let j = 0; j < dim; j++) len += a[j] * a[j];
    len = Math.sqrt(len);
    const scores = [];
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = 0; j < dim; j++) s += vecs[i * dim + j] * a[j];
      scores.push(s / len);
    }
    self.postMessage({ id, scores });
  } catch (err) {
    ready = null;
    self.postMessage({ id, error: String(err && err.message ? err.message : err) });
  }
};
