"use client";

// 🎞️ 도움말 창 (decisions D37): 📖 사용 방법 · ❓ 자주 묻는 질문 · 💬 1:1 문의
// 폰은 아래에서 올라오는 카드, PC는 가운데 창. 위쪽 탭으로 서로 옮겨 다녀요.

import Icon, { IconText, type IconName } from "./Icon";
import RepickIcon, { type RepickIconName } from "./RepickIcon";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { toChosung } from "@/lib/search";
import {
  TOURS,
  TOUR_FIRST,
  TOUR_GROUPS,
  keepTourSpot,
  peekTourSpot,
  clearTourSpot,
  keepTourView,
  peekTourView,
  type Tour,
  type TourSpot,
} from "./tours";
import { getDoneTours } from "@/lib/store";
import UsageGuide from "./UsageGuide";
import { ToolGlyph } from "./ToolDock";

export type HelpTab = "guide" | "faq" | "contact" | "usage"; // usage = 🎁 저작권 및 이용 안내 (D174)

/** 💬 의견 보내기 Tally 폼 주소 (D238) — 바꾸면 여기만. 비어 있으면 "준비 중" */
export const CONTACT_FORM_URL = "https://tally.so/r/ArJRLk";
/** 💬 1:1 문의를 리픽 안에서 바로 보내는 곳 (D189). 받는 곳(로그인 · 서버)이 생기면 여기만 채워요. 비어 있으면 J1 '준비하고 있어요' */
const CONTACT_SEND_URL = "";
const ASK_KINDS = [
  "사용 방법",
  "오류 · 불편",
  "바라는 기능",
  "백업 · 자료",
  "그 밖의 문의",
];
const ASK_MAX = 1000;
/** 문의 이미지 첨부 (D189): 선택 · 최대 3장 · 장당 5MB · JPG/PNG/WEBP. 보내기 전에 위치 정보 같은 메타데이터를 지워요 */
const SHOT_MAX = 3;
const SHOT_MB = 5;
const SHOT_TYPES = ["image/jpeg", "image/png", "image/webp"];
type Shot = { id: string; file: Blob; url: string };

/** 사진을 한 번 다시 그려서 위치 정보 · 카메라 정보 같은 메타데이터를 떼요 */
async function cleanShot(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const c = document.createElement("canvas");
    c.width = bmp.width;
    c.height = bmp.height;
    c.getContext("2d")?.drawImage(bmp, 0, 0);
    bmp.close();
    const out = await new Promise<Blob | null>((ok) =>
      c.toBlob(ok, file.type, 0.92),
    );
    return out ?? file;
  } catch {
    return file;
  }
}

const STEPS: { icon: RepickIconName; title: string; body: ReactNode }[] = [
  {
    icon: "copy",
    title: "복사하고 붙여넣으세요",
    body: "링크와 캡처 이미지는 Ctrl+V로,\n사진과 문서는 + 추가하기로 모아보세요.",
  },
  {
    icon: "project",
    title: "프로젝트별로 정리하세요",
    body: "프로젝트를 만들어 자료를 모아보세요.\n편집 아이콘을 눌러 상세 정보를 설정할 수 있어요.",
  },
  {
    icon: "rows",
    title: "원하는 방식으로 보세요",
    body: "자료를 한눈에 살펴볼 땐 줄 보기,\n프로젝트 표지만 모아볼 땐 묶음 보기.",
  },
  {
    icon: "search",
    title: "키워드로 빠르게 찾으세요",
    body: "프로젝트 이름, 메모, 초성으로 검색하고\n전체를 눌러 검색할 프로젝트를 선택하세요.",
  },
  {
    icon: "collect",
    title: "필요한 자료만 모아보세요",
    body: "최대 3개의 프로젝트에서 자료를 골라\n원본은 그대로 두고 원하는 프로젝트에 담아보세요.",
  },
  {
    icon: "archive",
    title: "소중한 자료를 백업하세요",
    body: (
      <>
        자료는 이 브라우저에만 저장돼요.
        <br />
        ‘프로젝트 백업’로 파일을 저장하고
        <br />
        ‘백업 불러오기’로 자료를 복원하세요.
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(BACKUP_GUIDE))}
          className="mx-auto mt-4 flex items-center gap-1.5 rounded-lg bg-[#EEF2F7] px-4 py-2 text-sm font-semibold text-[#1E2B45] hover:bg-[#E3E9F1]"
        >
          자료 백업 및 복원 따라 하기 <Icon name="next" />
        </button>
      </>
    ),
  },
];

/** 6장 [자료 백업 및 복원 따라 하기]: 사용 방법 탭의 백업 카드를 펼쳐 보여 줘요 */
const BACKUP_GUIDE = "repick:backup-guide";

// ❓ 자주 묻는 질문 (D37 → D141에서 다섯 묶음으로 다시 씀). 기능이 바뀌면 여기 답도 같이 고쳐요
/** 💬 자주 묻는 질문 주제 8개 (05_ideas 13-1 · 참고 L1). 질문 글은 FAQ 그대로, 여기선 어느 주제인지만 적어요 (한 질문이 두 주제에 있어도 돼요) */
const FAQ_TOPICS: {
  id: string;
  label: string;
  icon: RepickIconName;
  qs: string[];
  /** 처음엔 접어 두는 질문 묶음 (L2 ‘… 질문 더 보기’) */
  more?: { label: string; qs: string[] };
}[] = [
  {
    id: "keep",
    label: "저장과 백업",
    icon: "archive",
    qs: [
      "내 자료는 어디에 저장돼요?",
      "자료가 사라질 수도 있어요?",
      "폰과 컴퓨터에서 같이 볼 수 있어요?",
      "프로젝트 하나만 파일로 받을 수 있어요?",
      "다른 사람이 내 자료를 볼 수 있어요?",
    ],
    more: {
      label: "백업 질문 더 보기",
      qs: [
        "백업을 불러오면 지금 자료는 어떻게 돼요?",
        "시크릿 창에서 저장이 안 돼요",
      ],
    },
  },
  {
    id: "add",
    label: "자료 추가",
    icon: "add",
    qs: [
      "캡처와 링크는 어떻게 넣어요?",
      "어떤 문서를 넣을 수 있어요?",
      "문서 여러 개를 함께 볼 수 있어요?",
      "문서 미리보기가 안 보여요",
      "스티커로 만든 사진은 어디서 찾아요?",
      "투명한 흰 로고가 안 보여요",
    ],
  },
  {
    id: "find",
    label: "검색과 정리",
    icon: "search",
    qs: [
      "어떤 말로 찾을 수 있어요?",
      "메모는 어디에 적어요?",
      "자료가 많아졌어요. 기간별로 볼 수 있어요?",
      "다른 프로젝트에 복사하면 원래 자료는요?",
      "이동 · 복사 · 제외 · 삭제는 뭐가 달라요?",
      "진행 상태별로 프로젝트만 골라 볼 수 있어요?",
    ],
    more: {
      label: "홈 · 프로젝트 질문 더 보기",
      qs: [
        "완료한 프로젝트에 또 넣을 수 있어요?",
        "새 프로젝트 색은 어떻게 정해져요?",
        "홈 카드 썸네일을 바꿀 수 있어요?",
      ],
    },
  },
  {
    id: "review",
    label: "시안과 검토",
    icon: "compare",
    qs: [
      "레퍼런스 · 시안 · 최종본은 뭐가 달라요?",
      "확정본은 어떻게 지정하고 취소하나요?",
      "사진 메뉴의 ‘검토’는 어떤 기능인가요?",
      "수정 요청과 처리 내용은 어디에 남기나요?",
    ],
  },
  {
    id: "board",
    label: "보드",
    icon: "board",
    qs: [
      "보드에서 자료가 안 보여요",
      "보드를 저장하지 못했다고 나와요",
      "보드 화면은 어떻게 옮겨요?",
      "보드를 한 번에 정리할 수 있어요?",
      "보드를 이미지로 저장할 수 있어요?",
      "보드에서 글이나 도형은 어떻게 지워요?",
    ],
    more: {
      label: "편집 도구 질문 더 보기",
      qs: [
        "스티커와 형광펜은 어디에 있어요?",
        "육각형이나 별, 사진 오려 내기도 돼요?",
        "겹친 도형을 합치거나 나눌 수 있어요?",
      ],
    },
  },
  {
    id: "plan",
    label: "일정과 할 일",
    icon: "calendar",
    qs: [
      "보드와 일정은 어디에 있어요?",
      "할 일은 어디에서 모아 봐요?",
      "진행 상태는 어떻게 바꿔요?",
      "기간 · 담당 · 설명이 안 보여요",
    ],
  },
  {
    id: "fix",
    label: "문제 해결",
    icon: "help",
    qs: [
      "예시 프로젝트가 만들어지지 않아요",
      "저장 공간이 부족하다고 나와요",
      "자료가 일부만 저장됐어요",
      "프로젝트를 지웠는데 다시 나타나요",
      "수정 요청이 일정에 표시되지 않아요",
      "실수로 지웠어요",
      "모두 지우고 처음 상태로 되돌리고 싶어요",
    ],
    more: {
      label: "문제 해결 질문 더 보기",
      qs: ["시크릿 창에서 저장이 안 돼요", "문서 미리보기가 안 보여요", "보드를 저장하지 못했다고 나와요", "투명한 흰 로고가 안 보여요"],
    },
  },
  {
    id: "start",
    label: "리픽 시작하기",
    icon: "guide",
    qs: [
      "처음인데 어디서부터 시작해요?",
      "리픽 소개 페이지는 어디서 봐요?",
      "쓰는 방법을 직접 따라 해 볼 수 있어요?",
    ],
  },
];
/** 먼저 확인해 보세요 (L1): 급한 4개. 화면엔 사용자 말로, 답은 원래 질문 것 */
const FAQ_TOP: { label: string; q: string }[] = [
  { label: "저장한 자료가 안 보여요", q: "자료가 사라질 수도 있어요?" },
  { label: "실수로 지운 자료를 되돌릴 수 있나요?", q: "실수로 지웠어요" },
  { label: "보드가 저장되지 않아요", q: "보드를 저장하지 못했다고 나와요" },
  {
    label: "다른 기기에서도 자료를 볼 수 있나요?",
    q: "폰과 컴퓨터에서 같이 볼 수 있어요?",
  },
];

/** 💬 자주 묻는 질문 답 유형 6종 (D190, 참고 N): 같은 부품(FaqAnswer)이 유형대로 그려요. 새 질문도 이 모양으로만 적어요 */
type FaqKind = "text" | "compare" | "steps" | "fix" | "where" | "caution";
type FaqAnswer = {
  type: FaqKind;
  /** 문제 해결형: 맨 위 곤색 굵은 해결 한 줄 */
  lead?: string;
  /** 주의사항형: 노란 안내 상자 */
  alert?: string;
  intro?: string;
  /** 용어 비교형: 왼쪽 용어 · 오른쪽 설명 (테두리 없는 2열) */
  items?: { icon?: IconName; label: string; text: string }[];
  /** 단계별 사용법: 01 · 02 번호 */
  steps?: string[];
  paras?: string[];
  /** items를 접어 두고 이 이름으로 펼쳐 봐요 (예: 정리 방식 7가지 살펴보기) */
  fold?: string;
  /** 소제목으로 나눈 묶음 (예: 확정하기 · 확정 취소하기) — 번호 없이 */
  sections?: { title: string; lines: string[] }[];
  /** 기능 위치: 메뉴 경로 (본문 아래 따로) */
  path?: string[];
  /** 아래 회색 작은 덧붙임 */
  note?: string;
};

const FAQ: { group: string; list: { q: string; a: FaqAnswer }[] }[] = [
  {
    group: "저장",
    list: [
      {
        q: "내 자료는 어디에 저장돼요?",
        a: {
          type: "text",
          paras: [
            "자료는 지금 쓰는 이 브라우저 안에만 저장돼요.",
            "사진과 문서는 밖으로 보내지 않아요. 링크를 넣을 때만 제목과 그림을 가져오려고 그 주소를 서버로 보내요.",
          ],
        },
      },
      {
        q: "브라우저 기록을 지우면 어떻게 돼요?",
        a: {
          type: "caution",
          alert: "‘방문 기록’만 지우면 괜찮아요. ‘쿠키 및 사이트 데이터’까지 지우면 리픽 자료도 같이 지워져요.",
          paras: ["지우기 전에 [프로젝트 백업]으로 파일을 받아 두면, 나중에 [백업 불러오기]로 되살릴 수 있어요."],
          path: ["화면 맨 위", "프로젝트 백업", "전체 프로젝트 백업"],
        },
      },
      {
        q: "프로젝트를 지우면 안의 자료도 지워져요?",
        a: {
          type: "text",
          paras: [
            "프로젝트를 지우면 그 프로젝트의 보드와 일정이 사라져요. 자료는 지워지지 않아요.",
            "다른 프로젝트에도 담긴 자료는 거기 그대로 있고, 어디에도 없는 자료는 홈의 [미지정]에 남아요.",
            "예시 프로젝트는 예시 사진까지 같이 지워져요.",
          ],
        },
      },
      {
        q: "자료가 사라질 수도 있어요?",
        a: {
          type: "caution",
          alert: "브라우저의 사이트 데이터를 지우면 자료도 같이 지워져요.",
          paras: [
            "사파리는 7일 넘게 들어오지 않으면 지울 수도 있어요.",
            "중요한 자료는 백업 파일로 받아 두세요.",
          ],
          path: ["화면 맨 위", "프로젝트 백업"],
        },
      },
      {
        q: "폰과 컴퓨터에서 같이 볼 수 있어요?",
        a: {
          type: "steps",
          intro: "아직은 기기마다 따로 저장돼요. 백업 파일로 옮길 수 있어요.",
          steps: [
            "보내는 기기에서 [프로젝트 백업]로 파일을 받아요.",
            "받는 기기에서 [백업 불러오기]로 그 파일을 열어요. 폰에서는 맨 위 [☰] 안에 있어요.",
          ],
        },
      },
      {
        q: "프로젝트 하나만 파일로 받을 수 있어요?",
        a: {
          type: "steps",
          intro: "네, 프로젝트를 골라서 받을 수 있어요.",
          steps: [
            "화면 맨 위 [프로젝트 백업]를 눌러요. 폰에서는 맨 위 [☰]를 눌러요.",
            "메뉴에서 [프로젝트 선택해서 백업]를 눌러요.",
            "받을 프로젝트를 골라요.",
            "받은 .repick 파일은 [백업 불러오기]로 열어요.",
          ],
          paras: ["자료 · 보드 · 일정을 그대로 이어서 쓸 수 있어요."],
          note: "담당자 연락처도 들어 있으니 다른 사람에게 줄 때는 확인해 주세요.",
        },
      },
      {
        q: "다른 사람이 내 자료를 볼 수 있어요?",
        a: {
          type: "text",
          paras: [
            "아니요, 다른 사람은 볼 수 없어요.",
            "다만 같은 컴퓨터에서 같은 브라우저를 쓰는 사람은 볼 수 있어요.",
          ],
        },
      },
    ],
  },
  {
    group: "담기",
    list: [
      {
        q: "캡처와 링크는 어떻게 넣어요?",
        a: {
          type: "where",
          intro: "컴퓨터에서는 복사한 뒤 홈에서 붙여 넣으면 돼요(Ctrl+V).",
          paras: ["폰에서는 프로젝트 안의 [＋ 추가하기]에서 골라요."],
          items: [
            { label: "카메라", text: "바로 찍어서 넣어요" },
            { label: "사진", text: "사진첩에서 골라요" },
            { label: "파일", text: "문서를 넣어요" },
          ],
          path: ["프로젝트", "＋ 추가하기"],
        },
      },
      {
        q: "어떤 문서를 넣을 수 있어요?",
        a: {
          type: "text",
          paras: [
            "한글 · 워드 · 엑셀 · 한셀 · PPT · PDF 등 어떤 파일이든 넣을 수 있어요. 파일 하나에 50MB까지예요.",
            "구글 문서 · 시트는 주소를 넣으면 돼요.",
          ],
        },
      },
      {
        q: "문서 여러 개를 함께 볼 수 있어요?",
        a: {
          type: "steps",
          intro: "네, 골라서 리픽 보기 창에 함께 열어요.",
          steps: [
            "프로젝트 화면 오른쪽 위 [선택]을 눌러요.",
            "볼 문서를 눌러 골라요. 사진과 섞어 골라도 문서만 열려요.",
            "아래 막대의 [문서 보기]를 눌러요. 문서 파일은 [내려받기]로 한꺼번에 받을 수도 있어요.",
          ],
        },
      },
      {
        q: "문서 미리보기가 안 보여요",
        a: {
          type: "fix",
          lead: "문서를 누르고 [원본 열기]를 누르면 내 컴퓨터 프로그램으로 열 수 있어요.",
          paras: [
            "워드 · 엑셀 · 한글 등은 안에 든 글이나 첫 화면만 간단히 보여 줘요.",
            "옛 형식(doc · xls · ppt)이나 암호가 걸린 파일은 아이콘만 보여요.",
          ],
        },
      },
    ],
  },
  {
    group: "찾기와 정리",
    list: [
      {
        q: "어떤 말로 찾을 수 있어요?",
        a: {
          type: "text",
          paras: [
            "메모 · 제목 · 파일 이름 · 프로젝트 이름 · 문서 속 글자로 찾아요. 초성(ㄱㅁㅈ)으로도 찾을 수 있어요.",
            "파일 이름이 정리되지 않아도 괜찮아요. 붙여 쓴 말(MORU최종v3), 낱말 중간(달항아리 → 항아리), 이름 속 날짜(KakaoTalk_20251203 → 12월 3일)로도 찾아요.",
            "띄어쓰기는 붙여 치든 띄워 치든 같아요. 오타 · 한/영 전환을 깜빡한 말(fhrh · ㅣㅐㅎㅐ) · 영어 철자 실수(logp)는 가까운 말로 고쳐 찾아요. ‘입력하신 말로 다시 검색하기’를 누르면 친 말 그대로 찾아요.",
            "디자인 용어와 줄임말도 같은 뜻으로 찾아요 (목업 = mockup · 키비주얼 = KV · 썸네일 = thumb · 레퍼런스 = ref · PPT = 발표자료).",
            "내 프로젝트가 생기면 검색 결과 위 칸에 비슷한 검색어와 추천검색어가 보여요. 누르면 그 말로 찾아요. [+ 검색어 등록하기]로 내가 쓰는 말을 이어 둘 수 있고, 맞지 않는 유사어는 단어에 마우스를 올려(폰은 칸 오른쪽 위 [−]) ‘−’로 뺄 수 있어요. 뺀 말은 ‘등록한 검색어 보기’에서 되돌려요.",
            "사진 속 글자는 아직 찾지 못해요. 짧게 메모를 남겨 두면 잘 찾아져요.",
            "숨긴 예시 프로젝트의 자료는 전체 찾기에서 빠져요. 찾은 결과 옆 [숨긴 예시 N개도 보기]를 누르면 같이 보여요.",
          ],
        },
      },
      {
        q: "메모는 어디에 적어요?",
        a: {
          type: "where",
          intro: "사진을 눌러 크게 보면 메모 칸이 있어요.",
          paras: [
            "사진에 마우스를 올리면 나오는 [⋮]에서도 고칠 수 있어요. 폰은 사진을 꾹 눌러요.",
          ],
          path: ["사진 크게 보기", "메모"],
        },
      },
      {
        q: "자료가 많아졌어요. 기간별로 볼 수 있어요?",
        a: {
          type: "steps",
          steps: [
            "홈의 [전체] 필름통에 마우스를 올려요.",
            "연필 버튼을 눌러요. 폰은 ‘전체’ 이름 옆에 있어요.",
            "주 · 달 · 년 중에서 골라요.",
          ],
          paras: ["하루라도 걸치는 프로젝트의 자료가 모두 보여요."],
        },
      },
      {
        q: "다른 프로젝트에 복사하면 원래 자료는요?",
        a: {
          type: "text",
          paras: [
            "원래 자료는 그대로 있어요. 복사본을 고쳐도 원본은 바뀌지 않아요.",
            "자료를 옮기고 싶으면 [이동]을 눌러요.",
          ],
        },
      },
      {
        q: "완료한 프로젝트에 또 넣을 수 있어요?",
        a: {
          type: "text",
          paras: [
            "네, 넣을 수 있어요.",
            "넣기 전에 한 번 물어보고, 상태를 진행 중으로 바꾼 뒤 넣어요.",
          ],
        },
      },
      {
        q: "확정본은 어떻게 지정하고 취소하나요?",
        a: {
          type: "steps",
          intro: "한 작업에서 최종본 하나만 확정할 수 있어요.",
          sections: [
            {
              title: "확정하기",
              lines: [
                "최종본 노트 상단에서 [☆ 확정하기]를 누르세요.",
                "확정되면 [★ 확정본]으로 표시돼요.",
              ],
            },
            {
              title: "확정 취소하기",
              lines: ["[★ 확정본]을 누른 뒤 [확정 취소]를 선택하세요."],
            },
          ],
          path: ["사진 더보기 (⋮)", "검토"],
        },
      },
      {
        q: "사진 메뉴의 ‘검토’는 어떤 기능인가요?",
        a: {
          type: "compare",
          intro: "시안 · 최종본 사진에만 나와요.",
          items: [
            { label: "버전 노트로 보기", text: "그 버전의 노트를 펼쳐요" },
            { label: "변경 사항 적기", text: "노트 목록에 바로 써요" },
          ],
          paras: ["노트의 시간 · 작업 · 메모를 눌러도 바로 고칠 수 있어요.", "넓은 화면에서는 버전 사진이 노트 왼쪽에 세로로 놓여요 (아주 넓으면 두 줄)."],
          path: ["사진 더보기 (⋮)", "검토"],
        },
      },
      {
        q: "노트 넘기는 모양 · 사진 위 꾸밈은 바꿀 수 있어요?",
        a: {
          type: "compare",
          intro: "시안 · 최종본 노트에서 바꿔요.",
          items: [
            { label: "넘김 방식", text: "노트 아래 [부드럽게 | 책처럼]에서 골라요 (PC는 오른쪽, 폰은 아래 줄). 폰은 한 장씩 왼쪽으로 넘어가고, 가로로 돌리면 두 쪽으로 펼쳐져요. 이 브라우저에 기억해요" },
            { label: "꾸밈 종류 · 색", text: "사진 메뉴(⋮) › 검토 › [노트 꾸미기]에서 테이프 · 마스킹 테이프 · 스티커 · 리본과 색을 골라요. [혼합색]으로 내 색을 5개까지 더해요. 내 색을 길게 누르면 X가 뜨고, 그 상태에서 끌면 순서가 바뀌어요" },
            { label: "자리", text: "[가운데 | 모서리 | 직접 배치]에서 골라요. 직접 배치는 꾸밈을 끌어서 옮겨요" },
            { label: "크기 · 회전 · 반전", text: "사진 위 꾸밈을 길게 누르면(PC는 우클릭) 손잡이가 떠요. 모서리 네모로 크기, 동그라미로 회전, 아래 막대로 좌우 · 상하 반전" },
            { label: "꾸밈 떼기", text: "길게 누른 뒤 오른쪽 위 X를 누르거나 Delete 키. 바로 [되돌리기]도 돼요" },
            { label: "꾸밈 붙이기", text: "뗀 자리에 마우스를 올리면(폰은 손가락을 대면) 점선이 보여요. 누르면 다시 붙어요" },
          ],
        },
      },
      {
        q: "수정 요청과 처리 내용은 어디에 남기나요?",
        a: {
          type: "steps",
          intro: "시안 · 최종본 노트의 ‘수정 요청’에 적어요.",
          steps: [
            "요청을 적고, 👤 요청자 · 📅 기한 아이콘을 눌러 골라요. 모르거나 표시하기 싫으면 비워 둬요.",
            "처리했으면 ○를 눌러요. ‘완료한 요청’으로 옮겨 가요.",
            "바로 아래 ↪ 칸에 처리 내용을 적어요.",
          ],
          note: "일정 > 할 일, 보드 포스트잇 ☐도 체크하면 ↪ 줄이 생겨요.",
        },
      },
      {
        q: "스티커로 만든 사진은 어디서 찾아요?",
        a: {
          type: "where",
          intro: "보드 편집의 스티커 [내 것]에 있어요.",
          paras: [
            "만든 직후 뜨는 안내에서 [보러 가기]를 누르면 바로 열려요.",
            "모든 프로젝트 보드에서 같이 써요.",
          ],
          path: ["보드 편집하기", "꾸미기", "스티커", "내 것"],
        },
      },
      {
        q: "새 프로젝트 색은 어떻게 정해져요?",
        a: {
          type: "text",
          paras: [
            "색 팔레트의 기본 제공 줄마다 가운데 색을 차례로 붙여요.",
            "지금 가장 적게 쓰인 색부터 붙여서, 프로젝트를 지워도 색이 잘 겹치지 않아요.",
            "마음에 들지 않으면 [정보]에서 직접 골라요.",
          ],
          path: ["프로젝트 정보", "색"],
        },
      },
      {
        q: "진행 상태별로 프로젝트만 골라 볼 수 있어요?",
        a: {
          type: "steps",
          steps: [
            "홈 ‘내 프로젝트’ 오른쪽 [상태]를 눌러요.",
            "보고 싶은 상태를 체크해요. 여러 개를 함께 골라도 돼요.",
          ],
          paras: [
            "[모든 상태]를 누르면 다시 다 보여요.",
            "진행 중 · 수정 중 · 마무리 중 · 검토 중은 색이 달라서 카드 아래 색 점으로도 구분돼요.",
          ],
        },
      },
      {
        q: "홈 카드 썸네일을 바꿀 수 있어요?",
        a: {
          type: "steps",
          steps: [
            "[묶음 보기]에서 프로젝트 카드의 [⋮]를 눌러요. 폰은 카드를 꾹 눌러요.",
            "[썸네일 바꾸기]를 눌러요.",
            "프로젝트 사진에서 고르거나, 따로 만든 이미지를 올려요.",
            "창 맨 위 흰 테두리 안이 홈 카드에 보이는 곳이에요. 사진을 끌어 맞추면 바로 저장돼요.",
          ],
          note: "올린 이미지는 홈 카드에만 보이고 프로젝트 자료에는 들어가지 않아요. 카드 [⋮]의 ‘보이는 위치’(위 · 가운데 · 아래)로도 맞출 수 있어요.",
          path: ["묶음 보기", "카드 [⋮]", "썸네일 바꾸기"],
        },
      },
      {
        q: "투명한 흰 로고가 안 보여요",
        a: {
          type: "text",
          paras: [
            "투명한 PNG는 투명한 그대로 저장돼요.",
            "흰 로고처럼 밝은 그림은 크게 볼 때 · 카드 · 스타일 가이드에서 어두운 바탕 위에 보여 줘요.",
          ],
        },
      },
    ],
  },
  {
    group: "시안 · 보드 · 일정",
    list: [
      {
        q: "레퍼런스 · 시안 · 최종본은 뭐가 달라요?",
        a: {
          type: "compare",
          items: [
            { icon: "ref", label: "레퍼런스", text: "작업에 참고하는 자료" },
            {
              icon: "draft",
              label: "시안",
              text: "검토와 수정을 위해 만든 작업물",
            },
            {
              icon: "final",
              label: "최종본",
              text: "검토를 마치고 확정한 작업물",
            },
          ],
          path: ["사진 더보기 (⋮)", "자료 정보", "종류 변경"],
        },
      },
      {
        q: "이동 · 복사 · 제외 · 삭제는 뭐가 달라요?",
        a: {
          type: "compare",
          intro: "자료를 고르면 아래에 나와요. 문서를 고르면 [문서 보기] · [내려받기]도 함께 나와요.",
          items: [
            { icon: "move", label: "이동", text: "다른 프로젝트로 옮겨요" },
            {
              icon: "copy",
              label: "복사",
              text: "원본은 두고 하나 더 만들어요",
            },
            {
              icon: "out",
              label: "제외",
              text: "지금 프로젝트에서만 빠져요. 홈 [전체]에서는 보여요",
            },
            {
              icon: "trash",
              label: "삭제",
              text: "모든 프로젝트와 전체에서 없애요",
            },
          ],
        },
      },
      {
        q: "보드와 일정은 어디에 있어요?",
        a: {
          type: "where",
          intro: "프로젝트에 들어가면 위쪽에 [보드]와 [일정]이 있어요.",
          paras: [
            "프로젝트마다 따로라서 홈의 [전체]에는 나오지 않아요.",
            "일정의 [타임라인]에서 날짜 칸을 끌면 그 기간으로 일정이 생겨요. 끄는 동안 기간과 날짜 수가 보여요.",
          ],
          path: ["프로젝트", "보드 · 일정"],
        },
      },
      {
        q: "브랜드 색 코드는 어떻게 복사해요?",
        a: {
          type: "where",
          intro: "보드의 스타일 가이드 카드에서 색 칩 아래 색 코드(#19382C 같은 글자)를 누르면 복사돼요.",
          paras: ["복사되면 그 색 칩 아래쪽에 ‘✓ 복사됨’이 잠깐 보여요. 색 칩을 누르면 색을 바꿀 수 있어요."],
          path: ["프로젝트", "보드", "스타일 가이드"],
        },
      },
      {
        q: "스티커와 형광펜은 어디에 있어요?",
        a: {
          type: "where",
          intro: "보드에서 [편집하기]를 누르면 아래에 도구가 7묶음으로 나와요. 이름 옆 ▴를 누르면 묶음 안 도구가 펼쳐져요.",
          items: [
            { label: "선택", text: "기본 선택 · 올가미" },
            { label: "그리기", text: "펜 · 형광펜 · 지우개" },
            { label: "글자", text: "글상자 · 포스트잇 · 경로 글자" },
            { label: "도형", text: "선 · 네모 · 동그라미 · 별 … · 구역" },
            { label: "꾸미기", text: "이미지 · 스티커 · 도장" },
            { label: "연결 · 의견", text: "연결선 · 말풍선" },
          ],
          paras: [
            "작업이 끝나면 [편집 끝내기]를 눌러 주세요. 프로젝트 진행 상태는 변경되지 않아요.",
          ],
        },
      },
      {
        q: "보드에서 글이나 도형은 어떻게 지워요?",
        a: {
          type: "steps",
          steps: [
            "글이나 도형을 눌러 골라요. 빈 곳부터 끌면 여러 개를 한 번에 골라요.",
            "Delete를 눌러요.",
          ],
          paras: [
            "편집 중에는 고른 것의 오른쪽 위 ×로도 지워요 (글 · 도형 · 사진 · 스티커 · 포스트잇 모두). 사진은 보드에서만 빠지고 자료 탭에는 남아요.",
            "폰에서는 물건을 길게 누르면 골라져요. 파란 상자 · 크기 · 회전 손잡이 · ×가 뜨고, 손가락을 그대로 끌면 옮겨져요. 짧게 끌면 화면만 움직여요.",
            "[지우개]는 누르거나 문지른 글 · 도형 · 펜 선을 지우고, 사진은 지우지 않아요. [한 변만]을 고르면 누른 변만 지워요.",
          ],
        },
      },
      {
        q: "육각형이나 별, 사진 오려 내기도 돼요?",
        a: {
          type: "compare",
          intro: "네, 모두 돼요.",
          items: [
            {
              label: "육각형",
              text: "[도형] 옆 화살표에서 다각형을 그리고, 위쪽 [변] 숫자를 6으로 바꿔요",
            },
            { label: "별", text: "꼭짓점 수를 바꿔요" },
            {
              label: "사진 오려 내기",
              text: "사진 위에 도형을 올리고 [마스크]를 눌러요",
            },
          ],
          paras: [
            "마스크를 두 번 누르면 안의 사진만 옮겨요. [마스크 풀기]를 누르면 처음처럼 나뉘어요.",
          ],
        },
      },
      {
        q: "겹친 도형을 합치거나 나눌 수 있어요?",
        a: {
          type: "steps",
          intro: "네, 할 수 있어요.",
          steps: [
            "겹친 도형을 같이 고르고 두 번 누르거나 [면 나누기]를 눌러요.",
            "점선을 누르면 두 면이 합쳐져요.",
            "[면 칠하기]로 면마다 색을 넣고, [선 칠하기]로 테두리 색을 바꿔요. [색 없음]이면 선이 없어져요.",
            "[적용]을 누르면 남은 선대로 조각이 나뉘어 하나씩 옮길 수 있어요.",
          ],
          note: "마음에 들지 않으면 [취소]를 누르거나, 적용한 뒤 Ctrl+Z로 되돌려요.",
        },
      },
      {
        q: "보드 화면은 어떻게 옮겨요?",
        a: {
          type: "compare",
          items: [
            { label: "마우스", text: "스페이스를 누른 채 끌거나 휠을 굴려요" },
            { label: "폰", text: "손가락으로 빈 곳을 끌어요" },
          ],
        },
      },
      {
        q: "여러 프로젝트의 자료를 골라 다른 프로젝트로 복사하거나 옮기고 싶어요",
        a: {
          type: "steps",
          intro: "홈의 [자료 복사·이동]에서 해요. 복사는 원래 프로젝트에도 남고, 이동은 원래 프로젝트에서 빠져요.",
          steps: [
            "홈에서 [자료 복사·이동]을 눌러요.",
            "왼쪽 자료 선택에서 위의 프로젝트를 눌러 가며 자료를 골라요. 다른 프로젝트를 눌러도 고른 자료는 남아요.",
            "오른쪽 대상 프로젝트에서 [기존 프로젝트]를 고르거나, [＋ 새 프로젝트]에서 이름을 적어요. 새 프로젝트에는 자료를 더 올릴 수도 있어요.",
            "작업 방식에서 [복사] 또는 [이동]을 골라요. 처음엔 복사가 골라져 있어요.",
            "아래 [3개 복사하기] · [만들고 이동하기] 같은 버튼을 눌러요. 끝나면 [되돌리기]로 바로 되돌릴 수 있어요.",
          ],
        },
      },
      {
        q: "예시 프로젝트를 홈에서 안 보이게 하고 싶어요",
        a: {
          type: "steps",
          intro: "지우지 않고 숨길 수 있어요. 숨긴 예시는 언제든 다시 보이게 할 수 있어요.",
          steps: [
            "홈 제목 줄의 [예시 표시 설정]을 눌러요. 내 프로젝트가 아직 없으면 홈 [먼저 둘러보기] 칸에서 예시 옆 ✕로 바로 숨길 수 있어요.",
            "숨길 예시의 체크를 끄고 [저장]을 눌러요. [모두 숨기기]로 한 번에 끌 수도 있어요.",
            "다시 보려면 같은 창에서 체크를 켜거나 [모두 보이기]를 누르고 [저장]해요.",
            "예시가 더 필요 없으면 [먼저 둘러보기] 칸 오른쪽 위 [숨기기]를 눌러요. 둘러보기 칸과 아래 예시가 한 번에 사라지고, [예시 표시 설정]에서 다시 켤 수 있어요.",
            "숨긴 예시의 자료를 찾고 싶으면 홈에서 찾은 뒤 [숨긴 예시 N개도 보기]를 눌러요.",
            "아예 지우려면 홈 맨 아래 예시 프로젝트 칸을 펼쳐 [예시 프로젝트 모두 삭제]를 눌러요.",
          ],
        },
      },
      {
        q: "최종 컨펌하는 사람과 컨펌 상태를 표시하고 싶어요",
        a: {
          type: "steps",
          intro: "결정권자에 왕관을 켜면 컨펌 상태를 정할 수 있어요.",
          steps: [
            "프로젝트 이름 줄의 [정보]를 눌러요.",
            "담당자 줄 오른쪽 왕관을 눌러 결정권자로 정해요.",
            "그 줄 아래 컨펌 상태에서 컨펌 전 · 컨펌 중 · 컨펌됨을 골라요.",
            "프로젝트 화면 담당 줄의 상태를 눌러도 바로 바꿀 수 있어요.",
            "일정의 ‘컨펌 받기’ 할 일과 컨펌 상태는 서로 따라가요. 한쪽을 바꾸면 다른 쪽도 같이 바뀌어요.",
          ],
        },
      },
      {
        q: "이메일 · 전화 말고 메신저나 공유 주소도 적을 수 있나요?",
        a: {
          type: "steps",
          intro: "네, 카톡 · 슬랙 · 디스코드 같은 메신저와 피그마 · 노션 · 드라이브 같은 공유 주소를 적을 수 있어요.",
          steps: [
            "[정보]에서 담당자 줄의 [＋ 연락처]를 눌러 종류를 고르고 주소나 아이디를 적어요.",
            "아래 공유 공간의 [＋ 공유 주소 더하기]에 주소를 붙여 넣으면 서비스 이름이 저절로 붙어요.",
            "비밀번호는 적지 마세요. 프로젝트를 백업해서 건네면 같이 전해져요.",
          ],
        },
      },
      {
        q: "길게 쓴 설명을 목록으로 바꿀 수 있나요?",
        a: {
          type: "steps",
          intro: "네, 설명 칸 아래에서 목록 모양을 고르면 문장마다 한 줄로 나눠요.",
          steps: [
            "[정보]의 설명 칸에 글을 적어요.",
            "아래 목록 모양에서 [- 점]이나 [1. 번호]를 눌러요.",
            "마음에 안 들면 저장하기 전에 [원래 글로]를 눌러요.",
          ],
        },
      },
      {
        q: "기간 · 담당 · 설명이 안 보여요",
        a: {
          type: "fix",
          lead: "프로젝트 이름 줄 오른쪽 [상세] 화살표를 누르면 펼쳐져요.",
          paras: [
            "보드와 일정에서는 화면을 넓게 쓰려고 접어 두었어요.",
            "펼침 상태는 자료 · 보드 · 일정 탭마다 따로 기억해요.",
          ],
        },
      },
      {
        q: "보드를 저장하지 못했다고 나와요",
        a: {
          type: "fix",
          lead: "창을 닫지 말고 [다시 시도]를 눌러 주세요.",
          paras: [
            "계속 안 되면 기기의 저장 공간이 부족할 수 있어요. 공간을 비운 뒤 다시 눌러 주세요.",
          ],
          note: "안내가 사라지면 저장된 거예요.",
        },
      },
      {
        q: "보드를 한 번에 정리할 수 있어요?",
        a: {
          type: "steps",
          steps: [
            "보드에서 [편집하기]를 눌러 주세요.",
            "[자동 정리]에서 원하는 모양을 선택하세요.",
            "자료를 나눌 기준(작업물 · 종류 · 날짜 · 색감)을 선택하세요.",
            "결과를 확인하고 [적용]을 눌러 주세요. 되돌리려면 [취소]를 눌러요.",
          ],
          fold: "정리 방식 7가지 살펴보기",
          items: [
            { label: "갤러리", text: "전체를 둘러볼 때" },
            { label: "그리드", text: "시안을 비교할 때" },
            { label: "트리", text: "구조를 볼 때" },
            { label: "마인드맵", text: "아이디어를 이을 때" },
            { label: "콜라주", text: "무드보드를 만들 때" },
            { label: "헤링본", text: "색감과 분위기를 볼 때" },
            { label: "타임라인", text: "작업 과정을 볼 때" },
          ],
          note: "정리한 묶음은 다른 자료와 띄워서 아래 빈자리부터 놓여요. 직접 옮긴 자료 · 만든 구역은 그대로예요.",
        },
      },
      {
        q: "할 일은 어디에서 모아 봐요?",
        a: {
          type: "where",
          intro: "프로젝트의 [일정] 안 [할 일]에 있어요.",
          paras: [
            "하루 · 주 · 달 · 년으로 좁히고, 카테고리 · 우선순위 · 진행 상황별로 묶어 볼 수 있어요.",
            "달력이나 타임라인에 다녀와도 보던 기간 · 날짜 · 스크롤 위치가 그대로예요.",
            "‘자동’이 붙은 할 일은 담아 둔 시안과 최종본을 보고 리픽이 채운 거예요. [프로젝트 자료에서 자동으로 채우기]를 끄면 나오지 않아요.",
          ],
          path: ["프로젝트", "일정", "할 일"],
        },
      },
      {
        q: "진행 상태는 어떻게 바꿔요?",
        a: {
          type: "compare",
          intro:
            "프로젝트는 이름 옆이나 일정 탭 위, 할 일은 글 옆의 상태를 누르면 목록이 열려요. 할 일 상태를 바꾸면 프로젝트 상태도 가장 최근에 바꾼 것으로 맞춰져요. 프로젝트를 ‘완료’로 바꾸면 할 일도 모두 완료돼요.",
          items: [
            { label: "파란색", text: "하는 중" },
            { label: "주황색", text: "기다리는 중" },
            { label: "초록색", text: "완료" },
            { label: "미완성", text: "나중에 이어서 할 일" },
            { label: "미완성 마무리", text: "여기서 끝내는 일" },
          ],
        },
      },
      {
        q: "보드에서 자료가 안 보여요",
        a: {
          type: "steps",
          intro: "보드는 사방으로 넓어서 멀리 가면 자료가 안 보일 수 있어요.",
          steps: [
            "도구 막대 오른쪽의 둥근 버튼을 눌러요.",
            "[전체 보기]를 선택해요.",
          ],
          note: "컴퓨터에서는 Shift + 1을 눌러도 돼요. 폰에서는 도구를 접어야 그 버튼이 보여요.",
        },
      },
      {
        q: "보드를 이미지로 저장할 수 있어요?",
        a: {
          type: "steps",
          steps: [
            "보드 위쪽의 [이미지로 내보내기]를 눌러요.",
            "보드 전체나 지금 화면 중에서 골라 그림 파일로 받아요.",
          ],
        },
      },
    ],
  },
  {
    group: "문제가 생겼을 때",
    list: [
      // D207: 시험에서 실제로 난 오류 다섯 가지 (D205 · D203 · D204로 고친 뒤 기준)
      {
        q: "예시 프로젝트가 만들어지지 않아요",
        a: {
          type: "fix",
          lead: "인터넷 연결과 저장 공간을 확인하고 예시 카드를 다시 눌러 주세요.",
          paras: [
            "예시 그림 · 문서를 하나라도 못 받으면 아무것도 저장하지 않고 알려 줘요.",
            "만들다 멈추면 만들던 예시는 저절로 지워져요. 반쪽짜리 예시가 남지 않아요.",
            "시크릿 창에서는 사진을 저장할 수 없어 예시를 만들 수 없어요.",
          ],
        },
      },
      {
        q: "저장 공간이 부족하다고 나와요",
        a: {
          type: "fix",
          lead: "백업을 내려받은 뒤 안 쓰는 프로젝트나 큰 자료를 지워 주세요.",
          paras: [
            "자료는 이 브라우저 안에 저장돼서, 브라우저가 내준 만큼만 쓸 수 있어요.",
            "[프로젝트 백업]를 누르면 맨 아래에 지금 쓴 양과 남은 양이 보여요. 80%가 넘으면 빨갛게 바뀌어요.",
          ],
          path: ["화면 맨 위", "프로젝트 백업", "브라우저 저장 공간"],
        },
      },
      {
        q: "자료가 일부만 저장됐어요",
        a: {
          type: "fix",
          lead: "안내 창의 [못 담은 N개 다시 시도]를 누르면 빠진 것만 다시 담아요.",
          paras: [
            "여러 개를 담다가 몇 개가 안 되면, 나머지는 끝까지 담고 \"N개 중 M개만 담았어요\"와 못 담은 파일 이름 · 까닭을 알려 줘요.",
            "'사진으로 못 읽음'은 파일이 깨졌거나 사진이 아닌 경우예요. '저장 공간이 가득 참'이면 공간부터 비워 주세요.",
          ],
        },
      },
      {
        q: "프로젝트를 지웠는데 다시 나타나요",
        a: {
          type: "fix",
          lead: "[따라 해보기]나 소개 페이지의 예시 링크를 누르면 연습용 예시가 다시 만들어져요.",
          paras: [
            "내가 만든 프로젝트는 지우면 다시 생기지 않아요. 지운 뒤 5초 안에 [되돌리기]를 눌렀는지 확인해 보세요.",
            "예시를 만드는 중에 지우면 그 자리에서 멈추고 남은 것까지 치워요.",
            "그래도 다시 보이면 새로고침한 뒤 다시 삭제해 주세요. 삭제에 실패하면 안내가 떠요.",
          ],
        },
      },
      {
        q: "같은 오류가 계속 나요",
        a: {
          type: "fix",
          lead: "화면을 새로고침하거나, 열려 있는 다른 리픽 탭을 닫고 다시 해 보세요.",
          paras: [
            "같은 일이 두 번 실패하면 안내 창에도 이 방법이 같이 나와요.",
            "그래도 안 되면 [의견 보내기]에 화면 캡처를 붙여 알려 주세요.",
          ],
        },
      },
      {
        q: "수정 요청이 일정에 표시되지 않아요",
        a: {
          type: "fix",
          lead: "일정 탭 › 오른쪽 위 [할 일]에서 보여요. 달력 · 타임라인 화면에는 나오지 않아요.",
          paras: [
            "시안 · 최종본 노트에 적은 수정 요청이 그 자료의 작업(카테고리) 아래에 나와요. 날짜는 기한, 기한이 없으면 받은 날이에요.",
            "자료에 작업이 정해져 있지 않으면 '카테고리 없음' 묶음에 나와요.",
            "줄 옆 노란 태그를 누르면 그 노트로 가요. 여기서 ✓하거나 고치면 노트에도 같이 바뀌어요.",
          ],
          path: ["프로젝트", "일정", "할 일"],
        },
      },
      // D241 · D242: 내 프로젝트가 없을 때 홈에서 바로 만들기 · 먼저 둘러보기
      {
        q: "처음인데 어디서부터 시작해요?",
        a: {
          type: "steps",
          intro: "내 프로젝트가 아직 없으면 홈 첫 화면에서 바로 시작해요.",
          steps: [
            "왼쪽 칸에 프로젝트 이름을 적어요. 링크 · 이미지 · 문서는 지금 넣어도, 나중에 넣어도 돼요.",
            "[만들기]를 누르면 내 프로젝트가 생기고 그 화면으로 가요.",
            "처음에는 예시 3개가 켜져 있어요. 다른 예시는 오른쪽 [먼저 둘러보기]에서 눌러요. 누른 예시는 '보고 있는 예시'로 내려가고, 화면 아래 '예시 프로젝트 미리보기'에 그대로 보여요.",
            "✕를 누르면 다시 위로 올라가요. 지우는 게 아니라 홈에서만 안 보이게 하는 거예요.",
          ],
          paras: [
            "내 프로젝트를 하나 만들면 이 칸은 사라지고, 다음부터는 [＋ 새 프로젝트]로 만들어요. 첫 프로젝트를 만들고 홈에 오면 예시를 정리할지 한 번만 물어봐요.",
            "내 프로젝트를 모두 지우면 이 칸이 다시 나와요. 이때 둘러보기는 접힌 한 줄로 보이고, [펼치기]를 누르면 열려요.",
          ],
        },
      },
      {
        q: "리픽 소개 페이지는 어디서 봐요?",
        a: {
          type: "steps",
          steps: [
            "오른쪽 아래 둥근 R 버튼을 눌러요.",
            "맨 위 [리픽 소개]를 눌러요.",
          ],
          paras: [
            "소개 페이지에서 따라 해보기나 활용 예시를 누르면 리픽에서 바로 따라 해 봐요.",
            "왼쪽 아래 [리픽 소개로 돌아가기]로 누르던 자리로 돌아와요.",
          ],
        },
      },
      {
        q: "쓰는 방법을 직접 따라 해 볼 수 있어요?",
        a: {
          type: "where",
          intro:
            "네. [따라 해보기]의 ‘직접 따라 해 보세요’에서 해 보고 싶은 것만 골라요.",
          paras: [
            "화면이 어두워지고 누를 곳만 밝게 보여요. 예시 프로젝트에서 하니 내 자료는 그대로예요.",
            "시작하면 걸어 둔 검색어 · 필터가 풀려요. 누를 곳이 메뉴 안에 있으면 메뉴부터 밝게 보여 줘요.",
            "그만하려면 [건너뛰기]를 누르세요.",
          ],
          path: ["R 버튼", "따라 해보기"],
        },
      },
      {
        q: "실수로 지웠어요",
        a: {
          type: "caution",
          alert: "지운 뒤 5초 안에 아래에 뜨는 [되돌리기]를 누르세요.",
          paras: [
            "자료 · 프로젝트 · 일정 · 의견 · 색 팔레트 · 적어 둔 변경 사항 모두 같아요.",
            "5초가 지났다면 받아 둔 백업 파일을 [백업 불러오기]로 열어 되살려요.",
          ],
          path: ["홈", "백업 불러오기"],
        },
      },
      {
        q: "모두 지우고 처음 상태로 되돌리고 싶어요",
        a: {
          type: "caution",
          alert: "이 브라우저의 리픽이 모두 지워지고 되돌릴 수 없어요. 먼저 백업해 두세요.",
          paras: [
            "[프로젝트 백업] 메뉴 맨 아래 [처음 상태로 초기화]를 누르고, 칸에 ‘초기화’라고 적은 뒤 [모두 지우고 처음으로]를 눌러요.",
            "프로젝트 · 자료 · 보드 · 일정 · 예시 · 설정이 모두 지워지고 처음 들어온 화면이 나와요.",
            "다시 쓰려면 받아 둔 백업 파일을 [백업 불러오기]로 열어요. 백업이 없으면 되살릴 수 없어요.",
          ],
          path: ["홈", "프로젝트 백업", "처음 상태로 초기화"],
        },
      },
      {
        q: "백업을 불러오면 지금 자료는 어떻게 돼요?",
        a: {
          type: "compare",
          intro: "지금 자료는 지워지지 않아요.",
          items: [
            { label: "합치기", text: "없는 것만 더해요" },
            {
              label: "복사본으로 열기",
              text: "프로젝트만 받은 파일을 따로 열어요",
            },
          ],
        },
      },
      {
        q: "시크릿 창에서 저장이 안 돼요",
        a: {
          type: "fix",
          lead: "보통 창에서 열어 주세요.",
          paras: [
            "시크릿(개인정보 보호) 창에서는 사진과 파일을 저장하지 못할 수 있어요.",
          ],
        },
      },
    ],
  },
];

/** 검색 · 다른 곳에서 쓰는 답 글 (모든 칸을 이어 붙여요) */
function faqText(a: FaqAnswer): string {
  return [
    a.lead,
    a.alert,
    a.intro,
    ...(a.items ?? []).map((x) => `${x.label} ${x.text}`),
    ...(a.steps ?? []),
    ...(a.sections ?? []).flatMap((x) => [x.title, ...x.lines]),
    ...(a.paras ?? []),
    (a.path ?? []).join(" "),
    a.note,
  ]
    .filter(Boolean)
    .join(" ");
}

/** 글 속 버튼 이름을 실제 화면 버튼처럼 보여 줘요 (D190): [프로젝트 백업] → 단추, (⋮) · [⋮] → 더보기 단추. 누르는 버튼은 아니에요 */
/**
 * 답 속 [버튼 이름] 단추 (D190). 실제 화면 버튼의 아이콘 · 이름은 그대로, 모양은 FAQ 전용 작은 단추 하나로 통일해요.
 * 누르는 버튼이 아니라서 그림자 · 색 채움 없이: 높이 24 · 좌우 6 · 아이콘 14 · 글자 13 · 모서리 6 · 테두리 #DCE2E9 · 흰 바탕.
 * 아이콘과 글자는 늘 세로 가운데(items-center).
 */
type ToolName = "select" | "pen" | "eraser" | "shape" | "image";
const CHIP_ICON: Record<
  string,
  IconName | { tool: ToolName } | "starOff" | "starYellow"
> = {
  "프로젝트 백업": "box",
  "백업 불러오기": "inbox",
  "이미지로 내보내기": "image",
  "자동 정리": "tidy",
  정보: "info",
  보드: "board",
  일정: "cal",
  "할 일": "select",
  "묶음 보기": "book",
  전체: "all",
  편집하기: "edit",
  이동: "move",
  복사: "copy",
  제외: "out",
  삭제: "trash",
  "프로젝트 선택해서 백업": "folder",
  "따라 해보기": "read",
  선택: { tool: "select" },
  펜: { tool: "pen" },
  지우개: { tool: "eraser" },
  도형: { tool: "shape" },
  넣기: { tool: "image" },
  "☆ 확정하기": "starOff",
  "★ 확정본": "starYellow",
};
const CHIP =
  "inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-[6px] border border-[#DCE2E9] bg-white px-1.5 align-middle text-[13px] font-medium leading-none text-ink [&_svg]:h-3.5 [&_svg]:w-3.5";
function RealChip({ label }: { label: string }) {
  const ic = CHIP_ICON[label];
  const name = label.replace(/^[☆★]\s*/, "");
  return (
    <span className={CHIP}>
      {ic === "starOff" && (
        <span className="flex text-neutral-500">
          <Icon name="star" />
        </span>
      )}
      {ic === "starYellow" && (
        <span className="flex text-[#E0A800]">
          <Icon name="starOn" />
        </span>
      )}
      {typeof ic === "object" && (
        <span className="flex">
          <ToolGlyph name={ic.tool} />
        </span>
      )}
      {typeof ic === "string" && ic !== "starOff" && ic !== "starYellow" && (
        <Icon name={ic as IconName} />
      )}
      {name}
    </span>
  );
}

function Dots({ children }: { children: string }) {
  // [버튼] 뒤에 붙은 조사(를 · 에서 · 로 …)까지 한 묶음으로 잡아 줄이 갈라지지 않게 해요
  const parts = children.split(/(\s?[([]⋮[)\]]|\[[^\]]+\][^\s,.·]*)/);
  return (
    <>
      {parts.map((x, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{x}</Fragment>;
        if (x.includes("⋮"))
          return (
            <span
              key={i}
              role="img"
              aria-label="더보기 버튼"
              className="ml-2 mr-0.5 inline-flex h-6 w-6 items-center justify-center rounded-[6px] border border-[#DCE2E9] bg-white align-middle text-ink"
            >
              <svg
                aria-hidden
                viewBox="0 0 16 16"
                className="h-3.5 w-3.5"
                fill="currentColor"
              >
                <circle cx="8" cy="3.4" r="1.5" />
                <circle cx="8" cy="8" r="1.5" />
                <circle cx="8" cy="12.6" r="1.5" />
              </svg>
            </span>
          );
        const m = x.match(/^\[([^\]]+)\](.*)$/)!;
        return (
          <span
            key={i}
            className="inline-flex items-center whitespace-nowrap align-middle"
          >
            <RealChip label={m[1]} />
            {m[2]}
          </span>
        );
      })}
    </>
  );
}

/** 답 공통 부품 (D190): 본문 14px · 행간 1.6 · #414B59 · 낱말 중간에서 줄 바꾸지 않아요 */
function FaqAnswerView({ a }: { a: FaqAnswer }) {
  const items = a.items?.length ? (
    <dl className="grid grid-cols-[minmax(5.5rem,auto)_1fr] gap-x-3 gap-y-2">
      {a.items.map((x) => (
        <Fragment key={x.label}>
          <dt className="flex items-center gap-1.5 font-semibold text-ink">
            {x.icon && (
              <span className="flex text-ink">
                <Icon name={x.icon} />
              </span>
            )}
            <Dots>{x.label}</Dots>
          </dt>
          <dd className="self-center">
            <Dots>{x.text}</Dots>
          </dd>
        </Fragment>
      ))}
    </dl>
  ) : null;
  const folded =
    items && a.fold ? (
      <details className="group/fold">
        <summary className="flex w-fit cursor-pointer list-none items-center gap-1 text-[13px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
          {a.fold}
          <span className="flex transition-transform group-open/fold:rotate-180">
            <Icon name="down" />
          </span>
        </summary>
        <div className="mt-2">{items}</div>
      </details>
    ) : (
      items
    );
  const steps = a.steps?.length ? (
    <ol className="flex flex-col gap-2">
      {a.steps.map((x, i) => (
        <li key={i} className="flex gap-2.5">
          <span className="shrink-0 font-semibold tabular-nums text-ink">
            {String(i + 1).padStart(2, "0")}
          </span>
          <span>
            <Dots>{x}</Dots>
          </span>
        </li>
      ))}
    </ol>
  ) : null;
  const tail = a.path?.length || a.note;
  return (
    <div className="flex flex-col gap-3 text-[14px] leading-[1.6] tracking-[-0.02em] text-[#414B59] break-keep [overflow-wrap:anywhere] [text-wrap:pretty]">
      {a.alert && (
        <p className="flex items-center gap-2 rounded-lg bg-[#FFF4CC] px-3 py-2 font-semibold text-[#6B4E00]">
          <span className="flex shrink-0">
            <Icon name="clock" />
          </span>
          <span>
            <Dots>{a.alert}</Dots>
          </span>
        </p>
      )}
      {a.lead && (
        <p className="font-semibold text-ink">
          <Dots>{a.lead}</Dots>
        </p>
      )}
      {a.intro && (
        <p>
          <Dots>{a.intro}</Dots>
        </p>
      )}
      {a.type === "steps" ? (
        <>
          {steps}
          {folded}
        </>
      ) : (
        <>
          {folded}
          {steps}
        </>
      )}
      {a.sections?.map((x) => (
        <div key={x.title} className="flex flex-col gap-1">
          <p className="text-[13px] font-semibold text-ink">{x.title}</p>
          {x.lines.map((l) => (
            <p key={l}>
              <Dots>{l}</Dots>
            </p>
          ))}
        </div>
      ))}
      {a.paras?.map((x) => (
        <p key={x}>
          <Dots>{x}</Dots>
        </p>
      ))}
      {tail && (
        <div className="flex flex-col gap-2 border-t border-[#E1E6ED] pt-3">
          {a.path?.length ? (
            <p
              className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] font-semibold text-ink"
              aria-label={`위치: ${a.path.join(" > ")}`}
            >
              {a.path.map((x, i) => (
                <Fragment key={x}>
                  {i > 0 && (
                    <span aria-hidden className="text-neutral-500">
                      <Icon name="next" />
                    </span>
                  )}
                  <span>
                    <Dots>{x}</Dots>
                  </span>
                </Fragment>
              ))}
            </p>
          ) : null}
          {a.note && (
            <p className="text-[13px] text-neutral-500">
              <Dots>{a.note}</Dots>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const TABS: { tab: HelpTab; label: string; icon: RepickIconName }[] = [
  { tab: "usage", label: "이용 안내", icon: "info" }, // 이용 안내를 맨 앞에 (사용자 요청)
  { tab: "guide", label: "따라 해보기", icon: "guide" },
  { tab: "faq", label: "자주 묻는 질문", icon: "faq" },
  { tab: "contact", label: "의견 보내기", icon: "contact" },
];

/** 💾 자료는 이 브라우저에만 저장돼요 — 백업 · 보관 · 불러오기 따라 하기 (사용 방법 · 자주 묻는 질문) */
const KEEP = [
  ["keep-backup", "프로젝트 백업"],
  ["keep-one", "파일 보관"],
  ["keep-restore", "불러오기"],
] as const;
function BackupCard({
  done,
  onTour,
  compact,
}: {
  done: string[];
  onTour: (t: Tour) => void;
  compact?: boolean;
}) {
  const first = TOURS.find((t) => t.id === "keep-backup");
  const next = KEEP.find(([id]) => !done.includes(id))?.[0]; // 아직 안 해 본 첫 단계만 노랑
  return (
    <section
      aria-label="자료는 이 브라우저에만 저장돼요"
      className="mt-2 rounded-xl bg-[#F2F5F9] p-4 ring-1 ring-[#DCE3EC]"
    >
      <h4 className="flex items-center gap-2 text-sm font-semibold text-neutral-900">
        <RepickIcon name="archive" accent size={20} />
        자료는 이 브라우저에만 저장돼요
      </h4>
      <p className="mt-1 text-xs leading-relaxed text-neutral-600">
        기기를 바꾸거나 브라우저 데이터를 지우기 전에 백업 파일을 내려받아
        보관하세요.
      </p>
      {compact ? (
        first && (
          <button
            type="button"
            onClick={() => onTour(first)}
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#1E2B45] hover:underline"
          >
            백업 방법 따라 하기 <Icon name="next" />
          </button>
        )
      ) : (
        <ol className="mt-3 flex flex-col divide-y divide-[#DCE3EC] rounded-lg bg-white ring-1 ring-[#DCE3EC]">
          {KEEP.map(([id, name], i) => {
            const t = TOURS.find((x) => x.id === id);
            const ok = done.includes(id);
            return (
              <li key={id}>
                <button
                  type="button"
                  disabled={!t}
                  onClick={() => t && onTour(t)}
                  className={`group/tour flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm hover:bg-neutral-50 ${ok ? "text-neutral-600 hover:text-neutral-900" : ""}`}
                >
                  <span
                    aria-hidden
                    className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] font-semibold ${ok ? "bg-emerald-600 text-white" : id === next ? "bg-[#F5B91F] text-neutral-900" : "bg-[#E6EBF2] text-neutral-600"}`}
                  >
                    {ok ? "✓" : `0${i + 1}`}
                  </span>
                  <span className="min-w-0 flex-1">
                    {name}
                    {ok && <span className="sr-only"> (해 봤어요)</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-0.5 text-xs font-medium text-[#1E2B45]">
                    {ok ? (
                      <span className="text-neutral-500 group-hover/tour:text-[#1E2B45]">
                        다시 하기
                      </span>
                    ) : (
                      `${t && t.steps.length > 1 ? `${t.steps.length}단계 ` : ""}따라 하기`
                    )}{" "}
                    <Icon name="next" />
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** 💬 1:1 문의 (D189): J1 준비 중 → J2 문의 남기기 → J3 접수 완료 */
/** 칸 아래 오류 문구 (D189): 13px · #C93636 · 칸과 6px · 14px 동그라미 느낌표 · 4px */
function FieldError({ id, text }: { id: string; text: string }) {
  if (!text) return null;
  return (
    <p
      id={id}
      role="alert"
      className="mt-1.5 flex items-start gap-1 text-[13px] leading-snug text-[#C93636]"
    >
      <svg
        aria-hidden
        viewBox="0 0 14 14"
        className="mt-[2px] h-3.5 w-3.5 shrink-0"
      >
        <circle cx="7" cy="7" r="7" fill="currentColor" />
        <path
          d="M7 3.6v4.2"
          stroke="#fff"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="7" cy="10.2" r="0.85" fill="#fff" />
      </svg>
      {text}
    </p>
  );
}

function Contact({
  onFaq,
  onClose,
}: {
  onFaq: () => void;
  onClose: () => void;
}) {
  const [kind, setKind] = useState("");
  const [mail, setMail] = useState("");
  const [body, setBody] = useState("");
  const [state, setState] = useState<"write" | "busy" | "sent" | "fail">(
    "write",
  );
  // 미리보기 주소: ?ask=form → J2 문의 남기기, ?ask=sent → J3 접수 완료 (받는 곳이 없으면 보내기는 실패로 끝나요)
  const ask =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("ask")
      : null;
  const preview = ask === "form" || ask === "sent";
  // 검사 시점 (D189): 쓰는 중엔 말하지 않고, 칸을 벗어날 때 · [문의 보내기] 때 검사. 한 번 틀린 뒤엔 고치는 대로 다시 보고 맞으면 바로 지워요
  const [seen, setSeen] = useState<Record<"kind" | "mail" | "body", boolean>>({
    kind: false,
    mail: false,
    body: false,
  });
  const mailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail.trim());
  const errs = {
    kind: kind ? "" : "문의 유형을 선택해 주세요.",
    mail: !mail.trim()
      ? "답변받을 이메일을 입력해 주세요."
      : mailOk
        ? ""
        : "올바른 이메일 주소를 입력해 주세요. 예) name@example.com",
    body: body.trim() ? "" : "문의 내용을 입력해 주세요.",
  };
  const show = (k: keyof typeof errs) => (seen[k] ? errs[k] : "");
  const [shots, setShots] = useState<Shot[]>([]);
  const [shotErr, setShotErr] = useState("");
  const [over, setOver] = useState(false);
  const addShots = async (list: File[]) => {
    if (!list.length) return;
    const room = SHOT_MAX - shots.length;
    let err = "";
    const okFiles = list.filter((f) => {
      if (!SHOT_TYPES.includes(f.type))
        return ((err = "JPG, PNG, WEBP 이미지만 첨부할 수 있어요."), false);
      if (f.size > SHOT_MB * 1024 * 1024)
        return (
          (err = `장당 ${SHOT_MB}MB 이하 이미지만 첨부할 수 있어요.`),
          false
        );
      return true;
    });
    if (okFiles.length > room)
      err = `이미지는 최대 ${SHOT_MAX}장까지 첨부할 수 있어요.`;
    setShotErr(err);
    const take = okFiles.slice(0, Math.max(0, room));
    const made = await Promise.all(
      take.map(async (f) => {
        const file = await cleanShot(f);
        return {
          id: Math.random().toString(36).slice(2),
          file,
          url: URL.createObjectURL(file),
        };
      }),
    );
    if (made.length) setShots((v) => [...v, ...made].slice(0, SHOT_MAX));
  };
  const dropShot = (id: string) => {
    setShots((v) => {
      const gone = v.find((x) => x.id === id);
      if (gone) URL.revokeObjectURL(gone.url);
      return v.filter((x) => x.id !== id);
    });
    setShotErr("");
  };
  // Ctrl+V 로 캡처한 화면을 바로 붙여요 (문의 쓰는 화면이 열려 있을 때만)
  const addRef = useRef(addShots);
  useEffect(() => {
    addRef.current = addShots;
  });
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter((f) =>
        f.type.startsWith("image/"),
      );
      if (!files.length) return;
      e.preventDefault();
      void addRef.current(files);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);
  const urls = useRef<string[]>([]);
  useEffect(() => {
    urls.current = shots.map((x) => x.url);
  }, [shots]);
  useEffect(
    () => () => urls.current.forEach((u) => URL.revokeObjectURL(u)),
    [],
  );
  const ready = !errs.kind && !errs.mail && !errs.body && state !== "busy";
  // 입력 칸 (D189): 높이 44 · 모서리 10 · 테두리 기본 #D9DEE5 → 쓰는 중 #294F85 → 오류 #DC4646
  const field = (bad: boolean) =>
    `w-full rounded-[10px] border bg-white px-3.5 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 ${bad ? "border-[#DC4646]" : "border-[#D9DEE5] focus:border-[#294F85]"}`;

  if (state === "sent" || ask === "sent") {
    return (
      <div className="flex flex-col items-center px-2 pt-6 text-center">
        <RepickIcon name="complete" tile size={56} />
        <h3 className="mt-5 text-lg font-bold text-neutral-900">
          문의를 접수했어요
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-neutral-500">
          남겨 주신 내용을 순서대로 확인할게요.
          <br />
          답변은 입력하신 이메일로 보내드려요.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="mt-6 h-11 w-full rounded-[10px] bg-ink text-sm font-medium text-white hover:bg-ink-soft"
        >
          닫기
        </button>
      </div>
    );
  }
  if (!CONTACT_SEND_URL && !CONTACT_FORM_URL && !preview) {
    return (
      <div className="flex flex-col items-center px-2 pt-6 text-center">
        <RepickIcon name="contact" tile size={56} />
        <h3 className="mt-5 text-lg font-bold text-neutral-900">
          의견 보내기를 준비하고 있어요
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-neutral-500">
          지금은 문의를 보낼 수 없어요.
          <br />
          궁금한 점은 자주 묻는 질문에서 먼저 확인해 보세요.
        </p>
        <button
          type="button"
          onClick={onFaq}
          className="mt-6 flex h-11 w-full items-center justify-center gap-1 rounded-[10px] bg-[#F2F5F9] text-sm font-semibold text-ink hover:bg-[#E8EDF4]"
        >
          자주 묻는 질문 보기 <Icon name="next" />
        </button>
      </div>
    );
  }
  if (!CONTACT_SEND_URL && CONTACT_FORM_URL && !preview) {
    return (
      <div className="flex flex-col items-center px-2 pt-6 text-center">
        <RepickIcon name="contact" tile size={56} />
        <h3 className="mt-5 text-lg font-bold text-neutral-900">의견 보내기</h3>
        <p className="mt-2 text-sm leading-relaxed text-neutral-500">
          불편한 점, 오류, 바라는 기능을 알려 주세요.
          <br />
          답장이 필요하면 이메일을 함께 남겨 주세요.
        </p>
        <a
          href={CONTACT_FORM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 flex h-11 w-full items-center justify-center rounded-[10px] bg-ink text-sm font-medium text-white hover:bg-ink-soft"
        >
          의견 폼 열기 ↗
        </a>
      </div>
    );
  }
  const send = async () => {
    if (state === "busy") return;
    if (!ready) {
      setSeen({ kind: true, mail: true, body: true });
      const first = (["kind", "mail", "body"] as const).find((k) => errs[k]);
      if (first) document.getElementById(`ask-${first}`)?.focus();
      return;
    }
    if (!CONTACT_SEND_URL) return setState("fail");
    setState("busy");
    try {
      const res = await fetch(CONTACT_SEND_URL, {
        method: "POST",
        body: (() => {
          const f = new FormData();
          f.append("kind", kind);
          f.append("email", mail.trim());
          f.append("body", body.trim());
          shots.forEach((x, i) =>
            f.append(
              "images",
              x.file,
              `image-${i + 1}.${x.file.type.split("/")[1] ?? "png"}`,
            ),
          );
          return f;
        })(),
      });
      setState(res.ok ? "sent" : "fail");
    } catch {
      setState("fail");
    }
  };
  return (
    <form
      className="flex flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <h3 className="text-xl font-bold text-neutral-900">문의 남기기</h3>
      <p className="mt-1.5 text-sm text-neutral-500">
        접수 순서대로 확인한 뒤 이메일로 답변드려요.
      </p>
      <label
        className="mt-6 text-sm font-semibold text-neutral-900"
        htmlFor="ask-kind"
      >
        문의 유형
      </label>
      <div className="relative mt-2">
        <select
          id="ask-kind"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          onBlur={() => setSeen((v) => ({ ...v, kind: true }))}
          aria-invalid={!!show("kind")}
          aria-describedby="ask-kind-err"
          className={`${field(!!show("kind"))} h-11 appearance-none pr-9 ${kind ? "" : "!text-neutral-500"}`}
        >
          <option value="" disabled hidden>
            문의 유형을 선택해 주세요
          </option>
          {ASK_KINDS.map((k) => (
            <option key={k} value={k} className="text-neutral-900">
              {k}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-500">
          <Icon name="down" />
        </span>
      </div>
      <FieldError id="ask-kind-err" text={show("kind")} />
      <label
        className="mt-5 text-sm font-semibold text-neutral-900"
        htmlFor="ask-mail"
      >
        답변받을 이메일
      </label>
      <input
        id="ask-mail"
        type="email"
        value={mail}
        onChange={(e) => setMail(e.target.value)}
        onBlur={() => setSeen((v) => ({ ...v, mail: !!mail.trim() || v.mail }))}
        placeholder="name@example.com"
        aria-invalid={!!show("mail")}
        aria-describedby="ask-mail-err"
        className={`${field(!!show("mail"))} mt-2 h-11`}
      />
      <FieldError id="ask-mail-err" text={show("mail")} />
      <label
        className="mt-5 text-sm font-semibold text-neutral-900"
        htmlFor="ask-body"
      >
        문의 내용
      </label>
      <div className="relative mt-2">
        <textarea
          id="ask-body"
          value={body}
          maxLength={ASK_MAX}
          onChange={(e) => setBody(e.target.value)}
          onBlur={() =>
            setSeen((v) => ({ ...v, body: !!body.trim() || v.body }))
          }
          placeholder="궁금한 점이나 불편했던 상황을 적어 주세요."
          aria-invalid={!!show("body")}
          aria-describedby="ask-body-err"
          className={`${field(!!show("body"))} h-28 resize-none py-3 pb-7`}
        />
        <span className="pointer-events-none absolute bottom-2.5 right-3.5 text-xs text-neutral-500">
          {body.length.toLocaleString()} / {ASK_MAX.toLocaleString()}
        </span>
      </div>
      <FieldError id="ask-body-err" text={show("body")} />
      <div className="mt-5 flex items-baseline justify-between">
        <p className="text-sm font-semibold text-neutral-900">
          이미지 첨부{" "}
          <span className="ml-1 text-xs font-normal text-neutral-500">
            선택
          </span>
        </p>
        <span className="text-xs font-semibold text-ink">
          {shots.length} / {SHOT_MAX}
        </span>
      </div>
      <input
        id="ask-shot"
        type="file"
        accept={SHOT_TYPES.join(",")}
        multiple
        className="sr-only"
        onChange={(e) => {
          void addShots([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      <div
        className="mt-2"
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void addShots([...e.dataTransfer.files]);
        }}
      >
        {shots.length === 0 ? (
          <label
            htmlFor="ask-shot"
            className={`flex h-[4.5rem] cursor-pointer flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed text-center ${over ? "border-[#294F85] bg-[#E8EDF4]" : "border-[#B9C3D3] bg-[#F2F5F9] hover:bg-[#E8EDF4]"}`}
          >
            <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              <Icon name="image" /> 이미지 선택
            </span>
            <span className="text-xs text-neutral-500">
              여기로 끌어오거나 Ctrl+V로 붙여넣으세요.
            </span>
          </label>
        ) : (
          <ul className="grid grid-cols-3 gap-2">
            {shots.map((x, i) => (
              <li
                key={x.id}
                className="relative aspect-[4/3] overflow-hidden rounded-[10px] border border-[#D9DEE5] bg-neutral-50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={x.url}
                  alt={`첨부 이미지 ${i + 1}`}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => dropShot(x.id)}
                  aria-label={`첨부 이미지 ${i + 1} 빼기`}
                  className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-neutral-900/75 text-white hover:bg-neutral-900"
                >
                  <svg
                    aria-hidden
                    viewBox="0 0 12 12"
                    className="h-2.5 w-2.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  >
                    <path d="M2 2l8 8M10 2l-8 8" />
                  </svg>
                </button>
              </li>
            ))}
            {shots.length < SHOT_MAX && (
              <li>
                <label
                  htmlFor="ask-shot"
                  className={`flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[10px] border border-dashed text-xs font-medium text-ink ${over ? "border-[#294F85] bg-[#E8EDF4]" : "border-[#B9C3D3] bg-[#F2F5F9] hover:bg-[#E8EDF4]"}`}
                >
                  <span className="text-xl leading-none">+</span>
                  이미지 추가
                </label>
              </li>
            )}
          </ul>
        )}
      </div>
      <FieldError id="ask-shot-err" text={shotErr} />
      <p className="mt-2 text-xs text-neutral-500">
        JPG, PNG, WEBP · 최대 {SHOT_MAX}장 · 장당 {SHOT_MB}MB 이하
      </p>
      <p className="mt-1 text-xs text-neutral-500">
        개인정보가 보이는 부분은 가린 뒤 첨부해 주세요.
      </p>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-neutral-500">
        <Icon name="lock" /> 입력한 내용과 첨부한 이미지만 전송돼요.
      </p>
      {state === "fail" && (
        <p role="alert" className="mt-2 text-xs text-red-600">
          보내지 못했어요. 잠시 뒤 다시 보내 주세요.
        </p>
      )}
      <button
        type="submit"
        disabled={state === "busy"}
        className={`mt-4 h-11 rounded-[10px] text-sm font-medium ${ready ? "bg-ink text-white hover:bg-ink-soft" : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"} disabled:opacity-60`}
      >
        {state === "busy" ? "보내는 중…" : "문의 보내기"}
      </button>
    </form>
  );
}

/** 💬 자주 묻는 질문 (05_ideas 13-1): L1 검색 · 먼저 확인해 보세요 · 주제별로 찾기 → 주제 화면 */
function FaqView({
  done,
  onTour,
  onContact,
}: {
  done: string[];
  onTour: (t: Tour) => void;
  onContact: () => void;
}) {
  const [q, setQ] = useState("");
  const [topic, setTopic] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const all = FAQ.flatMap((g) => g.list);
  const answer = (question: string) => all.find((f) => f.q === question)?.a;
  const term = q.trim().toLowerCase();
  const cho = toChosung(term);
  const hits = term
    ? all.filter((f) => {
        const t = `${f.q} ${faqText(f.a)}`.toLowerCase();
        const flat = (x: string) => x.replace(/\s+/g, ""); // "저장공간" · "저장 공간" 둘 다 (D216)
        return (
          t.includes(term) || flat(t).includes(flat(term)) || (cho === term && toChosung(f.q).includes(cho))
        );
      })
    : [];
  const cur = FAQ_TOPICS.find((t) => t.id === topic);
  const qa = (label: string, question: string, key: string, boxed = false) => {
    const ans = answer(question);
    return (
      <details
        key={key}
        name="faq"
        className={`group ${boxed ? "" : "open:rounded-xl open:bg-[#F2F5F9]"}`}
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-3 text-sm text-neutral-800 group-open:font-semibold group-open:text-ink [&::-webkit-details-marker]:hidden">
          {label}
          <span
            aria-hidden
            className="shrink-0 text-neutral-500 transition-transform group-open:rotate-180 group-open:text-ink"
          >
            <Icon name="down" />
          </span>
        </summary>
        <div className="px-3.5 pb-4">{ans && <FaqAnswerView a={ans} />}</div>
      </details>
    );
  };
  return (
    <div className="flex flex-col">
      <label className="flex h-11 items-center gap-2.5 rounded-[10px] border border-[#D9DEE5] px-3.5 focus-within:border-[#294F85]">
        <span className="text-neutral-500">
          <Icon name="search" />
        </span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="질문 검색   예) 백업, 삭제, 보드"
          aria-label="질문 검색"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400"
        />
      </label>

      {term ? (
        <section aria-label="검색 결과" className="mt-6">
          <h3 className="text-base font-bold text-neutral-900">
            검색 결과{" "}
            <span className="font-medium text-ink">{hits.length}</span>
          </h3>
          {hits.length ? (
            <div className="mt-3 flex flex-col divide-y divide-[#E6EAF0]">
              {hits.map((f) => qa(f.q, f.q, `s-${f.q}`))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-neutral-500">
              ‘{q.trim()}’에 맞는 질문이 없어요. 아래 의견 보내기로 남겨 주세요.
            </p>
          )}
        </section>
      ) : cur ? (
        <section aria-label={cur.label} className="mt-5">
          <button
            type="button"
            onClick={() => setTopic(null)}
            className="flex items-center gap-1 text-sm font-medium text-ink hover:underline"
          >
            <Icon name="prev" /> 전체 질문
          </button>
          <h3 className="mt-4 text-lg font-bold text-neutral-900">
            {cur.label}
          </h3>
          {cur.id === "keep" && (
            <BackupCard compact done={done} onTour={onTour} />
          )}
          <div className="mt-3 flex flex-col divide-y divide-[#E6EAF0]">
            {cur.qs.map((x) => qa(x, x, `t-${x}`))}
            {cur.more && more && cur.more.qs.map((x) => qa(x, x, `m-${x}`))}
          </div>
          {cur.more && (
            <button
              type="button"
              aria-expanded={more}
              onClick={() => setMore((v) => !v)}
              className="mt-1 flex items-center gap-1.5 px-3.5 py-3 text-sm font-medium text-ink hover:underline"
            >
              {more ? "접기" : `${cur.more.label} ${cur.more.qs.length}`}
              <span
                className={`transition-transform ${more ? "rotate-180" : ""}`}
              >
                <Icon name="down" />
              </span>
            </button>
          )}
        </section>
      ) : (
        <>
          <section aria-label="먼저 확인해 보세요" className="mt-7">
            <h3 className="text-base font-bold text-neutral-900">
              먼저 확인해 보세요
            </h3>
            <div className="mt-3 flex flex-col divide-y divide-[#E1E6ED] rounded-xl bg-[#F2F5F9] px-1">
              {FAQ_TOP.map((t) => qa(t.label, t.q, `top-${t.label}`, true))}
            </div>
          </section>
          <section aria-label="주제별로 찾기" className="mt-7">
            <h3 className="text-base font-bold text-neutral-900">
              주제별로 찾기
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {FAQ_TOPICS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTopic(t.id);
                    setMore(false);
                  }}
                  className="flex h-11 items-center gap-2.5 rounded-[10px] border border-[#D9DEE5] px-3 text-left text-sm text-neutral-800 hover:border-[#294F85] hover:bg-[#F7F9FC]"
                >
                  <span className="text-ink">
                    <RepickIcon name={t.icon} size={18} />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{t.label}</span>
                  <span className="text-neutral-500">
                    <Icon name="next" />
                  </span>
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      <div className="mt-7 flex items-center justify-between border-t border-neutral-100 pt-4 text-sm">
        <span className="text-neutral-500">찾는 답변이 없나요?</span>
        <button
          type="button"
          onClick={onContact}
          className="flex items-center gap-1 font-semibold text-ink hover:underline"
        >
          의견 보내기 <Icon name="next" />
        </button>
      </div>
    </div>
  );
}

function PlayMark() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-ink">
      <circle
        cx="8"
        cy="8"
        r="6.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path d="M6.6 5.6v4.8L10.4 8z" fill="currentColor" />
    </svg>
  );
}
function DoneMark() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className="h-4 w-4 shrink-0 text-emerald-600"
    >
      <circle
        cx="8"
        cy="8"
        r="6.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path
        d="M5.4 8.2l1.8 1.8 3.4-3.7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
const GROUP_ICON: Record<string, RepickIconName> = {
  add: "collect",
  find: "search",
  sort: "memo",
  project: "folder",
  board: "board",
};

/** 📖 사용 방법 = 직접 따라 해 보세요 (참고 M1~M4): 처음이라면 여기부터 · 기능별 살펴보기 · 자료 백업 및 복원 */
function TourList({
  done,
  onTour,
  backupOpen,
  onBackup,
}: {
  done: string[];
  onTour: (t: Tour) => void;
  backupOpen: boolean;
  onBackup: (v: boolean) => void;
}) {
  const ids = TOUR_GROUPS.flatMap((g) => g.ids);
  const n = ids.filter((id) => done.includes(id)).length;
  // 돌아온 자리 (연습 시작 전에 기억해 둔 것). 처음 그릴 때 한 번만 꺼내요
  const [back] = useState<TourSpot | null>(() => peekTourSpot());
  const [view] = useState(() => peekTourView());
  const was = back ?? view;
  const [first, setFirst] = useState(was ? was.first : n === 0);
  const [open, setOpen] = useState<string | null>(was ? was.group : null);
  const [flash, setFlash] = useState<string | null>(
    back ? back.id : null, // 완료 기록은 늦게 읽혀서, 강조는 그린 때 완료인지 다시 봐요
  );
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const sc = box.current?.closest<HTMLElement>(".overflow-y-auto");
    if (!back) {
      if (sc && view) sc.scrollTop = view.scroll;
      return;
    }
    clearTourSpot();
    if (sc) sc.scrollTop = back.scroll;
    const t = window.setTimeout(() => setFlash(null), 2400);
    return () => window.clearTimeout(t);
  }, [back, view]);
  // 펼침 · 스크롤을 계속 적어 둬요 (탭을 바꿔도 그대로)
  useEffect(() => {
    const sc = box.current?.closest<HTMLElement>(".overflow-y-auto");
    const save = () =>
      keepTourView({ group: open, first, scroll: sc?.scrollTop ?? 0 });
    save();
    sc?.addEventListener("scroll", save, { passive: true });
    return () => sc?.removeEventListener("scroll", save);
  }, [open, first]);
  const byId = (id: string) => TOURS.find((t) => t.id === id);
  const start = (t: Tour) => {
    const sc = box.current?.closest<HTMLElement>(".overflow-y-auto");
    keepTourSpot({ id: t.id, group: open, first, scroll: sc?.scrollTop ?? 0 });
    onTour(t);
  };
  const row = (id: string) => {
    const t = byId(id);
    if (!t) return null;
    const ok = done.includes(t.id);
    return (
      <li key={t.id}>
        <button
          type="button"
          onClick={() => start(t)}
          className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] transition-shadow ${flash === t.id && ok ? "ring-2 ring-emerald-500" : ""} ${ok ? "bg-emerald-50 text-neutral-800 hover:bg-emerald-100/70" : "bg-[#F2F5F9] text-neutral-800 hover:bg-[#E8EDF4]"}`}
        >
          {ok ? <DoneMark /> : <PlayMark />}
          <span className="min-w-0 flex-1">
            {t.name}
            {ok && <span className="sr-only"> (해 봤어요)</span>}
          </span>
          {ok ? (
            <span className="shrink-0 text-xs font-semibold text-emerald-700">
              다시 하기
            </span>
          ) : (
            <span className="shrink-0 text-xs text-neutral-500">
              {t.steps.length}단계
            </span>
          )}
          <span className="shrink-0 text-neutral-500">
            <Icon name="next" />
          </span>
        </button>
      </li>
    );
  };
  return (
    <section ref={box} aria-label="따라 해 보기" className="flex flex-col">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold text-neutral-900">
          직접 따라 해 보세요
        </h2>
        <span
          className={`shrink-0 text-xs font-semibold ${n ? "text-emerald-700" : "text-neutral-500"}`}
        >
          {n} / {ids.length} 완료
        </span>
      </div>
      <p className="mt-1 text-xs text-neutral-500">
        내 자료는 그대로 두고 예시 프로젝트에서 연습해 보세요.
      </p>

      <div className="mt-4 rounded-xl bg-[#F2F5F9]">
        <button
          type="button"
          aria-expanded={first}
          onClick={() => setFirst((v) => !v)}
          className="flex w-full items-center justify-between px-3.5 py-3 text-sm font-semibold text-ink"
        >
          처음이라면 여기부터
          <span
            className={`text-neutral-500 transition-transform ${first ? "rotate-180" : ""}`}
          >
            <Icon name="down" />
          </span>
        </button>
        {first && (
          <ul className="flex flex-col gap-1.5 px-2 pb-2">
            {TOUR_FIRST.map((id) => row(id))}
          </ul>
        )}
      </div>

      <h3 className="mt-6 text-sm font-bold text-neutral-900">
        기능별 살펴보기
      </h3>
      <div className="mt-1 flex flex-col divide-y divide-neutral-100">
        {TOUR_GROUPS.map((g) => {
          const on = open === g.id;
          const k = g.ids.filter((id) => done.includes(id)).length;
          return (
            <div key={g.id}>
              <button
                type="button"
                aria-expanded={on}
                onClick={() => {
                  setOpen(on ? null : g.id);
                  if (!on) setFirst(false); // 묶음을 고르면 추천은 접어요
                }}
                className="flex w-full items-center gap-2.5 py-3 text-left text-sm font-semibold text-neutral-900"
              >
                <span className="text-ink">
                  <RepickIcon name={GROUP_ICON[g.id]} size={18} />
                </span>
                <span className="flex-1">{g.label}</span>
                <span
                  className={`text-xs font-medium ${k ? "text-emerald-700" : "text-neutral-500"}`}
                >
                  {k} / {g.ids.length}
                </span>
                <span
                  className={`text-neutral-500 transition-transform ${on ? "rotate-180" : ""}`}
                >
                  <Icon name="down" />
                </span>
              </button>
              {on && (
                <ul className="flex flex-col gap-1.5 pb-3">
                  {g.ids.map((id) => row(id))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 rounded-xl border border-[#D9DEE5]">
        <button
          type="button"
          aria-expanded={backupOpen}
          onClick={() => onBackup(!backupOpen)}
          className="flex w-full items-center gap-3 px-3.5 py-3 text-left"
        >
          <span className="text-ink">
            <RepickIcon name="archive" size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-neutral-900">
              자료 백업 및 복원
            </span>
            <span className="block text-xs text-neutral-500">
              이 브라우저에 저장된 자료를 백업해 보세요.
            </span>
          </span>
          <span
            className={`text-neutral-500 transition-transform ${backupOpen ? "rotate-90" : ""}`}
          >
            <Icon name="next" />
          </span>
        </button>
        {backupOpen && (
          <div className="px-2 pb-2">
            <BackupCard done={done} onTour={onTour} />
          </div>
        )}
      </div>
    </section>
  );
}

export default function HelpDialog({
  tab,
  onTab,
  onClose,
  onTour,
}: {
  tab: HelpTab;
  onTab: (t: HelpTab) => void;
  onClose: () => void;
  /** 🧭 따라 하기 연습 시작 (D168) */
  onTour: (t: Tour) => void;
}) {
  const [step, setStep] = useState(0);
  const [done, setDone] = useState<string[]>([]);
  const [backupOpen, setBackupOpen] = useState(false);
  useEffect(() => {
    const go = () => {
      setBackupOpen(true);
      onTab("guide");
      window.setTimeout(
        () =>
          document
            .querySelector('[aria-label="자료는 이 브라우저에만 저장돼요"]')
            ?.scrollIntoView({ behavior: "smooth", block: "center" }),
        80,
      );
    };
    window.addEventListener(BACKUP_GUIDE, go);
    return () => window.removeEventListener(BACKUP_GUIDE, go);
  }, [onTab]);
  useEffect(() => {
    getDoneTours().then(setDone, () => {});
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const s = STEPS[step];
  const last = step === STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-[92] flex items-end justify-center bg-black/40 sm:items-center"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="리픽 도움말"
        onMouseDown={(e) => e.stopPropagation()}
        className="flex h-[85vh] max-h-[48rem] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center gap-1 border-b border-neutral-100 px-3 pt-3">
          <div
            role="tablist"
            aria-label="도움말 종류"
            className="flex min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {TABS.map((t) => (
              <button
                key={t.tab}
                type="button"
                role="tab"
                aria-selected={tab === t.tab}
                onClick={() => onTab(t.tab)}
                className={`shrink-0 whitespace-nowrap rounded-t-lg border-b-2 px-1.5 pb-2 pt-1 text-sm max-sm:px-2 max-sm:[&_svg]:hidden ${
                  tab === t.tab
                    ? "border-ink font-medium text-neutral-900"
                    : "border-transparent text-neutral-500 hover:text-neutral-700"
                }`}
              >
                <RepickIcon name={t.icon} size={16} /> {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="도움말 닫기"
            onClick={onClose}
            className="mb-2 grid h-8 w-8 shrink-0 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100"
          >
            ✕
          </button>
        </div>

        <div className="overflow-y-auto p-5">
          {tab === "guide" && (
            <TourList
              done={done}
              onTour={onTour}
              backupOpen={backupOpen}
              onBackup={setBackupOpen}
            />
          )}

          {tab === "faq" && (
            <FaqView
              done={done}
              onTour={onTour}
              onContact={() => onTab("contact")}
            />
          )}

          {tab === "usage" && (
            <>
              <div className="flex flex-col items-center gap-3 text-center">
                <p className="text-xs text-neutral-500">
                  {step + 1} / {STEPS.length}
                </p>
                <RepickIcon name={s.icon} tile accent size={64} />
                <h2 className="text-lg font-semibold">{s.title}</h2>
                <p className="min-h-[4.5rem] whitespace-pre-line text-sm leading-relaxed text-neutral-600">
                  {typeof s.body === "string" ? (
                    <IconText>{s.body}</IconText>
                  ) : (
                    s.body
                  )}
                </p>
                <div className="flex gap-1.5" aria-hidden>
                  {STEPS.map((_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 rounded-full transition-all ${i === step ? "w-4 bg-ink" : "w-1.5 bg-neutral-300"}`}
                    />
                  ))}
                </div>
                <div className="mt-2 flex w-full gap-2">
                  <button
                    type="button"
                    disabled={step === 0}
                    onClick={() => setStep((v) => v - 1)}
                    className="flex-1 rounded-xl bg-neutral-100 py-2.5 text-sm text-neutral-700 hover:bg-neutral-200 disabled:opacity-40"
                  >
                    이전
                  </button>
                  <button
                    type="button"
                    onClick={() => (last ? onClose() : setStep((v) => v + 1))}
                    className="flex-1 rounded-lg bg-ink py-2.5 text-sm text-white hover:bg-ink-soft"
                  >
                    {last ? "시작하기" : "다음"}
                  </button>
                </div>
              </div>
              <div className="mt-6 border-t border-neutral-100 pt-6">
                <UsageGuide onContact={() => onTab("contact")} />
              </div>
            </>
          )}

          {tab === "contact" && (
            <Contact onFaq={() => onTab("faq")} onClose={onClose} />
          )}
        </div>
      </div>
    </div>
  );
}
