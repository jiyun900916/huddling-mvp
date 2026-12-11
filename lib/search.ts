// 🔍 디그 검색 장부 (slices S4 · decisions D9 · D25) — 브라우저 안에서만 찾아요.
// 대상: 제목 · 설명 · 사이트 이름 · 📝 메모 · 드로어 이름
// 초성(ㄱㅁㅈ)과 조사 떼기(파랑을 → 파랑)는 S9에서 더해요.

import MiniSearch from "minisearch";
import type { Drawer, Pick } from "./types";

type Doc = { id: string; title: string; description: string; siteName: string; memo: string; drawers: string };

export interface DigIndex {
  search: (query: string) => string[]; // 맞는 픽 id, 잘 맞는 순서
}

export function buildDigIndex(picks: Pick[], drawers: Drawer[]): DigIndex {
  const nameOf = new Map(drawers.map((d) => [d.id, d.name]));
  const mini = new MiniSearch<Doc>({
    fields: ["title", "description", "siteName", "memo", "drawers"],
    searchOptions: {
      boost: { title: 2, memo: 2, drawers: 1.5 },
      prefix: true, // "파" → "파란", "버튼" → "버튼이" 처럼 앞부분만 쳐도 찾아요
      fuzzy: (term) => (term.length >= 5 ? 0.2 : false), // 긴 영어 단어의 오타만 조금 봐줘요 [가정]
      combineWith: "AND", // 여러 말을 치면 모두 들어 있는 픽만
    },
  });
  mini.addAll(
    picks.map((p) => ({
      id: p.id,
      title: p.kind === "image" ? "캡처" : (p.title ?? ""),
      description: p.description ?? "",
      siteName: p.siteName,
      memo: p.memo,
      drawers: p.drawerIds.map((id) => nameOf.get(id) ?? "").join(" "),
    })),
  );
  return {
    search: (query) => {
      const q = query.trim();
      if (!q) return [];
      return mini.search(q).map((r) => String(r.id));
    },
  };
}
