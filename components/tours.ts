// 🧭 따라 하기 연습 목록 (D168)
// [사용 방법]에서 보고 싶은 연습만 골라 해요. 모루 커피 예시 프로젝트에서 하니 내 자료는 그대로예요.
// t = 밝게 비출 버튼 (보이는 글자나 이름표에서 찾아요). type = 이 글자를 쓰면 다음으로 넘어가요.
// 새 기능을 배포하면 여기에 한 줄 더해요.

export type TourStep = {
  t: RegExp;
  title: string;
  sub?: string;
  /** 말풍선 말 (없으면 하는 일에 맞춰 "여기를 눌러보세요" 등) */
  word?: string;
  type?: RegExp;
  /** 찾은 것 모두를 한꺼번에 밝게 (아무거나 눌러도 돼요) */
  all?: boolean;
  /** 이 모양(CSS)인 것만 (같은 글자의 다른 버튼과 헷갈리지 않게) */
  sel?: string;
  /** 누르는 대신, 이것이 새로 하나 더 생기면 넘어가요 */
  grow?: RegExp;
  /** 칸에 쓴 글을 Enter로 보내서 칸이 비면 넘어가요 */
  sent?: boolean;
  /** 살짝 누르기는 막고 꾹 누르기만 (메뉴가 뜨면 grow로 넘어가요) */
  hold?: boolean;
  /** 누를 곳이 메뉴 안에 숨어 있으면 이것(메뉴 버튼)을 먼저 비춰요. 눌러도 단계는 그대로 (D239) */
  via?: RegExp;
  /** 이것이 이미 보이면 (벌써 된 단계) 누르지 않고 넘어가요 */
  skip?: { t: RegExp; sel?: string };
  /** 안내에 [예시 링크 넣기] 버튼을 두고, 누르면 비춘 칸에 이 글을 써 줘요 (1-5) */
  fill?: string;
  /** 폰(손가락)에서 바꿀 것 */
  touch?: Partial<Omit<TourStep, "touch">>;
};

export type Tour = {
  id: string;
  cat: TourCat;
  name: string;
  /** 이 연습으로 할 수 있게 되는 일 (첫 단계에 한 줄로 보여요) */
  why: string;
  /** 처음부터 보이는 기본 연습 */
  basic?: boolean;
  /** 어디서 시작하나요: 홈 · 모루 커피 예시 모아 보기 · 모루 커피 예시 보드 */
  start: "home" | "drawer" | "board";
  /** 모루 커피 말고 더 필요한 예시 */
  needs?: "objet";
  /** 홈의 프로젝트 목록에서 하는 연습 (처음 온 사람에게도 목록을 보여 줘요) */
  list?: boolean;
  /** 폭 640px 이상에서만 할 수 있어요 (오른쪽 칸이 있는 화면) */
  wide?: boolean;
  steps: TourStep[];
  done: { title: string; sub: string };
};

export type TourCat =
  "find" | "add" | "sort" | "stage" | "board" | "plan" | "keep";
/** 사용 방법 '기능별 살펴보기' 다섯 묶음 (참고 M4). 연습 자체의 cat 과는 따로, 화면에 보이는 묶음이에요 */
export const TOUR_GROUPS: { id: string; label: string; ids: string[] }[] = [
  { id: "add", label: "자료 담기", ids: ["add-link", "add-bring"] },
  { id: "find", label: "자료 찾기", ids: ["find-word", "find-chosung"] },
  {
    id: "sort",
    label: "자료 정리",
    ids: ["sort-memo", "sort-copy", "sort-out", "stage-kind"],
  },
  {
    id: "project",
    label: "프로젝트 관리",
    ids: ["sort-pin", "sort-card", "sort-cover-pos", "plan-todo", "plan-pick", "plan-state"],
  },
  {
    id: "board",
    label: "보드 활용",
    ids: ["board-tidy", "board-more", "board-mood", "board-cutout", "board-panels", "board-image", "board-overview"],
  },
];
/** 연습을 시작하기 전 목록 자리 (참고 M4 · 개발 시 반영할 동작): 끝내거나 건너뛰면 그 자리로 돌아와요 */
export type TourSpot = {
  id: string;
  group: string | null;
  first: boolean;
  scroll: number;
};
let spot: TourSpot | null = null;
export function keepTourSpot(v: TourSpot) {
  spot = v;
}
export function peekTourSpot(): TourSpot | null {
  return spot;
}
export function clearTourSpot() {
  spot = null;
}
/** 다른 탭에 갔다 오거나 창을 닫았다 열어도 목록 펼침 · 스크롤 그대로 (같은 방문 동안) */
let view: Omit<TourSpot, "id"> | null = null;
export function keepTourView(v: Omit<TourSpot, "id">) {
  view = v;
}
export function peekTourView() {
  return view;
}

/** 처음이라면 여기부터 (참고 M1) */
export const TOUR_FIRST = ["add-link", "find-word", "sort-memo"];

export const TOUR_CATS: { cat: TourCat; label: string }[] = [
  { cat: "find", label: "찾기" },
  { cat: "add", label: "담기" },
  { cat: "sort", label: "정리" },
  { cat: "stage", label: "시안과 최종본" },
  { cat: "board", label: "보드" },
  { cat: "plan", label: "일정" },
  { cat: "keep", label: "지키기" },
];

const EDIT = /^(편집하기|옮기기 · 꾸미기)$/;
const ADD = /^(＋ 추가하기|＋ 자료 추가|담기)$/; // 폰은 아래 [담기], PC는 [자료 추가]
const OBJET = /^예시 · 오브제 리빙 스토어\s*\d*\s*✓?$/;
/** 크게 보기 창 닫기 (D199부터 ✕ 그림만, 이름표 '닫기') */
const CLOSE = /^닫기( ✕)?$/;
const BACKUP = /^(프로젝트\s*)?백업$/;
const RADIO = "[role=menuitemradio]";
const MORU_MENU = /^예시 · 모루 커피 리뉴얼 묶음 메뉴$/;
const MORU_CARD = /^예시 · 모루 커피 리뉴얼 프로젝트 열기$/;

export const TOURS: Tour[] = [
  {
    id: "find-word",
    cat: "find",
    name: "키워드로 자료 찾기",
    why: "메모나 문서 속 낱말 하나로 자료를 찾아요.",
    basic: true,
    start: "home",
    steps: [
      {
        t: /^전체에서 찾기$/,
        title: "검색창을 눌러 보세요",
        sub: "모은 자료를 기억나는 말로 찾아요.",
      },
      {
        t: /^전체에서 찾기$/,
        type: /로고/,
        fill: "로고",
        title: "‘로고’라고 써 보세요",
        sub: "메모와 문서 속 글자까지 찾아요.",
      },
      {
        t: /^캡처 크게 보기/,
        title: "찾은 캡처를 눌러 보세요",
        sub: "크게 보면서 메모도 볼 수 있어요.",
      },
      { t: CLOSE, title: "닫기를 눌러요", sub: "찾은 목록으로 돌아가요." },
    ],
    done: {
      title: "기억나는 말로 찾았어요!",
      sub: "메모를 짧게 남겨 두면 더 잘 찾아져요.",
    },
  },
  {
    id: "find-chosung",
    cat: "find",
    name: "초성으로 자료 찾기",
    why: "정확한 말이 생각나지 않을 때, 첫 자음만으로 찾아요.",
    start: "home",
    steps: [
      {
        t: /^전체에서 찾기$/,
        title: "검색창을 눌러 보세요",
        sub: "이번엔 첫 자음만 써 볼게요.",
      },
      {
        t: /^전체에서 찾기$/,
        type: /ㄹㄱ/,
        fill: "ㄹㄱ",
        title: "‘ㄹㄱ’이라고 써 보세요",
        sub: "‘로고’의 첫 자음이에요.",
      },
      {
        t: /^캡처 크게 보기/,
        title: "찾은 캡처를 눌러 보세요",
        sub: "정확한 말이 기억나지 않아도 돼요.",
      },
      { t: CLOSE, title: "닫기를 눌러요", sub: "찾은 목록으로 돌아가요." },
    ],
    done: {
      title: "초성으로도 찾았어요!",
      sub: "ㄱㅁㅈ처럼 첫 자음만 써도 돼요.",
    },
  },
  {
    id: "add-link",
    cat: "add",
    name: "링크·캡처 붙여넣기",
    why: "참고한 웹페이지와 캡처를 프로젝트 한곳에 모아요.",
    basic: true,
    start: "drawer",
    steps: [
      {
        t: ADD,
        title: "＋ 자료 추가를 눌러요",
        touch: { title: "빛나는 ＋ 단추를 눌러요" },
        sub: "사진 · 문서 · 링크를 넣는 곳이에요.",
      },
      {
        // PC · 폰 모두 [자료 추가] 창의 링크 카드
        t: /^링크·캡처 붙여넣기$/,
        sel: "[role=dialog] [data-addways] button",
        title: "링크·캡처를 골라요",
        sub: "참고한 웹페이지를 자료로 담아요.",
      },
      {
        t: /^링크 주소$/,
        type: /\S\.\S/,
        fill: "https://www.behance.net",
        title: "복사한 링크를 붙여 넣어요",
        word: "여기에 넣어보세요",
        sub: "없으면 아래 [예시 링크 넣기]를 눌러 봐요.",
      },
      {
        t: /^자료 담기$/,
        title: "담기를 눌러요",
        sub: "메모는 나중에 남겨도 돼요.",
      },
    ],
    done: {
      title: "자료를 담았어요!",
      sub: "캡처는 화면 아무 데서나 Ctrl + V로 붙여 넣어도 돼요.",
    },
  },
  {
    id: "add-bring",
    cat: "add",
    name: "다른 프로젝트에서 자료 가져오기",
    why: "예전 프로젝트의 자료를 다시 써요. 새로 담지 않아도 돼요.",
    start: "drawer",
    needs: "objet",
    steps: [
      { t: ADD, title: "＋ 자료 추가를 눌러요", touch: { title: "빛나는 ＋ 단추를 눌러요" }, sub: "사진 · 문서 · 링크를 넣는 곳이에요." },
      {
        t: /^다른 프로젝트에서 가져오기$/,
        title: "다른 프로젝트에서 가져오기를 골라요",
        sub: "다른 프로젝트에 담아 둔 자료를 불러와요.",
      },
      // 가져올 프로젝트가 하나뿐이면 이미 펼쳐져 있어요 → 건너뛰어요 (D239)
      { t: OBJET, sel: "[role=checkbox]", skip: { t: OBJET, sel: "[aria-checked=true]" }, title: "오브제 예시를 펼쳐요", sub: "그 프로젝트에 담긴 자료가 보여요." },
      {
        t: /^(?!.*모두).+ 선택$/,
        title: "가져올 자료를 하나 골라요",
        sub: "여러 개를 한 번에 골라도 돼요.",
      },
      { t: /^\d+개 담기$/, title: "담기를 눌러요", sub: "이 프로젝트에서도 쓸 수 있게 돼요." },
    ],
    done: {
      title: "다른 프로젝트 자료를 가져왔어요!",
      sub: "원본은 그대로 남아 있어요.",
    },
  },
  {
    id: "sort-memo",
    cat: "sort",
    name: "자료에 메모 남기기",
    why: "왜 담았는지 한 줄 남겨서, 나중에 그 말로 찾아요.",
    basic: true,
    start: "drawer",
    steps: [
      { t: /^캡처 크게 보기/, title: "캡처 하나를 눌러 크게 봐요", sub: "크게 보면서 메모를 남길 수 있어요." },
      {
        t: /^(메모 남기기|메모 수정|수정)$/,
        title: "메모 남기기를 눌러요",
        sub: "메모가 있으면 메모 수정으로 보여요.",
      },
      {
        t: /^한 줄 메모$/,
        type: /\S{2,}/,
        fill: "따뜻한 색",
        title: "기억할 말을 한 줄 써요",
        sub: "‘따뜻한 색’처럼 나중에 찾을 말이 좋아요.",
      },
      { t: /^저장$/, title: "저장을 눌러요", sub: "이제 이 말로 찾을 수 있어요." },
      { t: CLOSE, title: "닫기를 눌러요", sub: "자료 목록으로 돌아가요." },
    ],
    done: {
      title: "메모를 남겼어요!",
      sub: "이제 검색창에 그 말을 쓰면 바로 찾아져요.",
    },
  },
  {
    id: "sort-source",
    cat: "sort",
    name: "사진에 원본 링크 달기",
    why: "어디서 본 사진인지 달아 두고, 그 페이지로 바로 돌아가요.",
    start: "drawer",
    steps: [
      { t: /^캡처 크게 보기/, title: "캡처 하나를 눌러 크게 봐요", sub: "크게 보면서 링크를 달 수 있어요." },
      { t: /^(원본 링크 달기|링크 수정)$/, title: "원본 링크 달기를 눌러요", sub: "링크가 있으면 링크 수정으로 보여요." },
      {
        t: /^원본 링크 주소$/,
        type: /\S\.\S/,
        fill: "https://www.pinterest.com",
        title: "사진을 본 주소를 붙여 넣어요",
        word: "여기에 넣어보세요",
        sub: "없으면 아래 [예시 링크 넣기]를 눌러 봐요.",
      },
      { t: /^저장$/, title: "저장을 눌러요", sub: "이제 사이트 이름으로도 찾을 수 있어요." },
      { t: CLOSE, title: "닫기를 눌러요", sub: "자료 목록으로 돌아가요." },
    ],
    done: {
      title: "원본 링크를 달았어요!",
      sub: "크게 보기에서 누르면 새 탭으로 열려요.",
    },
  },
  {
    id: "sort-pin",
    cat: "sort",
    name: "프로젝트 상단에 고정하기",
    why: "자주 여는 프로젝트를 맨 위에 두고 바로 열어요.",
    start: "home",
    list: true,
    steps: [
      {
        t: /^예시 · 모루 커피 리뉴얼 맨 위에 고정$/,
        title: "모루 커피 예시를 맨 위에 고정해요",
        sub: "자주 보는 프로젝트를 위로 올려요.",
      },
      {
        t: /^예시 · 모루 커피 리뉴얼 고정 풀기$/,
        title: "한 번 더 누르면 풀려요",
        sub: "연습이니 다시 풀어 둘게요.",
      },
    ],
    done: {
      title: "고정하고 풀어 봤어요!",
      sub: "핀 모양을 누르면 언제든 바꿀 수 있어요.",
    },
  },
  {
    id: "sort-copy",
    cat: "sort",
    name: "여러 자료 한 번에 복사하기",
    why: "필요한 자료만 골라 다른 프로젝트에도 넣어요.",
    start: "drawer",
    needs: "objet",
    steps: [
      {
        t: /^선택$/,
        title: "선택을 눌러요",
        sub: "여러 자료를 한 번에 정리할 수 있어요.",
      },
      { t: /^(?!.*모두).+ 선택$/, title: "자료를 하나 골라요", sub: "여러 개를 한 번에 골라도 돼요." },
      {
        t: /^복사$/,
        title: "복사를 눌러요",
        sub: "이동은 옮기고, 제외는 이 프로젝트에서만 빼요.",
      },
      {
        t: OBJET,
        title: "오브제 예시로 복사해요",
        sub: "원본은 그대로 남아요.",
      },
    ],
    done: {
      title: "골라서 복사했어요!",
      sub: "실수했으면 바로 뜨는 되돌리기를 눌러요.",
    },
  },
  {
    id: "sort-out",
    cat: "sort",
    name: "골라서 다운로드 · 공유하기",
    why: "필요한 자료만 골라 한 번에 받거나 보내요.",
    start: "drawer",
    steps: [
      { t: /^선택$/, title: "선택을 눌러요", sub: "찾은 자료에서는 길게 눌러도 선택돼요." },
      { t: /^(?!.*모두).+ 선택$/, title: "자료를 하나 골라요", sub: "여러 개를 골라도 돼요." },
      { t: /^다운로드$/, title: "다운로드를 눌러요", sub: "옆의 공유는 메신저로 보낼 때 써요." },
      { t: /^취소$/, title: "이번엔 취소를 눌러요", sub: "예시 자료라 안내가 먼저 떠요. 내 자료는 바로 받아요." },
    ],
    done: { title: "골라서 내보낼 수 있어요!", sub: "여러 개를 고르면 ZIP 하나로도 묶을 수 있어요." },
  },
  {
    id: "sort-card",
    cat: "sort",
    name: "프로젝트 표지 바꾸기",
    why: "표지 그림만 보고 프로젝트를 알아볼 수 있어요.",
    start: "home",
    list: true,
    steps: [
      {
        t: /^묶음 보기$/,
        title: "묶음 보기를 눌러요",
        sub: "프로젝트를 카드로 모아 봐요.",
      },
      {
        t: MORU_MENU,
        grow: /썸네일 바꾸기$/,
        title: "모루 커피 카드 오른쪽 위 ⋮(더보기)를 눌러요", sub: "카드마다 바꿀 수 있는 것이 모여 있어요.",
        touch: {
          t: MORU_CARD,
          hold: true,
          title: "모루 커피 카드를 꾹 눌러요",
          sub: "손을 떼지 말고 잠깐 기다려요.",
        },
      },
      {
        t: /썸네일 바꾸기$/,
        title: "썸네일 바꾸기를 눌러요",
        sub: "홈 카드에 보일 그림을 골라요.",
      },
      {
        t: /\S/,
        sel: '[aria-label="프로젝트 사진"] button',
        all: true,
        title: "프로젝트 사진 하나를 골라요",
        sub: "따로 만든 이미지는 [이미지 올리기]로 넣어요. 홈 카드에만 보여요.",
      },
    ],
    done: {
      title: "썸네일을 바꿨어요!",
      sub: "다른 이미지를 올리면 홈 카드에만 보이고 프로젝트 자료에는 안 들어가요.",
    },
  },
  {
    id: "sort-cover-pos",
    cat: "sort",
    name: "표지 이미지 위치 조정하기",
    why: "표지에서 중요한 부분이 잘리지 않게 맞춰요.",
    start: "home",
    list: true,
    steps: [
      {
        t: /^묶음 보기$/,
        title: "묶음 보기를 눌러요",
        sub: "프로젝트를 카드로 모아 봐요.",
      },
      {
        t: MORU_MENU,
        grow: /^위$/,
        title: "모루 커피 카드 오른쪽 위 ⋮(더보기)를 눌러요", sub: "카드마다 바꿀 수 있는 것이 모여 있어요.",
        touch: {
          t: MORU_CARD,
          hold: true,
          title: "모루 커피 카드를 꾹 눌러요",
          sub: "손을 떼지 말고 잠깐 기다려요.",
        },
      },
      {
        t: /^(위|가운데|아래)$/,
        sel: RADIO,
        all: true,
        title: "보이는 위치를 골라요",
        sub: "위 · 가운데 · 아래 중 하나를 눌러요.",
      },
      {
        t: MORU_MENU,
        grow: /직접 끌어서 맞추기$/,
        title: "⋮(더보기)를 한 번 더 눌러요", sub: "이번엔 끌어서 맞춰 볼게요.",
        touch: {
          t: MORU_CARD,
          hold: true,
          title: "카드를 한 번 더 꾹 눌러요",
          sub: "손을 떼지 말고 잠깐 기다려요.",
        },
      },
      { t: /직접 끌어서 맞추기$/, title: "직접 끌어서 맞추기를 눌러요", sub: "원하는 부분이 보이게 직접 정해요." },
      {
        t: /^표지 위치 맞추기/,
        title: "사진을 위아래로 끌어 봐요",
        word: "여기를 끌어보세요",
        sub: "끄는 대로 보이는 곳이 바뀌어요.",
      },
      {
        t: /^완료$/,
        title: "완료를 눌러 저장해요",
        sub: "취소를 누르면 원래대로 돌아가요.",
      },
    ],
    done: {
      title: "보이는 위치를 맞췄어요!",
      sub: "표지 사진을 바꾸면 위치는 가운데로 돌아가요.",
    },
  },
  {
    id: "stage-kind",
    cat: "stage",
    name: "자료 종류 나누기",
    why: "참고 자료와 시안, 최종본이 섞이지 않게 나눠요.",
    basic: true,
    start: "drawer",
    steps: [
      {
        t: /^자료 메뉴$/,
        grow: /^자료 정보/,
        title: "자료 오른쪽 위 ⋮(더보기)를 눌러요",
        sub: "자료마다 할 수 있는 일이 모여 있어요.",
        touch: {
          t: /^캡처 크게 보기/,
          hold: true,
          title: "자료를 꾹 눌러요",
          sub: "손을 떼지 말고 잠깐 기다려요.",
        },
      },
      { t: /^자료 정보/, title: "자료 정보를 눌러요", sub: "자료의 종류를 바꾸는 곳이에요." },
      {
        t: /^(레퍼런스|시안|최종본)$/,
        all: true,
        title: "종류를 골라요",
        sub: "참고한 건 레퍼런스, 확인받을 건 시안, 정한 건 최종본이에요.",
      },
      { t: /^저장$/, title: "저장을 눌러요", sub: "이제 종류별로 모아 볼 수 있어요." },
      {
        t: /^최종본\d*$/,
        title: "최종본만 모아 보세요",
        sub: "종류별로 나눠 보면 찾기 쉬워요.",
      },
    ],
    done: {
      title: "종류를 정리했어요!",
      sub: "보드의 자동 정리도 이 종류로 나눌 수 있어요.",
    },
  },
  {
    id: "board-tidy",
    cat: "board",
    name: "보드 자동 정리하기",
    why: "흩어진 자료를 한 번에 줄 맞춰 놓고 비교해요.",
    basic: true,
    start: "drawer",
    steps: [
      {
        t: /^시안\d*$/,
        title: "시안만 모아 보세요",
        sub: "시안을 누르면 작업 중인 것만 남아요.",
      },
      {
        t: /^보드$/,
        title: "보드로 가 보세요",
        sub: "보드에서는 프로젝트 자료를 펼쳐 놓고 봐요.",
      },
      {
        t: EDIT,
        title: "편집하기를 눌러요",
        sub: "자료를 옮기고 꾸밀 수 있어요.",
      },
      {
        t: /^자동 정리$/,
        title: "자동 정리를 열어 보세요",
        sub: "먼저 자료를 고르면 고른 것만 정리돼요.",
      },
      {
        t: /^작업물$/,
        title: "작업물별로 나눠 보세요",
        sub: "로고와 포스터를 따로 묶어요.",
      },
      {
        t: /^그리드/,
        title: "그리드를 골라 보세요",
        sub: "시안끼리 나란히 놓고 비교하기 좋아요.",
      },
      {
        t: /^적용$/,
        title: "적용을 눌러요",
        sub: "마음에 안 들면 취소로 돌아가요.",
      },
      {
        t: /^편집 끝내기$/,
        title: "편집을 끝내세요",
        sub: "프로젝트 상태는 그대로 남아요.",
      },
    ],
    done: {
      title: "첫 보드를 정리했어요!",
      sub: "시안 찾기부터 작업물별 정리까지 마쳤어요.",
    },
  },
  {
    id: "board-more",
    cat: "board",
    name: "보드 여러 개로 나누기",
    why: "시안끼리, 레퍼런스끼리 보드를 따로 만들어요.",
    basic: true,
    start: "board",
    steps: [
      { t: EDIT, title: "편집하기를 눌러요", sub: "보드를 고치고 꾸밀 수 있게 돼요.", skip: { t: /^편집 끝내기$/ } },
      { t: /^새 보드$/, title: "＋를 눌러요", sub: "새 보드가 생겨요. 5개까지 만들 수 있어요.", skip: { t: /^새 보드$/, sel: "button[data-full]" } }, // 불러오는 중에도 잠깐 꺼져 있어서 disabled로 보면 안 돼요
      { t: /^(?!전체 보드).+ 관리$/, sel: "[data-board-tabs] button", title: "탭의 ⋯를 눌러요", sub: "이름 · 복제 · 순서 · 지우기가 있어요.", skip: { t: /^전체 보드 관리$/, sel: "[data-board-tabs]:has([data-full]) button" } },
      { t: /^이름 바꾸기$/, sel: "[role=menuitem]", title: "이름 바꾸기를 눌러요", sub: "무엇을 모은 보드인지 적어 둬요.", skip: { t: /^전체 보드 관리$/, sel: "[data-board-tabs]:has([data-full]) button" } },
      { t: /^보드 이름$/, type: /시안\s*모음/, fill: "시안 모음", title: "‘시안 모음’이라고 써 보세요", sub: "20자까지 쓸 수 있어요.", skip: { t: /^전체 보드 관리$/, sel: "[data-board-tabs]:has([data-full]) button" } },
      { t: /^전체 보드$/, sel: "[role=tab]", title: "전체 보드로 돌아가요", sub: "탭을 누르면 보드가 바뀌어요." },
    ],
    done: { title: "보드를 나눴어요!", sub: "자료를 골라 [보드로 보내기]를 누르면 새 보드로 옮겨요." },
  },
  {
    id: "board-mood",
    cat: "board",
    name: "사진 분위기 바꾸기",
    why: "다시 찍지 않고 다른 색의 느낌을 미리 봐요.",
    basic: true,
    start: "board",
    steps: [
      { t: EDIT, title: "편집하기를 눌러요", sub: "보드를 고치고 꾸밀 수 있게 돼요.", skip: { t: /^편집 끝내기$/ } },
      {
        t: /^디자인 시스템$/,
        sel: "button",
        title: "디자인 시스템을 눌러요",
        sub: "사진에서 색을 골라 정리해 줘요.",
      },
      {
        t: /^분위기 바꾸기$/,
        title: "분위기 바꾸기를 눌러요", sub: "사진 속 색 하나를 다른 색으로 바꿔 봐요.",
      },
      {
        t: /로 칠하기$/,
        all: true,
        title: "새 색을 하나 골라요", sub: "그 색이 쓰인 곳만 바뀌어 보여요.",
      },
      {
        t: /^적용$/,
        title: "적용을 눌러요", sub: "바뀐 색이 보드에 남아요. 원본은 그대로예요.",
      },
    ],
    done: {
      title: "보드 분위기를 바꿨어요!",
      sub: "물건 하나만 바꾸려면 [사진에서 누르기]를 써요.",
    },
  },
  {
    id: "board-cutout",
    cat: "board",
    name: "사진 배경 지우기",
    why: "제품만 따서 보드에 올리고 PNG로도 내보내요.",
    basic: true,
    start: "board",
    steps: [
      { t: EDIT, title: "편집하기를 눌러요", sub: "보드를 고치고 꾸밀 수 있게 돼요.", skip: { t: /^편집 끝내기$/ } },
      {
        t: /지금 원두 파우치/,
        sel: '[data-board-type="pick"] :is(button, a)',
        title: "커피 봉투 사진을 눌러요",
        sub: "위쪽에 이 사진으로 할 수 있는 일이 나와요.",
        skip: { t: /^배경 지우기$/ },
        touch: { hold: true, title: "커피 봉투 사진을 꾹 눌러요" },
      },
      { t: /^배경 지우기$/, title: "배경 지우기를 눌러요", sub: "열리면 바로 지워 줘요. 사진은 이 기기 밖으로 나가지 않아요." },
      { t: /^그림자까지$/, sel: "[data-cut] button", title: "그림자까지를 눌러요", sub: "물건만 남길 수도, 그림자까지 남길 수도 있어요." },
      { t: /^적용$/, sel: "[data-cut] button", title: "적용을 눌러요", sub: "보드에 투명하게 놓여요. 원본은 그대로예요." },
    ],
    done: { title: "배경을 지웠어요!", sub: "덜 지워진 곳은 다시 열어 [직접 고치기]로 문질러요." },
  },
  {
    id: "board-panels",
    cat: "board",
    name: "칸을 창으로 떼기",
    why: "레이어를 창으로 두고 꾸미기와 나란히 봐요.",
    basic: true,
    start: "board",
    wide: true,
    steps: [
      { t: EDIT, title: "편집하기를 눌러요", sub: "보드를 고치고 꾸밀 수 있게 돼요.", skip: { t: /^편집 끝내기$/ } },
      { t: /^레이어$/, sel: "[data-side-panel] [role=tab]", title: "레이어를 눌러요", sub: "오른쪽 칸이 펼쳐져요.", skip: { t: /^레이어 (창으로 떼기|오른쪽에 붙이기)$/ } },
      { t: /^레이어 창으로 떼기$/, title: "창으로 떼기를 눌러요", sub: "제목을 끌어내도 돼요.", skip: { t: /^레이어 오른쪽에 붙이기$/ } },
      { t: /^레이어 오른쪽에 붙이기$/, title: "다시 붙여 봐요", sub: "창은 제목을 끌어 옮길 수 있어요." },
    ],
    done: { title: "떼고 붙여 봤어요!", sub: "꾸미기 · 분위기도 똑같이 돼요. 자리는 기억해요." },
  },
  {
    id: "board-image",
    cat: "board",
    name: "보드를 이미지로 저장하기",
    why: "보드를 그림 한 장으로 만들어 다른 사람에게 보여 줘요.",
    basic: true,
    start: "board",
    steps: [
      {
        t: /^이미지로 내보내기$|^보드를 이미지\(PNG\)로 저장$/,
        title: "이미지로 내보내기를 눌러요",
        sub: "보드를 그림 파일로 만들어요.",
      },
      {
        t: /^보드 전체$/,
        title: "보드 전체를 골라요",
        sub: "지금 화면만 담을 수도 있어요.",
      },
      {
        t: /^(복사|이미지 저장)$/,
        sel: "[role=dialog] button",
        all: true,
        title: "복사나 이미지 저장을 눌러요",
        sub: "복사하면 메신저에 바로 붙여 넣을 수 있어요.",
      },
    ],
    done: {
      title: "보드를 그림으로 만들었어요!",
      sub: "회의 자료나 메신저에 바로 써 보세요.",
    },
  },
  {
    id: "board-overview",
    cat: "board",
    name: "보드 전체 보기와 구역 이동",
    why: "넓은 보드에서 보고 싶은 곳으로 바로 가요.",
    start: "board",
    steps: [
      {
        t: /^전체 보기 · 구역 이동$/,
        title: "오른쪽 아래 둥근 버튼을 눌러요",
        sub: "전체 보기와 구역 목록이 열려요.",
      },
      {
        t: /^전체 보기(?! · 구역)/, // 아래 [전체 보기 · 구역 이동] 버튼 말고 목록 안의 것
        title: "전체 보기를 눌러요",
        sub: "놓인 자료가 한눈에 들어와요. (Shift + 1)",
      },
      { t: /^전체 보기 · 구역 이동$/, title: "목록을 다시 열어요", sub: "이번엔 구역 하나로 바로 가 볼게요." },
      {
        t: /^[⌗◦]/, // ⌗ 이름 붙은 구역 · ◦ 가까이 모인 묶음
        sel: "[role=menuitem]",
        all: true,
        title: "가고 싶은 구역을 눌러요",
        sub: "그 구역으로 바로 옮겨 가요.",
      },
    ],
    done: {
      title: "보드 안에서 길을 찾았어요!",
      sub: "멀리 가서 안 보이면 전체 보기를 눌러요.",
    },
  },
  {
    id: "plan-todo",
    cat: "plan",
    name: "할 일 만들고 상태 변경하기",
    why: "할 일을 적고, 어디까지 했는지 한눈에 봐요.",
    basic: true,
    start: "drawer",
    steps: [
      {
        t: /^일정$/,
        title: "일정으로 가 보세요",
        sub: "프로젝트마다 일정과 할 일이 따로 있어요.",
      },
      {
        t: /^할 일 더하기$/,
        sent: true,
        fill: "시안 정리",
        title: "할 일을 쓰고 Enter를 눌러요",
        sub: "고른 날짜에 할 일이 생겨요.",
      },
      { t: /진행 상황: 시작 전$/, title: "할 일 옆 상태를 눌러요", sub: "어디까지 했는지 표시하는 곳이에요." },
      {
        t: /^진행 중$/,
        sel: RADIO,
        title: "진행 중을 골라요",
        sub: "파란색은 하는 중, 초록색은 완료예요.",
      },
      {
        t: /^할 일$/,
        title: "할 일을 눌러 모아 봐요",
        sub: "하루 · 주 · 달로 좁혀 볼 수 있어요.",
      },
    ],
    done: {
      title: "할 일을 챙겼어요!",
      sub: "시안과 최종본을 담으면 할 일이 저절로 채워지기도 해요.",
    },
  },
  {
    id: "plan-pick",
    cat: "plan",
    name: "할 일 여러 개 한 번에 바꾸기",
    why: "하나씩 누르지 않고 골라서 한 번에 상태를 바꿔요.",
    start: "drawer",
    steps: [
      { t: /^일정$/, title: "일정으로 가 보세요", sub: "프로젝트마다 일정과 할 일이 따로 있어요." },
      { t: /^할 일$/, title: "할 일을 눌러 모아 봐요", sub: "모든 할 일이 한 화면에 나와요." },
      { t: /^여러 개 선택$/, title: "여러 개 선택을 눌러요", sub: "할 일을 길게 눌러도 돼요." },
      { t: / 선택$/, sel: '[role="checkbox"]', all: true, title: "바꿀 할 일을 골라요", sub: "더 골라도 되고, [모두]도 있어요." },
      { t: /^고른 할 일 상태 바꾸기$/, title: "상태 바꾸기를 눌러요", sub: "고른 것에만 적용돼요." },
      { t: /^진행 중$/, sel: RADIO, title: "진행 중을 골라요", sub: "잘못 바꿨으면 되돌리기 한 번이면 돼요." },
    ],
    done: { title: "한 번에 바꿨어요!", sub: "[일정 수정]의 할 일도 똑같이 골라요." },
  },
  {
    id: "plan-state",
    cat: "plan",
    name: "프로젝트 상태 변경하기",
    why: "프로젝트가 어디까지 왔는지 표시해 둬요.",
    start: "drawer",
    steps: [
      { t: /^진행 상태: /, title: "이름 옆 진행 상태를 눌러요", sub: "지금 단계를 바꾸는 곳이에요." },
      {
        t: /^(진행 중|검토 중|피드백 대기)$/,
        sel: RADIO,
        all: true,
        title: "지금 상태를 골라요",
        sub: "할 일과 같은 색 규칙을 써요.",
      },
    ],
    done: {
      title: "진행 상태를 바꿨어요!",
      sub: "홈에서도 이 색으로 한눈에 보여요.",
    },
  },
  {
    id: "keep-backup",
    cat: "keep",
    name: "프로젝트 백업",
    why: "브라우저 기록이 지워져도 자료를 되살릴 수 있게 해요.",
    basic: true,
    start: "home",
    steps: [
      {
        t: BACKUP,
        title: "프로젝트 백업을 눌러요",
        sub: "자료는 이 브라우저 안에만 저장돼요.",
      },
      {
        t: /^전체 프로젝트 백업/,
        title: "전체 프로젝트 백업을 눌러요",
        sub: "모든 자료를 파일 하나로 받아요.",
      },
    ],
    done: {
      title: "백업 파일을 받았어요!",
      sub: "가끔 받아 두면 자료를 잃어도 되살릴 수 있어요.",
    },
  },
  {
    id: "keep-one",
    cat: "keep",
    name: "프로젝트 하나만 파일로 받기",
    why: "프로젝트 하나만 파일로 만들어 옮기거나 보관해요.",
    start: "home",
    steps: [
      { t: BACKUP, title: "프로젝트 백업을 눌러요", sub: "자료를 파일로 받아 두는 곳이에요." },
      {
        t: /^프로젝트 선택해서 백업$/,
        title: "프로젝트 선택해서 백업을 골라요", sub: "필요한 프로젝트만 파일에 담아요.",
      },
      {
        t: /^예시 · 모루 커피 리뉴얼\d+$/,
        sel: "label",
        title: "모루 커피 예시를 골라요", sub: "여러 개를 골라도 돼요.",
      },
      {
        t: /^\d+개 백업$/,
        title: "백업을 눌러요",
        sub: "남에게 줄 때는 담당자 연락처도 들어 있는지 확인해요.",
      },
    ],
    done: {
      title: "프로젝트 파일을 받았어요!",
      sub: "받은 파일은 백업 불러오기로 그대로 열 수 있어요.",
    },
  },
  {
    id: "keep-restore",
    cat: "keep",
    name: "백업 불러오기",
    why: "받아 둔 파일로 자료를 다시 불러와요.",
    start: "home",
    steps: [
      {
        t: /^백업 불러오기$/,
        via: BACKUP, // 폰에서는 맨 위 ☰ 안에 있어요
        title: "백업 불러오기를 눌러요",
        sub: "받아 둔 백업 파일을 고르는 창이 열려요.",
      },
    ],
    done: {
      title: "파일을 고르면 이어서 쓸 수 있어요!",
      sub: "지금 자료는 지워지지 않아요. 없는 것만 더해요.",
    },
  },
];
