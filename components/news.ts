// 📣 새 기능 소식 (2026-12-27 사용자: "쓰던 사람이 업데이트를 알고 써 보게")
// 알릴 만한 새 기능을 배포할 때만 맨 위에 한 줄 더해요. 한 번에 하나만 떠요. 못 본 것이 둘이면 다음에 들어올 때 이어서 떠요. 작은 고침은 넣지 않아요.
export type News = {
  /** 바꾸면 모두에게 다시 떠요 → 한 번 배포한 뒤에는 고치지 않아요 */
  id: string;
  title: string;
  text: string;
  /** 누를 곳에 노란 테두리를 두른 진짜 화면 420×220 (D356 · tests/browser/newsshots.mjs) */
  pic: string;
  /** 그림을 못 보는 사람에게: 누를 곳이 어디인지 */
  alt: string;
  /** [따라 해보기]로 시작할 따라 하기 (tours.ts) */
  tour: string;
  /** 폭 640px 이상에서만 되는 기능: 폰 세로에는 알리지 않아요 */
  wide?: boolean;
};
export const NEWS: News[] = [
  {
    id: "2026-12-panels",
    title: "칸을 창으로 떼기",
    text: "칸 위쪽 창 단추를 누르면 떨어져서 옮길 수 있어요.",
    pic: "/news/panels.webp",
    alt: "보드 오른쪽 레이어 칸, 제목 옆 창으로 떼기 단추",
    tour: "board-panels",
    wide: true,
  },
  {
    id: "2026-12-boards",
    title: "보드 여러 개",
    text: "＋를 누르면 새 보드가 생겨요. 5개까지 만들어요.",
    pic: "/news/boards.webp",
    alt: "보드 위쪽 탭 줄, 맨 끝 새 보드 단추",
    tour: "board-more",
  },
  {
    id: "2026-12-mood",
    title: "분위기 바꾸기",
    text: "사진 속 색 하나를 골라 다른 색으로 바꿔 봐요.",
    pic: "/samples/moru/mood/06-chestnut.webp", // 지난 소식: 새것 둘까지만 떠서 이제 안 보여요
    alt: "갈색으로 바꾼 커피 봉투",
    tour: "board-mood",
  },
];
