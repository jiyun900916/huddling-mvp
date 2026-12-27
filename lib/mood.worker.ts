// 🎨 분위기 바꾸기 일꾼: 색 계산을 화면과 따로 해서 보드가 멈추지 않아요
import { paintBlob, type MoodAsk } from "./moodPaint";

const me = self as unknown as { onmessage: (e: MessageEvent<MoodAsk>) => void; postMessage: (m: unknown) => void };
me.onmessage = async ({ data: { n, blob, mood, max } }) => {
  try {
    me.postMessage({ n, made: await paintBlob(blob, mood, max) });
  } catch {
    me.postMessage({ n, failed: true });
  }
};
