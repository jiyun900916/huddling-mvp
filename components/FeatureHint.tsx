"use client";
// ❔ 기능 안내 (2026-12-27 사용자): "이렇게 하면 이렇게 돼요"를 알려 주는 짧은 글을 모두 여기 모아요
// - 바꾸기: HINTS의 글만 고치면 모든 화면이 바뀌어요
// - 아이콘 바꾸기: HINT_ICON 한 곳
// - 다 필요 없어지면: SHOW_HINTS를 false로. 모든 화면에서 한꺼번에 사라져요
// 오류 · 저장 알림 · 지금 하는 일 설명은 기능 안내가 아니라서 여기 넣지 않아요
import Icon, { type IconName } from "./Icon";

export const SHOW_HINTS = true;
const HINT_ICON: IconName = "help";

export const HINTS = {
  /** 검색 결과: 누르는 곳에 따라 달라요 */
  cards: "이미지 누르면 크게 · 프로젝트 누르면 이동 · 길게 누르면 선택",
  /** 폰 보드 편집: 누르기와 길게 누르기가 달라요 */
  hold: "누르면 크게 · 길게 누르면 선택",
  /** 자료를 고르는 중 */
  picking: "누르면 선택 · ✕로 끝내기",
  /** 폰 보드 보기 */
  boardView: "누르면 크게 · 끌면 이동",
  /** 마우스 보드 편집 */
  boardMouse: "빈 곳을 누르면 글쓰기 · 끌면 여러 개 선택",
  /** 마우스 보드 보기 */
  boardMouseView: "빈 곳을 끌면 여러 개 선택 · 스페이스+끌기: 화면 이동",
  /** 마우스로 보드 자료를 처음 골랐을 때 한 번 */
  twice: "두 번 누르면 크게 봐요",
} as const;
export type HintName = keyof typeof HINTS;

/** 글 속에 놓는 안내 */
export default function FeatureHint({ name }: { name: HintName }) {
  if (!SHOW_HINTS) return null;
  return (
    <span data-feature-hint={name}>
      <Icon name={HINT_ICON} thin /> {HINTS[name]}
    </span>
  );
}

/** 잠깐 떴다 사라지는 알림으로 띄울 때 (IconText가 그려요). 꺼 두면 null */
export const hintNote = (name: HintName): string | null => (SHOW_HINTS ? `[:${HINT_ICON}:] ${HINTS[name]}` : null);
