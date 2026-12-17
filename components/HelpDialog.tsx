"use client";

// 🎞️ 도움말 창 (decisions D37): 📖 사용 방법 · ❓ 자주 묻는 질문 · 💬 1:1 문의
// 폰은 아래에서 올라오는 카드, PC는 가운데 창. 위쪽 탭으로 서로 옮겨 다녀요.

import Icon, { IconText } from "./Icon";
import RepickIcon, { type RepickIconName } from "./RepickIcon";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { TOURS, TOUR_CATS, type Tour } from "./tours";
import { getDoneTours } from "@/lib/store";
import UsageGuide from "./UsageGuide";

export type HelpTab = "guide" | "faq" | "contact" | "usage"; // usage = 🎁 저작권 및 이용 안내 (D174)

/** 💬 1:1 문의 Tally 폼 주소 — 폼을 만들면 여기만 바꿔요. 비어 있으면 "준비 중" */
export const CONTACT_FORM_URL = "";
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
        ‘백업 내려받기’로 파일을 저장하고
        <br />
        ‘불러오기’로 자료를 복원하세요.
        <button
          type="button"
          onClick={() =>
            document
              .querySelector('[aria-label="자료는 이 브라우저에만 저장돼요"]')
              ?.scrollIntoView({ behavior: "smooth", block: "center" })
          }
          className="mx-auto mt-4 flex items-center gap-1.5 rounded-lg bg-[#EEF2F7] px-4 py-2 text-sm font-semibold text-[#1E2B45] hover:bg-[#E3E9F1]"
        >
          자료 백업 및 복원 따라 하기 <Icon name="next" />
        </button>
      </>
    ),
  },
];

// ❓ 자주 묻는 질문 (D37 → D141에서 다섯 묶음으로 다시 씀). 기능이 바뀌면 여기 답도 같이 고쳐요
const FAQ: { group: string; list: { q: string; a: string }[] }[] = [
  {
    group: "저장",
    list: [
      {
        q: "내 자료는 어디에 저장돼요?",
        a: "지금 쓰는 이 브라우저 안에 저장돼요. 사진과 문서는 밖으로 보내지 않아요. 링크를 넣을 때만 제목과 그림을 가져오려고 그 주소를 서버로 보내요.",
      },
      {
        q: "자료가 사라질 수도 있어요?",
        a: "브라우저의 사이트 데이터를 지우면 같이 지워져요. 사파리는 오래(7일 넘게) 안 들어오면 지울 수도 있어요. 중요한 자료는 맨 위 [[:box:] 백업 내려받기]로 파일을 받아 두세요.",
      },
      {
        q: "폰과 컴퓨터에서 같이 볼 수 있어요?",
        a: "아직은 기기마다 따로 저장돼요. 옮기고 싶으면 한쪽에서 [[:box:] 백업 내려받기]로 파일을 받아, 다른 쪽에서 [[:inbox:] 불러오기]로 열어요.",
      },
      {
        q: "프로젝트 하나만 파일로 받을 수 있어요?",
        a: "네. 맨 위 [[:box:] 백업 내려받기] [:next:] [프로젝트 선택해서 내려받기]에서 골라요. 받은 .repick 파일을 [[:inbox:] 불러오기]로 열면 자료 · 보드 · 일정까지 그대로 이어서 쓸 수 있어요. 담당자 연락처도 들어 있으니 남에게 줄 땐 확인해 주세요.",
      },
      {
        q: "다른 사람이 내 자료를 볼 수 있어요?",
        a: "아니요. 다만 같은 컴퓨터에서 같은 브라우저를 쓰는 사람은 볼 수 있어요.",
      },
    ],
  },
  {
    group: "담기",
    list: [
      {
        q: "캡처와 링크는 어떻게 넣어요?",
        a: "복사한 뒤 홈에서 붙여 넣으면(Ctrl+V) 돼요. 폰에서는 프로젝트 안의 [＋ 추가하기]를 누르면 [카메라]로 바로 찍거나, [사진]으로 사진첩에서 고르거나, [파일]로 문서를 넣어요.",
      },
      {
        q: "어떤 문서를 넣을 수 있어요?",
        a: "한글 · 워드 · 엑셀 · 한셀 · PPT · PDF 등 어떤 파일이든 하나에 50MB까지 넣을 수 있어요. 구글 문서 · 시트는 주소를 넣으면 돼요.",
      },
      {
        q: "문서 미리보기가 안 보여요",
        a: "워드 · 엑셀 · 한글 등은 안에 든 글이나 첫 화면만 간단히 보여 줘요. 옛 형식(doc · xls · ppt)이나 암호가 걸린 파일은 아이콘만 보여요. 그래도 문서를 누르고 [원본 열기]를 누르면 올린 파일 그대로 받아 내 컴퓨터 프로그램(한글 · PPT 등)으로 열 수 있어요.",
      },
    ],
  },
  {
    group: "찾기와 정리",
    list: [
      {
        q: "어떤 말로 찾을 수 있어요?",
        a: "메모 · 제목 · 프로젝트 이름 · 문서 속 글자로 찾아요. 초성(ㄱㅁㅈ)도 돼요. 사진 속 글자는 아직 못 찾으니 짧게 메모를 남겨 두면 좋아요.",
      },
      {
        q: "메모는 어디에 적어요?",
        a: "사진을 눌러 크게 보면 메모 칸이 있어요. 사진에 마우스를 올리면 나오는 [⋮](폰은 사진 꾹 누르기)에서도 고칠 수 있어요.",
      },
      {
        q: "자료가 많아졌어요. 기간별로 볼 수 있어요?",
        a: "홈의 [전체] 필름통에 마우스를 올려 연필([:edit:])을 눌러요. 폰은 ‘전체’ 이름 옆에 있어요. 주 · 달 · 년으로 고르면 하루라도 걸치는 프로젝트의 자료가 모두 보여요.",
      },
      {
        q: "다른 프로젝트에 복사하면 원래 자료는요?",
        a: "그대로 있어요. 복사본을 고쳐도 원본은 안 바뀌어요. 옮기고 싶으면 [[:move:] 이동]을 눌러요.",
      },
      {
        q: "완료한 프로젝트에 또 넣을 수 있어요?",
        a: "네. 넣기 전에 한 번 물어보고, 상태를 진행 중으로 바꾼 뒤 넣어요.",
      },
      {
        q: "확정본은 어떻게 정하고 취소해요?",
        a: "최종본 노트 맨 위 [☆ 확정하기]를 누르면 노란 [★ 확정본]이 돼요. 취소는 [★ 확정본]을 눌러 [확정 취소]. 사진 [⋮] 맨 위 ‘검토’에서도 돼요. 한 작업에 확정본은 하나예요.",
      },
      {
        q: "사진 [⋮] 메뉴의 ‘검토’는 뭐예요?",
        a: "시안 · 최종본 사진에만 나와요. [버전 노트로 보기]는 그 버전 노트를 펼치고, [바뀐 점 적기]는 노트 목록에 바로 쓰게 해요. 노트의 시간 · 작업 · 메모를 눌러도 바로 고칠 수 있어요.",
      },
      {
        q: "수정 요청은 어디에 적고, 처리한 건 어떻게 남겨요?",
        a: "시안 · 최종본 노트의 ‘수정 요청’에 적어요. 누가 말했는지 · 언제까지를 고를 수 있고, 모르거나 표시하기 싫으면 비워 둬요. ○를 누르면 ‘완료한 요청’으로 옮겨 가고 바로 아래 ↪ 칸에 어떻게 처리했는지 적어요. 일정 > 할 일, 보드 포스트잇 ☐도 체크하면 ↪ 줄이 생겨요.",
      },
      {
        q: "스티커로 만든 사진은 어디서 찾아요?",
        a: "보드 [편집하기] [:next:] [넣기] [:next:] 스티커 [:next:] [내 것]에 있어요. 만든 직후 안내의 [보러 가기]를 누르면 바로 열려요. 모든 프로젝트 보드에서 같이 써요.",
      },
      {
        q: "새 프로젝트 색은 어떻게 정해져요?",
        a: "색 팔레트(프로젝트 [정보] [:next:] 색)의 기본 제공 줄마다 가운데 색을 차례로 붙여요. 지금 가장 적게 쓰인 색부터라 프로젝트를 지워도 색이 잘 안 겹쳐요. 마음에 안 들면 [정보]에서 직접 골라요.",
      },
      {
        q: "진행 상태별로 프로젝트만 골라 볼 수 있어요?",
        a: "네. 홈 '내 프로젝트' 오른쪽 [상태]를 눌러 보고 싶은 상태를 체크해요. 여러 개를 함께 고를 수 있고, [모든 상태]를 누르면 다시 다 보여요. 진행 중 · 수정 중 · 마무리 중 · 검토 중은 색이 하나씩 달라서 카드 아래 색 점으로도 바로 구분돼요.",
      },
      {
        q: "홈 카드 썸네일을 바꿀 수 있어요?",
        a: "네. [묶음 보기]에서 프로젝트 카드의 [⋮](폰은 카드 꾹 누르기) [:next:] [🖼 썸네일 바꾸기]를 눌러요. 이 프로젝트 사진에서 고르거나, 따로 만든 이미지를 올려요. 올린 이미지는 홈 카드에만 보이고 프로젝트 자료에는 안 들어가요. 창 맨 위 흰 테두리 안이 홈 카드에 실제로 보이는 곳이에요. 사진을 마우스나 손가락으로 끌어 맞추면 바로 저장돼요. 카드 [⋮]의 ‘보이는 위치’(위 · 가운데 · 아래)로도 맞출 수 있어요.",
      },
      {
        q: "투명한 흰 로고가 안 보여요",
        a: "투명한 PNG는 투명한 그대로 저장해요. 보이는 부분이 밝은 그림(흰 로고)은 크게 볼 때 · 카드 · 스타일 가이드에서 어두운 바탕 위에 보여 줘요.",
      },
    ],
  },
  {
    group: "시안 · 보드 · 일정",
    list: [
      {
        q: "레퍼런스 · 시안 · 최종본은 뭐가 달라요?",
        a: "[:ref:] 레퍼런스는 참고한 자료, [:draft:] 시안은 확인받으려고 만든 것, [:final:] 최종본은 마지막에 정한 것이에요. 사진의 [⋮] [:next:] [[:tag:] 자료 정보]에서 바꿔요.",
      },
      {
        q: "이동 · 복사 · 제외 · 삭제는 뭐가 달라요?",
        a: "자료를 고르면 아래에 나와요. [[:move:] 이동]은 다른 프로젝트로 옮기고, [[:copy:] 복사]는 원본을 두고 하나 더 만들어요. [[:out:] 제외]는 지금 프로젝트에서만 빠지고, 홈의 [[:all:] 전체]에서 볼 수 있어요. [[:trash:] 삭제]는 모든 프로젝트와 전체에서 없애요.",
      },
      {
        q: "보드와 일정은 어디에 있어요?",
        a: "프로젝트에 들어가면 위쪽에 [[:board:] 보드]와 [[:cal:] 일정]이 있어요. 프로젝트마다 따로라서 홈의 [전체]에는 나오지 않아요.",
      },
      {
        q: "스티커와 형광펜은 어디에 있어요?",
        a: "보드에서 편집하기를 누르면 아래에 도구가 나와요. 이미지 · 스티커 · 도장은 [넣기]를 누르면 나오고, 형광펜은 [펜]을 누른 뒤 펜 종류에서 골라요. 올가미는 [선택] 옆의 화살표에 있어요. 다 했으면 [편집 끝내기]를 누르세요. 프로젝트의 진행 상태는 바뀌지 않아요.",
      },
      {
        q: "보드에서 글이나 도형은 어떻게 지워요?",
        a: "글이나 도형을 누르면 골라져요. 마우스로 빈 곳부터 끌면 여러 개를 한 번에 고를 수 있어요. 고른 뒤 Delete를 누르세요. 편집 중에는 도형과 사진 오른쪽 위의 ×로도 지워요. 사진은 보드에서만 빠지고 모아 보기에는 남아요. [지우개]는 누르거나 문지른 글 · 도형 · 펜 선을 지우고, 사진은 지우지 않아요. 지우개에서 [한 변만]을 고르면 도형에서 누른 변만 지워요.",
      },
      {
        q: "육각형이나 별, 사진 오려 내기도 돼요?",
        a: "네. [도형] 옆의 화살표에서 다각형을 골라 그린 뒤, 보드 위쪽의 [변] 숫자를 6으로 바꾸면 육각형이 돼요. 별은 꼭짓점 수를 바꿔요. 사진 위에 도형을 올리고 [마스크]를 누르면 도형 모양대로 보여요. 두 번 누르면 안의 사진만 옮기고, [마스크 풀기]를 누르면 처음처럼 나뉘어요.",
      },
      {
        q: "겹친 도형을 합치거나 나눌 수 있어요?",
        a: "네. 겹친 도형을 같이 고르고 두 번 누르거나 [면 나누기]를 누르세요. 점선을 누르면 두 면이 합쳐져요. [면 칠하기]로 면마다 색을 넣고, [선 칠하기]로 테두리 색을 바꿔요. 선 색을 [색 없음]으로 하면 선이 없어져요. [적용]을 누르면 남은 선대로 조각이 나뉘어 하나씩 옮길 수 있어요. 마음에 안 들면 [취소]를 누르거나, 적용한 뒤 Ctrl+Z로 되돌리세요.",
      },
      {
        q: "보드 화면은 어떻게 옮겨요?",
        a: "마우스는 스페이스를 누른 채 끌거나 휠을 굴려요. 폰은 손가락으로 빈 곳을 끌어요.",
      },
      {
        q: "기간 · 담당 · 설명이 안 보여요",
        a: "보드와 일정에서는 화면을 넓게 쓰려고 접어 두었어요. 프로젝트 이름 줄 오른쪽의 [상세] 화살표를 누르면 펼쳐져요. 펼쳤는지 접었는지는 모아 보기 · 보드 · 일정마다 따로 기억해요.",
      },
      {
        q: "보드를 저장하지 못했다고 나와요",
        a: "창을 닫지 말고 [다시 시도]를 눌러 주세요. 계속 안 되면 컴퓨터나 폰의 저장 공간이 부족할 수 있어요. 공간을 조금 비운 뒤 다시 눌러 주세요. 안내가 사라지면 저장된 거예요.",
      },
      {
        q: "보드를 한 번에 정리할 수 있어요?",
        a: "네. 보드에서 편집하기를 누르고 [[:tidy:] 자동 정리]에서 모양을 고르세요. 전체를 둘러볼 땐 갤러리, 시안 비교는 그리드, 구조는 트리, 아이디어 연결은 마인드맵, 무드보드는 콜라주, 색감과 분위기는 헤링본, 작업 과정은 타임라인이 좋아요. 나누는 기준은 작업물 · 종류 · 날짜 · 색감 중에 고르거나 직접 나눌 수 있어요. 마음에 들면 [적용], 아니면 [취소]를 눌러 정리 전으로 돌아가요.",
      },
      {
        q: "할 일은 어디에서 모아 봐요?",
        a: "프로젝트의 [[:cal:] 일정] [:next:] [[:select:] 할 일]에 있어요. 하루 · 주 · 달 · 년으로 좁히고, 카테고리 · 우선순위 · 진행 상황별로 묶어 볼 수 있어요. ‘자동’이 붙은 것은 담아 둔 시안과 최종본을 보고 리픽이 채운 할 일이에요. [프로젝트 자료에서 자동으로 채우기]를 끄면 안 나와요.",
      },
      {
        q: "진행 상태는 어떻게 바꿔요?",
        a: "프로젝트는 이름 옆, 할 일은 글 옆의 상태를 누르면 목록이 열려요. 파란색은 하는 중, 주황색은 기다리는 중, 초록색은 완료예요. 미완성은 나중에 이어서 할 일, 미완성 마무리는 여기서 끝내는 일에 써요.",
      },
      {
        q: "보드에서 자료가 안 보여요",
        a: "보드는 사방으로 넓어서 멀리 가면 안 보일 수 있어요. 도구 막대 오른쪽의 둥근 버튼에서 [전체 보기]를 누르면(Shift+1) 놓인 자료가 한눈에 들어와요. 폰에서는 도구를 접어야 그 버튼이 보여요.",
      },
      {
        q: "보드를 이미지로 저장할 수 있어요?",
        a: "네. 보드 위쪽의 [[:image:] 이미지로]를 누르면 보드 전체나 지금 화면을 그림 파일로 받아요.",
      },
    ],
  },
  {
    group: "문제가 생겼을 때",
    list: [
      {
        q: "리픽 소개 페이지는 어디서 봐요?",
        a: "오른쪽 아래 둥근 R 버튼을 누르고 맨 위 [리픽 소개]를 누르세요. 소개 페이지에서 사용 방법이나 활용 예시를 누르면 리픽에서 바로 따라 해 보고, 왼쪽 아래 [리픽 소개로 돌아가기]로 누르던 자리로 돌아와요.",
      },
      {
        q: "쓰는 방법을 직접 따라 해 볼 수 있어요?",
        a: "네. [[:read:] 사용 방법] 아래 ‘따라 해 보기’에서 해 보고 싶은 것만 골라요. 화면이 어두워지고 누를 곳만 밝게 보여요. 예시 프로젝트에서 하니 내 자료는 그대로예요. 그만하려면 [건너뛰기]를 누르세요.",
      },
      {
        q: "실수로 지웠어요",
        a: "지운 바로 뒤 아래에 뜨는 [되돌리기]를 5초 안에 누르면 돌아와요. 자료 · 프로젝트 · 일정 · 의견 · 색 팔레트 · 적어 둔 바뀐 점 모두 같아요. 시간이 지났으면 받아 둔 백업 파일을 [[:inbox:] 불러오기]로 되살려요.",
      },
      {
        q: "백업을 불러오면 지금 자료는 어떻게 돼요?",
        a: "지금 자료는 지워지지 않아요. [합치기]를 누르면 없는 것만 더해져요. 고른 프로젝트만 받은 파일은 [복사본으로 열기]로 따로 열 수도 있어요.",
      },
      {
        q: "시크릿 창에서 저장이 안 돼요",
        a: "시크릿(개인정보 보호) 창에서는 사진과 파일을 저장하지 못할 수 있어요. 보통 창에서 열어 주세요.",
      },
    ],
  },
];

const TABS: { tab: HelpTab; label: string; icon: RepickIconName }[] = [
  { tab: "usage", label: "이용 안내", icon: "info" }, // 이용 안내를 맨 앞에 (사용자 요청)
  { tab: "guide", label: "사용 방법", icon: "guide" },
  { tab: "faq", label: "자주 묻는 질문", icon: "faq" },
  { tab: "contact", label: "1:1 문의", icon: "contact" },
];

/** 💾 자료는 이 브라우저에만 저장돼요 — 백업 · 보관 · 불러오기 따라 하기 (사용 방법 · 자주 묻는 질문) */
const KEEP = [
  ["keep-backup", "백업 내려받기"],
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
                  className={`group/tour flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm hover:bg-neutral-50 ${ok ? "text-neutral-400 hover:text-neutral-900" : ""}`}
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
                      <span className="text-neutral-400 group-hover/tour:text-[#1E2B45]">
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
          1:1 문의를 준비하고 있어요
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
        <h3 className="mt-5 text-lg font-bold text-neutral-900">문의 남기기</h3>
        <p className="mt-2 text-sm text-neutral-500">
          접수 순서대로 확인한 뒤 이메일로 답변드려요.
        </p>
        <a
          href={CONTACT_FORM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 flex h-11 w-full items-center justify-center rounded-[10px] bg-ink text-sm font-medium text-white hover:bg-ink-soft"
        >
          문의 폼 열기 ↗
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
          className={`${field(!!show("kind"))} h-11 appearance-none pr-9 ${kind ? "" : "!text-neutral-400"}`}
        >
          <option value="" disabled>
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
        <span className="pointer-events-none absolute bottom-2.5 right-3.5 text-xs text-neutral-400">
          {body.length.toLocaleString()} / {ASK_MAX.toLocaleString()}
        </span>
      </div>
      <FieldError id="ask-body-err" text={show("body")} />
      <div className="mt-5 flex items-baseline justify-between">
        <p className="text-sm font-semibold text-neutral-900">
          이미지 첨부{" "}
          <span className="ml-1 text-xs font-normal text-neutral-400">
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
        className={`mt-4 h-11 rounded-[10px] text-sm font-medium ${ready ? "bg-ink text-white hover:bg-ink-soft" : "bg-neutral-100 text-neutral-400 hover:bg-neutral-200"} disabled:opacity-60`}
      >
        {state === "busy" ? "보내는 중…" : "문의 보내기"}
      </button>
    </form>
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
  const [more, setMore] = useState<string[]>([]);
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
            className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {TABS.map((t) => (
              <button
                key={t.tab}
                type="button"
                role="tab"
                aria-selected={tab === t.tab}
                onClick={() => onTab(t.tab)}
                className={`shrink-0 whitespace-nowrap rounded-t-lg border-b-2 px-2.5 pb-2 pt-1 text-sm max-sm:px-2 max-sm:[&_svg]:hidden ${
                  tab === t.tab
                    ? "border-neutral-900 font-medium text-neutral-900"
                    : "border-transparent text-neutral-400 hover:text-neutral-700"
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
            <div className="flex flex-col items-center gap-3 text-center">
              <p className="text-xs text-neutral-400">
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
                  className="flex-1 rounded-xl bg-ink py-2.5 text-sm text-white hover:bg-ink-soft"
                >
                  {last ? "시작하기" : "다음"}
                </button>
              </div>

              <section
                aria-label="따라 해 보기"
                className="mt-4 w-full border-t border-neutral-100 pt-4 text-left"
              >
                <h2 className="text-sm font-semibold">따라 해 보기</h2>
                <p className="mt-0.5 text-xs text-neutral-500">
                  해 보고 싶은 것만 골라요. 예시 프로젝트에서 하니 내 자료는
                  그대로예요.
                </p>
                {TOUR_CATS.map(({ cat, label }) => {
                  if (cat === "keep")
                    return (
                      <div
                        key={cat}
                        className="mt-5 border-t border-neutral-100 pt-5"
                      >
                        <h3 className="text-xs font-medium text-neutral-500">
                          자료 백업 및 복원
                        </h3>
                        <BackupCard done={done} onTour={onTour} />
                      </div>
                    );
                  const all = TOURS.filter((t) => t.cat === cat);
                  const open = more.includes(cat);
                  const list = open ? all : all.filter((t) => t.basic);
                  const hidden = all.length - all.filter((t) => t.basic).length;
                  return (
                    <div key={cat} className="mt-3">
                      <h3 className="text-xs font-medium text-neutral-500">
                        {label}
                      </h3>
                      <ul className="mt-1 flex flex-col">
                        {list.map((t) => {
                          const ok = done.includes(t.id);
                          return (
                            <li key={t.id}>
                              <button
                                type="button"
                                onClick={() => onTour(t)}
                                className={`group/tour flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left text-sm hover:bg-neutral-50 ${ok ? "text-neutral-400 hover:text-neutral-900" : ""}`}
                              >
                                <span
                                  aria-hidden
                                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] ${ok ? "bg-ink text-white" : "ring-1 ring-neutral-300"}`}
                                >
                                  {ok ? "✓" : ""}
                                </span>
                                <span className="min-w-0 flex-1">
                                  {t.name}
                                  {ok && (
                                    <span className="sr-only">
                                      {" "}
                                      (해 봤어요)
                                    </span>
                                  )}
                                </span>
                                {ok && (
                                  <span className="hidden shrink-0 text-xs font-medium text-neutral-700 group-hover/tour:inline">
                                    다시 하기
                                  </span>
                                )}
                                {t.basic && (
                                  <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] text-neutral-600">
                                    기본
                                  </span>
                                )}
                                <span className="shrink-0 text-xs text-neutral-400">
                                  {t.steps.length}단계
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                      {hidden > 0 && (
                        <button
                          type="button"
                          aria-expanded={open}
                          onClick={() =>
                            setMore((m) =>
                              open ? m.filter((c) => c !== cat) : [...m, cat],
                            )
                          }
                          className="mt-0.5 rounded-lg px-2 py-1 text-xs text-neutral-500 hover:bg-neutral-50"
                        >
                          {open ? "접기 ▴" : `더 보기 ${hidden}개 ▾`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </section>
            </div>
          )}

          {tab === "faq" && (
            <div className="flex flex-col gap-6">
              {FAQ.map((g) => (
                <section key={g.group} aria-label={g.group}>
                  <h3 className="border-b border-neutral-200 pb-1.5 text-xs font-medium text-neutral-500">
                    {g.group}
                  </h3>
                  {g.group === "저장" && (
                    <BackupCard compact done={done} onTour={onTour} />
                  )}
                  <div className="flex flex-col divide-y divide-neutral-100">
                    {g.list.map((f) => (
                      <details key={f.q} name="faq" className="group">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                          {f.q}
                          <span
                            aria-hidden
                            className="text-neutral-400 transition-transform group-open:rotate-180"
                          >
                            ▾
                          </span>
                        </summary>
                        <p className="pb-4 text-sm leading-relaxed text-neutral-600">
                          <IconText>{f.a}</IconText>
                        </p>
                      </details>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          {tab === "usage" && <UsageGuide onContact={() => onTab("contact")} />}

          {tab === "contact" && (
            <Contact onFaq={() => onTab("faq")} onClose={onClose} />
          )}
        </div>
      </div>
    </div>
  );
}
