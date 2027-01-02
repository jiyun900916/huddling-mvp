// 🔍 비슷한 말로 넓혀 찾기 (decisions D185) — 브라우저 안에서만 돌아요.
// - 비슷한 말 묶음: "바다"로 찾으면 해변 · 바닷가 · 파도 · sea … 도 같이 찾아요
// - 사진 색 이름: 🪞 생김새 지문(8×8 색 그림, D71)에서 많이 쓰인 색을 낱말로 붙여요 → "파랑" · "초록"으로도 찾아요

/** 같은 뜻으로 묶은 말 (디자이너가 자료를 부르는 말 위주) [가정] 쓰면서 늘려요 */
const GROUPS: string[][] = [
  // 자연 · 풍경
  ["바다", "바닷가", "해변", "해안", "파도", "해수욕", "모래사장", "비치", "sea", "ocean", "beach", "wave"],
  ["하늘", "구름", "노을", "석양", "일몰", "일출", "sky", "cloud", "sunset"],
  ["산", "숲", "나무", "자연", "풀", "잎", "식물", "mountain", "forest", "tree", "plant", "leaf"],
  ["꽃", "꽃다발", "부케", "장미", "튤립", "flower", "bouquet", "floral"],
  ["파라솔", "양산", "우산", "비치파라솔", "umbrella", "parasol"],
  ["의자", "비치체어", "선베드", "체어", "chair"],
  ["배", "보트", "돛단배", "요트", "boat", "sailboat", "yacht"],
  ["새", "갈매기", "bird", "seagull"],
  ["등대", "lighthouse"],
  ["일정표", "시간표", "타임테이블", "schedule", "timetable"],
  ["여름", "휴가", "바캉스", "summer", "vacation"],
  ["겨울", "눈", "크리스마스", "winter", "snow", "christmas"],
  ["봄", "벚꽃", "spring"],
  ["가을", "단풍", "autumn", "fall"],
  ["밤", "야경", "밤하늘", "night"],
  // 물건 · 공간
  ["도자기", "세라믹", "도예", "화병", "꽃병", "항아리", "주전자", "피처", "그릇", "ceramic", "pottery", "vase", "pitcher"],
  ["컵", "머그", "잔", "유리컵", "텀블러", "cup", "mug", "glass"],
  ["커피", "카페", "원두", "에스프레소", "라떼", "coffee", "cafe", "bean", "latte"],
  ["빵", "베이커리", "소금빵", "크루아상", "디저트", "케이크", "bread", "bakery", "dessert", "cake"],
  ["음식", "요리", "메뉴", "food", "menu"],
  ["가구", "의자", "소파", "책상", "테이블", "침대", "furniture", "chair", "sofa", "desk", "table"],
  ["방", "원룸", "인테리어", "거실", "침실", "공간", "room", "interior"],
  ["옷", "패션", "의류", "fashion", "clothes"],
  ["리본", "선물", "포장", "패키지", "ribbon", "gift", "package", "packaging"],
  ["결혼", "웨딩", "청첩장", "초대장", "wedding", "invitation"],
  ["축제", "페스티벌", "행사", "이벤트", "festival", "event"],
  ["사람", "인물", "모델", "얼굴", "person", "people", "portrait"],
  ["동물", "고양이", "강아지", "개", "animal", "cat", "dog"],
  // 디자인 결과물
  ["리플렛", "리플릿", "리플랫", "브로슈어", "브로셔", "팜플렛", "팸플릿", "팜플릿", "전단", "전단지", "leaflet", "brochure", "pamphlet", "flyer"],
  ["포스터", "벽보", "poster"],
  // 파일 이름에 자주 붙는 말 (D247)
  ["카톡", "카카오톡", "kakaotalk", "kakao"],
  // 🗂️ 프로젝트 이름에 자주 나오는 말 (D251)
  ["전시", "전시회", "展", "exhibition", "expo"],
  ["매장", "가게", "스토어", "숍", "샵", "store", "shop"],
  ["리빙", "생활용품", "소품", "living", "homeware"],
  ["오픈", "개업", "오프닝", "개점", "opening", "open"],
  ["빵집", "베이커리", "제과점", "bakery"],
  ["문화", "culture"],
  ["스크린샷", "캡처", "화면캡처", "screenshot", "capture"],
  ["가이드라인", "가이드", "브랜드북", "guideline", "guide"],
  ["최종", "최종본", "최종안", "final"],
  ["견적", "견적서", "quote", "estimate"],
  ["회의록", "미팅", "meeting", "minutes"],
  // 디자인 용어 · 줄임말 (D248) [가정] 디자이너가 자주 쓰는 말 위주
  // 사진을 자주 가져오는 사이트: 한글로 쳐도 원본 링크로 찾아요 (D405)
  ["핀터레스트", "핀터", "pinterest"],
  ["인스타그램", "인스타", "instagram"],
  ["비핸스", "behance"],
  ["드리블", "dribbble"],
  ["노트폴리오", "notefolio"],
  ["네이버", "naver"],
  ["목업", "모크업", "mockup", "mock-up", "mock"],
  ["무드보드", "moodboard", "mood board"],
  ["키비주얼", "키비", "kv", "keyvisual", "key visual"],
  ["썸네일", "썸네", "썸넬", "thumbnail", "thumb"],
  ["누끼", "누끼컷", "배경제거", "cutout", "cut-out", "removebg"],
  ["레퍼런스", "레퍼", "참고자료", "ref", "refs", "reference"],
  ["와이어프레임", "wireframe", "wf"],
  ["프로토타입", "프로토", "prototype", "proto"],
  ["상세페이지", "상페", "detail page", "detailpage"],
  ["그라데이션", "그라디언트", "gradient"],
  ["배경", "백그라운드", "background", "bg"],
  ["레이아웃", "layout"],
  ["그리드", "grid"],
  ["템플릿", "template"],
  ["텍스처", "질감", "texture"],
  ["패턴", "pattern"],
  ["인포그래픽", "infographic"],
  ["픽토그램", "pictogram", "picto"],
  ["캘리그라피", "캘리", "calligraphy"],
  ["브랜딩", "브랜드", "branding", "brand"],
  ["bi", "브랜드아이덴티티", "brand identity"],
  ["ci", "기업아이덴티티", "corporate identity"],
  ["ui", "유아이", "인터페이스", "interface"],
  ["ux", "사용자경험", "user experience"],
  ["ppt", "pptx", "발표자료", "프레젠테이션", "presentation", "keynote", "키노트"],
  ["굿즈", "goods", "merch"],
  ["타이포그래피", "타이포", "typography", "typo"],
  ["시안", "draft"],
  ["카드뉴스", "card news", "cardnews"],
  ["인스타", "인스타그램", "instagram", "insta", "피드", "feed", "sns"],
  ["피그마", "figma", "fig"],
  ["포토샵", "photoshop", "psd"],
  ["일러스트레이터", "illustrator"],
  ["영상", "동영상", "모션", "video", "motion", "mov", "mp4"],
  ["움짤", "gif"],
  ["반응형", "responsive"],
  ["로고타입", "logotype", "wordmark"],
  ["심볼마크", "symbol mark", "symbolmark"],
  ["컬러칩", "color chip", "colorchip", "swatch"],
  ["배너", "광고", "현수막", "banner", "ad"],
  ["로고", "심볼", "엠블럼", "워드마크", "logo", "symbol", "emblem"],
  ["명함", "카드", "티켓", "쿠폰", "card", "ticket", "coupon"],
  ["표지", "커버", "책", "매거진", "잡지", "cover", "book", "magazine"],
  ["웹", "홈페이지", "사이트", "랜딩", "web", "website", "landing"],
  ["앱", "모바일", "화면", "app", "mobile", "screen", "ui"],
  ["아이콘", "일러스트", "그림", "icon", "illustration"],
  ["사진", "이미지", "photo", "image"],
  ["글꼴", "폰트", "서체", "타이포", "font", "typeface", "typography"],
  ["색", "컬러", "색상", "팔레트", "color", "colour", "palette"],
  // 색 (사진 색 이름과 같은 말)
  ["빨강", "빨간", "빨간색", "빨강색", "레드", "red"],
  ["주황", "주황색", "오렌지", "orange"],
  ["노랑", "노란", "노란색", "노랑색", "옐로", "옐로우", "yellow"],
  ["초록", "초록색", "녹색", "연두", "그린", "green"],
  ["청록", "청록색", "민트", "터키석", "mint", "teal", "turquoise"],
  ["파랑", "파란", "파란색", "파랑색", "블루", "푸른", "blue"],
  ["하늘색", "연파랑", "스카이블루", "skyblue"],
  ["남색", "네이비", "곤색", "navy"],
  ["보라", "보라색", "퍼플", "라벤더", "purple", "violet"],
  ["분홍", "분홍색", "핑크", "pink"],
  ["갈색", "브라운", "밤색", "brown"],
  ["베이지", "크림", "아이보리", "beige", "cream", "ivory"],
  ["검정", "검은", "검은색", "블랙", "black", "dark"],
  ["흰색", "하얀", "하양", "화이트", "white"],
  ["회색", "그레이", "gray", "grey"],
];

const norm = (s: string) => s.trim().toLowerCase();
const BY_WORD = new Map<string, string[]>();
for (const g of GROUPS) for (const w of g) BY_WORD.set(norm(w), [...(BY_WORD.get(norm(w)) ?? []), ...g]);

// 📖 내 사전 (D210): 사용자가 이어 둔 같은 말 묶음. 기본 묶음에 더해져요
let MY_BY = new Map<string, string[]>();
// ➖ 뺀 유사어 (D250): ["≠", "바다", "beach"] — 두 말의 연결만 끊어요 (따로 찾는 건 그대로)
export const NOT = "≠";
let BLOCK = new Set<string>();
const pairKey = (a: string, b: string) => [norm(a), norm(b)].sort().join("|");
export const isBlocked = (a: string, b: string) => BLOCK.has(pairKey(a, b));
export function setMyWords(groups: string[][]) {
  MY_BY = new Map();
  BLOCK = new Set();
  for (const g of groups) {
    if (g[0] === NOT) {
      if (g.length === 3) BLOCK.add(pairKey(g[1], g[2]));
      continue;
    }
    for (const w of g) MY_BY.set(norm(w), [...(MY_BY.get(norm(w)) ?? []), ...g]);
  }
}

/** 낱말 하나 → 같은 뜻 말들 (자기 자신은 빼요). 없으면 [] */
export function similarWords(term: string): string[] {
  const t = norm(term);
  const all = [...(BY_WORD.get(t) ?? []), ...(MY_BY.get(t) ?? [])];
  return [...new Set(all.filter((w) => norm(w) !== t && !isBlocked(t, w)))];
}

/** 내 사전에만 든 말인가요? (왜 걸렸는지 한 줄에 "내 사전"으로) */
export const isMyWord = (w: string) => MY_BY.has(norm(w)) && !BY_WORD.has(norm(w));

/** 기본 사전에 든 같은 말만 (내 사전 줄에서 "원래 아는 말"로 보여 줘요) */
export function builtInWords(term: string): string[] {
  const t = norm(term);
  return [...new Set((BY_WORD.get(t) ?? []).filter((w) => norm(w) !== t && !isBlocked(t, w)))];
}

// ---------- 🎨 사진 색 이름 ----------

/** 칸 하나의 색 이름 (HSL로 나눠요) [가정] */
function colorName(r: number, g: number, b: number): string {
  const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255;
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (l < 0.16) return "검정";
  if (l > 0.9 && s < 0.5) return "흰색";
  if (s < 0.14) return l > 0.75 ? "흰색" : l < 0.3 ? "검정" : "회색";
  let h = 0;
  const R = r / 255, G = g / 255, B = b / 255;
  if (d) h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  h = (h * 60 + 360) % 360;
  if (h < 15 || h >= 345) return l > 0.72 ? "분홍" : "빨강";
  if (h < 40) return l < 0.42 ? "갈색" : l > 0.8 || s < 0.45 ? "베이지" : "주황";
  if (h < 65) return l < 0.35 ? "갈색" : l > 0.82 || s < 0.4 ? "베이지" : "노랑";
  if (h < 160) return "초록";
  if (h < 190) return "청록";
  if (h < 215) return l > 0.62 ? "하늘색" : "파랑";
  if (h < 250) return l < 0.32 ? "남색" : l > 0.68 ? "하늘색" : "파랑";
  if (h < 290) return "보라";
  return l > 0.6 ? "분홍" : "보라";
}

/** 🪞 생김새 지문(8×8 · 칸마다 RGB 6글자)에서 넓게 쓰인 색 이름들. 지문이 없으면 "" */
export function colorWordsOf(lookHash: string | undefined): string {
  if (!lookHash || lookHash.length % 6) return "";
  const count = new Map<string, number>();
  const cells = lookHash.length / 6;
  for (let i = 0; i < cells; i++) {
    const at = i * 6;
    const n = colorName(parseInt(lookHash.slice(at, at + 2), 16), parseInt(lookHash.slice(at + 2, at + 4), 16), parseInt(lookHash.slice(at + 4, at + 6), 16));
    count.set(n, (count.get(n) ?? 0) + 1);
  }
  // 그림의 15% 넘게 차지하는 색만 (흰 · 회색 바탕은 흔해서 30% 넘을 때만) [가정]
  return [...count]
    .filter(([n, c]) => c / cells >= (n === "흰색" || n === "회색" ? 0.3 : 0.15))
    .map(([n]) => n)
    .join(" ");
}

/** 사전에 든 모든 낱말 (붙여 쓴 검색어 나누기에 써요: 파랑색의자 → 파랑색 + 의자) */
export const KNOWN_WORDS: string[] = [...BY_WORD.keys()];
