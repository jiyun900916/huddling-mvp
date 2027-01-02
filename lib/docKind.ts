// 📄 문서 형식마다 색 · 이름 · 표시 (D407). 아이콘(DocMark) · 카드 · 목록 · 대문이 모두 여기 값을 써요
// 회사 로고는 쓰지 않아요: 익숙한 색 계열 + 글자로 알아보게 해요. 연한 종이 + 진한 글자로 상태 이름표와 같은 말투 (2027-01-02 사용자가 고른 1번)
// 색 값은 app/tokens.css의 --color-doc-* (글자) · --color-doc-*-bg (종이)

/** 그림 표시: 글자 하나로 부르기 어려운 형식 */
export type MarkShape = "lines" | "grid" | "slide" | "list" | "photo" | "play";
export type DocTone = "blue" | "green" | "orange" | "teal" | "red" | "amber" | "violet" | "gray";
export type DocKind = { tone: DocTone; name: string; mark: string | { shape: MarkShape } };

export const TEXT_EXT = ["txt", "md", "csv", "json", "log", "tsv"];
const kind = (tone: DocTone, name: string, mark: DocKind["mark"]): DocKind => ({ tone, name, mark });

export function docKindOf(ext: string): DocKind {
  const e = ext.toLowerCase();
  if (e === "pdf") return kind("red", "PDF", "PDF");
  // 구글 드라이브 PC 앱이 만드는 바로가기 파일 (D60)
  if (e === "gdoc") return kind("blue", "Google 문서", { shape: "lines" });
  if (e === "gsheet") return kind("green", "Google 시트", { shape: "grid" });
  if (e === "gslides") return kind("amber", "Google 슬라이드", { shape: "slide" });
  if (e === "gform") return kind("violet", "Google 설문", { shape: "list" });
  if (["hwp", "hwpx", "hwt"].includes(e)) return kind("teal", "한글", "한");
  if (["cell", "nxl"].includes(e)) return kind("green", "한셀", "셀");
  if (["show", "nxt"].includes(e)) return kind("orange", "한쇼", "쇼");
  if (["doc", "docx", "docm", "dotx", "rtf", "odt"].includes(e)) return kind("blue", "워드", "W");
  if (e === "pages") return kind("amber", "Pages", { shape: "lines" });
  if (e === "numbers") return kind("green", "Numbers", { shape: "grid" });
  if (e === "key") return kind("blue", "Keynote", { shape: "slide" });
  if (["xls", "xlsx", "xlsm", "csv", "ods"].includes(e)) return kind("green", "엑셀", "X");
  if (["ppt", "pptx", "pps", "ppsx", "odp"].includes(e)) return kind("orange", "PPT", "P");
  if (["zip", "rar", "7z", "tar", "gz"].includes(e)) return kind("gray", "압축", "ZIP");
  if (["ai", "psd", "fig", "sketch", "indd", "xd"].includes(e)) return kind("violet", "디자인", e.slice(0, 3).toUpperCase());
  if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(e)) return kind("teal", "사진", { shape: "photo" });
  if (["mp4", "mov", "mp3", "wav"].includes(e)) return kind("red", "영상·소리", { shape: "play" });
  if (TEXT_EXT.includes(e)) return kind("gray", "글", { shape: "lines" });
  return kind("gray", "파일", { shape: "lines" });
}

export const extOfName = (name = "") => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");

/** 문서 링크 이름 (docLinkKind) → 같은 모양 · 색 */
export function linkKindOf(name: string | null): DocKind {
  if (name === "Google 시트") return docKindOf("gsheet");
  if (name === "Google 슬라이드") return docKindOf("gslides");
  if (name === "Google 설문") return docKindOf("gform");
  if (name?.startsWith("Google")) return { ...docKindOf("gdoc"), name };
  if (name === "MS 오피스") return kind("orange", name, { shape: "lines" });
  if (name === "노션") return kind("gray", name, "N");
  return kind("gray", "링크", { shape: "lines" });
}
