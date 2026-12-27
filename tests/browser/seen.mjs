// 🎞️ 처음 안내 · 🧰 도구 안내를 이미 본 걸로 (lib.mjs와 e2e가 같이 써요)
export const SEEN_GUIDES = () => { try { if (!localStorage.getItem("repick:film-intro")) localStorage.setItem("repick:film-intro", "done"); if (!localStorage.getItem("repick:tool-guide")) localStorage.setItem("repick:tool-guide", "seen"); } catch {} };
