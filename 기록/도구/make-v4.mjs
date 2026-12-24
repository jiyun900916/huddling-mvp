// V4 레이아웃 시안 만들기 — 사이드바 · 상자 빼기 · 강조색 정리 · 폴더형 필름통 · 두 가지 보기 · 자료 상세
// 쓰는 법: node 기록/도구/make-v4.mjs  → 기록/대문-시안/V4-레이아웃/*.html
// 그림은 public/samples의 원본 파일을 불러와요 (캡처 X)
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "대문-시안", "V4-레이아웃");
const S = (k, f) => `../../../public/samples/${k}/${f}`;
const ic = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M3 15h18M7 5v4M12 5v4M17 5v4M7 15v4M12 15v4M17 15v4"/>',
  stack: '<rect x="4" y="8" width="14" height="12" rx="2"/><path d="M7 5h11a2 2 0 0 1 2 2v10"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
  help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2-2.4 3.5M12 17h.01"/>',
};
const I = (n, c = "i") => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${ic[n]}</svg>`;

// 프로젝트 (예시 데이터 그대로)
const P = [
  { k: "moru", name: "모루 커피 리뉴얼", c: "#2E7D5B", st: "수정 중", n: 27, cover: "10.webp", peek: ["08.webp", "13.webp", "20.webp"],
    frames: [["01.webp", "레퍼런스", "매장 외관"], ["07.webp", "시안", "A안 글자만"], ["08.webp", "시안", "B안 해 + 세리프"], ["09.webp", "시안", "회의 반영"], ["10.webp", "최종본", "로고 확정"], ["12.webp", "최종본", "브랜드 4색"], ["13.webp", "시안", "시즌 블렌드 라벨"], ["14.webp", "시안", "디카페인 라벨"], ["20.webp", "시안", "제안서 표지"]] },
  { k: "tide", name: "바닷빛 문화축제", c: "#3B82C4", st: "마무리 중", n: 26, cover: "card.webp", peek: ["14.webp", "19.webp", "03.webp"] },
  { k: "vow", name: "정원 스몰웨딩", c: "#C98A9A", st: "진행 중", n: 10, cover: "05.webp", peek: ["05.webp", "02.webp", "07.webp"] },
  { k: "objet", name: "오브제 리빙 스토어", c: "#B5833F", st: "검토 중", n: 20, cover: "09.webp", peek: ["09.webp", "03.webp", "12.webp"] },
  { k: "bun", name: "소금빵 가게 오픈", c: "#D9A441", st: "진행 중", n: 10, cover: "08.webp", peek: ["08.webp", "02.webp", "05.webp"] },
  { k: "room", name: "6평 원룸 인테리어", c: "#6F86B8", st: "마무리 중", n: 10, cover: "03.webp", peek: ["03.webp", "01.webp", "06.webp"] },
  { k: "yeobaek", name: "여백 매거진", c: "#8A8F98", st: "완료", n: 19, cover: "08.webp", peek: ["08.webp", "02.webp", "11.webp"] },
  { k: "ongyeol", name: "온결 스킨케어", c: "#7FA08A", st: "시작 전", n: 8, cover: "04.webp", peek: ["04.webp", "01.webp", "02.webp"] },
];
const mine = P.slice(0, 4), samples = P.slice(4);

const side = (on, subOn) => `<aside class="side" aria-label="메뉴">
  <img class="logo" src="../../../public/brand/repick-horizontal.svg" alt="Repick">
  <nav class="nav"><a href="home-film.html" class="${on ? "" : "on"}"${on ? "" : ' aria-current="page"'}>${I("home")}홈</a><a href="#">${I("grid")}전체 자료</a></nav>
  <div class="cap">내 프로젝트</div>
  <nav class="proj">${mine.map((p) => `<a href="#" class="${p.k === on ? "on" : ""}"${p.k === on ? ' aria-current="page"' : ""}><i class="dot" style="background:${p.c}"></i>${p.name}</a>${p.k === on ? `<div class="sub">${["자료", "보드", "일정"].map((s) => `<a href="#" class="${s === subOn ? "on" : ""}">${s}</a>`).join("")}</div>` : ""}`).join("")}
  <a href="#" class="plus">${I("plus")}새 프로젝트</a></nav>
  <div class="cap">예시</div>
  <nav class="proj">${samples.slice(0, 3).map((p) => `<a href="#"><i class="dot" style="background:#D4D4D4"></i>${p.name}</a>`).join("")}</nav>
  <div class="foot"><a href="#">리픽 사용 가이드</a><a href="#">설정 및 백업</a></div>
</aside>`;
const top = `<div class="ptop"><img class="logo" src="../../../public/brand/repick-horizontal.svg" alt="Repick"><button aria-label="메뉴">${I("menu")}</button></div>
<div class="top"><label class="search">${I("search")}<input placeholder="기억나는 말로 찾기 — 메모 · 파일 이름 · 문서 속 글자"></label><span class="saved"><i class="ok"></i><span class="txt">이 브라우저에 저장 중</span></span></div>`;
const page = (title, body) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="stylesheet" href="v4.css"></head><body>${body}</body></html>`;
const meta = (p) => `<span class="meta"><i class="dot" style="background:${p.c};display:inline-block;margin-right:6px;vertical-align:1px"></i>${p.st}<span class="sep">·</span>자료 ${p.n}</span>`;

const recent = `<section class="sec"><div class="head"><h2>최근 담은 자료</h2><a class="more" href="#">전체 자료 ${I("right")}</a></div>
<div class="recent">${[["moru", "10.webp", "로고 확정 — 딥그린 바탕"], ["tide", "14.webp", "메인 포스터 최종"], ["vow", "05.webp", "초대장 확정"], ["objet", "09.webp", "저그 가격 + 상품 보기"], ["moru", "20.webp", "제안서 표지"]].map(([k, f, m]) => `<a href="#"><img src="${S(k, f)}" alt=""><span>${m}</span></a>`).join("")}</div></section>
<section class="sec"><div class="head"><h2>다가오는 일정</h2><a class="more" href="#">일정 보기 ${I("right")}</a></div>
<ul class="rows">${[["12.25", "금", mine[0], "인쇄 교정 확인", "내일"], ["12.27", "일", mine[1], "리플렛 인쇄 넘기기", "3일 남음"], ["12.30", "수", mine[2], "식순표 최종", "6일 남음"]].map(([d, w, p, t, l]) => `<li><span class="d">${d}</span><span class="w">${w}</span><span class="p"><i class="dot" style="background:${p.c}"></i>${p.name}</span><span class="t">${t}</span><span class="left">${l}</span></li>`).join("")}</ul></section>`;

const head = (view) => `<div class="head"><h1>내 프로젝트</h1><div class="right">
  <div class="toggle" role="group" aria-label="보기"><button class="${view === "film" ? "on" : ""}" aria-pressed="${view === "film"}">${I("film")}<span class="txt">필름통</span></button><button class="${view === "stack" ? "on" : ""}" aria-pressed="${view === "stack"}">${I("stack")}<span class="txt">쌓아 보기</span></button></div>
  <a class="btn ink" href="#" aria-label="새 프로젝트">${I("plus")}<span class="txt">새 프로젝트</span></a></div></div>`;

const film = page("V4 · 홈 · 필름통", `<div class="app">${side("", "")}<main class="main">${top}
<section class="sec">${head("film")}
<div class="rolls">${mine.map((p, i) => `<div class="roll${i === 0 ? " open" : ""}">
  <button class="tab" aria-expanded="${i === 0}"><i class="dot" style="background:${p.c}"></i><span class="name">${p.name}</span><span class="meta">${p.st}<span class="sep">·</span>자료 ${p.n}</span>
  <span class="peek">${p.peek.map((f) => `<img src="${S(p.k, f)}" alt="">`).join("")}</span>${I("chev", "i chev")}</button>
  ${i === 0 ? `<div class="strip"><div class="film">${p.frames.map(([f, st, m]) => `<a class="frame" href="#"><img src="${S(p.k, f)}" alt=""><span><b class="st">${st}</b> · ${m}</span></a>`).join("")}</div><a class="open-link" href="#">프로젝트 열기 ${I("right")}</a></div>` : ""}
</div>`).join("")}</div></section>${recent}</main></div>`);

const stack = page("V4 · 홈 · 쌓아 보기", `<div class="app">${side("", "")}<main class="main">${top}
<section class="sec">${head("stack")}
<div class="piles">${mine.map((p) => `<a class="pile" href="#"><div class="stack"><i></i><i></i><img src="${S(p.k, p.cover)}" alt=""></div><span class="name">${p.name}</span>${meta(p)}</a>`).join("")}</div></section>${recent}</main></div>`);

const m = P[0];
const detail = page("V4 · 자료 상세", `<div class="app">${side("moru", "자료")}<main class="main">${top}
<nav class="crumb" aria-label="위치"><a href="#">${I("left")}검색 결과</a><span class="s">/</span><a href="#">모루 커피 리뉴얼</a><span class="s">/</span><a href="#">로고</a><span class="s">/</span><span class="now">B안</span>
<a class="btn ink" href="#">${I("book")}시안 노트로 보기</a></nav>
<div class="detail"><div class="view">
  <div class="canvas"><img src="${S("moru", "08.webp")}" alt="B안 해 + 세리프 로고"><button class="big">${I("expand")}크게 보기</button></div>
  <div class="vers"><div class="t">같은 작업의 시안 <span>로고 · 4개</span></div><ol>${[["07.webp", "A안"], ["08.webp", "B안"], ["09.webp", "B안 수정"], ["10.webp", "확정"]].map(([f, n]) => `<li class="${f === "08.webp" ? "on" : ""}"><a href="#"><img src="${S("moru", f)}" alt=""><span>${n}</span></a></li>`).join("")}</ol></div>
</div>
<div class="info"><h1>B안 · 해 + 세리프</h1><div class="meta">시안<span class="sep">·</span>12월 17일<span class="sep">·</span>이미지 502 × 502</div>
  <dl>
  <div class="f"><dt>메모</dt><dd>B안 해 + 세리프 로고. <mark>운영팀 픽</mark></dd></div>
  <div class="f"><dt>바뀐 점</dt><dd><ul><li>A안 글자에 해 심볼 얹음</li><li>세리프 글꼴로 바꿈</li></ul></dd></div>
  <div class="f two"><div><dt>자료 구분</dt><dd><button class="pick">시안 ${I("chev")}</button></dd></div><div><dt>작업</dt><dd><button class="pick">로고 ${I("chev")}</button></dd></div></div>
  <div class="f"><dt>프로젝트</dt><dd><a class="pick" href="#"><i class="dot" style="background:${m.c}"></i>모루 커피 리뉴얼 ${I("right")}</a></dd></div>
  </dl>
  <div class="acts"><a class="btn line" href="#">보드에서 보기 ${I("right")}</a><a class="textlink" href="#">수정 요청 남기기 ${I("right")}</a></div>
</div></div></main></div>`);

for (const [f, h] of [["home-film.html", film], ["home-stack.html", stack], ["detail.html", detail]]) writeFileSync(join(OUT, f), h);
console.log("만들었어요:", OUT);
