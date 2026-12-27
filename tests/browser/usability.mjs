// 🧑‍🦯 사용성 검사 (D222): 잘 보이는지 · 누르기 쉬운지 · 화면 읽기 프로그램이 알아듣는지
// 국제 웹 접근성 기준(WCAG 2.2 AA)을 검사하는 axe-core로, PC와 폰 크기에서 주요 화면을 돌아봐요.
// 쓰는 법: 개발 서버를 켠 채로  node tests/browser/usability.mjs   (실제 사이트: SITE=https://... node ...)
import { createRequire } from "node:module";
import { open, URL0 } from "./lib.mjs";

const require = createRequire(import.meta.url);
const AXE = require.resolve("axe-core/axe.min.js");

// 자주 나오는 규칙 이름을 쉬운 말로
const KO = {
  "color-contrast": "글자와 바탕의 대비가 약해요 (4.5:1 미만)",
  "target-size": "누르는 칸이 너무 작거나 붙어 있어요 (24px 미만)",
  "button-name": "버튼에 이름이 없어요 (화면 읽기 프로그램이 못 읽어요)",
  "link-name": "링크에 이름이 없어요",
  label: "입력칸에 이름표가 없어요",
  "image-alt": "사진에 대체 글이 없어요",
  "aria-allowed-attr": "aria 속성을 맞지 않는 곳에 썼어요",
  "aria-required-children": "목록 · 메뉴 안에 있어야 할 항목이 빠졌어요",
  "aria-required-parent": "목록 · 메뉴 항목이 제 자리 밖에 있어요",
  "nested-interactive": "버튼 안에 또 버튼이 들어 있어요",
  "scrollable-region-focusable": "스크롤되는 칸에 키보드로 갈 수 없어요",
  "heading-order": "제목 단계가 건너뛰어요 (h1 → h3)",
  "landmark-one-main": "본문(main) 영역 표시가 없어요",
  region: "어느 영역에도 속하지 않은 내용이 있어요",
  "page-has-heading-one": "페이지에 큰 제목(h1)이 없어요",
  list: "목록 안에 목록 항목이 아닌 것이 있어요",
  listitem: "목록 항목이 목록 밖에 있어요",
  "duplicate-id-aria": "같은 id가 두 번 쓰였어요",
  "aria-hidden-focus": "숨긴 곳 안에 눌리는 것이 있어요",
};

// 화면마다: 이름, 주소(또는 앞 화면에서 이어서), 열기 전에 할 일
let drawer = "";
const SCREENS = [
  ["홈 (처음 방문)", "/"],
  ["예시 프로젝트 · 모아 보기", "/?sample=moru", async (page) => { await page.waitForURL(/drawer\//, { timeout: 15000 }).catch(() => {}); drawer = new URL(page.url()).pathname; }],
  ["상태 메뉴 열림", () => drawer, async (page) => { await page.getByRole("button", { name: /^진행 상태:/ }).first().click(); await page.waitForTimeout(400); }],
  ["프로젝트 정보 창", () => drawer, async (page) => { await page.getByRole("button", { name: /^상세 정보/ }).first().waitFor(); const ex = page.getByRole("button", { name: "상세 정보 펼치기" }); if (await ex.count()) await ex.first().click(); await page.getByRole("button", { name: "프로젝트 정보 수정" }).first().click(); await page.waitForTimeout(500); }],
  ["보드", () => drawer + "?view=board"],
  ["일정", () => drawer + "?view=plan"],
  ["홈 (예시 있음)", "/"],
  ["소개 페이지", "/about"],
  ["디자인 시스템 가이드", "/design"], // D332
];
const ENVS = [
  ["PC", "chrome"],
  ["폰", "android"],
];

const total = {};
for (const [envName, env] of ENVS) {
  const { b, page } = await open(env);
  for (const [name, at, then] of SCREENS) {
    const path = typeof at === "function" ? at() : at;
    await page.goto(URL0 + path, { waitUntil: "networkidle" }).catch(() => {});
    await page.waitForTimeout(1500);
    if (then) await then(page).catch((e) => console.log(`  (${name}: 여는 중 문제 — ${e.message.split("\n")[0]})`));
    await page.addScriptTag({ path: AXE });
    const res = await page.evaluate(async (all) => {
      const r = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } });
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, where: v.nodes.slice(0, all ? 99 : 3).map((x) => {
        const d = x.any?.[0]?.data;
        const c = d && d.fgColor ? `  [글자 ${d.fgColor} / 바탕 ${d.bgColor} = ${d.contrastRatio}:1]` : "";
        return ((x.html || "").slice(0, 150) + c);
      }) }));
    }, !!process.env.ALL);
    // 아주 작은 글자 (12px 미만)
    const tiny = await page.evaluate(() =>
      [...document.querySelectorAll("body *")].filter((e) => {
        if (!e.getClientRects().length || ![...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) return false;
        return parseFloat(getComputedStyle(e).fontSize) < 12;
      }).length,
    );
    console.log(`\n■ ${envName} · ${name}  — 문제 ${res.length}종${tiny ? ` · 12px 미만 글자 ${tiny}곳` : ""}`);
    for (const v of res) {
      const key = `${v.id}`;
      total[key] = (total[key] || 0) + v.n;
      console.log(`  - [${v.impact}] ${KO[v.id] || v.id} · ${v.n}곳`);
      for (const w of v.where) console.log(`      ${w}`);
    }
  }
  await b.close();
}
console.log("\n== 합계 ==");
const rows = Object.entries(total).sort((a, b) => b[1] - a[1]);
if (!rows.length) console.log("✅ 기준에 어긋난 곳이 없어요");
for (const [id, n] of rows) console.log(`${n}곳  ${KO[id] || id}`);
