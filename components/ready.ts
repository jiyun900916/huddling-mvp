// 📦 먼저 읽어 둔 것 (D280): 프로젝트 화면이 보드 · 일정까지 한 번에 읽어서 넘겨줘요.
// 그래서 보드 · 일정으로 바로 열어도 회색 화면이 한 번만 뜨고, 같은 걸 두 번 읽지 않아요.
// 받는 쪽은 처음 그릴 때 peekReady로 보고, 다 그린 뒤 dropReady로 치워요 (다음에 열 때는 새로 읽게)

const box = new Map<string, unknown>();

export const putReady = (key: string, value: unknown) => void box.set(key, value);
export const peekReady = <T,>(key: string) => box.get(key) as T | undefined;
export const dropReady = (key: string) => void box.delete(key);
