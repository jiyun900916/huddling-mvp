// 찍은 사진(shots/<id>/*.png)과 시점 설명(milestones.json)으로 타임랩스 페이지(timelapse/index.html)를 만들어요.
// 사진은 같은 폴더의 파일을 가리켜요 — 폴더째 옮기면 어디서든 열려요.
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
const ROOT = "C:/dev/repick-portfolio";
const ms = JSON.parse(readFileSync(`${ROOT}/tools/milestones.json`, "utf8"));
const VIEWS = [
  ["01-home-pc", "홈 · PC"], ["02-project-pc", "프로젝트 · PC"], ["03-note-pc", "시안 노트 · PC"],
  ["04-board-pc", "보드 · PC"], ["05-home-phone", "홈 · 폰"], ["06-board-phone", "보드 · 폰"],
];
const data = ms.map((m) => {
  const dir = `${ROOT}/timelapse/shots/${m.id}`;
  const have = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".png")).map((f) => f.replace(".png", "")) : [];
  return { ...m, have };
}).filter((m) => m.have.length);
const html = `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>리픽 만들어 온 길 — 타임랩스</title>
<style>
*{box-sizing:border-box}body{margin:0;font-family:Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;background:#f5f5f4;color:#1c1917}
header{max-width:1200px;margin:0 auto;padding:28px 20px 8px}h1{font-size:24px;margin:0 0 4px}header p{margin:0;color:#57534e;font-size:14px}
.tabs{max-width:1200px;margin:12px auto 0;padding:0 20px;display:flex;gap:6px;flex-wrap:wrap}
.tabs button{border:1px solid #d6d3d1;background:#fff;border-radius:8px;padding:8px 12px;font:inherit;font-size:14px;cursor:pointer;min-height:40px}
.tabs button[aria-pressed=true]{background:#1e293b;color:#fff;border-color:#1e293b}
main{max-width:1200px;margin:12px auto;padding:0 20px 40px;display:grid;grid-template-columns:1fr 300px;gap:16px}
@media(max-width:900px){main{grid-template-columns:1fr}}
.stage{background:#fff;border:1px solid #e7e5e4;border-radius:16px;padding:12px;display:flex;align-items:center;justify-content:center;min-height:420px}
.stage img{max-width:100%;max-height:72vh;border-radius:8px;box-shadow:0 1px 3px #0002;transition:opacity .25s}
.stage.phone img{max-height:72vh}
.none{color:#a8a29e;font-size:14px;text-align:center}
aside{background:#fff;border:1px solid #e7e5e4;border-radius:16px;padding:16px;font-size:14px;line-height:1.6}
aside .date{color:#78716c;font-size:13px}aside h2{font-size:18px;margin:2px 0 8px}aside .d{display:inline-block;margin-top:8px;font-size:12px;color:#57534e;border:1px solid #e7e5e4;border-radius:6px;padding:2px 6px}
.ctrl{grid-column:1/-1;display:flex;align-items:center;gap:12px}
.ctrl button{border:1px solid #d6d3d1;background:#fff;border-radius:8px;min-width:44px;min-height:44px;font-size:16px;cursor:pointer}
.ctrl input{flex:1;accent-color:#1e293b}.ctrl .n{font-size:13px;color:#57534e;min-width:60px;text-align:right}
.list{grid-column:1/-1;display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}
.list button{flex:none;border:1px solid #e7e5e4;background:#fff;border-radius:8px;padding:6px 10px;font:inherit;font-size:12px;cursor:pointer;text-align:left;max-width:180px}
.list button[aria-current=true]{border-color:#1e293b;box-shadow:inset 0 0 0 1px #1e293b}
.list b{display:block;font-size:11px;color:#78716c;font-weight:500}
</style></head><body>
<header><h1>리픽 만들어 온 길</h1><p>2026.12.06 첫 커밋부터 지금까지, 같은 화면을 같은 크기로 시점마다 다시 찍었어요. ▶ 를 누르거나 막대를 끌어 넘겨 보세요.</p></header>
<div class="tabs" id="tabs"></div>
<main>
  <div class="stage" id="stage"></div>
  <aside id="info"></aside>
  <div class="ctrl"><button id="play" aria-label="재생">▶</button><button id="prev" aria-label="이전">‹</button><input type="range" id="range" min="0" step="1" aria-label="시점"><button id="next" aria-label="다음">›</button><span class="n" id="n"></span></div>
  <div class="list" id="list"></div>
</main>
<script>
const DATA=${JSON.stringify(data)};
const VIEWS=${JSON.stringify(VIEWS)};
let view=VIEWS[0][0], i=DATA.length-1, timer=0;
const $=(id)=>document.getElementById(id);
const esc=(s)=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
// 그 시점에 이 화면이 없으면 가장 가까운 앞 시점 사진을 보여 줘요 (그때는 아직 안 바뀐 것)
function shotFor(k){for(let j=k;j>=0;j--) if(DATA[j].have.includes(view)) return {j,src:"shots/"+DATA[j].id+"/"+view+".png"}; return null;}
function render(){
  const m=DATA[i], s=shotFor(i);
  $("stage").className="stage"+(view.includes("phone")?" phone":"");
  $("stage").innerHTML=s?'<img alt="'+esc(m.title)+'" src="'+s.src+'">':'<p class="none">이 시점에는 아직 이 화면이 없었어요</p>';
  const same=s&&s.j!==i?'<p class="date">이 화면은 '+esc(DATA[s.j].date)+' 모습 그대로예요</p>':"";
  $("info").innerHTML='<p class="date">'+esc(m.date)+' · '+(i+1)+'번째</p><h2>'+esc(m.title)+'</h2><p>'+esc(m.what)+'</p>'+(m.d?'<span class="d">결정 기록 '+esc(m.d)+'</span>':"")+(m.said?'<p>“'+esc(m.said)+'”</p>':"")+same;
  $("range").value=i;$("n").textContent=(i+1)+" / "+DATA.length;
  [...$("list").children].forEach((b,k)=>b.setAttribute("aria-current",k===i));
  $("list").children[i]?.scrollIntoView({block:"nearest",inline:"nearest"});
}
$("tabs").innerHTML=VIEWS.map(([k,t])=>'<button data-v="'+k+'" aria-pressed="'+(k===view)+'">'+t+'</button>').join("");
$("tabs").onclick=(e)=>{const b=e.target.closest("button");if(!b)return;view=b.dataset.v;[...$("tabs").children].forEach(x=>x.setAttribute("aria-pressed",x===b));render();};
$("list").innerHTML=DATA.map((m,k)=>'<button data-k="'+k+'"><b>'+esc(m.date.slice(5))+'</b>'+esc(m.title)+'</button>').join("");
$("list").onclick=(e)=>{const b=e.target.closest("button");if(b){i=+b.dataset.k;render();}};
$("range").max=DATA.length-1;$("range").oninput=(e)=>{i=+e.target.value;render();};
$("prev").onclick=()=>{i=Math.max(0,i-1);render();};$("next").onclick=()=>{i=Math.min(DATA.length-1,i+1);render();};
$("play").onclick=()=>{if(timer){clearInterval(timer);timer=0;$("play").textContent="▶";return;}if(i>=DATA.length-1)i=0;$("play").textContent="❚❚";render();timer=setInterval(()=>{if(i>=DATA.length-1){clearInterval(timer);timer=0;$("play").textContent="▶";return;}i++;render();},1600);};
document.onkeydown=(e)=>{if(e.key==="ArrowLeft")$("prev").click();if(e.key==="ArrowRight")$("next").click();if(e.key===" "){e.preventDefault();$("play").click();}};
render();
</script></body></html>`;
writeFileSync(`${ROOT}/timelapse/index.html`, html);
console.log("페이지 만듦 — 시점", data.length);

// 포트폴리오에 붙여 쓸 글 — 시점마다 날짜 · 한 일 · 결정 번호 · 사진 목록
const md = ["# 리픽 만들어 온 길", "", "허들링 클럽 6회차 \"나만의 MVP\"로 만든 리픽(Repick)의 변화 기록이에요. 같은 화면을 같은 크기(PC 1440×900, 폰 390×844)로 시점마다 다시 찍었어요. 사진은 `timelapse/shots/<번호>/`에 있어요.", ""];
for (const m of data) {
  md.push(`## ${m.id}. ${m.title} (${m.date})`, "", m.what, "");
  if (m.d) md.push(`- 결정 기록: ${m.d}`);
  md.push(`- 커밋: \`${m.sha}\``, `- 사진: ${m.have.map((h) => `[${h}](timelapse/shots/${m.id}/${h}.png)`).join(" · ")}`, "");
}
writeFileSync(`${ROOT}/이야기.md`, md.join("\n"));
