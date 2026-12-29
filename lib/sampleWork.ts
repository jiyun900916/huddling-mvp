// 🗂 예시 일정의 업무 (D385 · 사용자: "예시에서는 예시기준으로 보여줘야지"). 이름으로 찾아서, 예전에 열어 둔 예시도 탭에 나와요
import type { StepKind } from "./types";

const BY: Record<StepKind, string> = {
  plan: "매장 조사|상품 분류|방향 조사|참고안 검토|배치 정하기|장소 답사|자리 배치",
  design: "로고|라벨 · 파우치|메뉴판|홍보물|홈|상품 목록|상세|버튼 수정|포스터 6안|결합안 검토|03안 보완|홍보물 · 리플렛|릴스 편집|표지|내지|가게 꾸미기|포장|초대장",
  shoot: "제품 촬영|취재 사진|빵 사진|꽃 · 사진",
  dev: "모바일 검수",
  any: "인쇄 교정|최종 검수|출력 전 확인|게시|교정|납품|오픈 공지|오픈|실측|가구 주문|설치|조명 · 액자|참석 확인|예식",
};
const OF = new Map(Object.entries(BY).flatMap(([k, names]) => names.split("|").map((n): [string, StepKind] => [n, k as StepKind])));
export const sampleWork = (name: string): StepKind | undefined => OF.get(name);

/** 예시에 없는 업무 탭에 보여 줄 보기 */
export const WORK_LIKE: Record<StepKind, string> = {
  any: "인쇄 맡기기 · 납품 · 오픈 공지",
  design: "로고 · 포스터 · 상세 페이지",
  plan: "매장 조사 · 방향 정하기",
  shoot: "제품 촬영 · 매장 사진",
  dev: "모바일 검수 · 화면 만들기",
};
