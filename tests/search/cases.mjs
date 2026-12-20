// 🔍 검색 검사 모음 (D247) — 실제 사용자가 받은 지저분한 파일 이름 · 오타 · 띄어쓰기 제각각
// 실행: node tests/search/cases.mjs   (화면 없이 검색 장부만 돌려요)
// 결과 한 줄마다: 치는 말 → 꼭 나와야 할 것(want) · 나오면 안 되는 것(not)
import { createJiti } from "jiti";
const jiti = createJiti(import.meta.url);
const { buildDigIndex } = await jiti.import("../../lib/search.ts");

const D = [{ id: "moru", name: "모루 커피" }, { id: "yb", name: "여백 매거진" }, { id: "ev", name: "봄 행사 포스터" }, { id: "bk", name: "소금빵 가게 오픈", wordsOff: ["케이크"], words: ["동네빵"] }];
let n = 0;
const P = (fileName, extra = {}) => ({ id: extra.id ?? `p${++n}`, kind: "file", title: "", fileName, memo: "", drawerIds: ["moru"], siteName: "", description: "", ...extra });
const NFD = (s) => s.normalize("NFD"); // 맥에서 받은 파일 이름

const picks = [
  P("IMG_2031.jpg", { id: "bk1", drawerIds: ["bk"] }),
  P("MORU최종v3_FINAL(1).pdf", { id: "final" }),
  P("브랜드리뉴얼_시안.png", { id: "renew" }),
  P(NFD("로고_시안_02.ai"), { id: "mac" }),
  P("KakaoTalk_20251203_143022.jpg", { id: "kakao" }),
  P("로고 진짜최종 수정본 복사본.ai", { id: "realfinal" }),
  P("달항아리 무드보드.jpg", { id: "jar", drawerIds: ["yb"] }),
  P("모루커피_라벨시안_v03.pdf", { id: "label" }),
  P("Screenshot 2025-11-20 at 10.12.33.png", { id: "shot" }),
  P("IMG_4821.HEIC", { id: "img", memo: "카페 외관 사진" }),
  P("포스터 최종안.psd", { id: "poster", drawerIds: ["ev"] }),
  P("봄행사_포스터_초안(2).png", { id: "poster2", drawerIds: ["ev"] }),
  P("메뉴판 가격표 수정.xlsx", { id: "menu" }),
  P("패키지디자인 견적서_한빛인쇄.pdf", { id: "quote" }),
  P("brand_guideline_2024.pdf", { id: "guide" }),
  P("파우치 밤색 배색.png", { id: "pouch" }),
  P("사과 메모.txt", { id: "apple", docText: "사과일 정리 메모" }),
  P("일정표.xlsx", { id: "sched" }),
  P("회의록 1203.docx", { id: "minutes" }),
  P("아이콘 모음.png", { id: "icon" }),
  P("목업 이미지.png", { id: "mock" }),
  P("moodboard_v2.jpg", { id: "mood" }),
  P("키비주얼 최종.png", { id: "kv" }),
  P("썸네일 모음.png", { id: "thumb" }),
  P("wireframe 메인.fig", { id: "wire" }),
  P("누끼 컷.png", { id: "cut" }),
  P("typography test.png", { id: "typo" }),
  P("레퍼런스 모음.pdf", { id: "ref" }),
  P("logo_black.ai", { id: "logoen" }),
  P("회사소개서.pptx", { id: "ppt" }),
  P("배경 이미지 bg.jpg", { id: "bg" }),
];

// [치는 말, 나와야 할 것들, 나오면 안 되는 것들, 설명]
const CASES = [
  ["최종", ["final", "poster"], [], "붙은 말 속 낱말 (MORU최종v3)"],
  ["v3", ["final", "label"], [], "버전 v3 = v03"],
  ["final", ["final"], [], "영문 대소문자"],
  ["리뉴얼", ["renew"], [], "낱말 중간 (브랜드리뉴얼)"],
  ["항아리", ["jar"], [], "낱말 중간 (달항아리)"],
  ["로고", ["mac", "realfinal"], [], "맥에서 받은 이름 (자음·모음 쪼개짐)"],
  ["12월 3일", ["kakao"], ["shot"], "이름 속 날짜"],
  ["11월", ["shot"], ["kakao"], "이름 속 날짜 (스크린샷)"],
  ["카톡", ["kakao"], [], "KakaoTalk = 카톡"],
  ["브랜드리뉴얼시안", ["renew"], [], "모두 붙여 침"],
  ["브랜드 리뉴얼 시안", ["renew"], [], "띄워서 침"],
  ["모루커피 라벨시안", ["label"], [], "반쯤 띄움"],
  ["로 고", ["mac", "realfinal"], [], "너무 띄움"],
  ["달 항아리", ["jar"], [], "띄움 (달항아리)"],
  ["봄 행사 포스터", ["poster2"], [], "띄움 (봄행사_포스터)"],
  ["패키지 디자인", ["quote"], [], "띄움 (패키지디자인)"],
  ["가격표", ["menu"], [], "그대로"],
  ["fhrh", ["mac", "realfinal"], [], "한/영 안 바꾸고 침 (로고)"],
  ["롷고", ["mac", "realfinal"], [], "자음 하나 틀림 (로고)"],
  ["리뉴럴", ["renew"], [], "모음 하나 틀림 (리뉴얼)"],
  ["포스타", ["poster", "poster2"], [], "한 글자 틀림 (포스터)"],
  ["tldks", ["renew", "label", "mac"], ["menu"], "한/영 안 바꾸고 침 (시안)"],
  ["vhtmxj", ["poster", "poster2"], ["pouch"], "한/영 안 바꾸고 침 (포스터)"],
  ["ekfgkddkfl", ["jar"], [], "한/영 안 바꾸고 침 (달항아리)"],
  ["dkdlzhs", ["icon"], [], "한/영 안 바꾸고 침 (아이콘)"],
  ["fhr", ["mac", "realfinal"], [], "한/영 안 바꾸고 치는 중 (로ㄱ → 로고)"],
  ["fhrh tldks", ["mac"], ["menu"], "두 낱말 모두 영문 자판"],
  ["kakao", ["kakao"], [], "진짜 영어 낱말은 그대로"],
  ["가이드라인", ["guide"], [], "영문 파일 이름 (guideline)"],
  ["견적", ["quote"], [], "앞부분"],
  ["한빛", ["quote"], [], "밑줄 뒤 낱말"],
  ["일정", ["sched"], ["apple"], "문서 속 '사과일 정리'에 걸리면 안 됨"],
  ["밤색", ["pouch"], [], "그대로"],
  ["외관", ["img"], [], "메모"],
  ["1203", ["minutes", "kakao"], [], "숫자 날짜"],
  ["수정본", ["realfinal"], [], "그대로"],
  ["초안", ["poster2"], [], "그대로"],
  // 프로젝트 검색어 (D251): 자료에 없는 말이어도 프로젝트 이름에서 모은 말로
  ["베이커리", ["bk1"], [], "프로젝트 검색어 (소금빵 → 베이커리)"],
  ["개업", ["bk1"], [], "프로젝트 검색어 (오픈 → 개업)"],
  ["동네빵", ["bk1"], [], "내가 더한 프로젝트 검색어"],
  // 영어 낱말 · 디자인 용어 · 줄임말 (D248)
  ["mockup", ["mock"], [], "영어 → 한글 파일 (목업)"],
  ["무드보드", ["mood"], [], "한글 → 영어 파일 (moodboard)"],
  ["key visual", ["kv"], [], "두 낱말 영어 (키비주얼)"],
  ["KV", ["kv"], ["icon"], "줄임말 (키비주얼)"],
  ["thumbnail", ["thumb"], [], "영어 (썸네일)"],
  ["썸네", ["thumb"], [], "줄여 부르는 말 (썸네일)"],
  ["와이어프레임", ["wire"], [], "한글 → 영어 파일"],
  ["cutout", ["cut"], [], "영어 → 누끼"],
  ["타이포", ["typo"], [], "한글 → typography"],
  ["ref", ["ref"], [], "줄임말 (레퍼런스)"],
  ["ppt", ["ppt"], [], "줄임말 (발표자료 pptx)"],
  ["발표자료", ["ppt"], [], "한글 → pptx"],
  ["bg", ["bg"], ["guide"], "줄임말 (배경)"],
  ["logo", ["mac", "logoen"], [], "영어 → 한글 · 영어 파일"],
  ["ㅣㅐㅎㅐ", ["logoen", "mac"], [], "한글 자판인 채로 logo"],
  ["ㅣㅐ해", ["logoen", "mac"], [], "한글 자판 (글자가 합쳐진 경우)"],
  ["ㅡㅐ차ㅕㅔ", ["mock"], [], "한글 자판인 채로 mockup"],
  ["logp", ["logoen", "mac"], [], "영어 오타 (logo)"],
  ["posetr", ["poster"], [], "영어 오타 · 순서 바뀜 (poster)"],
  ["mokup", ["mock"], [], "영어 오타 (mockup)"],
  ["wirefrme", ["wire"], [], "영어 오타 (wireframe)"],
  // 엉뚱한 것이 섞이면 안 되는 경우
  ["로고", ["mac"], ["poster", "pouch", "menu", "jar"], "로고에 포스터 · 파우치가 섞이면 안 됨"],
  ["포스터", ["poster", "poster2"], ["pouch", "realfinal"], "포스터에 파우치가 섞이면 안 됨"],
  ["v3", ["final"], ["guide", "shot"], "v3에 다른 숫자 파일이 섞이면 안 됨"],
  ["12월", ["kakao"], ["shot", "guide"], "12월에 11월 · 2024가 섞이면 안 됨"],
  ["롷고", ["mac"], ["poster", "pouch"], "오타를 고쳐도 엉뚱한 것은 안 됨"],
  ["리뉴럴", ["renew"], ["pouch", "menu"], "오타를 고쳐도 엉뚱한 것은 안 됨"],
  ["밤색 파우치", ["pouch"], ["menu", "poster"], "두 낱말 순서 바꿔 침"],
  ["가격", ["menu"], ["quote"], "가격표 ≠ 견적서"],
  ["시안", ["renew", "label", "mac"], ["menu", "minutes"], "시안"],
  ["최종", ["final"], ["menu", "label"], "최종"],
];

const idx = buildDigIndex(picks, D);
let pass = 0, found = 0, wantAll = 0, wrong = 0;
const bad = [];
for (const [q, want, not, why] of CASES) {
  const r = idx.searchParts(q);
  const got = new Set([...r.all, ...r.wide]); // 위 두 칸 (일부만 맞는 칸은 빼요)
  const hit = want.filter((w) => got.has(w));
  const oops = not.filter((w) => got.has(w));
  found += hit.length; wantAll += want.length; wrong += oops.length;
  const ok = hit.length === want.length && !oops.length;
  if (ok) pass++;
  if (process.env.SHOW) console.log(`  ${ok ? "✓" : "✗"} ${q.padEnd(12)} → ${[...got].join(",")}${r.fix ? ` (고친 말 ${r.fix.to})` : ""}`);
  if (!ok) bad.push(`  ✗ ${q.padEnd(12)} ${why} — 못 찾음: ${want.filter((w) => !got.has(w)).join(",") || "-"} · 엉뚱: ${oops.join(",") || "-"}${r.fix ? ` · 고친 말 ${r.fix.to}` : ""}`);
}
console.log(bad.join("\n"));
console.log(`\n통과 ${pass}/${CASES.length} · 찾아야 할 것 중 찾은 것 ${found}/${wantAll} · 엉뚱하게 섞인 것 ${wrong}`);
process.exitCode = pass === CASES.length ? 0 : 1;
