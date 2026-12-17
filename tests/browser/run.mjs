// 🧪 브라우저 검사 한 번에 (D115)
//   node tests/browser/run.mjs            빠른 검사: 크롬 · 사파리 · 아이폰
//   node tests/browser/run.mjs all        모두: 여섯 가지 + 스티커
//   node tests/browser/run.mjs safari     하나만 (chrome edge firefox safari iphone android)
//   node tests/browser/run.mjs live       배포된 사이트로 빠른 검사 (all live 처럼 같이 써도 돼요)
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { RESULT } from "./where.mjs";

const NAMES = ["chrome", "edge", "firefox", "safari", "iphone", "android"];
const args = process.argv.slice(2);
const bad = args.filter((a) => !["all", "live", ...NAMES].includes(a));
if (bad.length) {
  console.log(`모르는 말이에요: ${bad.join(", ")} (쓸 수 있는 말: all, live, ${NAMES.join(", ")})`);
  process.exit(1);
}
const all = args.includes("all");
const picked = NAMES.filter((n) => args.includes(n));
const envs = all ? NAMES : picked.length ? picked : ["chrome", "safari", "iphone"];
const site = args.includes("live") ? "https://huddling-mvp-jet.vercel.app" : process.env.SITE || "http://localhost:3000";
try {
  await fetch(site);
} catch {
  console.log(`${site} 이 안 열려요. 먼저 npm run dev 로 앱을 켜 주세요.`);
  process.exit(1);
}

const jobs = [];
for (const n of envs) {
  jobs.push(["기본", "basic.mjs", n], ["필름통", "shelf.mjs", n]);
  if (all) jobs.push(["스티커", "stickers.mjs", n]);
}
if (all) jobs.push(["스티커 모두 풀기", "unpack.mjs", "chrome"]);

// 📊 실시간 진행 화면 (D198): 검사 하나가 끝날 때마다 progress.js를 새로 써요 → progress.html이 1초마다 읽어 막대가 움직여요
const EXPECT = { 기본: 33, 필름통: { iphone: 57 }, 스티커: 20, "스티커 모두 풀기": 5 };
const expectOf = (label, n) => (label === "필름통" ? EXPECT.필름통[n] ?? 59 : EXPECT[label] ?? 30);
const KO = { chrome: "크롬", edge: "엣지", firefox: "파이어폭스", safari: "사파리", iphone: "아이폰", android: "안드로이드" };
const TOTAL = jobs.reduce((t, [label, , n]) => t + expectOf(label, n), 0);
fs.mkdirSync(RESULT, { recursive: true });
const PJS = path.join(RESULT, "progress.js");
const groups = jobs.map(([label, , n]) => ({ name: `${KO[n] ?? n} ${label}`, total: expectOf(label, n), ok: 0, bad: 0, state: "wait" }));
let doneCount = 0, last = "준비 중", finished = null;
const START = Date.now();
const save = () => {
  const P = { site, total: TOTAL, done: Math.min(doneCount, TOTAL), last, groups, finished, at: Date.now(), start: START };
  try { fs.writeFileSync(PJS, `window.P=${JSON.stringify(P)};`); } catch {}
};
fs.writeFileSync(path.join(RESULT, "progress.html"), `<!doctype html><meta charset="utf-8"><title>리픽 검사 진행</title>
<style>.pipe{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 4px}.st{padding:7px 12px;border-radius:12px;background:#fff;border:1px solid #e5e5e5;font-size:14px;display:flex;align-items:center;gap:6px}.st.run{border-color:#2f5fb3;background:#eef3fc;font-weight:700}.st.ok{color:#1E7A3E}.st.bad{color:#b42318;border-color:#b42318}.st .n{font-size:12px;color:#525252;font-weight:400}body{font:15px/1.5 system-ui,"Malgun Gothic",sans-serif;margin:28px;color:#171717;background:#fafafa}h1{font-size:20px;margin:0 0 4px}
.big{font-size:44px;font-weight:800;color:#1E2B45}.bar{height:30px;max-width:900px;background:#e5e5e5;border-radius:999px;overflow:hidden;margin:10px 0 6px;box-shadow:inset 0 1px 2px rgba(0,0,0,.12)}
.fill{height:100%;background-color:#2f5fb3;background-image:linear-gradient(45deg,rgba(255,255,255,.22) 25%,transparent 25%,transparent 50%,rgba(255,255,255,.22) 50%,rgba(255,255,255,.22) 75%,transparent 75%);background-size:40px 40px;animation:mv .8s linear infinite;transition:width .8s ease;border-radius:999px}
@keyframes mv{to{background-position:40px 0}}.done .fill{background-color:#1E7A3E}.spin{display:inline-block;width:14px;height:14px;border:2px solid #cbd5e1;border-top-color:#1E2B45;border-radius:50%;animation:sp .8s linear infinite;vertical-align:-2px;margin-right:6px}
@keyframes sp{to{transform:rotate(360deg)}}table{border-collapse:collapse;margin-top:14px;min-width:420px}td{padding:6px 10px;border-bottom:1px solid #eee}.last{color:#525252;font-size:13px;margin-top:4px;min-height:20px}.done .fill{animation:none}</style>
<h1>🚀 리픽 검사 · 배포 진행</h1><div id=pipe></div><h2 style="font-size:16px;margin:18px 0 0">🧪 지금 검사</h2><div id=site class=last></div><div class=big id=pct>0%</div><div class=bar id=wrap><div class=fill id=fill style="width:0"></div></div>
<div id=cnt></div><div id=eta style="font-size:18px;font-weight:700;margin-top:6px"></div><div id=beat class=last></div><div class=last id=last></div><table id=t></table>
<script>function tick(){["progress.js","pipeline.js"].forEach(function(f){var s=document.createElement("script");s.src=f+"?t="+Date.now();s.onload=function(){draw();pipe();s.remove()};s.onerror=function(){s.remove()};document.body.appendChild(s)})}
function pipe(){var D=window.D,el=document.getElementById("pipe");if(!D){el.innerHTML="";return}var now=Date.now(),mm=function(x){x=Math.max(0,Math.round(x/1000));return Math.floor(x/60)?Math.floor(x/60)+"분 "+(x%60)+"초":(x%60)+"초"};el.className="pipe";el.innerHTML=D.steps.map(function(s,i){var ic=s.state==="ok"?"✅":s.state==="bad"?"❌":s.state==="skip"?"➖":s.state==="run"?"<span class=spin></span>":"⏳";var tm=s.state==="run"&&s.t0?" · "+mm(now-s.t0)+"째":s.t1&&s.t0&&s.state!=="skip"?" · "+mm(s.t1-s.t0):"";return "<div class='st "+s.state+"'>"+ic+" "+(i+1)+". "+s.name+(s.note||tm?"<span class=n>"+(s.note?" "+s.note:"")+tm+"</span>":"")+"</div>"}).join("<span style='align-self:center;color:#a3a3a3'>→</span>")}
function draw(){var P=window.P;if(!P)return;var p=Math.round(P.done/P.total*100);document.getElementById("pct").textContent=(P.finished?(P.finished==="ok"?"✅ ":"❌ "):"")+p+"%";
document.getElementById("fill").style.width=(P.finished?p:Math.max(p,3))+"%";document.getElementById("wrap").className="bar"+(P.finished?" done":"");document.getElementById("cnt").textContent="검사 "+P.done+" / "+P.total;
document.getElementById("site").textContent="검사하는 곳: "+P.site;var now=Date.now(),el=Math.round((now-P.start)/1000),mm=function(x){return Math.floor(x/60)+"분 "+(x%60)+"초"};var eta=P.finished?"걸린 시간 "+mm(el):(P.done>0?"⏱ 지난 시간 "+mm(el)+" · 남은 시간 약 "+mm(Math.round(el/P.done*(P.total-P.done))):"⏱ 지난 시간 "+mm(el)+" · 첫 검사 기다리는 중");document.getElementById("eta").textContent=eta;var ago=Math.round((now-P.at)/1000);document.getElementById("beat").textContent=P.finished?"":(ago<90?"🟢 살아 있음 — 마지막 소식 "+ago+"초 전":"🟠 "+ago+"초째 소식 없음 (느린 검사 중이거나 멈춤)");document.getElementById("last").innerHTML=(P.finished?"":"<span class=spin></span>")+P.last;
document.getElementById("t").innerHTML=P.groups.map(function(g){var i=g.state==="ok"?"✅":g.state==="bad"?"❌":g.state==="run"?"<span class=spin></span>":"⏳";return "<tr><td>"+i+"</td><td>"+g.name+"</td><td>"+g.ok+" / "+g.total+(g.bad?" · 안 됨 "+g.bad:"")+"</td></tr>"}).join("")}
setInterval(tick,1000);tick();</script>`);
save();

let failed = 0;
for (let j = 0; j < jobs.length; j++) {
  const [label, file, n] = jobs[j];
  const g = groups[j];
  g.state = "run";
  last = `${g.name} 시작`;
  save();
  const before = doneCount;
  const out = await new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(import.meta.dirname, file), n], { env: { ...process.env, SITE: site } });
    let all = "", buf = "", stepSeen = false;
    const timer = setTimeout(() => child.kill(), 300_000);
    const onData = (d) => {
      all += d;
      buf += d;
      const ls = buf.split("\n");
      buf = ls.pop();
      for (const l of ls) {
        const live = /^STEP\s/.test(l) ? (stepSeen = true) : /(^|\s)OK\s/.test(l) && !stepSeen; // 기본 검사는 STEP 줄로, 나머지는 OK 줄로 세요
        if (live && g.ok < g.total) { g.ok++; doneCount++; last = `${g.name} · ${l.replace(/^.*?(OK|STEP)\s+/, "").slice(0, 80)}`; save(); }
        else if (/(^|\s)(FAIL|ERR)\s|PAGEERROR/.test(l)) { g.bad++; last = `${g.name} · ❌ ${l.slice(0, 80)}`; save(); }
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("close", (status) => { clearTimeout(timer); resolve({ status, text: all }); });
  });
  const lines = out.text.split("\n");
  const ok = lines.filter((l) => /(^|\s)OK\s/.test(l)).length;
  const no = lines.filter((l) => /(^|\s)(FAIL|ERR)\s|PAGEERROR/.test(l));
  const broke = out.status !== 0 || !ok; // 검사가 중간에 멈춤
  if (no.length || broke) failed++;
  g.state = no.length || broke ? "bad" : "ok";
  doneCount = before + g.total; // 묶음이 끝나면 그 묶음 몫을 채워요 (개수가 조금 달라도 막대가 맞게)
  save();
  console.log(`${no.length || broke ? "❌" : "✅"} ${n} · ${label}: ${ok}개 통과${no.length ? ` · ${no.length}개 안 됨` : ""}${broke ? " · 검사가 중간에 멈췄어요" : ""}`);
  for (const l of no) console.log("   " + l.slice(0, 220));
  if (broke && !no.length) console.log("   " + lines.filter(Boolean).slice(-6).join("\n   ").slice(0, 600));
}
finished = failed ? "bad" : "ok";
last = failed ? `${failed}가지를 살펴봐야 해요` : "모두 통과했어요";
save();
console.log(failed ? `\n${failed}가지를 살펴봐야 해요. 화면 사진은 ${RESULT} 에 있어요.` : "\n모두 통과했어요.");
process.exit(failed ? 1 : 0);
