// 📊 소개 페이지의 이용 기록 (D333). 앱의 components/Record.tsx와 같은 규칙이에요: 방문자 수 · 버튼 횟수 · 허용한 사람만 화면 기록
(async()=>{
const KEY='repick:record';
const get=()=>{try{return localStorage.getItem(KEY)}catch{return null}};
const me=()=>{try{return localStorage.getItem('repick:me')==='1'}catch{return false}};
const live=location.hostname==='huddling-mvp-jet.vercel.app'&&!navigator.webdriver;
const add=(src)=>{const s=document.createElement('script');s.async=true;s.src=src;document.head.appendChild(s)};
if(live&&get()!=='no'&&!me())add('/_vercel/insights/script.js');

let taps=live&&get()!=='no'?{'화면 열기':1}:{};
const send=()=>{if(!Object.keys(taps).length)return;navigator.sendBeacon('/api/taps',JSON.stringify({screen:'소개',device:matchMedia('(pointer: coarse)').matches?'폰':'PC',me:me(),taps}));taps={}};
document.addEventListener('click',e=>{
 if(!live||get()==='no')return;
 const el=e.target.closest?.('button,a,[role=button]');if(!el)return;
 const name=(el.getAttribute('aria-label')||el.textContent||'').replace(/\s+/g,' ').trim().slice(0,60)||'-';
 taps[name]=(taps[name]??0)+1;
},true);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')send()});
addEventListener('pagehide',send);
setInterval(send,20000);

const id=await fetch('/api/taps').then(r=>r.json()).then(x=>x.clarity,()=>'');
if(!id||me())return;
const start=()=>{
 if(window.clarity)return;
 const c=window.clarity=(...a)=>{(c.q=c.q||[]).push(a)};
 c('consentv2',{ad_Storage:'denied',analytics_Storage:'granted'});
 add('https://www.clarity.ms/tag/'+id);
};
if(get()==='yes')return start();
if(get()==='no')return;
const ask=document.createElement('section');
ask.className='rec';ask.setAttribute('aria-label','화면 기록 동의');
ask.innerHTML='<h2>더 편한 리픽을 함께 만들어 주세요</h2><p>어디에서 막히는지 알아야 제대로 고칠 수 있어요. 홈과 소개에서 누른 곳과 움직임을 기록해, 불편한 부분부터 개선할게요.</p><p class="sub">담은 자료와 입력한 글은 기록하지 않고, 동의하지 않아도 모든 기능을 쓸 수 있어요. Microsoft Clarity와 쿠키를 쓰며, 통계 숫자는 만든 사람의 포트폴리오에도 써요.</p><div><a href="/?help=faq&from=top">자세히</a><button type="button" data-v="no">동의 안 함</button><button type="button" data-v="yes">동의하기</button></div>';
ask.addEventListener('click',e=>{const v=e.target.dataset?.v;if(!v)return;try{localStorage.setItem(KEY,v)}catch{}ask.remove();if(v==='yes')start()});
// 첫 화면의 시작 버튼을 가리지 않게, 내려 보기 시작하면 물어봐요
const show=()=>{if(scrollY<innerHeight*.6)return;removeEventListener('scroll',show);if(!get())document.body.appendChild(ask)};
addEventListener('scroll',show,{passive:true});show();
})();
