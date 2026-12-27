// 📣 새 기능 소식 (2026-12-27 사용자: "쓰던 사람이 업데이트를 알고 써 보게")
// 알릴 만한 새 기능을 배포할 때만 맨 위에 한 줄 더해요. 한 번에 하나만 떠요. 못 본 것이 둘이면 다음에 들어올 때 이어서 떠요. 작은 고침은 넣지 않아요.
export type News = {
  /** 바꾸면 모두에게 다시 떠요 → 한 번 배포한 뒤에는 고치지 않아요 */
  id: string;
  title: string;
  text: string;
  /** 전 · 후 그림 */
  pics?: [string, string];
  /** 써 보기로 시작할 따라 하기 (tours.ts) */
  tour: string;
  /** 폭 640px 이상에서만 되는 기능: 폰 세로에는 알리지 않아요 */
  wide?: boolean;
};
export const NEWS: News[] = [
  {
    id: "2026-12-panels",
    title: "칸을 창으로 떼기",
    text: "도구를 떼어 나란히 놓고 써요.",
    pics: ["/news/panels-1.webp", "/news/panels-2.webp"],
    tour: "board-panels",
    wide: true,
  },
  {
    id: "2026-12-boards",
    title: "보드 여러 개",
    text: "한 프로젝트에 보드를 5개까지 나눠 만들어요.",
    pics: ["/news/boards-1.webp", "/news/boards-2.webp"],
    tour: "board-more",
  },
  {
    id: "2026-12-mood",
    title: "분위기 바꾸기",
    text: "사진 속 색 하나를 골라 다른 색으로 바꿔 봐요.",
    pics: ["/samples/moru/06.webp", "/samples/moru/mood/06-chestnut.webp"],
    tour: "board-mood",
  },
];
