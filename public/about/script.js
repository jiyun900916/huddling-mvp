try{sessionStorage.removeItem('repick-from-about')}catch{} // 소개 페이지에 돌아오면 앱의 '돌아가기' 버튼은 지워요
const root=document.documentElement,theme=document.querySelector('#theme');
function mode(dark){
 document.querySelector('header .word img').src=dark?'/about/images/horizontal-reverse.svg':'/about/images/horizontal-primary.svg';
 root.dataset.mode=dark?'dark':'light';
 const label=dark?'라이트 모드로 보기':'다크 모드로 보기';
 theme.setAttribute('aria-label',label);theme.title=label;theme.querySelector('.mlabel').textContent=dark?'라이트 모드':'다크 모드';
}
mode(false); // 처음엔 항상 라이트 모드 (다크 모드는 버튼으로)
theme.onclick=()=>mode(root.dataset.mode!=='dark');

// 첫 화면 슬라이드: 1→2→3→4→1… 앞으로만 이어져요 (양 끝에 복사본을 두고, 복사본에 닿으면 몰래 진짜 장으로 옮겨요)
// 손가락으로 밀기 · 좌우 ‹ › · 점 · ▶/❚❚. 6초마다 다음 장 (마우스를 올리거나 누르고 있으면 잠깐 멈춰요)
const slider=document.querySelector('.slider'),track=slider.querySelector('.track'),slides=[...track.children],dots=slider.querySelector('.dots'),play=slider.querySelector('.play');
const N=slides.length;
const clone=sl=>{const c=sl.cloneNode(true);c.removeAttribute('id');c.setAttribute('aria-hidden','true');c.inert=true;return c};
track.prepend(clone(slides[N-1]));track.append(clone(slides[0])); // [4] 1 2 3 4 [1]
const W=()=>track.clientWidth,pos=()=>Math.round(track.scrollLeft/W());
const cur=()=>((pos()-1)%N+N)%N; // 지금 보이는 진짜 장 (0부터)
function jump(p){track.style.scrollSnapType='none';track.scrollLeft=p*W();track.offsetHeight;track.style.scrollSnapType=''}
jump(1);
slides.forEach((sl,i)=>{const d=document.createElement('button');d.type='button';d.setAttribute('aria-label',(i+1)+'번째 슬라이드: '+sl.querySelector('small').textContent);d.onclick=()=>{show(i);hold()};dots.appendChild(d)});
function mark(){const n=cur();[...dots.children].forEach((d,i)=>d.setAttribute('aria-current',String(i===n)))}
function show(i,smooth=true){const target=((i%N)+N)%N+1;if(!smooth)return jump(target),mark();track.scrollTo({left:target*W(),behavior:'smooth'})}
function step(d){const p=pos();if(p===0)jump(N);if(p===N+1)jump(1);track.scrollTo({left:(pos()+d)*W(),behavior:'smooth'})}
// 복사본에 멈추면 같은 그림의 진짜 장으로 몰래 옮겨요
let settle;function fix(){const p=pos();if(p===0)jump(N);else if(p===N+1)jump(1);mark()}
track.addEventListener('scroll',()=>{requestAnimationFrame(mark);clearTimeout(settle);settle=setTimeout(fix,140)},{passive:true});
if('onscrollend'in window)track.addEventListener('scrollend',fix);
slider.querySelector('.prev').onclick=()=>{step(-1);hold()};
slider.querySelector('.next').onclick=()=>{step(1);hold()};
track.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){step(1);hold();e.preventDefault()}if(e.key==='ArrowLeft'){step(-1);hold();e.preventDefault()}});
// 자동 넘김: ▶/❚❚ 버튼으로 켜고 끄기
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
let auto=!still,paused=false,until=0;const hold=()=>{until=Date.now()+12000};
function setAuto(on){auto=on;play.querySelector('span').textContent=on?'❚❚':'▶';const l=on?'자동 넘김 멈추기':'자동 넘김 다시 켜기';play.setAttribute('aria-label',l);play.title=l;play.setAttribute('aria-pressed',String(!on))}
play.onclick=()=>{setAuto(!auto);until=0};setAuto(auto);
['pointerenter','focusin','touchstart'].forEach(t=>slider.querySelector('.stage').addEventListener(t,()=>paused=true,{passive:true}));
['pointerleave','focusout'].forEach(t=>slider.querySelector('.stage').addEventListener(t,()=>paused=false));
slider.addEventListener('touchend',()=>{paused=false;hold()},{passive:true});
setInterval(()=>{if(auto&&!paused&&Date.now()>until&&!document.hidden)step(1)},6000);
addEventListener('resize',()=>jump(pos()));
function fromHash(){const i=slides.findIndex(sl=>'#'+sl.id===location.hash);if(i>=0){scrollTo({top:0});show(i,false);hold()}}
addEventListener('hashchange',fromHash);

// ↩ 앱으로 가는 링크를 누른 자리(스크롤 위치 · 슬라이드 장)를 기억했다가, 돌아오면 그 자리로
const POS='repick-about-pos';
document.addEventListener('click',e=>{const a=e.target.closest('a[href*="from="]');if(!a)return;try{sessionStorage.setItem(POS,JSON.stringify({y:scrollY,s:cur(),t:Date.now()}))}catch{}});
function restore(){
 let p=null;try{p=JSON.parse(sessionStorage.getItem(POS)||'null');sessionStorage.removeItem(POS)}catch{}
 if(!p||Date.now()-p.t>6*3600e3)return false; // 오래된 기억은 버려요
 if('scrollRestoration'in history)history.scrollRestoration='manual';
 show(p.s,false);hold();
 const go=()=>scrollTo({top:p.y,behavior:'auto'});go();requestAnimationFrame(go);addEventListener('load',go,{once:true});setTimeout(go,300);
 return true;
}
if(!restore()){addEventListener('load',fromHash);fromHash()}
addEventListener('pageshow',e=>{if(e.persisted)restore()}); // 뒤로 가기로 그대로 돌아온 경우
mark();
addEventListener('resize',()=>show(cur(),false));
let timer;
document.querySelectorAll('[data-hex]').forEach(button=>{
 button.onclick=async()=>{
  const hex=button.dataset.hex;
  try{
   await navigator.clipboard.writeText(hex);
   const toast=document.querySelector('output');
   toast.textContent=hex+' 복사됨';
   clearTimeout(timer);timer=setTimeout(()=>toast.textContent='',1800);
  }catch{prompt('색상 코드를 복사하세요',hex)}
 };
});

// 상단 고정 헤더: 내리면 반투명 + 구분선, 맨 위로 버튼
const bar=document.querySelector('#bar'),burger=document.querySelector('#burger'),totop=document.querySelector('#totop');
function onScroll(){bar.classList.toggle('scrolled',scrollY>8);totop.classList.toggle('show',scrollY>innerHeight*.8)}
addEventListener('scroll',onScroll,{passive:true});onScroll();
// 폰: ☰ 메뉴
function menu(open){bar.classList.toggle('open',open);burger.setAttribute('aria-expanded',String(open));burger.setAttribute('aria-label',open?'메뉴 닫기':'메뉴 열기');burger.textContent=open?'✕':'☰'}
burger.onclick=()=>menu(!bar.classList.contains('open'));
document.querySelectorAll('#menu a').forEach(a=>a.addEventListener('click',()=>menu(false)));
addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
document.addEventListener('click',e=>{if(!bar.contains(e.target))menu(false)});
// 사용 방법 · 활용 예시: 폰은 손가락을 대는 동안 '따라 해 보기' 글씨를 펼쳐요 (밀어서 넘기면 다시 접어요)
document.querySelectorAll('#s3 li a, #s4 a.go-card').forEach(a=>{const off=()=>a.classList.remove('press');a.addEventListener('touchstart',()=>a.classList.add('press'),{passive:true});a.addEventListener('touchmove',off,{passive:true});a.addEventListener('touchcancel',off);addEventListener('pageshow',off)});

// R 리모컨 (D192): 앱과 같은 자리 · 같은 모양. 소개 페이지는 로그인 전 · 처음 보는 곳이라
// 프로젝트 목록 · 새 프로젝트 · 담기는 흐리게(못 눌러요), 도움말 3개는 리픽을 열고 그 탭을 바로 보여 줘요
(()=>{
const mark='<svg viewBox="-12 -12 24 24" aria-hidden="true"><path fill="#19212D" d="M-9.9 10.3V-9.6Q-9.9-11-8.5-11H1.45C11.4-11 12.3-1.3 6.35 1.4L1.65-.45C6.8-1.34 6.1-6.52 1.36-6.52H-4.97V10.3Q-4.97 11-5.67 11H-9.2Q-9.9 11-9.9 10.3Z"/><path fill="#F5B91F" d="M-2.85 .05Q-3.16-.72-2.39-.41L8.58 3.93Q9.16 4.18 8.58 4.41L5.25 5.65L9.54 9.94Q9.86 10.26 9.54 10.58L8.13 11.99L3.38 7.24L2.03 10.62Q1.8 11.19 1.56 10.62Z"/></svg>';
const ic=d=>`<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I={
 guide:ic('<path d="M10 5.5C8.5 4.3 6.3 4 3 4v11c3.3 0 5.5.3 7 1.5 1.5-1.2 3.7-1.5 7-1.5V4c-3.3 0-5.5.3-7 1.5z"/><path d="M10 5.5v11"/>'),
 faq:ic('<circle cx="10" cy="10" r="7.5"/><path d="M7.9 8.1a2.1 2.1 0 1 1 3 1.9c-.6.3-.9.8-.9 1.4v.2"/><circle cx="10" cy="14" r=".6" fill="currentColor" stroke="none"/>'),
 contact:ic('<path d="M3 5.5A2.5 2.5 0 0 1 5.5 3h9A2.5 2.5 0 0 1 17 5.5v6a2.5 2.5 0 0 1-2.5 2.5H9l-3.5 3v-3A2.5 2.5 0 0 1 3 11.5z"/>'),
 close:ic('<path d="M5 5l10 10M15 5L5 15"/>'),
 lock:ic('<rect x="4.5" y="9" width="11" height="8" rx="2"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9"/>'),
};
const box=document.createElement('div');box.className='rr';
box.innerHTML=`<nav class="rr-panel" aria-label="프로젝트 리모컨" hidden>
 <p class="rr-note"><span class="rr-i">${I.lock}</span><span>프로젝트는 리픽을 시작하면 쓸 수 있어요</span></p>
 <div class="rr-list">
  <button type="button" class="rr-row" disabled aria-disabled="true"><span class="rr-i">＋</span>새 프로젝트 추가하기</button>
  <button type="button" class="rr-row" disabled aria-disabled="true"><span class="rr-i">${ic('<path d="M4 7.5 10 4l6 3.5v5L10 16l-6-3.5z"/><path d="M4 7.5 10 11l6-3.5M10 11v5"/>')}</span>자료 복사·이동</button>
 </div>
 <a class="rr-row rr-go" href="/">리픽 시작하기 <span aria-hidden="true">›</span></a>
 <button type="button" class="rr-row rr-top"><span class="rr-i">↑</span>맨 위로</button>
</nav>
<div class="rr-col">
 <div class="rr-pills" inert aria-hidden="true">
  <div class="rr-cell"><span class="rr-pill rr-here" aria-label="리픽 소개 (지금 보는 페이지)" aria-disabled="true"><span class="rr-t">리픽 소개 · 지금 페이지</span><span class="rr-s">소개</span></span><span class="rr-ico rr-m">${mark}</span></div>
  <div class="rr-cell"><a class="rr-pill" href="/?help=guide&from=top" aria-label="따라 해보기"><span class="rr-t">따라 해보기</span><span class="rr-s">사용법</span></a><span class="rr-ico">${I.guide}</span></div>
  <div class="rr-cell"><a class="rr-pill" href="/?help=faq&from=top" aria-label="자주 묻는 질문"><span class="rr-t">자주 묻는 질문</span><span class="rr-s">질문</span></a><span class="rr-ico">${I.faq}</span></div>
  <div class="rr-cell"><a class="rr-pill" href="/?help=contact&from=top" aria-label="의견 보내기"><span class="rr-t">의견 보내기</span><span class="rr-s">의견</span></a><span class="rr-ico">${I.contact}</span></div>
 </div>
 <button type="button" class="rr-btn" aria-label="리모컨 · 도움말" aria-expanded="false"><span class="rr-m">${mark}</span></button>
</div>`;
document.body.appendChild(box);
const btn=box.querySelector('.rr-btn'),panel=box.querySelector('.rr-panel'),pills=box.querySelector('.rr-pills');
function set(open){
 box.classList.toggle('open',open);panel.hidden=!open;pills.inert=!open;pills.setAttribute('aria-hidden',String(!open));
 btn.setAttribute('aria-expanded',String(open));btn.setAttribute('aria-label',open?'리모컨 닫기':'리모컨 · 도움말');
 btn.innerHTML=open?`<span class="rr-x">${I.close}</span>`:`<span class="rr-m">${mark}</span>`;
}
btn.onclick=()=>set(!box.classList.contains('open'));
box.querySelector('.rr-top').onclick=()=>{set(false);scrollTo({top:0,behavior:'smooth'})};
document.addEventListener('keydown',e=>{if(e.key==='Escape')set(false)});
document.addEventListener('pointerdown',e=>{if(!box.contains(e.target))set(false)});
})();

// 🪟 도움말은 소개 페이지 위에 그대로 띄워요 (D194): 페이지를 옮기지 않아서 뒤 바탕 · 스크롤 자리가 그대로예요
(()=>{
let frame=null,keys=false; // keys = 키보드로 열었어요 → 닫을 때 초점 고리를 보여 줘요 (마우스로 열었으면 고리 없이)
function openHelp(tab,byKey){
 keys=byKey;
 if(frame)return;
 document.querySelector('.rr.open .rr-btn')?.click(); // 리모컨은 닫고
 frame=document.createElement('iframe');
 frame.src='/help-embed?help='+tab;frame.title='리픽 도움말';
 frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:200;background:transparent;color-scheme:normal';
 frame.setAttribute('allowtransparency','true');
 document.documentElement.style.background=`color-mix(in srgb, ${getComputedStyle(document.body).backgroundColor} 60%, #000)`; // 비워 둔 막대 자리도 뒤 화면처럼 어둡게
 document.documentElement.style.overflow='hidden'; // 뒤 페이지는 그 자리에 멈춰 있어요
 document.body.appendChild(frame);frame.focus();
}
function closeHelp(){if(!frame)return;frame.remove();frame=null;document.documentElement.style.overflow='';document.documentElement.style.background='';document.querySelector('.rr-btn')?.focus({preventScroll:true,focusVisible:keys})}
addEventListener('message',e=>{if(e.origin===location.origin&&e.data==='repick-help-close')closeHelp()});
document.querySelectorAll('.rr-pill[href^="/?help="]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();openHelp(new URL(a.href).searchParams.get('help'),e.detail===0)}));
})();
