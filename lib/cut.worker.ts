// ✂️ 배경 지우기 일꾼: 무거운 계산을 화면과 따로 해서 보드가 멈추지 않아요
import { runCut, type CutAsk } from "./cut";

const me = self as unknown as { onmessage: (e: MessageEvent<{ n: number; ask: CutAsk }>) => void; postMessage: (m: unknown, move?: Transferable[]) => void };
me.onmessage = ({ data: { n, ask } }) => {
  try {
    const got = runCut(ask);
    me.postMessage({ n, got }, got.d ? [got.d.buffer] : []);
  } catch {
    me.postMessage({ n, failed: true });
  }
};
